// hud.js — the race interface: lap, position, speed, minimap, tower.
//
// Everything lives in translucent panels at the frame edges so the road
// stays clear. The top bar carries lap and race clock, the big position
// readout sits top-centre, the minimap top-right, the live position tower
// down the left, lap times bottom-left, and the speedometer with tire wear
// and slipstream state bottom-right. Countdown lights and centre messages
// (FINAL LAP, RAIN!, FINISH!) draw over the action.

import { fmtTime, fmtClock } from './race.js';

const PANEL = 'rgba(10,18,28,0.72)';
const EDGE = 'rgba(150,190,230,0.35)';
const TEXT = '#eaf3ff';
const DIM = '#9db8d4';
const GOLD = '#ffd75e';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

export function drawHud(ctx, race, W, H) {
  const player = race.player;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Top-left: lap + clock.
  panel(ctx, 14, 12, 196, 58);
  ctx.fillStyle = GOLD;
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  const lapShown = Math.min(player.lap, race.laps);
  ctx.fillText(race.mode === 'timeattack' ? `LAP ${player.lap}` : `LAP ${lapShown}/${race.laps}`, 26, 32);
  ctx.fillStyle = TEXT;
  ctx.font = '600 16px "Segoe UI", sans-serif';
  ctx.fillText(fmtClock(race.time), 26, 56);

  // Top-centre: position.
  if (race.mode !== 'timeattack') {
    panel(ctx, W / 2 - 86, 12, 172, 58);
    ctx.fillStyle = TEXT;
    ctx.font = '800 30px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`P${player.position || 8}`, W / 2 - 22, 42);
    ctx.fillStyle = DIM;
    ctx.font = '600 17px "Segoe UI", sans-serif';
    ctx.fillText(`/ ${race.cars.length}`, W / 2 + 42, 44);
  }

  drawMinimap(ctx, race, W);
  if (race.mode !== 'timeattack') drawTower(ctx, race);
  drawLapTimes(ctx, race, H);
  drawSpeedo(ctx, race, W, H);
  drawPitBanner(ctx, race, W);
  drawCountdown(ctx, race, W);
  drawMessages(ctx, race, W, H);
  drawWrongWay(ctx, race, W, H);
  ctx.restore();
}

function drawMinimap(ctx, race, W) {
  const track = race.track;
  const b = track.bounds;
  const mw = 196, mh = 150;
  const x0 = W - mw - 14, y0 = 12;
  panel(ctx, x0, y0, mw, mh);
  const sx = (mw - 22) / (b.maxX - b.minX);
  const sy = (mh - 22) / (b.maxY - b.minY);
  const s = Math.min(sx, sy);
  const ox = x0 + (mw - (b.maxX - b.minX) * s) / 2;
  const oy = y0 + (mh - (b.maxY - b.minY) * s) / 2;
  const px = (x) => ox + (x - b.minX) * s;
  const py = (y) => oy + (y - b.minY) * s;
  ctx.strokeStyle = 'rgba(220,232,246,0.9)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const samples = track.samples;
  for (let i = 0; i <= samples.length; i += 3) {
    const sm = samples[i % samples.length];
    if (i === 0) ctx.moveTo(px(sm.x), py(sm.y)); else ctx.lineTo(px(sm.x), py(sm.y));
  }
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = GOLD;
  ctx.fillRect(px(samples[0].x) - 3, py(samples[0].y) - 3, 6, 6);
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? GOLD : car.def.body;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car.isPlayer ? 5 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = DIM;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(track.def.name.toUpperCase(), x0 + 10, y0 + mh - 10);
}

