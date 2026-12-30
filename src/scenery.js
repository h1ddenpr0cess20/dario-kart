import { floorTexture } from 'madness-classics/textures/venue';
import * as TREES from './trees.js';

/**
 * What stands round each track, drawn here from plain shapes (boxes,
 * cylinders, cones, spheres), nothing taken from any other game's library:
 *
 *   valley      glass office towers and low white tech campuses with solar
 *               on the roof, mid-century houses, and trees modeled in trees.js:
 *               date palms, Italian cypresses, valley oaks, shrubs.
 *   datacenter  the hyperscale halls outside — long gray sheds with fans on
 *               the roof — chillers, and power pylons.
 *   mars        the colony: glass domes, habitat modules, solar arrays, a
 *               rocket on its pad, and the red mesas.
 *   latent      nothing at all: the dark, and a few far worlds lit from within.
 *
 * Each piece is drawn into a `Kit` (a heap of shapes, by material, each
 * vertex colored), and the whole setting goes into one kit, so it is a
 * handful of meshes. It is set where the track leaves room (`track.clear`),
 * turned to face the road, on ground that runs out to the horizon.
 */

const rngOf = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** A heap of shapes, by material: each shape moved, turned and colored as it goes in. */
class Kit {
  constructor(GFX) {
    this.GFX = GFX;
    this.parts = new Map();
    /** Where the piece being drawn stands and which way it faces. */
    this.at = { x: 0, y: 0, z: 0, yaw: 0 };
  }

  /** Puts geometry `g` (built round its own middle) in with its middle at (x, y, z) of the piece, `turn` about y, colored `color`. */
  add(material, g, x, y, z, color, turn = 0) {
    const { at } = this;
    g.rotateY(turn);
    g.translate(x, y, z);
    g.rotateY(at.yaw);
    g.translate(at.x, at.y, at.z);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push([g, new this.GFX.Color(color)]);
    return this;
  }

  /** A box `w` × `h` × `d` standing on y. */
  box(material, x, y, z, w, h, d, color, turn = 0) {
    return this.add(material, new this.GFX.BoxGeometry(w, h, d), x, y + h / 2, z, color, turn);
  }

  /** An upright cylinder (a cone, with `top` 0) standing on y. */
  cylinder(material, x, y, z, top, bottom, h, color, sides = 12) {
    return this.add(material, new this.GFX.CylinderGeometry(top, bottom, h, sides), x, y + h / 2, z, color);
  }

  /** A sphere round (x, y, z), or its top half. */
  sphere(material, x, y, z, r, color, { half = false, sides = 16 } = {}) {
    return this.add(material, new this.GFX.SphereGeometry(r, sides, half ? sides / 2 : Math.round(sides * 0.75), 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI), x, y, z, color);
  }

  /** A cylinder lying along the piece's x. */
  tube(material, x, y, z, r, length, color, sides = 12) {
    const g = new this.GFX.CylinderGeometry(r, r, length, sides);
    g.rotateZ(Math.PI / 2);
    return this.add(material, g, x, y, z, color);
  }

  /** Geometry `g`, tipped by `tilt` about x and then turned by `turn`, its middle at (x, y, z). */
  tipped(material, g, x, y, z, color, tilt, turn) {
    g.rotateX(tilt);
    return this.add(material, g, x, y, z, color, turn);
  }

  /** How many shapes it holds of each material: to take a piece out again with `undo`. */
  mark() {
    return new Map([...this.parts].map(([k, v]) => [k, v.length]));
  }

  undo(mark) {
    for (const [k, v] of this.parts) v.length = mark.get(k) ?? 0;
  }

