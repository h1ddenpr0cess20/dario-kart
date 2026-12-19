import { collideRacers, createRacer, placeRacer, stepRacer } from './physics.js';
import { createBrain, think } from './ai.js';
import { createItems, rollItem } from './items.js';

/**
 * A race: the field on the grid behind the line, the count, three laps, the
 * crates and what comes out of them, and the order they finish in. It runs in
 * fixed steps and knows nothing of the screen, so the tests can race it.
 *
 * `field` is [{ id, stats, ai, skill }] (the player first, or no player at
 * all); `crates` the track's item crates ({ x, y, z, ready }). `step(dt,
 * input)` runs it; `input` is the player's { throttle, steer, drift, item }.
 */

export const LAPS = 3;
export const COUNT = 3.2;
const STEP = 1 / 120;

export function createRace({ track, machinery, crates = [], field, laps = LAPS, GFX = null, scene = null, seed = 1 }) {
  let n = seed * 7919;
  const rnd = () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
  const racers = field.map((f, i) => {
    const r = createRacer({ id: f.id, stats: f.stats });
    r.ai = f.ai;
    r.brain = f.ai ? createBrain(i + seed * 13, f.skill ?? 0.95) : null;
    r.item = null;
    r.rolling = 0;
    r.lap = 0;
    r.finished = null;
    r.place = i + 1;
    return r;
  });
  // The grid: two by two behind the line, the player at the back.
  const order = [...racers].sort((a, b) => (a.ai === b.ai ? 0 : a.ai ? -1 : 1));
  order.forEach((r, i) => {
    const s = -2.5 - Math.floor(i / 2) * 2.6, d = i % 2 ? -1.7 : 1.7;
    placeRacer(r, track, s, d);
    r.dist = r.safeDist = s;
    r.s = ((s % track.length) + track.length) % track.length;
  });
  order.forEach((r, i) => { r.place = i + 1; });
  const player = racers.find((r) => !r.ai) ?? null;
  const items = createItems(GFX, scene, track);

  const race = {
    racers, player, items, laps, track,
    phase: 'count',
    /** Seconds since the count began; the race clock starts at the end of the count. */
    time: 0,
    clock: 0,
    finishers: [],
    events: [],
    /** When the player first held the throttle in the count (for the rocket start). */
    revAt: null,
    acc: 0,

    get count() { return Math.max(0, COUNT - race.time); },

    /** The field in race order: those finished first, by when, then by how far round. */
    standings() {
      return [...racers].sort((a, b) => {
        if (a.finished != null || b.finished != null) return (a.finished ?? Infinity) - (b.finished ?? Infinity);
        return b.dist - a.dist;
      });
    },

    step(dt, input = {}) {
      race.acc += Math.min(dt, 0.1);
      while (race.acc >= STEP) {
        race.acc -= STEP;
        tick(STEP, input);
      }
    },
  };

  function tick(dt, input) {
    race.time += dt;
    const t = race.time;
    machinery?.place(t, dt);
    if (race.phase === 'count') {
      if (player && (input.throttle ?? 0) > 0.5) { if (race.revAt == null) race.revAt = t; }
      else race.revAt = null;
      if (t >= COUNT) {
        race.phase = 'race';
        race.events.push({ type: 'go' });
        // Held from just before the go: a rocket start. Held all through the count: a stall.
        if (player && race.revAt != null) {
          const held = t - race.revAt;
          if (held < 1.0) { player.boost = 1.0; player.events.push({ type: 'boost', from: 'start' }); }
        }
      }
      return;
    }
    race.clock += dt;
    const standings = race.standings();
    standings.forEach((r, i) => { r.place = i + 1; });
    for (const r of racers) {
      let control;
      if (r.finished != null || !r.ai) {
        control = r.finished != null ? autopilot(r) : input;
      } else {
        control = think(r, r.brain, track, { lead: player ? r.dist - player.dist : 0, dt, others: racers });
      }
      stepRacer(r, control, { track, machinery, time: t }, dt);
      if (control.item || control.useItem) {
        if (r.item && r.rolling <= 0) items.use(r, standings, race.events);
      }

      // The crates.
      if (r.rolling > 0) {
        r.rolling -= dt;
        if (r.rolling <= 0) {
          r.item = rollItem((r.place - 1) / Math.max(1, racers.length - 1), rnd);
          r.events.push({ type: 'item', item: r.item });
        }
      }
      for (const c of crates) {
        if (c.ready > t) continue;
        const dx = r.ball.x - c.x, dz = r.ball.z - c.z;
        if (dx * dx + dz * dz > 0.85 * 0.85 || Math.abs(r.ball.y - c.y) > 1.2 || r.out > 0) continue;
        c.ready = t + 2.5;
        race.events.push({ type: 'crate', x: c.x, y: c.y, z: c.z, by: r });
        if (!r.item && r.rolling <= 0) r.rolling = r.ai ? 0.6 : 1.4;
      }

      // Laps.
      const lap = Math.floor(r.dist / track.length) + 1;
      if (lap > r.lap && r.finished == null) {
        r.lap = lap;
        if (lap > laps) {
          r.finished = race.clock;
          race.finishers.push(r);
          r.events.push({ type: 'finish', place: race.finishers.length });
        } else if (lap > 1) r.events.push({ type: 'lap', lap });
      }
    }
    collideRacers(racers.filter((r) => r.out <= 0));
    items.step(racers, dt, race.events);

    // Done when the player is home and the others have had a while to follow (or all are).
    if (race.phase === 'race') {
      if (racers.every((r) => r.finished != null)) race.phase = 'done';
      else if (player?.finished != null) {
        race.afterPlayer = (race.afterPlayer ?? 0) + dt;
        if (race.afterPlayer > 8) finishTheRest();
      } else if (!player && race.clock > 600) finishTheRest();
    }
  }

  /** The ones still out there are given the time they were on for. */
  function finishTheRest() {
    const left = racers.filter((r) => r.finished == null).sort((a, b) => b.dist - a.dist);
    for (const r of left) {
      r.finished = race.clock + Math.max(0, laps * track.length - r.dist) / 12;
      race.finishers.push(r);
    }
    race.phase = 'done';
  }

  /** Past the line: the kart drives itself round, gently. */
  function autopilot(r) {
    r.brain ??= createBrain(99, 0.7);
    r.brain.skill = 0.7;
    return think(r, r.brain, track, { dt: STEP, others: racers });
  }

  return race;
}

/** Points by finishing place, for the cup. */
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
