// Sound effects made with the WebAudio API, synthesised at runtime. With
// no audio assets to load, the game stays a few text files that play
// fully offline.

let audioCtx = null;
let masterGain = null;

export function initAudio() {
  if (audioCtx) return;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  audioCtx = new Ctor();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.35;
  masterGain.connect(audioCtx.destination);
}

function tone(freq, dur, type, gain, slideTo) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
  }
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(amp);
  amp.connect(masterGain);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(dur, gain, lowpass) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const frames = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
  const buffer = audioCtx.createBuffer(1, frames, audioCtx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  }
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = audioCtx.createGain();
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  source.connect(filter);
  filter.connect(amp);
  amp.connect(masterGain);
  source.start(now);
}

export const sfx = {
  blaster() { tone(880, 0.12, 'square', 0.12, 220); },
  droneHit() { tone(300, 0.1, 'sawtooth', 0.14, 90); },
  explosion() { noiseBurst(0.5, 0.5, 900); tone(120, 0.45, 'sine', 0.4, 30); },
  hullHit() { noiseBurst(0.18, 0.35, 1400); tone(90, 0.16, 'sine', 0.3, 45); },
  scanPing() { tone(1240, 0.35, 'sine', 0.16, 1560); },
  scanDone() { tone(980, 0.12, 'sine', 0.18); setTimeout(() => tone(1470, 0.2, 'sine', 0.18), 90); },
  pickup() { tone(660, 0.1, 'triangle', 0.2); setTimeout(() => tone(990, 0.16, 'triangle', 0.2), 70); },
  relic() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'sine', 0.2), i * 110)); },
  upgrade() { tone(440, 0.12, 'triangle', 0.2, 880); },
  deny() { tone(180, 0.18, 'square', 0.14, 140); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.22), i * 140)); },
  lose() { tone(330, 0.8, 'sawtooth', 0.2, 55); },
};
