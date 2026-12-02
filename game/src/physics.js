// physics.js — arcade car dynamics for TIDELOCK GP.
//
// A car is a point with heading and velocity. Each step decomposes velocity
// into forward and lateral parts: the engine and brakes act along the nose,
// tire grip bleeds off lateral velocity (the handbrake cuts rear grip so the
// car drifts), and steering yaws the nose at a rate that fades with speed.
// Surface and weather scale grip and drag: grass and snow patches slow the
// car, rain lengthens braking, worn tires lose bite. Slipstream adds thrust
// behind a rival; car-to-car contact pushes both cars apart with a scrape.

import { nearestSample, onPatch, inPitRange, pitOffset } from './tracks.js';

export function makeCarState(carDef, slot, name, isPlayer, rival) {
  return {
    def: carDef,
    name,
    isPlayer: !!isPlayer,
    rival: rival || null,
    number: slot + 1,
    x: 0, y: 0, heading: 0, vx: 0, vy: 0,
    steerVis: 0,
    idx: 0, lat: 0, onTrack: true, inPit: false, onPatch: false,
    lap: 1, sector: 0, progress: 0, totalDist: 0,
    lapStart: 0, lastLap: null, bestLap: null, lapTimes: [],
    finished: false, finishTime: null,
    wear: 0, pitting: 0, pitRequested: false, pitCount: 0,
    drifting: false, slipstream: false, scraping: 0,
    speed: 0, fwdSpeed: 0, latSpeed: 0,
    aiNoise: 0, aiOffset: 0,
    ghostTrail: [],
  };
}

const GRIP_FLOOR = 0.6; // worn tires keep this fraction of fresh grip

