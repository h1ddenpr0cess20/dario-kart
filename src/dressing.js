/**
 * What is laid on and over the road, drawn along the track's centerline
 * (`track.frame`): white lines down both edges, red-and-white curbs round the
 * bends, the chequered start line under a gantry with the race's name on it,
 * and the rows of item crates. (The boost pads are the venue's own belts.)
 * Everything lies a hair over the venue's own floor, at its height.
 */

/** A canvas, or null under node. */
const canvas = (w, h = w) => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};
const textureOf = (GFX, c, { repeat = false } = {}) => {
  if (!c) return null;
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = GFX.RepeatWrapping; }
  return t;
};

/** A ribbon along the road from `s0` to `s1`, between `d0` and `d1` to the left (numbers, or functions of `s`), lifted `lift` off the ground; `color(s)` per slice. */
function ribbon(track, s0, s1, d0, d1, { lift = 0.02, color = () => [1, 1, 1], step = 0.5 } = {}) {
  const pos = [], col = [], uv = [];
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  const across = (d, s) => (typeof d === 'function' ? d(s) : d);
  const at = (s, d) => {
    const f = track.frame(s, across(d, s));
    // Over whichever is higher of here and a little either side, so it never sinks into a bank.
    return [f.x, f.y + lift, f.z];
  };
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n;
    const A = at(a, d0), B = at(a, d1), C = at(b, d0), D = at(b, d1);
    const c = color((a + b) / 2);
    pos.push(...A, ...C, ...B, ...B, ...C, ...D);
    for (let k = 0; k < 6; k++) col.push(...c);
    uv.push(0, a, 0, b, 1, a, 1, a, 0, b, 1, b);
  }
  return { pos, col, uv };
}

function meshOf(GFX, parts, material) {
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.BufferAttribute(new Float32Array(parts.pos), 3));
  g.setAttribute('color', new GFX.BufferAttribute(new Float32Array(parts.col), 3));
  g.setAttribute('uv', new GFX.BufferAttribute(new Float32Array(parts.uv), 2));
  g.computeVertexNormals();
  const m = new GFX.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

const merge = (list) => ({ pos: list.flatMap((p) => p.pos), col: list.flatMap((p) => p.col), uv: list.flatMap((p) => p.uv) });

/** The race's name, for the gantry's banner. */
function banner(GFX, title, colors) {
  const c = canvas(1024, 128);
  if (c) {
    const g = c.getContext('2d');
    g.fillStyle = colors[0]; g.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#111' : '#f4f4f0'; g.fillRect(i * 32, 0, 32, 14); g.fillRect(i * 32 + 16 * 0, 114, 32, 14); }
    g.fillStyle = colors[1];
    g.font = 'italic 900 78px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(title, 512, 66);
  }
  return textureOf(GFX, c);
}

/** The face of an item crate: a question mark in a circle of light. */
function crateFace(GFX) {
  const c = canvas(128);
  if (c) {
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#ff6ad5'); grad.addColorStop(0.5, '#8a7aff'); grad.addColorStop(1, '#2ad0ff');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120);
    g.fillStyle = '#fff'; g.font = 'bold 92px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', 64, 70);
  }
  return textureOf(GFX, c);
}

/**
 * Dresses `track` in `scene`. Returns { group, crates, update(time) }:
 * `crates` the item crates ({ x, y, z, mesh, ready } the race takes and puts back).
 * The edge lines follow the road's width; the curbs go round the bends;
 * nothing is painted over a gap. A track with `lines: false` (Latent Space,
 * a road of colored light) has none of them, only the line.
 */
