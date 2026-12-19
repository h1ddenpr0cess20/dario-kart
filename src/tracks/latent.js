import { mood, vignette } from './mood.js';

/**
 * Cup 2, the last race: Latent Space. A road of colored light laid across
 * the dark between the stars, where the models think. No walls and no
 * run-off: off the edge is a long way down, and the race puts you back
 * on. The whole road is lit by the rig — strings of bulbs along its edges,
 * lasers sweeping the bends, PAR cans washing it in a turning rainbow, a
 * mirror ball over the grid, neon in the dark — all keeping the beat, and
 * so does everything that comes down on it.
 *
 *   The prompt     the start straight, wide, under the mirror ball.
 *   Embedding      a long left, climbing up into the dark.
 *   Attention      four heads — kick drums the size of a kart — slamming
 *                  down across the road, a lane each, one after the other.
 *   Softmax        right, and
 *   Hidden layer   left: a quick S, lasers either side.
 *   Residual       a short straight, glowing podiums down the middle to
 *                  bounce off.
 *   Gradient       a long hairpin, falling all the way round.
 *   Descent        fireworks going off in the road on the beat.
 *   Backprop       a right onto the jump.
 *   Dropout        a boost, a kicker, and a gap in the road where some of it
 *                  has been dropped out: the dark under it.
 *   Latent drift   the long run back, boost lanes either side, the item
 *                  crates.
 *   Manifold       a left, and
 *   Loss curve     the long straight down to the line, the drums once more.
 *   Convergence    the last left, onto the grid.
 *
 * It closes: 30 + 12 + 8 + 8 = 10 + 10 + 6 + 14 + 20 + 8 + 10 across, and
 * 12 + 20 + 8 + 8 + 10 = 8 + 6 + 8 + 26 + 10 up and back.
 */

/** The bands of the road, round the wheel; the last is the cap of anything that stands (nothing does). */
const RAINBOW = ['#ff2d55', '#ff8a1e', '#ffe14a', '#3aff7a', '#2ad0ff', '#5a6aff', '#c23aff'];
const NEON = ['#ff2d95', '#2de2ff', '#a23aff', '#7cff3a', '#ffe14a'];

