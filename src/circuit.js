import { Venue, buildVenue } from 'madness-classics/venue/venue';
import { buildSurface } from './surface.js';

/**
 * A circuit, laid the way you'd describe it to someone at the track: the
 * start straight so long, a right-hander so tight, a run down past the
 * stands, a hairpin, an S, a jump over the lava... A cursor (where the road
 * has got to, which way it is going, how high it is) keeps track of where
 * the next section starts, so the sections always meet; and the last one has
 * to end where the first began, going the same way, or the circuit is
 * refused. Like the venue digger (`madness-classics/venue/dig`), but the
 * corners are arcs a kart can take at speed rather than square rooms.
 *
 * Each section is a straight or a bend; it has a name, how wide the road is,
 * what is either side of it (`edge`: grass to run wide onto and a low wall
 * beyond, lava instead of the grass, or nothing at all, a drop into the
 * dark) and whether it climbs or falls. A `gap` is road with nothing under
 * it: a jump, its landing further on, and lava (or the dark) between.
 *
 * Once laid, every tile of the venue is given what it is by where its middle
 * is from the centerline: road, run-off, lava, wall or nothing. The venue kit
 * (`Venue`, `buildVenue`) then makes its meshes and physics as it does for
 * every venue, and the track's `dress` puts in what makes each section what
 * it is: drops slamming down on the beat, pyro in the floor, tire stacks,
 * boost belts, ice, mud, the light rig, the props round it.
 *
 * Headings are radians: 0 runs toward +z, π/2 toward +x. Across a section,
 * positive is to the left, the way a racer looking down the road sees it.
 * A bend's angle is positive for a left-hander.
 */

/** How far apart the centerline's samples are, in tiles. */
export const STEP = 0.25;

/** What either side of the road can be. */
export const EDGES = Object.freeze(['grass', 'lava', 'void']);

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t) => t * t * (3 - 2 * t);

/** The heading of a straight that runs along an axis, as the venue's belts name it, or null. */
export function axisOf(heading) {
  const tx = Math.round(Math.sin(heading) * 1e6) / 1e6, tz = Math.round(Math.cos(heading) * 1e6) / 1e6;
  if (tx === 1) return '+x';
  if (tx === -1) return '-x';
  if (tz === 1) return '+z';
  if (tz === -1) return '-z';
  return null;
}

/**
 * The sections of a circuit, laid from (0, 0) heading +x. `defaults` are each
 * section's: width, shoulder (how far past the road the run-off or lava
 * goes), edge, road and runoff (floor textures), wall (its texture) and
 * wallHeight.
 */
