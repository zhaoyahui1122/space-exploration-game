// Startup and the frame loop: build a sector from the seed, attach input,
// step the simulation, and handle the title / dock / pause keys that sit
// outside the per-frame update in game.js.

import { newGame, update, startRun, buyUpgrade, refuelAndRepair } from './game.js';
import { draw } from './render.js';
import { attachInput, takePressed, clearOneShots, mouse } from './input.js';
import { initAudio } from './audio.js';
import { shotFromUrl, stageShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { w: window.innerWidth, h: window.innerHeight };
}

let view = fitCanvas();
window.addEventListener('resize', () => { view = fitCanvas(); });

// A ?seed= in the URL pins the sector; otherwise the clock picks one.
const query = new URLSearchParams(location.search);
const seedText = query.get('seed');
const baseSeed = seedText !== null ? hashSeed(`voidchart-${seedText}`) : (Date.now() % 1000000007);
let runCount = 0;
let game = newGame(baseSeed);

const shotName = shotFromUrl();
if (shotName) stageShot(game, shotName);

attachInput(canvas);

function restart() {
  runCount += 1;
  game = newGame(baseSeed + runCount * 7919);
}

function handleMetaKeys() {
  if (game.mode === 'title' && (takePressed('Enter') || takePressed('Space') || mouse.clicked)) {
    initAudio();
    startRun(game);
  }
  if (takePressed('KeyR') && game.mode !== 'title') restart();
  if (takePressed('KeyP') || (takePressed('Escape') && game.mode === 'play')) {
    if (game.mode === 'play') game.paused = !game.paused;
  }
  if (game.mode === 'dock') {
    if (takePressed('Digit1')) game.dockNote = buyUpgrade(game, 'engine');
    if (takePressed('Digit2')) game.dockNote = buyUpgrade(game, 'scanner');
    if (takePressed('Digit3')) game.dockNote = buyUpgrade(game, 'shield');
    if (takePressed('Digit4')) game.dockNote = buyUpgrade(game, 'tanks');
    if (takePressed('KeyF')) game.dockNote = refuelAndRepair(game);
    if (takePressed('Escape') || takePressed('KeyE')) {
      game.mode = 'play';
      game.dockNote = '';
    }
  }
  if ((game.mode === 'win' || game.mode === 'lose') && takePressed('Enter')) restart();
}

let previousStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previousStamp) / 1000);
  previousStamp = now;
  handleMetaKeys();
  update(game, dt);
  draw(ctx, game, view);
  clearOneShots();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
