// Synthesized WebAudio sound effects for VOIDCHART — no audio assets at all.
//
// Two primitives: `blip` (an oscillator note with an exponential decay) and
// `hiss` (a burst of filtered noise). The `sfx` table composes them. If the
// browser has no AudioContext, or initAudio was never called, everything is
// a silent no-op.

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

function blip(pitch, length, wave, level, glideTo) {
  if (!actx) return;
  const start = actx.currentTime;
  const osc = actx.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(pitch, start);
  if (glideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), start + length);
  }
  const envelope = actx.createGain();
  envelope.gain.setValueAtTime(level, start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(envelope);
  envelope.connect(masterBus);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

function hiss(length, level, cutoff) {
  if (!actx) return;
  const sampleCount = Math.max(1, Math.floor(actx.sampleRate * length));
  const buffer = actx.createBuffer(1, sampleCount, actx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }
  const source = actx.createBufferSource();
  source.buffer = buffer;
  const filter = actx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const envelope = actx.createGain();
  envelope.gain.setValueAtTime(level, actx.currentTime);
  envelope.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + length);
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(masterBus);
  source.start(actx.currentTime);
}

function later(fn, ms) {
  setTimeout(fn, ms);
}

// Play a little run of notes, each delayed by its index.
function arpeggio(notes, stepMs, length, wave, level) {
  notes.forEach((note, idx) => {
    later(() => blip(note, length, wave, level), idx * stepMs);
  });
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
    arpeggio([523, 659, 784, 1046], 110, 0.28, 'sine', 0.2);
  },
  upgrade() {
    blip(440, 0.12, 'triangle', 0.2, 880);
  },
  deny() {
    blip(180, 0.18, 'square', 0.14, 140);
  },
  win() {
    arpeggio([392, 523, 659, 784, 1046], 140, 0.4, 'triangle', 0.22);
  },
  lose() {
    blip(330, 0.8, 'sawtooth', 0.2, 55);
  },
};
