import { mood, vignette } from './mood.js';
import { dresser } from './kit.js';

const S = (length = null, opts) => ['straight', length, opts];

/**
 * Scale Cup 2: Moonshot Base. The far side of the moon, under a black sky
 * with the Earth hanging in it. Up the gantry road from the launch strip,
 * over a crater on a jump, across the sky bridge with nothing either side
 * of it but a long way down, round the mining camp and back past the
 * habitats over a trench. The moon's dust is grey and fine; the craters are
 * the dark.
 *
 *   Launch strip   the start straight, past the pad.
 *   Gantry road    a long diagonal climb toward the launch tower.
 *   Crater wall    a boost onto a kicker, and over the crater: miss it and
 *                  you're in the dark.
 *   Ridge road     a diagonal along the ridge to the summit.
 *   Sky bridge     no walls, no edges: the bridge over the big crater, the
 *                  concrete blocks swinging down across it on the beat.
 *   Descent        down off the bridge and into the mining camp.
 *   Mining camp    dust geysers in the road, dust drifts to slow you.
 *   Habitat row    past the habitats, over the trench on the second jump,
 *                  then the dunes, an S.
 *   Return         the last left onto the strip.
 */

export const moon = {
  id: 'moon',
  name: 'Moonshot Base',
  cup: 'Scale Cup',
  blurb: 'The far side of the moon. A sky bridge with no edges, and two craters to jump.',
  defaults: { width: 8, shoulder: 2, edge: 'grass', road: 'sand', runoff: 'scree', wall: 'cliff', wallHeight: 0.8 },
  settle: true,

  lay(c) {
    const air = { edge: 'void', shoulder: 0 };
    c.through([S(null, { name: 'launch strip', width: 10, road: 'plate' })], [
      { at: [60, 0], r: 14, name: 'liftoff', run: [S(null, { name: 'gantry road', rise: 2 })] },
      { at: [90, -30], r: 14, name: 'tower turn', run: [S(6, { name: 'crater wall' }), ['ramp', 5, 1, { name: 'crater kicker' }], ['gap', 7, { name: 'the crater', rise: -1, under: 'void' }], S(null, { name: 'far rim' })] },
      { at: [90, -70], r: 10, name: 'observatory', run: [S(null, { name: 'ridge road' })] },
      { at: [70, -90], r: 10, name: 'summit', run: [S(null, { name: 'sky bridge', road: 'plate', ...air })] },
      { at: [20, -90], r: 8, name: 'bridge end', ...air, run: [S(null, { name: 'descent', rise: -2 })] },
      { at: [20, -55], r: 8, name: 'regolith turn', run: [S(null, { name: 'mining camp' })] },
      { at: [55, -55], r: 8, name: 'drill site', run: [S(null, { name: 'shaft road' })] },
      { at: [55, -30], r: 10, name: 'habitat corner', run: [S(10, { name: 'habitat row' }), ['ramp', 5, 1, { name: 'second kicker' }], ['gap', 7, { name: 'the trench', rise: -1, under: 'void' }], S(10, { name: 'landing field' }), ['chicane', 25, 10, { name: 'the dunes' }], S(null, { name: 'dock road' })] },
      { at: [-40, -30], r: 12, name: 'last light', run: [S(null, { name: 'return' })] },
      { at: [-40, 0], r: 12, name: 'home', run: [S(null, { name: 'finish' })] },
    ]);
  },

  dress(g, S, kit) {
    const k = dresser(g, kit);
    k.row(S['launch strip'], 'dome', -1, { every: 12, from: 4, out: 1, rise: 1.2, size: 3 });
    k.boost(S['crater wall'], 0, 5, 1, 2);
    k.bumpers(S['far rim'], [[4, 2], [9, -2]], 'bollard');
    // The sky bridge: the blocks come down across it, the left half and the right, out of step; lights on the bridge rails.
    k.drops(S['sky bridge'], 8, [4, 4], { wave: false, lift: 2.6 });
    k.drops(S['sky bridge'], 22, [4, 4], { wave: false, lift: 2.6, beats: 3 });
    k.festoons(S['sky bridge'], ['#ffffff', '#9ad0ff', '#ffd890'], { every: 8, height: 1.4 });
    // The mining camp: dust geysers, dust drifts.
    k.vents(S['mining camp'], [[4, 2.5], [8, -1.5], [12, 2.5], [16, -1.5]], { beats: 2 });
    k.mud(S['regolith turn'], 6, 13, 1, 4).mud(S['mining camp'], 8, 18, -4, -2);
    k.boost(S['habitat row'], 1, 8, 1, 2);
    k.drops(S['dock road'], 4, [3, 2, 3], { beats: 3 });
    k.row(S['habitat row'], 'tent', 1, { every: 4, from: 1, rise: 1 });
    return { items: [[S['gantry road'], 4], [S['sky bridge'], 2], [S['dock road'], 1]].map(([sec, along]) => sec.s0 + along) };
  },

  look: { theme: 'moon', crusher: 'block', pyro: 'sand', sticky: 'sand' },
  palette: {
    tiles: ['#a8a8ac', '#8a8a90', '#5a5a60'], walls: ['#6a6a70', '#5a5a60'], ambient: [0.95, 0.97, 1.05], vary: 0.07,
    sticky: '#c8c4bc', trap: '#3a3a40', zapHue: 0, boost: '#2ad0ff',
  },
  ground: { color: '#7a7a80', tex: 'sand' },
  mood: mood({
    name: 'The Moon',
    hemi: ['#d8e0ff', '#3a3a40', 0.9], key: ['#ffffff', 1.5],
    sky: { sky: ['#000000', '#010104', '#02030a', '#04060e', '#080a14'], stars: true, horizon: 'hills', skyline: '#3a3a40', glow: '#5a7aff' },
    room: { colors: ['#000000', '#5a7aff', '#a8a8ac', '#ffffff'], ceiling: '#000000' },
    film: { grade: null, filter: 'saturate(0.85) contrast(1.12)', grain: null, vignette: vignette(0.5), ui: null },
  }),
  music: { theme: 5, tempo: 120 },
  scenery: 'moon',
};
