/**
 * The words the tracks are dressed in, so each track's `dress` reads like
 * what is there: a neon sign over the bend, a wash of color on the
 * straight, bulbs strung along it, the presses coming down across it a lane
 * at a time. `g` is the venue, a section is the circuit's (see circuit.js);
 * every `across` is from the line, positive to the left.
 */
export function dresser(g, { tiles }) {
  const k = {
    /** A neon sign `across` from the line, `along` the section. */
    neon(sec, along, across, text, color, { size = 0.6, height = 1.4 } = {}) {
      g.light('neon', ...sec.tile(along, across), { text, color, height, size });
      return k;
    },

    /** A PAR can at the side of the road, aimed back at the line. */
    par(sec, along, across, colors, { program = 'chase', every = 2, shift = 0, height = 1.8, reach = 8 } = {}) {
      const at = sec.tile(along, across), mid = sec.tile(along, 0);
      g.light('par', ...at, { colors, program, every, shift, glow: 0.85, reach, aim: [mid[0] - at[0], mid[1] - at[1]], height });
      return k;
    },

    laser(sec, along, across, color, { beams = 7, radius = 6, height = 2.2 } = {}) {
      g.light('laser', ...sec.tile(along, across), { color, beams, radius, height });
      return k;
    },

    strobe(sec, along, across, { height = 1.6 } = {}) {
      g.light('strobe', ...sec.tile(along, across), { colors: ['#ffffff'], reach: 8, height });
      return k;
    },

    ball(sec, along, colors, { radius = 9, height = 3.6 } = {}) {
      g.light('ball', ...sec.tile(along, 0), { colors, radius, height });
      return k;
    },

    /**
     * Strings of bulbs `every` tiles long along both edges of a straight that
     * runs along an axis (`inset` in from them), the colors stepping round
     * `colors` from one string to the next.
     */
    festoons(sec, colors, { every = 6, inset = 0.5, height = 1.7, sag = 0.35 } = {}) {
      const dx = Math.round(Math.sin(sec.start.h)), dz = Math.round(Math.cos(sec.start.h));
      const edge = Math.floor(sec.half) - inset;
      for (let along = 0; along + every <= sec.length; along += every) {
        for (const side of [1, -1]) {
          const n = Math.floor((sec.s0 + along) / every);
          g.light('festoon', ...sec.tile(along + 0.5, side * edge), {
            to: [dx * every, dz * every], colors: [0, 2, 4].map((i) => colors[(n + i) % colors.length]), height, sag,
          });
        }
      }
      return k;
    },

    /** Strings of bulbs slung right across the road, every `every` tiles. */
    bunting(sec, colors, { from = 2, every = 5, height = 2.2 } = {}) {
      const nx = Math.round(Math.cos(sec.start.h)), nz = Math.round(-Math.sin(sec.start.h));
      const reach = Math.floor(sec.half) + 1;
      for (let along = from; along < sec.length - 1; along += every) {
        const [x, z] = sec.tile(along, reach + 0.5);
        g.light('festoon', x, z, { to: [-nx * (reach * 2 + 1), -nz * (reach * 2 + 1)], colors, height, sag: 0.5 });
      }
      return k;
    },

    /**
     * Drops right across a straight, `along` it, a lane each: `lanes` are the
     * widths, from the left. `wave` sets them off one after another; otherwise
     * they alternate.
     */
    drops(sec, along, lanes, { len = 2, beats = 4, wave = true, lift = 2.4, start = 0 } = {}) {
      let across = Math.floor(sec.half);
      lanes.forEach((w, i) => {
        const [x, z, ww, d] = sec.rect(along, len, across, w);
        const offset = wave ? (start + i / lanes.length) % 1 : (i % 2) * 0.5;
        g.drop(x, z, { w: ww, d, beats, offset, lift });
        across -= w;
      });
      return k;
    },

    /** Pyro at each [along, across], `beats` apart, the offsets as given (or stepping through the cycle). */
    vents(sec, spots, { beats = 2 } = {}) {
      spots.forEach(([along, across, offset], i) => {
        const [x, z] = sec.tile(along, across);
        g.pyro(x, z, { w: 1, d: 1, beats, offset: offset ?? (i / spots.length) });
      });
      return k;
    },

    bumpers(sec, spots, look, radius = 0.45) {
      for (const [along, across] of spots) g.bumper(...sec.tile(along, across), { radius, look });
      return k;
    },

    /** A boost belt down a straight that runs along an axis: `across` its left edge, `w` lanes wide. */
    boost(sec, along, len, across, w = 2) {
      g.belt(...sec.rect(along, len, across, w), sec.axis);
      return k;
    },

    /** Ice, or mud, over the tiles `a0`…`a1` along and `d0`…`d1` across: a patch that follows a bend. */
    ice(sec, a0, a1, d0, d1) {
      for (const [x, z] of tiles(sec, a0, a1, d0, d1)) g.ice(x, z, 1, 1);
      return k;
    },
    mud(sec, a0, a1, d0, d1) {
      for (const [x, z] of tiles(sec, a0, a1, d0, d1)) g.sticky(x, z, 1, 1);
      return k;
    },

    /** Props in a row beyond the wall on one side (`side` 1 left, −1 right), every `every` tiles. */
    row(sec, prop, side, { every = 4, from = 2, out = 0, rise = 1.2, size = 1 } = {}) {
      const across = side * (Math.floor(sec.half) + sec.shoulder + 2 + out);
      for (let along = from; along < sec.length - 1; along += every) {
        const [x, z] = sec.tile(along, across);
        if (g.cell(x, z)) continue;
        g.block(x, z, size, size, rise, { prop });
      }
      return k;
    },
  };
  return k;
}
