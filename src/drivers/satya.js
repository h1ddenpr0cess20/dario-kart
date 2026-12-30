import { cloth } from 'madness-classics/characters/person';
import { crop, quarterZip, specs, stubble } from './looks.js';

/**
 * Satya: bald on top, the sides cut close and gray, rimless glasses, a gray
 * beard kept short, a charcoal quarter-zip over a white collar, dark
 * trousers. Calm, kind, and has quietly bought a stake in every other kart
 * on the grid.
 */

const ZIP = cloth('#3a3e46', '#24272c');
const SKIN = '#a8744e';

export default {
  name: 'satya',
  scale: 1.4,
  b: 1.0,
  shape: { legs: 0.98, girth: 1.0, head: 1.14 },
  skin: SKIN,
  look: { torso: ZIP, sleeve: ZIP, cuff: ZIP, legs: cloth('#26262c', '#141418'), boot: '#2a1c12', sole: '#0e0a08' },
  mats: { torso: 'cloth', sleeve: 'cloth', cuff: 'cloth', legs: 'cloth', boot: 'leather' },
  face: { eyeColor: '#2a1a10', brow: '#5a5a5a', mood: 0, blush: 0.12 },
  extras(s) {
    crop(s, cloth('#7a7a7c', '#4a4a4c'), { bald: 1 });
    specs(s, { rim: '#c8ccd4', size: 0.025, thin: true });
    quarterZip(s, ZIP, { zip: '#9aa0a8' });
    stubble(s, { hair: '#6a6a6a', skin: SKIN, amount: 0.6 });
  },
};
