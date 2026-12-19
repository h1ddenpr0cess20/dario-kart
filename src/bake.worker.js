import { serveBakes } from 'madness-engine/models/bake';
import { PEOPLE } from './drivers/index.js';

// Sculpts a driver off the main thread, when there is no baked file for them.
serveBakes(PEOPLE);
