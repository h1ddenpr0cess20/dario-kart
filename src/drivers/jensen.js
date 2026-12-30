import { coat } from 'madness-engine/models/skins';
import { cloth } from 'madness-classics/characters/person';
import { suitFront } from 'madness-classics/characters/wardrobe';
import { crop } from './looks.js';

/**
 * Jensen: the black leather jacket, always, over a black tee; black jeans,
 * black boots, silver-gray hair swept back. Every kart on the grid runs on
 * his chips, and he would like you to know the more you buy, the more you
 * save.
 */

const LEATHER = coat({ over: '#1e1e22', under: '#0c0c0e', vary: 0.14, freq: 22 });

export default {
  name: 'jensen',
  scale: 1.4,
  b: 1.02,
  shape: { legs: 0.98, girth: 1.02, head: 1.14 },
  skin: '#e2b48e',
  look: { torso: LEATHER, sleeve: LEATHER, cuff: LEATHER, legs: cloth('#1a1a1e', '#0c0c0e'), boot: '#121214', sole: '#0a0a0a' },
  mats: { torso: 'leather', sleeve: 'leather', cuff: 'leather', legs: 'denim', boot: 'leather' },
  face: { eyeColor: '#2a1a10', brow: '#3a3a3a', mood: 1, blush: 0.15 },
  extras(s) {
    crop(s, cloth('#a8a8ac', '#6a6a70'), { top: 1.5, quiff: 0.8, part: 0 });
    suitFront(s, { shirt: '#16161a', tie: null, lapel: LEATHER, low: 0.44 });
  },
};
