/**
 * The grid, lined up: every racer in their kart (or standing beside it, with
 * `?stand`), for looking at them. `?only=dario` for one; `?steer=1` to see
 * them lean into a turn; `?yaw=` to turn the camera.
 */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { createModel } from 'madness-engine/models/model';
import { paintSky } from 'madness-classics/textures/skies/haze';
import { paintRoom } from 'madness-classics/textures/rooms/studio';
import { DETAIL, ROSTER } from './drivers/index.js';
import { createKart, LOCK } from './kart.js';
import { seat } from './drivers/seat.js';
import { loadDrivers } from './loader.js';

const q = new URLSearchParams(location.search);
const host = document.getElementById('game');
const stage = await createStage(host, { sky: paintSky(), room: paintRoom(), label: 'dario-kart', lens: { distance: 7, fov: 40 } });
await loadDrivers();
const list = q.get('only') ? ROSTER.filter((r) => q.get('only').split(',').includes(r.id)) : ROSTER;
const ground = new GFX.Mesh(new GFX.PlaneGeometry(40, 40), new GFX.MeshStandardMaterial({ color: new GFX.Color('#5a5e66'), roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
stage.scene.add(ground);
const gap = 1.1, people = [];
list.forEach((r, i) => {
  const x = (i - (list.length - 1) / 2) * gap;
  const kart = createKart(GFX, r.kart, { letter: r.name[0] });
  kart.group.position.set(x, 0, 0);
  stage.scene.add(kart.group);
  const m = createModel(GFX, r.model, { detail: DETAIL });
  if (q.has('stand')) { m.group.position.set(x, 0, 0.9); stage.scene.add(m.group); }
  else seat(m, kart);
  people.push({ m, kart });
  document.getElementById('names').insertAdjacentHTML('beforeend', `<span>${r.name}</span>`);
});
stage.view.yaw = stage.view.aim.yaw = Number(q.get('yaw') ?? 0.5);
stage.view.pitch = stage.view.aim.pitch = Number(q.get('pitch') ?? 0.3);
stage.view.zoom = stage.view.aim.zoom = Number(q.get('zoom') ?? (list.length > 2 ? 1 : 0.35));
stage.target.set(0, 0.35, 0);
let time = 0;
const steer = Number(q.get('steer') ?? 0);
stage.run((dt) => {
  time += dt;
  for (const { m, kart } of people) {
    const live = m.def.live;
    live.steer = q.has('wobble') ? Math.sin(time * 1.5) : steer;
    live.cheer = Number(q.get('cheer') ?? 0);
    live.spin = Number(q.get('spin') ?? 0);
    kart.wheel.rotation.z = -live.steer * LOCK;
    for (const f of kart.front) f.rotation.y = live.steer * 0.45;
    m.pose(q.has('stand') ? { clip: 'idle', t: time, time } : { clip: 'drive', t: 1, time });
  }
});
globalThis.preview = { stage, ready: true };
