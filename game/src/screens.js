// screens.js — menus, selection screens, results and standings.
//
// Screens draw over the live attract-mode race so the game always feels
// alive behind the interface. Buttons are hit-tested by main.js through
// the `buttons` array each draw returns. The garage screen doubles as the
// depth showcase: four distinct cars with stat bars beside three circuit
// maps with their corner counts and weather.

import { CARS } from './cars.js';
import { drawCar } from './cars.js';
import { TRACKS } from './tracks.js';
import { fmtTime, POINTS } from './race.js';

const GOLD = '#ffd75e';
const TEXT = '#eaf3ff';
const DIM = '#9db8d4';

function shadePanel(ctx, W, H, alpha = 0.62) {
  ctx.fillStyle = `rgba(6,12,20,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function title(ctx, W, y, big, small) {
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '900 64px "Segoe UI", sans-serif';
  ctx.fillText(big, W / 2, y);
  if (small) {
    ctx.fillStyle = TEXT;
    ctx.font = '600 20px "Segoe UI", sans-serif';
    ctx.fillText(small, W / 2, y + 38);
  }
}

function button(ctx, buttons, id, x, y, w, h, label, sub, active) {
  ctx.fillStyle = active ? 'rgba(255,215,94,0.22)' : 'rgba(16,28,44,0.85)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = active ? GOLD : 'rgba(150,190,230,0.4)';
  ctx.lineWidth = active ? 2.4 : 1.4;
  ctx.stroke();
  ctx.fillStyle = active ? GOLD : TEXT;
  ctx.font = '800 21px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 - (sub ? 9 : 0));
  if (sub) {
    ctx.fillStyle = DIM;
    ctx.font = '600 13px "Segoe UI", sans-serif';
    ctx.fillText(sub, x + w / 2, y + h / 2 + 16);
  }
  buttons.push({ id, x, y, w, h });
}

export function drawMenu(ctx, W, H, state) {
  shadePanel(ctx, W, H, 0.55);
  title(ctx, W, 150, 'TIDELOCK GP', '4 circuits · 4 cars · 10 racers · brake duels, pit stops & mid-race rain');
  const buttons = [];
  const bw = 340, bh = 64, x = W / 2 - bw / 2;
  button(ctx, buttons, 'cup', x, 250, bw, bh, 'CHAMPIONSHIP CUP', '3 races · points 10-8-6-5-4-3-2-1', state.hover === 'cup');
  button(ctx, buttons, 'single', x, 330, bw, bh, 'SINGLE RACE', 'Pick a circuit, beat 7 rivals', state.hover === 'single');
  button(ctx, buttons, 'timeattack', x, 410, bw, bh, 'TIME ATTACK', 'Chase your own ghost', state.hover === 'timeattack');
  button(ctx, buttons, 'help', x, 490, bw, bh, 'HOW TO RACE', 'Controls & race craft', state.hover === 'help');
  ctx.fillStyle = DIM;
  ctx.font = '600 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Brake early for hairpins · slipstream to pass · pit before your tires die', W / 2, 620);
  ctx.fillText('Harbourlight turns wet on lap two. Twin Peaks hides snow on the racing line.', W / 2, 646);
  return buttons;
}

function statBar(ctx, x, y, w, label, frac) {
  ctx.fillStyle = DIM;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 62, y - 5, w, 9);
  ctx.fillStyle = GOLD;
  ctx.fillRect(x + 62, y - 5, w * Math.max(0.05, Math.min(1, frac)), 9);
}

export function drawGarage(ctx, W, H, state, trackMaps) {
  shadePanel(ctx, W, H, 0.78);
  title(ctx, W, 92, 'CHOOSE YOUR CAR', state.mode === 'cup' ? 'Championship Cup — same car all three races' : 'Four machines, four tempers');
  const buttons = [];
  const cardW = 284, cardH = 430, gap = 18;
  const x0 = (W - (cardW * 4 + gap * 3)) / 2;
  const y0 = 168;
  CARS.forEach((car, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = state.carIdx === i;
    ctx.fillStyle = selected ? 'rgba(255,215,94,0.13)' : 'rgba(14,24,38,0.9)';
    ctx.beginPath(); ctx.roundRect(x, y0, cardW, cardH, 12); ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(150,190,230,0.35)';
    ctx.lineWidth = selected ? 3 : 1.4;
    ctx.stroke();
    // Big silhouette on a podium disc.
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.arc(x + cardW / 2, y0 + 108, 78, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x + cardW / 2, y0 + 108);
    ctx.rotate(-0.5);
    ctx.scale(3.4, 3.4);
    drawCar(ctx, car, { number: i + 1 });
    ctx.restore();
    ctx.fillStyle = selected ? GOLD : TEXT;
    ctx.font = '800 24px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(car.name, x + cardW / 2, y0 + 216);
    ctx.fillStyle = DIM;
    ctx.font = '600 13px "Segoe UI", sans-serif';
    wrapText(ctx, car.blurb, x + cardW / 2, y0 + 240, cardW - 30, 17);
    const bx = x + 24, bw = cardW - 110;
    statBar(ctx, bx, y0 + 292, bw, 'SPEED', (car.topSpeed - 290) / 80);
    statBar(ctx, bx, y0 + 316, bw, 'ACCEL', (car.accel - 100) / 45);
    statBar(ctx, bx, y0 + 340, bw, 'GRIP', (car.grip - 6.5) / 4);
    statBar(ctx, bx, y0 + 364, bw, 'BRAKE', (car.brake - 165) / 80);
    statBar(ctx, bx, y0 + 388, bw, 'TIRES', 1 - (car.wear - 0.7) / 0.9);
    buttons.push({ id: `car-${i}`, x, y: y0, w: cardW, h: cardH });
  });

  // Circuit strip: three maps with the facts that matter.
  const sy = y0 + cardH + 26;
  ctx.fillStyle = TEXT;
  ctx.font = '800 19px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.mode === 'cup' ? 'CUP ORDER' : 'CIRCUITS', W / 2, sy);
  TRACKS.forEach((t, i) => {
    const colW = (cardW * 4 + gap * 3) / 3;
    const x = x0 + i * colW;
    const map = trackMaps[i];
    drawTrackMap(ctx, map, x + 10, sy + 14, 150, 104);
    ctx.fillStyle = GOLD;
    ctx.font = '800 16px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${t.name}`, x + 168, sy + 34);
    ctx.fillStyle = DIM;
    ctx.font = '600 13px "Segoe UI", sans-serif';
    ctx.fillText(`${map.corners} corners · ${(map.length / 1000).toFixed(1)} km`, x + 168, sy + 56);
    ctx.fillText(t.theme === 'harbour' ? 'Night · rain lap 2' : t.theme === 'alpine' ? 'Snow patches' : 'Dawn · sea breeze', x + 168, sy + 76);
    ctx.fillText(`${t.laps} laps · pit lane open`, x + 168, sy + 96);
  });

  button(ctx, buttons, 'race', W / 2 - 150, H - 92, 300, 58, state.mode === 'cup' ? 'START CUP' : 'TO THE GRID', '', state.hover === 'race');
  button(ctx, buttons, 'back', 28, H - 92, 150, 58, 'BACK', '', state.hover === 'back');
  return buttons;
}