export function dressTrack(GFX, scene, track, { title = 'DARIO KART', colors = ['#d97757', '#ffffff'] } = {}) {
  const group = new GFX.Group();
  group.name = 'dressing';
  const { length, def, sections } = track;
  const flat = new GFX.MeshStandardMaterial({ name: 'paint', vertexColors: true, roughness: 0.6 });
  const halfAt = (s) => track.frame(s).half;

  if (def.lines !== false) {
    const lines = [], curbs = [];
    for (const sec of sections) {
      if (sec.gap) continue;
      for (const m of [1, -1]) {
        lines.push(ribbon(track, sec.s0, sec.s1, (s) => m * (halfAt(s) - 0.4), (s) => m * (halfAt(s) - 0.2), { lift: 0.03 }));
        if (sec.kind !== 'bend' || sec.edge === 'void') continue;
        curbs.push(ribbon(track, sec.s0 - 1.5, sec.s1 + 1.5, (s) => m * (halfAt(s) - 0.15), (s) => m * (halfAt(s) + 0.85), {
          lift: 0.045, step: 0.75, color: (u) => (Math.floor(u / 1.5) % 2 ? [0.85, 0.08, 0.06] : [0.95, 0.95, 0.92]),
        }));
      }
    }
    group.add(meshOf(GFX, merge([...lines, ...curbs]), flat));
  }
  const half = halfAt(0), width = half * 2;

  // The start line: two rows of checks across the road.
  const checks = [];
  const n = Math.round(width / 0.5);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < n; i++) {
      const d0 = -half + (i * width) / n, d1 = -half + ((i + 1) * width) / n;
      const dark = (i + row) % 2 === 0;
      checks.push(ribbon(track, row * 0.5 - 0.5, row * 0.5, d0, d1, { lift: 0.05, step: 0.5, color: () => (dark ? [0.04, 0.04, 0.05] : [0.95, 0.95, 0.94]) }));
    }
  }
  group.add(meshOf(GFX, merge(checks), flat));

  // The gantry over the line: two posts and the banner between them.
  const post = new GFX.MeshStandardMaterial({ name: 'gantry', color: new GFX.Color('#2a2a30'), roughness: 0.4, metalness: 0.7 });
  const line = track.frame(0, 0);
  const gantry = new GFX.Group();
  gantry.position.set(line.x, line.y, line.z);
  gantry.rotation.y = line.heading;
  for (const m of [1, -1]) {
    const p = new GFX.Mesh(new GFX.CylinderGeometry(0.12, 0.14, 3.6, 10), post);
    p.position.set(m * (half + 0.6), 1.8, 0);
    p.castShadow = true;
    gantry.add(p);
  }
  const bannerMat = new GFX.MeshStandardMaterial({ name: 'banner', color: new GFX.Color('#ffffff'), roughness: 0.6, side: GFX.DoubleSide, map: banner(GFX, title, colors), emissive: new GFX.Color('#ffffff'), emissiveIntensity: def.night ? 0.5 : 0, emissiveMap: banner(GFX, title, colors) });
  const b = new GFX.Mesh(new GFX.PlaneGeometry(width + 1.6, 0.95), bannerMat);
  b.position.set(0, 3.2, 0);
  b.rotation.y = Math.PI;
  b.castShadow = true;
  gantry.add(b);
  const beam = new GFX.Mesh(new GFX.BoxGeometry(width + 1.8, 0.12, 0.12), post);
  beam.position.set(0, 3.72, 0);
  gantry.add(beam);
  group.add(gantry);

  // The rows of item crates, across the road.
  const crateMat = new GFX.MeshStandardMaterial({ name: 'crate', color: new GFX.Color('#ffffff'), roughness: 0.3, emissive: new GFX.Color('#5a3a9a'), emissiveIntensity: 0.6, map: crateFace(GFX), transparent: true, opacity: 0.88 });
  const crateGeo = new GFX.BoxGeometry(0.5, 0.5, 0.5);
  const crates = [];
  for (const [r, s] of (track.dressed?.items ?? []).entries()) {
    const h = halfAt(s), k = 5;
    for (let i = 0; i < k; i++) {
      const d = -h + 1 + (i * (h * 2 - 2)) / (k - 1);
      const f = track.frame(s, d);
      const mesh = new GFX.Mesh(crateGeo, crateMat);
      mesh.position.set(f.x, f.y + 0.55, f.z);
      mesh.castShadow = true;
      group.add(mesh);
      crates.push({ x: f.x, y: f.y + 0.55, z: f.z, mesh, ready: 0, phase: i * 0.7 + r * 10 });
    }
  }

  scene.add(group);
  return {
    group, crates,
    update(time) {
      for (const c of crates) {
        if (c.ready > time) { c.mesh.visible = false; continue; }
        c.mesh.visible = true;
        const grow = Math.min(1, (time - c.ready) * 3);
        c.mesh.scale.setScalar(Math.max(0.01, grow));
        c.mesh.rotation.set(0.5, time * 1.6 + c.phase, 0.3);
        c.mesh.position.y = c.y + Math.sin(time * 2.4 + c.phase) * 0.07;
      }
    },
  };
}
