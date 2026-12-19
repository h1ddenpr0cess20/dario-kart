import { activePad, readPad } from 'madness-engine/gamepad';

/**
 * The controls, from the keyboard, a gamepad or the screen.
 *
 *   Keyboard   ↑/W gas, ↓/S brake, ←→/AD steer, Space or Shift hop and drift,
 *              E, X or Ctrl the item, Esc or P pause, M mute.
 *   Gamepad    A or RT gas, B or LT brake, the stick or the d-pad to steer,
 *              RB hop and drift, LB, X or Y the item, Start to pause.
 *   Touch      the buttons on the screen; the gas is held for you.
 *
 * `read()` gives the driving ({ throttle, steer, drift, item }), `item` once
 * a press; `presses()` the menu's presses since last asked (up, down, left,
 * right, ok, back, pause, mute).
 */
export function createControls(root) {
  const keys = new Set();
  const presses = [];
  let itemPress = false;
  const touch = { left: false, right: false, drift: false, brake: false, active: false };
  const MENU = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Enter: 'ok', Space: 'ok', Escape: 'pause', KeyP: 'pause', Backspace: 'back', KeyM: 'mute',
  };
  const ITEM = new Set(['KeyE', 'KeyX', 'ControlLeft', 'ControlRight', 'KeyZ']);
  const GAME = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (GAME.has(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (ITEM.has(e.code)) itemPress = true;
    if (MENU[e.code]) presses.push(MENU[e.code]);
    if (e.code === 'Escape' || e.code === 'KeyP') e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // The pad: buttons turned into presses when they go down.
  let padWas = {};
  const PADMAP = { south: 'ok', east: 'back', start: 'pause', up: 'up', down: 'down', left: 'left', right: 'right' };
  let stickWas = { x: 0, y: 0 };
  const readPadNow = () => {
    const pad = readPad(activePad());
    if (!pad.pad) return null;
    const now = {};
    for (const name of [...Object.keys(PADMAP), 'west', 'north', 'lb', 'rb', 'lt', 'rt']) now[name] = pad.held(name);
    for (const [name, press] of Object.entries(PADMAP)) if (now[name] && !padWas[name]) presses.push(press);
    if ((now.west && !padWas.west) || (now.north && !padWas.north) || (now.lb && !padWas.lb)) itemPress = true;
    // The stick flicked for the menus.
    const [sx, sy] = pad.left;
    if (Math.abs(sx) > 0.6 && Math.abs(stickWas.x) <= 0.6) presses.push(sx > 0 ? 'right' : 'left');
    if (Math.abs(sy) > 0.6 && Math.abs(stickWas.y) <= 0.6) presses.push(sy > 0 ? 'up' : 'down');
    stickWas = { x: sx, y: sy };
    padWas = now;
    return { pad, now };
  };

  // The buttons on the screen, for touch.
  const buttons = document.createElement('div');
  buttons.id = 'touch';
  buttons.innerHTML = `
    <div class="pads left"><button data-k="left">◀</button><button data-k="right">▶</button></div>
    <div class="pads right"><button data-k="brake">BRAKE</button><button data-k="drift">DRIFT</button><button data-k="item">ITEM</button></div>`;
  root.appendChild(buttons);
  for (const b of buttons.querySelectorAll('button')) {
    const k = b.dataset.k;
    const on = (e) => { e.preventDefault(); touch.active = true; if (k === 'item') itemPress = true; else touch[k] = true; b.classList.add('on'); };
    const off = (e) => { e.preventDefault(); if (k !== 'item') touch[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('pointerleave', off);
  }
  addEventListener('touchstart', () => { touch.active = true; document.body.classList.add('touching'); }, { once: true, passive: true });

  return {
    read() {
      const p = readPadNow();
      const k = (...codes) => codes.some((c) => keys.has(c));
      let steer = (k('ArrowLeft', 'KeyA') ? 1 : 0) - (k('ArrowRight', 'KeyD') ? 1 : 0);
      let gas = k('ArrowUp', 'KeyW') ? 1 : 0;
      let brake = k('ArrowDown', 'KeyS') ? 1 : 0;
      let drift = k('Space', 'ShiftLeft', 'ShiftRight');
      if (p) {
        const [sx] = p.pad.left;
        if (Math.abs(sx) > 0.05) steer = -sx;
        if (p.now.left) steer = 1;
        if (p.now.right) steer = -1;
        gas = Math.max(gas, p.now.south ? 1 : 0, p.pad.value('rt'));
        brake = Math.max(brake, p.now.east ? 1 : 0, p.pad.value('lt'));
        drift = drift || p.now.rb;
      }
      if (touch.active) {
        if (touch.left) steer = 1;
        if (touch.right) steer = -1;
        if (touch.left && touch.right) steer = 0;
        gas = Math.max(gas, touch.brake ? 0 : 1);
        brake = Math.max(brake, touch.brake ? 1 : 0);
        drift = drift || touch.drift;
      }
      const item = itemPress;
      itemPress = false;
      return { throttle: brake ? -brake : gas, steer, drift, item };
    },
    presses() {
      readPadNow();
      return presses.splice(0, presses.length);
    },
    /** Forget anything held over from a menu. */
    flush() { presses.length = 0; itemPress = false; },
  };
}
