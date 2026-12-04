// VOIDCHART boot and frame loop — the entry point index.html loads.
//
// Sizes the canvas to the window (capped at 2x device pixel ratio), seeds
// the first run from ?seed= or the clock, optionally stages a screenshot
// scene, then runs the loop: meta keys, simulation step, draw, clear the
// one-shot inputs.

import { newGame, update, startRun, buyUpgrade, refuelAndRepair } from './game.js';
import { draw } from './render.js';
import { attachInput, takePressed, clearOneShots, mouse } from './input.js';
import { initAudio } from './audio.js';
import { shotFromUrl, stageShot } from './shots.js';
import { hashSeed } from './random.js';

const stage = document.getElementById('game');
const pen = stage.getContext('2d');

function sizeStage() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  stage.width = Math.floor(window.innerWidth * dpr);
  stage.height = Math.floor(window.innerHeight * dpr);
  stage.style.width = window.innerWidth + 'px';
  stage.style.height = window.innerHeight + 'px';
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: window.innerWidth, h: window.innerHeight };
}

let viewport = sizeStage();
window.addEventListener('resize', () => {
  viewport = sizeStage();
});

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const rootSeed = seedParam !== null
  ? hashSeed('voidchart-' + seedParam)
  : Date.now() % 1000000007;

let runs = 0;
let state = newGame(rootSeed);

const shot = shotFromUrl();
if (shot) stageShot(state, shot);

attachInput(stage);

function freshRun() {
  runs += 1;
  state = newGame(rootSeed + runs * 7919);
}

// Menu-level keys, checked before the simulation step every frame.
function metaKeys() {
  if (state.mode === 'title' && (takePressed('Enter') || takePressed('Space') || mouse.clicked)) {
    initAudio();
    startRun(state);
  }
  if (takePressed('KeyR') && state.mode !== 'title') freshRun();
  if (takePressed('KeyP') || (takePressed('Escape') && state.mode === 'play')) {
    if (state.mode === 'play') state.paused = !state.paused;
  }
  if (state.mode === 'dock') {
    if (takePressed('Digit1')) state.dockNote = buyUpgrade(state, 'engine');
    if (takePressed('Digit2')) state.dockNote = buyUpgrade(state, 'scanner');
    if (takePressed('Digit3')) state.dockNote = buyUpgrade(state, 'shield');
    if (takePressed('Digit4')) state.dockNote = buyUpgrade(state, 'tanks');
    if (takePressed('KeyF')) state.dockNote = refuelAndRepair(state);
    if (takePressed('Escape') || takePressed('KeyE')) {
      state.mode = 'play';
      state.dockNote = '';
    }
  }
  if ((state.mode === 'win' || state.mode === 'lose') && takePressed('Enter')) freshRun();
}

let lastStamp = performance.now();

function tick(now) {
  const step = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  metaKeys();
  update(state, step);
  draw(pen, state, viewport);
  clearOneShots();
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
