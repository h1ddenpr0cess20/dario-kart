/**
 * The kart: a go-kart drawn from plain shapes, at the size of the tiles the
 * tracks are laid in (a tile is about a meter and a half): a low tray of a
 * chassis on four fat tires, side pods, a fairing over the nose with the
 * driver's number plate on it, a bucket seat, a steering wheel on its column,
 * a little engine behind the seat with its exhaust, and bumpers front and
 * back. Three shapes of it — `classic`, `sleek` (a longer nose, a wing on the
 * back) and `wedge` (all flat planes and hard edges) — in each racer's
 * colors.
 *
 * It faces +z, its origin on the ground under its middle. `seat` is where
 * the driver's hips go and `wheelAt` where the steering wheel is (for
 * `drivers/seat`); `wheels` roll (about x) and `front` steer too (about y);
 * `wheel` is the steering wheel, turned about z (−steer × LOCK).
 */

export const KART = Object.freeze({
  length: 1.15,
  width: 0.8,
  /** The front and back tires. */
  front: { r: 0.11, w: 0.1, x: 0.33, z: 0.38 },
  back: { r: 0.13, w: 0.14, x: 0.345, z: -0.36 },
  /** Where the driver's hips go, on the seat. */
  seat: [0, 0.2, -0.17],
  /** The steering wheel: its middle and radius; its face tipped back toward the driver. */
  wheel: { center: [0, 0.3, 0.07], r: 0.072 },
});

/** How far the steering wheel turns at full lock, in radians. */
export const LOCK = 1.1;

/** A kart's number plate: the racer's initial in a roundel, painted on a canvas. */
function plate(GFX, letter, ink, paper) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = paper;
  g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  g.lineWidth = 8; g.strokeStyle = ink;
  g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
  g.fillStyle = ink;
  g.font = 'bold 76px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(letter, 64, 70);
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  return t;
}

/**
 * A kart in `look` ({ body, trim, seat, style }), with `letter` on its plate.
 * Returns { group, chassis, wheels, front, wheel, seatAt, wheelAt, pipes, materials }.
 */
