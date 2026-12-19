/**
 * Trees for the valley, modeled here from scratch, each its own mesh made
 * of vertices placed one by one (no boxes, no cones):
 *
 *   palm     a date palm. The trunk curves up in a stack of leaf-scar
 *            rings, each wider at the top where the old frond broke off,
 *            and ends in a crown of feathered fronds: a spine arching out
 *            and down, with narrow leaflets either side set in a V. The
 *            young fronds stand up, the old ones droop, and the dead ones
 *            hang straw-colored round the trunk. Dates hang under the
 *            crown in orange bunches.
 *   cypress  an Italian cypress: a tall flame of dense foliage, its
 *            outline broken into tufts by noise, darker in the hollows
 *            and toward the ground.
 *   oak      a valley oak: a short trunk that forks into spreading limbs,
 *            a broad canopy of lumpy clumps over them, lit on top and
 *            shadowed underneath.
 *   shrub    a low clump of the same foliage, for round the buildings.
 *
 * Every builder fills a `Shape` (positions, a color for each vertex,
 * triangles) and hands back the geometry, in tiles, standing on y = 0.
 */

// ———————————————————————————————————————————————— noise

const hash = (x, y, z, s) => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1) ^ Math.imul(s + 1, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

/** Smooth value noise in 0..1. */
function noise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  let out = 0;
  for (let dz = 0; dz < 2; dz++) {
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        out += (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w) * hash(xi + dx, yi + dy, zi + dz, s);
      }
    }
  }
  return out;
}

