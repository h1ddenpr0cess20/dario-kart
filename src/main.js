/**
 * Dario Kart: the game. The title over a track turning slowly behind it;
 * then Grand Prix (a cup of four, points after each race) or a single race;
 * an engine class; a driver; and the race: eight karts, three laps, the
 * crates, the drops and the lava. Results after each race, the cup's table
 * after the last.
 */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { CUPS, TRACKS } from './tracks/index.js';
import { ROSTER } from './drivers/index.js';
import { loadDrivers } from './loader.js';
import { createWorld } from './world.js';
import { COUNT, createRace, LAPS, POINTS } from './race/race.js';
import { createRaceView } from './race/view.js';
import { createSound } from './race/sound.js';
import { ITEMS } from './race/items.js';
import { createControls } from './controls.js';
import { createBrain, think } from './race/ai.js';

/** `?autopilot`: the player's kart drives itself (for looking at a race without playing it). */
const AUTOPILOT = new URLSearchParams(location.search).has('autopilot');

/** The engine classes: how fast everyone goes, and how hard the others drive. */
const CLASSES = [
  { id: '7b', name: '7B', sub: 'Easy: a small model, gentle rivals', speed: 0.85, skill: 0.84 },
  { id: '70b', name: '70B', sub: 'Normal: the full field', speed: 1, skill: 0.92 },
  { id: 'frontier', name: 'Frontier', sub: 'Hard: flat out, no mercy', speed: 1.1, skill: 0.985 },
];
const ORD = (n) => `${n}<sup>${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}</sup>`;
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

const host = document.getElementById('game');
const ui = document.getElementById('ui');
const stage = await createStage(host, { label: 'dario-kart', lens: { distance: 8, fov: 62 }, depth: { far: 700 }, fixtures: 6 });
const sound = createSound();
const controls = createControls(ui);

// ——————————————————————————————————————————————————————————— loading

const loading = el(`<div id="loading"><div class="logo">Dario <span>Kart</span></div><div class="meter"><div></div></div><div class="small">Getting the drivers into their karts…</div></div>`);
ui.appendChild(loading);
await loadDrivers({ onProgress: (k) => { loading.querySelector('.meter div').style.width = `${Math.round(k * 100)}%`; } });

// ——————————————————————————————————————————————————————————— state

const game = {
  screen: null,
  world: null, worldId: null,
  race: null, view: null,
  session: null,   // { mode, cup, index, cls, driver, points, results }
  paused: false,
  time: 0,
  menu: null,      // the screen's focusable items and what they do
};
let screenEl = null;

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstChild;
}

function show(node) {
  screenEl?.remove();
  screenEl = node;
  if (node) ui.appendChild(node);
}

/** A screen of things to pick, keyboard and pad driven: `items` are elements, `cols` how many across. */
function focusable(items, { cols = 1, start = 0, back = null } = {}) {
  let i = start;
  const set = (k) => {
    i = (k + items.length) % items.length;
    items.forEach((x, j) => x.el.classList.toggle('focus', j === i));
    items[i].hover?.();
  };
  items.forEach((x, j) => {
    x.el.addEventListener('pointerenter', () => set(j));
    x.el.addEventListener('click', () => { sound.click(); x.on(); });
  });
  set(start);
  game.menu = {
    press(p) {
      if (p === 'down') set(i + cols);
      else if (p === 'up') set(i - cols);
      else if (p === 'right') set(cols > 1 ? i + 1 : i);
      else if (p === 'left') set(cols > 1 ? i - 1 : i);
      else if (p === 'ok') { sound.click(); items[i].on(); return; }
      else if (p === 'back' || p === 'pause') { if (back) { sound.click(); back(); } return; }
      else return;
      sound.click();
    },
  };
}

// ——————————————————————————————————————————————————————————— the world behind the menus

function useWorld(def) {
  if (game.worldId === def.id) return game.world;
  game.view?.dispose(); game.view = null;
  game.race?.items.clear(); game.race = null;
  game.world?.dispose();
  game.world = createWorld(GFX, stage, def);
  game.worldId = def.id;
  return game.world;
}

function orbit(dt) {
  const t = game.world.track;
  game.time += dt;
  stage.target.set(t.cols / 2, 0, t.rows / 2);
  const v = stage.view;
  v.yaw = v.aim.yaw = 0.6 + game.time * 0.05;
  v.pitch = v.aim.pitch = 0.75;
  v.zoom = v.aim.zoom = Math.max(t.cols, t.rows) / 11;
  game.world.update(game.time, undefined, [stage.target.x, 0, stage.target.z]);
}

