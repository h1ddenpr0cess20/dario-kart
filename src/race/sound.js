import { createAudio } from 'madness-classics/audio';
import { createBand, THEMES } from 'madness-classics/music/band.rocknroller-iii';

/**
 * The sound, all made on the spot: the player's engine (a buzzing two-stroke
 * that climbs with the speed), the tires squealing in a drift, and a sound
 * for everything that happens in a race; and a band for every track, from
 * Rock 'n' Roller's world tour.
 */

/** Which of the world tour's songs each track races to. */
const SONG = {
  menu: 'worldtour', valley: 'sydney', datacenter: 'tokyo', mars: 'egypt', latent: 'paris',
  foundry: 'london', moon: 'alps', city: 'rio', singularity: 'finale',
};

export function createSound() {
  let band = null, engine = null, buzz = null, skid = null, playing = null;
  const audio = createAudio({ storageKey: 'dario-kart.muted', glue: true, volume: { music: 0.55, sfx: 0.9 } });
  audio.onWake((a) => { band = createBand(a.ctx, a.music, a.noise); });
  const wake = () => audio.wake();
  addEventListener('pointerdown', wake);
  addEventListener('keydown', wake);

  const sound = {
    audio,
    get muted() { return audio.muted; },
    toggleMute: () => audio.toggleMute(),

    music(id, tempo) {
      audio.onWake(() => {
        const song = SONG[id] ?? 'worldtour';
        if (playing === song) return;
        playing = song;
        band?.start(THEMES[song], tempo ?? 128);
      });
    },
    stopMusic() { band?.stop(); playing = null; },

    /** The player's engine and tires, once a frame. */
    drive({ speed = 0, throttle = 0, drift = 0, boost = false, on = true }) {
      if (!audio.ctx) return;
      if (!engine) {
        engine = audio.loop({ source: 'sawtooth', freq: 60, filters: [{ type: 'lowpass', freq: 900, q: 2 }] });
        buzz = audio.loop({ source: 'square', freq: 120, filters: [{ type: 'bandpass', freq: 1400, q: 3 }] });
        skid = audio.loop({ source: 'noise', filters: [{ type: 'bandpass', freq: 2600, q: 6 }] });
      }
      const k = Math.min(1.5, Math.abs(speed) / 13.5);
      const f = 55 + k * 95 + (boost ? 25 : 0) + throttle * 8;
      engine.set({ freq: f, gain: on ? 0.09 + throttle * 0.05 : 0, filter: 700 + k * 1600 });
      buzz.set({ freq: f * 2.01, gain: on ? 0.02 + k * 0.02 : 0 });
      skid.set({ gain: on && drift ? 0.06 : 0, filter: 2200 + drift * 600 });
    },
    quiet() {
      engine?.set({ gain: 0 }); buzz?.set({ gain: 0 }); skid?.set({ gain: 0 });
    },

    beep(go = false) { audio.tone({ freq: go ? 880 : 440, length: go ? 0.6 : 0.25, type: 'square', gain: 0.18 }); },
    crate() { audio.jingle([84, 88, 91, 96], { step: 0.05, type: 'triangle', gain: 0.16, length: 0.1 }); },
    roll() { audio.tone({ freq: 600 + Math.random() * 600, length: 0.04, type: 'square', gain: 0.05 }); },
    got() { audio.jingle([79, 86], { step: 0.08, type: 'square', gain: 0.14, length: 0.12 }); },
    boost() {
      audio.burst({ length: 0.5, type: 'bandpass', freq: 600, q: 0.8, gain: 0.35, sweep: 2600 });
      audio.tone({ freq: 220, to: 660, length: 0.35, type: 'sawtooth', gain: 0.08 });
    },
    spark(level) { audio.tone({ freq: level === 2 ? 1320 : 990, length: 0.08, type: 'triangle', gain: 0.1 }); },
    hop() { audio.tone({ freq: 300, to: 500, length: 0.08, type: 'triangle', gain: 0.08 }); },
    bump(k = 0.5) {
      audio.burst({ length: 0.08, freq: 500, gain: 0.3 * k });
      audio.tone({ freq: 110, to: 55, length: 0.12, gain: 0.3 * k });
    },
    hit() {
      audio.tone({ freq: 880, to: 110, length: 0.5, type: 'sawtooth', gain: 0.12 });
      audio.burst({ length: 0.2, freq: 1800, gain: 0.25 });
    },
    squash() {
      audio.tone({ freq: 90, to: 40, length: 0.3, gain: 0.5 });
      audio.burst({ length: 0.25, freq: 300, gain: 0.5 });
    },
    fall() { audio.tone({ freq: 700, to: 120, length: 0.9, type: 'triangle', gain: 0.12 }); },
    fire() { audio.burst({ length: 0.25, type: 'bandpass', freq: 1200, gain: 0.3, sweep: 300 }); },
    lap(last = false) { audio.jingle((last ? [72, 76, 79, 84, 79, 84] : [72, 76, 79, 84]), { step: 0.1, type: 'square', gain: 0.12, length: 0.14 }); },
    finish(place) {
      const win = [72, 76, 79, 84, 88, 91, 96], lose = [72, 71, 69, 67, 64];
      audio.jingle((place <= 3 ? win : lose), { step: 0.12, type: 'square', gain: 0.14, length: 0.2 });
    },
    click() { audio.tone({ freq: 660, length: 0.05, type: 'triangle', gain: 0.1 }); },
  };
  return sound;
}
