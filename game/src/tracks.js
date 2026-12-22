// Track catalogue and geometry for DRIFT HARBOR GP.
// Twelve named harbor circuits: one hand-shaped hairpin landmark circuit and
// eleven seeded radial circuits, each with a shortcut chord, item-crate rows,
// boost pads and five medal targets (12 tracks x 5 medals = 60 medals).

export const CUPS = [
  { name: 'Seagull Cup', tracks: [0, 1, 2, 3] },
  { name: 'Lighthouse Cup', tracks: [4, 5, 6, 7] },
  { name: 'Candy Dock Cup', tracks: [8, 9, 10, 11] },
  { name: 'Ferris Cup', tracks: [2, 5, 8, 0] },
  { name: 'Anchor Cup', tracks: [3, 6, 9, 1] },
  { name: 'Compass Cup', tracks: [10, 4, 11, 7] },
  { name: 'Tidepool Cup', tracks: [1, 9, 4, 10] },
  { name: 'Golden Harbor Cup', tracks: [11, 8, 6, 0] },
];

// palette: [water, sand, grass, asphalt, curbA, curbB, accent]
export const TRACK_DEFS = [
  { name: 'Candy Harbor Hairpin', landmark: 'lighthouse', laps: 3, width: 30, shortcut: [0.285, 0.53],
    palette: ['#3ec6e0', '#ffe3a3', '#7ee08a', '#4a4e69', '#ff5964', '#ffffff', '#ffd23f'],
    // Start/finish sits at the east end of the south straight so the gantry,
    // the pack and the giant hairpin bulb share one cover frame.
    points: [[55,-85],[105,-55],[118,-5],[100,45],[55,62],[58,108],[18,128],[-28,112],[-30,66],[-72,52],[-112,18],[-118,-35],[-95,-80],[-20,-88]] },
  { name: 'Seagull Sweep', landmark: 'crane', laps: 3, width: 29, seed: 11, pinch: 0.9,
    palette: ['#35b6d9', '#ffe9b8', '#8fe388', '#51556e', '#ff8c42', '#ffffff', '#2ec4b6'] },
  { name: 'Ferris Wheel Bay', landmark: 'ferris', laps: 3, width: 28, seed: 23, pinch: 1.7,
    palette: ['#4cc9f0', '#fff1c9', '#95d5b2', '#46455e', '#f72585', '#ffffff', '#ffd60a'] },
  { name: 'Container Canyon', landmark: 'containers', laps: 3, width: 27, seed: 37, pinch: 2.6,
    palette: ['#2aa8c7', '#ffd9a0', '#74c69d', '#3d405b', '#e07a5f', '#f4f1de', '#f2cc8f'] },
  { name: 'Lighthouse Loop', landmark: 'lighthouse', laps: 3, width: 28, seed: 41, pinch: 0.4,
    palette: ['#48cae4', '#ffe5b4', '#80ed99', '#4a4e69', '#ef476f', '#ffffff', '#ffd166'] },
  { name: 'Peppermint Pier', landmark: 'ferris', laps: 3, width: 27, seed: 53, pinch: 3.4,
    palette: ['#56cfe1', '#fff3d6', '#a7e8a0', '#5a4a72', '#ff5d8f', '#ffffff', '#7bf1a8'] },
  { name: 'Anchor Alley', landmark: 'crane', laps: 4, width: 26, seed: 67, pinch: 1.2,
    palette: ['#219ebc', '#ffe0ae', '#6fbf73', '#3a3f58', '#fb8500', '#ffffff', '#ffb703'] },
  { name: 'Tidepool Twist', landmark: 'windmill', laps: 3, width: 27, seed: 71, pinch: 4.2,
    palette: ['#38c6c0', '#ffedb8', '#90e0a8', '#49506b', '#ff6b9d', '#ffffff', '#c77dff'] },
  { name: 'Golden Compass GP', landmark: 'castle', laps: 3, width: 28, seed: 83, pinch: 5.1,
    palette: ['#3ab7d6', '#ffe9a8', '#7fd67f', '#44475e', '#ffd23f', '#ffffff', '#ff5964'] },
  { name: 'Whale Song Wharf', landmark: 'whale', laps: 3, width: 29, seed: 97, pinch: 2.1,
    palette: ['#2fb3d8', '#fff0c2', '#8ce8b0', '#4b4e6d', '#4cc9f0', '#ffffff', '#f72585'] },
  { name: 'Rocket Dock Dash', landmark: 'rocket', laps: 3, width: 27, seed: 103, pinch: 5.8,
    palette: ['#45c4e8', '#ffe3b3', '#86dd8a', '#3f4360', '#ff7b54', '#ffffff', '#ffd23f'] },
  { name: 'Sunset Regatta Ring', landmark: 'windmill', laps: 4, width: 28, seed: 113, pinch: 3.0,
    palette: ['#35a7d9', '#ffd9a3', '#7ac74f', '#50455f', '#ff5964', '#fff6e5', '#ffb703'] },
];