// ——————————————————————————————————————————————————————————— screens

function title() {
  game.screen = 'title';
  document.body.classList.remove('racing');
  useWorld(TRACKS[Math.floor(Math.random() * TRACKS.length)]);
  sound.music('menu', 132);
  const node = el(`<div class="screen">
    <div class="logo">Dario <span>Kart</span></div>
    <p class="tag">Tech's biggest names. Eight karts. Two cups. No guardrails.</p>
    <div class="blink">PRESS ENTER OR TAP</div>
    <p class="small">Drive: ↑ ↓ ← → or WASD · Drift: Space or Shift · Item: E or X · Pause: Esc · Mute: M<br>Gamepad: A gas, B brake, RB drift, LB / X item</p>
    <p class="small"><a href="./tracks.html">Track viewer</a> · <a href="./preview.html">Driver grid</a></p>
  </div>`);
  node.addEventListener('click', (e) => { if (e.target.tagName !== 'A') { sound.click(); mode(); } });
  show(node);
  game.menu = { press(p) { if (p === 'ok') { sound.click(); mode(); } } };
}

function mode() {
  game.screen = 'mode';
  const s = game.session ?? {};
  let cls = s.cls ?? 1;
  const node = el(`<div class="screen"><h2>Choose a race</h2><div class="menu"></div><p class="hint">←→ change the class · Enter to pick · Esc back</p></div>`);
  const m = node.querySelector('.menu');
  const items = [
    { label: 'Grand Prix', sub: 'A cup of four races, points for each', on: () => cup(cls) },
    { label: 'Single Race', sub: 'Any track, one race', on: () => pickTrack(cls) },
  ].map((x) => ({ ...x, el: m.appendChild(el(`<button class="item">${x.label}<small>${x.sub}</small></button>`)) }));
  const clsEl = m.appendChild(el(`<button class="item"></button>`));
  const paint = () => { clsEl.innerHTML = `Class: ${CLASSES[cls].name}<small>◀ ${CLASSES[cls].sub} ▶</small>`; };
  paint();
  items.push({ el: clsEl, on: () => { cls = (cls + 1) % CLASSES.length; paint(); } });
  show(node);
  focusable(items, { back: title });
  const press = game.menu.press;
  game.menu.press = (p) => {
    if ((p === 'left' || p === 'right') && clsEl.classList.contains('focus')) { cls = (cls + (p === 'right' ? 1 : CLASSES.length - 1)) % CLASSES.length; paint(); sound.click(); return; }
    press(p);
  };
}

function cup(cls) {
  game.screen = 'cup';
  const node = el(`<div class="screen"><h2>Grand Prix</h2><div class="tracks"></div><p class="hint">Enter to pick · Esc back</p></div>`);
  const g = node.querySelector('.tracks');
  g.style.gridTemplateColumns = 'repeat(2, minmax(200px, 320px))';
  const items = CUPS.map((c) => ({
    el: g.appendChild(el(`<div class="card"><div class="swatch" style="background:${c.name === 'Seed Cup' ? '#7cff3a' : '#d97757'}"></div><b>${c.name}</b><i>${c.tracks.length} races · ${c.name === 'Seed Cup' ? 'short circuits' : 'long circuits'}</i><p>${c.tracks.map((t) => t.name).join(' · ')}</p></div>`)),
    on: () => driver({ mode: 'gp', cup: c, index: 0, cls }),
  }));
  show(node);
  focusable(items, { cols: 2, back: mode });
}

function pickTrack(cls) {
  game.screen = 'track';
  const node = el(`<div class="screen"><h2>Pick a track</h2><div class="tracks"></div><p class="hint">Enter to pick · Esc back</p></div>`);
  const g = node.querySelector('.tracks');
  const items = TRACKS.map((t) => ({
    el: g.appendChild(el(`<div class="card"><b>${t.name}</b><i>${t.cup}</i><p>${t.blurb}</p></div>`)),
    on: () => driver({ mode: 'single', track: t, cls }),
  }));
  show(node);
  focusable(items, { cols: 4, back: mode });
}