/** A few octaves of `noise`, still in 0..1. */
function fbm(x, y, z, s, octaves = 3) {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += a * noise(x * f, y * f, z * f, s + i * 17);
    norm += a;
    a *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

// ———————————————————————————————————————————————— vectors and colors

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const UP = [0, 1, 0];

/** Vertices, each with its color, and the triangles between them. */
class Shape {
  constructor(GFX) {
    this.GFX = GFX;
    this.p = [];
    this.c = [];
    this.i = [];
    this.cache = new Map();
  }

  /** A hex color as linear rgb, the way the renderer wants vertex colors. */
  rgb(hex) {
    if (!this.cache.has(hex)) {
      const c = new this.GFX.Color(hex);
      this.cache.set(hex, [c.r, c.g, c.b]);
    }
    return this.cache.get(hex);
  }

  v(p, c) {
    this.p.push(p[0], p[1], p[2]);
    this.c.push(c[0], c[1], c[2]);
    return this.p.length / 3 - 1;
  }

  tri(a, b, c) { this.i.push(a, b, c); }

  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }

  geometry() {
    const { GFX } = this;
    const g = new GFX.BufferGeometry();
    g.setAttribute('position', new GFX.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new GFX.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}

/**
 * A tube along `points`, `sides` round, its radius `radius(k, angle)` and
 * color `color(k, angle, p)` at ring k. The rings are carried along the
 * path without twisting.
 */
function tube(sh, points, sides, radius, color) {
  const rings = [];
  let N = null;
  for (let k = 0; k < points.length; k++) {
    const T = unit(sub(points[Math.min(points.length - 1, k + 1)], points[Math.max(0, k - 1)]));
    N = N ? unit(sub(N, mul(T, dot(N, T)))) : unit(cross(T, Math.abs(T[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const B = cross(T, N);
    const ring = [];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const d = add(mul(N, Math.cos(a)), mul(B, Math.sin(a)));
      const p = add(points[k], mul(d, radius(k, a)));
      ring.push(sh.v(p, color(k, a, p)));
    }
    rings.push(ring);
  }
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let j = 0; j < sides; j++) {
      const jj = (j + 1) % sides;
      sh.quad(rings[k][j], rings[k][jj], rings[k + 1][jj], rings[k + 1][j]);
    }
  }
  return rings;
}

/**
 * A closed surface round a vertical axis: `rows` from the top (u = 0) to
 * the bottom (u = 1), `cols` round. `at(u, a)` gives each vertex's
 * position and color.
 */
function lathe(sh, rows, cols, at) {
  const grid = [];
  for (let k = 0; k <= rows; k++) {
    const row = [];
    for (let j = 0; j < cols; j++) {
      const { p, c } = at(k / rows, (j / cols) * Math.PI * 2);
      row.push(sh.v(p, c));
    }
    grid.push(row);
  }
  for (let k = 0; k < rows; k++) {
    for (let j = 0; j < cols; j++) {
      const jj = (j + 1) % cols;
      sh.tri(grid[k][j], grid[k + 1][jj], grid[k + 1][j]);
      sh.tri(grid[k][j], grid[k][jj], grid[k + 1][jj]);
    }
  }
}

/**
 * A lump of foliage round `center`, radius `r`, squashed to `squash` of
 * that tall: its surface pushed in and out by noise into tufts, colored
 * from `dark` in the hollows to `light` on the bumps, and shaded by
 * `shade(p)` (0 in deep shadow, 1 in the open).
 */
function clump(sh, center, r, squash, seed, { dark, light, tip, shade, rows = 10, cols = 14, rough = 0.3, freq = 1.7 }) {
  const f = freq / r;
  lathe(sh, rows, cols, (u, a) => {
    const th = u * Math.PI;
    const d = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)];
    const q = add(center, [d[0] * r, d[1] * r * squash, d[2] * r]);
    const n = fbm(q[0] * f + seed, q[1] * f, q[2] * f - seed, seed);
    const k = 1 + rough * (n - 0.5) * 2.2;
    const p = add(center, [d[0] * r * k, d[1] * r * squash * k, d[2] * r * k]);
    let c = mix(dark, light, smooth(0.3, 0.72, n));
    // Sun on the top, the new growth a little yellow.
    c = mix(c, tip, smooth(0.25, 1, d[1]) * smooth(0.5, 0.8, n) * 0.6);
    return { p, c: mul(c, 0.45 + 0.55 * shade(p, d)) };
  });
}

// ———————————————————————————————————————————————— the date palm

/**
 * One frond, from `base`: out along azimuth `az`, rising at `elev`,
 * `length` long, sagging by `sag`. Its leaflets stand in a V (`keel` up),
 * longest a third of the way out, and short again at the tip.
 */
function frond(sh, base, az, elev, length, sag, { root, leaf, tipColor, keel = 0.45, leaflet = 0.85, segs = 16 }) {
  const out = [Math.sin(az), 0, Math.cos(az)];
  const pts = [];
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    pts.push(add(base, add(mul(out, length * t * Math.cos(elev)), mul(UP, length * t * Math.sin(elev) - sag * length * t * t))));
  }
  // The spine: a thin keeled strip, wide at the base.
  const spine = [];
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    const T = unit(sub(pts[Math.min(segs, k + 1)], pts[Math.max(0, k - 1)]));
    const S = unit(cross(T, UP));
    const w = 0.06 * (1 - t) + 0.008;
    const c = mix(root, leaf, smooth(0, 0.4, t));
    spine.push([sh.v(add(pts[k], mul(S, w)), c), sh.v(add(pts[k], mul(S, -w)), c)]);
  }
  for (let k = 0; k < segs; k++) sh.quad(spine[k][0], spine[k + 1][0], spine[k + 1][1], spine[k][1]);
  // The leaflets, either side.
  for (let k = 2; k < segs; k++) {
    const t = k / segs;
    const T = unit(sub(pts[k + 1], pts[k - 1]));
    const S = unit(cross(T, UP));
    const U = cross(S, T);
    const len = leaflet * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, t * 1.25))) * (1 - t * t * t * 0.8);
    const cBase = mix(root, leaf, smooth(0, 0.35, t));
    const cTip = mix(leaf, tipColor, 0.35 + 0.65 * t);
    for (const side of [1, -1]) {
      const dir = unit(add(add(mul(S, side), mul(T, 0.6)), mul(U, keel)));
      const p = pts[k];
      const mid = add(add(p, mul(dir, len * 0.5)), mul(U, -len * 0.06));
      const tip = add(add(add(p, mul(dir, len)), mul(U, -len * 0.32)), mul(T, len * 0.08));
      const bw = mul(T, 0.04), mw = mul(T, 0.075);
      const a = sh.v(sub(p, bw), cBase), b = sh.v(add(p, bw), cBase);
      const c = sh.v(add(mid, mw), mix(cBase, cTip, 0.5)), d = sh.v(sub(mid, mw), mix(cBase, cTip, 0.5));
      const e = sh.v(tip, cTip);
      sh.quad(a, b, c, d);
      sh.tri(d, c, e);
    }
  }
}

