import { createModel } from 'madness-engine/models/model';
import { createEffects } from 'madness-engine/effects';
import { DETAIL } from '../drivers/index.js';
import { createKart, LOCK } from '../kart.js';
import { seat } from '../drivers/seat.js';
import { TUNING } from './physics.js';

/**
 * The race on screen: each racer in their kart, the kart sat on the ground
 * the ball rolls on (pitched up a ramp, leaning into a turn, twisted out in a
 * drift), the sparks under it in a drift, the flame out of the back in a
 * boost; and the chase camera, low behind the player's kart.
 */

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SPARK = ['#ffffff', '#3ab0ff', '#ff9a2a'];

export function createRaceView(GFX, stage, race, roster) {
  const group = new GFX.Group();
  group.name = 'karts';
  stage.scene.add(group);
  const effects = createEffects(GFX, stage.scene, { ground: { heightAt: (x, z) => race.track.height(x, z) } });
  const glow = (color, opacity = 0.9) => new GFX.MeshBasicMaterial({ color: new GFX.Color(color), transparent: true, opacity, blending: GFX.AdditiveBlending, depthWrite: false, toneMapped: false });

  const views = race.racers.map((r) => {
    const who = roster.find((x) => x.id === r.id);
    const kart = createKart(GFX, who.kart, { letter: who.name[0] });
    const model = createModel(GFX, who.model, { detail: DETAIL });
    seat(model, kart);
    group.add(kart.group);
    // Sparks under the back wheels in a drift; a flame from the exhaust in a boost; a glow when overclocked.
    const sparks = [1, -1].map((m) => {
      const s = new GFX.Mesh(new GFX.SphereGeometry(0.09, 8, 6), glow('#ffffff'));
      s.position.set(m * 0.36, 0.06, -0.42);
      s.visible = false;
      kart.group.add(s);
      return s;
    });
    const flame = new GFX.Mesh(new GFX.ConeGeometry(0.09, 0.5, 10), glow('#ffb02a'));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.26, -0.82);
    flame.visible = false;
    kart.chassis.add(flame);
    const aura = new GFX.Mesh(new GFX.SphereGeometry(0.85, 16, 12), glow('#7cff3a', 0.25));
    aura.position.y = 0.45;
    aura.visible = false;
    kart.group.add(aura);
    const shadow = new GFX.Mesh(new GFX.CircleGeometry(0.55, 20), new GFX.MeshBasicMaterial({ color: new GFX.Color('#000000'), transparent: true, opacity: 0.35, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    group.add(shadow);
    return { r, who, kart, model, sparks, flame, aura, shadow, roll: 0, spinYaw: 0, pitch: 0, lean: 0 };
  });

  const cam = { yaw: 0, y: 0, ready: false };

  return {
    views, effects,
    /** A burst of `color` bits at (x, y, z). */
    burst(x, y, z, color, { count = 14, speed = 3, up = 3, life = 0.6, size = 0.07 } = {}) {
      const geo = new GFX.SphereGeometry(size, 6, 4), mat = glow(color);
      effects.burst({ at: [x, y, z], count, mesh: () => new GFX.Mesh(geo, mat), speed, up, life });
    },
    ring(x, y, z, color) { effects.ring(x, y, z, { color, reach: 2.4, life: 0.5 }); },

    update(dt, time) {
      for (const v of views) {
        const { r, kart } = v;
        const b = r.ball;
        const out = r.out > 0;
        kart.group.visible = !out || r.out > 1.0;
        v.shadow.visible = kart.group.visible;
        // On the ground under the ball, facing the heading (twisted out in a drift, spun when hit).
        if (r.spin > 0) v.spinYaw += dt * 14; else v.spinYaw *= Math.exp(-dt * 10);
        const drift = r.drift ? r.drift * 0.38 : 0;
        v.lean += ((r.drift ? -r.drift * 0.1 : -r.steer * 0.06) - v.lean) * Math.min(1, dt * 8);
        // Pitch to the ground it stands on, eased.
        const hx = Math.sin(r.heading), hz = Math.cos(r.heading);
        const want = b.grounded ? Math.atan2(b.nx * hx + b.nz * hz, b.ny) : v.pitch * 0.98 - (b.vy > 0 ? 0.002 : -0.004);
        v.pitch += (want - v.pitch) * Math.min(1, dt * 12);
        kart.group.position.set(b.x, b.y - b.r, b.z);
        kart.group.rotation.set(v.pitch, r.heading + drift + v.spinYaw, 0, 'YXZ');
        kart.chassis.rotation.z = v.lean;
        kart.chassis.position.y = b.grounded ? Math.sin(time * 31 + v.who.id.length) * 0.006 * Math.min(1, Math.abs(r.forward)) : 0;
        const squash = r.squash > 0 ? 0.3 : 1, small = r.shrink > 0 ? 0.6 : 1;
        kart.group.scale.set(small * (r.squash > 0 ? 1.25 : 1), small * squash, small * (r.squash > 0 ? 1.25 : 1));
        // The wheels roll with the speed, the front ones steer.
        const speed = Math.hypot(b.vx, b.vz);
        v.roll += speed * dt / 0.12;
        for (const w of kart.wheels) w.rotation.x = v.roll;
        for (const f of kart.front) f.rotation.y = r.steer * 0.45;
        kart.wheel.rotation.z = -r.steer * LOCK;
        // The driver.
        const live = v.model.def.live;
        live.steer = r.drift ? r.drift * 0.7 + r.steer * 0.3 : r.steer;
        live.boost = r.boost > 0 ? 1 : 0;
        live.spin = r.spin > 0 || r.squash > 0 ? 1 : 0;
        live.cheer = r.finished != null ? 1 : 0;
        v.model.pose({ clip: 'drive', t: 1, time });
        // Sparks, flame, aura.
        const lit = r.drift && b.grounded;
        for (const s of v.sparks) {
          s.visible = lit && (Math.random() > 0.2);
          if (s.visible) {
            s.material.color.set(SPARK[r.spark]);
            s.scale.setScalar(0.6 + Math.random() * (0.6 + r.spark * 0.5));
          }
        }
        v.flame.visible = r.boost > 0;
        if (v.flame.visible) v.flame.scale.set(1, 0.7 + Math.random() * 0.6, 1);
        v.aura.visible = r.star > 0;
        if (v.aura.visible) {
          v.aura.material.color.setHSL((time * 1.5) % 1, 1, 0.55);
          v.aura.scale.setScalar(1 + Math.sin(time * 18) * 0.06);
        }
        const g = race.track.height(b.x, b.z);
        v.shadow.visible = kart.group.visible && g != null;
        if (g != null) v.shadow.position.set(b.x, g + 0.03, b.z);
      }
      effects.update(dt);
    },

    /** Behind the player's kart and a little above it, swinging round after it. */
    chase(dt, r, { finish = false } = {}) {
      const b = r.ball;
      const heading = r.spin > 0 ? cam.yaw - Math.PI : r.heading + (r.drift ? r.drift * 0.12 : 0);
      if (!cam.ready) { cam.yaw = heading + Math.PI; cam.y = b.y; cam.ready = true; }
      const want = heading + Math.PI + (finish ? time0() : 0);
      cam.yaw += wrap(want - cam.yaw) * Math.min(1, dt * (finish ? 1.2 : 5.5));
      if (r.out <= 0) cam.y += (b.y - cam.y) * Math.min(1, dt * 6);
      const ahead = 1.1;
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
      stage.target.set(b.x + fx * ahead, cam.y + 0.55, b.z + fz * ahead);
      const v = stage.view;
      v.yaw = v.aim.yaw = cam.yaw;
      v.pitch = v.aim.pitch = finish ? 0.32 : 0.2;
      const zoom = finish ? 0.6 : 0.52 + Math.min(0.08, Math.max(0, Math.hypot(b.vx, b.vz) - TUNING.top) * 0.012);
      v.zoom += (zoom - v.zoom) * Math.min(1, dt * 3);
      v.aim.zoom = v.zoom;
      stage.shake = Math.max(0, (stage.shake ?? 0) - dt * 2);
    },

    resetCamera() { cam.ready = false; },

    dispose() {
      stage.scene.remove(group);
      effects.clear();
    },
  };

  function time0() { return performance.now() / 4000; }
}