function driver(session) {
  game.screen = 'driver';
  const node = el(`<div class="screen"><h2>Choose your driver</h2><div class="cards"></div><p class="hint">Arrows to choose · Enter to race · Esc back</p></div>`);
  const g = node.querySelector('.cards');
  const bar = (name, v) => `<div class="bar"><span>${name}</span><div><div style="width:${Math.round(((v - 0.88) / 0.22) * 100)}%"></div></div></div>`;
  const last = ROSTER.findIndex((r) => r.id === game.session?.driver);
  const items = ROSTER.map((r) => ({
    el: g.appendChild(el(`<div class="card"><div class="swatch" style="background:linear-gradient(90deg, ${r.kart.body}, ${r.kart.trim})"></div>
      <b>${r.name}</b><i>${r.title}</i><p>${r.line}</p>${bar('Speed', r.speed)}${bar('Accel', r.accel)}${bar('Grip', r.grip)}${bar('Weight', r.weight)}</div>`)),
    on: () => {
      game.session = { ...session, driver: r.id, points: new Map(ROSTER.map((x) => [x.id, 0])) };
      startRace();
    },
  }));
  show(node);
  focusable(items, { cols: 4, start: Math.max(0, last), back: session.mode === 'gp' ? () => cup(session.cls) : () => pickTrack(session.cls) });
}

// ——————————————————————————————————————————————————————————— the race

let hud = null;

function currentTrack() {
  const s = game.session;
  return s.mode === 'gp' ? s.cup.tracks[s.index] : s.track;
}

function startRace() {
  const s = game.session;
  const def = currentTrack();
  const cls = CLASSES[s.cls];
  show(el(`<div class="screen"><h2>${def.name}</h2><p class="tag">${s.mode === 'gp' ? `${s.cup.name} · Race ${s.index + 1} of ${s.cup.tracks.length}` : def.cup}</p><p class="small">${def.blurb}</p></div>`));
  game.screen = 'loading';
  game.menu = null;
  // A frame for the title card to show before the track is built.
  setTimeout(() => {
    game.worldId = null;
    const world = useWorld(def);
    for (const c of world.dressing.crates) c.ready = 0;
    // The player, then the rest in a shuffled order (the player starts at the back).
    const others = ROSTER.filter((r) => r.id !== s.driver);
    const field = [ROSTER.find((r) => r.id === s.driver), ...others].map((r, i) => ({
      id: r.id, ai: i > 0,
      stats: { speed: r.speed * cls.speed, accel: r.accel, grip: r.grip, weight: r.weight },
      skill: cls.skill - (i > 0 ? ((i * 37) % 7) * 0.012 : 0),
    }));
    game.race = createRace({ track: world.track, machinery: world.machinery, crates: world.dressing.crates, field, GFX, scene: stage.scene, seed: (s.index ?? 0) + 1 });
    game.view = createRaceView(GFX, stage, game.race, ROSTER);
    game.view.resetCamera();
    game.paused = false;
    game.lastCount = null;
    game.doneAt = null;
    buildHud();
    show(null);
    game.screen = 'race';
    document.body.classList.add('racing');
    controls.flush();
    sound.music(def.id, def.music?.tempo ?? 128);
  }, 30);
}

