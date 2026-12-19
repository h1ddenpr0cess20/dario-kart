import { mood, vignette } from './mood.js';

/**
 * Cup 2: Datacenter Drift. Three in the morning in a hyperscale data hall:
 * the house lights off, the racks blinking, the coolant leaking again. The
 * circuit is the hall's floor plan. In off the loading dock, then up and
 * down the rack aisles like a cable run — the cold aisle, the hot aisle,
 * row three — and back round the outside by the network closet and the
 * exhaust fans. The walls are the racks themselves, as tall as a kart's
 * roll hoop is short, so there is no seeing round the switchbacks.
 *
 *   Dock          the start straight, off the loading bay: pallets of GPUs
 *                 still in their crates along the outside.
 *   Intake        a left into the hall.
 *   Cold aisle    the coolant is leaking: puddles of it frozen across the
 *                 floor, and the vents under the floor tiles blowing it up
 *                 in clouds, on the beat, a pair at a time.
 *   End of row    a hairpin round the end of the racks, bollards at the apex.
 *   Hot aisle     the fast one: the cable conveyor down the middle (a belt,
 *                 a boost), and at the bottom the drive shredders — hydraulic
 *                 presses — coming down across it, one side then the other.
 *   Crossover     the hairpin back, the other way, sparks from the busbar.
 *   Row three     more presses, three across, in a wave: time it.
 *   Closet        the network closet's corner, out of the racks.
 *   Spine         the corridor along the top of the hall, the item crates.
 *   Riser         down into the last long run.
 *   Exhaust       past the big fans: the floor polished to ice in front of
 *                 them, conveyors either side, and a press at the far end.
 *   Home          into the dock.
 *
 * It closes because the two hairpins take back as much width as the two
 * turns at the top give up (40 + 8 − 13 − 13 − 8 − 14 = 0 … and 8 more to
 * the start) and the aisles climb what the exhaust comes down.
 */

/** The hall's colors: rack-LED blue, link-light green, a warning amber, and the white of a status screen. */
const LED = ['#2ad0ff', '#3aff9a', '#ffb02a', '#e8f4ff'];

