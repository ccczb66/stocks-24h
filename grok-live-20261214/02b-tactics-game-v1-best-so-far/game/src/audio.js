// audio.js — synthesized WebAudio: bell, splash, steel. No audio files.
(function () {
  'use strict';
  var ctx = null, enabled = true, unlocked = false;
  // Browsers refuse AudioContext before a user gesture; stay silent until then.
  window.addEventListener('pointerdown', function () { unlocked = true; }, { once: true });
  window.addEventListener('keydown', function () { unlocked = true; }, { once: true });

  function ensure() {
    if (!unlocked) return null;
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!enabled || !ensure()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    if (!enabled || !ensure()) return;
    var t = ctx.currentTime;
    var len = Math.floor(ctx.sampleRate * dur);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buffer;
    var filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowpass || 900;
    var g = ctx.createGain(); g.gain.value = gain || 0.15;
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(t);
  }

  var SFX = {
    select: function () { tone(660, 0.07, 'triangle', 0.06); },
    move:   function () { noise(0.16, 0.05, 600); tone(220, 0.12, 'sine', 0.04, 180); },
    hit:    function () { noise(0.14, 0.18, 2400); tone(180, 0.16, 'square', 0.07, 90); },
    crit:   function () { tone(1180, 0.22, 'triangle', 0.14, 1760); noise(0.2, 0.16, 3200); },
    miss:   function () { noise(0.18, 0.07, 3600); },
    heal:   function () { tone(523, 0.25, 'sine', 0.09); setTimeout(function () { tone(784, 0.3, 'sine', 0.09); }, 90); },
    death:  function () { tone(392, 0.5, 'sine', 0.12, 98); noise(0.4, 0.1, 500); },
    bell:   function () { tone(196, 1.1, 'sine', 0.16); tone(294, 0.9, 'sine', 0.07); tone(587, 0.6, 'sine', 0.04); },
    tide:   function () { noise(0.9, 0.14, 420); tone(98, 0.9, 'sine', 0.1, 65); },
    win:    function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.4, 'triangle', 0.12); }, i * 130); }); },
    lose:   function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.45, 'sine', 0.11); }, i * 160); }); }
  };

  window.TB = window.TB || {};
  window.TB.audio = {
    play: function (name) { if (SFX[name]) SFX[name](); },
    toggle: function () { enabled = !enabled; return enabled; },
    isEnabled: function () { return enabled; }
  };
})();