  /** One mesh a material, every shape in it merged. */
  meshes(materials) {
    const GFX = this.GFX;
    const out = [];
    for (const [name, list] of this.parts) {
      if (!list.length) continue;
      let count = 0;
      for (const [g] of list) count += g.index ? g.index.count : g.attributes.position.count;
      const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
      let k = 0;
      for (const [g, c] of list) {
        const p = g.attributes.position.array, n = g.attributes.normal.array;
        // A shape with its own vertex colors keeps them, tinted by its color.
        const vc = g.attributes.color?.array;
        const idx = g.index ? g.index.array : null;
        const m = idx ? idx.length : p.length / 3;
        for (let i = 0; i < m; i++, k++) {
          const v = idx ? idx[i] : i;
          for (let j = 0; j < 3; j++) {
            position[k * 3 + j] = p[v * 3 + j];
            normal[k * 3 + j] = n[v * 3 + j];
          }
          if (vc) { color[k * 3] = vc[v * 3] * c.r; color[k * 3 + 1] = vc[v * 3 + 1] * c.g; color[k * 3 + 2] = vc[v * 3 + 2] * c.b; }
          else { color[k * 3] = c.r; color[k * 3 + 1] = c.g; color[k * 3 + 2] = c.b; }
        }
      }
      const geometry = new GFX.BufferGeometry();
      geometry.setAttribute('position', new GFX.BufferAttribute(position, 3));
      geometry.setAttribute('normal', new GFX.BufferAttribute(normal, 3));
      geometry.setAttribute('color', new GFX.BufferAttribute(color, 3));
      geometry.computeBoundingSphere();
      const mesh = new GFX.Mesh(geometry, materials[name]);
      mesh.castShadow = name !== 'glow' && name !== 'glass';
      mesh.receiveShadow = name !== 'glow';
      mesh.frustumCulled = false;
      out.push(mesh);
    }
    return out;
  }
}

function materialsFor(GFX) {
  const std = (name, o = {}) => new GFX.MeshStandardMaterial({ name, vertexColors: true, roughness: 0.85, ...o });
  return {
    matte: std('matte'),
    metal: std('metal', { roughness: 0.35, metalness: 0.7 }),
    glass: std('glass', { roughness: 0.06, metalness: 0.55 }),
    leaf: std('leaf', { roughness: 0.75, side: GFX.DoubleSide }),
    foliage: std('foliage', { roughness: 0.95 }),
    bark: std('bark', { roughness: 1 }),
    rock: std('rock', { roughness: 1, flatShading: true }),
    glow: new GFX.MeshBasicMaterial({ name: 'glow', vertexColors: true, toneMapped: false }),
  };
}

// ———————————————————————————————————————————————— the pieces: (kit, rnd) → how much room each takes, in tiles

