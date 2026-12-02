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
];

function wheel(ctx, x, y, w, h, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer || 0);
  ctx.fillStyle = '#14161a';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#3a3f47';
  ctx.fillRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2);
  ctx.restore();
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
    // Kart: exposed wheels, tiny body, roll hoop, big rear wing.
    wheel(ctx, L * 0.34, -W * 0.58, 5, 3.4, steer);
    wheel(ctx, L * 0.34, W * 0.58, 5, 3.4, steer);
    wheel(ctx, -L * 0.36, -W * 0.62, 6, 4.2, 0);
    wheel(ctx, -L * 0.36, W * 0.62, 6, 4.2, 0);
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(L * 0.3, -W * 0.34, -L * 0.1, -W * 0.36);
    ctx.lineTo(-L * 0.42, -W * 0.3);
    ctx.lineTo(-L * 0.42, W * 0.3);
    ctx.lineTo(-L * 0.1, W * 0.36);
    ctx.quadraticCurveTo(L * 0.3, W * 0.34, L * 0.5, 0);
    ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L * 0.52, -W * 0.55, 3.4, W * 1.1); // rear wing
    ctx.fillStyle = '#20242c';
    ctx.beginPath(); ctx.arc(-L * 0.12, 0, W * 0.3, 0, Math.PI * 2); ctx.fill(); // driver helmet area
    ctx.fillStyle = car.glass;
    ctx.beginPath(); ctx.arc(-L * 0.12, 0, W * 0.19, 0, Math.PI * 2); ctx.fill();
  } else if (car.id === 'bruiser') {
    // Muscle: long flat hood, wide rear haunches, roof set far back.
    wheel(ctx, L * 0.3, -W * 0.52, 6.4, 3.6, steer);
    wheel(ctx, L * 0.3, W * 0.52, 6.4, 3.6, steer);
    wheel(ctx, -L * 0.32, -W * 0.56, 7.4, 4.6, 0);
    wheel(ctx, -L * 0.32, W * 0.56, 7.4, 4.6, 0);
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, -W * 0.36);
    ctx.lineTo(L * 0.5, W * 0.36);
    ctx.lineTo(L * 0.05, W * 0.44);
    ctx.quadraticCurveTo(-L * 0.3, W * 0.58, -L * 0.5, W * 0.42);
    ctx.lineTo(-L * 0.5, -W * 0.42);
    ctx.quadraticCurveTo(-L * 0.3, -W * 0.58, L * 0.05, -W * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = car.accent; // twin hood stripes
    ctx.fillRect(-L * 0.05, -W * 0.16, L * 0.55, W * 0.1);
    ctx.fillRect(-L * 0.05, W * 0.06, L * 0.55, W * 0.1);
    ctx.fillStyle = car.glass;
    ctx.fillRect(-L * 0.34, -W * 0.3, L * 0.3, W * 0.6);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.52, -W * 0.4, 3, W * 0.8); // rear spoiler lip
  } else if (car.id === 'longtail') {
    // Longtail: teardrop body, centre fin, narrow nose, big diffuser wing.
    wheel(ctx, L * 0.3, -W * 0.5, 6, 3.2, steer);
    wheel(ctx, L * 0.3, W * 0.5, 6, 3.2, steer);
    wheel(ctx, -L * 0.34, -W * 0.52, 6.6, 3.8, 0);
    wheel(ctx, -L * 0.34, W * 0.52, 6.6, 3.8, 0);
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.moveTo(L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.34, -W * 0.4, -L * 0.05, -W * 0.42);
    ctx.quadraticCurveTo(-L * 0.42, -W * 0.34, -L * 0.5, -W * 0.14);
    ctx.lineTo(-L * 0.5, W * 0.14);
    ctx.quadraticCurveTo(-L * 0.42, W * 0.34, -L * 0.05, W * 0.42);
    ctx.quadraticCurveTo(L * 0.34, W * 0.4, L * 0.52, 0);
    ctx.fill();
    ctx.fillStyle = car.accent; // centre fin
    ctx.beginPath();
    ctx.moveTo(L * 0.08, 0);
    ctx.lineTo(-L * 0.5, -W * 0.07);
    ctx.lineTo(-L * 0.5, W * 0.07);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = car.glass;
    ctx.beginPath(); ctx.ellipse(L * 0.14, 0, L * 0.13, W * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.54, -W * 0.58, 3.2, W * 1.16); // rear wing
  } else {
    // Kestrel GT: low wedge, canopy forward, ducktail spoiler.
    wheel(ctx, L * 0.31, -W * 0.52, 6.2, 3.4, steer);
    wheel(ctx, L * 0.31, W * 0.52, 6.2, 3.4, steer);
    wheel(ctx, -L * 0.32, -W * 0.54, 6.8, 4, 0);
    wheel(ctx, -L * 0.32, W * 0.54, 6.8, 4, 0);
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.moveTo(L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.36, -W * 0.46, L * 0.02, -W * 0.48);
    ctx.lineTo(-L * 0.42, -W * 0.44);
    ctx.quadraticCurveTo(-L * 0.52, -W * 0.2, -L * 0.52, 0);
    ctx.quadraticCurveTo(-L * 0.52, W * 0.2, -L * 0.42, W * 0.44);
    ctx.lineTo(L * 0.02, W * 0.48);
    ctx.quadraticCurveTo(L * 0.36, W * 0.46, L * 0.52, 0);
    ctx.fill();
    ctx.fillStyle = car.accent; // racing stripe
    ctx.fillRect(-L * 0.5, -W * 0.09, L * 1.0, W * 0.18);
    ctx.fillStyle = car.glass;
    ctx.beginPath(); ctx.ellipse(L * 0.08, 0, L * 0.17, W * 0.27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-L * 0.54, -W * 0.46, 2.6, W * 0.92);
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
