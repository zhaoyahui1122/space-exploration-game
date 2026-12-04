// Raw keyboard and pointer state, gathered from DOM events. Keys currently
// held live in `keys` for the game to poll; single presses are queued in
// `pressed` until the game reads and clears them.

export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: false };

// Keys the game claims for itself, so the page never scrolls or zooms.
const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyP', 'KeyR', 'KeyM',
  'ShiftLeft', 'ShiftRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Enter', 'Escape',
]);

export function attachInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    keys.add(event.code);
    if (!event.repeat) pressed.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) * canvas.width) / box.width;
    mouse.y = ((event.clientY - box.top) * canvas.height) / box.height;
  });
  canvas.addEventListener('mousedown', () => { mouse.down = true; mouse.clicked = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });
}

export function down(...codes) {
  return codes.some((code) => keys.has(code));
}

export function takePressed(code) {
  const wasPressed = pressed.has(code);
  if (wasPressed) pressed.delete(code);
  return wasPressed;
}

export function clearOneShots() {
  pressed.clear();
  mouse.clicked = false;
}
