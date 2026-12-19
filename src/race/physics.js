import { createBall, collideBalls, placeBall, stepBall } from 'madness-engine/physics';

/**
 * How a kart drives, on the engine's ball physics: the kart is a ball that
 * the walls, floors, ramps and drops push about, and on top of that a
 * heading, a throttle, grip that kills the sideways slide, a hop into a
 * drift, and the mini-turbo out of it. Everything here is plain numbers, so
 * the tests can race it without a screen.
 *
 * Units are tiles (about a meter and a half) and seconds. Heading 0 is +z,
 * π/2 is +x; `steer` is −1…1, positive to the left (the heading increases).
 */

export const TUNING = Object.freeze({
  top: 13.5,          // top speed, flat out on the road
  reverse: 4,         // backing up
  accel: 11,          // off the line
  brake: 22,
  coast: 0.7,         // lift off: speed lost a second, as a fraction
  turn: 2.3,          // radians a second at full lock, at speed
  grip: 9,            // how fast the sideways slide dies, a second
  driftGrip: 2.2,
  driftTurn: [0.55, 2.1], // radians a second in a drift: steering out of it, into it
  hop: 3.2,
  boostTop: 20,
  boostAccel: 40,
  charge: [0.75, 1.7], // seconds of drift for a blue spark, an orange one
  turbo: [0.55, 1.1],  // seconds of mini-turbo they give
  grass: 0.5, mud: 0.42, ice: 0.12, // off the road: top speed, and on ice the grip
  bumper: 7,
  radius: 0.34,
});

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** A racer at rest: `stats` are the roster's (speed, accel, grip, weight, each about 1). */
export function createRacer({ id, stats = {}, x = 0, y = 0, z = 0, heading = 0 } = {}) {
  const ball = createBall({ x, y, z, r: TUNING.radius, mass: stats.weight ?? 1, bounce: 0.35, bounceFrom: 6 });
  return {
    id, stats, ball, heading,
    /** Speed along the heading (negative backing up). */
    forward: 0,
    steer: 0,
    drift: 0,            // 0, or the side of the drift (+1 left, −1 right)
    charge: 0,
    spark: 0,            // 0, 1 (blue), 2 (orange)
    hopping: false,
    boost: 0,            // seconds of boost left
    star: 0,             // seconds of overclock left
    shrink: 0,           // seconds of rate limit left
    spin: 0,             // seconds of spinning out left
    squash: 0,           // seconds flat under a drop
    out: 0,              // seconds out of the race (fallen, burnt) before they are put back
    safe: 0,             // seconds they can't be hit, after being put back
    surface: 'road',
    hint: -1,            // the nearest centerline sample, last step
    s: 0, d: 0,          // where they are along and across the line
    dist: 0,             // how far round they have gone, laps and all
    safeS: 0,            // the last place along the line where they were on the road
    safeDist: 0,         // and how far round they had gone there
    events: [],
  };
}

/** Puts the racer at `s` along the line, `d` to its left, facing down the road, at rest. */
export function placeRacer(r, track, s, d = 0) {
  const f = track.frame(s, d);
  placeBall(r.ball, f.x, f.y + TUNING.radius + 0.05, f.z);
  r.heading = f.heading;
  r.forward = 0;
  r.drift = 0; r.charge = 0; r.spark = 0; r.hopping = false;
  r.hint = track.nearest(f.x, f.z).i;
  r.s = f.s; r.d = d;
  r.safeS = s;
}

/** Where the racer is, measured against the line: along, across, and how far round they have gone. */
export function measure(r, track) {
  const near = track.nearest(r.ball.x, r.ball.z, r.hint);
  r.hint = near.i;
  let ds = near.s - r.s;
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  // A jump across the infield (or a bad nearest) is not progress.
  if (Math.abs(ds) < 12) r.dist += ds;
  r.s = near.s;
  r.d = near.d;
  return near;
}

/**
 * One step of a racer. `input` is { throttle (−1…1), steer (−1…1), drift (held) };
 * `ctx` is { track, machinery, time }. Pushes what happened onto `r.events`.
 */