const PIECES = {
  /** A glass office tower: a slab of blue glass in white fins, a crown on top. */
  tower(k, rnd) {
    const w = 5 + rnd() * 3, d = 4 + rnd() * 2, h = 14 + rnd() * 16;
    const glass = ['#3a6a9a', '#4a7aa8', '#2a5a7a', '#5a8ab0'][Math.floor(rnd() * 4)];
    k.box('matte', 0, 0, 0, w + 0.4, 1.2, d + 0.4, '#e8e6e0');
    k.box('glass', 0, 1.2, 0, w, h, d, glass);
    for (let i = 0; i <= 6; i++) {
      const x = -w / 2 + (i * w) / 6;
      k.box('matte', x, 1.2, d / 2, 0.12, h, 0.14, '#f4f2ee').box('matte', x, 1.2, -d / 2, 0.12, h, 0.14, '#f4f2ee');
    }
    k.box('matte', 0, 1.2 + h, 0, w + 0.3, 0.6, d + 0.3, '#f4f2ee');
    k.box('metal', w * 0.2, 1.8 + h, 0, w * 0.3, 1.2, d * 0.4, '#8a9098');
    return Math.hypot(w, d) / 2 + 1;
  },

  /** A tech campus building: two long white floors, a band of glass between, solar on the roof, a lawn and a lit sign. */
  campus(k, rnd) {
    const w = 12 + rnd() * 8, d = 7 + rnd() * 3;
    k.box('matte', 0, 0, 0, w, 1.6, d, '#f2f0ea');
    k.box('glass', 0, 1.6, 0, w - 0.4, 1.6, d - 0.4, '#5a8aa8');
    k.box('matte', 0, 3.2, 0, w + 0.6, 0.5, d + 0.6, '#f8f6f0');
    for (let x = -w / 2 + 1.2; x < w / 2 - 1; x += 1.8) {
      for (let z = -d / 2 + 1.2; z < d / 2 - 1; z += 2) k.tipped('glass', new k.GFX.BoxGeometry(1.5, 0.06, 1.6), x, 3.95, z, '#1a2a4a', -0.3, 0);
    }
    k.box('matte', 0, 0, d / 2 + 2.2, w, 0.05, 3.6, '#6aa048');
    k.box('glow', 0, 0.4, d / 2 + 3.6, 3, 0.7, 0.2, ['#d97757', '#2ad0ff', '#7cff3a', '#ffb02a'][Math.floor(rnd() * 4)]);
    return Math.hypot(w, d + 4) / 2 + 1;
  },

  /** A mid-century house: a long low box, a flat roof overhanging, a wall of glass, a carport post. */
  house(k, rnd) {
    const w = 7 + rnd() * 3, d = 4 + rnd();
    const wall = ['#d8b890', '#e8d8c0', '#c89a6a', '#f0e8d8'][Math.floor(rnd() * 4)];
    k.box('matte', 0, 0, 0, w, 1.4, d, wall);
    k.box('glass', -w * 0.1, 0.1, d / 2 + 0.01, w * 0.6, 1.2, 0.05, '#4a6a80');
    k.box('matte', 0.6, 1.4, 0.3, w + 2.2, 0.2, d + 1.4, '#f4f0e8');
    k.box('matte', w / 2 + 1.4, 0, d / 2 + 0.7, 0.14, 1.4, 0.14, '#3a3a3a');
    return Math.hypot(w + 2, d + 2) / 2 + 0.5;
  },

  /** A date palm (see trees.js): curved ringed trunk, feathered fronds, dates. */
  palm(k, rnd) {
    const { geometry, reach } = TREES.palm(k.GFX, rnd);
    k.add('leaf', geometry, 0, 0, 0, '#ffffff', rnd() * Math.PI * 2);
    return reach * 0.55;
  },

  /** An Italian cypress: a tall flame of tufted foliage. */
  cypress(k, rnd) {
    const { geometry, reach } = TREES.cypress(k.GFX, rnd);
    k.add('foliage', geometry, 0, 0, 0, '#ffffff', rnd() * Math.PI * 2);
    return reach;
  },

  /** A valley oak: a forked trunk, spreading limbs, a broad lumpy canopy. */
  oak(k, rnd) {
    const { geometry, reach } = TREES.oak(k.GFX, rnd);
    k.add('foliage', geometry, 0, 0, 0, '#ffffff', rnd() * Math.PI * 2);
    return reach * 0.8;
  },

  /** A low shrub. */
  shrub(k, rnd) {
    const { geometry, reach } = TREES.shrub(k.GFX, rnd);
    k.add('foliage', geometry, 0, 0, 0, '#ffffff', rnd() * Math.PI * 2);
    return reach;
  },

  /** A hyperscale data hall: a long gray shed, fans on the roof, vents down the side, a lit door. */
  hall(k, rnd) {
    const w = 16 + rnd() * 10, d = 8 + rnd() * 3, h = 3.4 + rnd();
    k.box('matte', 0, 0, 0, w, h, d, '#8a9098');
    for (let x = -w / 2 + 1; x < w / 2; x += 1.6) k.box('matte', x, 0.6, d / 2, 0.8, h - 1.2, 0.06, '#5a6068');
    for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 2.2) {
      k.cylinder('metal', x, h, 0, 0.8, 0.8, 0.6, '#b8bec8', 14);
      k.cylinder('matte', x, h + 0.6, 0, 0.65, 0.65, 0.02, '#1a1e24', 14);
    }
    k.box('glow', -w / 2 + 2, 0, d / 2 + 0.03, 1.4, 2.2, 0.05, '#2ad0ff');
    k.box('glow', 0, h - 0.4, d / 2 + 0.03, w * 0.6, 0.12, 0.05, '#3aff9a');
    return Math.hypot(w, d) / 2 + 1;
  },

  /** A chiller: a squat steel tank, a fan in its lid, a warning light. */
  chiller(k, rnd) {
    const r = 1.6 + rnd() * 0.6, h = 3 + rnd() * 2;
    k.cylinder('metal', 0, 0, 0, r, r, h, '#c8ccd4', 18);
    k.cylinder('matte', 0, h, 0, r * 0.8, r * 0.8, 0.05, '#2a2e36', 18);
    k.box('glow', 0, h * 0.5, r + 0.01, 0.3, 0.3, 0.05, '#ff4a6a');
    return r + 1;
  },

  /** A power pylon: four legs leaning in, crossarms, insulators. */
  pylon(k, rnd) {
    const h = 12 + rnd() * 4, base = 1.6, lean = Math.atan((base * 0.8) / h);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const g = new k.GFX.CylinderGeometry(0.06, 0.09, h, 5);
      g.rotateX(-sz * lean);
      g.rotateZ(sx * lean);
      k.add('metal', g, sx * base * 0.6, h / 2, sz * base * 0.6, '#9aa0a8');
    }
    for (const y of [h * 0.7, h * 0.85]) k.box('metal', 0, y, 0, 5, 0.18, 0.18, '#9aa0a8');
    for (const x of [-2.3, 2.3, -1.4, 1.4]) k.cylinder('matte', x, h * 0.7 - 0.5, 0, 0.08, 0.08, 0.5, '#e8e8e8', 6);
    return 3;
  },

  /** A glass dome on a steel ring, a lit airlock. */
  dome(k, rnd) {
    const r = 3 + rnd() * 3;
    k.cylinder('metal', 0, 0, 0, r * 1.04, r * 1.06, 0.4, '#c8ccd4', 24);
    k.sphere('glass', 0, 0.4, 0, r, '#9ad0e8', { half: true, sides: 24 });
    k.box('matte', 0, 0, r + 0.4, 1.4, 1.6, 1.4, '#d8dce4');
    k.box('glow', 0, 0.3, r + 1.12, 0.7, 1, 0.04, '#ffd890');
    return r + 1.5;
  },

  /** A habitat module: a white cylinder on its side, on legs, windows down its length. */
  habitat(k, rnd) {
    const l = 6 + rnd() * 4, r = 1.1;
    k.tube('matte', 0, 1.6, 0, r, l, '#eceef2', 16);
    for (const x of [-l / 2 + 0.6, l / 2 - 0.6]) k.box('metal', x, 0, 0, 0.2, 0.6, 1.6, '#6a6a70');
    for (let x = -l / 2 + 1; x < l / 2 - 0.6; x += 1.2) k.box('glow', x, 1.75, r - 0.02, 0.5, 0.3, 0.06, '#ffd890');
    return l / 2 + 1;
  },

  /** A solar array: rows of dark panels tipped to the sun. */
  solar(k, rnd) {
    const rows = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < rows; i++) {
      k.box('metal', 0, 0, i * 1.8, 0.1, 0.7, 0.1, '#8a8a90');
      k.tipped('glass', new k.GFX.BoxGeometry(6, 0.06, 1.4), 0, 0.85, i * 1.8, '#1a2448', -0.45, 0);
    }
    return 5;
  },

  /** A rocket on its pad, the tower beside it. */
  rocket(k) {
    k.box('matte', 0, 0, 0, 7, 0.4, 7, '#5a5a60');
    k.cylinder('metal', 0, 0.4, 0, 1.1, 1.1, 12, '#e8eaee', 20);
    k.cylinder('metal', 0, 12.4, 0, 0.05, 1.1, 3, '#e8eaee', 20);
    for (let a = 0; a < 4; a++) k.add('metal', new k.GFX.BoxGeometry(0.15, 2.4, 1.6), Math.cos((a * Math.PI) / 2) * 1.5, 1.6, Math.sin((a * Math.PI) / 2) * 1.5, '#2a2a30', -(a * Math.PI) / 2);
    k.box('metal', 3, 0.4, 0, 1, 15, 1, '#8a4a2a');
    k.box('metal', 2, 11, 0, 2, 0.3, 0.3, '#8a4a2a');
    return 6;
  },

  /** A mesa: layered red rock, flat-topped, in tiers. */
  mesa(k, rnd) {
    const r = 5 + rnd() * 6, tiers = 2 + Math.floor(rnd() * 3);
    let y = 0;
    for (let i = 0; i < tiers; i++) {
      const h = 2 + rnd() * 3, rr = r * (1 - i * 0.22);
      k.cylinder('rock', 0, y, 0, rr * 0.92, rr, h, ['#8a3a1e', '#a04a26', '#7a3218'][i % 3], 7);
      y += h;
    }
    return r + 1;
  },
  /** A smokestack: a tall brick chimney, banded, a red light at the top, smoke-dark at the lip. */
  stack(k, rnd) {
    const h = 10 + rnd() * 8, r = 0.9 + rnd() * 0.4;
    k.box('matte', 0, 0, 0, r * 3, 1.2, r * 3, '#5a5a60');
    k.cylinder('matte', 0, 1.2, 0, r * 0.75, r, h, '#8a4a36', 16);
    for (let y = 4; y < h; y += 5) k.cylinder('metal', 0, 1.2 + y, 0, r * (1 - (y / h) * 0.25) + 0.05, r * (1 - (y / h) * 0.25) + 0.05, 0.3, '#3a3a40', 16);
    k.cylinder('matte', 0, 1.2 + h, 0, r * 0.78, r * 0.75, 0.8, '#1a1a1e', 16);
    k.sphere('glow', 0, 2.2 + h, 0, 0.25, '#ff3a2a', { sides: 8 });
    return r * 1.6 + 1;
  },

  /** A furnace house: a long corrugated shed, its doors open on the glow inside, stacks on the roof. */
  furnace(k, rnd) {
    const w = 14 + rnd() * 8, d = 9 + rnd() * 3, h = 6 + rnd() * 2;
    k.box('matte', 0, 0, 0, w, h, d, '#6a6e76');
    k.tipped('matte', new k.GFX.BoxGeometry(w + 0.4, 0.2, d / 2 + 0.6), 0, h + 0.9, d / 4, '#4a4e56', -0.32, 0);
    k.tipped('matte', new k.GFX.BoxGeometry(w + 0.4, 0.2, d / 2 + 0.6), 0, h + 0.9, -d / 4, '#4a4e56', 0.32, 0);
    for (let x = -w / 2 + 3; x < w / 2 - 2; x += 5) {
      k.box('glow', x, 0, d / 2 + 0.02, 2.6, 3.4, 0.05, ['#ff6a1a', '#ff8a2a', '#ffb02a'][Math.floor(rnd() * 3)]);
      k.cylinder('metal', x, h + 1, -d / 4, 0.5, 0.6, 6 + rnd() * 3, '#3a3a40', 10);
    }
    return Math.hypot(w, d) / 2 + 1;
  },

  /** A crater: a ring of grey rock round a dark floor. */
  crater(k, rnd) {
    const r = 4 + rnd() * 6;
    k.cylinder('matte', 0, 0, 0, r * 0.9, r * 0.9, 0.06, '#4a4a50', 20);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, h = 0.5 + rnd() * 0.8;
      k.add('rock', new k.GFX.BoxGeometry(r * 0.55, h, 1.4 + rnd()), Math.cos(a) * r, h / 2, Math.sin(a) * r, ['#8a8a90', '#7a7a80', '#9a9aa0'][i % 3], -a + Math.PI / 2);
    }
    return r + 1.5;
  },

  /** An office block at night: a dark slab, its windows lit floor by floor, some floors dark. */
  block(k, rnd) {
    const w = 6 + rnd() * 5, d = 6 + rnd() * 4, h = 8 + rnd() * 18;
    const shell = ['#1a1a24', '#22202c', '#16161e', '#2a2630'][Math.floor(rnd() * 4)];
    const lit = ['#ffe0a0', '#fff4d8', '#a8d8ff', '#ffd080'][Math.floor(rnd() * 4)];
    k.box('matte', 0, 0, 0, w, h, d, shell);
    for (let y = 1.4; y < h - 0.8; y += 1.3) {
      for (const [face, len] of [[0, w], [1, d]]) {
        if (rnd() < 0.3) continue;
        const a = (rnd() * 0.4) * len, b = len * (0.6 + rnd() * 0.4);
        for (const side of [1, -1]) {
          if (face === 0) k.box('glow', -len / 2 + (a + b) / 2, y, side * (d / 2 + 0.02), b - a, 0.55, 0.04, lit);
          else k.box('glow', side * (w / 2 + 0.02), y, -len / 2 + (a + b) / 2, 0.04, 0.55, b - a, lit);
        }
      }
    }
    if (rnd() < 0.5) k.sphere('glow', 0, h + 0.4, 0, 0.3, '#ff3a2a', { sides: 8 });
    return Math.hypot(w, d) / 2 + 1;
  },

  /** A billboard on a pole, lit: a slab of color, a stripe across it. */
  billboard(k, rnd) {
    const colors = ['#ff2d95', '#2de2ff', '#a23aff', '#7cff3a', '#ffe14a', '#ff6a1a'];
    const c = colors[Math.floor(rnd() * colors.length)], b = colors[Math.floor(rnd() * colors.length)];
    const h = 6 + rnd() * 4;
    k.cylinder('metal', 0, 0, 0, 0.25, 0.3, h, '#3a3a40', 8);
    k.box('matte', 0, h, -0.15, 7.4, 3.4, 0.2, '#1a1a20');
    k.box('glow', 0, h + 0.2, 0, 7, 3, 0.05, c);
    k.box('glow', 0, h + 1.2, 0.04, 5, 0.5, 0.05, b);
    return 4;
  },
};

