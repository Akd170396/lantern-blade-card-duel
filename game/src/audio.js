// audio.js — tiny WebAudio synth: card snaps, lane chimes and win flourishes.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ctx() {
  if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type = 'sine', gain = 0.12) {
  if (muted) return;
  const audio = ctx();
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime + start);
  amp.gain.setValueAtTime(gain, audio.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + length);
  osc.connect(amp).connect(audio.destination);
  osc.start(audio.currentTime + start);
  osc.stop(audio.currentTime + start + length + 0.02);
}

export function playSelect() { tone(660, 0, 0.08, 'triangle', 0.06); }
export function playCardSound() { tone(220, 0, 0.12, 'triangle', 0.14); tone(440, 0.05, 0.14, 'sine', 0.1); }
export function playKeeperSound() { tone(174, 0, 0.18, 'sawtooth', 0.05); tone(233, 0.07, 0.16, 'triangle', 0.08); }
export function playLaneWin() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.11)); }
export function playLaneLose() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.1, 0.24, 'triangle', 0.1)); }
export function playCrown() { [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.1, 0.3, 'sine', 0.12)); }
export function playVictory() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.13, 0.42, 'triangle', 0.13)); }
export function playDefeat() { [440, 415, 349, 262].forEach((f, i) => tone(f, i * 0.18, 0.45, 'sine', 0.12)); }
export function playDenied() { tone(147, 0, 0.14, 'square', 0.05); }
