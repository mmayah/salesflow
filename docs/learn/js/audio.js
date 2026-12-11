/* أصوات مولّدة بـWeb Audio — مفيش ملفات صوت خارجية */
(function () {
  var ctx = null;
  function ac() {
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      if (!ctx) ctx = new C();
      if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) {} }
      return ctx;
    } catch (e) { return null; }
  }
  function muted() { return !!(window.Store && window.Store.get().muted); }
  function tone(freq, startAt, dur, type, vol) {
    try { toneInner(freq, startAt, dur, type, vol); } catch (e) {}
  }
  function toneInner(freq, startAt, dur, type, vol) {
    var c = ac(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    var t0 = c.currentTime + (startAt || 0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.18, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  var musicTimer = null, musicIdx = 0;
  var MELODY = [392, 523.25, 440, 349.23, 392, 587.33, 523.25, 440];
  function musicTick() {
    if (muted() || document.hidden) return;
    var n = MELODY[musicIdx % MELODY.length];
    tone(n, 0, 2.6, 'sine', 0.028);
    tone(n * 1.5, 0.9, 2.0, 'sine', 0.016);
    musicIdx++;
  }
  window.Snd = {
    unlock: function () { ac(); if (!muted() && !musicTimer) { musicTick(); musicTimer = setInterval(musicTick, 2800); } },
    music: {
      start: function () { ac(); if (!musicTimer) { musicTick(); musicTimer = setInterval(musicTick, 2800); } },
      stop: function () { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } },
      on: function () { return !!musicTimer && !muted(); }
    },
    click: function () { if (muted()) return; tone(520, 0, 0.07, 'triangle', 0.12); },
    correct: function () {
      if (muted()) return;
      tone(660, 0, 0.12, 'sine', 0.16); tone(880, 0.1, 0.16, 'sine', 0.16); tone(1180, 0.22, 0.22, 'sine', 0.13);
    },
    wrong: function () {
      if (muted()) return;
      tone(220, 0, 0.18, 'sawtooth', 0.1); tone(160, 0.14, 0.24, 'sawtooth', 0.1);
    },
    coin: function () { if (muted()) return; tone(1040, 0, 0.06, 'square', 0.09); tone(1400, 0.05, 0.09, 'square', 0.08); },
    win: function () {
      if (muted()) return;
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, i * 0.12, 0.3, 'triangle', 0.15); });
    },
    star: function (i) { if (muted()) return; tone(880 + i * 220, i * 0.16, 0.22, 'sine', 0.14); },
    stageOpen: function () {
      if (muted()) return;
      [523, 698, 880, 1174].forEach(function (f, i) { tone(f, i * 0.09, 0.26, 'triangle', 0.14); });
    },
    levelUp: function () { if (muted()) return; tone(784, 0, 0.1, 'sine', 0.12); tone(1046, 0.09, 0.16, 'sine', 0.12); }
  };
})();