/** What each track's setting is made of: [piece, weight], for the big spots and for the small ones round them. */
const SETTINGS = {
  valley: { big: [['campus', 4], ['tower', 2], ['house', 2]], small: [['palm', 4], ['cypress', 3], ['oak', 2], ['shrub', 2]] },
  datacenter: { big: [['hall', 5], ['chiller', 1]], small: [['pylon', 1], ['chiller', 1]], sparse: 0.85 },
  mars: { big: [['dome', 3], ['mesa', 3], ['habitat', 2], ['rocket', 1]], small: [['solar', 2], ['habitat', 1]] },
  foundry: { big: [['furnace', 4], ['hall', 2], ['stack', 1], ['chiller', 1]], small: [['chiller', 2], ['pylon', 1]], sparse: 0.85 },
  moon: { big: [['crater', 2], ['dome', 2], ['habitat', 2], ['rocket', 1]], small: [['crater', 1], ['solar', 2]], sparse: 0.75, earth: true },
  city: { big: [['block', 6], ['tower', 1]], small: [['billboard', 1]], sparse: 0.85 },
};

const pick = (rnd, list) => {
  const total = list.reduce((a, [, w]) => a + w, 0);
  let r = rnd() * total;
  for (const [k, w] of list) if ((r -= w) <= 0) return k;
  return list[0][0];
};

