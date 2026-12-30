import { cloth } from 'madness-classics/characters/person';
import { chain, crewCollar, curls } from './looks.js';

/**
 * Zuck: tight light-brown curls, a gray tee, a gold chain, jeans and gray
 * sneakers. Does jiu-jitsu now. Is building a much bigger kart in a bunker
 * somewhere; this one is only for the metaverse qualifiers.
 */

const TEE = cloth('#8a8c90', '#5e6064');

export default {
  name: 'zuck',
  scale: 1.36,
  b: 0.98,
  shape: { legs: 0.96, girth: 1.0, head: 1.16 },
  skin: '#f2d2bc',
  look: { torso: TEE, sleeve: TEE, cuff: 'skin', legs: cloth('#3a4e72', '#24324e'), boot: '#9a9ca2', sole: '#f0f0ec' },
  mats: { torso: 'cloth', sleeve: 'cloth', cuff: 'skin', legs: 'denim', boot: 'leather' },
  face: { eyeColor: '#4a6a8a', brow: '#6a4a2a', mood: 1, blush: 0.3 },
  extras(s) {
    curls(s, cloth('#7a5a38', '#4a321c'), { volume: 0.7, drop: 0.03, front: 0.06, seed: 21 });
    crewCollar(s, TEE);
    chain(s, { color: '#e8c050' });
  },
};
