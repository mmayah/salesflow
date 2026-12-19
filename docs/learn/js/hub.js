/* نجّوم المذاكرة — مركز الألعاب: قائمة واحدة، كل لعبة بسعر بالنجوم، وخمس ألعاب جديدة */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ar = function (n) { return App.ar(n); };
  var esc = function (s) { return App.esc(s); };
  function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rnd(n) { return Math.floor(Math.random() * n); }

  /* ================== سلّم النجوم ==================
     كل لعبة بتتفتح مرة واحدة بالنجوم اللي الطالب بيجمعها من مراحل المواد.
     أول لعبة ١٠ نجوم (حوالي ٤ مراحل كاملة) وآخر لعبة ١٧٢ نجمة. */
  var ROSTER = [
    { id: 'memory',    name: 'لعبة الذاكرة',      need: 10,  desc: 'اقلب كرتين متطابقتين وكمّل كل الأزواج', icon: 'cards', start: function () { window.Games && Games.start && Games.start.memory(); } },
    { id: 'math',      name: 'حساب سريع',          need: 16,  desc: 'جاوب أكبر عدد من العمليات في ٦٠ ثانية', icon: 'bolt', start: function () { window.Games && Games.start && Games.start.math(); } },
    { id: 'numpuz',    name: 'بازل الأرقام',       need: 24,  desc: 'حرّك المربعات ورتّب الأرقام من ١ لـ٨', icon: 'grid', start: function () { window.Games && Games.start && Games.start.puzzle(); } },
    { id: 'anagram',   name: 'رتّب الحروف',        need: 32,  desc: 'لمّ الحروف بالترتيب واكتب الكلمة', icon: 'abc', start: function () { startAnagram(); } },
    { id: 'boss',      name: 'مغامرة الوحوش',      need: 40,  desc: 'اهزم ٣ وحوش بإجاباتك الصح', icon: 'monster', start: function () { window.MiniGames && MiniGames.start && MiniGames.start.boss(); } },
    { id: 'missing',   name: 'الكلمة الناقصة',     need: 48,  desc: 'اختار الحرف الناقص في الكلمة', icon: 'pen', start: function () { startMissing(); } },
    { id: 'wordrace',  name: 'سباق الكلمات',       need: 58,  desc: 'كل إجابة صح بتسبق العربية التانية', icon: 'car', start: function () { window.MiniGames && MiniGames.start && MiniGames.start.wordrace(); } },
    { id: 'balloons',  name: 'بالونات الحساب',     need: 68,  desc: 'افقع البالونة اللي شايلة الإجابة الصح', icon: 'balloon', start: function () { startBalloons(); } },
    { id: 'numtower',  name: 'برج الأرقام',        need: 78,  desc: 'جاوب قبل ما الكتلة تنزل وكمّل البرج', icon: 'tower', start: function () { window.MiniGames && MiniGames.start && MiniGames.start.numtower(); } },
    { id: 'odd',       name: 'لاقي المختلف',       need: 88,  desc: 'في كل صف فيه شكل مختلف — لاقيه بسرعة', icon: 'eye', start: function () { startOdd(); } },
    { id: 'concepts',  name: 'مطابقة المفاهيم',    need: 100, desc: 'وصّل كل مصطلح بمعناه قبل الوقت', icon: 'link', start: function () { window.MiniGames && MiniGames.start && MiniGames.start.concepts(); } },
    { id: 'imgpuz',    name: 'بازل الصور',         need: 112, desc: 'قطّع صورة وركّبها تاني', icon: 'puzzle', start: function () { window.Arcade && Arcade.start && Arcade.start.imgpuz(); } },
    { id: 'simon',     name: 'ركّز وكرّر',         need: 126, desc: 'شوف الألوان بتنوّر وكرّر نفس الترتيب', icon: 'focus', start: function () { startSimon(); } },
    { id: 'race',      name: 'سباق عربية',         need: 140, desc: 'اجمع نجوم وابعد عن العوائق', icon: 'race', start: function () { window.Arcade && Arcade.start && Arcade.start.race(); } },
    { id: 'fish',      name: 'صيد سمك',            need: 156, desc: '٦٠ ثانية صيد… وخد بالك من القنابل', icon: 'fish', start: function () { window.Arcade && Arcade.start && Arcade.start.fish(); } },
    { id: 'champ',     name: 'تحدي الأبطال',       need: 172, desc: '١٠ أسئلة صعبة في دقيقتين', icon: 'cup', start: function () { window.Arcade && Arcade.start && Arcade.start.champ(); } }
  ];

  var ICONS = {
    cards: '<rect x="3.4" y="6.2" width="8.4" height="12" rx="2"/><rect x="12.2" y="6.2" width="8.4" height="12" rx="2"/>',
    bolt: '<path d="M13.6 2.4 5 13.6h5.4L9.4 21.6 19 10.2h-6z"/>',
    grid: '<rect x="2.8" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="13" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="2.8" y="13" width="8.2" height="8.2" rx="1.8"/><rect x="13" y="13" width="8.2" height="8.2" rx="1.8"/>',
    abc: '<path d="M4 19.4 8.2 6.6l4.2 12.8M5.6 15.4h5.2"/><path d="M15.4 12.4c2.6 0 4 1 4 3.2 0 2.4-1.6 3.8-4 3.8h-1.6V9.6h1.4c2.2 0 3.6 1.2 3.6 3"/>',
    monster: '<circle cx="12" cy="12" r="8.4"/><circle cx="9" cy="10.4" r="1.2" style="fill:#fff"/><circle cx="15" cy="10.4" r="1.2" style="fill:#fff"/><path d="M8.4 15c1.6 1.6 5.6 1.6 7.2 0" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>',
    pen: '<path d="M4 20l1.2-4.2L15.6 5.4l3 3L8.2 18.8z"/><path d="M14.2 6.8l3 3"/>',
    car: '<path d="M4 16.4h16l-1.2-4.2a2.5 2.5 0 0 0-2.4-1.9H7.6a2.5 2.5 0 0 0-2.4 1.9z"/><rect x="2.8" y="16.4" width="18.4" height="2.6" rx="1.3"/><circle cx="7.4" cy="19.6" r="1.7"/><circle cx="16.6" cy="19.6" r="1.7"/>',
    balloon: '<ellipse cx="12" cy="9.4" rx="6" ry="7"/><path d="M12 16.4v3.2M10.4 21.2h3.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    tower: '<rect x="4" y="3.4" width="16" height="4.2" rx="1.2"/><rect x="4" y="9.6" width="16" height="4.2" rx="1.2"/><rect x="4" y="15.8" width="16" height="4.2" rx="1.2"/>',
    eye: '<path d="M2.6 12S6.4 6 12 6s9.4 6 9.4 6-3.8 6-9.4 6S2.6 12 2.6 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.6"/>',
    link: '<path d="M9.6 14.4l4.8-4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11.2 7.4 12.8 5.8a4 4 0 0 1 5.6 5.6l-1.6 1.6M8.8 11l-1.6 1.6a4 4 0 0 0 5.6 5.6l1.6-1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    puzzle: '<rect x="2.8" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="13" y="2.8" width="8.2" height="8.2" rx="1.8"/><rect x="2.8" y="13" width="8.2" height="8.2" rx="1.8"/><circle cx="17.1" cy="17.1" r="4.1"/>',
    focus: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2"/>',
    fish: '<path d="M2.8 12c3.4-3.8 6.8-3.8 9.8 0-3 3.8-6.4 3.8-9.8 0z"/><path d="M12.8 12l6.4-4v8z"/>',
    cup: '<path d="M6.6 2.8h10.8v4.4a5.4 5.4 0 0 1-10.8 0z"/><path d="M6.6 4.4H3.8v1.8a3.2 3.2 0 0 0 3.2 3.2M17.4 4.4h2.8v1.8a3.2 3.2 0 0 1-3.2 3.2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="10.9" y="12.2" width="2.2" height="3.4"/><rect x="7.4" y="15.6" width="9.2" height="2.6" rx="1.3"/>'
  };
  function icon(k) { return '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[k] || ICONS.grid) + '</svg>'; }

  /* ================== حالة اللعب ================== */
  function owned(id) { var s = Store.get(); return !!(s.games && s.games[id]); }
  function best(id) { var s = Store.get(); return (s.arcade && s.arcade[id]) || 0; }
  function stars() { return Store.stageStars(); }

  function unlock(g) {
    if (owned(g.id)) return true;
    var have = stars();
    if (have < g.need) {
      try { Snd.wrong(); } catch (e) {}
      try { App.needMore('stars', g.need, have, g.name); } catch (e) {}
      return false;
    }
    var s = Store.get();
    if (!s.games) s.games = {};
    s.games[g.id] = true;
    Store.save();
    try { Snd.stageOpen(); } catch (e) {}
    try { App.renderTopbar(); } catch (e) {}
    try { App.checkBadges(); } catch (e) {}
    try { App.toast('فتحت ' + g.name + '!'); } catch (e) {}
    return true;
  }

  function play(id) {
    var g = ROSTER.filter(function (x) { return x.id === id; })[0];
    if (!g) return;
    if (!owned(id) && !unlock(g)) return;
    try { Snd.click(); } catch (e) {}
    try { g.start(); } catch (e) { try { App.toast('اللعبة مش قادرة تبدأ، جرّب تاني'); } catch (e2) {} }
  }

  /* ================== رسم الشاشة ================== */
  function render() {
    var list = $('gamesList');
    if (!list) return;
    var st = stars();
    var lockedList = ROSTER.filter(function (g) { return !owned(g.id); });
    /* الأقرب للفتح: لو معاه نجوم كفاية نعرض «جاهزة»، وإلا أقرب لعبة لسه مش قادر عليها */
    var ready = lockedList.filter(function (g) { return st >= g.need; })[0] || null;
    var next = ready || lockedList[0] || null;
    var open = ROSTER.filter(function (g) { return owned(g.id); }).length;
    var head = '';
    if (ready) {
      var after = lockedList.filter(function (g) { return g.need > st; })[0] || null;
      head = '<div class="hubnext readybox">' +
        '<div class="hubnexttop"><b>' + esc(ready.name) + ' جاهزة</b><span>دوس لتفتحها</span></div>' +
        '<div class="hubbar"><i style="width:100%"></i></div>' +
        '<p class="hubnextsub">عندك <b>' + ar(st) + '</b> نجمة · سعرها ' + ar(ready.need) + ' نجمة' +
        (after ? '<br><span class="hubafter">اللي بعدها: <b>' + esc(after.name) + '</b> · فاضلك ' + ar(after.need - st) + ' نجمة</span>' : '') +
        '</p></div>';
    } else if (next) {
      var left = Math.max(0, next.need - st);
      var pct = Math.min(100, Math.round(st / next.need * 100));
      head = '<div class="hubnext">' +
        '<div class="hubnexttop"><b>اللعبة الجاية: ' + esc(next.name) + '</b><span>' + ar(left) + ' نجمة فاضلة</span></div>' +
        '<div class="hubbar"><i style="width:' + pct + '%"></i></div>' +
        '<p class="hubnextsub">عندك <b>' + ar(st) + '</b> نجمة من <b>' + ar(next.need) + '</b> · النجوم بتيجي من مراحل المواد</p>' +
        '</div>';
    } else {
      head = '<div class="hubnext done"><b>مبروك! فتحت كل الألعاب ' + ar(ROSTER.length) + ' لعبة</b><p class="hubnextsub">كمّل مراحل المواد عشان تاخد نجوم أكتر في كل لعبة.</p></div>';
    }
    list.innerHTML = head +
      '<div class="hubgrid">' + ROSTER.map(function (g) {
        var on = owned(g.id), b = best(g.id);
        var need = g.need, gap = Math.max(0, need - st);
        var ready = !on && gap === 0;
        var starsHtml = [0, 1, 2].map(function (i) { return '<i class="' + (i < b ? 'on' : '') + '">★</i>'; }).join('');
        return '<button class="hcard' + (on ? '' : (ready ? ' ready' : ' locked')) + '" data-hub="' + g.id + '">' +
          '<span class="hicon">' + (on ? icon(g.icon) : '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.6" y="10" width="14.8" height="11" rx="2.6"/><path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10" fill="none" stroke="currentColor" stroke-width="2"/></svg>') + '</span>' +
          '<span class="hname">' + esc(g.name) + '</span>' +
          '<span class="hdesc">' + (on ? esc(g.desc) : 'تفتح بـ ' + ar(need) + ' نجمة') + '</span>' +
          (on
            ? '<span class="hstars">' + starsHtml + '</span>'
            : '<span class="hneed">' + (gap ? 'فاضلك ' + ar(gap) + ' نجمة' : 'دوس لتفتحها') + '</span>') +
          '</button>';
      }).join('') + '</div>' +
      '<p class="hubnote">النجوم تفتح الألعاب · العملات مكافأة بتكسبها وانت بتلعب</p>' +
      '<div class="hubfoot">فتحت <b>' + ar(open) + '</b> من <b>' + ar(ROSTER.length) + '</b> لعبة</div>';
    var coins = $('gamesCoins');
    if (coins) coins.textContent = ar(Store.get().coins);
    var sub = document.querySelector('#scr-games .headtext p');
    if (sub) sub.textContent = 'اجمع نجوم من مراحلك وافتح بيهم الألعاب';
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-hub]') : null;
    if (!b) return;
    e.preventDefault();
    play(b.getAttribute('data-hub'));
  });

  /* ================== شاشة موحّدة للألعاب الجديدة ================== */
  var host = null, hbody = null, htitle = null, hsub = null, hright = null;
  function ensureHost() {
    if (host) return;
    host = document.createElement('section');
    host.className = 'screen';
    host.id = 'scr-hubgame';
    host.innerHTML = '<div class="screenhead"><button class="iconbtn back" data-back="games" aria-label="رجوع">→</button>' +
      '<div class="headtext"><h2 id="hgTitle">لعبة</h2><p id="hgSub">العب واتعلم</p></div>' +
      '<div class="mapstars" id="hgRight"></div></div>' +
      '<div id="hgBody"></div><div class="gamefoot" id="hgFoot"></div>';
    var anchor = document.getElementById('scr-games');
    anchor.parentNode.insertBefore(host, anchor.nextSibling);
    hbody = $('hgBody'); htitle = $('hgTitle'); hsub = $('hgSub'); hright = $('hgRight');
  }
  var timers = [], raf = null;
  function every(ms, fn) { var t = setInterval(fn, ms); timers.push(t); return t; }
  function stopAll() {
    timers.forEach(clearInterval); timers = [];
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  }
  function open(id, title, sub, right) {
    ensureHost();
    stopAll();
    htitle.textContent = title; hsub.textContent = sub || ''; hright.innerHTML = right || '';
    hbody.innerHTML = ''; $('hgFoot').innerHTML = '';
    App.show('scr-hubgame');
    App.setGuard('اللعبة', 'hubgame', { back: 'scr-games', onExit: function () { stopAll(); } });
  }
  function finish(id, starsN, score, title, msg) {
    stopAll();
    App.clearGuard();
    var up = Store.setArcade(id, starsN);
    var coins = starsN * 8 + Math.min(20, Math.round(score / 3));
    if (coins) Store.addCoins(coins);
    App.renderTopbar();
    if (starsN) { try { Snd.win(); } catch (e) {} } else { try { Snd.wrong(); } catch (e) {} }
    hbody.innerHTML = '<div class="hubend">' +
      '<div class="hubstars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < starsN ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
      '<h3>' + esc(title) + '</h3><p>' + esc(msg) + '</p>' +
      '<p class="hubcoins">+' + ar(coins) + ' عملة' + (up ? ' · أحسن نتيجة ليك في اللعبة دي' : '') + '</p>' +
      '<button class="btn primary" id="hgAgain">العب تاني</button>' +
      '<button class="btn ghost" id="hgOut">رجوع للألعاب</button></div>';
    $('hgAgain').onclick = function () { Snd.click(); play(id); };
    $('hgOut').onclick = function () { Snd.click(); stopAll(); App.clearGuard(); render(); App.show('scr-games'); };
    try { App.checkBadges(); } catch (e) {}
  }

  /* ================== بنك الكلمات ================== */
  var WORDS = [
    'مدرسة', 'مستشفى', 'حديقة', 'مكتبة', 'ملعب', 'شجرة', 'نهر', 'جبل', 'سماء', 'شمس',
    'قمر', 'نجمة', 'كتاب', 'قلم', 'حقيبة', 'معلم', 'طالب', 'أسرة', 'صديق', 'مدينة',
    'قرية', 'طريق', 'جسر', 'سفينة', 'طائرة', 'سيارة', 'دراجة', 'حديد', 'خشب', 'زجاج',
    'ماء', 'هواء', 'تراب', 'نار', 'ضوء', 'صوت', 'كلمة', 'جملة', 'قصة', 'شعر',
    'مثلث', 'مربع', 'دائرة', 'زاوية', 'عدد', 'جمع', 'طرح', 'قياس', 'وزن', 'وقت',
    'صيف', 'شتاء', 'ربيع', 'خريف', 'مطر', 'سحاب', 'برق', 'رعد', 'ثلج', 'ريح',
    'أسد', 'نمر', 'فيل', 'جمل', 'حصان', 'بقرة', 'خروف', 'دجاجة', 'سمكة', 'عصفور',
    'نحلة', 'فراشة', 'نملة', 'عنكبوت', 'تمساح', 'زرافة', 'قرد', 'دلفين', 'بومة', 'سلحفاة'
  ];
  var LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('');

  /* ================== ١) رتّب الحروف ================== */
  var ana = null;
  function startAnagram() {
    var pool = shuf(WORDS.filter(function (w) { return w.replace(/[ًٌٍَُِّْ]/g, '').length >= 4 && w.replace(/[ًٌٍَُِّْ]/g, '').length <= 6; }));
    ana = { pool: pool, i: 0, got: 0, wrong: 0, typed: [], over: false };
    open('anagram', 'رتّب الحروف', 'دوس على الحروف بالترتيب عشان تكوّن الكلمة', '<b id="anaScore">٠</b> ✔');
    drawAnagram();
  }
  function drawAnagram() {
    if (ana.i >= 10) return endAnagram();
    var w = ana.pool[ana.i % ana.pool.length];
    ana.word = w; ana.typed = [];
    var letters = w.split('');
    ana.scrambled = shuf(letters.map(function (ch, k) { return { ch: ch, k: k }; }));
    if (ana.scrambled.map(function (o) { return o.ch; }).join('') === w) ana.scrambled.reverse();
    hbody.innerHTML =
      '<div class="anaSlots" id="anaSlots">' + letters.map(function () { return '<span class="anaSlot"></span>'; }).join('') + '</div>' +
      '<div class="anaTiles" id="anaTiles">' + ana.scrambled.map(function (o, i) {
        return '<button class="anaTile" data-t="' + i + '">' + esc(o.ch) + '</button>';
      }).join('') + '</div>' +
      '<p class="hubhint" id="anaHint">الكلمة ' + ar(w.length) + ' حروف · ' + ar(ana.i + 1) + ' من ' + ar(10) + '</p>';
    var tiles = $('anaTiles');
    tiles.onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b || b.disabled || ana.over) return;
      var idx = +b.getAttribute('data-t');
      var ch = ana.scrambled[idx].ch;
      if (ch === ana.word[ana.typed.length]) {
        ana.typed.push(idx); b.disabled = true; b.classList.add('used');
        Snd.click();
        var slots = document.querySelectorAll('#anaSlots .anaSlot');
        if (slots[ana.typed.length - 1]) slots[ana.typed.length - 1].textContent = ch;
        if (ana.typed.length === ana.word.length) {
          ana.got++; Snd.correct();
          var sc = $('anaScore'); if (sc) sc.textContent = ar(ana.got);
          ana.i++;
          setTimeout(function () { if (!ana.over) drawAnagram(); }, 650);
        }
      } else {
        ana.wrong++; Snd.wrong();
        b.classList.add('bad');
        setTimeout(function () { b.classList.remove('bad'); }, 400);
      }
    };
  }
  function endAnagram() {
    ana.over = true;
    var s = ana.got >= 9 ? 3 : ana.got >= 6 ? 2 : ana.got >= 3 ? 1 : 0;
    finish('anagram', s, ana.got * 40, s ? 'تمام! كتبت ' + ar(ana.got) + ' كلمة' : 'جرّب تاني',
      'كلمات صح: ' + ar(ana.got) + ' من ' + ar(10) + ' · غلطات: ' + ar(ana.wrong));
  }

  /* ================== ٢) الكلمة الناقصة ================== */
  var miss = null;
  function startMissing() {
    miss = { pool: shuf(WORDS), i: 0, got: 0, wrong: 0, over: false };
    open('missing', 'الكلمة الناقصة', 'اختار الحرف اللي بيكمّل الكلمة', '<b id="missScore">٠</b> ✔');
    drawMissing();
  }
  function drawMissing() {
    if (miss.i >= 10) return endMissing();
    var w = miss.pool[miss.i % miss.pool.length];
    var at = 1 + rnd(Math.max(1, w.length - 2));
    var right = w[at];
    var opts = [right];
    var guard = 0;
    while (opts.length < 4 && guard++ < 200) {
      var c = LETTERS[rnd(LETTERS.length)];
      if (opts.indexOf(c) < 0 && c !== right) opts.push(c);
    }
    opts = shuf(opts);
    miss.right = right; miss.over = false;
    hbody.innerHTML =
      '<div class="missword">' + w.split('').map(function (ch, i) {
        return i === at ? '<span class="missgap" id="missGap">؟</span>' : '<span>' + esc(ch) + '</span>';
      }).join('') + '</div>' +
      '<div class="missopts">' + opts.map(function (c) {
        return '<button class="missopt" data-c="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') + '</div>' +
      '<p class="hubhint">' + ar(miss.i + 1) + ' من ' + ar(10) + '</p>';
    hbody.querySelector('.missopts').onclick = function (e) {
      var b = e.target.closest('[data-c]'); if (!b || miss.over) return;
      miss.over = true;
      var ok = b.getAttribute('data-c') === right;
      Array.prototype.forEach.call(document.querySelectorAll('.missopt'), function (x) {
        x.disabled = true;
        if (x.getAttribute('data-c') === right) x.classList.add('ok');
        else if (x === b) x.classList.add('no');
      });
      var gap = $('missGap'); if (gap) { gap.textContent = right; gap.classList.add(ok ? 'ok' : 'no'); }
      if (ok) { miss.got++; Snd.correct(); } else { miss.wrong++; Snd.wrong(); }
      var sc = $('missScore'); if (sc) sc.textContent = ar(miss.got);
      miss.i++;
      setTimeout(function () { drawMissing(); }, 800);
    };
  }
  function endMissing() {
    var s = miss.got >= 9 ? 3 : miss.got >= 7 ? 2 : miss.got >= 4 ? 1 : 0;
    finish('missing', s, miss.got * 40, s ? 'تمام! ' + ar(miss.got) + ' من ١٠' : 'جرّب تاني',
      'حروف صح: ' + ar(miss.got) + ' · غلط: ' + ar(miss.wrong));
  }

  /* ================== ٣) بالونات الحساب ================== */
  var bal = null;
  function startBalloons() {
    bal = { score: 0, lives: 3, left: 60, target: 0, balloons: [], last: 0, over: false, ids: 0 };
    open('balloons', 'بالونات الحساب', 'افقع البالونة اللي شايلة الرقم المطلوب', '<b id="balScore">٠</b> ✔ · <b id="balLives">٣</b> ❤ · <b id="balTime">٦٠</b> ث');
    hbody.innerHTML = '<div class="balboard" id="balBoard"><div class="baltarget" id="balTarget">؟</div></div>';
    newTarget();
    /* أول بالونات تطلع فورًا عشان الطفل يلاقي حاجة يلعب بيها من أول ثانية */
    for (var k = 0; k < 6; k++) {
      spawnBalloon();
      var bb = bal.balloons[bal.balloons.length - 1];
      if (bb) {
        bb.y = 14 + k * 13;
        bb.el.style.bottom = bb.y + '%';
        bb.el.style.left = (5 + k * 15) + '%';
      }
    }
    every(1000, function () {
      if (bal.over) return;
      bal.left--;
      var t = $('balTime'); if (t) t.textContent = ar(Math.max(0, bal.left));
      if (bal.left <= 0) endBalloons();
    });
    var board = $('balBoard');
    var loop = function (ts) {
      if (bal.over) return;
      if (!bal.last) bal.last = ts;
      var dt = ts - bal.last; bal.last = ts;
      if (Math.random() < 0.022) spawnBalloon();
      for (var i = bal.balloons.length - 1; i >= 0; i--) {
        var b = bal.balloons[i];
        b.y -= (0.14 + b.speed) * (dt / 16);
        b.el.style.bottom = b.y + '%';
        if (b.y > 104) { b.el.remove(); bal.balloons.splice(i, 1); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  function newTarget() {
    bal.target = 5 + rnd(16);
    var t = $('balTarget');
    if (t) t.innerHTML = 'دور على <b>' + ar(bal.target) + '</b>';
  }
  function spawnBalloon() {
    var board = $('balBoard'); if (!board) return;
    var hasTarget = bal.balloons.some(function (b) { return b.v === bal.target; });
    var v;
    if (!hasTarget && Math.random() < 0.55) v = bal.target;
    else {
      v = 1 + rnd(21);
      if (v === bal.target && Math.random() < 0.5) v = bal.target + (Math.random() < 0.5 ? 1 : -1);
    }
    var el = document.createElement('button');
    el.className = 'balloon' + (Math.random() < 0.35 ? ' b2' : '');
    el.textContent = ar(v);
    var x = 4 + rnd(80);
    el.style.left = x + '%';
    el.style.bottom = '-12%';
    board.appendChild(el);
    var b = { el: el, v: v, y: -12, speed: Math.random() * 0.05 };
    bal.balloons.push(b);
    el.onclick = function () {
      if (bal.over || el.dataset.dead) return;
      el.dataset.dead = '1';
      if (v === bal.target) {
        bal.score++; Snd.correct();
        var sc = $('balScore'); if (sc) sc.textContent = ar(bal.score);
        newTarget();
        el.classList.add('pop');
      } else {
        bal.lives--; Snd.wrong();
        var lv = $('balLives'); if (lv) lv.textContent = ar(Math.max(0, bal.lives));
        el.classList.add('bad');
        if (bal.lives <= 0) return endBalloons();
      }
      setTimeout(function () { el.remove(); }, 260);
      var k = bal.balloons.indexOf(b); if (k >= 0) bal.balloons.splice(k, 1);
    };
  }
  function endBalloons() {
    if (bal.over) return;
    bal.over = true; stopAll();
    var s = bal.score >= 18 ? 3 : bal.score >= 12 ? 2 : bal.score >= 6 ? 1 : 0;
    finish('balloons', s, bal.score * 20, s ? 'شاطر! ' + ar(bal.score) + ' بالونة' : 'خلاص الوقت',
      'بالونات صح: ' + ar(bal.score));
  }

  /* ================== ٤) ركّز وكرّر ================== */
  var sim = null;
  var PADS = [
    { c: '#4dabf7', d: '#1c7ed6', f: 392 },
    { c: '#ff8787', d: '#e03131', f: 494 },
    { c: '#69db7c', d: '#2f9e44', f: 587 },
    { c: '#ffd43b', d: '#f59f00', f: 659 }
  ];
  function startSimon() {
    sim = { seq: [], step: 0, round: 1, playing: false, over: false, input: 0 };
    open('simon', 'ركّز وكرّر', 'شوف الألوان بتنوّر وكرّر نفس الترتيب', '<b id="simRound">١</b> جولة');
    hbody.innerHTML = '<div class="simpads" id="simPads">' + PADS.map(function (p, i) {
      return '<button class="simpad" data-p="' + i + '" style="--c:' + p.c + ';--d:' + p.d + '"></button>';
    }).join('') + '</div><p class="hubhint" id="simHint">استنى…</p>';
    $('simPads').onclick = function (e) {
      var b = e.target.closest('[data-p]'); if (!b || sim.playing || sim.over) return;
      var i = +b.getAttribute('data-p');
      flashPad(i);
      if (sim.seq[sim.input] === i) {
        sim.input++;
        if (sim.input >= sim.seq.length) {
          sim.input = 0; sim.round++;
          var r = $('simRound'); if (r) r.textContent = ar(sim.round);
          if (sim.round > 8) return endSimon(true);
          setTimeout(nextSimon, 700);
        }
      } else {
        Snd.wrong(); endSimon(false);
      }
    };
    setTimeout(nextSimon, 700);
  }
  function flashPad(i, dur) {
    var pads = document.querySelectorAll('.simpad');
    var p = pads[i]; if (!p) return;
    p.classList.add('on');
    try { Snd.star(i); } catch (e) {}
    setTimeout(function () { p.classList.remove('on'); }, dur || 320);
  }
  function nextSimon() {
    if (!sim || sim.over) return;
    sim.seq.push(rnd(4));
    sim.playing = true; sim.input = 0;
    var h = $('simHint'); if (h) h.textContent = 'شوف الترتيب…';
    var i = 0;
    var t = setInterval(function () {
      if (!sim || sim.over) { clearInterval(t); return; }
      if (i >= sim.seq.length) {
        clearInterval(t);
        sim.playing = false;
        var hh = $('simHint'); if (hh) hh.textContent = 'دورك: كرّر ' + ar(sim.seq.length) + ' لمسات';
        return;
      }
      flashPad(sim.seq[i]);
      i++;
    }, 620);
    timers.push(t);
  }
  function endSimon(won) {
    if (!sim || sim.over) return;
    sim.over = true; stopAll();
    var reached = sim.round - 1;
    var s = reached >= 6 ? 3 : reached >= 4 ? 2 : reached >= 2 ? 1 : 0;
    finish('simon', s, reached * 30, won ? 'ذاكرتك حديدية!' : 'وصلت ' + ar(Math.max(1, reached)) + ' جولة',
      'أطول ترتيب افتكرته: ' + ar(Math.max(1, sim.seq.length)) + ' لمسة');
  }

  /* ================== ٥) لاقي المختلف ================== */
  var odd = null;
  var SHAPES = [
    '<circle cx="12" cy="12" r="8"/>',
    '<rect x="4.4" y="4.4" width="15.2" height="15.2" rx="2"/>',
    '<path d="M12 3.4 21 20.6H3z"/>',
    '<path d="M12 2.8 21.2 12 12 21.2 2.8 12z"/>',
    '<path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/>',
    '<path d="M12 3.2c4.6 0 8.8 3.4 8.8 8.8S16.6 20.8 12 20.8 3.2 17.4 3.2 12 7.4 3.2 12 3.2z" fill="none" stroke="currentColor" stroke-width="2.4"/>'
  ];
  function startOdd() {
    odd = { round: 0, got: 0, misses: 0, left: 60, over: false };
    open('odd', 'لاقي المختلف', 'في كل مرة فيه شكل مختلف — دوس عليه بسرعة', '<b id="oddScore">٠</b> ✔ · <b id="oddTime">٦٠</b> ث');
    every(1000, function () {
      if (odd.over) return;
      odd.left--;
      var t = $('oddTime'); if (t) t.textContent = ar(Math.max(0, odd.left));
      if (odd.left <= 0) endOdd();
    });
    drawOdd();
  }
  function drawOdd() {
    if (!odd || odd.over) return;
    odd.round++;
    var base = rnd(SHAPES.length);
    var diff = (base + 1 + rnd(SHAPES.length - 1)) % SHAPES.length;
    var n = 9;
    var oddAt = rnd(n);
    var html = '';
    for (var i = 0; i < n; i++) {
      var shape = i === oddAt ? SHAPES[diff] : SHAPES[base];
      html += '<button class="oddtile" data-o="' + (i === oddAt ? 1 : 0) + '"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true">' + shape + '</svg></button>';
    }
    hbody.innerHTML = '<p class="hubhint">الجولة ' + ar(odd.round) + '</p><div class="oddgrid" id="oddGrid">' + html + '</div>';
    $('oddGrid').onclick = function (e) {
      var b = e.target.closest('[data-o]'); if (!b || odd.over) return;
      if (b.getAttribute('data-o') === '1') {
        odd.got++; Snd.correct();
        var sc = $('oddScore'); if (sc) sc.textContent = ar(odd.got);
        setTimeout(drawOdd, 260);
      } else {
        odd.misses++; Snd.wrong();
        b.classList.add('bad');
        setTimeout(function () { b.classList.remove('bad'); }, 300);
      }
    };
  }
  function endOdd() {
    if (odd.over) return;
    odd.over = true; stopAll();
    var s = odd.got >= 14 ? 3 : odd.got >= 9 ? 2 : odd.got >= 5 ? 1 : 0;
    finish('odd', s, odd.got * 25, s ? 'عينك سريعة!' : 'خلاص الوقت',
      'لقيت المختلف ' + ar(odd.got) + ' مرة · غلط ' + ar(odd.misses));
  }

  /* ================== أنماط ================== */
  var css = document.createElement('style');
  css.textContent = [
    '#scr-games .games{gap:12px}',
    '.hubnext{background:linear-gradient(135deg,#eef3ff,#f7f0ff);border:1px solid #e0e8ff;border-radius:20px;padding:13px 14px;margin-bottom:14px}',
    '.hubnext.done{background:linear-gradient(135deg,#e9fbee,#eef7ff);border-color:#cdf0d8}',
    '.hubnext.readybox{background:linear-gradient(135deg,#e8f0ff,#eef3ff);border-color:#c3d5ff}',
    '.hubnext.readybox .hubnexttop span{background:#3b5bdb;color:#fff;border-radius:99px;padding:3px 10px}',
    '.hubafter{display:inline-block;margin-top:4px;color:#4c6ef5;font-weight:700}',
    '.hubnexttop{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14.5px;color:#2a3057}',
    '.hubnexttop span{font-size:13px;font-weight:800;color:#4c6ef5;white-space:nowrap}',
    '.hubbar{height:11px;border-radius:99px;background:#dde5fa;overflow:hidden;margin:9px 0 6px}',
    '.hubbar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#5b7cfa,#7b5cf0)}',
    '.hubnextsub{margin:0;font-size:12.5px;color:#5b6183;line-height:1.6}',
    '.hubgrid{display:grid;grid-template-columns:1fr 1fr;gap:11px}',
    '.hcard{display:flex;flex-direction:column;align-items:flex-start;gap:4px;background:#fff;border:1px solid #fff;border-radius:20px;padding:12px;box-shadow:0 8px 20px rgba(31,35,64,.08);text-align:right;font-family:inherit;cursor:pointer;min-height:132px;position:relative}',
    '.hcard:active{transform:translateY(1px)}',
    '.hcard.locked{background:#f6f8fd;border-color:#e7ecf9;box-shadow:none;opacity:.92}',
    '.hcard.ready{background:linear-gradient(160deg,#eef4ff,#e9f0ff);border-color:#cddcff}',
    '.hcard.ready .hicon{background:#dfe9ff;color:#3b5bdb}',
    '.hcard.ready .hneed{background:#3b5bdb;color:#fff}',
    '.hcard .hicon{width:42px;height:42px;border-radius:14px;background:#eef3ff;display:grid;place-items:center;color:#4c6ef5}',
    '.hcard.locked .hicon{background:#eceff8;color:#9aa3bd}',
    '.hcard .hicon svg{width:24px;height:24px}',
    '.hcard .hname{font-size:14.5px;font-weight:800;color:#1f2340;line-height:1.35}',
    '.hcard .hdesc{font-size:11.5px;color:#6b7280;line-height:1.45;min-height:32px}',
    '.hcard .hstars{font-size:14px;letter-spacing:1px;color:#dfe3ee}',
    '.hcard .hstars i{font-style:normal}.hcard .hstars i.on{color:#ffb703}',
    '.hcard .hneed{font-size:11.5px;font-weight:800;color:#4c6ef5;background:#eef3ff;border-radius:99px;padding:3px 9px}',
    '.hubnote{text-align:center;font-size:12px;color:#8a90ab;margin:14px 4px 0;line-height:1.6}',
    '.hubfoot{text-align:center;font-size:13px;color:#5b6183;margin:6px 0 10px}',
    '.hubhint{text-align:center;font-size:13px;color:#6b7280;font-weight:700;margin:10px 0}',
    '.hubend{text-align:center;padding:16px 8px;display:flex;flex-direction:column;align-items:center;gap:8px}',
    '.hubstars{display:flex;gap:6px;font-size:34px;line-height:1;color:#dfe3ee}',
    '.hubstars .on{color:#ffb703;text-shadow:0 3px 8px rgba(255,183,3,.45)}',
    '.hubcoins{font-weight:800;color:#b8860b;margin:0}',
    '.hubend .btn{min-width:190px}',
    /* رتّب الحروف */
    '.anaSlots{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:14px 0 18px;direction:rtl}',
    '.anaSlot{width:42px;height:52px;border-radius:12px;border:2px dashed #cdd7f2;background:#fff;display:grid;place-items:center;font-size:24px;font-weight:800;color:#1f2340}',
    '.anaTiles{display:flex;gap:9px;flex-wrap:wrap;justify-content:center}',
    '.anaTile{width:56px;height:56px;border-radius:16px;border:0;background:linear-gradient(180deg,#fff,#eef3ff);box-shadow:0 4px 0 #d7e0f7;font-size:25px;font-weight:800;color:#1f2340;font-family:inherit;cursor:pointer}',
    '.anaTile.used{opacity:.28}',
    '.anaTile.bad{animation:hshake .4s;background:#ffe3e3}',
    '@keyframes hshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}',
    /* الكلمة الناقصة */
    '.missword{display:flex;gap:6px;justify-content:center;direction:rtl;margin:22px 0 20px;flex-wrap:wrap}',
    '.missword span{font-size:34px;font-weight:800;color:#1f2340}',
    '.missgap{display:inline-grid;place-items:center;min-width:44px;height:52px;border-bottom:4px solid #4c6ef5;color:#4c6ef5}',
    '.missgap.ok{color:#12b886;border-color:#12b886}',
    '.missgap.no{color:#e03131;border-color:#e03131}',
    '.missopts{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;max-width:420px;margin:0 auto}',
    '.missopt{height:62px;border-radius:18px;border:2px solid #e2e7f5;background:#fff;font-size:26px;font-weight:800;color:#1f2340;font-family:inherit;cursor:pointer;box-shadow:0 4px 0 #e8edf9}',
    '.missopt.ok{background:#e9fbee;border-color:#51cf66;color:#1b7a45}',
    '.missopt.no{background:#fdecec;border-color:#ff8787;color:#b02a2a}',
    /* بالونات */
    '.balboard{position:relative;height:62vh;min-height:340px;border-radius:22px;background:linear-gradient(180deg,#eaf3ff,#dfe9ff);overflow:hidden;box-shadow:inset 0 0 0 2px #dbe4f8}',
    '.baltarget{position:absolute;top:10px;left:50%;transform:translateX(-50%);background:#fff;border-radius:99px;padding:7px 16px;font-size:15px;color:#5b6183;box-shadow:0 4px 12px rgba(31,35,64,.12);white-space:nowrap}',
    '.baltarget b{color:#4c6ef5;font-size:19px}',
    '.balloon{position:absolute;width:58px;height:68px;border-radius:50% 50% 46% 46%;border:0;background:radial-gradient(circle at 34% 28%,#ffe9ec,#ff8787 60%,#e03131);color:#fff;font-size:21px;font-weight:800;font-family:inherit;box-shadow:0 8px 18px rgba(224,49,49,.28);cursor:pointer;transition:transform .18s}',
    '.balloon.b2{background:radial-gradient(circle at 34% 28%,#e7f5ff,#74c0fc 60%,#1c7ed6);box-shadow:0 8px 18px rgba(28,126,214,.28)}',
    '.balloon.pop{transform:scale(1.5);opacity:0}',
    '.balloon.bad{transform:scale(.7);opacity:0}',
    /* ركّز وكرر */
    '.simpads{display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:360px;margin:18px auto}',
    '.simpad{height:110px;border-radius:22px;border:0;background:var(--c);box-shadow:0 8px 0 var(--d);cursor:pointer;transition:transform .08s,filter .08s}',
    '.simpad.on{filter:brightness(1.35);transform:translateY(3px);box-shadow:0 4px 0 var(--d)}',
    /* لاقي المختلف */
    '.oddgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:360px;margin:0 auto}',
    '.oddtile{aspect-ratio:1;border-radius:18px;border:2px solid #e6ecf9;background:#fff;display:grid;place-items:center;color:#4c6ef5;cursor:pointer;box-shadow:0 4px 0 #e8edf9}',
    '.oddtile svg{width:46%;height:46%}',
    '.oddtile.bad{background:#ffe3e3;border-color:#ff8787;color:#e03131}',
    '@media (max-width:360px){.hubgrid{grid-template-columns:1fr}.hcard{min-height:0}}'
  ].join('\n');
  document.head.appendChild(css);

  window.Hub = { render: render, play: play, ROSTER: ROSTER, owned: owned, best: best };
  document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { try { render(); } catch (e) {} }, 60); });
})();
