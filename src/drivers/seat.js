import { person } from 'madness-classics/characters/person';
import { joints, reachHand } from 'madness-classics/characters/humanoid';

/**
 * In the seat: a cast member (`person()`) made to drive a kart. The kart is
 * low, so they sit on its floor with their legs out in front, knees a little
 * up, and both hands on the wheel. The clip is `drive`, and how they drive is
 * read off `def.live`, which the race sets before each pose:
 *
 * - `steer` (−1 to 1, + to the left) leans them into the turn, turns the head
 *   after it, and turns the wheel in their hands;
 * - `boost` (0 to 1) presses them back into the seat;
 * - `spin` (0 to 1) throws their arms up (they were hit);
 * - `cheer` (0 to 1) is the finish, a fist in the air.
 *
 * The hands find the wheel by the cast's own reach (`reachHand`), once for
 * each of a few turns of the wheel, kept and used from then on; between them
 * the arms are blended. `seat(model, kart)` puts the driver in a kart and
 * tells their hands where its wheel is.
 */

/** How many steps of the wheel's turn the hands are found for, each side of straight. */
const STEPS = 4;
/** How far the wheel turns, at full lock (radians). */
const LOCK = 1.1;

const hold = (k, name, x = 0, y = 0, z = 0) => { const r = k.bone(name).rot; r[0] = x; r[1] = y; r[2] = z; };

/** The person in `opts`, made to drive. `lean` is how far they throw themselves into a turn. */
export function makeDriver(opts, { lean = 1 } = {}) {
  const live = { steer: 0, boost: 0, spin: 0, cheer: 0, wheel: null, found: new Map() };
  const J = joints(opts.b ?? 1);
  let def = null;
  const to = (p) => (def?.warp ? def.warp.to(p) : p);
  // The middle of each fist (as `person` reaches with it), in built space.
  const fist = (S) => { const m = S === 'L' ? 1 : -1, h = J[`hand${S}`]; return to([h[0] - m * 0.0055, h[1] - 0.0155, h[2]]); };

  const body = (k, s, boost, T) => {
    // Let down into the seat: the hips back and down, the legs out along the floor, knees a little up.
    k.move('hips', 0, -0.13, -0.02);
    hold(k, 'thighL', -1.3, 0, 0.1); hold(k, 'shinL', 0.6, 0, 0); hold(k, 'footL', -0.4, 0, 0);
    hold(k, 'thighR', -1.3, 0, -0.1); hold(k, 'shinR', 0.6 + boost * 0.12, 0, 0); hold(k, 'footR', -0.4 - boost * 0.25, 0, 0);
    // Sat back, leaning into the turn.
    hold(k, 'spine', -0.12 - boost * 0.12, 0, s * 0.14);
    hold(k, 'chest', 0.08, s * 0.08, s * 0.08);
    // Eyes on the road, turned into the bend; a little shake from the ground.
    hold(k, 'head', 0.04 + Math.sin(T * 23) * 0.012, s * 0.4, -s * 0.05);
    hold(k, 'neck', 0, 0, 0);
  };

  /** The hands on the wheel turned to `step` of STEPS: found once, by reaching, then remembered. */
  const onWheel = (k, step, boost) => {
    const key = `${step}:${boost}`;
    let got = live.found.get(key);
    if (!got) {
      const w = live.wheel, a = (step / STEPS) * LOCK;
      // Start from arms held out toward it, so the reach goes the short way.
      hold(k, 'armL', -1.1, 0, 0.1); hold(k, 'foreL', -0.6, 0, 0);
      hold(k, 'armR', -1.1, 0, -0.1); hold(k, 'foreR', -0.6, 0, 0);
      for (const [S, m] of [['L', 1], ['R', -1]]) {
        // Each hand at a quarter to three on the rim, the rim turned by a.
        const u = m * Math.cos(a), v = -m * Math.sin(a) * 0.9 + 0.15;
        const target = w.center.map((c, i) => c + w.across[i] * u * w.r + w.up[i] * v * w.r);
        reachHand(k, S, fist(S), target, 24);
      }
      got = ['armL', 'foreL', 'armR', 'foreR', 'handL', 'handR'].map((b) => [b, [...k.bone(b).rot]]);
      live.found.set(key, got);
    }
    return got;
  };

  const style = {
    after(k, { clip, time, seed }) {
      if (clip !== 'drive') return;
      const T = time + seed;
      const s = Math.max(-1, Math.min(1, live.steer)) * lean;
      const boost = live.boost > 0.5 ? 1 : 0;
      body(k, s, boost, T);
      if (live.wheel) {
        // Between the two nearest turns of the wheel that the hands have been found for.
        const f = Math.max(-1, Math.min(1, live.steer)) * STEPS, lo = Math.floor(f), t = f - lo;
        const A = onWheel(k, lo, boost), B = t > 0 ? onWheel(k, Math.min(STEPS, lo + 1), boost) : A;
        A.forEach(([bone, r], i) => { const q = B[i][1]; hold(k, bone, r[0] + (q[0] - r[0]) * t, r[1] + (q[1] - r[1]) * t, r[2] + (q[2] - r[2]) * t); });
      }
      const spin = live.spin, cheer = live.cheer;
      if (spin > 0) {
        // Hit: hands off the wheel and up, waving.
        const wave = Math.sin(T * 14) * 0.3;
        for (const [S, m] of [['L', 1], ['R', -1]]) {
          const r = k.bone(`arm${S}`).rot, f = k.bone(`fore${S}`).rot;
          r[0] += (-2.8 - r[0]) * spin; r[1] *= 1 - spin; r[2] += (m * 0.45 - r[2]) * spin;
          f[0] += (-0.3 + m * wave - f[0]) * spin;
        }
        k.turn('head', -0.2 * spin, Math.sin(T * 9) * 0.5 * spin, 0);
      }
      if (cheer > 0) {
        // The finish: the right fist up and pumping, the left still on the wheel.
        const r = k.bone('armR').rot, f = k.bone('foreR').rot;
        r[0] += (-2.9 - r[0]) * cheer; r[1] *= 1 - cheer; r[2] += (-0.25 - r[2]) * cheer;
        f[0] += (-0.5 + 0.25 * Math.sin(T * 9) - f[0]) * cheer;
      }
    },
  };
  def = person({ ...opts, style });
  def.live = live;
  return def;
}

/**
 * Puts the driver (`model`, from `createModel` of a `makeDriver` definition)
 * in `kart` (from `createKart`): their hips on the seat, their hands told where
 * the wheel is. Their model goes in the kart's chassis, so it leans and
 * bounces with it.
 */
export function seat(model, kart) {
  const { def, skeleton, group } = model;
  const live = def.live, scale = def.scale ?? 1;
  live.wheel = null;
  live.steer = 0;
  model.pose({ clip: 'drive', t: 1, time: 0 });
  const pivot = def.bones.find((b) => b[0] === 'hips')[2];
  const hips = skeleton.point('hips', pivot);
  const at = kart.seatAt;
  group.position.set(at[0] - hips[0] * scale, at[1] - hips[1] * scale, at[2] - hips[2] * scale);
  kart.chassis.add(group);
  // The wheel in the driver's own (built) space: its middle, across it, and up it.
  const into = (p) => [(p[0] - group.position.x) / scale, (p[1] - group.position.y) / scale, (p[2] - group.position.z) / scale];
  const w = kart.wheelAt;
  live.wheel = { center: into(w.center), across: w.across, up: w.up, r: w.r / scale };
  live.found.clear();
  return model;
}
