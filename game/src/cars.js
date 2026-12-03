// cars.js — the four playable cars and the seven rival drivers.
//
// Each car is a different silhouette with a real handling trade-off, drawn by
// its own path function so the field reads at a glance: a sleek GT wedge, a
// long-hood muscle car, a tiny exposed-wheel kart and a narrow longtail.
// Stats feed physics.js directly (top speed, acceleration, grip, braking,
// drift appetite, tire wear rate).

export const CARS = [
  {
    id: 'kestrel',
    name: 'Kestrel GT',
    blurb: 'Balanced grand tourer — no weakness, no drama',
    topSpeed: 332, accel: 118, grip: 8.6, brake: 210, turn: 2.55,
    drift: 0.5, wear: 1.0, mass: 1.0,
    body: '#e8b23a', accent: '#20242c', glass: '#9fd4e8',
    len: 30, wid: 15,
  },
  {
    id: 'bruiser',
    name: 'Bruiser V8',
    blurb: 'Muscle car — brutal straight-line speed, lazy in corners',
    topSpeed: 352, accel: 136, grip: 7.1, brake: 178, turn: 2.15,
    drift: 0.85, wear: 1.25, mass: 1.25,
    body: '#c33d2e', accent: '#f2e3c8', glass: '#7fb6cc',
    len: 32, wid: 16.5,
  },
  {
    id: 'wasp',
    name: 'Wasp Kart',
    blurb: 'Featherweight kart — dances through hairpins, tops out early',
    topSpeed: 306, accel: 128, grip: 9.4, brake: 236, turn: 3.1,
    drift: 0.35, wear: 0.8, mass: 0.72,
    body: '#3fa7d6', accent: '#f5d13d', glass: '#cfeef7',
    len: 24, wid: 14,
  },
  {
    id: 'longtail',
    name: 'Longtail Aero',
    blurb: 'Downforce special — glued to fast corners, thirsty tires',
    topSpeed: 340, accel: 112, grip: 9.9, brake: 222, turn: 2.7,
    drift: 0.3, wear: 1.45, mass: 0.95,
    body: '#7c4dff', accent: '#e8f6ff', glass: '#a8e6ff',
    len: 33, wid: 14.5,
  },
];

// The seven AI rivals: named drivers with pace, aggression and consistency.
// carIdx picks their machine; liveries differ from the player's four.
export const RIVALS = [
  { name: 'VEX', carIdx: 0, skill: 0.995, aggression: 0.85, consistency: 0.9, body: '#2e3440', accent: '#e8b23a' },
  { name: 'MIRA', carIdx: 3, skill: 0.985, aggression: 0.55, consistency: 0.97, body: '#f2f2f2', accent: '#7c4dff' },
  { name: 'DUKE', carIdx: 1, skill: 0.975, aggression: 0.95, consistency: 0.78, body: '#274e13', accent: '#f2e3c8' },
  { name: 'PIP', carIdx: 2, skill: 0.965, aggression: 0.7, consistency: 0.88, body: '#ff8c42', accent: '#20242c' },
  { name: 'SABLE', carIdx: 0, skill: 0.955, aggression: 0.6, consistency: 0.94, body: '#5b2333', accent: '#f2e3c8' },
  { name: 'ORIN', carIdx: 3, skill: 0.945, aggression: 0.45, consistency: 0.92, body: '#0f4c5c', accent: '#a8e6ff' },
  { name: 'JUNO', carIdx: 2, skill: 0.935, aggression: 0.8, consistency: 0.82, body: '#e63946', accent: '#f5d13d' },
  { name: 'KODA', carIdx: 1, skill: 0.928, aggression: 0.65, consistency: 0.9, body: '#1d7874', accent: '#f2e3c8' },
  { name: 'FENN', carIdx: 0, skill: 0.92, aggression: 0.5, consistency: 0.96, body: '#8a5a2b', accent: '#e8f6ff' },
];

function wheel(ctx, x, y, w, h, steer) {
  // Tire with a light hub so the wheel reads as a wheel at screenshot size.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer || 0);
  ctx.fillStyle = '#101216';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 1.6); ctx.fill();
  ctx.fillStyle = '#454c57';
  ctx.beginPath(); ctx.roundRect(-w / 2 + 1.1, -h / 2 + 1.1, w - 2.2, h - 2.2, 1.2); ctx.fill();
  ctx.fillStyle = '#c8d2de';
  ctx.beginPath(); ctx.arc(0, 0, Math.min(w, h) * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function bodyFill(ctx, car, L, W) {
  // Vertical sheen: lit roofline fading to a darker skirt, so the body has
  // volume instead of reading as a flat sticker.
  const g = ctx.createLinearGradient(0, -W * 0.6, 0, W * 0.6);
  g.addColorStop(0, shadeHex(car.body, 34));
  g.addColorStop(0.45, car.body);
  g.addColorStop(1, shadeHex(car.body, -36));
  return g;
}

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v) => Math.max(0, Math.min(255, v));
  const r = cl((n >> 16) + amt), g = cl(((n >> 8) & 0xff) + amt), b = cl((n & 0xff) + amt);
  return `rgb(${r},${g},${b})`;
}

