import { mood, vignette } from './mood.js';
import { dresser } from './kit.js';

const S = (length = null, opts) => ['straight', length, opts];

/**
 * Scale Cup 4, the last race of all: The Singularity. Latent Space again,
 * but the whole of it: a road of colored light twice as long, climbing a
 * tower of it into the dark and falling off the far side, three jumps over
 * the void, and every light the rig has. No walls; off the edge is the dark.
 *
 *   The prompt         the start straight, under the mirror ball.
 *   The climb          a diagonal climb, strings of bulbs either side.
 *   Long context       up the right side, the drums slamming across it.
 *   Cross attention    a diagonal over the top, lasers.
 *   Top of the stack   across the top, the drums again, a wash of rainbow.
 *   Feedforward        down, round a hook into the middle and back:
 *   Skip connection    a short run in, and
 *   The drop           a short run down, to
 *   Sampling           the first jump, over dropout; then Temperature, an S;
 *                      then beam search, the boost lanes.
 *   The tower          up the far side, all the way to the summit, the
 *                      bulbs strung up it.
 *   Singularity        the top of everything: the name in lights, the ball.
 *   Freefall           down the long side off the summit, a jump over the
 *                      void halfway, and the drums all the way to
 *   Convergence        the last left, onto the line.
 */

const RAINBOW = ['#ff2d55', '#ff8a1e', '#ffe14a', '#3aff7a', '#2ad0ff', '#5a6aff', '#c23aff'];
const NEON = ['#ff2d95', '#2de2ff', '#a23aff', '#7cff3a', '#ffe14a'];

