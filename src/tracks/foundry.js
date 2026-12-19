import { mood, vignette } from './mood.js';
import { dresser } from './kit.js';

const S = (length = null, opts) => ['straight', length, opts];

/**
 * Scale Cup 1: GPU Foundry. Round the works where the chips are made, from
 * the shipping dock, past the furnaces, through the stamping line and the
 * clean room and back down the conveyor. Twice as long as anything in the
 * Seed Cup, and it doesn't let up: there is molten silicon either side of
 * the furnace row and in the crucible under the first jump, and the middle
 * of the lap is a serpentine through the factory floor.
 *
 *   Shipping       the start straight, pallets of finished chips along it.
 *   Slag road      a diagonal off the dock, sparks spitting up through the
 *                  grating on the beat.
 *   Furnace row    up past the furnaces, molten silicon to either side, a
 *                  boost onto a kicker and over the crucible.
 *   Cooling tower  across the top: the floor slick with the quench water.
 *   Stamping line  down through the presses, four lanes of them in a wave.
 *   Wafer line     across on the wafer conveyors, a boost if you're on them.
 *   Clean room     up through the clean room, white floor, bollards to
 *                  weave through.
 *   The long hall  across the top of the works, an S in the middle of it,
 *                  the presses again at the far end.
 *   Conveyor run   the long way down the far side, boost belts down both
 *                  edges and sparks in the middle.
 *   Slag chute     a diagonal back toward the dock, and home.
 *
 * Drawn as corners on graph paper (`through`), so it closes by itself.
 */

export const foundry = {
  id: 'foundry',
  name: 'GPU Foundry',
  cup: 'Scale Cup',
  blurb: 'Round the works where the chips are made. Molten silicon. Stamping presses. Do not stop in the clean room.',
  defaults: { width: 8, shoulder: 2, edge: 'grass', road: 'concrete', runoff: 'grate', wall: 'corrugated', wallHeight: 1.1 },
  settle: true,

  lay(c) {
    const lava = { edge: 'lava' };
    c.through([S(null, { name: 'shipping', width: 10 })], [
      { at: [70, 0], r: 10, name: 'dock ramp', run: [S(null, { name: 'slag road', road: 'plate' })] },
      { at: [100, -30], r: 10, name: 'furnace corner', ...lava, run: [S(10, { name: 'furnace approach', ...lava }), ['ramp', 5, 1, { name: 'crucible kicker', ...lava }], ['gap', 6, { name: 'the crucible', rise: -1, ...lava }], S(null, { name: 'furnace row', ...lava })] },
      { at: [100, -90], r: 12, name: 'blast turn', run: [S(null, { name: 'cooling tower' })] },
      { at: [60, -90], r: 8, name: 'quench', run: [S(null, { name: 'stamping line' })] },
      { at: [60, -50], r: 8, name: 'die shop', run: [S(null, { name: 'wafer line', road: 'panels' })] },
      { at: [25, -50], r: 8, name: 'gowning room', road: 'marble', run: [S(null, { name: 'clean room', road: 'marble', wall: 'block' })] },
      { at: [25, -90], r: 8, name: 'airlock', run: [S(8, { name: 'the long hall' }), ['chicane', 30, 8, { name: 'the s' }], S(null, { name: 'hall end' })] },
      { at: [-40, -90], r: 12, name: 'boiler turn', run: [S(null, { name: 'conveyor run' })] },
      { at: [-40, -20], r: 10, name: 'slag chute', run: [S(null, { name: 'chute', road: 'plate' })] },
      { at: [-20, 0], r: 10, name: 'home', run: [S(null, { name: 'finish' })] },
    ]);
  },

  dress(g, S, kit) {
    const k = dresser(g, kit);
    // Shipping: pallets of chips down the outside.
    k.row(S.shipping, 'crate', -1, { every: 6, from: 4, out: -1, rise: 0.9 });
    // Slag road: sparks up through the grating, a row at a time.
    k.vents(S['slag road'], [[4, 2.5], [4, -2.5], [9, 0.5], [14, 2.5], [14, -2.5], [19, -0.5]]);
    // Furnace row: a boost onto the kicker.
    k.boost(S['furnace approach'], 2, 7, 1, 2);
    k.bumpers(S['furnace row'], [[8, 2], [14, -2]], 'firebarrel');
    // Cooling tower: the quench water on the floor.
    k.ice(S['cooling tower'], 2, 18, -4, 1).ice(S['blast turn'], 10, 18, -1, 3);
    // Stamping line: four lanes of presses, in a wave, and another four out of step.
    k.drops(S['stamping line'], 5, [2, 2, 2, 2], { beats: 4 });
    k.drops(S['stamping line'], 15, [2, 2, 2, 2], { beats: 4, start: 0.5 });
    // Wafer line: the conveyors, both outside lanes.
    k.boost(S['wafer line'], 2, 14, 4, 2).boost(S['wafer line'], 2, 14, -2, 2);
    // Clean room: bollards to weave through, under white light.
    k.bumpers(S['clean room'], [[5, 2], [10, -2], [15, 2], [20, -2]], 'bollard', 0.4);
    k.par(S['clean room'], 12, 5.5, ['#f4f8ff'], { program: 'static' });
    // The long hall: the presses at the far end, left and right out of step.
    k.drops(S['hall end'], 6, [4, 4], { wave: false });
    k.neon(S['the long hall'], 4, -5.5, 'FAB 9', '#ffb02a', { size: 0.7 });
    // Conveyor run: belts down both edges, sparks between them.
    k.boost(S['conveyor run'], 4, 30, 4, 1).boost(S['conveyor run'], 4, 30, -3, 1);
    k.vents(S['conveyor run'], [[12, 1.5, 0], [12, -1.5, 0.5], [24, 0.5, 0.25], [36, 1.5, 0.75], [36, -1.5, 0]]);
    k.bumpers(S.chute, [[3, 0]], 'oildrum');
    return { items: [[S.shipping, 50], [S['cooling tower'], 2], [S['conveyor run'], 2]].map(([sec, along]) => sec.s0 + along) };
  },

  look: { theme: 'foundry', crusher: 'piston', pyro: 'sparks' },
  palette: {
    tiles: ['#8a8a8e', '#5a5a60', '#3a3a40'], walls: ['#5a5e66', '#4a4e56'], ambient: [1.0, 0.95, 0.9], vary: 0.06,
    ice: '#bfe4f4', sticky: '#4a3a2a', trap: '#2a2a2e', zapHue: 0, boost: '#ffb02a',
  },
  ground: { color: '#4a4a50', tex: 'concrete' },
  mood: mood({
    name: 'The Works',
    hemi: ['#ffe8d0', '#3a3028', 1.1], key: ['#fff0d8', 1.2],
    sky: { sky: ['#3a2a2a', '#6a4a3a', '#a8704a', '#d8a070', '#f0d0a0'], horizon: 'foundry', skyline: '#2a2020', glow: '#ff9a4a' },
    room: { colors: ['#d8a070', '#f0d0a0', '#5a5a60', '#2a2020'], ceiling: '#6a4a3a' },
    film: { grade: null, filter: 'saturate(1.08) contrast(1.06)', grain: null, vignette: vignette(0.4, '20,8,0'), ui: null },
  }),
  music: { theme: 1, tempo: 136 },
  scenery: 'foundry',
};