function outline(ctx) {
  ctx.strokeStyle = 'rgba(10,14,20,0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

function canopy(ctx, car, x, rx, ry) {
  ctx.fillStyle = '#16222e';
  ctx.beginPath(); ctx.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = car.glass;
  ctx.beginPath(); ctx.ellipse(x + rx * 0.18, -ry * 0.18, rx * 0.72, ry * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(x + rx * 0.34, -ry * 0.3, rx * 0.3, ry * 0.22, -0.4, 0, Math.PI * 2); ctx.fill();
}

function headlights(ctx, L, W) {
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath(); ctx.arc(L * 0.47, -W * 0.26, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(L * 0.47, W * 0.26, 1.7, 0, Math.PI * 2); ctx.fill();
}

// Draw a car centred on the origin, nose pointing +x. `car` is a CARS entry
// (or a rival-liveried copy), `opts` carries brake glow, steer and number.
export function drawCar(ctx, car, opts = {}) {
  const L = car.len, W = car.wid;
  const steer = opts.steer || 0;
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(1.5, 2.5, L * 0.56, W * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  if (car.id === 'wasp') {
    // Kart: big exposed wheels on outriggers, tiny body, tall rear wing.
    ctx.strokeStyle = '#20242c';
    ctx.lineWidth = 1.6;
    for (const sx of [L * 0.34, -L * 0.36]) {
      ctx.beginPath(); ctx.moveTo(sx, -W * 0.3); ctx.lineTo(sx, -W * 0.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx, W * 0.3); ctx.lineTo(sx, W * 0.62); ctx.stroke();
    }
    wheel(ctx, L * 0.34, -W * 0.66, 6.4, 4.6, steer);
    wheel(ctx, L * 0.34, W * 0.66, 6.4, 4.6, steer);
    wheel(ctx, -L * 0.36, -W * 0.7, 7.6, 5.6, 0);
    wheel(ctx, -L * 0.36, W * 0.7, 7.6, 5.6, 0);
    ctx.fillStyle = bodyFill(ctx, car, L, W);
    ctx.beginPath();
    ctx.moveTo(L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.3, -W * 0.34, -L * 0.1, -W * 0.36);
    ctx.lineTo(-L * 0.42, -W * 0.3);
    ctx.lineTo(-L * 0.42, W * 0.3);
    ctx.lineTo(-L * 0.1, W * 0.36);
    ctx.quadraticCurveTo(L * 0.3, W * 0.34, L * 0.52, 0);
    ctx.fill(); outline(ctx);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.5, -W * 0.12, 2.4, W * 0.24); // wing strut
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L * 0.56, -W * 0.62, 3.6, W * 1.24); // rear wing
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.56, -W * 0.62, 3.6, 2); ctx.fillRect(-L * 0.56, W * 0.62 - 2, 3.6, 2); // endplates
    canopy(ctx, car, -L * 0.12, W * 0.3, W * 0.3);
    headlights(ctx, L, W);
  } else if (car.id === 'bruiser') {
    // Muscle: long flat hood, wide rear haunches, roof set far back.
    ctx.fillStyle = bodyFill(ctx, car, L, W);
    ctx.beginPath();
    ctx.moveTo(L * 0.52, -W * 0.34);
    ctx.lineTo(L * 0.52, W * 0.34);
    ctx.lineTo(L * 0.05, W * 0.46);
    ctx.quadraticCurveTo(-L * 0.3, W * 0.62, -L * 0.5, W * 0.44);
    ctx.lineTo(-L * 0.5, -W * 0.44);
    ctx.quadraticCurveTo(-L * 0.3, -W * 0.62, L * 0.05, -W * 0.46);
    ctx.closePath();
    ctx.fill(); outline(ctx);
    wheel(ctx, L * 0.3, -W * 0.54, 7.6, 4.4, steer);
    wheel(ctx, L * 0.3, W * 0.54, 7.6, 4.4, steer);
    wheel(ctx, -L * 0.32, -W * 0.58, 8.8, 5.6, 0);
    wheel(ctx, -L * 0.32, W * 0.58, 8.8, 5.6, 0);
    ctx.fillStyle = car.accent; // twin hood stripes
    ctx.fillRect(-L * 0.02, -W * 0.17, L * 0.54, W * 0.11);
    ctx.fillRect(-L * 0.02, W * 0.06, L * 0.54, W * 0.11);
    canopy(ctx, car, -L * 0.2, L * 0.16, W * 0.3);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.54, -W * 0.42, 3.2, W * 0.84); // rear spoiler lip
    headlights(ctx, L, W);
  } else if (car.id === 'longtail') {
    // Longtail: teardrop body, tall centre fin, narrow nose, wide wing.
    ctx.fillStyle = bodyFill(ctx, car, L, W);
    ctx.beginPath();
    ctx.moveTo(L * 0.54, 0);
    ctx.quadraticCurveTo(L * 0.34, -W * 0.42, -L * 0.05, -W * 0.44);
    ctx.quadraticCurveTo(-L * 0.42, -W * 0.34, -L * 0.5, -W * 0.14);
    ctx.lineTo(-L * 0.5, W * 0.14);
    ctx.quadraticCurveTo(-L * 0.42, W * 0.34, -L * 0.05, W * 0.44);
    ctx.quadraticCurveTo(L * 0.34, W * 0.42, L * 0.54, 0);
    ctx.fill(); outline(ctx);
    wheel(ctx, L * 0.3, -W * 0.52, 7.2, 4.2, steer);
    wheel(ctx, L * 0.3, W * 0.52, 7.2, 4.2, steer);
    wheel(ctx, -L * 0.34, -W * 0.54, 7.8, 4.8, 0);
    wheel(ctx, -L * 0.34, W * 0.54, 7.8, 4.8, 0);
    ctx.fillStyle = car.accent; // centre fin
    ctx.beginPath();
    ctx.moveTo(L * 0.1, 0);
    ctx.lineTo(-L * 0.52, -W * 0.08);
    ctx.lineTo(-L * 0.52, W * 0.08);
    ctx.closePath();
    ctx.fill();
    canopy(ctx, car, L * 0.14, L * 0.13, W * 0.24);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.56, -W * 0.62, 3.4, W * 1.24); // rear wing
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L * 0.56, -W * 0.62, 3.4, 2); ctx.fillRect(-L * 0.56, W * 0.62 - 2, 3.4, 2);
    headlights(ctx, L, W);
  } else {
    // Kestrel GT: low wedge, canopy forward, ducktail spoiler.
    ctx.fillStyle = bodyFill(ctx, car, L, W);
    ctx.beginPath();
    ctx.moveTo(L * 0.54, 0);
    ctx.quadraticCurveTo(L * 0.36, -W * 0.48, L * 0.02, -W * 0.5);
    ctx.lineTo(-L * 0.42, -W * 0.46);
    ctx.quadraticCurveTo(-L * 0.52, -W * 0.2, -L * 0.52, 0);
    ctx.quadraticCurveTo(-L * 0.52, W * 0.2, -L * 0.42, W * 0.46);
    ctx.lineTo(L * 0.02, W * 0.5);
    ctx.quadraticCurveTo(L * 0.36, W * 0.48, L * 0.54, 0);
    ctx.fill(); outline(ctx);
    wheel(ctx, L * 0.31, -W * 0.54, 7.4, 4.4, steer);
    wheel(ctx, L * 0.31, W * 0.54, 7.4, 4.4, steer);
    wheel(ctx, -L * 0.32, -W * 0.56, 8, 5, 0);
    wheel(ctx, -L * 0.32, W * 0.56, 8, 5, 0);
    ctx.fillStyle = car.accent; // racing stripe
    ctx.fillRect(-L * 0.5, -W * 0.09, L * 1.02, W * 0.18);
    canopy(ctx, car, L * 0.08, L * 0.17, W * 0.27);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.56, -W * 0.48, 2.8, W * 0.96);
    headlights(ctx, L, W);
  }

  // Brake lights.
  if (opts.braking) {
    ctx.fillStyle = 'rgba(255,60,50,0.95)';
    ctx.fillRect(-L * 0.53, -W * 0.3, 2.2, W * 0.16);
    ctx.fillRect(-L * 0.53, W * 0.14, 2.2, W * 0.16);
  }
  // Race number roundel.
  if (opts.number) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.arc(L * 0.02, 0, W * 0.21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.font = `700 ${Math.round(W * 0.3)}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.number), L * 0.02, 0.5);
  }
}
