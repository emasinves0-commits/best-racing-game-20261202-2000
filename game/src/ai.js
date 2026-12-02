// ai.js — rival drivers for TIDELOCK GP.
//
// Each rival follows the racing line with a lookahead target, brakes for the
// corner speed profile precomputed in tracks.js, and offsets laterally to
// overtake slower cars or defend a position. Personalities scale pace,
// aggression and consistency; a gentle rubber-band keeps the field in touch
// with the player so races stay close to the flag. Rivals also manage their
// own pit stops when their tires fade.

import { sampleAt, inPitRange, pitOffset } from './tracks.js';

function angleWrap(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function aiInput(car, race, dt) {
  const track = race.track;
  const rival = car.rival;
  const input = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  if (race.phase !== 'racing' && race.phase !== 'finished') return input;

  const m = track.samples.length;
  const speed = Math.max(0, car.fwdSpeed);
  const lookahead = Math.round(5 + speed * 0.045);

  // Pit stop: dive for the lane when tires are gone and the entry is near.
  const wantsPit = car.wear > 0.68 && car.lap < race.laps && car.pitCount < 2;
  if (wantsPit) car.pitRequested = true;
  if (car.pitRequested && car.pitting <= 0) {
    const distToEntry = ((track.pit.in - car.idx) % m + m) % m;
    if (car.inPit || distToEntry < 30) {
      return pitInput(car, race, dt);
    }
  }
  if (car.pitting > 0) return input;

  // Target point on the racing line, offset for overtaking or defending.
  let offset = car.aiOffset;
  const ahead = findCarAhead(car, race.cars);
  if (ahead && ahead.gap < 70) {
    const side = ahead.car.lat >= car.lat ? -1 : 1;
    const eagerness = 0.4 + rival.aggression * 0.6;
    offset = side * track.def.width * 0.3 * eagerness;
  } else if (ahead && ahead.gap < 130 && rival.aggression > 0.75) {
    offset = Math.sign(ahead.car.lat - car.lat || 1) * track.def.width * 0.18; // squeeze
  }
  car.aiOffset += (offset - car.aiOffset) * Math.min(1, dt * 2.2);

  const target = sampleAt(track, car.idx + lookahead);
  // Keep the aim point on the road: on the walled harbour circuit an
  // overtake offset stacked on the racing line would aim through the wall.
  const halfW = track.def.width / 2;
  const latAim = Math.max(-halfW * 0.78, Math.min(halfW * 0.78, target.lineOff + car.aiOffset));
  const tx = target.x + target.nx * latAim;
  const ty = target.y + target.ny * latAim;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const err = angleWrap(want - car.heading);
  input.steer = Math.max(-1, Math.min(1, err * 2.4));

  // Speed target: corner profile ahead, scaled by skill, weather and tires.
  let vTarget = 400;
  for (let k = 2; k <= lookahead + 10; k += 2) {
    vTarget = Math.min(vTarget, sampleAt(track, car.idx + k).vlim);
  }
  let pace = rival.skill * (0.985 + car.aiNoise * 0.02);
  if (race.env.rain > 0) pace *= 1 - 0.16 * race.env.rain; // wet braking zones
  pace *= 1 - 0.09 * car.wear;
  // Rubber-band: stay in touch with the player without teleporting pace.
  const player = race.cars.find((c) => c.isPlayer);
  if (player && !car.finished) {
    const gap = player.progress - car.progress; // >0 means player ahead
    pace *= 1 + Math.max(-0.03, Math.min(0.045, gap * 0.000045));
  }
  vTarget *= pace;
  // Car-following: match a slower car ahead instead of ramming it, unless
  // there is clear lateral room to pass.
  if (ahead && ahead.gap < 55) {
    const lateralGap = Math.abs(ahead.car.lat - car.lat);
    if (lateralGap < 15) {
      vTarget = Math.min(vTarget, Math.max(40, ahead.car.fwdSpeed + ahead.gap * 1.1));
    }
  }

  if (speed < vTarget - 4) {
    input.throttle = 1;
    if (Math.abs(err) > 0.55) input.throttle = 0.55;
  } else if (speed > vTarget + 9) {
    input.brake = Math.min(1, (speed - vTarget) / 60 + 0.35);
  } else {
    input.throttle = 0.45;
  }
  // Hairpins: a flick of handbrake for the showier drivers.
  if (rival.aggression > 0.7 && Math.abs(err) > 0.62 && speed > 120 && speed < 210) {
    input.handbrake = true;
  }
  // Recovery: if spun or off line, point back at the track gently.
  if (!car.onTrack && speed < 60) {
    input.throttle = 0.8;
    input.brake = 0;
    input.handbrake = false;
  }
  // Stuck recovery: nosed into a wall or another car, reverse out and
  // re-aim at the centreline instead of grinding forever.
  if (speed < 14 && car.pitting <= 0 && race.phase === 'racing') car.stuckT = (car.stuckT || 0) + dt;
  else car.stuckT = 0;
  if (car.stuckT > 1.1) {
    const centre = sampleAt(track, car.idx + 4);
    const wantC = Math.atan2(centre.y - car.y, centre.x - car.x);
    const errC = angleWrap(wantC - car.heading);
    input.throttle = 0;
    input.brake = 1; // reverse
    input.steer = Math.max(-1, Math.min(1, -errC * 2));
    input.handbrake = false;
    if (car.stuckT > 2.1) car.stuckT = 0;
  }
  // Consistency noise refreshes slowly so mistakes look human.
  car.aiNoise += (Math.random() * 2 - 1) * dt * (1.6 - rival.consistency);
  car.aiNoise = Math.max(-1, Math.min(1, car.aiNoise));
  return input;
}

function findCarAhead(car, cars) {
  let best = null;
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 0 && gap < 160 && (!best || gap < best.gap)) best = { car: other, gap };
  }
  return best;
}

// Drive the pit lane: aim for the service box, stop, wait, rejoin.
function pitInput(car, race, dt) {
  const track = race.track;
  const input = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  const m = track.samples.length;
  const boxSample = sampleAt(track, track.pit.box);
  const pitLat = pitOffset(track);
  const boxX = boxSample.x + boxSample.nx * pitLat;
  const boxY = boxSample.y + boxSample.ny * pitLat;
  const distToBox = Math.hypot(boxX - car.x, boxY - car.y);
  const samplesToBox = ((track.pit.box - car.idx) % m + m) % m;

  if (car.inPit && samplesToBox < 3 && distToBox < 26) {
    // In the box: stop and take service.
    input.brake = car.speed > 4 ? 1 : 0;
    if (car.speed <= 6 && car.pitting <= 0) {
      car.pitting = 2.2;
      car.pitCount++;
      car.wear = 0;
      car.pitRequested = false;
    }
    return input;
  }
  // Approach: target a point in the lane a little ahead.
  const aheadIdx = car.idx + (car.inPit ? 5 : 8);
  const s = sampleAt(track, aheadIdx);
  const tx = s.x + s.nx * pitLat, ty = s.y + s.ny * pitLat;
  const want = Math.atan2(ty - car.y, tx - car.x);
  input.steer = Math.max(-1, Math.min(1, angleWrap(want - car.heading) * 2.4));
  const cap = car.inPit ? 105 : 200;
  if (car.fwdSpeed < cap - 8) input.throttle = 0.85;
  else if (car.fwdSpeed > cap + 10) input.brake = 0.7;
  else input.throttle = 0.35;
  if (car.inPit && samplesToBox < 7 && car.fwdSpeed > 55) input.brake = 0.9;
  return input;
}