export function drawTrackSelect(ctx, W, H, state, trackMaps) {
  shadePanel(ctx, W, H, 0.78);
  title(ctx, W, 92, 'CHOOSE CIRCUIT', 'Each track asks a different question');
  const buttons = [];
  const cardW = 380, cardH = 470, gap = 22;
  const x0 = (W - (cardW * 3 + gap * 2)) / 2;
  const y0 = 168;
  TRACKS.forEach((t, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = state.trackIdx === i;
    ctx.fillStyle = selected ? 'rgba(255,215,94,0.13)' : 'rgba(14,24,38,0.9)';
    ctx.beginPath(); ctx.roundRect(x, y0, cardW, cardH, 12); ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(150,190,230,0.35)';
    ctx.lineWidth = selected ? 3 : 1.4;
    ctx.stroke();
    drawTrackMap(ctx, trackMaps[i], x + 30, y0 + 26, cardW - 60, 220);
    ctx.fillStyle = selected ? GOLD : TEXT;
    ctx.font = '800 26px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.name, x + cardW / 2, y0 + 286);
    ctx.fillStyle = DIM;
    ctx.font = '600 14px "Segoe UI", sans-serif';
    wrapText(ctx, t.tagline, x + cardW / 2, y0 + 314, cardW - 44, 19);
    ctx.fillStyle = TEXT;
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText(`${trackMaps[i].corners} corners · ${(trackMaps[i].length / 1000).toFixed(1)} km · ${t.laps} laps`, x + cardW / 2, y0 + 376);
    ctx.fillStyle = GOLD;
    ctx.font = '700 14px "Segoe UI", sans-serif';
    const feature = t.theme === 'harbour' ? 'RAIN ON LAP 2 · WALLS' : t.theme === 'alpine' ? 'FIGURE-EIGHT · SNOW PATCHES' : 'COASTAL ESSES · SEA VIEW';
    ctx.fillText(feature, x + cardW / 2, y0 + 404);
    buttons.push({ id: `track-${i}`, x, y: y0, w: cardW, h: cardH });
  });
  button(ctx, buttons, 'race', W / 2 - 150, H - 92, 300, 58, 'TO THE GRID', '', state.hover === 'race');
  button(ctx, buttons, 'back', 28, H - 92, 150, 58, 'BACK', '', state.hover === 'back');
  return buttons;
}

