import { cloth } from 'madness-classics/characters/person';
import { crewCollar, crop } from './looks.js';

/**
 * Sam: slight, short brown hair pushed forward, wide green eyes, a sage
 * crewneck sweater, blue jeans and white sneakers. Very calm. Says the next
 * lap will be the one that changes everything. Raised a great deal of money
 * for this kart.
 */

const SWEATER = cloth('#7e8e74', '#566250');

export default {
  name: 'sam',
  scale: 1.36,
  b: 0.92,
  shape: { legs: 0.97, girth: 0.88, head: 1.16 },
  skin: '#f0cdb4',
  look: { torso: SWEATER, sleeve: SWEATER, cuff: SWEATER, legs: cloth('#4a6a9a', '#2e4a72'), boot: '#f2f0ec', sole: '#e0ddd6' },
  mats: { torso: 'cloth', sleeve: 'cloth', cuff: 'cloth', legs: 'denim', boot: 'leather' },
  face: { eyeColor: '#5a7a4a', brow: '#4a3420', mood: 0, blush: 0.25 },
  extras(s) {
    crop(s, cloth('#5a3e24', '#36240f'), { top: 1.3, quiff: 0.6, part: -1 });
    crewCollar(s, cloth('#6e7c64', '#4a5444'));
  },
};