function drawTower(ctx, race) {
  const rows = race.standings || race.cars;
  const x0 = 14, y0 = 84, w = 196, rowH = 24;
  panel(ctx, x0, y0, w, rows.length * rowH + 12);
  ctx.font = '700 13px "Segoe UI", sans-serif';
  rows.forEach((car, i) => {
    const y = y0 + 8 + i * rowH + rowH / 2;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,215,94,0.18)';
      ctx.fillRect(x0 + 4, y - rowH / 2 + 1, w - 8, rowH - 2);
    }
    ctx.fillStyle = car.def.body;
    ctx.fillRect(x0 + 10, y - 6, 12, 12);
    ctx.fillStyle = car.isPlayer ? GOLD : TEXT;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1} ${car.name}`, x0 + 28, y);
    ctx.fillStyle = DIM;
    ctx.textAlign = 'right';
    const gap = i === 0 ? 'LEADER' : car.finished ? 'FIN' : `+${(car.gapAhead || 0).toFixed(1)}`;
    ctx.fillText(gap, x0 + w - 10, y);
  });
}

function drawLapTimes(ctx, race, H) {
  const player = race.player;
  panel(ctx, 14, H - 92, 216, 78);
  ctx.textAlign = 'left';
  ctx.font = '600 14px "Segoe UI", sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('CURRENT', 26, H - 72);
  ctx.fillText('LAST', 26, H - 50);
  ctx.fillText('BEST', 26, H - 28);
  ctx.fillStyle = TEXT;
  ctx.font = '700 15px "Segoe UI", sans-serif';
  ctx.fillText(fmtTime(race.time - player.lapStart), 104, H - 72);
  ctx.fillText(fmtTime(player.lastLap), 104, H - 50);
  ctx.fillStyle = GOLD;
  ctx.fillText(fmtTime(player.bestLap), 104, H - 28);
  if (race.mode === 'timeattack' && race.ghostBest) {
    ctx.fillStyle = DIM;
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.fillText(`GHOST ${fmtTime(race.ghostBest.time)}`, 26, H - 104);
  }
}

function drawSpeedo(ctx, race, W, H) {
  const player = race.player;
  const x0 = W - 232, y0 = H - 118;
  panel(ctx, x0, y0, 218, 104);
  const kmh = Math.round(Math.abs(player.fwdSpeed) * 0.92);
  ctx.textAlign = 'right';
  ctx.fillStyle = TEXT;
  ctx.font = '800 46px "Segoe UI", sans-serif';
  ctx.fillText(String(kmh), x0 + 150, y0 + 36);
  ctx.fillStyle = DIM;
  ctx.font = '600 14px "Segoe UI", sans-serif';
  ctx.fillText('km/h', x0 + 202, y0 + 48);
  // Speed bar.
  const frac = Math.min(1, Math.abs(player.fwdSpeed) / player.def.topSpeed);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x0 + 14, y0 + 62, 190, 7);
  ctx.fillStyle = player.slipstream ? '#8fd0ff' : GOLD;
  ctx.fillRect(x0 + 14, y0 + 62, 190 * frac, 7);
  // Tire wear.
  ctx.fillStyle = DIM;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TIRES', x0 + 14, y0 + 84);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x0 + 62, y0 + 79, 96, 8);
  const wearFrac = 1 - player.wear;
  ctx.fillStyle = wearFrac > 0.45 ? '#4caf7d' : wearFrac > 0.25 ? GOLD : '#e05252';
  ctx.fillRect(x0 + 62, y0 + 79, 96 * wearFrac, 8);
  ctx.fillStyle = TEXT;
  ctx.fillText(`${Math.round(wearFrac * 100)}%`, x0 + 166, y0 + 84);
  if (player.slipstream) {
    const bonus = Math.max(6, Math.round(kmh * 0.18));
    ctx.fillStyle = 'rgba(24,80,130,0.92)';
    ctx.beginPath(); ctx.roundRect(x0 + 58, y0 - 34, 160, 26, 7); ctx.fill();
    ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#dff2ff';
    ctx.font = '800 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DRAFT +${bonus} km/h`, x0 + 138, y0 - 21);
  }
  // Braking duel: out-braking a rival into the apex, priced live.
  // Stacks above the draft chip when both mechanics fire together.
  if (player.brakeDuel) {
    const lift = player.slipstream ? 32 : 0;
    ctx.fillStyle = 'rgba(120,40,14,0.94)';
    ctx.beginPath(); ctx.roundRect(x0 + 34, y0 - 34 - lift, 184, 26, 7); ctx.fill();
    ctx.strokeStyle = '#ffb37a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#ffe8d2';
    ctx.font = '800 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LATE BRAKE +0.4s', x0 + 126, y0 - 21 - lift);
  }
  if (player.pitting > 0) {
    ctx.fillStyle = GOLD;
    ctx.font = '800 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIT STOP…', x0 + 109, y0 + 18);
  } else if (player.pitRequested) {
    ctx.fillStyle = GOLD;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIT ARMED — ENTER LANE', x0 + 109, y0 + 18);
  }
}

// The pit decision, priced in the frame: worn tires cost grip every corner,
// fresh rubber costs about fourteen seconds in the lane. The banner makes
// the trade-off a choice the player reads, not a number they hunt for.
function drawPitBanner(ctx, race, W) {
  const player = race.player;
  if (race.phase !== 'racing' || race.mode === 'timeattack') return;
  if (player.wear < 0.55 || player.lap >= race.laps || player.pitting > 0) return;
  const left = Math.round((1 - player.wear) * 100);
  const w = 430, x = W / 2 - w / 2, y = 80;
  ctx.fillStyle = 'rgba(66,42,6,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 34, 8); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '800 16px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`TIRES ${left}% — PIT NOW? fresh rubber, −14s  [P]`, W / 2, y + 18);
}

function drawCountdown(ctx, race, W) {
  if (race.phase !== 'countdown') return;
  const cx = W / 2, cy = 128;
  panel(ctx, cx - 120, cy - 26, 240, 52);
  for (let i = 0; i < 5; i++) {
    const x = cx - 80 + i * 40;
    const lit = i < race.lights;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(x, cy, 13, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,59,48,0.25)';
      ctx.beginPath(); ctx.arc(x, cy, 20, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawMessages(ctx, race, W, H) {
  let y = H * 0.3;
  for (const msg of race.messages) {
    const a = Math.min(1, msg.ttl / 0.4, (msg.max - msg.ttl) / 0.15 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.textAlign = 'center';
    ctx.font = '800 44px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(8,14,22,0.55)';
    const w = ctx.measureText(msg.text).width + 44;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y - 30, w, msg.sub ? 84 : 60, 10); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.fillText(msg.text, W / 2, y);
    if (msg.sub) {
      ctx.fillStyle = TEXT;
      ctx.font = '600 17px "Segoe UI", sans-serif';
      ctx.fillText(msg.sub, W / 2, y + 30);
    }
    y += 92;
  }
  ctx.globalAlpha = 1;
}

function drawWrongWay(ctx, race, W, H) {
  const p = race.player;
  if (race.phase !== 'racing' || p.finished) return;
  const s = race.track.samples[p.idx];
  const dot = Math.cos(p.heading) * s.tx + Math.sin(p.heading) * s.ty;
  if (dot < -0.35 && p.speed > 40) {
    ctx.fillStyle = 'rgba(160,30,25,0.85)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 110, H - 170, 220, 40, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 20px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WRONG WAY!', W / 2, H - 149);
  }
}
