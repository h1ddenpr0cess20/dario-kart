import { mood, vignette } from './mood.js';

/**
 * Cup 2: Mars Colony Circuit. The colony's first race, on the road the
 * rovers made between the landing pads and the mine, laid across a field
 * of lava. There is no grass to run wide onto here: off the road is the
 * melt, and the melt sends you back to the last safe ground. It is the
 * hard one: two jumps, supply drops coming down from orbit, fire vents.
 *
 *   Landing pad   the start straight, on the pad, the domes of the colony
 *                 out beyond the lava to the right.
 *   First light   a left, wide, lava on both sides of it.
 *   Lava tubes    up the side of the field: a boost onto a kicker and over
 *                 the first tube, the lava glowing under the gap.
 *   Olympus       a long left round the foot of the volcano.
 *   Ridge         a short run along the crest, fire vents in the road.
 *   Scarp         an S, right then left, up and over the scarp.
 *   Dust bowl     the supply crates coming down out of orbit across the
 *                 road, on the beat: through the gaps.
 *   Rim           a left off the bowl.
 *   The descent   the long way back down the field, the second jump in the
 *                 middle of it, mud (Martian scree) to slow the brave line
 *                 after, and the item crates.
 *   Home          the last left onto the pad.
 *
 * It closes: 36 + 10 = 10 + 8 + 7 + 7 + 14 (out along the pad and the tubes,
 * back over the top) and 10 + 34 + 10 + 7 + 7 = 10 + 48 + 10 … the descent
 * as long as the climb up the tubes, Olympus and the scarp, and the bends
 * at either end of it.
 */

export const mars = {
  id: 'mars',
  name: 'Mars Colony Circuit',
  cup: 'The Frontier',
  blurb: 'A road across the lava, from the landing pads to the mine. Two jumps. Mind the supply drops.',
  defaults: { width: 8, shoulder: 3, edge: 'lava', road: 'dirt', runoff: 'scree', wall: 'cliff', wallHeight: 0.9 },
  settle: true,

  lay(c) {
    c.straight(36, { name: 'landing pad', width: 10, road: 'plate', edge: 'grass', runoff: 'sand' });
    c.bend(90, 10, { name: 'first light' });
    c.straight(6, { name: 'tube approach' });
    c.ramp(5, 0.9, { name: 'kicker' });
    c.gap(4, { name: 'lava tube', rise: -0.9 });
    c.straight(19, { name: 'lava tubes' });
    c.bend(90, 10, { name: 'olympus' });
    c.straight(8, { name: 'ridge' });
    c.bend(-90, 7, { name: 'scarp' });
    c.bend(90, 7, { name: 'scarp top' });
    c.straight(14, { name: 'dust bowl', edge: 'grass', runoff: 'sand' });
    c.bend(90, 10, { name: 'rim' });
    c.straight(14, { name: 'the descent' });
    c.ramp(5, 0.9, { name: 'second kicker' });
    c.gap(4, { name: 'second tube', rise: -0.9 });
    c.straight(25, { name: 'scree run', edge: 'grass', runoff: 'scree' });
    c.bend(90, 10, { name: 'home' });
  },

  dress(g, S, { tiles }) {
    // The landing pad: the domes of the colony out past the sand.
    const pad = S['landing pad'];
    for (const [along, len] of [[4, 3], [12, 3], [24, 3]]) g.block(...pad.rect(along, len, -9, 3), 1.2, { prop: 'dome' });

    // First light, and the tubes: a boost onto the first kicker.
    g.belt(...S['tube approach'].rect(1, 4, 2, 4), S['tube approach'].axis);

    // Olympus: oil drums round the apex, to bounce off if you cut it over the lava.
    for (const a of [4, 9, 14]) g.bumper(...S.olympus.tile(a, 4.5), { radius: 0.45, look: 'firebarrel' });

    // Ridge: fire vents in the road, two rows, out of step.
    const ridge = S.ridge;
    for (const [along, across, offset] of [[2, 3, 0], [2, -1, 0], [5, 1, 0.5], [5, -3, 0.5]]) {
      const [x, z] = ridge.tile(along, across + 0.5);
      g.pyro(x, z, { w: 2, d: 1, beats: 2, offset });
    }

    // Dust bowl: the supply drops, across the road in three, a beat apart.
    const bowl = S['dust bowl'];
    for (const [i, [along, across, lanes]] of [[3, 4, 3], [6, 1, 2], [9, -1, 3]].entries()) {
      const [x, z, w, d] = bowl.rect(along, 2, across, lanes);
      g.drop(x, z, { w, d, beats: 3, offset: i / 3, lift: 2.6 });
    }
    // Then right across, in two halves out of step, to finish.
    for (const [across, offset] of [[4, 0.5], [0, 0]]) {
      const [x, z, w, d] = bowl.rect(12, 1, across, 4);
      g.drop(x, z, { w, d, beats: 4, offset, lift: 2.6 });
    }

    // The descent: a boost onto the second kicker; scree after it, on the inside.
    g.belt(...S['the descent'].rect(8, 5, 1, 2), S['the descent'].axis);
    for (const [tx, tz] of tiles(S['scree run'], 4, 14, 1, 4)) g.sticky(tx, tz, 1, 1);
    for (const a of [10, 16, 22]) g.bumper(...S['scree run'].tile(a, -2), { radius: 0.45, look: 'oildrum' });

    return { items: [[S['lava tubes'], 6], [S.ridge, 7], [S['scree run'], 2]].map(([sec, along]) => sec.s0 + along) };
  },

  look: { theme: 'mars', crusher: 'crate', sticky: 'scree' },
  palette: {
    tiles: ['#c87a4a', '#b8683a', '#6a2a14'], walls: ['#8a3a1e', '#6a2a14'], ambient: [1.05, 0.95, 0.88], vary: 0.08,
    sticky: '#7a4024', trap: '#3a2a24', zapHue: 0,
  },
  ground: { color: '#5a2214', tex: 'scree' },
  mood: mood({
    name: 'Mars',
    hemi: ['#ffd8b8', '#6a2a14', 1.1], key: ['#ffe0c0', 1.25],
    sky: { sky: ['#2a1410', '#5a2a1a', '#a8502a', '#d8884a', '#f0c080'], stars: false, horizon: 'hills', skyline: '#5a2214', glow: '#ffd090' },
    room: { colors: ['#d8884a', '#f0c080', '#a8502a', '#2a1410'], ceiling: '#5a2a1a' },
    film: { grade: null, filter: 'saturate(1.1) contrast(1.06) sepia(0.08)', grain: null, vignette: vignette(0.45, '30,6,0'), ui: null },
  }),
  music: { theme: 4, tempo: 124 },
  scenery: 'mars',
};