function drawTrackMap(ctx, map, x, y, w, h) {
  const b = map.bounds;
  const s = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY));
  const ox = x + (w - (b.maxX - b.minX) * s) / 2;
  const oy = y + (h - (b.maxY - b.minY) * s) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  map.points.forEach((p, i) => {
    const px = ox + (p.x - b.minX) * s, py = oy + (p.y - b.minY) * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  const p0 = map.points[0];
  ctx.fillRect(ox + (p0.x - b.minX) * s - 3, oy + (p0.y - b.minY) * s - 3, 6, 6);
}

export function drawResults(ctx, W, H, race, cup) {
  shadePanel(ctx, W, H, 0.8);
  const results = race.results();
  const playerRow = results.find((r) => r.isPlayer);
  title(ctx, W, 96, playerRow.position === 1 ? 'VICTORY!' : `P${playerRow.position} — ${race.trackDef.name}`, cup ? `Cup race ${cup.raceNo} of 3` : 'Race result');
  const buttons = [];
  const x0 = W / 2 - 360, y0 = 168, w = 720, rowH = 40;
  ctx.fillStyle = 'rgba(14,24,38,0.92)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, results.length * rowH + 56, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,190,230,0.4)';
  ctx.stroke();
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText('POS', x0 + 22, y0 + 28);
  ctx.fillText('DRIVER', x0 + 84, y0 + 28);
  ctx.fillText('CAR', x0 + 220, y0 + 28);
  ctx.fillText('TIME', x0 + 420, y0 + 28);
  ctx.fillText('BEST LAP', x0 + 540, y0 + 28);
  ctx.fillText('PITS', x0 + 640, y0 + 28);
  ctx.textAlign = 'right';
  ctx.fillText('PTS', x0 + w - 22, y0 + 28);
  results.forEach((r, i) => {
    const y = y0 + 56 + i * rowH + rowH / 2;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,215,94,0.16)';
      ctx.fillRect(x0 + 6, y - rowH / 2 + 2, w - 12, rowH - 4);
    }
    ctx.font = '700 16px "Segoe UI", sans-serif';
    ctx.fillStyle = i === 0 ? GOLD : TEXT;
    ctx.textAlign = 'left';
    ctx.fillText(String(r.position), x0 + 22, y);
    ctx.fillText(r.name, x0 + 84, y);
    ctx.fillStyle = DIM;
    ctx.fillText(r.carName, x0 + 220, y);
    ctx.fillStyle = TEXT;
    ctx.fillText(r.time ? fmtTime(r.time) : 'DNF', x0 + 420, y);
    ctx.fillText(fmtTime(r.bestLap), x0 + 540, y);
    ctx.fillText(String(r.pits), x0 + 640, y);
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'right';
    ctx.fillText(String(r.points), x0 + w - 22, y);
  });
  const by = y0 + results.length * rowH + 84;
  if (cup && cup.raceNo < 3) {
    button(ctx, buttons, 'next-race', W / 2 - 170, by, 340, 58, `NEXT: ${TRACKS[cup.raceNo].name.toUpperCase()}`, '', false);
  } else if (cup) {
    button(ctx, buttons, 'standings', W / 2 - 170, by, 340, 58, 'FINAL STANDINGS', '', false);
  } else {
    button(ctx, buttons, 'rematch', W / 2 - 340, by, 320, 58, 'REMATCH', '', false);
    button(ctx, buttons, 'menu', W / 2 + 20, by, 320, 58, 'MAIN MENU', '', false);
  }
  return buttons;
}

