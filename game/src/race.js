// race.js — one race session: grid, countdown, laps, weather, results.
//
// A Race owns the track, the eight cars, the clock and the environment.
// Lap validity runs through eight checkpoint sectors so cutting the course
// cannot bank a lap. Harbourlight's rain arrives on lap two; the pit lane
// trades ~14 seconds for fresh tires. Time Attack records a ghost of the
// player's best lap and replays it as a translucent rival.

import { buildTrack, sampleAt } from './tracks.js';
import { CARS, RIVALS } from './cars.js';
import { makeCarState, stepCar, updateSlipstream, collideCars } from './physics.js';
import { aiInput } from './ai.js';
import { Particles } from './particles.js';

export const POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

export class Race {
  constructor(trackDef, playerCarIdx, mode) {
    this.trackDef = trackDef;
    this.track = buildTrack(trackDef);
    this.mode = mode; // 'cup' | 'single' | 'timeattack'
    this.laps = mode === 'timeattack' ? 99 : trackDef.laps;
    this.phase = 'countdown'; // countdown | racing | finished
    this.time = 0;
    this.countT = 0;
    this.lights = 0; // 0..5 red lights lit
    this.goAt = 3.4 + Math.random() * 0.9;
    this.env = { rain: 0, rainTarget: 0, night: trackDef.theme === 'harbour' ? 1 : 0 };
    this.messages = [];
    this.particles = new Particles();
    this.ghost = [];
    this.ghostBest = null;
    this.ghostT = 0;
    this.winnerAnnounced = false;

    this.cars = [];
    const playerSlot = mode === 'timeattack' ? 0 : 3;
    const rivalOrder = [...RIVALS];
    let rivalCursor = 0;
    for (let slot = 0; slot < 10; slot++) {
      if (mode === 'timeattack' && slot > 0) break;
      const g = this.track.grid[slot];
      let car;
      if (slot === playerSlot) {
        car = makeCarState(CARS[playerCarIdx], slot, 'YOU', true, null);
      } else {
        const rival = rivalOrder[rivalCursor++];
        const def = { ...CARS[rival.carIdx], body: rival.body, accent: rival.accent };
        car = makeCarState(def, slot, rival.name, false, rival);
      }
      car.x = g.x; car.y = g.y; car.heading = g.angle; car.idx = g.idx;
      car.progress = -(30 + Math.floor(slot / 2) * 56); // front row leads
      this.cars.push(car);
    }
    this.player = this.cars.find((c) => c.isPlayer);
    this.updatePositions();
    this.pushMessage(trackDef.name.toUpperCase(), 2.6);
  }

  pushMessage(text, ttl = 2.2, sub = '') {
    this.messages.push({ text, sub, ttl, max: ttl });
    if (this.messages.length > 3) this.messages.shift();
  }

  update(dt, playerInput, hooks = {}) {
    this.particles.update(dt);
    for (let i = this.messages.length - 1; i >= 0; i--) {
      this.messages[i].ttl -= dt;
      if (this.messages[i].ttl <= 0) this.messages.splice(i, 1);
    }
    // Weather eases toward its target.
    this.env.rain += (this.env.rainTarget - this.env.rain) * Math.min(1, dt * 0.5);

    if (this.phase === 'countdown') {
      this.countT += dt;
      this.updatePositions();
      const lit = Math.min(5, Math.floor(this.countT / 0.62));
      if (lit !== this.lights) { this.lights = lit; if (hooks.beep) hooks.beep(lit); }
      if (this.countT >= this.goAt) {
        this.phase = 'racing';
        this.time = 0;
        for (const c of this.cars) c.lapStart = 0;
        this.pushMessage('GO!', 1.1);
        if (hooks.go) hooks.go();
      }
      return;
    }

    this.time += dt;
    updateSlipstream(this.cars);
    for (const car of this.cars) {
      let input;
      if (car.isPlayer && !this.attract) {
        input = playerInput;
        if (input.pit) car.pitRequested = true;
      } else {
        // Attract mode: the "player" car is AI-driven with a house driver.
        if (car.isPlayer && this.attract && !car.rival) {
          car.rival = { skill: 0.99, aggression: 0.7, consistency: 0.95 };
        }
        input = aiInput(car, this, dt);
      }
      if (car.pitting > 0) {
        car.pitting -= dt;
        input = { steer: 0, throttle: 0, brake: 1, handbrake: false };
        if (car.pitting <= 0 && hooks.pitDone) hooks.pitDone(car);
      }
      stepCar(car, input, this.track, this.env, dt);
      car.lastInput = input;
      this.emitParticles(car, dt);
      this.updateProgress(car, hooks);
    }
    collideCars(this.cars);
    this.updatePositions();

    // Harbourlight rain arrives as the leader starts lap two.
    if (this.trackDef.theme === 'harbour' && this.env.rainTarget === 0) {
      const leader = this.cars.reduce((a, b) => (b.progress > a.progress ? b : a));
      if (leader.lap >= 2) {
        this.env.rainTarget = 1;
        this.pushMessage('RAIN!', 2.6, 'Grip is falling — brake earlier');
        if (hooks.rain) hooks.rain();
      }
    }
    // Final lap callout for the player.
    if (this.player.lap === this.laps && !this.finalLapCalled && this.mode !== 'timeattack') {
      this.finalLapCalled = true;
      this.pushMessage('FINAL LAP', 2.2);
    }
    // Pit window hint once the player's tires fade.
    if (this.player.wear > 0.62 && !this.pitHinted && this.player.lap < this.laps) {
      this.pitHinted = true;
      this.pushMessage('TIRES FADING', 2.6, 'Press P to pit for fresh rubber');
    }

    if (this.mode === 'timeattack') this.updateGhost(dt);

    if (this.phase === 'racing' && this.mode !== 'timeattack') {
      const allDone = this.cars.every((c) => c.finished);
      const playerDone = this.player.finished;
      if (allDone || (playerDone && this.time - this.player.finishTime > 25)) {
        this.phase = 'finished';
        if (hooks.finish) hooks.finish();
      }
    }
  }

