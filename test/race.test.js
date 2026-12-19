import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack } from '../src/circuit.js';
import { createMachinery } from '../src/machinery.js';
import { TRACKS } from '../src/tracks/index.js';
import { createRace } from '../src/race/race.js';
import { ROSTER } from '../src/drivers/index.js';

const fieldOf = (player) => ROSTER.map((r, i) => ({ id: r.id, stats: r, ai: !(player && i === 0), skill: 0.9 + i * 0.01 }));
const crateList = (track) => (track.dressed?.items ?? []).flatMap((s) => [-2, 0, 2].map((d) => { const f = track.frame(s, d); return { x: f.x, y: f.y + 0.55, z: f.z, ready: 0 }; }));

// Eight drivers round every track, with the drops, the pyro and the items: every one gets home.
for (const def of TRACKS) {
  test(`a race at ${def.name}: the whole field gets round`, () => {
    const track = buildTrack(def);
    const machinery = createMachinery({}, track.venue, track.world);
    const race = createRace({ track, machinery, crates: crateList(track), field: fieldOf(false), laps: 1 });
    let used = 0;
    for (let t = 0; t < 240 && race.phase !== 'done'; t += 1 / 30) {
      race.step(1 / 30);
      used += race.events.filter((e) => e.type === 'use').length;
      race.events.length = 0;
      for (const r of race.racers) r.events.length = 0;
    }
    assert.equal(race.phase, 'done');
    const late = race.finishers.filter((r) => r.finished > track.length / 6);
    assert.ok(late.length <= 1, `${late.length} took too long: ${race.finishers.map((r) => r.finished.toFixed(1)).join(' ')}`);
    assert.ok(used > 0, 'nobody used an item');
  });
}

test('the player sits still through the count, and a rocket start comes from holding the throttle late', () => {
  const track = buildTrack(TRACKS[0]);
  const race = createRace({ track, machinery: createMachinery({}, track.venue, track.world), field: fieldOf(true) });
  const start = { ...race.player.ball };
  for (let t = 0; t < 2.6; t += 1 / 60) race.step(1 / 60, { throttle: 0 });
  assert.ok(Math.hypot(race.player.ball.x - start.x, race.player.ball.z - start.z) < 0.01);
  for (let t = 0; t < 0.8; t += 1 / 60) race.step(1 / 60, { throttle: 1 });
  assert.equal(race.phase, 'race');
  assert.ok(race.player.boost > 0, 'no rocket start');
});

// The lap ticks over at the line, not before it: falling off and being put back gives no distance away.
for (const def of TRACKS) {
  test(`at ${def.name}, every lap is counted at the line`, () => {
    const track = buildTrack(def);
    const race = createRace({ track, machinery: createMachinery({}, track.venue, track.world), field: fieldOf(false), laps: 3 });
    const seen = new Map(race.racers.map((r) => [r, r.lap]));
    const early = [];
    for (let t = 0; t < 300 && race.phase !== 'done'; t += 1 / 30) {
      race.step(1 / 30);
      for (const r of race.racers) {
        if (r.lap !== seen.get(r)) {
          seen.set(r, r.lap);
          const off = Math.min(r.s, track.length - r.s);
          if (off > 2) early.push(`${r.id} lap ${r.lap} at s=${r.s.toFixed(1)}`);
        }
        r.events.length = 0;
      }
      race.events.length = 0;
    }
    assert.deepEqual(early, []);
  });
}
