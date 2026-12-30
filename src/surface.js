import { World } from 'madness-engine/physics';
import { bakeLight, linearRGB } from 'madness-classics/venue/venue';

/**
 * The circuit's ground, laid smooth along its line rather than in tiles: the
 * road, the run-off either side of it, the walls beyond (a face, a cap and
 * a back), the lava where the edge is lava and under the jumps that have
 * it, the bank down to it, the lip at each end of a jump, and under a road
 * with no edge the slab's own side and underside. Every piece is cut from
 * the line's samples, so the bends are curves, not stairs.
 *
 * What a kart can touch goes into a physics world as well, the very same
 * triangles, so it drives on what it is seen to drive on; and anything the
 * dressing stood up as a solid prop (racks, stands, crates, domes) goes in
 * as a box.
 *
 * Nothing reaches into another part of the circuit: each edge is cut back
 * wherever it would come nearer some other stretch of the line than its own,
 * which is also what keeps the inside of a hairpin from folding over itself.
 */

const WALL = 1.4;       // how thick the walls are
const BANK = 0.7;       // how deep the slab of a road with no edge is
const LIFT = 0.012;     // patches over the road

const wrapS = (ds, L) => { ds %= L; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; return ds; };

/** A heap of triangles with normals, colors and uvs, for one material. */
function parts() { return { position: [], normal: [], color: [], uv: [] }; }