export function layout(defaults = {}) {
  const base = { width: 8, shoulder: 3, edge: 'grass', road: null, runoff: 'grass', wall: null, wallHeight: 0.6, ...defaults };
  const cur = { x: 0, z: 0, h: Math.PI / 2, y: 0, s: 0 };
  const samples = [];
  const sections = [];

  const section = (kind, length, opts, at) => {
    const o = { ...base, ...opts };
    if (!EDGES.includes(o.edge)) throw new Error(`no such edge as ${o.edge}`);
    const sec = {
      kind, name: o.name ?? `${kind} ${sections.length + 1}`, index: sections.length,
      s0: cur.s, length, width: o.width, half: o.width / 2, shoulder: o.shoulder, edge: o.edge, gap: Boolean(o.gap),
      under: o.under ?? 'lava', road: o.road, runoff: o.runoff, wall: o.wall, wallHeight: o.wallHeight,
      y0: cur.y, rise: o.rise ?? 0, start: { x: cur.x, z: cur.z, h: cur.h }, opts: o,
    };
    sec.s1 = sec.s0 + length;
    sec.at = at;
    const n = Math.max(1, Math.round(length / STEP));
    for (let i = 0; i < n; i++) {
      const u = (i * length) / n;
      const p = at(u);
      const t = u / length;
      // A ramp kicks up at a steady slope; anything else eases in and out of its climb.
      const y = sec.y0 + sec.rise * (o.ramp ? t : smooth(t));
      samples.push({
        x: p.x, z: p.z, h: p.h, y, s: sec.s0 + u, sec: sec.index,
        half: sec.half, shoulder: sec.shoulder, edge: sec.edge, gap: sec.gap,
      });
    }
    const end = at(length);
    Object.assign(cur, { x: end.x, z: end.z, h: end.h, y: sec.y0 + sec.rise, s: sec.s1 });
    sections.push(sec);
    return sec;
  };

  const lay = {
    get at() { return { ...cur }; },

    /** Straight on, `length` tiles. */
    straight(length, opts = {}) {
      const { x, z, h } = cur;
      const tx = Math.sin(h), tz = Math.cos(h);
      return section('straight', length, opts, (u) => ({ x: x + tx * u, z: z + tz * u, h }));
    },

    /** A bend of `angle` degrees (positive to the left) round a centerline `radius` tiles out from its middle. */
    bend(angle, radius, opts = {}) {
      const { x, z, h } = cur;
      const a = (angle * Math.PI) / 180, side = Math.sign(a);
      // The middle of the arc, out to the side the road turns to.
      const cx = x + side * Math.cos(h) * radius, cz = z - side * Math.sin(h) * radius;
      const length = Math.abs(a) * radius;
      const sec = section('bend', length, { ...opts }, (u) => {
        const turned = h + side * (u / radius);
        return { x: cx - side * Math.cos(turned) * radius, z: cz + side * Math.sin(turned) * radius, h: turned };
      });
      Object.assign(sec, { angle, radius, center: [cx, cz], side });
      return sec;
    },

    /** Road with nothing under it — the far side of a jump — `length` tiles: lava below, or the dark. */
    gap(length, opts = {}) {
      return lay.straight(length, { name: 'gap', ...opts, gap: true });
    },

    /** Up a kicker to a lip `rise` higher, `length` long: what a jump takes off from. */
    ramp(length, rise, opts = {}) {
      return lay.straight(length, { name: 'ramp', ...opts, rise, ramp: true });
    },

    /**
     * A chicane: a flick `angle` degrees one way (left, if positive), twice
     * that back, and `angle` again to straighten up, each round `radius`. It
     * comes out on the same line it went in on, 4 × radius × sin(angle) on.
     */
    chicane(angle, radius, opts = {}) {
      const name = opts.name ?? `chicane ${sections.length + 1}`;
      return [
        lay.bend(angle, radius, { ...opts, name: `${name} in` }),
        lay.bend(-2 * angle, radius, { ...opts, name }),
        lay.bend(angle, radius, { ...opts, name: `${name} out` }),
      ];
    },

    /**
     * The circuit drawn as on graph paper: from the line (0, 0), going +x,
     * through each corner in turn and back to the line. A corner is
     * { at: [x, z], r, name, ...bend options } and is rounded to radius `r`;
     * `run` is what lies along the way out of it, to the next corner (or, for
     * `start`, from the line to the first corner): a list of pieces, each
     * ['straight' | 'ramp' | 'gap' | 'chicane', length | angle, …], one of
     * them a straight of length null that takes up whatever is left. The
     * last corner has to point the way back along z = 0 to the line.
     */
    through(start, corners) {
      const pts = [[0, 0], ...corners.map((k) => k.at), [0, 0]];
      const heading = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
      // How far each corner's rounding reaches back and on along its legs.
      const turns = corners.map((k, i) => {
        const a = pts[i], p = pts[i + 1], b = pts[i + 2];
        const turn = wrap(heading(p, b) - heading(a, p));
        return { turn, reach: k.r * Math.tan(Math.abs(turn) / 2) };
      });
      const legs = pts.slice(0, -1).map((p, i) => Math.hypot(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]));
      const lead = Math.abs(wrap(heading(pts[0], pts[1]) - Math.PI / 2));
      const back = Math.abs(wrap(heading(pts[pts.length - 2], pts[pts.length - 1]) - Math.PI / 2));
      if (lead > 1e-6 || back > 1e-6) throw new Error('the way out of the line and back to it must both run along +x');
      const lay_ = (pieces, length, where) => {
        const fixed = pieces.reduce((sum, [kind, n, ...rest]) => sum + (n === null ? 0
          : kind === 'chicane' ? 4 * rest[0] * Math.sin((Math.abs(n) * Math.PI) / 180) : n), 0);
        const left = length - fixed;
        if (left < -1e-6) throw new Error(`${where}: ${fixed.toFixed(1)} tiles of pieces on a leg ${length.toFixed(1)} long`);
        for (const [kind, n, ...rest] of pieces) {
          if (kind === 'straight') lay.straight(n ?? left, rest[0]);
          else if (kind === 'ramp') lay.ramp(n, rest[0], rest[1]);
          else if (kind === 'gap') lay.gap(n, rest[0]);
          else if (kind === 'chicane') lay.chicane(n, rest[0], rest[1]);
          else throw new Error(`no such piece as ${kind}`);
        }
      };
      const leg = (i) => legs[i] - (turns[i - 1]?.reach ?? 0) - (turns[i]?.reach ?? 0);
      lay_(start, leg(0), 'the start');
      corners.forEach((k, i) => {
        const { at, r, run = [['straight', null]], ...opts } = k;
        lay.bend((turns[i].turn * 180) / Math.PI, r, opts);
        lay_(run, leg(i + 1), k.name ?? `corner ${i + 1}`);
      });
      return lay;
    },

    /** The circuit as laid: it must be closed. */
    done() {
      const miss = Math.hypot(cur.x, cur.z), turned = wrap(cur.h - Math.PI / 2);
      if (miss > 0.01 || Math.abs(turned) > 1e-6 || Math.abs(cur.y) > 1e-6) {
        throw new Error(`the circuit doesn't close: it ends ${cur.x.toFixed(2)}, ${cur.z.toFixed(2)} from the line, ${(turned * 180 / Math.PI).toFixed(1)}° off, ${cur.y.toFixed(2)} high`);
      }
      return { samples, sections, length: cur.s };
    },
  };
  return lay;
}

