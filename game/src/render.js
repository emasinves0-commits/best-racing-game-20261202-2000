// render.js — drawing the world of TIDELOCK GP.
//
// The camera follows the player with lookahead and a speed-sensitive zoom.
// Each circuit theme paints its own ground (dawn coast with animated sea,
// snowfields, a lit harbour at night), then the track ribbon with kerbs,
// the start line, grid slots and pit lane, seeded scenery, grandstands with
// a bobbing crowd, and finally the cars with brake glow, slipstream wakes
// and night headlights. Rain, speed streaks and vignette sell velocity.

import { drawCar } from './cars.js';
import { pitOffset } from './tracks.js';

export class Camera {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.x = 0; this.y = 0; this.zoom = 1;
    this.shake = 0;
  }
  follow(car, dt, track) {
    const look = Math.min(150, car.speed * 0.42);
    const tx = car.x + car.vx * 0.32 + Math.cos(car.heading) * look * 0.4;
    const ty = car.y + car.vy * 0.32 + Math.sin(car.heading) * look * 0.4;
    const k = Math.min(1, dt * 5.2);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    const targetZoom = 1.58 - Math.min(0.34, car.speed / 1200);
    this.zoom += (targetZoom - this.zoom) * Math.min(1, dt * 2.2);
    if (car.scraping > 0.1) this.shake = Math.max(this.shake, 3.2);
    if (!car.onTrack && car.speed > 80) this.shake = Math.max(this.shake, 1.4);
    this.shake *= Math.max(0, 1 - dt * 7);
    const b = track.bounds;
    const vw = this.w / this.zoom / 2, vh = this.h / this.zoom / 2;
    this.x = Math.max(b.minX + vw * 0.4, Math.min(b.maxX - vw * 0.4, this.x));
    this.y = Math.max(b.minY + vh * 0.4, Math.min(b.maxY - vh * 0.4, this.y));
  }
  apply(ctx) {
    const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    ctx.translate(this.w / 2 + sx, this.h / 2 + sy);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x, -this.y);
  }
  visible(x, y, pad = 0) {
    const vw = this.w / this.zoom / 2 + pad, vh = this.h / this.zoom / 2 + pad;
    return Math.abs(x - this.x) < vw && Math.abs(y - this.y) < vh;
  }
}

const THEMES = {
  coast: { ground: '#93a95e', ground2: '#88a055', sand: '#d9c08a', water: '#3d7ea6', water2: '#5b9cc4', track: '#4a4f57', trackEdge: '#e8e4da', kerbA: '#d84a3a', kerbB: '#f4f1e8', pit: '#585d66' },
  alpine: { ground: '#e9eef4', ground2: '#dde6f0', water: '#bcd6ea', water2: '#d5e7f5', track: '#565b63', trackEdge: '#ffffff', kerbA: '#d84a3a', kerbB: '#f4f1e8', pit: '#646a73' },
  harbour: { ground: '#232a33', ground2: '#1c222b', water: '#12222e', water2: '#1b3242', track: '#3d434d', trackEdge: '#ffd75e', kerbA: '#e8b23a', kerbB: '#2b2f36', pit: '#494f59' },
};

export function renderRace(ctx, race, cam, time) {
  const track = race.track;
  const theme = THEMES[track.def.theme];
  ctx.save();
  cam.apply(ctx);
  drawGround(ctx, race, cam, theme, time);
  drawTrack(ctx, race, cam, theme, time);
  drawScenery(ctx, race, cam, theme, time);
  race.particles.draw(ctx, cam);
  drawGhost(ctx, race);
  drawCars(ctx, race, cam, time);
  drawWeather(ctx, race, cam, time);
  ctx.restore();
}

