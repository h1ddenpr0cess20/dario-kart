import { adopt, hasBake } from 'madness-engine/models/model';
import { DETAIL, ROSTER } from './drivers/index.js';
import { unpack } from './bakes.js';

/**
 * Gets every driver baked before the race: from the files `npm run bake` made
 * (public/bakes), or, for any that is missing, sculpted in a worker. Each bake
 * is given to the racer's posed model (`ROSTER[i].model`), which is drawn with
 * the person's own mesh. `onProgress` hears 0 to 1.
 */
export async function loadDrivers({ onProgress = () => {}, base = import.meta.env?.BASE_URL ?? '/' } = {}) {
  let done = 0;
  const tick = () => onProgress(++done / ROSTER.length);
  let worker = null;
  const waiting = new Map();
  const sculpt = (name) => new Promise((resolve, reject) => {
    if (!worker) {
      worker = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { waiting.get(data.name)?.resolve(data.data); waiting.delete(data.name); };
      worker.onerror = (e) => { for (const w of waiting.values()) w.reject(e); waiting.clear(); };
    }
    waiting.set(name, { resolve, reject });
    worker.postMessage({ name, detail: DETAIL });
  });
  await Promise.all(ROSTER.map(async (r) => {
    if (hasBake(r.model, DETAIL)) return tick();
    let data = null;
    try {
      const res = await fetch(`${base}bakes/${r.id}.bin`);
      if (res.ok) data = unpack(await res.arrayBuffer());
    } catch { /* no file: sculpt it */ }
    if (!data) data = await sculpt(r.id);
    adopt(r.model, DETAIL, data);
    tick();
  }));
  worker?.terminate();
}