function buildHud() {
  hud?.root.remove();
  const root = el(`<div id="hud">
    <div class="lap"></div><div class="place"></div>
    <div class="itembox"></div><div class="itemname"></div>
    <div class="order"></div><div class="banner"></div><div class="speed"></div>
    <canvas width="380" height="380"></canvas><div class="flash"></div></div>`);
  ui.insertBefore(root, ui.firstChild);
  const q = (c) => root.querySelector(c);
  const track = game.race.track;
  // The minimap: the line, scaled into the canvas.
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of track.samples) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const span = Math.max(x1 - x0, z1 - z0), k = 340 / span, ox = (380 - (x1 - x0) * k) / 2, oz = (380 - (z1 - z0) * k) / 2;
  const mapX = (x) => ox + (x - x0) * k, mapZ = (z) => oz + (z - z0) * k;
  const base = document.createElement('canvas');
  base.width = base.height = 380;
  const bg = base.getContext('2d');
  bg.lineJoin = bg.lineCap = 'round';
  const path = () => { bg.beginPath(); track.samples.forEach((p, i) => (i ? bg.lineTo(mapX(p.x), mapZ(p.z)) : bg.moveTo(mapX(p.x), mapZ(p.z)))); bg.closePath(); };
  path(); bg.strokeStyle = 'rgba(0,0,0,0.55)'; bg.lineWidth = 22; bg.stroke();
  path(); bg.strokeStyle = 'rgba(255,255,255,0.85)'; bg.lineWidth = 12; bg.stroke();
  for (const sec of track.sections) if (sec.gap) {
    bg.beginPath();
    for (let s = sec.s0; s <= sec.s1; s += 0.5) { const f = track.frame(s); s === sec.s0 ? bg.moveTo(mapX(f.x), mapZ(f.z)) : bg.lineTo(mapX(f.x), mapZ(f.z)); }
    bg.strokeStyle = '#ff5a2a'; bg.lineWidth = 12; bg.stroke();
  }
  const start = track.frame(0);
  bg.fillStyle = '#000'; bg.fillRect(mapX(start.x) - 8, mapZ(start.z) - 8, 16, 16);
  bg.fillStyle = '#fff'; bg.fillRect(mapX(start.x) - 8, mapZ(start.z) - 8, 8, 8); bg.fillRect(mapX(start.x), mapZ(start.z), 8, 8);
  const cv = q('canvas'), ctx = cv.getContext('2d');
  hud = {
    root, lap: q('.lap'), place: q('.place'), item: q('.itembox'), itemName: q('.itemname'), order: q('.order'), banner: q('.banner'), speed: q('.speed'), flash: q('.flash'),
    bannerUntil: 0, rollTick: 0,
    say(html, seconds = 1.6) { this.banner.innerHTML = html; this.banner.style.opacity = 1; this.bannerUntil = game.race.time + seconds; },
    map(racers, player) {
      ctx.clearRect(0, 0, 380, 380);
      ctx.drawImage(base, 0, 0);
      for (const r of [...racers].sort((a) => (a === player ? 1 : -1))) {
        const who = ROSTER.find((x) => x.id === r.id);
        ctx.beginPath();
        ctx.arc(mapX(r.ball.x), mapZ(r.ball.z), r === player ? 13 : 9, 0, Math.PI * 2);
        ctx.fillStyle = who.kart.body; ctx.fill();
        ctx.lineWidth = r === player ? 5 : 3; ctx.strokeStyle = r === player ? '#fff' : '#000'; ctx.stroke();
      }
      for (const it of game.race.items.live) {
        ctx.beginPath(); ctx.arc(mapX(it.x), mapZ(it.z), 5, 0, Math.PI * 2);
        ctx.fillStyle = ITEMS[it.kind].color; ctx.fill();
      }
    },
  };
}