/** A date palm `h` tall, its trunk leaning `lean`; `rnd` for the rest. `lod` < 1 draws fewer fronds. */
export function palm(GFX, rnd, { lod = 1 } = {}) {
  const sh = new Shape(GFX);
  const h = 5.5 + rnd() * 4;
  const lean = (rnd() - 0.5) * 0.9;
  const bow = (rnd() - 0.5) * 0.5;
  const seed = Math.floor(rnd() * 1000);
  // The trunk: a gentle curve, a flared foot, a ring for every broken frond.
  const steps = Math.round(lod >= 1 ? 48 : 24);
  const rings = 14 + Math.floor(rnd() * 6);
  const path = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    path.push([lean * h * 0.18 * t * t, h * t, bow * h * 0.12 * Math.sin(Math.PI * t)]);
  }
  const bark = sh.rgb('#857160'), groove = sh.rgb('#4a3c30'), gray = sh.rgb('#9a9088');
  tube(sh, path, lod >= 1 ? 10 : 7, (k, a) => {
    const t = k / steps;
    const f = (t * rings) % 1;
    const flare = 1 + 0.7 * Math.pow(1 - t, 8);
    const step = 0.9 + 0.14 * f * f;
    return (0.24 - 0.06 * t) * flare * step * (1 + 0.03 * Math.sin(a * 3 + t * 20));
  }, (k, a, p) => {
    const t = k / steps;
    const f = (t * rings) % 1;
    const n = fbm(p[0] * 3, p[1] * 3, p[2] * 3, seed);
    let c = mix(groove, bark, smooth(0.05, 0.55, f));
    c = mix(c, gray, (1 - t) * 0.5 * n);
    return mul(c, 0.8 + 0.4 * n);
  });
  const top = path[steps];
  // The crown: the boots of the living fronds, a knob of brown and green.
  const boot = sh.rgb('#6b5a3a'), green = sh.rgb('#5f7a36');
  const crown = [];
  for (let k = 0; k <= 6; k++) crown.push(add(top, [0, -0.25 + k * 0.1, 0]));
  tube(sh, crown, 10, (k) => 0.24 + 0.12 * Math.sin((k / 6) * Math.PI) - k * 0.015, (k, a, p) => mul(mix(boot, green, k / 6), 0.75 + 0.5 * fbm(p[0] * 6, p[1] * 6, p[2] * 6, seed + 3)));
  // The dead fronds, hanging.
  const straw = { root: sh.rgb('#6e5a3c'), leaf: sh.rgb('#a08a5a'), tipColor: sh.rgb('#7a6648'), keel: -0.2, leaflet: 0.6 };
  const dead = lod >= 1 ? 5 : 2;
  for (let i = 0; i < dead; i++) {
    const az = (i / dead) * Math.PI * 2 + rnd();
    frond(sh, add(top, [0, -0.2, 0]), az, -1.15 - rnd() * 0.3, 1.8 + rnd() * 0.6, 0.12, { ...straw, segs: 10 });
  }
  // The living fronds, round the crown by the golden angle: young ones up, old ones out and down.
  const count = Math.round((16 + Math.floor(rnd() * 5)) * lod);
  const hue = rnd();
  const leaf = mix(sh.rgb('#3f7a2e'), sh.rgb('#5a8a38'), hue);
  const live = { root: sh.rgb('#8a8a3a'), leaf, tipColor: mix(sh.rgb('#2c5a24'), sh.rgb('#4a6a2a'), hue), segs: lod >= 1 ? 22 : 12 };
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const age = i / count;
    const az = turn + i * 2.39996;
    const elev = 1.15 - age * 1.45 + (rnd() - 0.5) * 0.15;
    const length = 2.3 + rnd() * 0.7 + age * 0.3;
    frond(sh, add(top, [0, 0.35 - age * 0.3, 0]), az, elev, length, 0.22 + age * 0.38, { ...live, leaflet: 0.75 + rnd() * 0.2 });
  }
  // Dates, in bunches under the crown.
  if (lod >= 1) {
    const dateA = sh.rgb('#d0862a'), dateB = sh.rgb('#8a3e16');
    const bunches = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < bunches; i++) {
      const a = rnd() * Math.PI * 2;
      const at = add(top, [Math.sin(a) * 0.42, -0.6 - rnd() * 0.2, Math.cos(a) * 0.42]);
      clump(sh, at, 0.15, 1.6, seed + i, { dark: dateB, light: dateA, tip: dateA, shade: () => 1, rows: 6, cols: 8, rough: 0.35, freq: 3.5 });
    }
  }
  return { geometry: sh.geometry(), reach: 3.2 };
}

// ———————————————————————————————————————————————— the Italian cypress

export function cypress(GFX, rnd) {
  const sh = new Shape(GFX);
  const h = 5.5 + rnd() * 4;
  const R = 0.55 + rnd() * 0.22;
  const seed = Math.floor(rnd() * 1000);
  const dark = sh.rgb('#162e1c'), light = sh.rgb('#3a6432'), tip = sh.rgb('#5a7a3a');
  // A little bare trunk at the foot.
  tube(sh, [[0, 0, 0], [0, 0.5, 0], [0, 0.9, 0]], 7, () => 0.11, (k, a, p) => mul(sh.rgb('#5a4434'), 0.8 + 0.4 * noise(p[0] * 9, p[1] * 9, p[2] * 9, seed)));
  const y0 = 0.35;
  lathe(sh, 34, 18, (u, a) => {
    const s = 1 - u;
    const prof = R * Math.pow(Math.max(0, Math.sin(Math.PI * (0.08 + 0.92 * s))), 0.55) * (1 - 0.3 * s) * smooth(0, 0.05, s);
    const d = [Math.cos(a), 0, Math.sin(a)];
    const y = y0 + h * s;
    const n = fbm(d[0] * 1.3 + seed, y * 1.9, d[2] * 1.3, seed, 3);
    const n2 = noise(d[0] * 4 + seed, y * 5, d[2] * 4, seed + 5);
    const k = 0.78 + 0.42 * n + 0.12 * (n2 - 0.5);
    const p = [d[0] * prof * k, y, d[2] * prof * k];
    let c = mix(dark, light, smooth(0.32, 0.75, n * 0.8 + n2 * 0.2));
    c = mix(c, tip, smooth(0.6, 0.95, n2) * 0.35);
    return { p, c: mul(c, 0.55 + 0.45 * smooth(0, 0.5, s)) };
  });
  return { geometry: sh.geometry(), reach: 1.2 };
}

