import { cloth } from 'madness-classics/characters/person';
import { crewCollar, crop } from './looks.js';

/**
 * Demis: short dark hair, receding, a dark crewneck over a white collar,
 * dark trousers. A chess prodigy and a games designer before any of this;
 * has already solved this track, and every kart's folding.
 */

const SWEATER = cloth('#3a2e4a', '#241c30');

export default {
  name: 'demis',
  scale: 1.36,
  b: 0.96,
  shape: { legs: 0.96, girth: 0.94, head: 1.16 },
  skin: '#dcae88',
  look: { torso: SWEATER, sleeve: SWEATER, cuff: SWEATER, legs: cloth('#2a2a32', '#18181e'), boot: '#1a1410', sole: '#0a0806' },
  mats: { torso: 'cloth', sleeve: 'cloth', cuff: 'cloth', legs: 'cloth', boot: 'leather' },
  face: { eyeColor: '#3a2a1a', brow: '#1e1610', mood: 1, blush: 0.15 },
  extras(s) {
    crop(s, cloth('#2a2018', '#140e0a'), { top: 0.7, part: 1, recede: 0.9 });
    crewCollar(s, cloth('#f2f0ec', '#d8d6d0'), { y: 0.548, thick: 0.004 });
  },
};
