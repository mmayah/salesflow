/* نجّوم المذاكرة — الألعاب الصغيرة */
(function () {
  var S = Store.get();
  var $ = function (id) { return document.getElementById(id); };
  var ar = function (n) { return App.ar(n); };
  var GAMES = [
    { id: 'memory', name: 'لعبة الذاكرة', desc: 'اقلب كرتين متطابقتين وكمّل كل الأزواج', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.6a3.5 3.5 0 0 0-6.4 2A3 3 0 0 0 4.2 9.7a3 3 0 0 0 1 4.4A3 3 0 0 0 8.2 19a3.4 3.4 0 0 0 3.8 1.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 4.6a3.5 3.5 0 0 1 6.4 2 3 3 0 0 1 1.4 3.1 3 3 0 0 1-1 4.4A3 3 0 0 1 15.8 19a3.4 3.4 0 0 1-3.8 1.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>', cost: 30 },
    { id: 'puzzle', name: 'بازل الأرقام', desc: 'حرّك المربعات ورتّب الأرقام من ١ لـ٨', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="13" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="2.8" y="13" width="8.2" height="8.2" rx="1.8"/><circle cx="17.1" cy="17.1" r="4.1"/></svg>', cost: 40 },
    { id: 'math', name: 'حساب سريع', desc: 'جاوب أكبر عدد من العمليات في ٦٠ ثانية', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.6 2.4 5 13.6h5.4L9.4 21.6 19 10.2h-6z"/></svg>', cost: 25 }
  ];
  var timers = {};
  function clearTimer(k) { if (timers[k]) { clearInterval(timers[k]); timers[k] = null; } }

  function render() {
    $('gamesCoins').textContent = ar(S.coins);
    $('gamesList').innerHTML = GAMES.map(function (g) {
      var owned = !!S.games[g.id];
      var can = S.coins >= g.cost;
      return '<div class="game"><span class="gi">' + g.icon + '</span>' +
        '<span class="gt"><b>' + g.name + '</b><span>' + g.desc + '</span></span>' +
        (owned
          ? '<button class="btn primary small" data-play="' + g.id + '">العب</button>'
          : '<button class="btn gold small" data-unlock="' + g.id + '">افتح · ' + ar(g.cost) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7.6v8.8M9.8 9.6h3.5a2 2 0 0 1 0 4H9.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></button>') +
        '</div>';
    }).join('') +
      '<div class="tip" style="margin-top:4px"><b>تكسب عملات منين؟</b> كل إجابة صح في المراحل بتديك ٥ عملات، وخلاص المرحلة بيديك مكافأة.</div>';
    if (window.Arcade) Arcade.render();
  }

  var unlocking = {};
  function unlock(id) {
    var g = GAMES.filter(function (x) { return x.id === id; })[0]; if (!g) return;
    /* الشراء مرة واحدة بس: لو اللعبة مفتوحة مفيش خصم تاني، ولو الضغط اتكرر بسرعة بنتجاهله */
    if (S.games && S.games[id]) { try { App.toast('اللعبة دي مفتوحة خلاص'); } catch (e) {} return; }
    if (unlocking[id]) return;
    if (S.coins < g.cost) {
      try { Snd.wrong(); } catch (e) {}
      /* بدل توست بيختفي: رسالة تقوله ناقص كام عملة ومنين ييجيها وزرار للمراحل */
      try { App.needMore('coins', g.cost, S.coins, g.name); } catch (e) {}
      return;
    }
    unlocking[id] = true;
    try {
      S.coins -= g.cost; S.games[id] = true; Store.save();
    } catch (e) {
      unlocking[id] = false;
      try { App.toast('مش قادر أكمّل الشراء، جرّب تاني'); } catch (e2) {}
      return;
    }
    unlocking[id] = false;
    /* الباقي بعد ما الضغطة تخلص: الصوت والرسم والشارات مش هيقدروا يعلّقوا الواجهة */
    setTimeout(function () {
      try { Snd.coin(); } catch (e) {}
      try { App.renderTopbar(); render(); } catch (e) {}
      try { App.checkBadges(); } catch (e) {}
      try { App.toast('فتحت ' + g.name + '!'); } catch (e) {}
    }, 0);
  }

  function play(id) {
    Snd.click();
    if (id === 'memory') startMemory();
    else if (id === 'puzzle') startPuzzle();
    else startMath();
  }

  /* ---------- ذاكرة ---------- */
  var mem = null;
  function startMemory() {
    App.setGuard('اللعبة', 'memory', { back: 'scr-games', onExit: function () { if (window.Games) Games.stopAll(); } });
    var faces = ['<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7.2c2-2 5.4-1.6 6.4 1.4 1 3-.6 8-2.4 10-1 1-2 .6-2.7.3-.8-.3-1.6-.3-2.4 0-.7.3-1.7.7-2.7-.3-1.8-2-3.4-7-2.4-10C6.6 5.6 10 5.2 12 7.2z"/><path d="M12 7.2c0-2 .8-3.6 2.6-4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>', '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4c3 2.3 4.6 5.5 4.6 9.1L12 16.2l-4.6-4.7c0-3.6 1.6-6.8 4.6-9.1z"/><path d="M8.2 11.8 4.6 15.4l1 3.1 3-1.2M15.8 11.8l3.6 3.6-1 3.1-3-1.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>', '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10.6 4 4l5 3h6l5-3-1 6.6A6.6 6.6 0 0 1 12.4 17h-.8A6.6 6.6 0 0 1 5 10.6z"/><circle cx="9.4" cy="11" r="1.1" style="fill:#fff"/><circle cx="14.6" cy="11" r="1.1" style="fill:#fff"/></svg>', '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg>', '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.8"/><circle cx="12" cy="6" r="3"/><circle cx="12" cy="18" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="12" r="3"/></svg>', '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 6.4l2.6 1.9-1 3.1h-3.2l-1-3.1z"/><path d="M4 13.6l2.6-1.4M20 13.6l-2.6-1.4M8.4 20.4l.6-2.8M15.6 20.4l-.6-2.8" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>'];
    var deck = faces.concat(faces).map(function (f, i) { return { f: f, k: i, open: false, done: false }; });
    for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    mem = { deck: deck, open: [], moves: 0, done: 0, busy: false };
    $('memFoot').innerHTML = '<button class="btn ghost small" id="memReset">من الأول</button>';
    $('memReset').onclick = function () { Snd.click(); startMemory(); };
    App.show('scr-memory');
    drawMemory();
  }
  function drawMemory() {
    $('memMoves').textContent = ar(mem.moves);
    $('memBoard').innerHTML = mem.deck.map(function (c, i) {
      var cls = c.done ? 'mcard done' : (c.open ? 'mcard flip' : 'mcard');
      return '<button class="' + cls + '" data-mem="' + i + '">' + ((c.open || c.done) ? c.f : '') + '</button>';
    }).join('');
  }
  function memClick(i) {
    if (!mem || mem.busy) return;
    var c = mem.deck[i];
    if (!c || c.open || c.done) return;
    c.open = true; mem.open.push(i); Snd.click(); drawMemory();
    if (mem.open.length === 2) {
      mem.moves++; mem.busy = true;
      var a = mem.deck[mem.open[0]], b = mem.deck[mem.open[1]];
      if (a.f === b.f) {
        a.done = b.done = true; mem.done++; mem.open = []; mem.busy = false;
        Snd.correct(); drawMemory();
        if (mem.done === 6) winMemory();
      } else {
        setTimeout(function () {
          a.open = b.open = false; mem.open = []; mem.busy = false; Snd.wrong(); drawMemory();
        }, 700);
      }
    }
  }
  function winMemory() {
    App.clearGuard();
    S.coins += 5; Store.save(); Snd.win(); App.renderTopbar();
    App.openModal('مبروك! <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20.4l3-9.4 6.4 6.4z"/><path d="M13.4 4.4l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/><circle cx="18.4" cy="13.4" r="1.3"/><circle cx="19.6" cy="7.6" r="1"/></svg>', '<p>خلّصت لعبة الذاكرة في <b>' + ar(mem.moves) + '</b> حركة، وكسبت <b>٥ عملات</b>.</p>');
    App.toast('+٥ عملات');
  }

  /* ---------- بازل ---------- */
  var puz = null;
  function startPuzzle() {
    App.setGuard('اللعبة', 'puzzle', { back: 'scr-games', onExit: function () { if (window.Games) Games.stopAll(); } });
    var tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    var empty = 8, moves = 0;
    for (var n = 0; n < 40; n++) {
      var nb = neighbors(empty);
      var pick = nb[Math.floor(Math.random() * nb.length)];
      tiles[empty] = tiles[pick]; tiles[pick] = 0; empty = pick; moves++;
    }
    puz = { tiles: tiles, empty: empty, moves: 0 };
    $('puzFoot').innerHTML = '<button class="btn ghost small" id="puzReset">من الأول</button>';
    $('puzReset').onclick = function () { Snd.click(); startPuzzle(); };
    App.show('scr-puzzle');
    drawPuzzle();
  }
  function neighbors(i) {
    var r = Math.floor(i / 3), c = i % 3, out = [];
    if (r > 0) out.push(i - 3); if (r < 2) out.push(i + 3);
    if (c > 0) out.push(i - 1); if (c < 2) out.push(i + 1);
    return out;
  }
  function drawPuzzle() {
    $('puzMoves').textContent = ar(puz.moves);
    $('puzBoard').innerHTML = puz.tiles.map(function (t, i) {
      return t === 0 ? '<button class="tile empty" data-tile="' + i + '">·</button>'
        : '<button class="tile" data-tile="' + i + '">' + ar(t) + '</button>';
    }).join('');
  }
  function puzClick(i) {
    if (!puz) return;
    if (neighbors(puz.empty).indexOf(i) === -1) return;
    puz.tiles[puz.empty] = puz.tiles[i]; puz.tiles[i] = 0; puz.empty = i; puz.moves++;
    Snd.click(); drawPuzzle();
    var solved = puz.tiles.every(function (t, idx) { return idx === 8 ? t === 0 : t === idx + 1; });
    if (solved) {
      S.coins += 8; Store.save(); Snd.win(); App.renderTopbar();
      App.clearGuard();
      App.openModal('حلّيت البازل! <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="13" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="2.8" y="13" width="8.2" height="8.2" rx="1.8"/><circle cx="17.1" cy="17.1" r="4.1"/></svg>', '<p>خلّصته في <b>' + ar(puz.moves) + '</b> حركة وكسبت <b>٨ عملات</b>.</p>');
      App.toast('+٨ عملات');
      puz = null;
    }
  }

  /* ---------- حساب سريع ---------- */
  var math = null;
  function startMath() {
    App.setGuard('اللعبة', 'math', { back: 'scr-games', onExit: function () { if (window.Games) Games.stopAll(); } });
    math = { score: 0, wrong: 0, left: 60, cur: null };
    $('mathFoot').innerHTML = '<button class="btn ghost small" id="mathReset">من الأول</button>';
    $('mathReset').onclick = function () { Snd.click(); startMath(); };
    App.show('scr-math');
    nextMath();
    clearTimer('math');
    timers.math = setInterval(function () {
      if (!math) { clearTimer('math'); return; }
      var scr = document.getElementById('scr-math');
      if (!scr || !scr.classList.contains('active')) { clearTimer('math'); return; }
      math.left--;
      $('mathTimer').textContent = ar(Math.max(0, math.left));
      if (math.left <= 0) endMath();
    }, 1000);
    $('mathTimer').textContent = ar(math.left);
  }
  function nextMath() {
    if (!math) return;
    var ops = ['+', '-', '×'];
    var op = ops[Math.floor(Math.random() * 3)];
    var a, b, ans;
    if (op === '+') { a = 3 + Math.floor(Math.random() * 47); b = 3 + Math.floor(Math.random() * 47); ans = a + b; }
    else if (op === '-') { a = 20 + Math.floor(Math.random() * 60); b = 2 + Math.floor(Math.random() * (a - 2)); ans = a - b; }
    else { a = 2 + Math.floor(Math.random() * 11); b = 2 + Math.floor(Math.random() * 9); ans = a * b; }
    var opts = [ans];
    var guard = 0;
    while (opts.length < 4 && guard++ < 200) {
      var d = ans + (Math.floor(Math.random() * 9) - 4);
      if (d > 0 && opts.indexOf(d) === -1) opts.push(d);
    }
    var step = 1;
    while (opts.length < 4 && step < 400) { if (opts.indexOf(ans + step) === -1) opts.push(ans + step); step++; }
    for (var i = opts.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = opts[i]; opts[i] = opts[j]; opts[j] = t; }
    math.cur = { a: a, b: b, op: op, ans: ans };
    $('mathQ').textContent = a + ' ' + op + ' ' + b + ' = ?';
    $('mathOpts').innerHTML = opts.map(function (o) { return '<button data-m="' + o + '">' + o + '</button>'; }).join('');
    $('mathScore').textContent = ar(math.score);
    $('mathWrong').textContent = ar(math.wrong);
  }
  function mathPick(v) {
    if (!math || !math.cur) return;
    var btns = $('mathOpts').querySelectorAll('button');
    Array.prototype.forEach.call(btns, function (b) { b.disabled = true; });
    if (v === math.cur.ans) { math.score++; Snd.correct(); }
    else { math.wrong++; Snd.wrong(); }
    setTimeout(nextMath, 320);
  }
  function endMath() {
    App.clearGuard();
    clearTimer('math');
    var m = math; math = null;
    var coins = Math.floor(m.score / 2);
    if (coins > 0) { S.coins += coins; Store.save(); App.renderTopbar(); }
    Snd.win();
    $('mathQ').textContent = 'خلص الوقت!';
    $('mathOpts').innerHTML = '';
    App.openModal('خلص الوقت <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.4" r="7.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9.4v4.2l2.6 1.8M9.4 3h5.2M12 3v3.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', '<p>جاوبت <b>' + ar(m.score) + '</b> صح و<b>' + ar(m.wrong) + '</b> غلط، وكسبت <b>' + ar(coins) + '</b> عملة.</p>' +
      '<p class="pnote">عايز تلعب تاني؟ دوس «من الأول» تحت.</p>');
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-unlock],[data-play],[data-mem],[data-tile],[data-m]');
    if (!t) return;
    if (t.hasAttribute('data-unlock')) unlock(t.getAttribute('data-unlock'));
    else if (t.hasAttribute('data-play')) play(t.getAttribute('data-play'));
    else if (t.hasAttribute('data-mem')) memClick(+t.getAttribute('data-mem'));
    else if (t.hasAttribute('data-tile')) puzClick(+t.getAttribute('data-tile'));
    else if (t.hasAttribute('data-m')) mathPick(+t.getAttribute('data-m'));
  });

  window.Games = { render: render, GAMES: GAMES, stopAll: function () { clearTimer('math'); math = null; } };
})();
