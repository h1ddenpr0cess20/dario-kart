import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, layout } from '../src/circuit.js';
import { createMachinery } from '../src/machinery.js';
import { CUPS, TRACKS } from '../src/tracks/index.js';

test('a circuit that does not come back to its line is refused', () => {
  const c = layout();
  c.straight(20);
  c.bend(90, 8);
  assert.throws(() => c.done(), /doesn't close/);
});

test('two cups of four', () => {
  assert.deepEqual(CUPS.map((c) => c.tracks.length), [4, 4]);
  for (const cup of CUPS) for (const t of cup.tracks) assert.equal(t.cup, cup.name);
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, TRACKS.length);
});

for (const def of TRACKS) {
  test(`${def.name} closes, and builds`, () => {
    const t = buildTrack(def);
    // The Seed Cup's laps are short; the Scale Cup's are twice as long.
    const [lo, hi] = def.cup === 'Scale Cup' ? [420, 600] : [180, 320];
    assert.ok(t.length > lo && t.length < hi, `a lap is ${t.length} tiles`);
    // The line is on the road all the way round, but over the gaps.
    for (let s = 0; s < t.length; s += 1) {
      const f = t.frame(s);
      const sec = t.sections.find((q) => s >= q.s0 && s < q.s1);
      // Over a gap, or the tile at its lip, which the gap may have.
      if (t.sections.some((q) => q.gap && s > q.s0 - 1 && s < q.s1 + 1)) continue;
      assert.ok(['road', 'boost', 'ice', 'mud'].includes(t.surface(f.x, f.z)), `${sec.name} at ${s.toFixed(0)}: ${t.surface(f.x, f.z)}`);
    }
    // Every section has a name of its own, and something comes down or goes off somewhere on it.
    assert.equal(Object.keys(t.S).length, t.sections.length);
    const m = createMachinery({}, t.venue, t.world);
    assert.ok(m.crushers.length > 0, 'it has drops');
    assert.equal(t.world.boxes.length, m.crushers.length);
    assert.equal(t.dressed.items.length, 3);
  });
}

test('the drops come down on the beat, and crush what is under them', () => {
  const t = buildTrack(TRACKS[0]);
  const m = createMachinery({}, t.venue, t.world);
  const h = m.crushers[0];
  let up = false, down = false;
  for (let time = 0; time < h.period; time += h.period / 50) {
    m.place(time, h.period / 50);
    if (h.up > 0.99) up = true;
    if (h.up === 0) down = true;
  }
  assert.ok(up && down);
  assert.ok(m.drain().some((e) => e.type === 'slam'));
});