export function drawStandings(ctx, W, H, cup) {
  shadePanel(ctx, W, H, 0.82);
  const sorted = [...cup.table].sort((a, b) => b.points - a.points || b.wins - a.wins);
  const champ = sorted[0];
  title(ctx, W, 96, champ.isPlayer ? 'CHAMPION!' : `${champ.name} TAKES THE CUP`, 'Tidelock Championship — final standings');
  const buttons = [];
  const x0 = W / 2 - 320, y0 = 168, w = 640, rowH = 42;
  ctx.fillStyle = 'rgba(14,24,38,0.92)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, sorted.length * rowH + 56, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,190,230,0.4)';
  ctx.stroke();
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText('POS', x0 + 22, y0 + 28);
  ctx.fillText('DRIVER', x0 + 84, y0 + 28);
  ctx.fillText('WINS', x0 + 300, y0 + 28);
  ctx.fillText('PODIUMS', x0 + 400, y0 + 28);
  ctx.textAlign = 'right';
  ctx.fillText('POINTS', x0 + w - 22, y0 + 28);
  sorted.forEach((r, i) => {
    const y = y0 + 56 + i * rowH + rowH / 2;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,215,94,0.16)';
      ctx.fillRect(x0 + 6, y - rowH / 2 + 2, w - 12, rowH - 4);
    }
    ctx.font = '700 17px "Segoe UI", sans-serif';
    ctx.fillStyle = i === 0 ? GOLD : TEXT;
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x0 + 22, y);
    ctx.fillText(r.name, x0 + 84, y);
    ctx.fillText(String(r.wins), x0 + 300, y);
    ctx.fillText(String(r.podiums), x0 + 400, y);
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'right';
    ctx.fillText(String(r.points), x0 + w - 22, y);
  });
  button(ctx, buttons, 'menu', W / 2 - 170, y0 + sorted.length * rowH + 84, 340, 58, 'MAIN MENU', '', false);
  return buttons;
}

export function drawHelp(ctx, W, H) {
  shadePanel(ctx, W, H, 0.85);
  title(ctx, W, 96, 'HOW TO RACE', 'Out-brake them, out-think them, out-last them');
  const buttons = [];
  const x0 = W / 2 - 430, y0 = 160, w = 860;
  ctx.fillStyle = 'rgba(14,24,38,0.92)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, 560, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,190,230,0.4)';
  ctx.stroke();
  const lines = [
    ['DRIVE', 'Arrow keys or WASD — up/down throttle & brake, left/right steer'],
    ['HANDBRAKE', 'Space — cut rear grip to drift hairpins (smoke means it is working)'],
    ['PIT STOP', 'P arms the stop; drive into the yellow PIT box and hold still'],
    ['PAUSE / MUTE', 'Esc pauses · M mutes · Enter confirms'],
    ['', ''],
    ['BRAKE EARLY', 'Hairpins reward braking before the corner, not in it'],
    ['SLIPSTREAM', 'Tuck behind a rival on a straight — the wake lines mean free speed'],
    ['TIRES', 'Sliding wears rubber. Below 40% the car pushes wide — pit or nurse it'],
    ['RAIN', 'Harbourlight turns wet on lap two: brake earlier, steer gently'],
    ['SNOW', 'Twin Peaks snow patches kill grip — cross them straight'],
    ['THE FIELD', 'VEX is ruthless, MIRA is metronomic, DUKE will barge. Watch the tower'],
  ];
  let y = y0 + 46;
  for (const [k, v] of lines) {
    if (!k) { y += 16; continue; }
    ctx.fillStyle = GOLD;
    ctx.font = '800 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(k, x0 + 34, y);
    ctx.fillStyle = TEXT;
    ctx.font = '600 15px "Segoe UI", sans-serif';
    ctx.fillText(v, x0 + 200, y);
    y += 40;
  }
  button(ctx, buttons, 'back', W / 2 - 120, y0 + 560 + 26, 240, 54, 'BACK', '', false);
  return buttons;
}

export function drawPause(ctx, W, H) {
  shadePanel(ctx, W, H, 0.66);
  title(ctx, W, 220, 'PAUSED', 'The field waits for no one — except now');
  const buttons = [];
  button(ctx, buttons, 'resume', W / 2 - 170, 320, 340, 60, 'RESUME', '', false);
  button(ctx, buttons, 'restart', W / 2 - 170, 396, 340, 60, 'RESTART RACE', '', false);
  button(ctx, buttons, 'quit', W / 2 - 170, 472, 340, 60, 'QUIT TO MENU', '', false);
  return buttons;
}

function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = word; yy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function trackMapData(track) {
  return {
    bounds: track.bounds,
    corners: track.corners.length,
    length: track.length,
    points: track.samples.filter((_, i) => i % 3 === 0).map((s) => ({ x: s.x, y: s.y })),
  };
}

export { POINTS };