// ———————————————————————————————————————————————— the valley oak

export function oak(GFX, rnd) {
  const sh = new Shape(GFX);
  const seed = Math.floor(rnd() * 1000);
  const fork = 1.2 + rnd() * 0.5;
  const lean = [(rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4];
  const bark = sh.rgb('#5a4a3e'), barkLight = sh.rgb('#8a7a68');
  const barkColor = (k, a, p) => mix(bark, barkLight, fbm(p[0] * 5, p[1] * 2, p[2] * 5, seed));
  const trunk = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    trunk.push(add(mul(lean, t * t), [0, fork * t, 0]));
  }
  tube(sh, trunk, 10, (k, a) => (0.3 - 0.07 * (k / 6)) * (1 + 0.6 * Math.pow(1 - k / 6, 6)) * (1 + 0.06 * Math.sin(a * 4)), barkColor);
  const crotch = trunk[6];
  const limbs = 3 + Math.floor(rnd() * 2);
  const ends = [];
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < limbs; i++) {
    const az = turn + (i / limbs) * Math.PI * 2 + (rnd() - 0.5) * 0.6;
    const spread = 1.1 + rnd() * 0.7, rise = 1.0 + rnd() * 0.6;
    const out = [Math.sin(az), 0, Math.cos(az)];
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      // Out first, then up: a limb that reaches.
      pts.push(add(crotch, add(mul(out, spread * Math.sqrt(t)), [0, rise * t * t + 0.2 * t, 0])));
    }
    tube(sh, pts, 7, (k) => 0.17 - 0.022 * k, barkColor);
    ends.push(pts[5]);
  }
  // The canopy: a clump over each limb, one over the top, and a few between to fill it.
  const top = add(crotch, [0, 1.75 + rnd() * 0.35, 0]);
  const blobs = ends.map((e) => [add(e, [0, 0.3, 0]), 1.15 + rnd() * 0.35]);
  blobs.push([top, 1.25 + rnd() * 0.3]);
  for (let i = 0; i < ends.length; i++) {
    const a = ends[i], b = ends[(i + 1) % ends.length];
    blobs.push([add(mul(add(a, b), 0.5), [0, 0.75, 0]), 0.9 + rnd() * 0.3]);
    blobs.push([add(mul(add(add(a, b), top), 1 / 3), [0, 0.4, 0]), 0.8 + rnd() * 0.25]);
  }
  const low = crotch[1] + 0.6, high = top[1] + 1.2;
  const dark = sh.rgb('#1c361a'), light = sh.rgb('#557d36'), tip = sh.rgb('#8aa84c');
  blobs.forEach(([c, r], i) => clump(sh, c, r, 0.78, seed + i * 7, {
    dark, light, tip,
    // Shadowed underneath and inside the canopy, open on the top and the outside.
    shade: (p, d) => 0.25 + 0.5 * smooth(low, high, p[1]) + 0.25 * smooth(-0.6, 0.8, d[1]),
    rows: 13, cols: 18, rough: 0.36, freq: 2.6,
  }));
  return { geometry: sh.geometry(), reach: 3.4 };
}

/** A low shrub: two or three clumps of foliage on the ground. */
export function shrub(GFX, rnd) {
  const sh = new Shape(GFX);
  const seed = Math.floor(rnd() * 1000);
  const n = 2 + Math.floor(rnd() * 2);
  const dark = sh.rgb('#1e3a1c'), light = sh.rgb('#4e7a34'), tip = sh.rgb('#86a04a');
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = 0.45 + rnd() * 0.3;
    const c = [Math.sin(a) * 0.4 * i, r * 0.55, Math.cos(a) * 0.4 * i];
    clump(sh, c, r, 0.75, seed + i, { dark, light, tip, shade: (p, d) => 0.35 + 0.65 * smooth(-0.8, 0.9, d[1]), rows: 8, cols: 12 });
  }
  return { geometry: sh.geometry(), reach: 1.2 };
}