/** Puts the road's own width in, and out, over a couple of tiles where it changes, rather than all at once. */
function ease(samples) {
  const n = samples.length, reach = Math.round(2 / STEP);
  const half = samples.map((p) => p.half), shoulder = samples.map((p) => p.shoulder);
  samples.forEach((p, i) => {
    let a = 0, b = 0;
    for (let k = -reach; k <= reach; k++) {
      a += half[(i + k + n) % n];
      b += shoulder[(i + k + n) % n];
    }
    p.half = a / (2 * reach + 1);
    p.shoulder = b / (2 * reach + 1);
  });
}

/** What a tile is. */
const T = Object.freeze({ NONE: 0, ROAD: 1, RUN: 2, LAVA: 3, WALL: 4, GAP: 5 });

/**
 * Builds track `def`: `def.lay(c)` lays its sections, `def.dress(venue, S, kit)`
 * dresses them (`S` the sections by name). Returns what the race needs:
 *   venue, built, world      the venue kit's
 *   samples, length          the centerline, every STEP, and how long a lap is
 *   sections, S              the sections, in order and by name
 *   frame(s, d)              where `s` along and `d` to the left of the line is
 *   nearest(x, z, hint)      { i, s, d, p }: how far along and across (x, z) is
 *   surface(x, z)            'road', 'grass', 'mud', 'ice', 'boost', 'lava', 'wall', or null (off the edge)
 *   clear(x, z, r)           whether nothing of the track is within `r` tiles: room for the scenery
 */
