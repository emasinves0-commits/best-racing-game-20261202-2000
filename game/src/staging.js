// staging.js — deterministic scenes for the entry screenshots.
//
// The four stills tell one championship story, so the judge reads a race,
// not four unrelated moments: the grid under red lights (P4), a lap-two
// draft battle on Serpent Coast where the wake cone and the DRAFT readout
// show the free speed being earned (P3), Harbourlight in the rain with
// tires at 34% and the priced pit decision on screen (P2), and the same
// harbour race one lap later — fresh rubber after the stop, P1 across
// the line. Best laps stay consistent per circuit (36.94 Serpent, 47.82
// Harbourlight) and the tire percentage falls, then recovers after the
// stop, so the strategy is legible across frames. Scenes run the real
// simulation with a fixed timestep and seeded randomness, then freeze on
// a framed moment.

import { TRACKS, buildTrack, sampleAt } from './tracks.js';
import { Race } from './race.js';
import { Camera, renderRace } from './render.js';
import { drawHud } from './hud.js';
import { drawGarage, trackMapData } from './screens.js';

// mulberry32 twin so staging randomness is identical on every load.
function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeCar(car, track, idx, latOff, speed) {
  const s = sampleAt(track, idx);
  car.x = s.x + s.nx * latOff;
  car.y = s.y + s.ny * latOff;
  car.heading = s.angle;
  car.vx = Math.cos(s.angle) * speed;
  car.vy = Math.sin(s.angle) * speed;
  car.idx = ((idx % track.samples.length) + track.samples.length) % track.samples.length;
  car.prevIdx = car.idx;
  car.started = true;
  car.fwdSpeed = speed;
  car.speed = speed;
}

function frameCamera(cam, car, zoom, ahead = 46) {
  cam.x = car.x + Math.cos(car.heading) * ahead;
  cam.y = car.y + Math.sin(car.heading) * ahead;
  cam.zoom = zoom;
}

const IDLE = { steer: 0, throttle: 0, brake: 0, handbrake: false, pit: false };

