/**
 * What the drivers have in common that the cast's wardrobe doesn't already
 * have: curls (tight and lumpy all over, not teased out like `bigHair`),
 * a crop cut close at the sides, a crewneck's ribbed collar, a quarter-zip's
 * collar and zip, and a chain round the neck.
 *
 * Heights are the cast's, as sculpted: the head's middle at 0.67, the crown
 * at about 0.78, the collar at 0.55.
 */

const HEAD = { bone: 'head' };

/**
 * A head of curls: a cap a little proud of the skull, and clusters of round
 * curls over the top and down the sides and back, each lumpy, so it reads as
 * curls and not as a helmet. `volume` how far it stands up and out; `drop`
 * how far down the back and sides it comes; `front` how far forward over the
 * brow the front curls hang.
 */
export function curls(s, color, { volume = 1, drop = 0.05, front = 0.07, seed = 3 } = {}) {
  let a = seed * 9301 + 49297;
  const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
  const H = { ...HEAD, color, mat: 'hair', bump: [0.0035, 90] };
  s.part('hair', () => {
    s.ellipsoid([0, 0.705 + 0.01 * volume, -0.01], [0.106 + 0.01 * volume, 0.092 + 0.018 * volume, 0.11 + 0.008 * volume], { ...H, k: 0.02 });
    // The curls: on a sphere round the crown, more of them on the top than the sides.
    for (let i = 0; i < 46; i++) {
      const u = rnd(), v = rnd();
      const yaw = (u * 2 - 1) * Math.PI, pitch = 0.15 + v * 1.25;
      const r = 0.1 + 0.014 * volume;
      const c = [Math.sin(yaw) * Math.cos(pitch) * r * 1.02, 0.69 + Math.sin(pitch) * r * (0.92 + 0.12 * volume), Math.cos(yaw) * Math.cos(pitch) * r - 0.012];
      // Not over the face: the front ones are kept up above the brow.
      if (c[2] > 0.05 && c[1] < 0.735 + (0.07 - front) * 0.8) continue;
      if (c[1] < 0.69 - drop && c[2] > -0.02) continue;
      s.sphere(c, 0.019 + rnd() * 0.012 * volume, { ...H, k: 0.012 });
    }
    // Down the back of the head to the nape.
    for (const [x, y] of [[0, 0.64], [0.045, 0.645], [-0.045, 0.645], [0.07, 0.665], [-0.07, 0.665]]) {
      if (y > 0.69 - drop - 0.02) s.sphere([x, y + 0.01, -0.088], 0.022, { ...H, k: 0.012 });
    }
    // Off the face and out of the eyes.
    s.box([0, 0.63, 0.13], [0.12, 0.072, 0.06], 0.03, { op: 'sub', k: 0.02 });
  });
}

/**
 * Hair cut short: close at the sides and back, a little more on top, combed
 * one way (`part`: −1 to the right, 1 to the left, 0 straight back) and
 * standing up at the front by `quiff`. `recede` takes the hairline back at the
 * temples; `bald` leaves the top bare (a fringe of it round the sides).
 */
export function crop(s, color, { top = 1, quiff = 0, part = 1, recede = 0, bald = 0 } = {}) {
  const H = { ...HEAD, color, mat: 'hair' };
  s.part('hair', () => {
    if (bald) {
      // Only round the sides and back, below the crown.
      s.ellipsoid([0, 0.672, -0.012], [0.104, 0.075, 0.104], { ...H, k: 0.01, bump: [0.0012, 160] });
      s.box([0, 0.75, 0], [0.2, 0.05, 0.2], 0.03, { op: 'sub', k: 0.03 });
      s.box([0, 0.66, 0.09], [0.2, 0.1, 0.06], 0.02, { op: 'sub', k: 0.02 });
      return;
    }
    s.ellipsoid([0, 0.7, -0.008], [0.104, 0.09 + 0.008 * top, 0.106], { ...H, k: 0.015, bump: [0.0015, 140] });
    // The top: a little fuller, swept to the side of the part, up at the front.
    s.ellipsoid([part * 0.012, 0.75 + 0.008 * top, 0.005], [0.088, 0.04 + 0.014 * top, 0.098], { ...H, k: 0.03, bump: [0.002, 110] });
    if (quiff) s.ellipsoid([-part * 0.012, 0.77 + 0.006 * quiff, 0.065], [0.06, 0.022 * quiff + 0.012, 0.035], { ...H, k: 0.03, bump: [0.002, 110] });
    // Off the forehead, higher at the temples if it is receding.
    s.box([0, 0.635, 0.12], [0.12, 0.066, 0.05], 0.03, { op: 'sub', k: 0.02 });
    if (recede) for (const m of [1, -1]) s.ellipsoid([m * 0.06, 0.725, 0.09], [0.03 * recede + 0.01, 0.03 * recede + 0.01, 0.035], { op: 'sub', k: 0.02 });
  });
}

