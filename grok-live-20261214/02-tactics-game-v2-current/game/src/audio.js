// audio.js — tiny WebAudio bleeps, no files: move, hit, crit, heal, sunwall
// warning, victory fanfare. Created lazily on first user gesture.

let ctx = null;
function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, delay = 0, slideTo = null) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(440, 0.1, 'sine', 0.05, 0, 620),
  hit: () => tone(180, 0.14, 'square', 0.06, 0, 90),
  crit: () => { tone(880, 0.16, 'square', 0.07); tone(1320, 0.2, 'square', 0.06, 0.07); },
  miss: () => tone(520, 0.12, 'sine', 0.04, 0, 300),
  heal: () => { tone(523, 0.14, 'sine', 0.06); tone(784, 0.18, 'sine', 0.06, 0.09); },
  charge: () => tone(392, 0.22, 'triangle', 0.07, 0, 1046),
  burn: () => tone(140, 0.3, 'sawtooth', 0.05, 0, 60),
  sunwall: () => { tone(196, 0.35, 'sawtooth', 0.06); tone(294, 0.35, 'sawtooth', 0.05, 0.12); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, i * 0.13)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.07, i * 0.15)),
};
