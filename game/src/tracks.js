// tracks.js — circuit definitions and geometry for TIDELOCK GP.
//
// Each circuit is a closed Catmull-Rom centreline through hand-placed control
// points. buildTrack() samples the spline into evenly spaced segments and
// precomputes everything the rest of the game needs: tangents, curvature, a
// racing line, corner speed limits, checkpoint sectors, the pit lane, grid
// slots, low-grip patches and seeded scenery placement. All queries are
// local (search a window around a known sample) so the Twin Peaks
// figure-eight, whose centreline crosses itself, stays unambiguous.

export const TRACKS = [
  {
    id: 'serpent',
    name: 'Serpent Coast',
    tagline: 'Dawn over the bay — fast esses, one brave hairpin',
    width: 96,
    theme: 'coast',
    laps: 3,
    cornerNames: ['Lighthouse Bend', 'The Esses', 'Cliff Hairpin', 'Gullwing', 'Harbour Chicane', 'Breakwater Sweep', 'Gull Rock', 'Tidepool Turn'],
    points: [
      [430, 1580], [920, 1610], [1420, 1560], [1760, 1380], [1870, 1030],
      [1660, 790], [1860, 540], [1760, 290], [1410, 205], [1110, 340],
      [855, 240], [605, 415], [700, 705], [505, 955], [355, 1260],
    ],
  },
  {
    id: 'peaks',
    name: 'Twin Peaks',
    tagline: 'Alpine figure-eight — snow patches steal your grip',
    width: 88,
    theme: 'alpine',
    laps: 3,
    cornerNames: ['Pinewood', 'Summit Hairpin', 'The Crossing', 'Avalanche', 'Chalet Turn', 'Glacier Kink', 'Larchwood'],
    points: [
      [1150, 950], [720, 1210], [360, 1110], [300, 700], [590, 395],
      [1005, 450], [1150, 950], [1590, 1210], [1940, 1060], [1995, 610],
      [1705, 295], [1300, 395],
    ],
  },
  {
    id: 'harbour',
    name: 'Harbourlight',
    tagline: 'Night street circuit — rain arrives on lap two',
    width: 80,
    theme: 'harbour',
    laps: 3,
    cornerNames: ['Customs Corner', 'Crane Kink', 'Warehouse Hairpin', 'Floodlit Bend', 'Dockyard Chicane', 'Tidegate'],
    points: [
      [450, 1500], [1100, 1525], [1700, 1500], [1905, 1200], [1850, 800],
      [2000, 500], [1700, 300], [1100, 280], [600, 300], [380, 600],
      [420, 1000], [350, 1300],
    ],
  },
  {
    id: 'saltmarsh',
    name: 'Saltmarsh Causeway',
    tagline: 'Dusk causeway — long braking zones, two hairpins over the marsh',
    width: 92,
    theme: 'coast',
    laps: 3,
    cornerNames: ['Causeway Gate', 'Saltmarsh Sweep', 'Lowtide Hairpin', 'Reedbed Chicane', 'Breakwater', 'Heron Bend', 'Mudflat Kink'],
    points: [
      [400, 1500], [1000, 1560], [1600, 1500], [1820, 1200], [1500, 950],
      [1750, 650], [1500, 350], [1000, 300], [650, 520], [900, 800],
      [600, 1050], [350, 1250],
    ],
  },
];

// Small deterministic RNG (mulberry32) so scenery and staging are stable.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const SAMPLE_STEP = 14; // world units between centreline samples

