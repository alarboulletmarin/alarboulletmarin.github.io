// Made-up athlete around Annecy, generated in code from a few waypoints: deterministic, no tiles,
// no network. Coordinates are kilometres east / south of the north end of the lake.

const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
export const km = (lat, lon) => [(lon - 6.13) * 77.5, (45.9 - lat) * 111.2];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Catmull-Rom through the points, `n` steps per segment. Extra columns (altitude) are interpolated too.
const smooth = (pts, n, closed = false) => {
  const m = pts.length;
  const at = (i) => pts[closed ? (i + m) % m : Math.max(0, Math.min(m - 1, i))];
  const out = [];
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < n; s++) {
      const t = s / n;
      out.push(b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  out.push(closed ? out[0] : pts[m - 1]);
  return out;
};

// Points every `step` km along a polyline, columns interpolated.
const resample = (line, step) => {
  const out = [line[0]];
  let left = step;
  for (let i = 1; i < line.length; i++) {
    let a = line[i - 1];
    const b = line[i];
    for (let d = dist(a, b); d >= left; d = dist(a, b)) {
      const f = left / d;
      a = a.map((v, k) => v + (b[k] - v) * f);
      out.push(a);
      left = step;
    }
    left -= dist(a, b);
  }
  out.push(line[line.length - 1]);
  return out;
};

// Sideways wiggle, so a path looks walked and not drawn with a ruler.
const wiggle = (line, seed, amp) => {
  const r = rng(seed);
  const [p1, p2, p3] = [r() * 6.3, r() * 6.3, r() * 6.3];
  let s = 0;
  return line.map((q, i) => {
    if (i) s += dist(line[i - 1], q);
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const len = dist(a, b) || 1;
    const edge = Math.min(1, i / 4, (line.length - 1 - i) / 4);
    const w = edge * amp * (Math.sin(s * 7.1 + p1) * 0.6 + Math.sin(s * 17.3 + p2) * 0.3 + Math.sin(s * 37 + p3) * 0.15);
    return [q[0] - ((b[1] - a[1]) / len) * w, q[1] + ((b[0] - a[0]) / len) * w, ...q.slice(2)];
  });
};

const way = (list) => list.map(([lat, lon, ...rest]) => [...km(lat, lon), ...rest]);

// ---------------------------------------------------------------- terrain
export const LAKE = smooth(way([
  [45.9005, 6.1285], [45.9035, 6.136], [45.9042, 6.1445], [45.8985, 6.1585], [45.891, 6.1655], [45.881, 6.1725], [45.871, 6.1685], [45.860, 6.1665],
  [45.853, 6.186], [45.842, 6.2075], [45.822, 6.213], [45.808, 6.226], [45.793, 6.222], [45.787, 6.207], [45.803, 6.2015], [45.818, 6.2045],
  [45.829, 6.2005], [45.832, 6.185], [45.837, 6.170], [45.850, 6.1555], [45.864, 6.149], [45.880, 6.1415], [45.892, 6.1365], [45.896, 6.129],
]), 6, true);

// Massifs as nested wobbly rings: [lat, lon, half-width km, half-height km, tilt, rings].
export const CONTOURS = [
  [45.8915, 6.186, 1.7, 2.9, -0.2, 7], [45.826, 6.098, 3.4, 8.2, 0.12, 10], [45.842, 6.262, 4.2, 5.2, -0.5, 9],
  [45.934, 6.205, 3.6, 2.6, 0.5, 6], [45.874, 6.052, 2.3, 1.8, 0.3, 4], [45.797, 6.158, 1.5, 3.4, -0.7, 5], [45.868, 6.222, 1.4, 2.2, 0.4, 4],
].flatMap(([lat, lon, rx, ry, tilt, n], m) => {
  const [cx, cy] = km(lat, lon);
  const r = rng(m * 53 + 5);
  const ph = [r() * 6.3, r() * 6.3, r() * 6.3];
  return Array.from({ length: n }, (_, k) => {
    const s = (k + 1) / n;
    return Array.from({ length: 49 }, (_, j) => {
      const a = (j / 48) * Math.PI * 2;
      const w = 1 + 0.16 * Math.sin(3 * a + ph[0] + k * 0.25) + 0.09 * Math.sin(5 * a + ph[1] - k * 0.4) + 0.05 * Math.sin(11 * a + ph[2] + k);
      const x = Math.cos(a) * rx * s * w, y = Math.sin(a) * ry * s * w;
      return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
    });
  });
});

export const ROADS = [
  [[45.96, 6.118], [45.925, 6.12], [45.903, 6.121], [45.886, 6.128], [45.862, 6.141], [45.833, 6.158], [45.818, 6.188], [45.78, 6.2]],
  [[45.905, 6.03], [45.897, 6.08], [45.903, 6.121], [45.911, 6.15], [45.918, 6.19], [45.905, 6.25]],
  [[45.911, 6.15], [45.899, 6.164], [45.884, 6.181], [45.862, 6.183], [45.845, 6.218], [45.81, 6.232], [45.78, 6.225]],
  [[45.87, 6.03], [45.884, 6.09], [45.903, 6.121], [45.93, 6.098], [45.95, 6.07]],
].map((l, i) => wiggle(resample(smooth(way(l), 8), 0.15), 300 + i, 0.07));

export const TOWN = smooth(way([[45.917, 6.108], [45.921, 6.134], [45.914, 6.15], [45.906, 6.14], [45.901, 6.127], [45.891, 6.13], [45.886, 6.118], [45.897, 6.102]]), 6, true);

export const LABELS = [
  { at: km(45.846, 6.181), fr: 'Lac d’Annecy', water: true }, { at: km(45.9085, 6.114), fr: 'Annecy', town: true },
  { at: km(45.9, 6.1905), fr: 'Mont Veyrier' }, { at: km(45.8815, 6.1915), fr: 'Mont Baron' }, { at: km(45.815, 6.095), fr: 'Semnoz' },
];

// ---------------------------------------------------------------- the activity: Mont Veyrier loop
// [lat, lon, altitude m]
const VEYRIER = way([
  [45.9062, 6.1425, 449], [45.9095, 6.1495, 478], [45.9115, 6.1585, 545], [45.9085, 6.1665, 640], [45.9125, 6.1735, 735], [45.9075, 6.1795, 860],
  [45.9035, 6.1775, 965], [45.9015, 6.1835, 1120], [45.8965, 6.1848, 1288], [45.8915, 6.1868, 1214], [45.8855, 6.1892, 1297], [45.8805, 6.1905, 1180],
  [45.8775, 6.1855, 960], [45.8815, 6.1822, 790], [45.8785, 6.1782, 610], [45.8832, 6.1775, 505], [45.8895, 6.1712, 470], [45.8945, 6.1668, 458],
  [45.9002, 6.1592, 452], [45.9048, 6.1512, 450], [45.9062, 6.1425, 449],
]);

export const MAX_HR = 188;

export const ACTIVITY = (() => {
  const line = resample(wiggle(resample(smooth(VEYRIER, 16), 0.02), 11, 0.055), 0.05);
  const r = rng(99);
  const n = line.length;
  const alt = line.map(([, , z], i) => z + 5 * Math.sin(i * 0.31) + 3 * Math.sin(i * 0.83));
  let x = 0, t = 0, hr = 112, noise = 0, gain = 0, low = alt[0];
  const samples = line.map(([px, py], i) => {
    const ds = i ? dist(line[i - 1], [px, py]) : 0;
    const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3);
    const grade = (alt[b] - alt[a]) / ((b - a) * 50); // fraction
    noise = noise * 0.8 + (r() - 0.5) * 0.09;
    const factor = grade > 0 ? 1 + grade * 4.6 : 1 + Math.max(0, -grade - 0.08) * 2.4 + grade * 0.5;
    const pace = 338 * factor * (1 + noise); // s/km
    const target = Math.max(130, Math.min(176, 142 + grade * 150 + (i / n) * 8));
    const dt = ds * pace;
    hr += (target - hr) * Math.min(1, dt / 75) + (r() - 0.5) * 1.6;
    x += ds; t += dt;
    if (alt[i] - low >= 3) { gain += alt[i] - low; low = alt[i]; }
    low = Math.min(low, alt[i]);
    return { p: [px, py], x, dt, ds, pace, hr, alt: alt[i], gain };
  });
  const splits = [];
  samples.forEach((s) => {
    const k = Math.max(0, Math.ceil(s.x - 1e-9) - 1);
    const q = splits[k] || (splits[k] = { km: 0, s: 0, hr: 0, from: s.gain });
    q.km += s.ds; q.s += s.dt; q.hr += s.hr * s.dt; q.to = s.gain;
  });
  const zones = [0, 0, 0, 0, 0];
  samples.forEach((s) => { zones[Math.max(0, Math.min(4, Math.floor((s.hr / MAX_HR - 0.5) * 10)))] += s.dt; });
  return {
    samples, zones, dist: x, time: t, gain, calories: Math.round(x * 78),
    hr: samples.reduce((a, s) => a + s.hr * s.dt, 0) / t,
    splits: splits.map((q, i) => ({ n: i + 1, km: q.km, pace: q.s / q.km, hr: q.hr / q.s, gain: q.to - (i ? splits[i - 1].to : 0) })),
  };
})();

