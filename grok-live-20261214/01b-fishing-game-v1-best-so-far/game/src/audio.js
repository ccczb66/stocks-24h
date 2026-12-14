// Tiny WebAudio synth: plucks, splashes, boss rumble. No audio files.
'use strict';
const Audio8 = (() => {
  let ctx = null;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  }
  return {
    cast() { tone(520, 0.35, 'sine', 0.05, 180); },
    bite() { tone(880, 0.12, 'square', 0.05); setTimeout(() => tone(1174, 0.14, 'square', 0.05), 110); },
    catchFish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 90)); },
    snap() { tone(300, 0.3, 'sawtooth', 0.07, 60); },
    boss() { tone(55, 1.6, 'sawtooth', 0.12, 38); tone(82, 1.6, 'triangle', 0.1, 49); },
    coin() { tone(1568, 0.1, 'square', 0.04); setTimeout(() => tone(2093, 0.18, 'square', 0.04), 70); },
    switchLure(i) { tone(440 + i * 110, 0.15, 'triangle', 0.05); },
  };
})();
