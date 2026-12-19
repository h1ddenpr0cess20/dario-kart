/**
 * Bakes the drivers into public/bakes, one file each, so the game fetches
 * them instead of sculpting them in the browser. Each is baked in a process
 * of its own, four at a time.
 *
 *     npm run bake            every driver
 *     npm run bake -- dario   just one
 */
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(import.meta.url);
const out = new URL('../public/bakes/', import.meta.url);

if (process.argv[2] === '--one') {
  const name = process.argv[3];
  const { bake } = await import('madness-engine/models/model');
  const { PEOPLE, DETAIL } = await import('../src/drivers/index.js');
  const { pack } = await import('../src/bakes.js');
  const t = performance.now();
  const baked = bake(PEOPLE[name], { detail: DETAIL });
  writeFileSync(new URL(`${name}.bin`, out), Buffer.from(pack(baked)));
  console.log(`${name}: ${baked.count} vertices in ${((performance.now() - t) / 1000).toFixed(1)} s`);
  process.exit(0);
}

const { PEOPLE } = await import('../src/drivers/index.js');
mkdirSync(out, { recursive: true });
const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PEOPLE);
const unknown = names.filter((n) => !PEOPLE[n]);
if (unknown.length) throw new Error(`no such driver: ${unknown.join(', ')}`);
const queue = [...names];
let failed = 0;
const run = () => new Promise((done) => {
  const next = () => {
    const name = queue.shift();
    if (!name) return done();
    fork(here, ['--one', name]).on('exit', (code) => { if (code) { failed++; console.error(`${name}: failed`); } next(); });
  };
  next();
});
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, run));
if (failed) process.exit(1);