/** A floor texture repeated `n` times across. */
function repeated(GFX, tex, n) {
  if (!tex?.image) return null;
  const t = new GFX.CanvasTexture(tex.image);
  t.colorSpace = tex.colorSpace;
  t.wrapS = t.wrapT = GFX.RepeatWrapping;
  t.repeat.set(n, n);
  return t;
}

/** Stands the setting round `track` in `scene`, and the ground under it all. */
export function dressScenery(GFX, scene, track) {
  const setting = SETTINGS[track.def.scenery];
  if (!setting) return dressSpace(GFX, scene, track);
  const kit = new Kit(GFX);
  const rnd = rngOf(track.cols * 31 + track.rows);
  // Under the lowest of the venue — the lava in its pits — so the ground never covers it.
  const ground = track.venue.lowest - 0.3;
  const taken = [];
  const free = (x, z, r) => track.clear(x, z, r) && taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r);
  const margin = 50;
  for (const [list, spacing, big] of [[setting.big, 14, true], [setting.small, 4, false]]) {
    for (let z = -margin; z < track.rows + margin; z += spacing) {
      for (let x = -margin; x < track.cols + margin; x += spacing) {
        const px = x + (rnd() - 0.5) * spacing * 0.6, pz = z + (rnd() - 0.5) * spacing * 0.6;
        // Thinner further out, so the world fades rather than stops.
        const out = Math.max(0, -px, -pz, px - track.cols, pz - track.rows);
        if (rnd() < out / margin || (!big && rnd() < (setting.sparse ?? 0.4))) continue;
        const type = pick(rnd, list);
        const near = track.nearest(px, pz);
        const mark = kit.mark();
        kit.at = { x: px, y: ground, z: pz, yaw: Math.atan2(near.p.x - px, near.p.z - pz) };
        const r = PIECES[type](kit, rnd);
        // No room for it: taken out again.
        if (!free(px, pz, r)) { kit.undo(mark); continue; }
        taken.push([px, pz, r]);
      }
    }
  }
  const group = new GFX.Group();
  group.name = 'scenery';
  for (const mesh of kit.meshes(materialsFor(GFX))) group.add(mesh);

  // The ground, out to the horizon.
  const g = track.def.ground ?? { color: '#7aa84e', tex: 'grass' };
  const tex = floorTexture(GFX, g.tex);
  const span = Math.max(track.cols, track.rows) + margin * 6;
  const plane = new GFX.Mesh(new GFX.PlaneGeometry(span, span), new GFX.MeshStandardMaterial({
    name: 'ground', color: new GFX.Color(g.color), roughness: 0.95,
    ...(tex?.map ? { map: repeated(GFX, tex.map, span / 2), bumpMap: repeated(GFX, tex.bump, span / 2), bumpScale: 1.2 } : {}),
  }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(track.cols / 2, ground, track.rows / 2);
  plane.receiveShadow = true;
  group.add(plane);
  if (setting.earth) group.add(earth(GFX, track));
  scene.add(group);
  return group;
}

/** The Earth, hanging in the moon's black sky: blue, a little cloud, lit from one side. */
function earth(GFX, track) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#2a5ab8'; x.fillRect(0, 0, 256, 128);
  const rnd = rngOf(7);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = i < 12 ? '#4a8a3a' : 'rgba(255,255,255,0.75)';
    x.beginPath();
    x.ellipse(rnd() * 256, 20 + rnd() * 88, 8 + rnd() * 22, 4 + rnd() * 12, rnd() * 3, 0, Math.PI * 2);
    x.fill();
  }
  const tex = new GFX.CanvasTexture(c);
  tex.colorSpace = GFX.SRGBColorSpace;
  const mesh = new GFX.Mesh(new GFX.SphereGeometry(18, 32, 20), new GFX.MeshBasicMaterial({ map: tex, toneMapped: false }));
  mesh.name = 'earth';
  mesh.position.set(track.cols * 0.5 - 140, 70, track.rows * 0.5 - 180);
  mesh.rotation.set(0.4, 1.2, 0.2);
  return mesh;
}