  emitParticles(car, dt) {
    const p = this.particles;
    if (car.drifting) { p.driftSmoke(car); p.skidMark(car); }
    else if (Math.abs(car.latSpeed) > 55 && car.onTrack) p.skidMark(car);
    if (!car.onTrack && car.speed > 60) p.dust(car, this.trackDef.theme === 'alpine');
    if (this.env.rain > 0.25 && car.speed > 90) p.spray(car, this.env.rain);
    if (car.scraping > 0.12) p.sparks(car);
    if (car.lastInput && car.lastInput.throttle > 0.9 && car.fwdSpeed > 200 && Math.random() < 0.25) p.exhaust(car);
    if (car.slipstream && Math.random() < 0.5) p.spray(car, 0.4);
  }

  updateProgress(car, hooks) {
    const m = this.track.samples.length;
    // Crossing the line first (idx wraps from the last samples to the
    // first), validated against the sector reached on the previous frame —
    // advancing the sector first would erase the evidence.
    if (car.prevIdx !== undefined && car.prevIdx > m - 30 && car.idx < 30) {
      if (!car.started) {
        // Formation crossing: the grid sits behind the line, so this
        // crossing starts lap one rather than completing it.
        car.started = true;
        car.lapStart = this.time;
        car.sector = 0;
      } else if (car.sector >= this.track.sectors - 2) {
        const lapTime = this.time - car.lapStart;
        if (lapTime > 12) {
          car.lastLap = lapTime;
          car.lapTimes.push(lapTime);
          if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
          if (car.isPlayer && hooks.lap) hooks.lap(car, lapTime);
          if (this.mode === 'timeattack' && car.isPlayer) this.bankGhost(lapTime);
        }
        car.lap++;
        car.lapStart = this.time;
        car.sector = 0;
        if (car.lap > this.laps && !car.finished) {
          car.finished = true;
          car.finishTime = this.time;
          if (car.isPlayer) this.pushMessage('FINISH!', 2.4);
          this.winnerAnnounced = true;
        }
      }
    }
    const sector = Math.floor(car.idx / m * this.track.sectors);
    if (sector === (car.sector + 1) % this.track.sectors) car.sector = sector;
    car.prevIdx = car.idx;
    const s = sampleAt(this.track, car.idx);
    car.progress = (car.lap - 1) * this.track.length + s.d;
  }

  updatePositions() {
    const sorted = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach((car, i) => { car.position = i + 1; });
    this.standings = sorted;
    // Gaps to the car ahead, in seconds (progress gap / own speed).
    for (let i = 1; i < sorted.length; i++) {
      const gapDist = sorted[i - 1].progress - sorted[i].progress;
      sorted[i].gapAhead = gapDist / Math.max(60, sorted[i].speed);
    }
    if (sorted.length) sorted[0].gapAhead = 0;
  }

  updateGhost(dt) {
    this.ghostT += dt;
    if (this.ghostT >= 0.1) {
      this.ghostT = 0;
      this.ghost.push({ x: this.player.x, y: this.player.y, h: this.player.heading, t: this.time - this.player.lapStart });
    }
  }

  bankGhost(lapTime) {
    if (!this.ghostBest || lapTime < this.ghostBest.time) {
      this.ghostBest = { time: lapTime, frames: this.ghost };
    }
    this.ghost = [];
  }

  ghostAt() {
    if (!this.ghostBest) return null;
    const t = this.time - this.player.lapStart;
    const frames = this.ghostBest.frames;
    if (!frames.length) return null;
    let lo = 0, hi = frames.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].t < t) lo = mid + 1; else hi = mid;
    }
    return frames[lo];
  }

  results() {
    return this.standings.map((car, i) => ({
      position: i + 1,
      name: car.name,
      isPlayer: car.isPlayer,
      carName: car.def.name,
      time: car.finished ? car.finishTime : null,
      bestLap: car.bestLap,
      points: POINTS[i] || 0,
      pits: car.pitCount,
    }));
  }
}

export function fmtTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function fmtClock(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t - m * 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