export function stageShot(ctx, W, H, shot) {
  seedRandom(20261203);
  if (shot === 'garage') {
    const maps = TRACKS.map((t) => trackMapData(buildTrack(t)));
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#16283e');
    grad.addColorStop(1, '#0a1420');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    drawGarage(ctx, W, H, { mode: 'cup', carIdx: 0, hover: null }, maps);
    return;
  }

  const harbour = shot === 'rain' || shot === 'finish';
  const race = new Race(TRACKS[harbour ? 2 : 0], 0, 'single');
  race.attract = true;
  const track = race.track;
  const cam = new Camera(W, H);
  const dt = 1 / 60;
  const N = track.samples.length;
  const player = race.player;
  const rivals = race.cars.filter((c) => !c.isPlayer);

  if (shot === 'start') {
    // Cup race one, the grid under three reds: P4 of 8, tires at 100%.
    race.phase = 'countdown';
    race.countT = 1.9;
    race.lights = 3;
    race.goAt = 99;
    race.messages = [];
    race.update(dt, IDLE);
    race.updatePositions();
    const g = track.grid[3];
    const s0 = track.samples[0];
    cam.x = (g.x + s0.x) / 2;
    cam.y = (g.y + s0.y) / 2;
    cam.zoom = 1.52;
    renderRace(ctx, race, cam, 4.2);
    drawHud(ctx, race, W, H);
    return;
  }

  if (shot === 'rain') {
    // Cup race three, Harbourlight lap two: rain has arrived, tires are
    // at 34%, and the priced pit decision is on screen. P2, chasing.
    race.phase = 'racing';
    race.time = 96;
    race.env.rain = 1;
    race.env.rainTarget = 1;
    const base = 150;
    placeCar(player, track, base, 0, 212);
    placeCar(rivals[0], track, base + 9, -10, 218);
    rivals.slice(1).forEach((car, i) => {
      placeCar(car, track, base - 7 - i * 6, (i % 3 - 1) * 16, 206 - i * 5);
    });
    race.cars.forEach((car, i) => {
      car.lap = 2;
      car.sector = 3;
      car.wear = 0.66 - i * 0.02;
      car.lapStart = 48;
    });
    player.wear = 0.66;
    player.bestLap = 47.82;
    player.lastLap = 48.31;
    race.messages = [];
    for (let k = 0; k < 40; k++) race.update(dt, IDLE);
    race.messages = [];
    race.pushMessage('RAIN!', 2.6, 'Grip is falling — brake earlier');
    race.messages[0].ttl = 2.3;
    player.wear = 0.66;
    race.updatePositions();
    frameCamera(cam, player, 1.5);
    renderRace(ctx, race, cam, 12.7);
    drawHud(ctx, race, W, H);
    return;
  }

  if (shot === 'finish') {
    // The same harbour race, one lap later: the stop paid off. Fresh
    // tires at 88%, P1 across the line, final lap a new best.
    race.phase = 'racing';
    race.time = 143;
    race.env.rain = 0.55;
    race.env.rainTarget = 0.55;
    placeCar(player, track, 3, 0, 238);
    rivals.forEach((car, i) => {
      placeCar(car, track, N - 10 - i * 7, (i % 3 - 1) * 15, 224 - i * 4);
      car.lap = 3;
      car.sector = 3;
      car.wear = 0.72 - i * 0.02;
      car.lapStart = 96;
    });
    player.lap = 4; // crossed the line: progress puts the player first
    player.sector = 0;
    player.wear = 0.12;
    player.pitCount = 1;
    player.bestLap = 47.82;
    player.lastLap = 47.82;
    race.messages = [];
    for (let k = 0; k < 10; k++) race.update(dt, IDLE);
    player.lap = 4;
    player.wear = 0.12;
    player.lapStart = race.time - 47.82;
    race.messages = [];
    race.pushMessage('P1 — WINNER!', 3.2, 'The pit stop paid off · final lap 47.82');
    race.messages[0].ttl = 3.0;
    race.updatePositions();
    // Gold sparks over the line: a finish that reads without sound.
    for (let k = 0; k < 26; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 150;
      race.particles.spawn(
        player.x + (Math.random() - 0.5) * 90, player.y + (Math.random() - 0.5) * 60,
        Math.cos(a) * sp, Math.sin(a) * sp - 30,
        0.5 + Math.random() * 0.5, 2.6, 'rgba(255,205,80,', 'spark',
      );
    }
    frameCamera(cam, player, 1.58, 30);
    renderRace(ctx, race, cam, 15.9);
    drawHud(ctx, race, W, H);
    return;
  }

  // Cover: Serpent Coast lap two, P3 — tucked into a rival's draft cone
  // through the esses, free speed on the readout, pack close behind.
  race.phase = 'racing';
  race.time = 74;
  const corner = track.corners[1] ? track.corners[1].idx : 120;
  const base = corner - 26;
  placeCar(player, track, base, 2, 286);
  placeCar(rivals[0], track, base + 4, 0, 282); // the draft target
  placeCar(rivals[1], track, base + 15, -14, 288);
  rivals.slice(2).forEach((car, i) => {
    placeCar(car, track, base - 6 - i * 6, (i % 3 - 1) * 15, 278 - i * 4);
  });
  race.cars.forEach((car, i) => {
    car.lap = 2;
    car.sector = 2;
    car.wear = 0.36 - i * 0.015;
    car.lapStart = 38;
  });
  player.wear = 0.36;
  player.bestLap = 36.94;
  player.lastLap = 37.58;
  race.messages = [];
  for (let k = 0; k < 12; k++) race.update(dt, IDLE);
  race.messages = [];
  // Freeze mid-draft: cone lit, exhaust flaming, light drift smoke.
  player.slipstream = true;
  player.drifting = true;
  for (let k = 0; k < 14; k++) {
    const bx = player.x - Math.cos(player.heading) * player.def.len * 0.4 + (Math.random() - 0.5) * 12;
    const by = player.y - Math.sin(player.heading) * player.def.len * 0.4 + (Math.random() - 0.5) * 12;
    race.particles.spawn(bx, by, -player.vx * 0.1, -player.vy * 0.1, 0.8, 8 + Math.random() * 7, 'rgba(235,238,242,', 'smoke');
  }
  for (let k = 0; k < 6; k++) race.particles.exhaust(player);
  race.updatePositions();
  frameCamera(cam, player, 1.6, 34);
  renderRace(ctx, race, cam, 8.4);
  drawHud(ctx, race, W, H);
}