/**
 * Latent Space has no ground and nothing standing round it: under the road
 * is the dark, and out in it hang a few far worlds, lit from within, the
 * colors of the road.
 */
function dressSpace(GFX, scene, track) {
  const group = new GFX.Group();
  group.name = 'scenery';
  const rnd = rngOf(97);
  const cx = track.cols / 2, cz = track.rows / 2;
  const worlds = [['#5a6aff', 26, 0.4], ['#ff2d95', 14, 2.1], ['#2ad0ff', 9, 3.6], ['#ffe14a', 6, 5.0], ['#c23aff', 18, 4.4]];
  for (const [color, r, a] of worlds) {
    const far = 150 + rnd() * 60;
    const mesh = new GFX.Mesh(new GFX.SphereGeometry(r, 32, 20), new GFX.MeshBasicMaterial({ color: new GFX.Color(color), toneMapped: false }));
    mesh.position.set(cx + Math.cos(a) * far, -30 + rnd() * 70, cz + Math.sin(a) * far);
    group.add(mesh);
    const halo = new GFX.Mesh(new GFX.SphereGeometry(r * 1.25, 32, 20), new GFX.MeshBasicMaterial({ color: new GFX.Color(color), transparent: true, opacity: 0.18, blending: GFX.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.position.copy(mesh.position);
    group.add(halo);
  }
  scene.add(group);
  return group;
}