function drawGround(ctx, race, cam, theme, time) {
  const b = race.track.bounds;
  ctx.fillStyle = theme.ground;
  ctx.fillRect(b.minX - 400, b.minY - 400, b.maxX - b.minX + 800, b.maxY - b.minY + 800);
  // Mowing stripes / texture bands for motion reference.
  ctx.fillStyle = theme.ground2;
  const band = 130;
  const x0 = Math.floor((cam.x - cam.w) / band) * band;
  for (let x = x0; x < cam.x + cam.w; x += band * 2) {
    ctx.fillRect(x, cam.y - cam.h, band, cam.h * 2);
  }
  if (race.track.def.theme === 'coast') {
    // Sand band hugging the shoreline, then animated sea.
    ctx.fillStyle = theme.sand;
    ctx.beginPath();
    ctx.moveTo(1960, -300);
    ctx.lineTo(2900, -300); ctx.lineTo(2900, 2100); ctx.lineTo(1960, 2100);
    for (let y = 2100; y > -300; y -= 60) {
      ctx.lineTo(1960 + Math.sin(y * 0.02 + time * 1.4) * 26, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = theme.water;
    ctx.beginPath();
    ctx.moveTo(2050, -300);
    ctx.lineTo(2900, -300); ctx.lineTo(2900, 2100); ctx.lineTo(2050, 2100);
    for (let y = 2100; y > -300; y -= 60) {
      ctx.lineTo(2050 + Math.sin(y * 0.02 + time * 1.4) * 26, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let y = 2100; y > -300; y -= 60) {
      const x = 2050 + Math.sin(y * 0.02 + time * 1.4) * 26;
      if (y === 2100) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Sun glitter path.
    ctx.fillStyle = 'rgba(255,220,150,0.10)';
    for (let i = 0; i < 26; i++) {
      const gx = 2150 + ((i * 173 + Math.floor(time * 2) * 37) % 620);
      const gy = ((i * 251) % 2000) - 100;
      ctx.fillRect(gx, gy, 26, 3);
    }
  }
  if (race.track.def.theme === 'harbour') {
    // Dock water along the south edge with lamp reflections.
    ctx.fillStyle = theme.water;
    ctx.fillRect(b.minX - 400, 1660, b.maxX - b.minX + 800, 700);
    ctx.fillStyle = theme.water2;
    for (let i = 0; i < 40; i++) {
      const gx = ((i * 197 + Math.floor(time * 3) * 53) % 2400);
      ctx.fillRect(gx, 1700 + (i * 89) % 300, 30, 2.5);
    }
  }
  // Drifting cloud shadows (coast + alpine).
  if (race.track.def.theme !== 'harbour') {
    ctx.fillStyle = 'rgba(40,60,90,0.10)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 733 + time * 14) % 2800) - 200;
      const cy = (i * 431) % 1900;
      ctx.beginPath(); ctx.ellipse(cx, cy, 210, 90, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// A true ribbon: outer edge forward, inner edge back, so fill() paints the
// band between them instead of the whole infield.
function ribbonPath(ctx, samples, halfWidth) {
  const m = samples.length;
  ctx.beginPath();
  for (let i = 0; i <= m; i++) {
    const s = samples[i % m];
    const x = s.x + s.nx * halfWidth, y = s.y + s.ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = m; i >= 0; i--) {
    const s = samples[i % m];
    ctx.lineTo(s.x - s.nx * halfWidth, s.y - s.ny * halfWidth);
  }
  ctx.closePath();
}

function drawTrack(ctx, race, cam, theme, time) {
  const track = race.track;
  const samples = track.samples;
  const halfW = track.def.width / 2;
  const m = samples.length;

  // Runoff apron.
  ribbonPath(ctx, samples, halfW + 16);
  ctx.fillStyle = race.track.def.theme === 'alpine' ? '#f4f8fc' : 'rgba(0,0,0,0.16)';
  ctx.fill();

  // Kerbs on cornering stretches.
  for (let i = 0; i < m; i++) {
    const s = samples[i];
    if (Math.abs(s.curve) < 0.0028) continue;
    if (!cam.visible(s.x, s.y, 160)) continue;
    const side = s.curve > 0 ? 1 : -1;
    const a = samples[(i + 1) % m];
    ctx.strokeStyle = i % 2 === 0 ? theme.kerbA : theme.kerbB;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s.x + s.nx * side * (halfW + 3), s.y + s.ny * side * (halfW + 3));
    ctx.lineTo(a.x + a.nx * side * (halfW + 3), a.y + a.ny * side * (halfW + 3));
    ctx.stroke();
  }

  // Asphalt ribbon.
  ribbonPath(ctx, samples, halfW);
  const grad = ctx.createLinearGradient(cam.x - 400, cam.y - 400, cam.x + 400, cam.y + 400);
  grad.addColorStop(0, theme.track);
  grad.addColorStop(1, shade(theme.track, -14));
  ctx.fillStyle = grad;
  ctx.fill();

  // Snow patches.
  for (const p of track.patches) {
    ctx.fillStyle = 'rgba(250,252,255,0.85)';
    ctx.beginPath();
    const span = p.end - p.start;
    for (let k = 0; k <= span; k++) {
      const s = samples[(p.start + k) % m];
      const x = s.x + s.nx * halfW * 0.8, y = s.y + s.ny * halfW * 0.8;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let k = span; k >= 0; k--) {
      const s = samples[(p.start + k) % m];
      ctx.lineTo(s.x - s.nx * halfW * 0.8, s.y - s.ny * halfW * 0.8);
    }
    ctx.closePath(); ctx.fill();
  }

  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([16, 20]);
  ctx.beginPath();
  for (let i = 0; i <= m; i += 2) {
    const s = samples[i % m];
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Edge lines.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = theme.trackEdge;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i <= m; i++) {
      const s = samples[i % m];
      const x = s.x + s.nx * side * (halfW - 2), y = s.y + s.ny * side * (halfW - 2);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  drawPitLane(ctx, race, theme);
  drawStartLine(ctx, race);
  drawGrid(ctx, race);
  drawCornerSigns(ctx, race, cam);

  // Street walls for the harbour.
  if (race.track.def.theme === 'harbour') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < m; i += 2) {
        const s = samples[i];
        if (!cam.visible(s.x, s.y, 140)) continue;
        const x = s.x + s.nx * side * (halfW + 10), y = s.y + s.ny * side * (halfW + 10);
        ctx.fillStyle = i % 4 === 0 ? '#e8b23a' : '#dfe6ee';
        ctx.save();
        ctx.translate(x, y); ctx.rotate(s.angle);
        ctx.fillRect(-8, -3.4, 16, 6.8);
        ctx.restore();
      }
    }
  }
}

function drawPitLane(ctx, race, theme) {
  const track = race.track;
  const samples = track.samples;
  const m = samples.length;
  const pitLat = pitOffset(track);
  const halfW = track.def.width / 2;
  const span = ((track.pit.out - track.pit.in) % m + m) % m;
  ctx.beginPath();
  for (let k = 0; k <= span; k++) {
    const s = samples[(track.pit.in + k) % m];
    const x = s.x + s.nx * (pitLat + 15), y = s.y + s.ny * (pitLat + 15);
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let k = span; k >= 0; k--) {
    const s = samples[(track.pit.in + k) % m];
    ctx.lineTo(s.x + s.nx * (pitLat - 15), s.y + s.ny * (pitLat - 15));
  }
  ctx.closePath();
  ctx.fillStyle = theme.pit;
  ctx.fill();
  // Pit wall between lane and track.
  ctx.strokeStyle = '#dfe6ee';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let k = 0; k <= span; k++) {
    const s = samples[(track.pit.in + k) % m];
    const x = s.x + s.nx * (pitLat + 16), y = s.y + s.ny * (pitLat + 16);
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Service box.
  const b = samples[track.pit.box];
  ctx.save();
  ctx.translate(b.x + b.nx * pitLat, b.y + b.ny * pitLat);
  ctx.rotate(b.angle);
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-20, -13, 40, 26);
  ctx.fillStyle = '#ffd75e';
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PIT', 0, 0);
  ctx.restore();
  // Entry/exit arrows.
  for (const idx of [track.pit.in, track.pit.out]) {
    const s = samples[idx];
    ctx.save();
    ctx.translate(s.x + s.nx * (pitLat + 4), s.y + s.ny * (pitLat + 4));
    ctx.rotate(s.angle);
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  void halfW;
}

function drawStartLine(ctx, race) {
  const track = race.track;
  const s = track.samples[0];
  const halfW = track.def.width / 2;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const cell = 9;
  const cols = Math.floor(track.def.width / cell);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f4f4f4' : '#14161a';
      ctx.fillRect(-cell + r * cell, -halfW + c * cell, cell, cell);
    }
  }
  // Start gantry posts.
  ctx.fillStyle = '#20242c';
  ctx.fillRect(-3, -halfW - 14, 6, 12);
  ctx.fillRect(-3, halfW + 2, 6, 12);
  ctx.restore();
}

function drawGrid(ctx, race) {
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (const g of race.track.grid) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.strokeRect(-17, -10, 34, 20);
    ctx.restore();
  }
}

function drawCornerSigns(ctx, race, cam) {
  const track = race.track;
  for (const c of track.corners) {
    const s = track.samples[c.idx];
    if (!cam.visible(s.x, s.y, 200)) continue;
    const side = c.curve > 0 ? -1 : 1;
    const x = s.x + s.nx * side * (track.def.width / 2 + 30);
    const y = s.y + s.ny * side * (track.def.width / 2 + 30);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#141a22';
    ctx.fillRect(-52, -11, 104, 22);
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-52, -11, 104, 22);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`T${c.num} ${c.name}`.toUpperCase(), 0, 0);
    ctx.restore();
  }
}

