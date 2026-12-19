// Prints a track as text, a character a tile, with its sections and lap length: `node scripts/map.mjs valley`.
import { buildTrack, mapOf } from '../src/circuit.js';
import { TRACKS } from '../src/tracks/index.js';

const ids = process.argv.slice(2);
for (const def of TRACKS.filter((t) => !ids.length || ids.includes(t.id))) {
  const t = buildTrack(def);
  console.log(`${def.name}: ${t.cols} × ${t.rows} tiles, a lap ${t.length.toFixed(1)} tiles`);
  for (const s of t.sections) console.log(`  ${s.name.padEnd(16)} ${s.kind.padEnd(8)} ${s.length.toFixed(1).padStart(6)}  from ${s.s0.toFixed(1)}`);
  console.log(mapOf(t));
}