export function createKart(GFX, look, { letter = '' } = {}) {
  const { body = '#d97757', trim = '#f4efe6', seat: seatColor = '#222', style = 'classic' } = look;
  const group = new GFX.Group();
  group.name = 'kart';
  // What leans and pitches (the chassis on its springs) apart from what rolls along the ground.
  const chassis = new GFX.Group();
  group.add(chassis);

  const paint = new GFX.MeshPhysicalMaterial({ name: 'paint', color: new GFX.Color(body), roughness: 0.32, metalness: style === 'wedge' ? 0.55 : 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
  const trimMat = new GFX.MeshPhysicalMaterial({ name: 'trim', color: new GFX.Color(trim), roughness: 0.4, clearcoat: 0.6 });
  const dark = new GFX.MeshStandardMaterial({ name: 'frame', color: new GFX.Color('#1c1c20'), roughness: 0.55, metalness: 0.6 });
  const chrome = new GFX.MeshStandardMaterial({ name: 'chrome', color: new GFX.Color('#d8dce2'), roughness: 0.18, metalness: 1 });
  const rubber = new GFX.MeshStandardMaterial({ name: 'rubber', color: new GFX.Color('#141416'), roughness: 0.85 });
  const seatMat = new GFX.MeshPhysicalMaterial({ name: 'seat', color: new GFX.Color(seatColor), roughness: 0.6, sheen: 0.3 });
  const tex = plate(GFX, letter, '#16161a', '#f6f4ee');
  const plateMat = new GFX.MeshStandardMaterial({ name: 'plate', color: new GFX.Color('#ffffff'), roughness: 0.5, ...(tex ? { map: tex } : {}) });

  const add = (geometry, material, x = 0, y = 0, z = 0, parent = chassis) => {
    const m = new GFX.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new GFX.BoxGeometry(w, h, d);
  const rod = (r, l, n = 10) => new GFX.CylinderGeometry(r, r, l, n);

  // The tray: the floor pan and the frame rails along it.
  add(box(0.5, 0.035, 0.98), dark, 0, 0.085, 0);
  for (const m of [1, -1]) add(rod(0.018, 0.98), chrome, m * 0.25, 0.1, 0).rotation.x = Math.PI / 2;

  // The side pods, the nose and the back, by shape.
  if (style === 'wedge') {
    // Flat planes and hard edges: a wedge of a nose rising to the cowl, slab pods.
    const s = new GFX.Shape();
    s.moveTo(0.56, 0.1); s.lineTo(0.56, 0.15); s.lineTo(0.12, 0.33); s.lineTo(0.02, 0.33); s.lineTo(0.02, 0.1);
    const nose = new GFX.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: false });
    nose.translate(0, 0, -0.23);
    add(nose, paint, 0, 0, 0).rotation.y = -Math.PI / 2;
    for (const m of [1, -1]) {
      const pod = add(box(0.12, 0.13, 0.56), paint, m * 0.27, 0.165, -0.08);
      pod.rotation.z = m * 0.08;
    }
    add(box(0.5, 0.025, 0.06), trimMat, 0, 0.335, 0.08);
  } else {
    // A rounded fairing over the nose and pods that bulge.
    const s = new GFX.Shape();
    const long = style === 'sleek' ? 0.62 : 0.55;
    s.moveTo(long, 0.1); s.quadraticCurveTo(long + 0.03, 0.2, long - 0.12, 0.22); s.quadraticCurveTo(0.2, 0.3, 0.06, 0.31); s.lineTo(0.03, 0.1);
    const nose = new GFX.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3, curveSegments: 10 });
    nose.translate(0, 0, -0.21);
    add(nose, paint, 0, 0, 0).rotation.y = -Math.PI / 2;
    for (const m of [1, -1]) {
      const pod = add(new GFX.SphereGeometry(1, 16, 10), paint, m * 0.27, 0.16, -0.06);
      pod.scale.set(0.075, 0.07, 0.3);
    }
  }
  // The number plate on the nose, lying on it, tipped back with it.
  const P = { classic: [0.305, 0.34, -1.32], sleek: [0.3, 0.38, -1.3], wedge: [0.252, 0.33, -1.18] }[style] ?? [0.3, 0.34, -1.3];
  const p = add(new GFX.CircleGeometry(0.07, 24), plateMat, 0, P[0], P[1]);
  p.rotation.x = P[2];

  // The bumpers: a bar across the front, a wider one round the back.
  add(rod(0.022, 0.62), trimMat, 0, 0.11, 0.6).rotation.z = Math.PI / 2;
  for (const m of [1, -1]) add(rod(0.018, 0.12), trimMat, m * 0.2, 0.11, 0.55).rotation.x = Math.PI / 2;
  add(rod(0.026, 0.84), trimMat, 0, 0.14, -0.58).rotation.z = Math.PI / 2;

  // The seat: a bucket, its back tipped.
  add(box(0.3, 0.04, 0.26), seatMat, 0, 0.12, -0.16);
  const back = add(box(0.32, 0.34, 0.05), seatMat, 0, 0.27, -0.31);
  back.rotation.x = -0.32;
  for (const m of [1, -1]) {
    const side = add(box(0.04, 0.16, 0.24), seatMat, m * 0.165, 0.18, -0.2);
    side.rotation.x = -0.15;
  }

  // The engine behind the seat, its exhaust pipes, and on a sleek kart a wing.
  add(box(0.2, 0.15, 0.16), dark, 0.0, 0.19, -0.46);
  add(box(0.22, 0.03, 0.18), paint, 0.0, 0.28, -0.46);
  const pipes = [];
  for (const m of [1, -1]) {
    const pipe = add(rod(0.024, 0.2, 10), chrome, m * 0.09, 0.25, -0.58);
    pipe.rotation.x = Math.PI / 2 - 0.5;
    pipes.push(pipe);
  }
  if (style === 'sleek') {
    add(box(0.74, 0.02, 0.12), paint, 0, 0.46, -0.52).rotation.x = 0.12;
    for (const m of [1, -1]) add(box(0.02, 0.2, 0.03), dark, m * 0.2, 0.36, -0.52);
  }

  // The steering column and the wheel at its top, its face to the driver; `wheel` turns about the column.
  const tilt = 0.75, W = KART.wheel;
  const mount = new GFX.Group();
  mount.position.set(...W.center);
  mount.rotation.x = tilt;
  chassis.add(mount);
  const wheel = new GFX.Group();
  mount.add(wheel);
  add(new GFX.TorusGeometry(W.r, 0.014, 8, 22), rubber, 0, 0, 0, wheel);
  add(box(W.r * 1.9, 0.02, 0.014), trimMat, 0, 0, 0, wheel);
  add(new GFX.CylinderGeometry(0.022, 0.022, 0.03, 12), trimMat, 0, 0, 0.0, wheel).rotation.x = Math.PI / 2;
  const column = add(rod(0.012, 0.26), dark, 0, 0, 0.13, mount);
  column.rotation.x = Math.PI / 2;

  // The tires, each on its hub: the back two fatter. Each is a group that rolls about x; the front ones sit in
  // groups that steer about y.
  const wheels = [], front = [];
  const tire = (spec, m, steered) => {
    const mount = new GFX.Group();
    mount.position.set(m * spec.x, spec.r, spec.z);
    group.add(mount);
    const roll = new GFX.Group();
    mount.add(roll);
    const t = add(new GFX.CylinderGeometry(spec.r, spec.r, spec.w, 18), rubber, 0, 0, 0, roll);
    t.rotation.z = Math.PI / 2;
    const hub = add(new GFX.CylinderGeometry(spec.r * 0.55, spec.r * 0.55, spec.w + 0.01, 12), trimMat, 0, 0, 0, roll);
    hub.rotation.z = Math.PI / 2;
    // A spoke across the hub, so it is seen to turn.
    add(box(spec.w + 0.02, spec.r * 0.9, 0.025), chrome, 0, 0, 0, roll);
    wheels.push(roll);
    if (steered) front.push(mount);
  };
  for (const m of [1, -1]) { tire(KART.front, m, true); tire(KART.back, m, false); }
  // The axle stubs out to the front tires and the axle across the back.
  add(rod(0.016, 0.66), chrome, 0, KART.back.r, KART.back.z).rotation.z = Math.PI / 2;
  add(rod(0.014, 0.6), chrome, 0, KART.front.r, KART.front.z).rotation.z = Math.PI / 2;

  // The wheel's frame, for the driver's hands: across it (to the driver's left), and up it.
  const wheelAt = { center: W.center, r: W.r, across: [1, 0, 0], up: [0, Math.cos(tilt), Math.sin(tilt)] };

  return { group, chassis, wheels, front, wheel, seatAt: KART.seat, wheelAt, pipes, materials: { paint, trimMat, dark, chrome, rubber, seatMat, plateMat } };
}