export function buildTrack(def) {
  const c = layout(def.defaults);
  def.lay(c);
  const { samples, sections, length } = c.done();
  ease(samples);

  // The grid: round everything, with room for the walls and what stands by them.
  const margin = def.margin ?? 6;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of samples) {
    const r = p.half + p.shoulder + margin;
    x0 = Math.min(x0, p.x - r); x1 = Math.max(x1, p.x + r);
    z0 = Math.min(z0, p.z - r); z1 = Math.max(z1, p.z + r);
  }
  const ox = Math.floor(x0), oz = Math.floor(z0);
  const cols = Math.ceil(x1) - ox, rows = Math.ceil(z1) - oz;
  for (const p of samples) {
    p.x -= ox; p.z -= oz;
    p.tx = Math.sin(p.h); p.tz = Math.cos(p.h);
    p.nx = p.tz; p.nz = -p.tx;
    p.heading = p.h;
  }
  for (const sec of sections) {
    const at = sec.at;
    sec.start = { ...sec.start, x: sec.start.x - ox, z: sec.start.z - oz };
    if (sec.center) sec.center = [sec.center[0] - ox, sec.center[1] - oz];
    sec.frame = (along, across = 0) => {
      const p = at(Math.max(0, Math.min(sec.length, along)));
      const nx = Math.cos(p.h), nz = -Math.sin(p.h);
      return { x: p.x - ox + nx * across, z: p.z - oz + nz * across, heading: p.h, tx: Math.sin(p.h), tz: Math.cos(p.h), nx, nz };
    };
    /** The tile `along` the section and `across` it. */
    sec.tile = (along, across = 0) => {
      const f = sec.frame(along, across);
      return [Math.floor(f.x), Math.floor(f.z)];
    };
    sec.axis = sec.kind === 'straight' ? axisOf(sec.start.h) : null;
    /** On a straight that runs along an axis: the tiles from `along` for `len`, and from `across` to the left for `width` ([x, z, w, d]). */
    sec.rect = (along, len, across, width) => {
      if (!sec.axis) throw new Error(`${sec.name}: only a straight along an axis has rectangles`);
      const a = sec.frame(along + 0.5, across - 0.5), b = sec.frame(along + len - 0.5, across - width + 0.5);
      const ax = Math.floor(a.x), az = Math.floor(a.z), bx = Math.floor(b.x), bz = Math.floor(b.z);
      return [Math.min(ax, bx), Math.min(az, bz), Math.abs(ax - bx) + 1, Math.abs(az - bz) + 1];
    };
    /** Right across the road, from `along` for `len`. */
    sec.span = (along, len = 1) => sec.rect(along, len, Math.floor(sec.half), Math.floor(sec.half) * 2);
  }
  const S = Object.fromEntries(sections.map((s) => [s.name, s]));
  if (Object.keys(S).length !== sections.length) throw new Error(`${def.name}: two sections share a name`);

  // The samples in buckets, to find the nearest quickly.
  const B = 4, bc = Math.ceil(cols / B) + 1, br = Math.ceil(rows / B) + 1;
  const buckets = Array.from({ length: bc * br }, () => []);
  samples.forEach((p, i) => buckets[Math.floor(p.z / B) * bc + Math.floor(p.x / B)].push(i));
  const n = samples.length;

  /** The nearest sample to (x, z) — near `hint` if given (a racer's last one) — and how far along and to the left of the line it is. */
  function nearest(x, z, hint = -1) {
    let best = -1, bd = Infinity;
    const test = (i) => {
      const p = samples[i], dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    };
    if (hint >= 0) {
      for (let k = -40; k <= 40; k++) test((hint + k + n) % n);
      const p = samples[best];
      if (bd < (p.half + p.shoulder) ** 2) return refine(x, z, best);
      best = -1; bd = Infinity;
    }
    const bx = Math.floor(x / B), bz = Math.floor(z / B);
    // Ring by ring, until what has been found is nearer than anything the next ring could hold.
    for (let r = 0; r <= Math.max(bc, br); r++) {
      for (let j = bz - r; j <= bz + r; j++) for (let i = bx - r; i <= bx + r; i++) {
        if (Math.max(Math.abs(i - bx), Math.abs(j - bz)) !== r) continue;
        if (i < 0 || j < 0 || i >= bc || j >= br) continue;
        for (const k of buckets[j * bc + i]) test(k);
      }
      if (best >= 0 && bd <= (r * B) * (r * B)) break;
    }
    return refine(x, z, best);
  }
  function refine(x, z, i) {
    const p = samples[i];
    const along = (x - p.x) * p.tx + (z - p.z) * p.tz;
    const d = (x - p.x) * p.nx + (z - p.z) * p.nz;
    let s = p.s + along;
    if (s < 0) s += length; else if (s >= length) s -= length;
    return { i, s, d, p };
  }

  /** The height of the line at `s`, between its samples. */
  const lineY = (s) => {
    const u = (((s % length) + length) % length) / STEP;
    const i = Math.floor(u) % n, t = u - Math.floor(u);
    return samples[i].y + (samples[(i + 1) % n].y - samples[i].y) * t;
  };

  // What each tile is, by where its middle is from the line.
  const kind = new Uint8Array(cols * rows);
  const owner = new Int32Array(cols * rows).fill(-1);
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < cols; x++) {
      const near = nearest(x + 0.5, z + 0.5);
      const { p } = near, ad = Math.abs(near.d);
      const k = z * cols + x;
      owner[k] = near.i;
      if (ad <= p.half) kind[k] = p.gap ? T.GAP : T.ROAD;
      else if (ad <= p.half + p.shoulder) kind[k] = p.edge === 'grass' ? T.RUN : p.edge === 'lava' ? T.LAVA : T.NONE;
      else if (ad <= p.half + p.shoulder + 1.5 && p.edge !== 'void') kind[k] = T.WALL;
    }
  }
  // Two parts of the circuit must never run into each other without a wall between.
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x + 1 < cols; x++) {
      for (const [i, j] of [[x + 1, z], [x, z + 1]]) {
        if (j >= rows) continue;
        const a = z * cols + x, b = j * cols + i;
        const driven = (k) => kind[k] === T.ROAD || kind[k] === T.RUN || kind[k] === T.GAP;
        if (!driven(a) || !driven(b)) continue;
        let apart = Math.abs(samples[owner[a]].s - samples[owner[b]].s);
        apart = Math.min(apart, length - apart);
        if (apart > 12) {
          const one = sections[samples[owner[a]].sec].name, other = sections[samples[owner[b]].sec].name;
          throw new Error(`${def.name}: ${one} runs into ${other} at ${x}, ${z}`);
        }
      }
    }
  }

  // The boost belts get a color of their own, put in just before the wall cap (the palette's last).
  const colors = def.palette.tiles;
  const palette = { ...def.palette, tiles: [...colors.slice(0, -1), def.palette.boost ?? '#ffa21e', colors[colors.length - 1]] };
  const BOOST = palette.tiles.length - 2;
  const venue = new Venue({ name: def.name, cols, rows, palette, look: def.look ?? {}, tempo: def.music?.tempo ?? 128 });
  // The corners of the road follow the line's height; everything off it is level with the road beside it.
  const cornerY = (X, Z) => lineY(nearest(X, Z).s);
  const colorOf = def.colorOf ?? (() => 0);
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < cols; x++) {
      const k = z * cols + x, p = samples[owner[k]], sec = sections[p.sec];
      const y = lineY(p.s);
      switch (kind[k]) {
        case T.ROAD: venue.surface(x, z, 1, 1, cornerY, { color: colorOf(p, x, z), tex: sec.road ?? def.defaults?.road ?? null }); break;
        case T.RUN: venue.flat(x, z, 1, 1, y, { color: 1, tex: sec.runoff }); break;
        // The lava lies level along a section, however the road beside it climbs.
        case T.LAVA: venue.zap(x, z, 1, 1, Math.min(sec.y0, sec.y0 + sec.rise) - 0.45); break;
        case T.GAP: if (sec.under === 'lava') venue.zap(x, z, 1, 1, Math.min(sec.y0, sec.y0 + sec.rise) - 1.2); break;
        default: break;
      }
    }
  }
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < cols; x++) {
      const k = z * cols + x;
      if (kind[k] !== T.WALL) continue;
      const p = samples[owner[k]], sec = sections[p.sec];
      venue.wall(x, z, 1, 1, lineY(p.s) + sec.wallHeight, { tex: sec.wall });
    }
  }
  // Lava under a gap reaches out to the walls; nothing else is dug there.
  venue.start = { x: Math.floor(samples[0].x), z: Math.floor(samples[0].z) };

  /** Where `s` along and `d` to the left of the line is: { x, y, z, heading, tx, tz, nx, nz }, its height the ground's there. */
  function frame(s, d = 0) {
    s = ((s % length) + length) % length;
    const u = s / STEP, i = Math.floor(u) % n, t = u - Math.floor(u);
    const a = samples[i], b = samples[(i + 1) % n];
    const h = a.h + wrap(b.h - a.h) * t;
    const tx = Math.sin(h), tz = Math.cos(h), nx = tz, nz = -tx;
    const x = a.x + (b.x - a.x) * t + nx * d, z = a.z + (b.z - a.z) * t + nz * d;
    return { x, z, y: lineY(s), heading: h, tx, tz, nx, nz, half: a.half, s };
  }

  /**
   * The tiles whose middles are `a0`…`a1` along section `sec` and `d0`…`d1` to
   * the left of its line, as [x, z]: a patch that follows a bend's curve.
   */
  function tiles(sec, a0, a1, d0, d1) {
    const out = [];
    for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
      const p = samples[owner[z * cols + x]];
      if (p.sec !== sec.index) continue;
      const near = refine(x + 0.5, z + 0.5, owner[z * cols + x]);
      const along = near.s - sec.s0;
      if (along >= a0 && along <= a1 && near.d >= d0 && near.d <= d1) out.push([x, z]);
    }
    return out;
  }

  // What dresses it: the track's own sections, in its own words.
  // The patches asked for along a section (ice or mud round a bend) are kept as they were asked for, so they can be
  // laid as smooth ribbons rather than as the tiles under them.
  const asked = [];
  const tilesAsked = (sec, a0, a1, d0, d1) => {
    const out = tiles(sec, a0, a1, d0, d1);
    asked.push({ sec, a0, a1, d0, d1, cells: out });
    return out;
  };
  const dressed = def.dress ? def.dress(venue, S, { frame, sections, length, axisOf, tiles: tilesAsked }) : null;
  const patches = [];
  for (const q of asked) {
    const fx = q.cells.map(([x, z]) => venue.cell(x, z)?.fx);
    const kind = fx.filter((f) => f === 'ice').length > fx.length / 2 ? 'ice' : fx.filter((f) => f === 'sticky').length > fx.length / 2 ? 'mud' : null;
    if (!kind) continue;
    const lim = q.sec.half + q.sec.shoulder;
    patches.push({ kind, s0: q.sec.s0 + q.a0 - 0.5, s1: q.sec.s0 + q.a1 + 0.5, d0: Math.max(-lim, q.d0 - 0.5), d1: Math.min(lim, q.d1 + 0.5) });
    for (const [x, z] of q.cells) { const c = venue.cell(x, z); if (c) c.patched = true; }
  }

  for (const cell of venue.cells) if (cell?.fx === 'belt') cell.color = BOOST;

  /** What the ground is at (x, z), as a kart feels it: measured from the line, as the smooth ground is laid. */
  function surface(x, z, hint = -1) {
    const near = nearest(x, z, hint);
    const { p } = near, ad = Math.abs(near.d), sec = sections[p.sec];
    for (const pt of patches) {
      let ds = near.s - pt.s0;
      if (ds < -length / 2) ds += length;
      if (ds >= 0 && ds <= pt.s1 - pt.s0 && near.d >= pt.d0 && near.d <= pt.d1) return pt.kind;
    }
    const cell = venue.cell(Math.floor(x), Math.floor(z));
    if (cell?.fx === 'belt') return 'boost';
    if (p.gap) return ad <= p.half + p.shoulder && sec.under === 'lava' ? 'lava' : null;
    if (ad <= p.half + 0.35) {
      if (cell && !cell.patched && cell.fx === 'ice') return 'ice';
      if (cell && !cell.patched && cell.fx === 'sticky') return 'mud';
      return 'road';
    }
    if (ad <= p.half + p.shoulder) {
      if (p.edge === 'lava') return 'lava';
      if (p.edge === 'void') return null;
      if (cell && !cell.patched && cell.fx === 'ice') return 'ice';
      if (cell && !cell.patched && cell.fx === 'sticky') return 'mud';
      return 'grass';
    }
    return p.edge === 'void' ? null : p.edge === 'lava' && ad <= p.half + p.shoulder + 0.5 ? 'lava' : 'wall';
  }

  /** The height of the smooth ground at (x, z): the line's, across the road and the run-off. */
  function height(x, z, hint = -1) {
    const near = nearest(x, z, hint);
    const { p } = near, sec = sections[p.sec];
    const ad = Math.abs(near.d);
    if (!p.gap && ad <= p.half + 0.05) return lineY(near.s);
    if (!p.gap && ad <= p.half + p.shoulder && p.edge === 'grass') return lineY(near.s);
    if (!p.gap && p.edge === 'lava' && ad <= p.half + p.shoulder) return Math.min(sec.y0, sec.y0 + sec.rise) - 0.45;
    if (p.gap && sec.under === 'lava' && ad <= p.half + p.shoulder) return Math.min(sec.y0, sec.y0 + sec.rise) - 1.2;
    if (p.edge === 'void' || p.gap) return null;
    return venue.heightAt(x, z);
  }

  /** Whether nothing of the track is within `r` tiles of (x, z). */
  function clear(x, z, r) {
    for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) {
      if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
      if (kind[j * cols + i] || venue.cell(i, j)) return false;
    }
    return true;
  }

  // The rig's lights on posts stood on the walls, where there are walls.
  if (def.settle) venue.settleRig({ reach: 3 });
  const built = buildVenue(venue);
  let low = Infinity;
  for (const p of samples) low = Math.min(low, p.y);
  // The ground as it is drawn and driven on: smooth, along the line (see surface.js).
  const smooth = buildSurface({ samples, sections, length, nearest, lineY, venue, def, patches, cols, rows });

  return {
    def, venue, built, world: smooth.world, ground: smooth.parts, patches, lineY, samples, sections, S, length, cols, rows, low, dressed,
    width: def.defaults?.width ?? 8, half: (def.defaults?.width ?? 8) / 2,
    kind, T, frame, nearest, surface, clear, height,
  };
}

/** The circuit as text, a character a tile: for laying one out, and for the tests. */
export function mapOf(track) {
  const ch = { 0: ' ', 1: '#', 2: '.', 3: '~', 4: '|', 5: '_' };
  const rows = [];
  for (let z = 0; z < track.rows; z++) {
    let line = '';
    for (let x = 0; x < track.cols; x++) {
      const cell = track.venue.cell(x, z);
      let c = ch[track.kind[z * track.cols + x]];
      if (cell?.fx === 'belt') c = '>';
      else if (cell?.fx === 'ice') c = '*';
      else if (cell?.fx === 'sticky') c = 'm';
      else if (cell?.crush) c = 'D';
      else if (cell?.trap) c = 'P';
      else if (cell?.kind === 'wall' && cell.prop) c = 'o';
      line += c;
    }
    rows.push(line.replace(/\s+$/, ''));
  }
  const start = track.frame(0);
  const [sx, sz] = [Math.floor(start.x), Math.floor(start.z)];
  rows[sz] = rows[sz].slice(0, sx) + 'S' + rows[sz].slice(sx + 1);
  return rows.join('\n');
}