export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  // Dense spline pass, then resample to even spacing.
  const dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < 40; j++) dense.push(catmullRom(p0, p1, p2, p3, j / 40));
  }
  const samples = [];
  let acc = 0, prev = dense[0];
  samples.push({ x: prev[0], y: prev[1], d: 0 });
  for (let i = 1; i <= dense.length; i++) {
    const p = dense[i % dense.length];
    const seg = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    acc += seg;
    if (acc >= SAMPLE_STEP) {
      samples.push({ x: p[0], y: p[1], d: samples[samples.length - 1].d + acc });
      acc = 0;
    }
    prev = p;
  }
  const m = samples.length;
  const length = samples[m - 1].d + Math.hypot(samples[0].x - samples[m - 1].x, samples[0].y - samples[m - 1].y);
  for (let i = 0; i < m; i++) {
    const s = samples[i], a = samples[(i - 1 + m) % m], b = samples[(i + 1) % m];
    const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
    s.tx = tx / tl; s.ty = ty / tl;
    s.nx = -s.ty; s.ny = s.tx;
    s.angle = Math.atan2(s.ty, s.tx);
  }
  // Curvature from heading change over a small window.
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 3 + m) % m].angle, b = samples[(i + 3) % m].angle;
    let da = b - a;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    samples[i].curve = da / (6 * SAMPLE_STEP);
  }
  const halfW = def.width / 2;
  // Rotate the sample ring so the start line sits on the straightest
  // stretch: the grid and pit lane then live on a proper straight.
  {
    let bestI = 0, bestScore = Infinity;
    for (let i = 0; i < m; i++) {
      let score = 0;
      for (let k = -16; k <= 16; k++) score += Math.abs(samples[(i + k + m) % m].curve);
      if (score < bestScore) { bestScore = score; bestI = i; }
    }
    const rotated = [];
    for (let i = 0; i < m; i++) rotated.push(samples[(bestI + i) % m]);
    let dAcc = 0;
    for (let i = 0; i < m; i++) {
      if (i > 0) dAcc += Math.hypot(rotated[i].x - rotated[i - 1].x, rotated[i].y - rotated[i - 1].y);
      rotated[i].d = dAcc;
    }
    samples.length = 0;
    samples.push(...rotated);
  }
  // Racing line: lean toward the inside of the bend ahead, smoothed.
  const rawOff = samples.map((s) => Math.max(-halfW * 0.62, Math.min(halfW * 0.62, s.curve * 2600)));
  for (let i = 0; i < m; i++) {
    let sum = 0;
    for (let k = -6; k <= 6; k++) sum += rawOff[(i + k + m) % m];
    const off = sum / 13;
    const s = samples[i];
    s.lineX = s.x + s.nx * off; s.lineY = s.y + s.ny * off; s.lineOff = off;
  }
  // Corner speed limit per sample: v = sqrt(latAccel / |curve|), then a
  // braking-distance pass so the limit ramps down before each corner.
  const LAT = 235;
  const vlim = samples.map((s) => Math.min(360, Math.sqrt(LAT / Math.max(0.0009, Math.abs(s.curve)))));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = m - 1; i >= 0; i--) {
      const j = (i + 1) % m;
      const allowed = Math.sqrt(vlim[j] * vlim[j] + 2 * 150 * SAMPLE_STEP);
      if (vlim[i] > allowed) vlim[i] = allowed;
    }
  }
  for (let i = 0; i < m; i++) samples[i].vlim = vlim[i];

  // Corners: curvature peaks, named from the definition list.
  const corners = [];
  for (let i = 0; i < m; i++) {
    const c = Math.abs(samples[i].curve);
    if (c > 0.0042 && c >= Math.abs(samples[(i - 8 + m) % m].curve) && c >= Math.abs(samples[(i + 8) % m].curve)) {
      if (!corners.length || i - corners[corners.length - 1].idx > 22) corners.push({ idx: i, curve: samples[i].curve });
    }
  }
  corners.forEach((c, k) => { c.name = def.cornerNames[k % def.cornerNames.length]; c.num = k + 1; });

  // Pit lane: a parallel lane on the outside of the start straight, from
  // sample pitIn to pitOut, with a service box at its middle.
  const pitIn = m - 16, pitOut = 14;
  const pitBoxIdx = m - 2;

  // Grid slots: two staggered columns behind the start line.
  const grid = [];
  for (let slot = 0; slot < 10; slot++) {
    const back = 5 + Math.floor(slot / 2) * 6;
    const s = samples[(m - back) % m];
    const side = slot % 2 === 0 ? -0.46 : 0.46;
    grid.push({ x: s.x + s.nx * halfW * side, y: s.y + s.ny * halfW * side, angle: s.angle, idx: (m - back) % m });
  }

  // Low-grip patches (snow on Twin Peaks): seeded stretches of centreline.
  const rng = makeRng(1234 + def.id.length * 77);
  const patches = [];
  if (def.theme === 'alpine') {
    for (let k = 0; k < 5; k++) {
      const start = Math.floor(rng() * m);
      patches.push({ start, end: start + 14 + Math.floor(rng() * 16) });
    }
  }

  // Scenery: seeded props kept clear of the track corridor.
  const scenery = [];
  const kinds = {
    coast: ['tree', 'tree', 'rock', 'umbrella', 'boat', 'flag'],
    alpine: ['pine', 'pine', 'pine', 'chalet', 'rock', 'flag'],
    harbour: ['container', 'crane', 'lamp', 'warehouse', 'boat', 'flag'],
  }[def.theme];
  for (let tries = 0; tries < 900 && scenery.length < 240; tries++) {
    let x = 80 + rng() * 2240, y = 80 + rng() * 1740;
    const kind = kinds[Math.floor(rng() * kinds.length)];
    // Boats float, umbrellas sit on the beach: zone those kinds, and keep
    // land props out of the water.
    if (kind === 'boat' && def.theme === 'coast') { x = 2140 + rng() * 420; y = 60 + rng() * 1700; }
    if (kind === 'boat' && def.theme === 'harbour') { x = 120 + rng() * 2100; y = 1740 + rng() * 260; }
    if (kind === 'umbrella') { x = 1900 + rng() * 120; y = 80 + rng() * 1680; }
    if (def.theme === 'coast' && kind !== 'boat' && kind !== 'umbrella' && x > 1930) continue;
    if (def.theme === 'harbour' && kind !== 'boat' && y > 1630) continue;
    let clear = true;
    for (let i = 0; i < m; i += 3) {
      const s = samples[i];
      if ((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) < (halfW + 46) * (halfW + 46)) { clear = false; break; }
    }
    if (clear) scenery.push({ kind, x, y, r: rng() * Math.PI * 2, s: 0.75 + rng() * 0.7, v: rng() });
  }
  // Grandstands near the start line and the biggest corner.
  const stands = [];
  const standAt = (idx, side) => {
    const s = samples[idx % m];
    stands.push({ x: s.x + s.nx * side * (halfW + 72), y: s.y + s.ny * side * (halfW + 72), angle: s.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2), seed: rng() * 1000 });
  };
  standAt(6, -1); standAt(m - 8, 1);
  if (corners.length) standAt(corners[0].idx, corners[0].curve > 0 ? 1 : -1);

  // World bounds for the minimap and camera clamping.
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }

  return {
    def, samples, length, corners, grid, patches, scenery, stands,
    pit: { in: pitIn, out: pitOut, box: pitBoxIdx },
    bounds: { minX: minX - 120, minY: minY - 120, maxX: maxX + 120, maxY: maxY + 120 },
    sectors: 8,
  };
}

// Nearest centreline sample near a hint index (local window search).
export function nearestSample(track, x, y, hint) {
  const m = track.samples.length;
  let best = hint, bestD = Infinity;
  for (let k = -26; k <= 26; k++) {
    const i = ((hint + k) % m + m) % m;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = track.samples[best];
  const lat = (x - s.x) * s.nx + (y - s.y) * s.ny; // signed offset from centreline
  return { idx: best, dist: Math.sqrt(bestD), lat };
}

export function sampleAt(track, idx) {
  const m = track.samples.length;
  return track.samples[((idx % m) + m) % m];
}

// Is sample idx inside a low-grip patch (snow)?
export function onPatch(track, idx) {
  const m = track.samples.length;
  for (const p of track.patches) {
    const rel = ((idx - p.start) % m + m) % m;
    if (rel <= p.end - p.start) return true;
  }
  return false;
}

// Pit-lane lateral offset: the lane sits outside the racing surface.
export function pitOffset(track) {
  return -(track.def.width / 2 + 26);
}

export function inPitRange(track, idx) {
  const m = track.samples.length;
  const rel = ((idx - track.pit.in) % m + m) % m;
  const span = ((track.pit.out - track.pit.in) % m + m) % m;
  return rel <= span;
}