export function stepRacer(r, input, ctx, dt) {
  const { track } = ctx;
  const T = TUNING, st = r.stats;
  const b = r.ball;
  for (const k of ['boost', 'star', 'shrink', 'spin', 'squash', 'safe']) r[k] = Math.max(0, r[k] - dt);

  if (r.out > 0) {
    r.out -= dt;
    if (r.out <= 0) {
      placeRacer(r, track, r.safeS - 1, clamp(r.d, -1.5, 1.5));
      // Back where they left the road, and no further round for the fall.
      r.dist = r.safeDist - 1;
      r.safe = 1.5;
      r.events.push({ type: 'back' });
    }
    return;
  }

  const stunned = r.spin > 0 || r.squash > 0;
  const throttle = stunned ? 0 : clamp(input.throttle ?? 0, -1, 1);
  const steer = stunned ? 0 : clamp(input.steer ?? 0, -1, 1);
  r.steer += (steer - r.steer) * Math.min(1, dt * 10);

  const grounded = b.grounded;
  const surface = r.surface = track.surface(b.x, b.z, r.hint) ?? 'void';
  const onBoost = grounded && surface === 'boost';
  if (onBoost && r.boost < 0.5) { r.boost = 0.7; r.events.push({ type: 'boost', from: 'pad' }); }

  // How fast they can go here.
  let top = T.top * (st.speed ?? 1);
  if (grounded && r.star <= 0) {
    if (surface === 'grass') top *= T.grass;
    else if (surface === 'mud') top *= T.mud;
  }
  if (r.shrink > 0) top *= 0.65;
  if (r.star > 0) top *= 1.15;
  const boosting = r.boost > 0 || r.star > 0;
  if (r.boost > 0) top = Math.max(top, T.boostTop * (st.speed ?? 1));

  // The heading and the velocity along it and across it.
  const hx = Math.sin(r.heading), hz = Math.cos(r.heading);
  const lx = hz, lz = -hx;
  let f = b.vx * hx + b.vz * hz;
  let l = b.vx * lx + b.vz * lz;

  // Drifting: a hop to start it, the side picked on landing, held as long as the button is.
  if (input.drift && grounded && !r.drift && !r.hopping && f > 5 && !stunned) {
    r.hopping = true;
    b.vy = T.hop;
    b.grounded = false;
    r.events.push({ type: 'hop' });
  }
  if (r.hopping && grounded && b.vy <= 0.5) {
    r.hopping = false;
    if (input.drift && Math.abs(steer) > 0.25 && f > 5) { r.drift = Math.sign(steer); r.charge = 0; r.spark = 0; r.events.push({ type: 'drift' }); }
  }
  if (r.drift) {
    if (!input.drift || f < 4 || stunned) {
      if (r.spark > 0 && !stunned) {
        r.boost = Math.max(r.boost, T.turbo[r.spark - 1]);
        r.events.push({ type: 'boost', from: 'turbo', level: r.spark });
      }
      r.drift = 0; r.charge = 0; r.spark = 0;
    } else if (grounded) {
      r.charge += dt * (0.7 + 0.5 * Math.max(0, steer * r.drift));
      const spark = r.charge >= T.charge[1] ? 2 : r.charge >= T.charge[0] ? 1 : 0;
      if (spark > r.spark) { r.spark = spark; r.events.push({ type: 'spark', level: spark }); }
    }
  }

  if (grounded) {
    // The throttle.
    const accel = (boosting ? T.boostAccel : T.accel) * (st.accel ?? 1);
    if (throttle > 0) {
      if (f < top) f = Math.min(top, f + accel * throttle * (1 - 0.55 * Math.max(0, f) / top) * dt);
      else f = Math.max(top, f - 8 * dt);
    } else if (throttle < 0) {
      if (f > 0) f = Math.max(0, f - T.brake * -throttle * dt);
      else f = Math.max(-T.reverse, f - T.accel * 0.6 * -throttle * dt);
    } else {
      f -= f * T.coast * dt;
      if (f > top) f = Math.max(top, f - 8 * dt);
    }
    if (boosting && r.boost > 0 && throttle >= 0) f = Math.max(f, Math.min(top, f + T.boostAccel * dt));

    // Grip: the slide across the heading dies away (slowly in a drift, hardly at all on ice).
    let grip = (r.drift ? T.driftGrip : T.grip) * (st.grip ?? 1);
    if (surface === 'ice' && r.star <= 0) grip *= T.ice;
    l *= Math.exp(-grip * dt);
  }

  // Turning: needs speed, and is a little less at the top end; in a drift, set by the drift.
  const pace = clamp(Math.abs(f) / 5, 0, 1);
  let yaw;
  if (r.drift) {
    const into = r.steer * r.drift; // −1 (steering out) … 1 (steering in)
    yaw = r.drift * (T.driftTurn[0] + (T.driftTurn[1] - T.driftTurn[0]) * (into + 1) / 2);
  } else {
    yaw = r.steer * T.turn * (st.grip ?? 1) ** 0.5 * pace * (1 - 0.22 * clamp(f / T.top, 0, 1.4)) * Math.sign(f || 1);
  }
  if (!grounded) yaw *= 0.45;
  if (r.spin > 0) yaw = 11 * Math.min(1, r.spin);
  r.heading = wrap(r.heading + yaw * dt);

  if (grounded) {
    // The velocity turns with the heading, but for the slide still left.
    const nx = Math.sin(r.heading), nz = Math.cos(r.heading);
    if (r.spin > 0 || r.squash > 0) { f *= Math.exp(-3 * dt); }
    // How much of the velocity swings round with the kart this step: what doesn't is the slide.
    const follow = surface === 'ice' && r.star <= 0 ? 0.35 : r.drift ? 0.6 : 0.85;
    b.vx = (hx * f + lx * l) * (1 - follow) + (nx * f + nz * l) * follow;
    b.vz = (hz * f + lz * l) * (1 - follow) + (nz * f - nx * l) * follow;
  }

  const wasGrounded = b.grounded;
  const res = stepBall(b, track.world, 0, 0, dt, { drag: 0, push: 0, airPush: 0 });
  // Off the end of a kicker: a kick up into the air, enough to clear the gap after it at racing speed.
  if (wasGrounded && !b.grounded && b.vy > 0.5 && onKicker(track, r.s)) {
    b.vy += 3;
    r.events.push({ type: 'launch' });
  }
  // Under a drop: flattened, and squeezed out from under it the shortest way, not down through the road.
  for (const c of ctx.machinery?.crushers ?? []) {
    const { min, max } = c.box;
    if (b.x < min[0] - b.r * 0.5 || b.x > max[0] + b.r * 0.5 || b.z < min[2] - b.r * 0.5 || b.z > max[2] + b.r * 0.5) continue;
    if (b.y > max[1] + b.r || b.y < c.base - 0.5) continue;
    const under = b.y < max[1] && max[1] - c.base < 0.9 * 1.5 && c.box.vy < -0.5;
    if (!under && !res.crushed) continue;
    // Out the far side, the way they were going (the lanes either side may be drops too, and behind
    // them they would only meet this one again).
    const on = Math.abs(hx) > Math.abs(hz)
      ? (hx > 0 ? [max[0] - b.x, 1, 0] : [b.x - min[0], -1, 0])
      : (hz > 0 ? [max[2] - b.z, 0, 1] : [b.z - min[2], 0, -1]);
    const [depth, ex, ez] = on;
    b.x += ex * (depth + b.r + 0.05); b.z += ez * (depth + b.r + 0.05);
    b.y = c.base + b.r + 0.02; b.vy = 0;
    if (r.star <= 0 && r.safe <= 0 && r.squash <= 0) {
      r.squash = 1.1;
      r.safe = 1.6;
      b.vx = b.vz = 0;
      r.drift = 0; r.boost = 0;
      r.events.push({ type: 'squash' });
    }
    break;
  }
  // Never through the road: whatever shoved it there, back up onto it.
  const floor = track.height(b.x, b.z);
  if (floor != null && b.y < floor + b.r - 0.25 && b.y > floor - 1.5 && track.surface(b.x, b.z, r.hint) !== 'wall') {
    b.y = floor + b.r; if (b.vy < 0) b.vy = 0;
  }
  if (res.impact > 5 && !res.landed) r.events.push({ type: 'bump', impact: res.impact });
  if (res.landed && res.drop > 0.6) r.events.push({ type: 'land', drop: res.drop });

  // Bumpers knock you back; the pyro throws you up.
  for (const bumper of ctx.machinery?.bumpers ?? []) {
    const dx = b.x - bumper.x, dz = b.z - bumper.z, reach = bumper.radius + b.r;
    const d2 = dx * dx + dz * dz;
    if (d2 > reach * reach || b.y > bumper.y + 1.4) continue;
    const d = Math.sqrt(d2) || 1, ux = dx / d, uz = dz / d;
    b.x = bumper.x + ux * reach; b.z = bumper.z + uz * reach;
    const vn = b.vx * ux + b.vz * uz;
    b.vx += ux * (T.bumper - vn); b.vz += uz * (T.bumper - vn);
    bumper.hit = ctx.time;
    r.events.push({ type: 'bumper' });
  }
  for (const spike of ctx.machinery?.spikes ?? []) {
    if (spike.out < 0.5 || r.safe > 0 || r.star > 0) continue;
    if (b.x < spike.x || b.x > spike.x + spike.w || b.z < spike.z || b.z > spike.z + spike.d) continue;
    if (b.y > spike.base + 1.5) continue;
    b.vy = 7;
    b.grounded = false;
    hit(r, 'burn');
  }

  // Off the edge, or into the lava: out, and put back where they left the road.
  const near = measure(r, track);
  const s = track.surface(b.x, b.z, r.hint);
  if (b.grounded && (s === 'road' || s === 'boost' || s === 'ice' || s === 'mud') && Math.abs(near.d) < near.p.half - 0.5) {
    const sec = track.sections[near.p.sec];
    if (!sec?.gap && !nearGap(track, near.s)) { r.safeS = near.s; r.safeDist = r.dist; }
  }
  // In the lava only once down in it, not for brushing the edge of the road above it.
  const lava = b.grounded && s === 'lava' && b.y - b.r < (track.height(b.x, b.z, r.hint) ?? -Infinity) + 0.2;
  if (lava || b.y < track.low - 5) {
    r.out = 1.3;
    r.events.push({ type: lava ? 'lava' : 'fall' });
    r.drift = 0; r.boost = 0; r.star = 0;
  }
}

