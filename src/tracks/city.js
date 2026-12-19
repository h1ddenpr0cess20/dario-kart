import { mood, vignette } from './mood.js';
import { dresser } from './kit.js';

const S = (length = null, opts) => ['straight', length, opts];

/**
 * Scale Cup 3: Neon Nights. The city at two in the morning, every sign lit,
 * the streets wet. A street circuit, all ninety-degree corners and walls,
 * like the real thing: up an alley, along the night market under its
 * strings of lanterns, the expressway, downtown, a diagonal down the
 * Broadway of the place, past the clubs (a mirror ball hung over the
 * street, lasers, the bass bins), and the docks.
 *
 *   Main street    the start straight, under the signs.
 *   The alley      up a back alley: the vending machines toppling off the
 *                  loading docks either side, on the beat.
 *   Night market   strings of lanterns across the road, steam from the
 *                  manholes, cones round the stalls.
 *   Expressway     up the on-ramp: the fast lanes are boost belts, the
 *                  roadworks are cones.
 *   Downtown       across under the towers, signs on every wall.
 *   Broadway       a diagonal, wet: the asphalt as good as ice in places.
 *   Club row       the mirror ball over the street, lasers from the doors,
 *                  strobes, and the drops coming down to the beat.
 *   The docks      down past the warehouses, steam and the last of the
 *                  vending machines, and the last left home.
 */

const NEON = ['#ff2d95', '#2de2ff', '#a23aff', '#7cff3a', '#ffe14a', '#ff6a1a'];

export const city = {
  id: 'city',
  name: 'Neon Nights',
  cup: 'Scale Cup',
  blurb: 'A street circuit at two in the morning. Every sign lit, the streets wet, the clubs still going.',
  defaults: { width: 8, shoulder: 1, edge: 'grass', road: 'asphalt', runoff: 'concrete', wall: 'posters', wallHeight: 1.3 },
  settle: true,
  night: true,

  lay(c) {
    c.through([S(null, { name: 'main street', width: 10 })], [
      { at: [62.5, 0], r: 8, name: 'first avenue', run: [S(null, { name: 'the alley', wall: 'brick' })] },
      { at: [62.5, -37.5], r: 8, name: 'corner store', run: [S(null, { name: 'night market' })] },
      { at: [112.5, -37.5], r: 8, name: 'on-ramp', run: [S(null, { name: 'expressway', wall: 'block' })] },
      { at: [112.5, -100], r: 10, name: 'overpass', run: [S(null, { name: 'downtown' })] },
      { at: [50, -100], r: 10, name: 'times corner', run: [S(null, { name: 'broadway' })] },
      { at: [12.5, -62.5], r: 10, name: 'theater district', run: [S(null, { name: 'club row' })] },
      { at: [-37.5, -62.5], r: 8, name: 'last call', run: [S(null, { name: 'the docks', wall: 'corrugated' })] },
      { at: [-37.5, 0], r: 10, name: 'home', run: [S(null, { name: 'finish' })] },
    ]);
  },

  dress(g, S, kit) {
    const k = dresser(g, kit);
    const wall = (sec) => Math.floor(sec.half) + sec.shoulder + 0.5;
    // Main street: the signs, either side.
    const main = S['main street'];
    k.neon(main, 12, wall(main), 'DARIO KART', NEON[0], { size: 0.8 }).neon(main, 30, -wall(main), 'OPEN 24 HRS', NEON[1], { size: 0.5 });
    k.neon(main, 44, wall(main), 'NOODLES', NEON[4], { size: 0.6 });
    for (const a of [8, 24, 40]) k.par(main, a, -wall(main), [NEON[0], NEON[2]], { shift: a });
    // The alley: vending machines off the docks, alternating.
    k.drops(S['the alley'], 6, [4, 4], { wave: false, beats: 4 });
    k.drops(S['the alley'], 14, [4, 4], { wave: false, beats: 4, start: 0.5 });
    // Night market: lanterns across the road, steam, cones.
    k.bunting(S['night market'], ['#ff3a2a', '#ffb02a', '#ffe14a'], { every: 5 });
    k.vents(S['night market'], [[8, 1.5], [16, -2.5], [24, 2.5]], { beats: 2 });
    k.bumpers(S['night market'], [[12, -3], [20, 3], [28, -3]], 'cone', 0.35);
    // Expressway: the fast lanes, the roadworks.
    k.boost(S.expressway, 6, 30, 4, 2);
    k.bumpers(S.expressway, [[10, -1], [18, -3], [26, -1], [34, -3]], 'cone', 0.35);
    // Downtown: a sign on every wall.
    const down = S.downtown;
    [['GPU', NEON[3]], ['TOKENS', NEON[1]], ['FOUNDERS', NEON[0]], ['CAFE', NEON[4]]].forEach(([text, color], i) => k.neon(down, 6 + i * 11, (i % 2 ? -1 : 1) * wall(down), text, color, { size: 0.6 }));
    k.drops(down, 20, [3, 2, 3], { beats: 3 });
    // Broadway: wet, as good as ice in places.
    k.ice(S.broadway, 8, 16, -4, 0).ice(S.broadway, 24, 32, 0, 4);
    k.par(S.broadway, 12, 5.5, [NEON[2], NEON[1]]).par(S.broadway, 28, -5.5, [NEON[0], NEON[4]]);
    // Club row: the ball, the lasers, the strobes, and the drops on the beat.
    const club = S['club row'];
    k.ball(club, 18, NEON);
    k.laser(club, 8, wall(club), NEON[3]).laser(club, 28, -wall(club), NEON[0]);
    k.strobe(club, 18, wall(club));
    k.drops(club, 22, [2, 2, 2, 2], { beats: 2 });
    k.neon(club, 12, -wall(club), 'CLUB LATENT', NEON[2], { size: 0.7 });
    // The docks: steam, and the last of the machines.
    const docks = S['the docks'];
    k.vents(docks, [[8, 2.5], [8, -1.5], [20, 0.5], [32, 2.5], [32, -1.5]], { beats: 2 });
    k.drops(docks, 26, [4, 4], { wave: false });
    k.par(docks, 14, wall(docks), ['#ffb02a']).par(docks, 36, -wall(docks), ['#2ad0ff']);
    return { items: [[main, 48], [S['night market'], 3], [S.broadway, 2]].map(([sec, along]) => sec.s0 + along) };
  },

  look: { theme: 'city', crusher: 'vending', pyro: 'smoke', lamp: 'par', rig: { colors: NEON.slice(0, 3), program: 'chase', every: 2 } },
  palette: {
    tiles: ['#5a5e6a', '#7a7a80', '#2a2a30'], walls: ['#3a3040', '#2a2a36'], ambient: [0.75, 0.75, 0.95], vary: 0.06,
    ice: '#8a9ab8', sticky: '#2a2a30', trap: '#1a1a20', zapHue: 0, boost: '#ff2d95',
  },
  ground: { color: '#1a1a20', tex: 'asphalt' },
  mood: mood({
    name: 'Neon Nights',
    hemi: ['#a8a0ff', '#1a1020', 0.75], key: ['#d8c8ff', 0.5],
    sky: { sky: ['#02020a', '#060418', '#0e0828', '#1a0c38', '#2a1048'], stars: true, horizon: 'city', skyline: '#08060e', glow: '#ff2d95' },
    room: { colors: NEON.slice(0, 4), ceiling: '#060418' },
    film: { grade: null, filter: 'saturate(1.2) contrast(1.08)', grain: null, vignette: vignette(0.5, '6,0,14'), ui: null },
  }),
  music: { theme: 6, tempo: 126 },
  scenery: 'city',
};