export const datacenter = {
  id: 'datacenter',
  name: 'Datacenter Drift',
  cup: 'The Valley',
  blurb: 'Night in the server halls. The coolant is leaking again. Mind the shredders.',
  defaults: { width: 8, shoulder: 1, edge: 'grass', road: 'panels', runoff: 'plate', wall: 'corrugated', wallHeight: 1.4 },
  settle: true,
  night: true,

  lay(c) {
    c.straight(40, { name: 'dock', width: 10, wall: 'block' });
    c.bend(90, 8, { name: 'intake' });
    c.straight(30, { name: 'cold aisle' });
    c.bend(180, 6.5, { name: 'end of row' });
    c.straight(18, { name: 'hot aisle' });
    c.bend(-180, 6.5, { name: 'crossover' });
    c.straight(18, { name: 'row three' });
    c.bend(90, 8, { name: 'closet' });
    c.straight(14, { name: 'spine' });
    c.bend(90, 8, { name: 'riser' });
    c.straight(30, { name: 'exhaust' });
    c.bend(90, 8, { name: 'home' });
  },

  dress(g, S, { tiles }) {
    const sign = (sec, along, across, text, color, size = 0.6) => g.light('neon', ...sec.tile(along, across), { text, color, height: 1.15, size });
    const wash = (sec, along, across, colors, aim, shift = 0) => g.light('par', ...sec.tile(along, across), { colors, program: 'chase', every: 2, shift, glow: 0.8, reach: 8, aim, height: 1.6 });
    // The racks: the inner rows of wall along an aisle, taken down and stood up again as racks.
    const racks = (sec, from, to) => {
      for (const across of [5.5, -5.5]) {
        for (const [x, z] of tiles(sec, from, to, across - 0.5, across + 0.5)) {
          g.clear(x, z, 1, 1);
          g.block(x, z, 1, 1, 1.5, { prop: 'rack' });
        }
      }
    };

    // Dock: crates of GPUs along the outside; the sign over the bay.
    const dock = S.dock;
    for (const along of [4, 8, 12, 24, 28, 32]) g.pillar(...dock.tile(along, -6.5), 0.9, { prop: 'crate' });
    sign(dock, 20, 6.5, 'LOADING BAY 4', LED[2], 0.55);
    wash(dock, 10, 6.5, [LED[0], LED[3]], [0, 6]);
    wash(dock, 30, 6.5, [LED[0], LED[1]], [0, 6], 1);

    // Cold aisle: frozen coolant across the floor, and the vents blowing.
    const cold = S['cold aisle'];
    racks(cold, 0, 30);
    for (const [along, across, w, d] of [[5, 4, 3, 4], [12, 0, 4, 3], [19, 3, 3, 3], [24, -1, 3, 4]]) g.ice(...cold.rect(along, d, across, w));
    for (const [along, across, offset] of [[9, 3, 0], [9, -2, 0.5], [16, 1, 0.25], [22, 3, 0.75], [27, -1, 0]]) {
      const [x, z] = cold.tile(along, across - 0.5);
      g.pyro(x, z, { w: 1, d: 1, beats: 2, offset });
    }
    sign(cold, 15, 5.5, 'COLD AISLE', LED[0]);

    // End of row: bollards round the apex.
    for (const a of [4, 10, 16]) g.bumper(...S['end of row'].tile(a, 3), { radius: 0.4, look: 'bollard' });
    g.light('laser', ...S['end of row'].tile(10, 5.5), { color: LED[1], beams: 6, radius: 5, height: 1.2, aim: [0, 0] });

    // Hot aisle: the cable conveyor, and the shredders at the bottom.
    const hot = S['hot aisle'];
    racks(hot, 0, 18);
    g.belt(...hot.rect(1, 10, 1, 2), hot.axis);
    for (const [across, offset] of [[4, 0], [0, 0.5]]) {
      const [x, z, w, d] = hot.rect(13, 2, across, 4);
      g.drop(x, z, { w, d, beats: 4, offset, lift: 2.2 });
    }
    sign(hot, 6, -5.5, 'HOT AISLE', LED[2]);
    wash(hot, 4, 5.5, ['#ff5a2a', LED[2]], [-5, 0]);

    // Crossover: the busbar sparking, across the exit of the bend.
    const cross = S.crossover;
    for (const [a, b, offset] of [[8, 2, 0], [12, -2, 0.5]]) g.pyro(...cross.tile(a, b), { beats: 4, offset });

    // Row three: three presses across, in a wave.
    const row = S['row three'];
    racks(row, 0, 18);
    for (const [i, [across, lanes]] of [[4, 3], [1, 2], [-1, 3]].entries()) {
      const [x, z, w, d] = row.rect(7, 2, across, lanes);
      g.drop(x, z, { w, d, beats: 3, offset: i / 3, lift: 2.2 });
    }
    sign(row, 14, 5.5, 'ROW 3', LED[3], 0.5);

    // The spine, and the closet: the item crates, under the status screens.
    sign(S.spine, 7, 5.5, 'ALL SYSTEMS NOMINAL', LED[1], 0.45);
    wash(S.spine, 7, -5.5, [LED[0], LED[1], LED[3]], [0, -5]);

    // Exhaust: ice in front of the fans, the side conveyors, and a press to finish.
    const ex = S.exhaust;
    g.ice(...ex.rect(8, 6, 2, 4));
    g.belt(...ex.rect(4, 14, 4, 1), ex.axis);
    g.belt(...ex.rect(4, 14, -3, 1), ex.axis);
    const [x, z, w, d] = ex.rect(23, 2, 2, 4);
    g.drop(x, z, { w, d, beats: 4, offset: 0.25, lift: 2.2 });
    for (const along of [6, 18]) g.light('strobe', ...ex.tile(along, -5.5), { colors: ['#ffffff'], reach: 8, height: 1.4 });
    sign(ex, 12, 5.5, 'EXHAUST', LED[0]);

    return { items: [[cold, 2], [S.spine, 5], [ex, 1]].map(([sec, along]) => sec.s0 + along) };
  },

  look: {
    theme: 'datacenter', crusher: 'piston', pyro: 'frost', lamp: 'par',
    rig: { colors: LED.slice(0, 2), program: 'chase', every: 2 },
  },
  palette: {
    tiles: ['#6a7488', '#3a4250', '#2a2e36'], walls: ['#3a4250', '#2e3440'], ambient: [0.8, 0.88, 1.1], vary: 0.04,
    ice: '#9ee8ff', sticky: '#2a3a4a', trap: '#1e2230', zapHue: 0,
  },
  ground: { color: '#14181e', tex: 'grate' },
  mood: mood({
    name: 'The Server Halls',
    hemi: ['#a8c8ff', '#1a2030', 0.8], key: ['#c8dcff', 0.6],
    sky: { sky: ['#02040a', '#060a18', '#0a1428', '#0e1e3a', '#16284a'], stars: true, skyline: '#06080e', horizon: null, glow: '#2ad0ff' },
    room: { colors: ['#2ad0ff', '#3aff9a', '#f4f2ee', '#1a2a4a'], ceiling: '#0a1428' },
    film: { grade: null, filter: 'saturate(1.12) contrast(1.08)', grain: null, vignette: vignette(0.55, '0,0,10'), ui: null },
  }),
  music: { theme: 2, tempo: 140 },
  scenery: 'datacenter',
};