export const latent = {
  id: 'latent',
  name: 'Latent Space',
  cup: 'The Frontier',
  blurb: 'A road of light across the dark. No walls. The drums keep the beat. Don\'t look down.',
  defaults: { width: 8, shoulder: 0, edge: 'void', road: 'panels', runoff: 'panels' },
  settle: false,
  night: true,
  lines: false,
  margin: 8,

  // Bands across the road, round the rainbow, three tiles to a band.
  colorOf: (p) => Math.floor(p.s / 3) % RAINBOW.length,

  lay(c) {
    c.straight(30, { name: 'the prompt', width: 10 });
    c.bend(90, 12, { name: 'embedding', rise: 2 });
    c.straight(20, { name: 'attention' });
    c.bend(-90, 8, { name: 'softmax' });
    c.bend(90, 8, { name: 'hidden layer' });
    c.straight(10, { name: 'residual' });
    c.bend(180, 10, { name: 'gradient', rise: -2 });
    c.straight(8, { name: 'descent' });
    c.bend(-90, 6, { name: 'backprop' });
    c.straight(3, { name: 'run-up' });
    c.ramp(4, 0.8, { name: 'kicker' });
    c.gap(3, { name: 'dropout', rise: -0.8, under: 'void' });
    c.straight(4, { name: 'landing' });
    c.straight(20, { name: 'latent drift' });
    c.bend(90, 8, { name: 'manifold' });
    c.straight(26, { name: 'loss curve' });
    c.bend(90, 10, { name: 'convergence' });
  },

  dress(g, S, { sections }) {
    const edge = (sec) => Math.floor(sec.half) - 0.5;
    /** Strings of bulbs along both edges of a straight, `every` tiles a string, the colors running round the rainbow. */
    const festoons = (sec, every = 6) => {
      const [dx, dz] = [Math.round(Math.sin(sec.start.h)), Math.round(Math.cos(sec.start.h))];
      for (let along = 0; along + every <= sec.length; along += every) {
        for (const side of [1, -1]) {
          const [x, z] = sec.tile(along + 0.5, side * edge(sec));
          const shift = Math.floor((sec.s0 + along) / every);
          g.light('festoon', x, z, { to: [dx * every, dz * every], colors: [RAINBOW[shift % 7], RAINBOW[(shift + 2) % 7], RAINBOW[(shift + 4) % 7]], height: 1.7, sag: 0.35 });
        }
      }
    };
    const sign = (sec, along, side, text, color, size = 0.7) => g.light('neon', ...sec.tile(along, side * (edge(sec) + 1.5)), { text, color, height: 1.9, size });
    const rainbow = (sec, along, side, shift = 0) => {
      const at = sec.tile(along, side * edge(sec));
      const mid = sec.tile(along, 0);
      g.light('par', ...at, { colors: RAINBOW, program: 'rainbow', every: 8, shift, glow: 0.9, reach: 7, aim: [mid[0] - at[0], mid[1] - at[1]], height: 2.2 });
    };
    const laser = (sec, along, side, color) => g.light('laser', ...sec.tile(along, side * (edge(sec) + 2)), { color, beams: 7, radius: 6, height: 2.2 });

    // The prompt: the mirror ball over the grid, the name in lights.
    const prompt = S['the prompt'];
    festoons(prompt);
    g.light('ball', ...prompt.tile(12, 0), { colors: NEON, radius: 9, height: 3.6 });
    sign(prompt, 20, 1, 'LATENT SPACE', NEON[0], 0.9);
    sign(prompt, 6, -1, 'TEMPERATURE 1.0', NEON[1], 0.5);
    for (const a of [4, 16, 26]) { rainbow(prompt, a, 1, a); rainbow(prompt, a, -1, a + 3); }

    // Embedding: lasers on the outside of the climb.
    for (const [a, color] of [[4, NEON[3]], [11, NEON[1]], [17, NEON[0]]]) laser(S.embedding, a, -1, color);

    // Attention: four heads, a lane each, slamming in turn.
    const att = S.attention;
    festoons(att, 5);
    for (const [i, across] of [4, 2, 0, -2].entries()) {
      const [x, z, w, d] = att.rect(8, 2, across, 2);
      g.drop(x, z, { w, d, beats: 4, offset: i / 4, lift: 2.4 });
    }
    sign(att, 4, 1, 'ATTENTION', NEON[4], 0.7);

    // Softmax and the hidden layer: lasers either side of the S.
    laser(S.softmax, 6, 1, NEON[2]);
    laser(S['hidden layer'], 6, -1, NEON[1]);

    // Residual: podiums down the middle.
    const res = S.residual;
    for (const [a, b] of [[2, 1.5], [5, -1.5], [8, 1.5]]) g.bumper(...res.tile(a, b), { radius: 0.5, look: 'podium' });
    festoons(res, 5);

    // Gradient: the rainbow washing the hairpin all the way round, falling.
    for (const a of [5, 15, 25]) rainbow(S.gradient, a, -1, a);

    // Descent: fireworks in the road, out of step.
    const desc = S.descent;
    for (const [along, across, offset] of [[2, 2, 0], [2, -2, 0.5], [5, 0, 0.25]]) {
      const [x, z] = desc.tile(along, across - 0.5);
      g.pyro(x, z, { w: 1, d: 1, beats: 2, offset });
    }

    // Dropout: a boost onto the kicker; the gap is the dark.
    g.belt(...S['run-up'].rect(0, 3, 2, 4), S['run-up'].axis);
    sign(S.landing, 2, 1, 'DROPOUT', NEON[0], 0.6);

    // Latent drift: boost lanes along both edges, the strings of bulbs over them.
    const drift = S['latent drift'];
    festoons(drift, 5);
    g.belt(...drift.rect(4, 12, 4, 1), drift.axis);
    g.belt(...drift.rect(4, 12, -3, 1), drift.axis);
    sign(drift, 10, -1, 'TOKENS PER SECOND', NEON[3], 0.5);

    // Loss curve: the drums once more, two at a time.
    const loss = S['loss curve'];
    festoons(loss, 6);
    for (const [across, offset] of [[4, 0], [0, 0.5], [2, 0.25], [-2, 0.75]]) {
      const along = across === 4 || across === 0 ? 10 : 17;
      const [x, z, w, d] = loss.rect(along, 2, across, 2);
      g.drop(x, z, { w, d, beats: 4, offset, lift: 2.4 });
    }
    for (const a of [5, 21]) { rainbow(loss, a, 1, a); rainbow(loss, a, -1, a + 2); }
    laser(S.convergence, 8, -1, NEON[2]);
    laser(S.manifold, 6, -1, NEON[3]);

    return { items: [[att, 2], [S.descent, 7], [drift, 2]].map(([sec, along]) => sec.s0 + along), sections };
  },

  look: {
    theme: 'latent', crusher: 'kick', pyro: 'fireworks', lamp: 'par',
    rig: { colors: NEON.slice(0, 3), program: 'rainbow', every: 8 },
  },
  palette: {
    tiles: [...RAINBOW, '#2a2a3a'], walls: ['#1a1a2a'], ambient: [1.15, 1.1, 1.3], vary: 0.03,
    trap: '#1a1626', zapHue: 4.6, boost: '#ffffff',
  },
  ground: null,
  mood: mood({
    name: 'Latent Space',
    hemi: ['#8a7aff', '#0a0618', 0.5], key: ['#d8c8ff', 0.35],
    sky: { sky: ['#000004', '#02010a', '#060318', '#0e0628', '#1a0a3a'], stars: true, skyline: null, horizon: null, glow: '#a23aff' },
    room: { colors: ['#ff2d95', '#2de2ff', '#a23aff', '#06020e'], ceiling: '#02010a' },
    film: { grade: null, filter: 'saturate(1.2) contrast(1.1)', grain: null, vignette: vignette(0.5, '4,0,12'), ui: null },
  }),
  music: { theme: 3, tempo: 128 },
  scenery: 'latent',
};