function drawScenery(ctx, race, cam, theme, time) {
  const track = race.track;
  for (const p of track.scenery) {
    if (!cam.visible(p.x, p.y, 90)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r);
    ctx.scale(p.s, p.s);
    drawProp(ctx, p, theme, time, race.track.def.theme);
    ctx.restore();
  }
  // Grandstands with a bobbing crowd.
  for (const st of track.stands) {
    if (!cam.visible(st.x, st.y, 170)) continue;
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.angle);
    ctx.fillStyle = '#2b3442';
    ctx.fillRect(-64, -16, 128, 32);
    ctx.fillStyle = '#3d4a5e';
    ctx.fillRect(-64, -20, 128, 6);
    const cols = ['#e8b23a', '#d84a3a', '#3fa7d6', '#f4f1e8', '#7c4dff', '#4caf7d'];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 22; c++) {
        const bob = Math.sin(time * 3.2 + st.seed + c * 1.7 + r * 2.3) * 1.6;
        ctx.fillStyle = cols[(c * 3 + r * 7) % cols.length];
        ctx.beginPath();
        ctx.arc(-58 + c * 5.4, -9 + r * 8 + bob, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // Start gantry: posts either side, banner spanning the track.
  const s0 = track.samples[0];
  if (cam.visible(s0.x, s0.y, 240)) {
    ctx.save();
    ctx.translate(s0.x, s0.y);
    ctx.rotate(s0.angle);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-3, -track.def.width / 2 - 16, 6, 14);
    ctx.fillRect(-3, track.def.width / 2 + 2, 6, 14);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#141a22';
    ctx.fillRect(-track.def.width / 2 - 16, -8, track.def.width + 32, 16);
    ctx.fillStyle = '#ffd75e';
    ctx.font = '800 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TIDELOCK GP', 0, 0);
    ctx.restore();
  }
}

