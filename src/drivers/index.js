import dario from './dario.js';
import sam from './sam.js';
import elon from './elon.js';
import zuck from './zuck.js';
import jensen from './jensen.js';
import sundar from './sundar.js';
import satya from './satya.js';
import demis from './demis.js';
import { makeDriver } from './seat.js';

/** How far each throws themselves into a turn. */
const LEAN = { elon: 0.8, jensen: 0.9, sam: 1.1 };

/**
 * The people, made to drive, by name: what the worker and the bake script bake
 * (the bake is their rest pose; driving only poses it) and what the race draws.
 */
export const PEOPLE = Object.fromEntries(Object.entries({ dario, sam, elon, zuck, jensen, sundar, satya, demis })
  .map(([name, opts]) => [name, makeDriver(opts, { lean: LEAN[name] ?? 1 })]));

/** The detail the drivers are baked at: close enough for the chase camera, light enough for eight at once. */
export const DETAIL = 0.5;

/**
 * The grid. Each racer has their person, posed to drive (`model`), a kart of
 * their own (`kart`: its body color, its trim, its shape), a line on the
 * select screen, and how they drive: `speed` (top speed), `accel`, `grip`
 * (how well they hold a corner) and `weight` (who gives way in a shove), each
 * about 1. They add up to about the same for everyone.
 */
export const ROSTER = [
  {
    id: 'dario', name: 'Dario', title: 'The Constitutional Racer',
    line: 'Thinks hard about every corner. Then takes it flat out.',
    model: PEOPLE.dario, kart: { body: '#d97757', trim: '#f4efe6', seat: '#2a1e18', style: 'classic' },
    speed: 1.0, accel: 1.02, grip: 1.04, weight: 0.96,
  },
  {
    id: 'sam', name: 'Sam', title: 'The Scaler',
    line: 'The next lap is the one that changes everything.',
    model: PEOPLE.sam, kart: { body: '#f2f2ee', trim: '#16161a', seat: '#16161a', style: 'sleek' },
    speed: 1.03, accel: 1.0, grip: 0.98, weight: 0.94,
  },
  {
    id: 'elon', name: 'Elon', title: 'The Self-Driver',
    line: 'This kart will drive itself. Next year. Definitely.',
    model: PEOPLE.elon, kart: { body: '#b8bcc4', trim: '#1a1a1e', seat: '#101012', style: 'wedge' },
    speed: 1.07, accel: 0.94, grip: 0.92, weight: 1.12,
  },
  {
    id: 'zuck', name: 'Zuck', title: 'The Metaverse Champ',
    line: 'Move fast and break things. Mostly the other karts.',
    model: PEOPLE.zuck, kart: { body: '#2f6fe0', trim: '#e8eef8', seat: '#16203a', style: 'sleek' },
    speed: 1.01, accel: 1.04, grip: 0.98, weight: 1.0,
  },
  {
    id: 'jensen', name: 'Jensen', title: 'The Leather Jacket',
    line: 'The more you buy, the more you save. On lap times.',
    model: PEOPLE.jensen, kart: { body: '#76b900', trim: '#121214', seat: '#121214', style: 'wedge' },
    speed: 1.04, accel: 1.02, grip: 0.96, weight: 1.02,
  },
  {
    id: 'sundar', name: 'Sundar', title: 'The Searcher',
    line: 'I searched for a faster line. Here are ten of them.',
    model: PEOPLE.sundar, kart: { body: '#ea4335', trim: '#fbbc05', seat: '#1a2a4e', style: 'classic' },
    speed: 0.99, accel: 1.03, grip: 1.04, weight: 0.98,
  },
  {
    id: 'satya', name: 'Satya', title: 'The Partner',
    line: 'Owns a stake in every other kart on the grid.',
    model: PEOPLE.satya, kart: { body: '#00a4ef', trim: '#f4f4f0', seat: '#22262c', style: 'classic' },
    speed: 1.0, accel: 0.98, grip: 1.02, weight: 1.04,
  },
  {
    id: 'demis', name: 'Demis', title: 'The Grandmaster',
    line: 'Has already solved this track. And your kart\u2019s folding.',
    model: PEOPLE.demis, kart: { body: '#7b4ae0', trim: '#e8e0f8', seat: '#1e1630', style: 'sleek' },
    speed: 0.99, accel: 1.01, grip: 1.06, weight: 0.94,
  },
];