function raceFrame(dt) {
  const { race, view, world } = game;
  const player = race.player;
  let input = game.paused ? { throttle: 0, steer: 0, drift: false, item: false } : controls.read();
  if (AUTOPILOT && !game.paused) {
    player.brain ??= createBrain(5, 1);
    const c = think(player, player.brain, race.track, { dt, others: race.racers });
    input = { ...c, throttle: race.phase === 'count' ? 0 : c.throttle, item: c.useItem };
  }
  if (!game.paused) race.step(dt, input);

  // The count.
  if (race.phase === 'count') {
    const left = COUNT - race.time;
    const n = left <= 3 ? Math.ceil(left) : null;
    if (n !== game.lastCount && n != null) { hud.say(`<span style="color:${['', '#7cff3a', '#ffe14a', '#ff5a2a'][n]}">${n}</span>`, 1); sound.beep(false); }
    game.lastCount = n;
  }

  // What happened, to be heard and seen.
  for (const e of race.events) {
    if (e.type === 'go') { hud.say('<span style="color:#7cff3a">GO!</span>', 1); sound.beep(true); }
    else if (e.type === 'crate') { view.burst(e.x, e.y, e.z, '#c8a8ff', { count: 10 }); if (e.by === player) sound.crate(); }
    else if (e.type === 'use' && e.item === 'bolt') {
      if (e.by !== player && player.shrink > 0) { hud.flash.style.opacity = 0.5; setTimeout(() => { hud.flash.style.opacity = 0; }, 180); hud.say(`<span style="color:#c23aff">RATE LIMITED</span><small>${nameOf(e.by)} throttled the field</small>`, 1.6); }
      sound.hit();
    } else if (e.type === 'struck') {
      view.burst(e.who.ball.x, e.who.ball.y + 0.3, e.who.ball.z, ITEMS[e.item].color, { count: 18, speed: 4 });
      if (e.who === player) hud.say(`<small>${ITEMS[e.item].name}!</small>`, 1);
    }
  }
  race.events.length = 0;
  for (const r of race.racers) {
    const me = r === player;
    const b = r.ball;
    for (const e of r.events) {
      if (e.type === 'squash') { view.burst(b.x, b.y, b.z, '#d8d0c0', { count: 12, up: 1.5 }); if (me) { sound.squash(); stage.shake = 0.25; } }
      else if (e.type === 'lava') { view.burst(b.x, b.y, b.z, '#ff6a1a', { count: 24, up: 5 }); if (me) { sound.fire(); hud.say('<small>Too hot!</small>', 1); } }
      else if (e.type === 'fall') { if (me) { sound.fall(); hud.say('<small>Into the void…</small>', 1); } }
      else if (e.type === 'hit') { view.burst(b.x, b.y + 0.5, b.z, '#ffe14a', { count: 10, up: 3 }); if (me) { sound.hit(); stage.shake = 0.2; } }
      if (!me) continue;
      if (e.type === 'boost') sound.boost();
      else if (e.type === 'spark') sound.spark(e.level);
      else if (e.type === 'hop') sound.hop();
      else if (e.type === 'bump' || e.type === 'bumper') { sound.bump(Math.min(1, (e.impact ?? 8) / 12)); stage.shake = Math.max(stage.shake ?? 0, 0.12); }
      else if (e.type === 'item') sound.got();
      else if (e.type === 'lap') { const final = e.lap === race.laps; hud.say(final ? '<span style="color:#ff5a2a">FINAL LAP</span>' : `LAP ${e.lap}`, 1.8); sound.lap(final); }
      else if (e.type === 'finish') { hud.say(`FINISH!<small>${ORD(e.place)}</small>`, 4); sound.finish(e.place); }
      else if (e.type === 'back') view.ring(b.x, b.y - b.r, b.z, '#ffffff');
    }
    r.events.length = 0;
  }

  world.update(race.time, undefined, [player.ball.x, player.ball.y, player.ball.z]);
  race.items.update(race.time);
  view.update(dt, race.time);
  view.chase(dt, player, { finish: player.finished != null });
  sound.drive({ speed: Math.hypot(player.ball.vx, player.ball.vz), throttle: Math.max(0, input.throttle), drift: player.drift ? 1 : 0, boost: player.boost > 0, on: race.phase !== 'done' && player.out <= 0 });

  // The heads-up display.
  const lap = Math.max(1, Math.min(race.laps, player.lap));
  hud.lap.innerHTML = `LAP ${lap}/${race.laps}<small>${fmt(player.finished ?? race.clock)}</small>`;
  hud.place.innerHTML = ORD(player.place);
  const it = player.item;
  if (player.rolling > 0) {
    hud.rollTick -= dt;
    if (hud.rollTick <= 0) {
      hud.rollTick = 0.07;
      const keys = Object.keys(ITEMS), k = keys[Math.floor(Math.random() * keys.length)];
      hud.item.textContent = ITEMS[k].glyph; hud.item.style.color = ITEMS[k].color;
      hud.itemName.textContent = '';
      sound.roll();
    }
  } else {
    hud.item.textContent = it ? ITEMS[it].glyph : '';
    hud.item.style.color = it ? ITEMS[it].color : '#fff';
    hud.itemName.textContent = it ? ITEMS[it].name : '';
  }
  hud.order.innerHTML = race.standings().map((r, i) => {
    const who = ROSTER.find((x) => x.id === r.id);
    return `<div class="${r === player ? 'me' : ''}" style="border-color:${who.kart.body}">${i + 1}. ${who.name}</div>`;
  }).join('');
  hud.speed.textContent = `${Math.round(Math.hypot(player.ball.vx, player.ball.vz) * 5.4)} km/h`;
  if (race.time > hud.bannerUntil) hud.banner.style.opacity = 0;
  hud.map(race.racers, player);

  if (race.phase === 'done') {
    game.doneAt ??= race.time;
    if (race.time - game.doneAt > 2.5 && game.screen === 'race') results();
  }
}

const nameOf = (r) => ROSTER.find((x) => x.id === r.id).name;

