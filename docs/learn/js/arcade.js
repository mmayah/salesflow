/* نجّوم المذاكرة — تحديات النجوم: بازل صور، سباق عربية، صيد سمك */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ar = function (n) { return App.ar(n); };
  var esc = function (s) { return App.esc(s); };
  var raf = null, G = null;

  var LADDER = [
    { id: 'puzzle', name: 'بازل الصور', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="13" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="2.8" y="13" width="8.2" height="8.2" rx="1.8"/><circle cx="17.1" cy="17.1" r="4.1"/></svg>', need: 10, desc: 'قطّع صورة وركّبها تاني' },
    { id: 'race', name: 'سباق عربية', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.4h16l-1.2-4.2a2.5 2.5 0 0 0-2.4-1.9H7.6a2.5 2.5 0 0 0-2.4 1.9z"/><rect x="2.8" y="16.4" width="18.4" height="2.6" rx="1.3"/><circle cx="7.4" cy="19.6" r="1.7"/><circle cx="16.6" cy="19.6" r="1.7"/></svg>', need: 25, desc: 'اجمع نجوم وابعد عن العوائق' },
    { id: 'fish', name: 'صيد سمك', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.8 12c3.4-3.8 6.8-3.8 9.8 0-3 3.8-6.4 3.8-9.8 0z"/><path d="M12.8 12l6.4-4v8z"/></svg>', need: 50, desc: '٦٠ ثانية صيد… وخد بالك من القنابل' },
    { id: 'champ', name: 'تحدي الأبطال', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 2.8h10.8v4.4a5.4 5.4 0 0 1-10.8 0z"/><path d="M6.6 4.4H3.8v1.8a3.2 3.2 0 0 0 3.2 3.2M17.4 4.4h2.8v1.8a3.2 3.2 0 0 1-3.2 3.2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="10.9" y="12.2" width="2.2" height="3.4"/><rect x="7.4" y="15.6" width="9.2" height="2.6" rx="1.3"/><rect x="8.8" y="18.6" width="6.4" height="2.2" rx="1.1"/></svg>', need: 75, desc: '١٠ أسئلة صعبة في دقيقتين' }
  ];

  /* ---------- صور البازل (SVG محلي، مفيش نت) ---------- */
  function svg(body) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">' + body + '</svg>'); }
  var SCENES = [
    { name: 'الأهرامات', url: svg('<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ecbff"/><stop offset="1" stop-color="#ffe9b8"/></linearGradient></defs><rect width="300" height="300" fill="url(#s)"/><circle cx="238" cy="60" r="26" fill="#ffd43b"/><path d="M0 250 L300 250 L300 300 L0 300Z" fill="#f0c987"/><path d="M40 250 L120 110 L200 250Z" fill="#d9a45b"/><path d="M120 110 L200 250 L160 250Z" fill="#c08c46"/><path d="M170 250 L235 150 L300 250Z" fill="#e3b169"/><path d="M235 150 L300 250 L262 250Z" fill="#c99552"/>') },
    { name: 'سمكة البحر', url: svg('<rect width="300" height="300" fill="#1c7ed6"/><path d="M0 40 Q75 70 150 40 T300 40 L300 0 L0 0Z" fill="#4dabf7" opacity=".6"/><ellipse cx="150" cy="160" rx="78" ry="46" fill="#ffa94d"/><path d="M228 160 L285 118 L285 202Z" fill="#ff922b"/><circle cx="118" cy="146" r="11" fill="#fff"/><circle cx="118" cy="146" r="5" fill="#1b1b1b"/><circle cx="60" cy="90" r="9" fill="#fff" opacity=".7"/><circle cx="90" cy="60" r="6" fill="#fff" opacity=".6"/><circle cx="240" cy="80" r="7" fill="#fff" opacity=".7"/><path d="M0 250 Q60 220 120 250 T240 250 T300 240 L300 300 L0 300Z" fill="#1864ab"/>') },
    { name: 'صاروخ الفضاء', url: svg('<rect width="300" height="300" fill="#101a3a"/><circle cx="40" cy="40" r="2.5" fill="#fff"/><circle cx="90" cy="80" r="2" fill="#fff"/><circle cx="250" cy="50" r="2.5" fill="#fff"/><circle cx="210" cy="120" r="2" fill="#fff"/><circle cx="60" cy="200" r="2" fill="#fff"/><circle cx="265" cy="220" r="2.5" fill="#fff"/><path d="M150 40 C182 90 190 160 178 220 L122 220 C110 160 118 90 150 40Z" fill="#e9ecef"/><circle cx="150" cy="120" r="18" fill="#4dabf7"/><path d="M122 200 L96 246 L124 232Z" fill="#e03131"/><path d="M178 200 L204 246 L176 232Z" fill="#e03131"/><path d="M138 232 L150 276 L162 232Z" fill="#ffa94d"/>') }
  ];

  /* ---------- البناء ---------- */
  function build() {
    var games = $('scr-games');
    var box = document.createElement('div');
    box.id = 'arcadeBox';
    var head = games.querySelector('.screenhead');
    head.insertAdjacentElement('afterend', box);

    screen('scr-puz', 'بازل الصور');
    screen('scr-race', 'سباق عربية');
    screen('scr-fish', 'صيد سمك');
  }
  function screen(id, title) {
    var s = document.createElement('section');
    s.className = 'screen';
    s.id = id;
    s.innerHTML = '<div class="screenhead"><button class="iconbtn back" data-back="games" aria-label="رجوع">→</button>' +
      '<div class="headtext"><h2>' + title + '</h2><p id="' + id + 'Sub">العب واجمع نجوم</p></div>' +
      '<div class="mapstars"><span id="' + id + 'Score">٠</span></div></div>' +
      '<div class="arcadewrap" id="' + id + 'Body"></div>' +
      '<div class="gamefoot" id="' + id + 'Foot"></div>';
    $('app').insertBefore(s, $('tabbar'));
  }

  function render() {
    var box = $('arcadeBox');
    if (!box) return;
    var stars = Store.stageStars();
    var next = LADDER.filter(function (l) { return stars < l.need; })[0];
    var banner = next
      ? 'فاضلك <b>' + ar(next.need - stars) + '</b> نجمة تفتح «' + next.name + '»'
      : 'مبروك! فتحت كل تحديات النجوم <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20.4l3-9.4 6.4 6.4z"/><path d="M13.4 4.4l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/><circle cx="18.4" cy="13.4" r="1.3"/><circle cx="19.6" cy="7.6" r="1"/></svg>';
    box.innerHTML = '<div class="arcadehead"><h2>تحديات النجوم</h2><p>النجوم بتيجي من مراحل المواد · العملات بتفتح ألعاب تانية تحت</p></div>' +
      '<div class="ladder"><div class="ladderbar"><i style="width:' + Math.min(100, Math.round(stars / 75 * 100)) + '%"></i></div>' +
      '<div class="ladderdots">' + LADDER.map(function (l) {
        var on = stars >= l.need;
        return '<span class="ldot' + (on ? ' on' : '') + '">' + (on ? '✓' : ar(l.need)) + '</span>';
      }).join('') + '</div><p class="ladtext">' + banner + '</p></div>' +
      '<div class="arcadegrid">' + LADDER.map(function (l) {
        var open = stars >= l.need, got = Store.arcadeStars(l.id);
        return '<button class="acard' + (open ? '' : ' locked') + '" data-game="' + l.id + '">' +
          '<span class="aicon">' + (open ? l.icon : '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.6" y="10" width="14.8" height="11" rx="2.6"/><path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10" fill="none" stroke="currentColor" stroke-width="2"/></svg>') + '</span>' +
          '<span class="atext"><b>' + l.name + '</b><span>' + (open ? l.desc : 'تفتح بـ' + ar(l.need) + ' نجمة') + '</span></span>' +
          '<span class="astars">' + [0, 1, 2].map(function (i) { return '<i' + (i < got ? ' class="on"' : '') + '>★</i>'; }).join('') + '</span></button>';
      }).join('') + '</div>';
    box.onclick = function (e) {
      var b = e.target.closest('[data-game]'); if (!b) return;
      var id = b.getAttribute('data-game');
      var l = LADDER.filter(function (x) { return x.id === id; })[0];
      if (Store.stageStars() < l.need) { Snd.wrong(); App.needMore('stars', l.need, Store.stageStars(), l.name); return; }
      Snd.click();
      if (id === 'puzzle') startPuzzle();
      else if (id === 'race') startRace();
      else if (id === 'fish') startFish();
      else startChamp();
    };
  }

  function finish(gameId, stars, score, msg) {
    App.clearGuard();
    var up = Store.setArcade(gameId, stars);
    var coins = stars * 10 + Math.min(20, Math.floor(score / 2));
    Store.addCoins(coins);
    App.renderTopbar();
    if (up) Snd.win(); else Snd.coin();
    App.openModal(stars > 0 ? 'لعبة حلوة! ' + '★'.repeat(stars) : 'قربت!',
      '<p>' + msg + '</p><p class="pnote">كسبت <b>' + ar(coins) + '</b> عملة' + (up ? ' · نجوم اللعبة زادت' : '') + '.</p>',
      function () { App.show('scr-games'); render(); });
  }

  /* ================= بازل الصور ================= */
  var pz = null;
  function startPuzzle() {
    App.setGuard('اللعبة', 'puz', { back: 'scr-games', onExit: function () { if (window.Arcade) Arcade.stopAll(); } });
    var best = Store.arcadeStars('puzzle');
    var n = best >= 2 ? 4 : (best >= 1 ? 4 : 3);
    var scene = SCENES[Math.floor(Math.random() * SCENES.length)];
    var tiles = n * n, order = [];
    for (var i = 0; i < tiles; i++) order.push(i);
    var tries = 0;
    do { shuffleArr(order); } while (isSolved(order, n) && tries++ < 200);
    pz = { n: n, order: order, scene: scene, moves: 0, sel: -1, t0: Date.now() };
    $('scr-puzSub').textContent = scene.name + ' · ' + ar(n) + '×' + ar(n);
    $('scr-puzScore').textContent = '٠ حركة';
    $('scr-puzFoot').innerHTML = '<button class="btn ghost small" id="puzAgain">صورة تانية</button>';
    $('puzAgain').onclick = function () { Snd.click(); startPuzzle(); };
    App.show('scr-puz');
    drawPuzzle();
  }
  function drawPuzzle() {
    var n = pz.n, body = $('scr-puzBody');
    body.innerHTML = '<div class="puzgrid" id="puzGrid" style="grid-template-columns:repeat(' + n + ',1fr)">' +
      pz.order.map(function (idx, pos) {
        return '<div class="ptile" data-pos="' + pos + '" data-idx="' + idx + '" style="background-image:url(' + pz.scene.url + ');background-size:' + (n * 100) + '% ' + (n * 100) + '%;background-position:' + ((idx % n) * 100 / (n - 1)) + '% ' + (Math.floor(idx / n) * 100 / (n - 1)) + '%"></div>';
      }).join('') + '</div>';
    var grid = $('puzGrid');
    var drag = null;
    grid.addEventListener('pointerdown', function (e) {
      var t = e.target.closest('.ptile'); if (!t) return;
      drag = t; t.classList.add('drag');
    });
    grid.addEventListener('pointerup', function (e) {
      if (!drag) return;
      var over = document.elementFromPoint(e.clientX, e.clientY);
      var target = over && over.closest ? over.closest('.ptile') : null;
      drag.classList.remove('drag');
      if (target && target !== drag) swapTiles(+drag.getAttribute('data-pos'), +target.getAttribute('data-pos'));
      else if (target === drag) tapTile(+drag.getAttribute('data-pos'));
      drag = null;
    });
    grid.addEventListener('pointercancel', function () { if (drag) drag.classList.remove('drag'); drag = null; });
  }
  function tapTile(pos) {
    if (pz.sel === -1) { pz.sel = pos; highlight(); return; }
    if (pz.sel === pos) { pz.sel = -1; highlight(); return; }
    swapTiles(pz.sel, pos); pz.sel = -1;
  }
  function highlight() {
    var ts = document.querySelectorAll('#puzGrid .ptile');
    Array.prototype.forEach.call(ts, function (t) { t.classList.toggle('sel', +t.getAttribute('data-pos') === pz.sel); });
  }
  function swapTiles(a, b) {
    var t = pz.order[a]; pz.order[a] = pz.order[b]; pz.order[b] = t;
    pz.moves++; Snd.click();
    $('scr-puzScore').textContent = ar(pz.moves) + ' حركة';
    drawPuzzle();
    if (isSolved(pz.order, pz.n)) {
      var secs = Math.round((Date.now() - pz.t0) / 1000);
      var stars = pz.n === 4 ? (secs <= 90 ? 3 : 2) : 1;
      setTimeout(function () { finish('puzzle', stars, 20, 'خلّصت «' + pz.scene.name + '» في ' + ar(pz.moves) + ' حركة و' + ar(secs) + ' ثانية.'); }, 350);
    }
  }
  function isSolved(o, n) { for (var i = 0; i < o.length; i++) if (o[i] !== i) return false; return true; }
  function shuffleArr(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ================= سباق عربية ================= */
  function startRace() {
    App.setGuard('اللعبة', 'race', { back: 'scr-games', onExit: function () { if (window.Arcade) Arcade.stopAll(); } });
    var lane = 1, score = 0, lives = 3, t0 = Date.now(), speed = 1, items = [], last = 0, dur = 45000;
    $('scr-raceSub').textContent = 'اجمع النجوم وابعد عن العوائق';
    $('scr-raceBody').innerHTML = '<div class="raceboard" id="raceBoard"><div class="roadlines"></div>' +
      '<div class="car" id="raceCar"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.4h16l-1.2-4.2a2.5 2.5 0 0 0-2.4-1.9H7.6a2.5 2.5 0 0 0-2.4 1.9z"/><rect x="2.8" y="16.4" width="18.4" height="2.6" rx="1.3"/><circle cx="7.4" cy="19.6" r="1.7"/><circle cx="16.6" cy="19.6" r="1.7"/></svg></div></div>' +
      '<div class="racebtns"><button class="btn ghost" id="raceL">◀</button><button class="btn ghost" id="raceR">▶</button></div>' +
      '<div class="racestats"><span><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg> <b id="raceStars">٠</b></span><span><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6 4.6 13.4a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.5z"/></svg> <b id="raceLives">٣</b></span></div>';
    $('scr-raceFoot').innerHTML = '';
    App.show('scr-race');
    var board = $('raceBoard'), car = $('raceCar');
    function place() { car.style.left = (lane * 33.3 + 8) + '%'; }
    function move(d) { lane = Math.max(0, Math.min(2, lane + d)); place(); Snd.click(); }
    place();
    $('raceL').onclick = function () { move(-1); };
    $('raceR').onclick = function () { move(1); };
    board.addEventListener('pointerdown', function (e) {
      var r = board.getBoundingClientRect();
      move((e.clientX - r.left) < r.width / 2 ? -1 : 1);
    });
    var keys = function (e) { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); };
    document.addEventListener('keydown', keys);
    G = { stop: function () { document.removeEventListener('keydown', keys); } };
    var loop = function (ts) {
      if (!last) last = ts;
      var dt = ts - last; last = ts;
      speed = 1 + (Date.now() - t0) / 12000;
      if (Date.now() - t0 > dur || lives <= 0) { endRace(); return; }
      if (Math.random() < 0.045 * speed) {
        var isStar = Math.random() < 0.45;
        var el = document.createElement('div');
        el.className = 'rfall ' + (isStar ? 'star' : 'rock');
        el.textContent = isStar ? '' : '';
        el.style.left = (Math.floor(Math.random() * 3) * 33.3 + 9) + '%';
        el.style.top = '-40px';
        board.appendChild(el);
        items.push({ el: el, y: -40, lane: Math.floor(0) });
      }
      for (var i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        it.y += (2.6 * speed) * (dt / 16);
        it.el.style.top = it.y + 'px';
        if (it.y > board.clientHeight - 90) {
          var itLane = Math.round((parseFloat(it.el.style.left) - 9) / 33.3);
          if (itLane === lane) {
            if (it.el.classList.contains('star')) { score++; $('raceStars').textContent = ar(score); Snd.coin(); }
            else { lives--; $('raceLives').textContent = ar(Math.max(0, lives)); Snd.wrong(); }
            it.el.remove(); items.splice(i, 1);
            continue;
          }
        }
        if (it.y > board.clientHeight + 40) { it.el.remove(); items.splice(i, 1); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    function endRace() {
      cancelAnimationFrame(raf); if (G && G.stop) G.stop();
      document.querySelectorAll('.rfall').forEach(function (x) { x.remove(); });
      var stars = score >= 15 ? 3 : (score >= 10 ? 2 : (score >= 5 ? 1 : 0));
      finish('race', stars, score, 'جمعت ' + ar(score) + ' نجمة في السباق.');
    }
  }

  /* ================= صيد سمك ================= */
  function startFish() {
    App.setGuard('اللعبة', 'fish', { back: 'scr-games', onExit: function () { if (window.Arcade) Arcade.stopAll(); } });
    var score = 0, lives = 3, t0 = Date.now(), dur = 60000, items = [], last = 0;
    $('scr-fishSub').textContent = '٦٠ ثانية · خد بالك من القنابل';
    $('scr-fishBody').innerHTML = '<div class="fishboard" id="fishBoard"></div>' +
      '<div class="racestats"><span><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.8 12c3.4-3.8 6.8-3.8 9.8 0-3 3.8-6.4 3.8-9.8 0z"/><path d="M12.8 12l6.4-4v8z"/></svg> <b id="fishScore">٠</b></span><span><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6 4.6 13.4a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.5z"/></svg> <b id="fishLives">٣</b></span><span><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.4" r="7.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9.4v4.2l2.6 1.8M9.4 3h5.2M12 3v3.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg> <b id="fishTime">٦٠</b></span></div>';
    $('scr-fishFoot').innerHTML = '';
    App.show('scr-fish');
    var board = $('fishBoard');
    var loop = function (ts) {
      if (!last) last = ts;
      var dt = ts - last; last = ts;
      var left = Math.max(0, Math.round((dur - (Date.now() - t0)) / 1000));
      $('fishTime').textContent = ar(left);
      if (left <= 0 || lives <= 0) { endFish(); return; }
      if (Math.random() < 0.055) {
        var bomb = Math.random() < 0.25;
        var el = document.createElement('div');
        el.className = 'fish ' + (bomb ? 'bomb' : '');
        el.textContent = bomb ? '' : (Math.random() < 0.5 ? '' : '');
        var fromLeft = Math.random() < 0.5;
        var y = 8 + Math.random() * 70;
        el.style.top = y + '%';
        el.style.left = fromLeft ? '-8%' : '100%';
        board.appendChild(el);
        items.push({ el: el, x: fromLeft ? -8 : 100, vx: (fromLeft ? 1 : -1) * (0.18 + Math.random() * 0.16), bomb: bomb });
        el.onclick = function () {
          if (el.dataset.dead) return;
          el.dataset.dead = '1';
          if (bomb) { lives--; Snd.wrong(); $('fishLives').textContent = ar(Math.max(0, lives)); el.textContent = ''; }
          else { score++; Snd.coin(); $('fishScore').textContent = ar(score); el.textContent = ''; }
          setTimeout(function () { el.remove(); }, 180);
        };
      }
      for (var i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        it.x += it.vx * (dt / 16);
        it.el.style.left = it.x + '%';
        if (it.x < -20 || it.x > 112) { it.el.remove(); items.splice(i, 1); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    function endFish() {
      cancelAnimationFrame(raf);
      document.querySelectorAll('.fish').forEach(function (x) { x.remove(); });
      var stars = score >= 25 ? 3 : (score >= 15 ? 2 : (score >= 8 ? 1 : 0));
      finish('fish', stars, score, 'صطدت ' + ar(score) + ' سمكة.');
    }
  }

  /* ================= تحدي الأبطال ================= */
  function startChamp() {
    if (window.Extra && Extra.startChampion) Extra.startChampion();
    else App.toast('التحدي مش متاح دلوقتي');
  }

  function stopAll() {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    if (G && G.stop) { G.stop(); G = null; }
    var l = document.querySelectorAll('.rfall,.fish');
    Array.prototype.forEach.call(l, function (x) { x.remove(); });
  }

  window.Arcade = { build: build, render: render, stopAll: stopAll, LADDER: LADDER };
  document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { build(); }, 30); });
})();