export const singularity = {
  id: 'singularity',
  name: 'The Singularity',
  cup: 'Scale Cup',
  blurb: 'Latent Space, all of it. Up a tower of light into the dark, and three jumps over nothing.',
  defaults: { width: 8, shoulder: 0, edge: 'void', road: 'panels', runoff: 'panels' },
  settle: false,
  night: true,
  lines: false,
  margin: 8,

  // Bands across the road, round the rainbow, two tiles to a band.
  colorOf: (p) => Math.floor(p.s / 2) % RAINBOW.length,

  lay(c) {
    c.through([S(null, { name: 'the prompt', width: 10 })], [
      { at: [60, 0], r: 16, name: 'tokenizer', run: [S(null, { name: 'the climb', rise: 2.5 })] },
      { at: [90, -30], r: 16, name: 'context window', run: [S(null, { name: 'long context' })] },
      { at: [90, -55], r: 12, name: 'cross attention', run: [S(null, { name: 'over the top' })] },
      { at: [70, -75], r: 12, name: 'the top', run: [S(null, { name: 'top of the stack' })] },
      { at: [30, -75], r: 10, name: 'feedforward', rise: -1.5, run: [S(null, { name: 'the way down', rise: -1 })] },
      { at: [30, -55], r: 8, name: 'residual', run: [S(null, { name: 'skip connection' })] },
      { at: [55, -55], r: 8, name: 'layer norm', run: [S(null, { name: 'the drop' })] },
      { at: [55, -32], r: 8, name: 'logits', run: [S(8, { name: 'sampling' }), ['ramp', 4, 0.8, { name: 'kicker' }], ['gap', 4, { name: 'dropout', rise: -0.8, under: 'void' }], S(10, { name: 'landing' }), ['chicane', 30, 8, { name: 'temperature' }], S(null, { name: 'beam search' })] },
      { at: [-15, -32], r: 10, name: 'top-k', run: [S(null, { name: 'the tower', rise: 3 })] },
      { at: [-15, -90], r: 12, name: 'the summit', run: [S(null, { name: 'singularity' })] },
      { at: [-55, -90], r: 14, name: 'event horizon', run: [S(10, { name: 'freefall', rise: -3 }), ['ramp', 5, 0.9, { name: 'last kicker' }], ['gap', 5, { name: 'the void', rise: -0.9, under: 'void' }], S(null, { name: 'loss curve' })] },
      { at: [-55, 0], r: 14, name: 'convergence', run: [S(null, { name: 'finish' })] },
    ]);
  },

  dress(g, S, kit) {
    const k = dresser(g, kit);
    const out = (sec) => Math.floor(sec.half) + 1.5;
    const prompt = S['the prompt'];
    k.festoons(prompt, RAINBOW).ball(prompt, 14, NEON);
    k.neon(prompt, 24, out(prompt), 'THE SINGULARITY', NEON[0], { size: 0.8, height: 2 });
    for (const a of [6, 20, 34, 48]) k.par(prompt, a, Math.floor(prompt.half) - 0.5, RAINBOW, { program: 'rainbow', every: 8, shift: a }).par(prompt, a, -Math.floor(prompt.half) + 0.5, RAINBOW, { program: 'rainbow', every: 8, shift: a + 3 });
    for (const [a, color] of [[6, NEON[3]], [14, NEON[1]], [22, NEON[0]]]) k.laser(S['the climb'], a, -out(S['the climb']), color);
    k.drops(S['long context'], 4, [2, 2, 2, 2], { beats: 4 }).festoons(S['long context'], RAINBOW, { every: 4 });
    k.laser(S['over the top'], 8, out(S['over the top']), NEON[2]);
    const top = S['top of the stack'];
    k.drops(top, 8, [2, 2, 2, 2], { beats: 4, start: 0.5 }).festoons(top, RAINBOW, { every: 5 });
    k.par(top, 4, 3.5, RAINBOW, { program: 'rainbow', every: 8 }).par(top, 20, -3.5, RAINBOW, { program: 'rainbow', every: 8, shift: 4 });
    k.vents(S['skip connection'], [[2, 2.5], [5, -1.5]], { beats: 2 });
    k.boost(S.sampling, 1, 7, 2, 4);
    k.neon(S.landing, 4, out(S.landing), 'DROPOUT', NEON[0], { size: 0.6, height: 2 });
    k.boost(S['beam search'], 1, 8, 4, 1).boost(S['beam search'], 1, 8, -3, 1);
    k.festoons(S['the tower'], RAINBOW, { every: 6 });
    k.vents(S['the tower'], [[10, 2.5], [10, -1.5, 0.5], [22, 0.5, 0.25]], { beats: 2 });
    const peak = S.singularity;
    k.ball(peak, 7, NEON, { height: 3.4 }).neon(peak, 7, out(peak), 'SINGULARITY', NEON[4], { size: 0.9, height: 2.2 });
    k.strobe(peak, 7, -out(peak));
    k.festoons(S.freefall, RAINBOW, { every: 5 });
    const loss = S['loss curve'];
    k.drops(loss, 8, [2, 2, 2, 2], { beats: 4 }).drops(loss, 24, [4, 4], { wave: false });
    k.festoons(loss, RAINBOW, { every: 6 });
    for (const a of [4, 16, 32]) k.par(loss, a, 3.5, RAINBOW, { program: 'rainbow', every: 8, shift: a });
    k.laser(S.convergence, 10, -out(S.convergence), NEON[2]).laser(S['event horizon'], 10, -out(S['event horizon']), NEON[1]);
    return { items: [[S['the climb'], 4], [top, 2], [S['loss curve'], 2]].map(([sec, along]) => sec.s0 + along) };
  },

  look: { theme: 'latent', crusher: 'kick', pyro: 'fireworks', lamp: 'par', rig: { colors: NEON.slice(0, 3), program: 'rainbow', every: 8 } },
  palette: {
    tiles: [...RAINBOW, '#2a2a3a'], walls: ['#1a1a2a'], ambient: [1.15, 1.1, 1.3], vary: 0.03,
    trap: '#1a1626', zapHue: 4.6, boost: '#ffffff',
  },
  ground: null,
  mood: mood({
    name: 'The Singularity',
    hemi: ['#8a7aff', '#0a0618', 0.5], key: ['#d8c8ff', 0.35],
    sky: { sky: ['#000004', '#02010a', '#060318', '#0e0628', '#1a0a3a'], stars: true, skyline: null, horizon: null, glow: '#ff2d95' },
    room: { colors: ['#ff2d95', '#2de2ff', '#a23aff', '#06020e'], ceiling: '#02010a' },
    film: { grade: null, filter: 'saturate(1.25) contrast(1.1)', grain: null, vignette: vignette(0.5, '4,0,12'), ui: null },
  }),
  music: { theme: 7, tempo: 132 },
  scenery: 'latent',
};