function seededRandom(seed) {
  let s = seed * 2654435761 >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Radial star-shaped loop with one pinched bend that reads as a hairpin.
function radialPoints(def) {
  const rnd = seededRandom(def.seed);
  const a2 = 0.10 + rnd() * 0.10, a3 = 0.06 + rnd() * 0.09, a5 = 0.03 + rnd() * 0.05;
  const p2 = rnd() * 6.28, p3 = rnd() * 6.28, p5 = rnd() * 6.28;
  const base = 108 + rnd() * 22;
  const pts = [];
  const N = 18;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    let r = base * (1 + a2 * Math.cos(2 * t + p2) + a3 * Math.cos(3 * t + p3) + a5 * Math.cos(5 * t + p5));
    let d = Math.atan2(Math.sin(t - def.pinch), Math.cos(t - def.pinch));
    r *= 1 - 0.34 * Math.exp(-(d * d) / 0.10); // the hairpin pinch
    pts.push([Math.cos(t) * r * 1.18, Math.sin(t) * r * 0.92]);
  }
  return pts;
}

function catmullRomClosed(points, samplesPerSpan) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i];
    const p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let j = 0; j < samplesPerSpan; j++) {
      const t = j / samplesPerSpan, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

export function buildTrack(index) {
  const def = TRACK_DEFS[index];
  const control = def.points || radialPoints(def);
  const raw = catmullRomClosed(control, 48);
  const samples = [];
  let length = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    samples.push({ x: a[0], y: a[1], dist: length, seg });
    length += seg;
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / m; samples[i].ty = dy / m;
    samples[i].nx = -dy / m; samples[i].ny = dx / m;
  }
  for (let i = 0; i < samples.length; i++) {
    const ahead = samples[(i + 14) % samples.length];
    // Signed bend ahead, drives AI drift + racing line.
    samples[i].curve = samples[i].tx * ahead.ty - samples[i].ty * ahead.tx;
  }
  const at = (frac) => sampleAtDist(samples, length, frac * length);
  // Shortcut: a dock chord cutting the tightest bend (or the authored
  // hairpin chord on the landmark circuit), found by max curvature.
  let back, fwd;
  if (def.shortcut) {
    back = sampleAtDist(samples, length, def.shortcut[0] * length);
    fwd = sampleAtDist(samples, length, def.shortcut[1] * length);
  } else {
    let tight = 0, tightVal = -1;
    for (let i = 0; i < samples.length; i += 6) {
      const v = Math.abs(samples[i].curve);
      if (v > tightVal) { tightVal = v; tight = i; }
    }
    back = samples[(tight - 70 + samples.length) % samples.length];
    fwd = samples[(tight + 70) % samples.length];
  }
  const shortcut = {
    ax: back.x, ay: back.y, bx: fwd.x, by: fwd.y,
    fromDist: back.dist, toDist: fwd.dist, width: def.width * 0.62,
  };
  const itemRows = [0.10, 0.34, 0.58, 0.82].map((f) => {
    const s = at(f);
    return { x: s.x, y: s.y, nx: s.nx, ny: s.ny, dist: s.dist };
  });
  const boostPads = [0.22, 0.47, 0.71, 0.93].map((f) => {
    const s = at(f);
    return { x: s.x, y: s.y, tx: s.tx, ty: s.ty, dist: s.dist };
  });
  const par = length * def.laps / 36; // seconds at a strong average pace
  return {
    index, def, name: def.name, laps: def.laps, width: def.width,
    palette: def.palette, landmark: def.landmark,
    samples, length, shortcut, itemRows, boostPads,
    medals: [
      { kind: 'Gold time', target: par * 0.94 },
      { kind: 'Silver time', target: par * 1.02 },
      { kind: 'Bronze time', target: par * 1.12 },
      { kind: 'Drift master', target: 14 },
      { kind: 'Shortcut ace', target: 2 },
    ],
  };
}

export function sampleAtDist(samples, length, dist) {
  let d = ((dist % length) + length) % length;
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].dist <= d) lo = mid; else hi = mid - 1;
  }
  const s = samples[lo];
  const t = s.seg > 0 ? (d - s.dist) / s.seg : 0;
  const n = samples[(lo + 1) % samples.length];
  return {
    x: s.x + (n.x - s.x) * t, y: s.y + (n.y - s.y) * t,
    tx: s.tx, ty: s.ty, nx: s.nx, ny: s.ny, dist: d, index: lo, curve: s.curve,
  };
}

// Nearest centreline sample near a hint index; returns lateral offset too.
export function nearestOnTrack(track, x, y, hint) {
  const samples = track.samples, n = samples.length;
  let best = hint || 0, bestD = Infinity;
  for (let k = -70; k <= 90; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = x - samples[i].x, dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, dist: s.dist, lateral, sample: s };
}

export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return { d: Math.hypot(px - cx, py - cy), t, cx, cy };
}

// Eight grid slots behind the finish line, two columns, staggered.
export function gridSlots(track) {
  const slots = [];
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 2), col = i % 2;
    const s = sampleAtDist(track.samples, track.length, -14 - row * 11);
    const side = col === 0 ? -track.width * 0.24 : track.width * 0.24;
    slots.push({
      x: s.x + s.nx * side, y: s.y + s.ny * side,
      heading: Math.atan2(s.ty, s.tx), dist: s.dist, index: s.index,
    });
  }
  return slots;
}
