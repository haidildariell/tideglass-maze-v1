// Tiny procedural WebAudio blips — no audio files, all synthesized.
let audioContext = null;

function ensureContext() {
  if (!audioContext) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (Ctor) audioContext = new Ctor();
  }
  if (audioContext && audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

export function playTone(frequency, seconds, type = 'sine', gainValue = 0.06, when = 0) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + when;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export function soundStep(muted) { if (!muted) playTone(320, 0.07, 'sine', 0.025); }
export function soundBlocked(muted) { if (!muted) playTone(140, 0.12, 'triangle', 0.05); }
export function soundPearl(muted) {
  if (muted) return;
  playTone(880, 0.14, 'sine', 0.06);
  playTone(1318, 0.2, 'sine', 0.05, 0.09);
}
export function soundAir(muted) { if (!muted) playTone(520, 0.18, 'sine', 0.05); }
export function soundSonar(muted) {
  if (muted) return;
  playTone(1180, 0.35, 'sine', 0.05);
  playTone(590, 0.4, 'sine', 0.035, 0.12);
}
export function soundTide(muted) { if (!muted) playTone(240, 0.25, 'triangle', 0.045); }
export function soundWin(muted) {
  if (muted) return;
  [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.3, 'sine', 0.06, i * 0.13));
}