// ---------------------------------------------------------------- heat map: 34 tracks
const HOME = [45.9012, 6.1255];
const CORRIDORS = {
  west: [[45.8935, 6.1295], [45.88, 6.1362], [45.862, 6.1455], [45.848, 6.1525], [45.836, 6.165], [45.828, 6.183], [45.825, 6.196], [45.806, 6.196], [45.784, 6.203]],
  east: [[45.9063, 6.143], [45.9012, 6.1575], [45.8935, 6.1678], [45.8822, 6.1772], [45.866, 6.176], [45.855, 6.187], [45.8445, 6.213], [45.822, 6.2205], [45.802, 6.232]],
  semnoz: [[45.893, 6.12], [45.882, 6.114], [45.869, 6.122], [45.855, 6.111], [45.839, 6.119], [45.823, 6.104], [45.8, 6.101]],
  forest: [[45.893, 6.12], [45.882, 6.114], [45.876, 6.098], [45.862, 6.093], [45.857, 6.112], [45.869, 6.122], [45.884, 6.128], HOME],
  fier: [[45.906, 6.109], [45.917, 6.093], [45.909, 6.069], [45.887, 6.062], [45.872, 6.083], [45.883, 6.106], HOME],
  north: [[45.913, 6.124], [45.927, 6.115], [45.942, 6.131], [45.933, 6.155], [45.918, 6.147], [45.907, 6.134], HOME],
  town: [[45.9052, 6.1335], [45.9068, 6.144], [45.9135, 6.14], [45.912, 6.126], HOME],
};
// sport, route, out and back, how many, shortest share of the route
const OUTINGS = [
  ['run', 'west', true, 7, 0.2], ['run', 'town', false, 6, 1], ['run', 'north', false, 3, 1], ['run', 'fier', false, 3, 1],
  ['trail', 'semnoz', true, 4, 0.45], ['trail', 'forest', false, 3, 1], ['trail', 'veyrier', false, 3, 1],
  ['bike', 'west', true, 3, 0.8], ['bike', 'east', true, 2, 0.75],
];

export const TRACKS = (() => {
  const r = rng(2026);
  const paths = Object.fromEntries(Object.entries(CORRIDORS).map(([k, l], i) => [k, wiggle(resample(smooth(way([HOME, ...l]), 10), 0.12), 40 + i, 0.09)]));
  paths.veyrier = [km(...HOME), ...ACTIVITY.samples.filter((_, i) => i % 3 === 0).map((s) => s.p), ACTIVITY.samples[0].p, km(...HOME)];
  return OUTINGS.flatMap(([sport, key, back, count, min]) => Array.from({ length: count }, () => {
    const full = paths[key];
    const part = full.slice(0, Math.max(2, Math.round(full.length * (min + r() * (1 - min)))));
    // Same path each time, a few metres apart, so passes pile up.
    const pts = wiggle(back ? [...part, ...part.slice().reverse()] : part, Math.floor(r() * 1e6), 0.025);
    return { sport, pts, km: pts.reduce((a, q, i) => a + (i ? dist(pts[i - 1], q) : 0), 0) };
  }));
})();