/** Whether `s` is on a ramp that runs up to a gap. */
function onKicker(track, s) {
  const list = track.kickers ??= track.sections.filter((q, i) => track.sections[(i + 1) % track.sections.length].gap);
  return list.some((q) => s > q.s0 - 0.5 && s < q.s1 + 1.5);
}

/** Whether `s` is on, or just before, a jump: not somewhere to be put back. */
function nearGap(track, s) {
  for (const q of track.sections) if (q.gap && s > q.s0 - 12 && s < q.s1 + 1) return true;
  return false;
}

/** The racer is hit: spun out, unless they are overclocked or just put back. */
export function hit(r, why = 'spin') {
  if (r.star > 0 || r.safe > 0 || r.out > 0) return false;
  r.spin = 1.1;
  r.drift = 0; r.charge = 0; r.spark = 0; r.boost = 0;
  r.safe = 1.6;
  r.events.push({ type: 'hit', why });
  return true;
}

/** Karts that touch shove each other, the heavier one less; an overclocked kart spins whoever it hits. */
export function collideRacers(racers) {
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const a = racers[i], c = racers[j];
    if (a.out > 0 || c.out > 0) continue;
    const dx = c.ball.x - a.ball.x, dz = c.ball.z - a.ball.z, dy = c.ball.y - a.ball.y;
    const reach = a.ball.r + c.ball.r + 0.12;
    if (dx * dx + dz * dz > reach * reach || Math.abs(dy) > 0.8) continue;
    if (a.star > 0 && c.star <= 0) hit(c, 'star');
    else if (c.star > 0 && a.star <= 0) hit(a, 'star');
    // As balls, a little wider than they are, so they can't overlap; the bounce kept low.
    a.ball.r += 0.06; c.ball.r += 0.06;
    collideBalls(a.ball, c.ball, 0.4);
    a.ball.r -= 0.06; c.ball.r -= 0.06;
    a.events.push({ type: 'shove' });
  }
}
