// Keyboard and mouse state for VOIDCHART, polled once per frame.
//
// `keys` holds codes currently held down; `pressed` holds one-shot codes
// (fresh keydowns, no auto-repeat) until the game consumes them. Claimed
// codes get their browser default behavior suppressed so the page never
// scrolls or zooms away from the canvas.

export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: false };

const CLAIMED_CODES = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyP', 'KeyR', 'KeyM',
  'ShiftLeft', 'ShiftRight',
  'Digit1', 'Digit2', 'Digit3', 'Digit4',
  'Enter', 'Escape',
]);

export function attachInput(surface) {
  window.addEventListener('keydown', (ev) => {
    if (CLAIMED_CODES.has(ev.code)) ev.preventDefault();
    keys.add(ev.code);
    if (!ev.repeat) pressed.add(ev.code);
  });
  window.addEventListener('keyup', (ev) => {
    keys.delete(ev.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  surface.addEventListener('mousemove', (ev) => {
    const rect = surface.getBoundingClientRect();
    mouse.x = ((ev.clientX - rect.left) * surface.width) / rect.width;
    mouse.y = ((ev.clientY - rect.top) * surface.height) / rect.height;
  });
  surface.addEventListener('mousedown', () => {
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
}

// True while any of the given codes is held.
export function down(...wanted) {
  return wanted.some((code) => keys.has(code));
}

// Consume a one-shot press: true (once) if it happened since last frame.
export function takePressed(wanted) {
  if (!pressed.has(wanted)) return false;
  pressed.delete(wanted);
  return true;
}

export function clearOneShots() {
  pressed.clear();
  mouse.clicked = false;
}
