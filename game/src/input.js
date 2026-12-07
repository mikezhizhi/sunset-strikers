// Sunset Strikers — keyboard + mouse input. The game reads a live key set
// plus edge-triggered "just pressed" actions, so holding a key never
// fires the same action twice and a click can aim a shot at the cursor.

import { KEYS } from './config.js';

const ACTION_KEYS = ['shoot', 'pass', 'pause', 'confirm', 'restart', 'mute'];

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickedAt: null };
  let codeToAction = new Map();
  for (const action of ACTION_KEYS) {
    for (const code of KEYS[action]) codeToAction.set(code, action);
  }

  function isGameKey(code) {
    return (
      codeToAction.has(code) ||
      KEYS.up.includes(code) ||
      KEYS.down.includes(code) ||
      KEYS.left.includes(code) ||
      KEYS.right.includes(code) ||
      KEYS.sprint.includes(code)
    );
  }

  function onKeyDown(e) {
    if (!isGameKey(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      held.add(e.code);
      const action = codeToAction.get(e.code);
      if (action) pressed.add(action);
    }
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onBlur() {
    held.clear();
  }

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }

  function onMouseMove(e) {
    const p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(e) {
    const p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
    mouse.clickedAt = { x: p.x, y: p.y };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function dirFromKeys() {
    let x = 0;
    let y = 0;
    if (KEYS.left.some((c) => held.has(c))) x -= 1;
    if (KEYS.right.some((c) => held.has(c))) x += 1;
    if (KEYS.up.some((c) => held.has(c))) y -= 1;
    if (KEYS.down.some((c) => held.has(c))) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  return {
    /** Unit movement vector from WASD / arrow keys, or {0,0}. */
    moveVector() {
      return dirFromKeys();
    },
    sprinting() {
      return KEYS.sprint.some((c) => held.has(c));
    },
    /** True once, on the frame the action key went down. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** Mouse position in canvas pixels. */
    mousePos() {
      return { x: mouse.x, y: mouse.y };
    },
    /** The click point of the last mousedown, if any, then clears it. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      const at = mouse.clickedAt;
      mouse.clickedAt = null;
      return at;
    },
    hasClick() {
      return mouse.clicked;
    },
    /** Call at the end of each frame: edge triggers live one frame only. */
    endFrame() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
