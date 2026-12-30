import { cloth } from 'madness-classics/characters/person';
import { suitFront } from 'madness-classics/characters/wardrobe';
import { curls, specs, stubble } from './looks.js';

/**
 * Dario: a mop of dark brown curls, thin dark glasses, a navy blazer over a
 * pale blue shirt open at the collar, dark trousers and brown shoes. Thinks
 * carefully about every corner before he takes it, then takes it flat out.
 * Has written a very long essay about the racing line.
 */

const BLAZER = cloth('#26324e', '#161e32');
const SKIN = '#e8bea0';
const HAIR = cloth('#3a2818', '#1e140c');

export default {
  name: 'dario',
  scale: 1.42,
  b: 1.0,
  shape: { legs: 1.0, girth: 0.98, head: 1.14 },
  skin: SKIN,
  look: { torso: BLAZER, sleeve: BLAZER, cuff: BLAZER, legs: cloth('#2a2a30', '#18181c'), boot: '#5a3a22', sole: '#1a120c' },
  mats: { torso: 'cloth', sleeve: 'cloth', cuff: 'cloth', legs: 'cloth', boot: 'leather' },
  face: { eyeColor: '#4a3220', brow: '#2a1c10', mood: 0, blush: 0.2 },
  extras(s) {
    curls(s, HAIR, { volume: 1.25, drop: 0.07, front: 0.05, seed: 7 });
    specs(s, { rim: '#2a2a30', size: 0.025 });
    suitFront(s, { shirt: '#b8d0ea', tie: null, lapel: cloth('#202a44', '#121a2c'), low: 0.44 });
    stubble(s, { hair: '#2a1c10', skin: SKIN, amount: 0.22 });
  },
};
