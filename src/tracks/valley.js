import { mood, vignette } from './mood.js';

/**
 * Cup 1: Scaling Laws Speedway. Silicon Valley on a clear afternoon, the
 * first track anyone drives, and laid out to teach it: a long straight to
 * find top speed on, a sweeping left to find the limit, a back straight with
 * something to steer round, a hairpin to brake for, a climb, an S and a run
 * home. Counterclockwise, so the grandstands and the campus are always out
 * to the right.
 *
 *   Grid         the start straight, wide, under the gantry, the grandstands
 *                along the outside.
 *   Campus       a long left at speed round the edge of the big tech
 *                campus; the inside is grass to cut, if you're brave.
 *   The 101      the back straight, at rush hour: traffic cones to weave
 *                through, and the carpool lane (keep left: it's a belt, and
 *                it's fast) behind a median of tire stacks.
 *   Cloverleaf   the hairpin off the freeway, tight, tire stacks round its
 *                apex to bounce off if you cut it.
 *   Sand Hill    up Sand Hill Road, where the money is: the venture firms'
 *                safes coming down on the beat, one side and then the
 *                other.
 *   University   an S at the top, through the college town, fast and
 *                flowing; mud on the inside of the second half.
 *   Downhill     back down to the grid, the item crates halfway.
 *   Home         the last left, onto the start straight.
 *
 * The numbers are worked so it closes: the start straight and the two
 * corners at either end of the 101 make up the width the hairpin and the S
 * take back (32 + 14 + 12 = 2 × 12 + 2 × 17), and the 101 is as long as
 * everything that comes back down (14 + 58 = 16 + 2 × 17 + 10 + 12).
 */

export const valley = {
  id: 'valley',
  name: 'Scaling Laws Speedway',
  cup: 'The Valley',
  blurb: 'Down the 101, past the campuses, up Sand Hill Road. Mind the falling money.',
  defaults: { width: 8, shoulder: 3, edge: 'grass', road: 'asphalt', runoff: 'grass', wall: 'hedge', wallHeight: 0.7 },

  lay(c) {
    c.straight(32, { name: 'grid', width: 9 });
    c.bend(90, 14, { name: 'campus' });
    c.straight(58, { name: 'the 101' });
    c.bend(180, 12, { name: 'cloverleaf' });
    c.straight(16, { name: 'sand hill', rise: 1.5 });
    c.bend(-90, 17, { name: 'university' });
    c.bend(90, 17, { name: 'college town' });
    c.straight(10, { name: 'downhill', rise: -1.5 });
    c.bend(90, 12, { name: 'home' });
  },

  dress(g, S, { tiles }) {
    const tires = (sec, along, across) => g.bumper(...sec.tile(along, across), { radius: 0.5, look: 'tires' });
    const cone = (sec, along, across) => g.bumper(...sec.tile(along, across), { radius: 0.35, look: 'cone' });

    // Grid: the grandstands down the outside, two blocks of them with a gap for the pit gate.
    for (const [along, len] of [[2, 12], [17, 12]]) g.block(...S.grid.rect(along, len, -9, 3), 1.6, { prop: 'stands' });

    // The 101: cones in the slow lanes, the carpool lane on the left behind its median.
    const fwy = S['the 101'];
    for (const [a, b] of [[12, -1], [17, -3], [22, 0], [28, -2], [34, -3], [40, -1], [46, -2]]) cone(fwy, a, b);
    for (let a = 10; a <= 50; a += 4) tires(fwy, a, 1.5);
    g.belt(...fwy.rect(12, 36, 4, 2), fwy.axis);

    // Cloverleaf: tire stacks round the apex, a car's width in from the grass.
    const leaf = S.cloverleaf;
    for (const a of [6, 13, 19, 25, 32]) tires(leaf, a, 4.5);

    // Sand Hill: the safes come down across the road, the left half and then the right, half a cycle apart.
    const hill = S['sand hill'];
    for (const [along, across, offset] of [[4, 4, 0], [4, 0, 0.5], [10, 4, 0.5], [10, 0, 0]]) {
      const [x, z, w, d] = hill.rect(along, 2, across, 4);
      g.drop(x, z, { w, d, beats: 4, offset, lift: 2.6 });
    }

    // University: mud on the inside of the second half of the S.
    // University: mud on the inside of the second half of the S, where the racing line wants to be.
    for (const [x, z] of tiles(S['college town'], 5, 20, 1.5, 4)) g.sticky(x, z, 1, 1);

    return {
      items: [[fwy, 6], [hill, 1], [S.downhill, 5]].map(([sec, along]) => sec.s0 + along),
    };
  },

  look: {
    theme: 'valley', crusher: 'safe', pyro: 'sparks',
    hemi: ['#dcecff', '#6a7a48', 1.25], key: '#fff4dc', keyK: 1.35,
  },
  palette: {
    tiles: ['#9a9aa0', '#8ab858', '#4e7a34'], walls: ['#5a7a3a', '#4a6a2e'], ambient: [1.05, 1.03, 1.0], vary: 0.05,
    sticky: '#6a4a28', trap: '#3a3a40', zapHue: 0,
  },
  ground: { color: '#7aa84e', tex: 'grass' },
  mood: mood({
    name: 'Silicon Valley',
    hemi: ['#dcecff', '#6a7a48', 1.25], key: ['#fff4dc', 1.35],
    sky: { sky: ['#2a62c4', '#3d7fd6', '#6ea4e2', '#a9cbec', '#eef2ec'], horizon: 'hills', skyline: '#7a8ea0', glow: '#fff0d0' },
    room: { colors: ['#9cc4ea', '#f4efe6', '#7aa84e', '#e8d0a0'], ceiling: '#6ea4e2' },
    film: { grade: null, filter: 'saturate(1.08) contrast(1.04)', grain: null, vignette: vignette(0.3), ui: null },
  }),
  music: { theme: 0, tempo: 132 },
  scenery: 'valley',
};