export function stepCar(car, input, track, env, dt) {
  const def = car.def;
  const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
  const rx = -fy, ry = fx; // right vector
  let fwd = car.vx * fx + car.vy * fy;
  let lat = car.vx * rx + car.vy * ry;
  car.fwdSpeed = fwd; car.latSpeed = lat;
  car.speed = Math.hypot(car.vx, car.vy);

  // Surface under the car.
  const near = nearestSample(track, car.x, car.y, car.idx);
  car.idx = near.idx; car.lat = near.lat;
  const halfW = track.def.width / 2;
  const pitLat = pitOffset(track);
  car.inPit = inPitRange(track, near.idx) && Math.abs(near.lat - pitLat) < 20;
  // The harbour apron between edge line and wall is paved, not grass.
  car.onTrack = Math.abs(near.lat) <= halfW || car.inPit ||
    (track.def.theme === 'harbour' && Math.abs(near.lat) <= halfW + 7);
  car.onPatch = onPatch(track, near.idx) && car.onTrack;

  // Grip budget: base grip scaled by tires, weather and surface.
  let grip = def.grip * (1 - (1 - GRIP_FLOOR) * car.wear);
  if (env.rain > 0) grip *= 1 - 0.24 * env.rain;
  if (car.onPatch) grip *= 0.55;
  if (!car.onTrack) grip *= 0.7;

  // Steering: yaw rate peaks at moderate speed, fades at the top end.
  const speedFac = Math.min(1, Math.abs(fwd) / 70) * (1 - 0.32 * Math.min(1, Math.abs(fwd) / def.topSpeed));
  const handbrake = input.handbrake && Math.abs(fwd) > 40;
  let yaw = input.steer * def.turn * speedFac;
  if (handbrake) yaw *= 1 + def.drift * 0.9;
  if (fwd < 0) yaw = -yaw;
  car.heading += yaw * dt;
  car.steerVis += ((input.steer * 0.5) - car.steerVis) * Math.min(1, dt * 14);

  // Lateral grip: kill sideways velocity; handbrake keeps the slide alive.
  const latKill = handbrake ? grip * (1 - def.drift * 0.62) : grip;
  lat -= lat * Math.min(1, latKill * dt);
  car.drifting = handbrake && Math.abs(lat) > 26;

  // Engine, brakes, drag.
  const topSpeed = car.inPit ? 120 : def.topSpeed * (car.onTrack ? 1 : 0.52);
  if (car.pitting > 0) {
    fwd -= fwd * Math.min(1, dt * 6);
  } else if (input.throttle > 0) {
    const curve = 1 - Math.max(0, fwd) / (topSpeed * 1.12);
    let thrust = def.accel * input.throttle * Math.max(0.12, curve);
    if (car.slipstream) thrust *= 1.22;
    fwd += thrust * dt;
  }
  if (input.brake > 0) {
    const brakePower = def.brake * (env.rain > 0 ? 1 - 0.18 * env.rain : 1) * (car.onPatch ? 0.6 : 1);
    if (fwd > 6) fwd -= brakePower * input.brake * dt;
    else fwd = Math.max(-62, fwd - 60 * input.brake * dt); // reverse
  }
  const drag = car.onTrack ? 0.16 : 1.15;
  fwd -= fwd * drag * dt * (Math.abs(fwd) / def.topSpeed + 0.25);
  if (!car.onTrack && fwd > topSpeed) fwd -= (fwd - topSpeed) * Math.min(1, dt * 3);

  // Recompose velocity along the (possibly new) heading.
  const nfx = Math.cos(car.heading), nfy = Math.sin(car.heading);
  const nrx = -nfy, nry = nfx;
  car.vx = nfx * fwd + nrx * lat;
  car.vy = nfy * fwd + nry * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.totalDist += Math.abs(fwd) * dt;

  // Tire wear grows with sliding and hard cornering: by lap two a hard
  // driver feels the fade, by lap three the pit lane calls.
  const slide = Math.abs(lat) / 90 + Math.abs(yaw) * Math.abs(fwd) / 900;
  car.wear = Math.min(1, car.wear + dt * def.wear * (0.0078 + slide * 0.021));

  // Street-circuit walls: Harbourlight barriers keep cars off the buildings.
  // Clamp the position and kill only the outward velocity component so a
  // car slides along the wall instead of wedging into it.
  if (track.def.theme === 'harbour' && !car.inPit) {
    const wallAt = halfW + 7;
    if (Math.abs(near.lat) > wallAt) {
      const s = track.samples[near.idx];
      const dir = Math.sign(near.lat);
      const along = (car.x - s.x) * s.tx + (car.y - s.y) * s.ty;
      car.x = s.x + s.nx * dir * wallAt + s.tx * along;
      car.y = s.y + s.ny * dir * wallAt + s.ty * along;
      const vn = car.vx * s.nx + car.vy * s.ny;
      if (vn * dir > 0) {
        car.vx -= s.nx * vn * 1.15;
        car.vy -= s.ny * vn * 1.15;
      }
      car.vx *= 0.9; car.vy *= 0.9;
      car.scraping = 0.25;
    }
  }
  if (car.scraping > 0) car.scraping -= dt;
}

// Slipstream: a car tucked behind another gains thrust and shows a wake.
export function updateSlipstream(cars) {
  for (const car of cars) {
    car.slipstream = false;
    if (car.speed < 150) continue;
    const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
    for (const other of cars) {
      if (other === car) continue;
      const dx = other.x - car.x, dy = other.y - car.y;
      const ahead = dx * fx + dy * fy;
      const side = Math.abs(dx * -fy + dy * fx);
      if (ahead > 18 && ahead < 95 && side < 17) { car.slipstream = true; break; }
    }
  }
}

// Car-to-car contact: circle bodies push apart, heavier car wins the shove.
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const rr = 13.5 + 13.5;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const overlap = rr - d;
      const totalMass = a.def.mass + b.def.mass;
      a.x -= nx * overlap * (b.def.mass / totalMass);
      a.y -= ny * overlap * (b.def.mass / totalMass);
      b.x += nx * overlap * (a.def.mass / totalMass);
      b.y += ny * overlap * (a.def.mass / totalMass);
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing < 0) {
        const impulse = -closing * 0.55;
        a.vx -= nx * impulse * (b.def.mass / totalMass) * 2;
        a.vy -= ny * impulse * (b.def.mass / totalMass) * 2;
        b.vx += nx * impulse * (a.def.mass / totalMass) * 2;
        b.vy += ny * impulse * (a.def.mass / totalMass) * 2;
        a.scraping = Math.max(a.scraping, 0.2);
        b.scraping = Math.max(b.scraping, 0.2);
      }
    }
  }
}
