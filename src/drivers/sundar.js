import { cloth } from 'madness-classics/characters/person';
import { crop, quarterZip, specs } from './looks.js';

/**
 * Sundar: short black hair going gray at the sides, thin glasses, a navy
 * quarter-zip, gray trousers, brown shoes. Unfailingly polite on the track.
 * Will search for a faster line and show you ten of them.
 */

const ZIP = cloth('#2a3a5e', '#1a2440');

export default {
  name: 'sundar',
  scale: 1.4,
  b: 0.98,
  shape: { legs: 1.0, girth: 0.96, head: 1.14 },
  skin: '#b07a52',
  look: { torso: ZIP, sleeve: ZIP, cuff: ZIP, legs: cloth('#6a6a70', '#46464c'), boot: '#4a2e1a', sole: '#1a120c' },
  mats: { torso: 'cloth', sleeve: 'cloth', cuff: 'cloth', legs: 'cloth', boot: 'leather' },
  face: { eyeColor: '#2a1a10', brow: '#1a1410', mood: 0, blush: 0.15 },
  extras(s) {
    crop(s, cloth('#2a2a2c', '#141416'), { top: 0.9, part: 1, recede: 0.5 });
    specs(s, { rim: '#3a3a40', size: 0.024 });
    quarterZip(s, ZIP);
  },
};