function pause(on) {
  if (game.screen !== 'race' && game.screen !== 'paused') return;
  game.paused = on;
  if (on) {
    game.screen = 'paused';
    sound.quiet();
    const node = el(`<div class="screen"><h2>Paused</h2><div class="menu"></div></div>`);
    const m = node.querySelector('.menu');
    const items = [
      { label: 'Resume', on: () => pause(false) },
      { label: 'Restart race', on: () => { endRace(); startRace(); } },
      { label: 'Quit to title', on: () => { endRace(); title(); } },
    ].map((x) => ({ ...x, el: m.appendChild(el(`<button class="item">${x.label}</button>`)) }));
    show(node);
    focusable(items, { back: () => pause(false) });
  } else {
    show(null);
    game.screen = 'race';
    game.menu = null;
    controls.flush();
  }
}

function endRace() {
  sound.quiet();
  hud?.root.remove(); hud = null;
  game.view?.dispose(); game.view = null;
  game.race?.items.clear(); game.race = null;
  document.body.classList.remove('racing');
}

function results() {
  const s = game.session, race = game.race;
  game.screen = 'results';
  sound.quiet();
  const order = [...race.finishers];
  const gp = s.mode === 'gp';
  if (gp) order.forEach((r, i) => s.points.set(r.id, s.points.get(r.id) + POINTS[i]));
  const rows = order.map((r, i) => {
    const who = ROSTER.find((x) => x.id === r.id);
    return `<tr class="${r === race.player ? 'me' : ''}"><td class="n">${i + 1}</td><td><span class="dot" style="background:${who.kart.body}"></span>${who.name}</td><td class="t">${fmt(r.finished)}</td>${gp ? `<td class="p">+${POINTS[i]}</td>` : ''}</tr>`;
  }).join('');
  const place = order.indexOf(race.player) + 1;
  const last = gp && s.index === s.cup.tracks.length - 1;
  const node = el(`<div class="screen"><h2>${currentTrack().name}</h2><p class="tag">You finished ${ORD(place)}</p><table class="results">${rows}</table><div class="menu"></div></div>`);
  const m = node.querySelector('.menu');
  const items = (gp
    ? [{ label: last ? 'Cup standings' : 'Next race', on: () => { endRace(); if (last) standings(); else { s.index++; startRace(); } } }]
    : [{ label: 'Race again', on: () => { endRace(); startRace(); } }, { label: 'Pick another track', on: () => { endRace(); pickTrack(s.cls); } }]
  ).concat([{ label: 'Quit to title', on: () => { endRace(); title(); } }])
    .map((x) => ({ ...x, el: m.appendChild(el(`<button class="item">${x.label}</button>`)) }));
  show(node);
  focusable(items);
}

function standings() {
  const s = game.session;
  game.screen = 'standings';
  const table = [...s.points].sort((a, b) => b[1] - a[1]);
  const place = table.findIndex(([id]) => id === s.driver) + 1;
  const rows = table.map(([id, pts], i) => {
    const who = ROSTER.find((x) => x.id === id);
    return `<tr class="${id === s.driver ? 'me' : ''}"><td class="n">${i + 1}</td><td><span class="dot" style="background:${who.kart.body}"></span>${who.name}</td><td class="p">${pts} pts</td></tr>`;
  }).join('');
  const trophy = place === 1 ? '🏆' : place === 2 ? '🥈' : place === 3 ? '🥉' : '';
  const node = el(`<div class="screen"><div class="trophy">${trophy}</div><h2>${s.cup.name}: ${ORD(place)}</h2><p class="tag">${place === 1 ? 'Champion. The scaling laws held.' : place <= 3 ? 'On the podium.' : 'More compute next time.'}</p><table class="results">${rows}</table><div class="menu"></div></div>`);
  const m = node.querySelector('.menu');
  const items = [
    { label: 'Race the cup again', on: () => { s.index = 0; s.points = new Map(ROSTER.map((x) => [x.id, 0])); startRace(); } },
    { label: 'Quit to title', on: () => title() },
  ].map((x) => ({ ...x, el: m.appendChild(el(`<button class="item">${x.label}</button>`)) }));
  show(node);
  focusable(items);
}

// ——————————————————————————————————————————————————————————— the loop

loading.remove();
title();
stage.run((dt) => {
  for (const p of controls.presses()) {
    if (p === 'mute') { sound.toggleMute(); continue; }
    if (game.screen === 'race' && p === 'pause') { pause(true); continue; }
    if (game.screen === 'race') continue;
    game.menu?.press(p);
  }
  if ((game.screen === 'race' || game.screen === 'paused' || game.screen === 'results') && game.race) raceFrame(dt);
  else if (game.world) orbit(dt);
});
globalThis.kart = { game, stage, ready: true };
