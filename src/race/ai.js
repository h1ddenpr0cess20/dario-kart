/**
 * The other seven: each follows the line a little way ahead of where they
 * are, in a lane of their own that wanders, and lifts for the corners as
 * far as the road ahead bends. `skill` (about 0.9 to 1) is how hard they
 * push; the field closes up behind a player who is out in front and eases
 * off for one who is at the back, so a race stays a race.
 */

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createBrain(seed, skill) {
  let n = seed * 9301 + 49297;
  const rnd = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
  return {
    skill,
    lane: (rnd() - 0.5) * 3,
    laneTo: 0,
    retarget: 0,
    itemWait: 1 + rnd() * 2,
    rnd,
    stuck: 0,
    backing: 0,
  };
}

/** The controls for racer `r` this step: { throttle, steer, drift, useItem }. `lead` is how far ahead of the player they are (tiles). */
export function think(r, brain, track, { lead = 0, dt, others = [] } = {}) {
  const b = r.ball;
  const speed = Math.hypot(b.vx, b.vz);

  // A new lane now and then, kept on the road.
  brain.retarget -= dt;
  if (brain.retarget <= 0) {
    brain.retarget = 2 + brain.rnd() * 3;
    brain.laneTo = (brain.rnd() - 0.5) * 4;
  }
  brain.lane += (brain.laneTo - brain.lane) * Math.min(1, dt * 0.8);

  const look = 3.5 + speed * 0.42;
  const ahead = track.frame(r.s + look, 0);
  const half = ahead.half ?? track.half;
  // Over a jump, and right before one, down the middle; otherwise in the lane.
  const jump = track.sections.some((q) => q.gap && r.s + look > q.s0 - 14 && r.s < q.s1 + 2);
  let lane = jump ? 0 : clamp(brain.lane, -half + 1.4, half - 1.4);
  // Round whoever is just in front.
  for (const o of others) {
    if (o === r || o.out > 0) continue;
    const ds = o.dist - r.dist;
    if (ds > 0 && ds < 4 && Math.abs(o.d - lane) < 1.2) lane += o.d > lane ? -1.4 : 1.4;
  }
  lane = clamp(lane, -half + 1.2, half - 1.2);
  const target = track.frame(r.s + look, lane);
  const want = Math.atan2(target.x - b.x, target.z - b.z);
  const err = wrap(want - r.heading);
  let steer = clamp(err * 2.6, -1, 1);

  // How much the road bends over the next stretch: lift for it.
  const far = track.frame(r.s + look + 7);
  const bend = Math.abs(wrap(far.heading - track.frame(r.s + 1).heading));
  let pace = brain.skill * clamp(1.08 - bend * 0.42, 0.55, 1);
  // Rubber band: catch up a leader, ease off one at the back.
  if (lead < -25) pace *= 1 + Math.min(0.1, (-lead - 25) / 400);
  if (lead > 25) pace *= 1 - Math.min(0.08, (lead - 25) / 500);
  const top = 13.5 * (r.stats.speed ?? 1);
  let throttle = speed < top * pace ? 1 : 0.15;
  if (Math.abs(err) > 1.1 && speed > 6) throttle = -0.4;

  // Stuck against something: back off and turn away.
  if (speed < 1.2 && r.spin <= 0 && r.squash <= 0 && r.out <= 0) brain.stuck += dt; else brain.stuck = Math.max(0, brain.stuck - dt * 2);
  if (brain.stuck > 1.2) { brain.backing = 0.8; brain.stuck = 0; }
  if (brain.backing > 0) {
    brain.backing -= dt;
    throttle = -1;
    steer = -Math.sign(err || 1);
  }

  // Items: used when they will do some good, or after a while anyway.
  brain.itemWait -= dt;
  let useItem = false;
  if (r.item && brain.itemWait <= 0) {
    if (r.item === 'shot') useItem = others.some((o) => o !== r && o.dist - r.dist > 2 && o.dist - r.dist < 40);
    else if (r.item === 'peel') useItem = others.some((o) => o !== r && r.dist - o.dist > 1 && r.dist - o.dist < 8) || brain.itemWait < -6;
    else if (r.item === 'boost') useItem = bend < 0.3 && !jump;
    else useItem = true;
    if (useItem) brain.itemWait = 1.5 + brain.rnd() * 3;
  }
  return { throttle, steer, drift: false, useItem };
}
