// audio.js — tiny WebAudio sound effects, synthesized, no audio files.
// The context is created lazily on the first user gesture so browsers allow it.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

// One short oscillator blip: frequency slides from `from` to `to` over `seconds`.
function blip(from, to, seconds, type = 'sine', volume = 0.12) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const now = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

export const sfx = {
  key() { blip(660, 990, 0.18, 'sine', 0.14); },
  unlock() { blip(392, 784, 0.35, 'triangle', 0.14); },
  guardHit() { blip(220, 55, 0.4, 'sawtooth', 0.16); },
  step() { blip(180, 140, 0.05, 'square', 0.03); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => blip(f, f, 0.22, 'triangle', 0.14), i * 130);
    });
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => {
      setTimeout(() => blip(f, f * 0.9, 0.25, 'sawtooth', 0.1), i * 150);
    });
  },
  level() { blip(440, 880, 0.3, 'triangle', 0.12); },
};
