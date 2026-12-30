import { createBumperMesh, createDropMesh, createPyroMesh } from 'madness-classics/scenery/gear/machinery';

/**
 * What moves on a track and keeps the beat, as Rock 'n' Roller's venues
 * have it (and with its timing): the drops that climb, wait at the top,
 * and slam down (`venue.crushers`, drawn as the track's `look.crusher`: safes,
 * hydraulic presses, supply crates, kick drums); the pyro in the floor
 * (`venue.spikes`), with its pilot light's warning; and the bumpers. A drop
 * is a box in the physics world, so a kart under it when it comes down is
 * crushed (`stepBall` says so), and one that drives into it while it is
 * down bounces off.
 *
 * `createMachinery(GFX, venue, world)` gives { group, crushers, spikes,
 * bumpers, place(time, dt), update(time), drain() }: `place` puts the boxes
 * where they are at `time` (and notes the slams and bursts, for `drain`);
 * `update` draws them there.
 */

/** How tall a drop is. */
const HEIGHT = 0.9;

const smooth = (t) => t * t * (3 - 2 * t);
const cycleOf = (time, period, phase) => ((((time + phase) / period) % 1) + 1) % 1;

/** How far up a drop is, 0 (down) to 1 (all the way up): a slow climb, a wait at the top, a slam, a wait at the bottom. */
export function hammerAt(time, period, phase = 0) {
  const u = cycleOf(time, period, phase);
  if (u < 0.5) return smooth(u / 0.5);
  if (u < 0.78) return 1;
  if (u < 0.84) {
    const t = (u - 0.78) / 0.06;
    return 1 - t * t;
  }
  return 0;
}

/** How far out pyro is, 0 (quiet) to 1: a quick burst, a moment of fire, back to the pilot. */
export function spikesAt(time, period, phase = 0) {
  const u = cycleOf(time, period, phase);
  if (u < 0.6) return 0;
  if (u < 0.65) return smooth((u - 0.6) / 0.05);
  if (u < 0.85) return 1;
  if (u < 0.92) return 1 - smooth((u - 0.85) / 0.07);
  return 0;
}

/** How far the pilot light says a burst is coming, 0 to 1. */
export function warningAt(time, period, phase = 0) {
  const u = cycleOf(time, period, phase);
  if (u >= 0.6 || u < 0.38) return 0;
  return smooth((u - 0.38) / 0.22);
}

/** The highest floor under a rectangle of tiles. */
function floorUnder(venue, x, z, w, d) {
  let top = -Infinity;
  for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) {
    const c = venue.cell(i, j);
    if (c) top = Math.max(top, ...c.h);
  }
  return Number.isFinite(top) ? top : 0;
}

export function createMachinery(GFX, venue, world) {
  // Under node (the tests, the race's own rules) there is nothing to draw: only the timing and the boxes.
  const drawn = Boolean(GFX?.Group);
  const group = drawn ? new GFX.Group() : null;
  if (group) group.name = 'machinery';

  const crushers = venue.crushers.map((h) => {
    const base = floorUnder(venue, h.x, h.z, h.w, h.d);
    const inset = 0.06;
    const box = {
      solid: true, kind: 'crusher', vx: 0, vy: 0, vz: 0,
      min: [h.x + inset, base, h.z + inset], max: [h.x + h.w - inset, base + HEIGHT, h.z + h.d - inset],
    };
    const look = drawn ? createDropMesh(GFX, { w: h.w - inset * 2, d: h.d - inset * 2, height: HEIGHT, venue }) : null;
    if (look) group.add(look.group);
    return { ...h, base, box, look, up: 0 };
  });

  const spikes = venue.spikes.map((s) => {
    const base = floorUnder(venue, s.x, s.z, s.w, s.d);
    const look = drawn ? createPyroMesh(GFX, { x: s.x, z: s.z, w: s.w, d: s.d, venue }) : null;
    if (look) group.add(look.group);
    return { ...s, base, look, out: 0, warn: 0, struck: -1 };
  });

  const bumpers = venue.bumpers.map((b) => {
    const y = venue.heightAt(b.x, b.z) ?? 0;
    const look = drawn ? createBumperMesh(GFX, { radius: b.radius, look: b.look, venue }) : null;
    if (look) {
      look.group.position.set(b.x, y, b.z);
      group.add(look.group);
    }
    return { ...b, y, look, hit: -10 };
  });

  world.boxes = crushers.map((h) => h.box);

  const events = [];
  const moveBox = (box, y, dt) => {
    if (dt > 0) box.vy = (y - box.min[1]) / dt;
    const sy = box.max[1] - box.min[1];
    box.min[1] = y;
    box.max[1] = y + sy;
  };

  return {
    group, crushers, spikes, bumpers,

    /** Puts the drops where they are at `time`, and the pyro as far out as it is. */
    place(time, dt = 0) {
      for (const h of crushers) {
        const up = hammerAt(time, h.period, h.phase);
        if (h.up > 0.95 && up <= 0.95) events.push({ type: 'slam', x: h.x + h.w / 2, y: h.base, z: h.z + h.d / 2 });
        h.up = up;
        moveBox(h.box, h.base + h.lift * up, dt);
      }
      for (const s of spikes) {
        const was = s.out;
        s.out = spikesAt(time, s.period, s.phase);
        s.warn = warningAt(time, s.period, s.phase);
        if (was < 0.5 && s.out >= 0.5) events.push({ type: 'burst', x: s.x + s.w / 2, y: s.base, z: s.z + s.d / 2 });
      }
    },

    /** What slammed and burst since last asked. */
    drain() {
      return events.splice(0, events.length);
    },

    /** Draws everything where it is. */
    update(time) {
      for (const h of crushers) {
        if (!h.look) continue;
        h.look.group.position.set((h.box.min[0] + h.box.max[0]) / 2, (h.box.min[1] + h.box.max[1]) / 2, (h.box.min[2] + h.box.max[2]) / 2);
        h.look.update?.(h.up, time);
      }
      for (const s of spikes) s.look?.update(s.out, s.warn, time, s.base);
      for (const b of bumpers) b.look?.update?.(time - b.hit);
    },
  };
}
