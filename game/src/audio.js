// All sound effects are synthesised live with WebAudio; no assets are
// fetched, so the game plays fully offline from a few text files.

let actx = null;
let masterBus = null;

export function initAudio() {
  if (actx) return;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  actx = new AudioCtor();
  masterBus = actx.createGain();
  masterBus.gain.value = 0.35;
  masterBus.connect(actx.destination);
}

function later(fn, ms) {
  setTimeout(fn, ms);
}

function blip(pitch, length, wave, level, glideTo) {
  if (!actx) return;
  const startAt = actx.currentTime;
  const oscillator = actx.createOscillator();
  const envelope = actx.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(pitch, startAt);
  if (glideTo) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), startAt + length);
  }
  envelope.gain.setValueAtTime(level, startAt);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + length);
  oscillator.connect(envelope);
  envelope.connect(masterBus);
  oscillator.start(startAt);
  oscillator.stop(startAt + length + 0.02);
}

function hiss(length, level, cutoff) {
  if (!actx) return;
  const startAt = actx.currentTime;
  const sampleCount = Math.max(1, Math.floor(actx.sampleRate * length));
  const noiseBuffer = actx.createBuffer(1, sampleCount, actx.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let n = 0; n < sampleCount; n += 1) {
    channel[n] = (Math.random() * 2 - 1) * (1 - n / sampleCount);
  }
  const player = actx.createBufferSource();
  player.buffer = noiseBuffer;
  const lowpassNode = actx.createBiquadFilter();
  lowpassNode.type = 'lowpass';
  lowpassNode.frequency.value = cutoff;
  const envelope = actx.createGain();
  envelope.gain.setValueAtTime(level, startAt);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + length);
  player.connect(lowpassNode);
  lowpassNode.connect(envelope);
  envelope.connect(masterBus);
  player.start(startAt);
}

export const sfx = {
  blaster() {
    blip(880, 0.12, 'square', 0.12, 220);
  },
  droneHit() {
    blip(300, 0.1, 'sawtooth', 0.14, 90);
  },
  explosion() {
    hiss(0.5, 0.5, 900);
    blip(120, 0.45, 'sine', 0.4, 30);
  },
  hullHit() {
    hiss(0.18, 0.35, 1400);
    blip(90, 0.16, 'sine', 0.3, 45);
  },
  scanPing() {
    blip(1240, 0.35, 'sine', 0.16, 1560);
  },
  scanDone() {
    blip(980, 0.12, 'sine', 0.18);
    later(() => blip(1470, 0.2, 'sine', 0.18), 90);
  },
  pickup() {
    blip(660, 0.1, 'triangle', 0.2);
    later(() => blip(990, 0.16, 'triangle', 0.2), 70);
  },
  relic() {
    [523, 659, 784, 1046].forEach((note, idx) => later(() => blip(note, 0.28, 'sine', 0.2), idx * 110));
  },
  upgrade() {
    blip(440, 0.12, 'triangle', 0.2, 880);
  },
  deny() {
    blip(180, 0.18, 'square', 0.14, 140);
  },
  win() {
    [392, 523, 659, 784, 1046].forEach((note, idx) => later(() => blip(note, 0.4, 'triangle', 0.22), idx * 140));
  },
  lose() {
    blip(330, 0.8, 'sawtooth', 0.2, 55);
  },
};
