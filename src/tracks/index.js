import { valley } from './valley.js';
import { datacenter } from './datacenter.js';
import { mars } from './mars.js';
import { latent } from './latent.js';
import { foundry } from './foundry.js';
import { moon } from './moon.js';
import { city } from './city.js';
import { singularity } from './singularity.js';

/** The tracks, in the order they are raced. */
export const TRACKS = [valley, datacenter, mars, latent, foundry, moon, city, singularity];

/** The cups: the Seed Cup's four short circuits, then the Scale Cup's four long ones. */
export const CUPS = [
  { name: 'Seed Cup', tracks: [valley, datacenter, mars, latent] },
  { name: 'Scale Cup', tracks: [foundry, moon, city, singularity] },
];