/** The ribbed collar of a crewneck sweater or a tee, round the neck. */
export function crewCollar(s, color, { y = 0.545, thick = 0.006 } = {}) {
  s.part('outer', () => s.torus([0, y, 0.004], 0.052, thick, { color, mat: 'cloth', bone: 'chest', k: 0.004, rot: [0.18, 0, 0] }));
}

/** A quarter-zip's stand-up collar and its zip down the front. */
export function quarterZip(s, color, { zip = '#c8ccd4' } = {}) {
  s.part('outer', () => {
    s.cylinder([0, 0.556, 0.002], 0.056, 0.016, { color, mat: 'cloth', bone: 'neck', k: 0.006 });
    s.cylinder([0, 0.556, 0.002], 0.05, 0.03, { op: 'sub', k: 0.004 });
    s.box([0, 0.515, 0.07], [0.0035, 0.035, 0.004], 0.002, { color: zip, mat: 'metal', bone: 'chest', k: 0.002 });
    s.box([0, 0.552, 0.06], [0.006, 0.008, 0.004], 0.002, { color: zip, mat: 'metal', bone: 'chest', k: 0.002 });
  });
}

/** A chain round the neck, lying on the collarbones. */
export function chain(s, { color = '#e8c050', y = 0.535 } = {}) {
  s.part('kit', () => {
    for (let i = 0; i < 22; i++) {
      const a = (i / 21 - 0.5) * 2.6;
      s.sphere([Math.sin(a) * 0.062, y - Math.cos(a * 0.9) * 0.022 + 0.022, Math.cos(a) * 0.062 + 0.004], 0.0042, { color, mat: 'metal', bone: 'chest', k: 0.002 });
    }
  });
}

/** Stubble: a shadow of beard, painted on, not grown. */
export function stubble(s, { hair = '#3a2a20', skin = '#e9b48f', amount = 0.35 } = {}) {
  const mouth = (p) => Math.hypot(p[0] / 1.5, (p[1] - 0.611) * 1.2) - 0.014;
  s.paint((p) => Math.max(p[1] - 0.638, -mouth(p), p[1] - 0.66 + Math.abs(p[0]) * 0.1, 0.035 - p[2], 0.555 - p[1]), mixHex(skin, hair, amount), 0.004);
}

/** Part way from `a` to `b` (hex colors), as a hex color. */
export function mixHex(a, b, k) {
  const parse = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const A = parse(a), B = parse(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Glasses drawn bold, as a cartoon's are, so they hold up at the size the
 * karts are seen at: a rounded-square rim round each eye, a bridge, and the
 * arms back to the ears. `thin` for rimless (a fine line, lighter). `size` is
 * a lens's half width.
 */
export function specs(s, { rim = '#1a1a1e', size = 0.025, thin = false } = {}) {
  const eyes = s.eyes ?? [[0.041, 0.668, 0.089], [-0.041, 0.668, 0.089]];
  const F = { ...HEAD, color: rim, mat: thin ? 'metal' : 'plastic', k: 0.002 };
  const t = thin ? 0.0042 : 0.0058, yaw = 0.16;
  const centers = [];
  s.part('frames', () => {
    eyes.forEach((e, i) => {
      const m = i === 0 ? 1 : -1;
      const c = [e[0] + m * 0.002, e[1] + 0.002, e[2] + 0.03];
      centers.push(c);
      // The rim: a rounded box with a lens-shaped hole through it.
      s.box(c, [size * 1.12, size * 0.8, t], t * 0.9, { ...F, rot: [0, m * yaw, 0] });
      s.box(c, [size * 1.12 - t * 1.6, size * 0.8 - t * 1.6, t * 3], t * 0.6, { op: 'sub', k: 0.001, rot: [0, m * yaw, 0] });
      // The arm, back from the outside of the rim over the ear.
      const h = [c[0] + m * size * 1.1, c[1] + size * 0.3, c[2] - size * 0.2];
      s.limb(h, [m * 0.104, 0.676, 0.01], t * 0.7, t * 0.7, F);
      s.limb([m * 0.104, 0.676, 0.01], [m * 0.1, 0.664, -0.035], t * 0.7, t * 0.6, F);
    });
    const [L, R] = centers;
    s.limb([L[0] - size * 1.0, L[1] + 0.004, L[2]], [R[0] + size * 1.0, R[1] + 0.004, R[2]], t * 0.7, t * 0.7, F);
  });
}
