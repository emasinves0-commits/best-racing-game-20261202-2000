// main.js — TIDELOCK GP entry point: screens, race loop and cup flow.
//
// State machine: menu → garage (car select) → track select (single/time
// attack) → race → results → next cup race or standings. Behind the menus
// an attract-mode race runs so the world is alive from the first frame.
// With ?shot=cover|start|rain|finish|garage the game renders one staged frame for
// the entry screenshots instead of starting the loop.

import { TRACKS, buildTrack } from './tracks.js';
import { Race, POINTS } from './race.js';
import { Camera, renderRace } from './render.js';
import { drawHud } from './hud.js';
import {
  drawMenu, drawGarage, drawTrackSelect, drawResults,
  drawStandings, drawHelp, drawPause, trackMapData,
} from './screens.js';
import { Input, hitButton, hoverButton } from './input.js';
import { GameAudio } from './audio.js';
import { stageShot } from './staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(ctx, W, H, shot);
  window.__shotReady = true;
} else {
  boot();
}

function boot() {
  const input = new Input(canvas);
  const audio = new GameAudio();
  const trackMaps = TRACKS.map((t) => trackMapData(buildTrack(t)));

  const state = {
    screen: 'menu', // menu | garage | tracks | race | results | standings | help | pause
    mode: 'cup',
    carIdx: 0,
    trackIdx: 0,
    hover: null,
    cup: null,
    race: null,
    cam: new Camera(W, H),
    attract: null,
    attractCam: new Camera(W, H),
    time: 0,
  };

  function newAttract() {
    const race = new Race(TRACKS[Math.floor(Math.random() * TRACKS.length)], Math.floor(Math.random() * 4), 'single');
    race.attract = true;
    race.phase = 'racing';
    race.time = 30;
    race.cars.forEach((car, i) => {
      const s = race.track.samples[(i * 40) % race.track.samples.length];
      car.x = s.x; car.y = s.y; car.heading = s.angle; car.idx = (i * 40) % race.track.samples.length;
      car.vx = Math.cos(s.angle) * 190; car.vy = Math.sin(s.angle) * 190;
      car.lap = 2; car.sector = 2; car.started = true;
    });
    state.attract = race;
  }
  newAttract();

  function startRace() {
    const trackDef = state.mode === 'cup' ? TRACKS[state.cup.raceNo - 1] : TRACKS[state.trackIdx];
    state.race = new Race(trackDef, state.carIdx, state.mode);
    state.cam = new Camera(W, H);
    const p = state.race.player;
    state.cam.x = p.x; state.cam.y = p.y;
    state.screen = 'race';
  }

  function startCup() {
    state.cup = {
      raceNo: 1,
      table: [
        { name: 'YOU', isPlayer: true, points: 0, wins: 0, podiums: 0 },
      ],
    };
    startRace();
  }

  function bankCupResults() {
    const results = state.race.results();
    for (const r of results) {
      let row = state.cup.table.find((t) => t.name === r.name);
      if (!row) {
        row = { name: r.name, isPlayer: false, points: 0, wins: 0, podiums: 0 };
        state.cup.table.push(row);
      }
      row.points += r.points;
      if (r.position === 1) row.wins++;
      if (r.position <= 3) row.podiums++;
    }
  }

  const hooks = {
    beep: (lit) => audio.beep(false),
    go: () => audio.beep(true),
    lap: () => audio.chime(),
    rain: () => audio.chime(),
    pitDone: (car) => { if (car.isPlayer) audio.chime(); },
    finish: () => {
      audio.fanfare();
      if (state.mode === 'cup') bankCupResults();
      state.screen = 'results';
    },
  };

  function handleButtons(buttons) {
    state.hover = hoverButton(buttons, input.mouse);
    const click = input.takeClick();
    const id = hitButton(buttons, click);
    if (!id) return;
    audio.ensure();
    if (id === 'cup') { state.mode = 'cup'; state.screen = 'garage'; }
    else if (id === 'single') { state.mode = 'single'; state.screen = 'garage'; }
    else if (id === 'timeattack') { state.mode = 'timeattack'; state.screen = 'garage'; }
    else if (id === 'help') state.screen = 'help';
    else if (id === 'back') state.screen = state.screen === 'tracks' ? 'garage' : 'menu';
    else if (id.startsWith('car-')) state.carIdx = Number(id.slice(4));
    else if (id.startsWith('track-')) state.trackIdx = Number(id.slice(6));
    else if (id === 'race') {
      if (state.screen === 'garage' && state.mode !== 'cup') state.screen = 'tracks';
      else if (state.mode === 'cup') startCup();
      else startRace();
    } else if (id === 'next-race') {
      state.cup.raceNo++;
      startRace();
    } else if (id === 'standings') state.screen = 'standings';
    else if (id === 'rematch') startRace();
    else if (id === 'menu') { state.screen = 'menu'; state.cup = null; newAttract(); }
    else if (id === 'resume') state.screen = 'race';
    else if (id === 'restart') startRace();
    else if (id === 'quit') { state.screen = 'menu'; state.cup = null; newAttract(); }
  }

  let last = performance.now();
  let attractT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    state.time += dt;

    if (input.takeMute()) audio.toggleMute();
    if (input.takePause()) {
      if (state.screen === 'race') state.screen = 'pause';
      else if (state.screen === 'pause') state.screen = 'race';
    }

    const idle = { steer: 0, throttle: 0, brake: 0, handbrake: false, pit: false };

    if (state.screen === 'race' || state.screen === 'pause' || state.screen === 'results') {
      const race = state.race;
      if (state.screen === 'race') {
        const driving = input.driving();
        race.update(dt, driving, hooks);
        audio.update(race.player, race.env, race.phase === 'racing');
        if (race.player.scraping > 0.18) audio.thud();
      }
      state.cam.follow(race.player, state.screen === 'race' ? dt : 0, race.track);
      renderRace(ctx, race, state.cam, state.time);
      drawHud(ctx, race, W, H);
      if (state.screen === 'pause') {
        handleButtons(drawPause(ctx, W, H));
      } else if (state.screen === 'results') {
        handleButtons(drawResults(ctx, W, H, race, state.mode === 'cup' ? state.cup : null));
      }
      return;
    }

    // Menu-family screens over the attract race.
    attractT += dt;
    if (attractT > 45) { attractT = 0; newAttract(); }
    state.attract.update(dt, idle);
    const focus = state.attract.cars[Math.floor(state.time / 9) % state.attract.cars.length];
    state.attractCam.follow(focus, dt, state.attract.track);
    renderRace(ctx, state.attract, state.attractCam, state.time);

    let buttons = [];
    if (state.screen === 'menu') buttons = drawMenu(ctx, W, H, state);
    else if (state.screen === 'garage') buttons = drawGarage(ctx, W, H, state, trackMaps);
    else if (state.screen === 'tracks') buttons = drawTrackSelect(ctx, W, H, state, trackMaps);
    else if (state.screen === 'help') buttons = drawHelp(ctx, W, H);
    else if (state.screen === 'standings') buttons = drawStandings(ctx, W, H, state.cup);
    handleButtons(buttons);
  }
  requestAnimationFrame(frame);

  // Keyboard shortcuts on menu screens.
  window.addEventListener('keydown', (e) => {
    if (state.screen === 'garage') {
      if (e.key === 'ArrowLeft') state.carIdx = (state.carIdx + 3) % 4;
      if (e.key === 'ArrowRight') state.carIdx = (state.carIdx + 1) % 4;
      if (e.key === 'Enter') {
        audio.ensure();
        if (state.mode === 'cup') startCup(); else state.screen = 'tracks';
      }
    } else if (state.screen === 'tracks') {
      if (e.key === 'ArrowLeft') state.trackIdx = (state.trackIdx + 2) % 3;
      if (e.key === 'ArrowRight') state.trackIdx = (state.trackIdx + 1) % 3;
      if (e.key === 'Enter') { audio.ensure(); startRace(); }
    } else if (state.screen === 'menu' && e.key === 'Enter') {
      state.mode = 'cup';
      state.screen = 'garage';
    }
  });

  void POINTS;
}
