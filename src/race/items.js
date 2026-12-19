import { hit } from './physics.js';

/**
 * What comes out of the crates. Five things, each from the business:
 *
 *   boost   Compute     a burst of speed.
 *   peel    Hallucination   left on the road behind; whoever drives into it spins.
 *   shot    Prompt Injection  sent down the road after the racer in front.
 *   star    Overclock   faster, can't be hit, and spins whoever it touches.
 *   bolt    Rate Limit  everyone ahead is throttled for a few seconds.
 *
 * What a racer gets depends on where they are: the leaders get defense, the
 * back of the field the things that bring them back into it.
 */
export const ITEMS = {
  boost: { name: 'Compute', color: '#2ad0ff', glyph: '⚡' },
  peel: { name: 'Hallucination', color: '#ffe14a', glyph: '?' },
  shot: { name: 'Prompt Injection', color: '#ff2d55', glyph: '➤' },
  star: { name: 'Overclock', color: '#7cff3a', glyph: '★' },
  bolt: { name: 'Rate Limit', color: '#c23aff', glyph: '⏱' },
};

/** The odds, by place (0 the leader, 1 last). */
function odds(place) {
  if (place < 0.15) return { peel: 45, boost: 30, shot: 25 };
  if (place < 0.5) return { boost: 35, shot: 30, peel: 25, star: 10 };
  if (place < 0.8) return { boost: 35, shot: 25, star: 20, peel: 10, bolt: 10 };
  return { star: 30, boost: 35, shot: 15, bolt: 20 };
}

export function rollItem(place, rnd = Math.random) {
  const o = odds(place);
  let total = 0;
  for (const w of Object.values(o)) total += w;
  let k = rnd() * total;
  for (const [name, w] of Object.entries(o)) if ((k -= w) <= 0) return name;
  return 'boost';
}

/**
 * The items on the track: peels lying in the road and shots in the air.
 * `GFX` may be null (in the tests), and then nothing is drawn.
 */
export function createItems(GFX, scene, track) {
  const drawn = Boolean(GFX?.Group);
  const group = drawn ? new GFX.Group() : null;
  if (group) { group.name = 'items'; scene.add(group); }
  const live = [];

  const mesh = (kind) => {
    if (!drawn) return null;
    const g = new GFX.Group();
    const color = new GFX.Color(ITEMS[kind].color);
    if (kind === 'peel') {
      // A glitching cube with a question mark's worth of glow: something that isn't there.
      const m = new GFX.Mesh(new GFX.BoxGeometry(0.42, 0.42, 0.42), new GFX.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.3, transparent: true, opacity: 0.85 }));
      m.position.y = 0.25;
      g.add(m);
    } else {
      const m = new GFX.Mesh(new GFX.ConeGeometry(0.16, 0.6, 12), new GFX.MeshBasicMaterial({ color, toneMapped: false }));
      m.rotation.x = Math.PI / 2;
      g.add(m);
      const halo = new GFX.Mesh(new GFX.SphereGeometry(0.32, 12, 8), new GFX.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: GFX.AdditiveBlending, depthWrite: false, toneMapped: false }));
      g.add(halo);
    }
    group.add(g);
    return g;
  };

  const remove = (it) => {
    const i = live.indexOf(it);
    if (i >= 0) live.splice(i, 1);
    if (it.mesh) group.remove(it.mesh);
  };

  return {
    live,
    /** Racer `r` uses what they hold. `racers` is the whole field, in race order (leader first). */
    use(r, racers, events) {
      const kind = r.item;
      if (!kind) return;
      r.item = null;
      const b = r.ball;
      const hx = Math.sin(r.heading), hz = Math.cos(r.heading);
      events.push({ type: 'use', item: kind, by: r });
      if (kind === 'boost') { r.boost = Math.max(r.boost, 1.3); r.events.push({ type: 'boost', from: 'item' }); }
      else if (kind === 'star') { r.star = 6; r.events.push({ type: 'star' }); }
      else if (kind === 'bolt') {
        for (const o of racers) if (o !== r && o.dist > r.dist && o.star <= 0) { o.shrink = 3.5; o.events.push({ type: 'limited' }); }
      } else if (kind === 'peel') {
        const x = b.x - hx * 1.1, z = b.z - hz * 1.1;
        const y = track.height(x, z) ?? b.y - b.r;
        const it = { kind, x, y, z, by: r, age: 0, mesh: mesh(kind) };
        live.push(it);
        if (live.filter((q) => q.kind === 'peel').length > 12) remove(live.find((q) => q.kind === 'peel'));
      } else if (kind === 'shot') {
        // After whoever is in front, along the road.
        const target = racers.filter((o) => o !== r && o.dist > r.dist && o.out <= 0).sort((a, c) => a.dist - c.dist)[0] ?? null;
        const it = { kind, x: b.x + hx * 1, y: b.y + 0.1, z: b.z + hz * 1, s: r.s + 1, d: r.d, dist: r.dist + 1, by: r, target, age: 0, mesh: mesh(kind) };
        live.push(it);
      }
    },

    /** Moves the shots and checks who has driven into what. */
    step(racers, dt, events) {
      for (const it of [...live]) {
        it.age += dt;
        if (it.kind === 'shot') {
          if (it.age > 7) { remove(it); continue; }
          const t = it.target;
          const speed = 24;
          if (t && t.out <= 0 && t.dist - it.dist < 6 && t.dist - it.dist > -3) {
            // Close: straight at them.
            const dx = t.ball.x - it.x, dz = t.ball.z - it.z, l = Math.hypot(dx, dz) || 1;
            it.x += (dx / l) * speed * dt; it.z += (dz / l) * speed * dt;
            it.y += (t.ball.y - it.y) * Math.min(1, dt * 8);
            it.dist += speed * dt;
          } else {
            it.s += speed * dt; it.dist += speed * dt;
            if (t) it.d += (Math.max(-2.5, Math.min(2.5, t.d)) - it.d) * Math.min(1, dt * 2);
            const f = track.frame(it.s, it.d);
            it.x = f.x; it.z = f.z; it.y = f.y + 0.45;
          }
        }
        for (const r of racers) {
          if (r.out > 0 || (it.by === r && it.age < 0.6)) continue;
          const dx = r.ball.x - it.x, dz = r.ball.z - it.z, dy = r.ball.y - it.y;
          const reach = it.kind === 'shot' ? 0.75 : 0.6;
          if (dx * dx + dz * dz > reach * reach || Math.abs(dy) > 1) continue;
          if (hit(r, it.kind)) events.push({ type: 'struck', item: it.kind, by: it.by, who: r });
          remove(it);
          break;
        }
      }
    },

    /** Draws them where they are. */
    update(time) {
      for (const it of live) {
        if (!it.mesh) continue;
        it.mesh.position.set(it.x, it.y, it.z);
        if (it.kind === 'peel') {
          it.mesh.rotation.y = time * 2;
          it.mesh.children[0].position.x = Math.sin(time * 37 + it.x) > 0.8 ? 0.05 : 0;
        } else {
          const f = track.frame(it.s ?? 0);
          it.mesh.rotation.y = f.heading;
          it.mesh.children[1].scale.setScalar(1 + Math.sin(time * 20) * 0.2);
        }
      }
    },

    clear() { for (const it of [...live]) remove(it); },
  };
}