function drawProp(ctx, p, theme, time, themeName) {
  switch (p.kind) {
    case 'tree': {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(3, 4, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3e7d44';
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4c9953';
      ctx.beginPath(); ctx.arc(-4, -4, 10, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pine': {
      ctx.fillStyle = 'rgba(60,90,130,0.20)';
      ctx.beginPath(); ctx.ellipse(3, 4, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c5f46';
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(11, 6); ctx.lineTo(-11, 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f8fc';
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(5, -8); ctx.lineTo(-5, -8);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'rock': {
      ctx.fillStyle = themeName === 'alpine' ? '#aebfd2' : '#8d8578';
      ctx.beginPath();
      ctx.moveTo(-12, 6); ctx.lineTo(-4, -9); ctx.lineTo(8, -6); ctx.lineTo(13, 5);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'umbrella': {
      const cols = ['#d84a3a', '#3fa7d6', '#e8b23a'];
      ctx.fillStyle = cols[Math.floor(p.v * 3) % 3];
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'boat': {
      ctx.fillStyle = '#f4f1e8';
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(10, -5); ctx.lineTo(16, 0); ctx.lineTo(10, 5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8d8578';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
      ctx.fillStyle = '#d84a3a';
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, -2); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();
      break;
    }
    case 'chalet': {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(-14, -9, 28, 18);
      ctx.fillStyle = '#f4f8fc';
      ctx.beginPath(); ctx.moveTo(-17, -9); ctx.lineTo(0, -18); ctx.lineTo(17, -9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd75e';
      ctx.fillRect(-8, -3, 5, 5); ctx.fillRect(4, -3, 5, 5);
      break;
    }
    case 'container': {
      const cols = ['#b5523c', '#3c6eb5', '#4c9953', '#c9a227'];
      const base = cols[Math.floor(p.v * 4) % 4];
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-19, -6, 38, 17);
      ctx.fillStyle = base;
      ctx.fillRect(-18, -9, 36, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-18, -9, 36, 4);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      for (let i = -14; i < 18; i += 6) { ctx.beginPath(); ctx.moveTo(i, -9); ctx.lineTo(i, 7); ctx.stroke(); }
      break;
    }
    case 'crane': {
      // Dockside gantry crane: two legs, long jib, hanging container.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-16, 10, 44, 5);
      ctx.strokeStyle = '#e8b23a';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-13, 12); ctx.lineTo(-13, -18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, 12); ctx.lineTo(9, -18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(26, -18); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13, -6); ctx.lineTo(9, -14); ctx.stroke();
      ctx.strokeStyle = '#dfe6ee';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(20, -18); ctx.lineTo(20, -6); ctx.stroke();
      ctx.fillStyle = '#3c6eb5';
      ctx.fillRect(13, -6, 14, 7);
      ctx.fillStyle = '#2b3442';
      ctx.fillRect(-17, -22, 7, 6);
      break;
    }
    case 'lamp': {
      ctx.fillStyle = '#2b3442';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
      glow.addColorStop(0, 'rgba(255,220,140,0.5)');
      glow.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'warehouse': {
      ctx.fillStyle = '#39424f';
      ctx.fillRect(-24, -14, 48, 28);
      ctx.fillStyle = '#4a5566';
      ctx.fillRect(-24, -14, 48, 6);
      ctx.fillStyle = 'rgba(255,215,94,0.8)';
      for (let i = -18; i < 20; i += 9) ctx.fillRect(i, -2, 5, 4);
      break;
    }
    case 'flag': {
      ctx.strokeStyle = '#dfe6ee';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -12); ctx.stroke();
      const wave = Math.sin(time * 4 + p.v * 20) * 2.4;
      ctx.fillStyle = p.v > 0.5 ? '#d84a3a' : '#3fa7d6';
      ctx.beginPath();
      ctx.moveTo(0, -12); ctx.lineTo(13, -9 + wave); ctx.lineTo(0, -5);
      ctx.closePath(); ctx.fill();
      break;
    }
    default: break;
  }
}

function drawGhost(ctx, race) {
  const g = race.ghostAt ? race.ghostAt() : null;
  if (!g) return;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.h);
  ctx.globalAlpha = 0.4;
  drawCar(ctx, race.player.def, { number: 0 });
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawCars(ctx, race, cam, time) {
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) {
    if (!cam.visible(car.x, car.y, 120)) continue;
    // Slipstream draft cone: a translucent wake the player can aim for,
    // with streaks streaming past so the free speed reads in a still.
    if (car.slipstream) {
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.heading);
      const L2 = car.def.len * 0.92;
      const cone = ctx.createLinearGradient(L2, 0, L2 + 120, 0);
      cone.addColorStop(0, 'rgba(150,215,255,0.34)');
      cone.addColorStop(1, 'rgba(150,215,255,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(L2, -car.def.wid * 0.9);
      ctx.lineTo(L2 + 120, -car.def.wid * 1.9);
      ctx.lineTo(L2 + 120, car.def.wid * 1.9);
      ctx.lineTo(L2, car.def.wid * 0.9);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(190,230,255,0.85)';
      ctx.lineWidth = 2.6;
      for (const off of [-13, -5, 4, 12]) {
        ctx.beginPath();
        ctx.moveTo(L2 + 6, off);
        ctx.lineTo(L2 + 96 + Math.sin(time * 26 + off * 2) * 10, off * 1.8);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Night headlights.
    if (race.env.night > 0) {
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.heading);
      const beam = ctx.createLinearGradient(0, 0, 150, 0);
      beam.addColorStop(0, 'rgba(255,240,190,0.30)');
      beam.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(car.def.len * 0.45, -5);
      ctx.lineTo(150, -30); ctx.lineTo(150, 30); ctx.lineTo(car.def.len * 0.45, 5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    ctx.scale(1.85, 1.85);
    drawCar(ctx, car.def, {
      braking: car.lastInput && car.lastInput.brake > 0.15,
      steer: car.steerVis,
      number: car.number,
    });
    ctx.restore();
    // Player marker + name tags.
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    if (car.isPlayer) {
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.moveTo(car.x, car.y - car.def.wid * 1.85 - 18);
      ctx.lineTo(car.x - 7, car.y - car.def.wid * 1.85 - 28);
      ctx.lineTo(car.x + 7, car.y - car.def.wid * 1.85 - 28);
      ctx.closePath(); ctx.fill();
    } else if (cam.visible(car.x, car.y, 60)) {
      ctx.fillStyle = 'rgba(10,16,24,0.55)';
      const w = ctx.measureText(car.name).width + 8;
      ctx.fillRect(car.x - w / 2, car.y - car.def.wid * 1.85 - 26, w, 14);
      ctx.fillStyle = '#eaf3ff';
      ctx.fillText(car.name, car.x, car.y - car.def.wid * 1.85 - 16);
    }
    // Pit service progress ring.
    if (car.pitting > 0) {
      ctx.strokeStyle = '#ffd75e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(car.x, car.y, 42, -Math.PI / 2, -Math.PI / 2 + (1 - car.pitting / 2.2) * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawWeather(ctx, race, cam, time) {
  if (race.env.rain > 0.03) {
    ctx.strokeStyle = `rgba(180,210,240,${0.35 * race.env.rain})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const n = Math.floor(90 * race.env.rain);
    for (let i = 0; i < n; i++) {
      const x = cam.x + ((i * 173 + time * 620) % (cam.w / cam.zoom + 200)) - cam.w / cam.zoom / 2 - 100;
      const y = cam.y + ((i * 331 + time * 900) % (cam.h / cam.zoom + 200)) - cam.h / cam.zoom / 2 - 100;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 13);
    }
    ctx.stroke();
    // Wet sheen on the whole scene.
    ctx.fillStyle = `rgba(20,40,70,${0.10 * race.env.rain})`;
    ctx.fillRect(cam.x - cam.w, cam.y - cam.h, cam.w * 2, cam.h * 2);
  }
  // Speed streaks at the frame edges when the player is flying.
  const p = race.player;
  if (p && p.speed > 215) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.4, (p.speed - 215) / 260)})`;
    ctx.lineWidth = 2;
    const hw = cam.w / cam.zoom / 2, hh = cam.h / cam.zoom / 2;
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const y = cam.y + ((i * 211 + time * 1400) % (hh * 2)) - hh;
      const x = cam.x + side * (hw - 30 - (i * 37) % 70);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.cos(p.heading) * 52, y - Math.sin(p.heading) * 52);
      ctx.stroke();
    }
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 0xff) + amt, b = (n & 0xff) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return `rgb(${r},${g},${b})`;
}
