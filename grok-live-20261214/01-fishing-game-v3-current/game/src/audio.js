// Tiny WebAudio synth: splashes, reel clicks, coin chimes, hat-steal sting.
// No audio files, no network. Created lazily on first user gesture.
let ctx = null;
function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
export function sfx(name) {
  switch (name) {
    case 'cast': tone(620, 0.28, 'sine', 0.12, -420); break;
    case 'hook': tone(880, 0.14, 'square', 0.1, 320); tone(1320, 0.2, 'square', 0.08, 0, 0.08); break;
    case 'reel': tone(1500 + Math.random() * 500, 0.04, 'square', 0.035); break;
    case 'pop': tone(520, 0.09, 'triangle', 0.14, 180); break;
    case 'coin': tone(988, 0.1, 'square', 0.09); tone(1319, 0.22, 'square', 0.09, 0, 0.09); break;
    case 'nope': tone(220, 0.22, 'sawtooth', 0.08, -90); break;
    case 'steal': // descending "yoink!"
      tone(1180, 0.16, 'triangle', 0.16, -500);
      tone(760, 0.3, 'triangle', 0.14, -420, 0.13); break;
    case 'fanfare':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.15, 0, i * 0.11));
      break;
  }
}
