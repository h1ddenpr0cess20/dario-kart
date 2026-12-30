import { cloth } from 'madness-classics/characters/person';
import { print } from 'madness-classics/characters/wardrobe';
import { crewCollar, crop } from './looks.js';

/**
 * Elon: big, tall, dark hair combed back and up, a black tee that says MARS
 * across the chest, a black jacket, black jeans and boots. Promises the kart
 * will drive itself next year. Has posted about the race, a lot, during it.
 */

const BLACK = cloth('#1c1c20', '#0c0c0e');
const JACKET = cloth('#24242a', '#121216');

export default {
  name: 'elon',
  scale: 1.5,
  b: 1.12,
  shape: { legs: 1.08, girth: 1.12, torso: 1.04, head: 1.1 },
  belly: 0.2,
  skin: '#ecc4a8',
  look: { torso: BLACK, sleeve: JACKET, cuff: JACKET, legs: cloth('#202024', '#101012'), boot: '#16161a', sole: '#0a0a0c' },
  mats: { torso: 'cloth', sleeve: 'leather', cuff: 'leather', legs: 'denim', boot: 'leather' },
  face: { eyeColor: '#4a6a7a', brow: '#3a2a1a', mood: 1, jaw: 1.08, blush: 0.15 },
  extras(s) {
    crop(s, cloth('#4a3420', '#2a1c10'), { top: 1.4, quiff: 1, part: 0, recede: 0.4 });
    crewCollar(s, BLACK);
    print(s, 'MARS', { y: 0.455, size: 0.036, side: 1, color: '#e8e4dc', width: 0.0055 });
  },
};