export function buildSurface({ samples, sections, length, nearest, lineY, venue, def, patches, cols, rows }) {
  const n = samples.length;
  const pal = def.palette;
  const color = linearRGB;
  const baked = bakeLight(venue), seen = new Map();
  // The light at a point, looked up on a half-tile grid (the glow it bakes changes slowly; working it out
  // for every corner of every strip is most of the cost of laying a track).
  const light = (x, y, z) => {
    const k = `${Math.round(x * 2)},${Math.round(y * 2)},${Math.round(z * 2)}`;
    let l = seen.get(k);
    if (!l) { l = baked(Math.round(x * 2) / 2, Math.round(y * 2) / 2, Math.round(z * 2) / 2); seen.set(k, l); }
    return l;
  };
  const tiles = pal.tiles.map(color);
  const runoffColor = tiles[1] ?? tiles[0];
  const wallColor = color(pal.walls?.[0] ?? '#808080');
  const colorOf = def.colorOf ?? (() => 0);
  const iceColor = color(pal.ice ?? '#cfe6f4'), mudColor = color(pal.sticky ?? '#8a6a3a');
  const vary = pal.vary ?? 0.08;

  const world = new World({ cols, rows });
  const groups = { road: {}, runoff: {}, wall: {}, lava: parts(), ice: parts(), mud: parts(), bank: parts() };
  const of = (map, key) => (map[key] ??= parts());

  /**
   * A quad A B C D (A–B one edge, C–D the other, A to C along) facing `up` (the
   * side it is seen from, and solid from): into `out`, and if `solid` the world too.
   */
  const quad = (out, A, B, C, D, up, { col = [1, 1, 1], uv = null, solid = true, lit = true } = {}) => {
    // Its normal, from the two diagonals, turned to face `up`.
    const ux = D[0] - A[0], uy = D[1] - A[1], uz = D[2] - A[2];
    const vx = B[0] - C[0], vy = B[1] - C[1], vz = B[2] - C[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    let tris = [[A, C, B], [B, C, D]];
    if (nx * up[0] + ny * up[1] + nz * up[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    // Wound so their own cross product agrees with the normal (the physics reads the side from it).
    const w = (a, b, c) => {
      const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
      return (ey * fz - ez * fy) * nx + (ez * fx - ex * fz) * ny + (ex * fy - ey * fx) * nz;
    };
    tris = tris.map((t) => (w(...t) < 0 ? [t[0], t[2], t[1]] : t));
    const uvs = uv ?? [[A[0], A[2]], [B[0], B[2]], [C[0], C[2]], [D[0], D[2]]];
    const uvOf = (p) => uvs[[A, B, C, D].indexOf(p)];
    for (const t of tris) {
      for (const p of t) {
        out.position.push(p[0], p[1], p[2]);
        out.normal.push(nx, ny, nz);
        if (lit) {
          const l = light(p[0], p[1] + 0.05, p[2]);
          out.color.push(col[0] * l[0], col[1] * l[1], col[2] * l[2]);
        } else out.color.push(col[0], col[1], col[2]);
        out.uv.push(...uvOf(p));
      }
      if (solid) world.addTriangle(t[0][0], t[0][1], t[0][2], t[1][0], t[1][1], t[1][2], t[2][0], t[2][1], t[2][2]);
    }
  };

  // Each sample's frame, and how far each side may reach before it meets another stretch of the line.
  const F = samples.map((p) => {
    const tx = Math.sin(p.h), tz = Math.cos(p.h);
    return { x: p.x, z: p.z, y: p.y, tx, tz, nx: tz, nz: -tx };
  });
  const own = (i, d) => {
    const f = F[i];
    const near = nearest(f.x + f.nx * d, f.z + f.nz * d, i);
    return Math.abs(wrapS(near.s - samples[i].s, length)) < 2.5;
  };
  const reach = (i, side, want) => {
    if (own(i, side * want)) return want;
    let lo = samples[i].half * 0.5, hi = want;
    for (let k = 0; k < 7; k++) { const mid = (lo + hi) / 2; if (own(i, side * mid)) lo = mid; else hi = mid; }
    return lo;
  };
  const ext = samples.map((p, i) => {
    const out = {};
    for (const side of [1, -1]) {
      const r = reach(i, side, p.half), q = reach(i, side, p.half + p.shoulder);
      const w = p.edge === 'void' ? q : reach(i, side, p.half + p.shoulder + WALL);
      out[side] = { r, q: Math.max(r, q), w: Math.max(r, q, w) };
    }
    return out;
  });
  const at = (i, d, y) => [F[i].x + F[i].nx * d, y ?? F[i].y, F[i].z + F[i].nz * d];
  const lavaY = (sec) => Math.min(sec.y0, sec.y0 + sec.rise) - 0.45;
  const pitY = (sec) => Math.min(sec.y0, sec.y0 + sec.rise) - 1.2;
  const propAt = (x, z) => { const c = venue.cell(Math.floor(x), Math.floor(z)); return Boolean(c?.prop); };

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p = samples[i], sec = sections[p.sec];
    const yi = F[i].y, yj = F[j].y;
    const s0 = p.s, s1 = j === 0 ? length : samples[j].s;
    const roadKey = sec.road ?? def.defaults?.road ?? def.look?.floor ?? 'concrete';
    const runKey = sec.runoff ?? 'grass';
    const wallKey = sec.wall ?? def.look?.wall ?? 'brick';
    const H = sec.wallHeight ?? 0.6;
    const base = tiles[colorOf(p, F[i].x, F[i].z) % tiles.length] ?? tiles[0];
    const g = 1 - vary * 0.5 + vary * (((i * 2654435761) >>> 0) % 1000) / 1000 * 0.6;
    const col = base.map((v) => v * g);

    if (!p.gap) {
      // The road, in two halves (so it is lit across its width).
      const road = of(groups.road, roadKey);
      for (const side of [1, -1]) {
        quad(road, at(i, 0, yi), at(i, side * ext[i][side].r, yi), at(j, 0, yj), at(j, side * ext[j][side].r, yj), [0, 1, 0], { col });
      }
    }
    // The lip at each end of a jump: a face down from the road's edge, at the sample where the road ends or starts again.
    if (p.gap !== samples[j].gap) {
      const y = F[j].y, fwd = p.gap ? -1 : 1;
      quad(groups.bank, at(j, ext[j][1].r, y), at(j, -ext[j][-1].r, y), at(j, ext[j][1].r, y - 1.6), at(j, -ext[j][-1].r, y - 1.6), [F[j].tx * fwd, 0, F[j].tz * fwd], { col: wallColor });
    }

    for (const side of [1, -1]) {
      const ei = ext[i][side], ej = ext[j][side];
      if (p.edge === 'grass' && !p.gap) {
        quad(of(groups.runoff, runKey), at(i, side * ei.r, yi), at(i, side * ei.q, yi), at(j, side * ej.r, yj), at(j, side * ej.q, yj), [0, 1, 0], { col: runoffColor });
      }
      if (p.edge === 'lava' && !p.gap) {
        const ly = lavaY(sec);
        // The bank down from the road to the lava, and the lava.
        quad(groups.bank, at(i, side * ei.r, yi), at(j, side * ej.r, yj), at(i, side * ei.r, ly - 0.1), at(j, side * ej.r, ly - 0.1), [F[i].nx * side, 0, F[i].nz * side], { col: wallColor });
        quad(groups.lava, at(i, side * ei.r, ly), at(i, side * ei.q, ly), at(j, side * ej.r, ly), at(j, side * ej.q, ly), [0, 1, 0], { lit: false });
      }
      if (p.gap && sec.under === 'lava') {
        const ly = pitY(sec);
        quad(groups.lava, at(i, 0, ly), at(i, side * ei.q, ly), at(j, 0, ly), at(j, side * ej.q, ly), [0, 1, 0], { lit: false });
      }
      if (p.edge === 'void') {
        // The slab's side, and its underside (seen, not solid).
        if (!p.gap) {
          quad(groups.bank, at(i, side * ei.r, yi), at(j, side * ej.r, yj), at(i, side * ei.r, yi - BANK), at(j, side * ej.r, yj - BANK), [F[i].nx * side, 0, F[i].nz * side], { col: wallColor });
          quad(groups.bank, at(i, 0, yi - BANK), at(i, side * ei.r, yi - BANK), at(j, 0, yj - BANK), at(j, side * ej.r, yj - BANK), [0, -1, 0], { col: wallColor, solid: false });
        }
        continue;
      }
      // The wall: its face to the road, its cap, its back; not where the dressing stood a prop instead.
      const mid = (ei.q + ei.w) / 2;
      if (ei.w - ei.q < 0.2 || propAt(...[at(i, side * mid)[0], at(i, side * mid)[2]])) continue;
      const base = p.edge === 'lava' ? lavaY(sec) - 0.1 : p.gap ? (sec.under === 'lava' ? pitY(sec) : yi - 3) : Math.min(yi, yj);
      const top = (k) => (k === i ? yi : yj) + H;
      const wall = of(groups.wall, wallKey);
      const out = [F[i].nx * side, 0, F[i].nz * side];
      const uvA = (d, y, s) => [s * 0.7, y * 0.7];
      quad(wall, at(i, side * ei.q, base), at(i, side * ei.q, top(i)), at(j, side * ej.q, base), at(j, side * ej.q, top(j)), [-out[0], 0, -out[2]], { col: wallColor, uv: [uvA(0, base, s0), uvA(0, top(i), s0), uvA(0, base, s1), uvA(0, top(j), s1)] });
      quad(wall, at(i, side * ei.q, top(i)), at(i, side * ei.w, top(i)), at(j, side * ej.q, top(j)), at(j, side * ej.w, top(j)), [0, 1, 0], { col: wallColor });
      quad(wall, at(i, side * ei.w, top(i)), at(i, side * ei.w, base - 0.5), at(j, side * ej.w, top(j)), at(j, side * ej.w, base - 0.5), out, { col: wallColor, solid: false, uv: [uvA(0, top(i), s0), uvA(0, base, s0), uvA(0, top(j), s1), uvA(0, base, s1)] });
    }
  }

  // The patches of ice and mud that follow a bend, laid as ribbons over the road.
  for (const pt of patches) {
    const out = pt.kind === 'ice' ? groups.ice : groups.mud;
    const step = 0.5, m = Math.max(1, Math.ceil((pt.s1 - pt.s0) / step));
    for (let k = 0; k < m; k++) {
      const a = pt.s0 + ((pt.s1 - pt.s0) * k) / m, b = pt.s0 + ((pt.s1 - pt.s0) * (k + 1)) / m;
      const fa = frameAt(a), fb = frameAt(b);
      const P = (f, d) => [f.x + f.nx * d, f.y + LIFT, f.z + f.nz * d];
      quad(out, P(fa, pt.d0), P(fa, pt.d1), P(fb, pt.d0), P(fb, pt.d1), [0, 1, 0], { solid: false, col: pt.kind === 'ice' ? iceColor : mudColor });
    }
  }
  // The rest (laid on straights, in rectangles): cell by cell, a hair over the road.
  for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
    const c = venue.cell(x, z);
    if (!c || c.patched || (c.fx !== 'ice' && c.fx !== 'sticky')) continue;
    const y = (X, Z) => lineY(nearest(X, Z).s) + LIFT;
    const out = c.fx === 'ice' ? groups.ice : groups.mud;
    quad(out, [x, y(x, z), z], [x + 1, y(x + 1, z), z], [x, y(x, z + 1), z + 1], [x + 1, y(x + 1, z + 1), z + 1], [0, 1, 0], { solid: false, col: c.fx === 'ice' ? iceColor : mudColor });
  }

  // What the dressing stood up solid: a box each.
  for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
    const c = venue.cell(x, z);
    if (!c?.prop) continue;
    const top = Math.max(...c.h), base = c.base ?? top - 1;
    world.addStatic({ min: [x, Math.min(base, top - 0.5), z], max: [x + 1, c.breakable ? base + 1 : top, z + 1] });
  }
  world.finish();

  function frameAt(s) {
    s = ((s % length) + length) % length;
    const u = s / (length / n), i = Math.floor(u) % n, t = u - Math.floor(u), j = (i + 1) % n;
    const a = F[i], b = F[j];
    const h = samples[i].h + Math.atan2(Math.sin(samples[j].h - samples[i].h), Math.cos(samples[j].h - samples[i].h)) * t;
    const tx = Math.sin(h), tz = Math.cos(h);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, nx: tz, nz: -tx };
  }

  const pack = (pt) => ({
    position: new Float32Array(pt.position), normal: new Float32Array(pt.normal),
    color: new Float32Array(pt.color), uv: new Float32Array(pt.uv),
  });
  const packAll = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, pack(v)]));
  return {
    world,
    parts: {
      road: packAll(groups.road), runoff: packAll(groups.runoff), wall: packAll(groups.wall),
      lava: pack(groups.lava), ice: pack(groups.ice), mud: pack(groups.mud), bank: pack(groups.bank),
    },
    ext,
  };
}
