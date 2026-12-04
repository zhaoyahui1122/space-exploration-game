// Keyboard and pointer state gathered from DOM events. Held keys sit in
// `keys` for the simulation to poll each frame; one-shot presses queue in
// `pressed` until the game reads and clears them.

export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: false };

// Codes the game keeps for itself, keeping the page from scrolling.
const CLAIMED_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyE',
  'KeyF',
  'KeyP',
  'KeyR',
  'KeyM',
  'ShiftLeft',
  'ShiftRight',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Enter',
  'Escape',
]);

export function attachInput(surface) {
  function onKeyDown(ev) {
    if (CLAIMED_CODES.has(ev.code)) ev.preventDefault();
    keys.add(ev.code);
    if (!ev.repeat) pressed.add(ev.code);
  }

  function onKeyUp(ev) {
    keys.delete(ev.code);
  }

  function onBlur() {
    keys.clear();
  }

  function onMouseMove(ev) {
    const rect = surface.getBoundingClientRect();
    mouse.x = ((ev.clientX - rect.left) * surface.width) / rect.width;
    mouse.y = ((ev.clientY - rect.top) * surface.height) / rect.height;
  }

  function onMouseDown() {
    mouse.down = true;
    mouse.clicked = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  surface.addEventListener('mousemove', onMouseMove);
  surface.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
}

export function down(...wanted) {
  for (const code of wanted) {
    if (keys.has(code)) return true;
  }
  return false;
}

export function takePressed(wanted) {
  const hit = pressed.has(wanted);
  if (hit) pressed.delete(wanted);
  return hit;
}

export function clearOneShots() {
  pressed.clear();
  mouse.clicked = false;
}
