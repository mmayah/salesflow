/* نجّوم المذاكرة — ألعاب مصغّرة جديدة: مغامرة الوحوش (وسيتم إضافة الباقي) */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ar = function (n) { return App.ar(n); };
  function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* أسئلة من صف الطالب الحالي */
  function pool() {
    var gid = App.gradeId(), subs = App.subjectsOf(gid) || [], out = [];
    subs.forEach(function (s) {
      (s.stages || []).forEach(function (st) {
        (st.questions || []).forEach(function (q) {
          if (q.type === 'mcq' || q.type === 'tf') out.push({ q: q, sub: s.name });
        });
      });
    });
    return out;
  }
  function pick(n) {
    var p = shuf(pool());
    if (!p.length) return [];
    var out = [];
    for (var i = 0; i < n; i++) out.push(p[i % p.length]);
    return out;
  }
  function okIndex(item) { return item.type === 'tf' ? (item.answer ? 0 : 1) : item.answer; }
  function optsOf(item) { return item.type === 'tf' ? ['صح ✔', 'خطأ ✘'] : item.options; }

  /* ---------- الحالة والتخزين ---------- */
  function mgStore() { var s = Store.get(); if (!s.mg || typeof s.mg !== 'object') s.mg = {}; return s; }
  function best(id) { var s = mgStore(); return (s.mg[id] && s.mg[id].best) || 0; }
  function saveScore(id, stars, score) {
    var s = mgStore(), cur = s.mg[id] || { best: 0, score: 0 };
    var improved = stars > cur.best || (stars === cur.best && score > (cur.score || 0));
    if (improved) { cur.best = Math.max(cur.best, stars); cur.score = Math.max(cur.score || 0, score); s.mg[id] = cur; Store.save(); }
    return improved;
  }
  function award(stars) {
    var s = mgStore(), coins = stars >= 3 ? 15 : stars === 2 ? 10 : stars === 1 ? 5 : 0;
    if (coins) { s.coins += coins; Store.save(); if (App.renderTopbar) App.renderTopbar(); }
    return coins;
  }

  /* ---------- شاشة عامة ---------- */
  var host = null, body = null, titleEl = null, subEl = null, rightEl = null;
  function ensureScreen() {
    if (host) return;
    host = document.createElement('section');
    host.className = 'screen';
    host.id = 'scr-mg';
    host.innerHTML =
      '<div class="screenhead">' +
      '<button class="iconbtn back" data-back="games" aria-label="رجوع">→</button>' +
      '<div class="headtext"><h2 id="mgTitle">لعبة</h2><p id="mgSub">العب واتعلم</p></div>' +
      '<div class="mapstars" id="mgRight"></div>' +
      '</div><div id="mgBody"></div>';
    var anchor = document.getElementById('scr-games');
    anchor.parentNode.insertBefore(host, anchor.nextSibling);
    body = $('mgBody'); titleEl = $('mgTitle'); subEl = $('mgSub'); rightEl = $('mgRight');
  }
  function open(id, title, sub, right) {
    ensureScreen();
    titleEl.textContent = title; subEl.textContent = sub || ''; rightEl.innerHTML = right || '';
    body.innerHTML = '';
    App.show('scr-mg');
    App.setGuard('اللعبة', 'scr-mg', { back: 'games', onExit: function () { stopAll(); } });
  }
  var timers = [];
  function every(ms, fn) { var t = setInterval(fn, ms); timers.push(t); return t; }
  function stopAll() { timers.forEach(clearInterval); timers = []; }


  /* ---------- رسومات الوحوش (SVG بدل الإيموجي) ---------- */
  function svgMon(kind) {
    var defs = '<defs><linearGradient id="mg' + kind + '" x1="0" y1="0" x2="0" y2="1">';
    if (kind === 0) defs += '<stop offset="0" stop-color="#ff8a8a"/><stop offset="1" stop-color="#c2255c"/>';
    else if (kind === 1) defs += '<stop offset="0" stop-color="#b197fc"/><stop offset="1" stop-color="#5f3dc4"/>';
    else defs += '<stop offset="0" stop-color="#8ce99a"/><stop offset="1" stop-color="#2b8a3e"/>';
    defs += '</linearGradient></defs>';
    var body = '';
    if (kind === 0) {
      body = '<path d="M26 44 L18 12 L44 32 Z" fill="#a61e4d"/><path d="M94 44 L102 12 L76 32 Z" fill="#a61e4d"/>' +
        '<ellipse cx="60" cy="68" rx="42" ry="38" fill="url(#mg0)"/>' +
        '<ellipse cx="60" cy="86" rx="26" ry="16" fill="#ffd8e4" opacity=".55"/>' +
        '<circle cx="44" cy="60" r="9" fill="#fff"/><circle cx="76" cy="60" r="9" fill="#fff"/>' +
        '<circle cx="46" cy="62" r="4.5" fill="#3b0a22"/><circle cx="74" cy="62" r="4.5" fill="#3b0a22"/>' +
        '<path d="M40 82 Q60 94 80 82" stroke="#3b0a22" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M50 84 L54 92 L58 84Z" fill="#fff"/><path d="M62 84 L66 92 L70 84Z" fill="#fff"/>';
    } else if (kind === 1) {
      body = '<path d="M22 104 Q30 78 26 60 A34 34 0 0 1 94 60 Q90 78 98 104 Q88 96 80 104 Q70 96 60 104 Q50 96 40 104 Q32 96 22 104Z" fill="url(#mg1)" opacity=".95"/>' +
        '<circle cx="47" cy="56" r="7" fill="#2b1a52"/><circle cx="73" cy="56" r="7" fill="#2b1a52"/>' +
        '<ellipse cx="60" cy="76" rx="9" ry="12" fill="#2b1a52" opacity=".8"/>' +
        '<circle cx="35" cy="70" r="6" fill="#f3d9ff" opacity=".5"/><circle cx="85" cy="70" r="6" fill="#f3d9ff" opacity=".5"/>';
    } else {
      body = '<path d="M24 46 L14 22 L36 34Z" fill="#2f6f3e"/><path d="M96 46 L106 22 L84 34Z" fill="#2f6f3e"/>' +
        '<path d="M60 22 C88 22 102 46 98 70 C94 94 78 106 60 106 C42 106 26 94 22 70 C18 46 32 22 60 22Z" fill="url(#mg2)"/>' +
        '<ellipse cx="60" cy="78" rx="24" ry="18" fill="#b2f2bb"/>' +
        '<circle cx="46" cy="56" r="8" fill="#fff"/><circle cx="74" cy="56" r="8" fill="#fff"/>' +
        '<circle cx="46" cy="57" r="4" fill="#0b2e13"/><circle cx="74" cy="57" r="4" fill="#0b2e13"/>' +
        '<path d="M42 80 L48 92 L54 80Z" fill="#fff"/><path d="M66 80 L72 92 L78 80Z" fill="#fff"/>' +
        '<path d="M30 40 Q40 34 50 40" stroke="#2f6f3e" stroke-width="4" fill="none"/><path d="M70 40 Q80 34 90 40" stroke="#2f6f3e" stroke-width="4" fill="none"/>';
    }
    return '<svg viewBox="0 0 120 120" width="118" height="118" aria-hidden="true">' + defs + body + '</svg>';
  }

  var COIN = '<svg viewBox="0 0 20 20" width="15" height="15" style="vertical-align:-2px"><circle cx="10" cy="10" r="9" fill="#f7c948" stroke="#e8a300" stroke-width="2"/><text x="10" y="14" font-size="10" text-anchor="middle" fill="#8a5a00" font-weight="bold">$</text></svg>';
  function starRow(n) {
    var out = '<div class="mgstars">';
    for (var i = 0; i < 3; i++) out += '<span class="' + (i < n ? 'on' : '') + '">★</span>';
    return out + '</div>';
  }
  function svgEnd(win) {
    if (win) return '<svg viewBox="0 0 120 120" width="104" height="104"><defs><linearGradient id="mgtr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#e8a300"/></linearGradient></defs>' +
      '<path d="M34 26 H86 V44 A26 26 0 0 1 34 44Z" fill="url(#mgtr)"/>' +
      '<path d="M34 30 H20 V42 A16 16 0 0 0 36 56" fill="none" stroke="#e8a300" stroke-width="6"/>' +
      '<path d="M86 30 H100 V42 A16 16 0 0 1 84 56" fill="none" stroke="#e8a300" stroke-width="6"/>' +
      '<rect x="54" y="66" width="12" height="16" fill="#e8a300"/><rect x="40" y="82" width="40" height="10" rx="4" fill="#f59f00"/>' +
      '<circle cx="52" cy="44" r="4" fill="#8a5a00"/><circle cx="68" cy="44" r="4" fill="#8a5a00"/><path d="M50 54 Q60 62 70 54" stroke="#8a5a00" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
    return '<svg viewBox="0 0 120 120" width="104" height="104"><defs><linearGradient id="mgsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9ecef"/><stop offset="1" stop-color="#adb5bd"/></linearGradient></defs>' +
      '<path d="M60 20 C82 20 96 38 96 58 C96 72 90 80 90 92 L82 92 L82 102 L70 102 L70 92 L60 92 L56 102 L44 102 L44 92 L32 92 C30 80 24 72 24 58 C24 38 38 20 60 20Z" fill="url(#mgsk)"/>' +
      '<ellipse cx="46" cy="56" rx="10" ry="12" fill="#212529"/><ellipse cx="74" cy="56" rx="10" ry="12" fill="#212529"/>' +
      '<path d="M52 78 L60 70 L68 78" stroke="#495057" stroke-width="4" fill="none"/></svg>';
  }

  /* ---------- مغامرة الوحوش ---------- */
  var BOSSES = [
    { n: 'وحش الحفظ', hp: 100 },
    { n: 'عفريت الشك', hp: 100 },
    { n: 'تنّين الامتحان', hp: 120 }
  ];
  var st = null, act = null;
  function startBoss() {
    var qs = pick(14);
    if (qs.length < 4) { App.toast('محتاج محتوى في صفك الأول'); return; }
    st = { qs: qs, qi: 0, mi: 0, php: 100, mhp: BOSSES[0].hp, hits: 0, over: false };
    act = st;
    open('boss', 'مغامرة الوحوش', 'اهزم ٣ وحوش بالأسئلة الصح', '<span class="mghp"><i id="mgHpFill" style="width:100%"></i></span><b id="mgHp">١٠٠</b>');
    drawBoss();
  }
  function drawBoss() {
    if (st.over) return;
    var flash = st.flash || ''; st.flash = '';
    var b = BOSSES[st.mi], item = st.qs[st.qi].q;
    var pct = Math.max(0, st.mhp) / b.hp * 100, hpct = Math.max(0, st.php);
    body.innerHTML =
      '<div class="mgmon">' +
        '<div class="mgmonface">' + svgMon(st.mi) + '</div>' +
        '<div class="mgmonbar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="mgmonname">' + b.n + ' · ' + ar(st.mi + 1) + '/' + ar(BOSSES.length) + '</div>' +
        (st.flash ? '<div class="mgflash">' + App.esc(App.plainText ? App.plainText(st.flash) : st.flash) + '</div>' : '') +
      '</div>' +
      '<div class="mgqcard"><div class="mgqtopic">' + App.esc(item.topic || 'سؤال') + '</div>' +
        '<div class="mgqtext">' + App.esc(item.q) + '</div></div>' +
      '<div class="mgopts" id="mgOpts"></div>' +
      '<div class="mgfb" id="mgFb" hidden></div>';
    var opts = optsOf(item), order = shuf(opts.map(function (_, i) { return i; }));
    $('mgOpts').innerHTML = order.map(function (k, i) {
      return '<button class="opt mgopt" data-ans="' + k + '"><span class="k">' + ar(i + 1) + '</span><span>' + App.esc(opts[k]) + '</span></button>';
    }).join('');
    $('mgOpts').onclick = function (e) {
      var btn = e.target.closest('[data-ans]'); if (!btn || st.locked) return;
      answer(+btn.getAttribute('data-ans'));
    };
  }
  function answer(k) {
    var item = st.qs[st.qi].q, good = k === okIndex(item);
    st.locked = true;
    Array.prototype.forEach.call(document.querySelectorAll('.mgopt'), function (b) {
      b.disabled = true;
      if (+b.getAttribute('data-ans') === okIndex(item)) b.classList.add('correct');
      else if (+b.getAttribute('data-ans') === k) b.classList.add('wrong');
    });
    if (good) { Snd.correct(); st.hits++; st.mhp -= 50; } else { Snd.wrong(); st.php -= 20; }
    var hp = document.getElementById('mgHp'); if (hp) hp.textContent = ar(Math.max(0, st.php));
    var hf = document.getElementById('mgHpFill'); if (hf) hf.style.width = Math.max(0, st.php) + '%';
    var fb = $('mgFb');
    fb.hidden = false;
    fb.className = 'mgfb ' + (good ? 'ok' : 'no');
    fb.innerHTML = '<b>' + (good ? 'ضربة قوية! <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.4 3l6.2 6.2-1.8 1.8L2.6 4.8zM19.6 3l-6.2 6.2 1.8 1.8 6.2-6.2z"/><path d="M7 13.4l3.6 3.6M13.4 13.4L9.8 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' : 'الوحش ضربك <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.2 4.5 4.5-1.6-1.6 4.5 4.5 2.2-4.5 2.2 1.6 4.5-4.5-1.6L12 21.4l-2.2-4.5-4.5 1.6 1.6-4.5L2.4 11.8l4.5-2.2-1.6-4.5 4.5 1.6z"/></svg>') + '</b><span>' + App.esc(item.explain || '') + '</span>' +
      '<button class="btn primary" id="mgNext">' + (st.php <= 0 || (st.mi === BOSSES.length - 1 && st.mhp <= 0) ? 'النتيجة' : 'كمّل') + '</button>';
    $('mgNext').onclick = next;
  }
  function next() {
    st.locked = false;
    if (st.php <= 0) return finishBoss(false);
    if (st.mhp <= 0) {
      if (st.mi === BOSSES.length - 1) return finishBoss(true);
      var killed = BOSSES[st.mi].n; st.mi++; st.mhp = BOSSES[st.mi].hp; Snd.win(); st.flash = 'خلصت ' + killed + '! اللي جاي أقوى <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.4 16.2a6 6 0 0 1 6-6h2.4l2.2-3.4 3 2-2.2 3.4v4.2a4 4 0 0 1-4 4H8.4a4 4 0 0 1-4-4z"/></svg>';
    }
    st.qi++;
    if (st.qi >= st.qs.length) return finishBoss(st.mhp <= 0);
    drawBoss();
  }
  function finishBoss(won) {
    st.over = true; stopAll();
    var stars = won ? (st.php >= 80 ? 3 : st.php >= 50 ? 2 : 1) : 0;
    var score = st.hits * 100 + Math.max(0, st.php);
    var prevBest = best('boss');
    var rec = saveScore('boss', stars, score);
    var coins = award(stars);
    body.innerHTML =
      '<div class="mgend ' + (won ? 'win' : 'lose') + '">' +
        '<div class="mgendface">' + svgEnd(won) + '</div>' +
        '<h3>' + (won ? 'غلبت الوحوش كلهم!' : 'الوحوش غلبوك المرة دي') + '</h3>' +
        starRow(stars) +
        '<p>إجابات صح: <b>' + ar(st.hits) + '</b> · النقاط: <b>' + ar(score) + '</b>' + (stars > prevBest ? ' · <b>رقم قياسي جديد!</b>' : '') + '</p>' +
        '<p>أفضل نتيجة عندك: ' + ar(Math.max(prevBest, stars)) + ' من ٣</p>' +
        (coins ? '<p class="mgcoins">+' + ar(coins) + ' ' + COIN + '</p>' : '') +
        '<button class="btn primary" id="mgAgain">العب تاني</button>' +
        '<button class="btn" id="mgOut">رجوع للألعاب</button>' +
      '</div>';
    if (won) Snd.win();
    $('mgAgain').onclick = function () { Snd.click(); startBoss(); };
    $('mgOut').onclick = function () { Snd.click(); stopAll(); App.clearGuard(); App.show('games'); };
    App.checkBadges && App.checkBadges();
    if (window.Games) Games.render();
  }


  /* ---------- سباق الكلمات ---------- */
  var wr = null;
  function carSVG(color, dark) {
    return '<svg viewBox="0 0 60 34" width="54" height="31" aria-hidden="true">' +
      '<rect x="6" y="12" width="48" height="14" rx="6" fill="' + color + '"/>' +
      '<path d="M16 12 L22 4 H40 L46 12Z" fill="' + dark + '"/>' +
      '<circle cx="17" cy="27" r="5" fill="#212529"/><circle cx="43" cy="27" r="5" fill="#212529"/>' +
      '<circle cx="17" cy="27" r="2" fill="#adb5bd"/><circle cx="43" cy="27" r="2" fill="#adb5bd"/>' +
      '<rect x="46" y="15" width="6" height="3" rx="1.5" fill="#ffe066"/></svg>';
  }
  function startWordRace() {
    var qs = pick(12);
    if (qs.length < 4) { App.toast('محتاج محتوى في صفك الأول'); return; }
    wr = { qs: qs, qi: 0, me: 0, rival: 0, goal: 8, over: false, locked: false, hits: 0 };
    act = wr;
    open('wordrace', 'سباق الكلمات', 'كل إجابة صح بتحرّك عربيتك — العربية التانية ماشية لوحدها', '<span id="wrScore">٠</span> ✔');
    drawWordRace();
    every(4200, function () { if (!wr || wr.over) return; wr.rival++; paintCars(); if (wr.rival >= wr.goal) finishWordRace(false); });
  }
  function drawWordRace() {
    var item = wr.qs[wr.qi].q;
    body.innerHTML =
      '<div class="wrroad" id="wrRoad">' +
        '<div class="wrline"></div>' +
        '<div class="wrcar wrmine" id="wrMine">' + carSVG('#4c6ef5', '#3b5bdb') + '</div>' +
        '<div class="wrcar wrrival" id="wrRival">' + carSVG('#e8590c', '#d9480f') + '</div>' +
        '<div class="wrflag"><svg viewBox="0 0 24 30" width="20" height="25"><rect x="2" y="2" width="2.5" height="26" rx="1.2" fill="#868e96"/><g fill="#212529"><rect x="5" y="2" width="6" height="6"/><rect x="17" y="2" width="6" height="6"/><rect x="11" y="8" width="6" height="6"/><rect x="5" y="14" width="6" height="6"/><rect x="17" y="14" width="6" height="6"/></g><g fill="#fff"><rect x="11" y="2" width="6" height="6"/><rect x="5" y="8" width="6" height="6"/><rect x="17" y="8" width="6" height="6"/><rect x="11" y="14" width="6" height="6"/></g></svg></div>' +
      '</div>' +
      '<div class="mgqcard"><div class="mgqtopic">' + App.esc(item.topic || 'سؤال') + '</div>' +
        '<div class="mgqtext">' + App.esc(item.q) + '</div></div>' +
      '<div class="mgopts" id="mgOpts"></div>' +
      '<div class="mgfb" id="mgFb" hidden></div>';
    var opts = optsOf(item), order = shuf(opts.map(function (_, i) { return i; }));
    $('mgOpts').innerHTML = order.map(function (k, i) {
      return '<button class="opt mgopt" data-ans="' + k + '"><span class="k">' + ar(i + 1) + '</span><span>' + App.esc(opts[k]) + '</span></button>';
    }).join('');
    $('mgOpts').onclick = function (e) {
      var b = e.target.closest('[data-ans]'); if (!b || wr.locked) return;
      wrAnswer(+b.getAttribute('data-ans'));
    };
    paintCars();
  }
  function paintCars() {
    var mine = document.getElementById('wrMine'), rival = document.getElementById('wrRival');
    if (!mine || !rival) return;
    var w = document.getElementById('wrRoad').clientWidth || 340;
    var span = Math.max(0, w - 62);
    mine.style.transform = 'translateX(' + (-span * Math.min(1, wr.me / wr.goal)) + 'px)';
    rival.style.transform = 'translateX(' + (-span * Math.min(1, wr.rival / wr.goal)) + 'px)';
    var sc = document.getElementById('wrScore'); if (sc) sc.textContent = ar(wr.hits);
  }
  function wrAnswer(k) {
    var item = wr.qs[wr.qi].q, good = k === okIndex(item);
    wr.locked = true;
    Array.prototype.forEach.call(document.querySelectorAll('.mgopt'), function (b) {
      b.disabled = true;
      if (+b.getAttribute('data-ans') === okIndex(item)) b.classList.add('correct');
      else if (+b.getAttribute('data-ans') === k) b.classList.add('wrong');
    });
    if (good) { Snd.correct(); wr.me++; wr.hits++; } else { Snd.wrong(); wr.rival++; }
    paintCars();
    var fb = $('mgFb'); fb.hidden = false; fb.className = 'mgfb ' + (good ? 'ok' : 'no');
    fb.innerHTML = '<b>' + (good ? 'سبقت! <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4c3 2.3 4.6 5.5 4.6 9.1L12 16.2l-4.6-4.7c0-3.6 1.6-6.8 4.6-9.1z"/><path d="M8.2 11.8 4.6 15.4l1 3.1 3-1.2M15.8 11.8l3.6 3.6-1 3.1-3-1.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>' : 'العربية التانية سبقتك') + '</b><span>' + App.esc(item.explain || '') + '</span>' +
      '<button class="btn primary" id="mgNext">' + (wr.me >= wr.goal ? 'النتيجة' : 'السؤال اللي بعده') + '</button>';
    $('mgNext').onclick = function () {
      if (wr.me >= wr.goal) return finishWordRace(true);
      if (wr.rival >= wr.goal) return finishWordRace(false);
      wr.locked = false; wr.qi++;
      if (wr.qi >= wr.qs.length) wr.qi = 0;
      drawWordRace();
    };
  }
  function finishWordRace(won) {
    wr.over = true; stopAll();
    var gap = Math.max(0, wr.goal - wr.rival);
    var stars = won ? (gap >= 4 ? 3 : gap >= 2 ? 2 : 1) : 0;
    var score = wr.hits * 120 + gap * 30;
    var prevBest = best('wordrace');
    var rec = saveScore('wordrace', stars, score);
    var coins = award(stars);
    body.innerHTML =
      '<div class="mgend ' + (won ? 'win' : 'lose') + '">' +
        '<div class="mgendface">' + svgEnd(won) + '</div>' +
        '<h3>' + (won ? 'كسبت السباق!' : 'خسرت السباق المرة دي') + '</h3>' +
        starRow(stars) +
        '<p>إجابات صح: <b>' + ar(wr.hits) + '</b> · النقاط: <b>' + ar(score) + '</b>' + (stars > prevBest ? ' · <b>رقم قياسي جديد!</b>' : '') + '</p>' +
        '<p>أفضل نتيجة عندك: ' + ar(Math.max(prevBest, stars)) + ' من ٣</p>' +
        (coins ? '<p class="mgcoins">+' + ar(coins) + ' ' + COIN + '</p>' : '') +
        '<button class="btn primary" id="mgAgain">العب تاني</button>' +
        '<button class="btn" id="mgOut">رجوع للألعاب</button></div>';
    if (won) Snd.win();
    $('mgAgain').onclick = function () { Snd.click(); startWordRace(); };
    $('mgOut').onclick = function () { Snd.click(); stopAll(); App.clearGuard(); App.show('games'); };
    App.checkBadges && App.checkBadges();
    if (window.Games) Games.render();
  }


  /* ---------- برج الأرقام ---------- */
  var nt = null;
  function mathPool() {
    var gid = App.gradeId(), subs = App.subjectsOf(gid) || [], out = [];
    subs.forEach(function (sub) {
      if (!/math|رياض|حساب/i.test(sub.id + ' ' + sub.name)) return;
      (sub.stages || []).forEach(function (st) {
        (st.questions || []).forEach(function (q) {
          if (q.type === 'mcq' && q.options && q.options.length >= 2) out.push(q);
        });
      });
    });
    return out;
  }
  function genEq() {
    var lvl = (nt && nt.hits) || 0, a, b, op, ans;
    if (lvl < 3) { a = 2 + Math.floor(Math.random() * 8); b = 2 + Math.floor(Math.random() * 8); op = '+'; ans = a + b; }
    else if (lvl < 6) { a = 5 + Math.floor(Math.random() * 10); b = 2 + Math.floor(Math.random() * 8); op = '−'; ans = a - b; }
    else { a = 2 + Math.floor(Math.random() * 7); b = 2 + Math.floor(Math.random() * 7); op = '×'; ans = a * b; }
    return { text: a + ' ' + op + ' ' + b, ans: String(ans) };
  }
  function startNumTower() {
    nt = { qi: 0, hits: 0, misses: 0, over: false, pool: shuf(mathPool()), locked: false, lives: 3 };
    act = nt;
    open('numtower', 'برج الأرقام', 'جاوب قبل ما الكتلة تنزل — ٣ فرص بس', '<span id="ntScore">٠</span> ✔ · <b id="ntLives">٣</b>');
    nextTower();
  }
  function nextTower() {
    if (nt.over) return;
    nt.locked = false;
    var q = nt.pool[nt.qi % Math.max(1, nt.pool.length)];
    nt.cur = null;
    var text, ans, opts;
    if (q && Math.random() < 0.55) {
      var okv = q.options[q.answer];
      text = q.q.length > 46 ? q.q.slice(0, 46) + '…' : q.q;
      ans = okv;
      opts = shuf(q.options.slice(0, 4));
      nt.cur = { explain: q.explain, topic: q.topic };
    } else {
      var e = genEq(); text = e.text; ans = e.ans;
      opts = [ans];
      var guard = 0;
      while (opts.length < 4 && guard++ < 200) { var d = String(+ans + (Math.floor(Math.random() * 9) - 4)); if (d !== ans && opts.indexOf(d) < 0 && +d >= 0) opts.push(d); }
      var step = 1;
      while (opts.length < 4 && step < 400) { var alt = String(+ans + step); if (opts.indexOf(alt) < 0) opts.push(alt); step++; }
      opts = shuf(opts);
    }
    nt.ans = ans; nt.opts = opts;
    body.innerHTML =
      '<div class="nttower" id="ntTower"><div class="ntblock" id="ntBlock"><span>' + App.esc(text) + '</span></div><div class="ntfloor" id="ntFloor"></div></div>' +
      '<div class="mgopts ntopts" id="ntOpts">' + opts.map(function (o, i) {
        return '<button class="opt ntopt" data-v="' + App.esc(o) + '"><span class="k">' + ar(i + 1) + '</span><span>' + App.esc(o) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="mgfb" id="mgFb" hidden></div>';
    var blk = $('ntBlock');
    requestAnimationFrame(function () { blk.classList.add('fall'); });
    nt.fallTimer = setTimeout(function () { if (!nt.locked && !nt.over) ntWrong('فات الوقت!'); }, 7000);
    $('ntOpts').onclick = function (e) {
      var b = e.target.closest('[data-v]'); if (!b || nt.locked) return;
      var v = b.getAttribute('data-v');
      Array.prototype.forEach.call(document.querySelectorAll('.ntopt'), function (x) {
        x.disabled = true;
        if (x.getAttribute('data-v') === nt.ans) x.classList.add('correct');
        else if (x === b) x.classList.add('wrong');
      });
      if (v === nt.ans) ntRight(); else ntWrong('غلط');
    };
  }
  function ntRight() {
    nt.locked = true; clearTimeout(nt.fallTimer);
    Snd.correct(); nt.hits++;
    var blk = $('ntBlock'); if (blk) { blk.classList.add('landed'); }
    var sc = document.getElementById('ntScore'); if (sc) sc.textContent = ar(nt.hits);
    var fb = $('mgFb'); fb.hidden = false; fb.className = 'mgfb ok';
    fb.innerHTML = '<b>كتلة صح!</b><span>' + App.esc((nt.cur && nt.cur.explain) || 'الإجابة الصح: ' + nt.ans) + '</span>' +
      '<button class="btn primary" id="mgNext">الكتلة اللي بعدها</button>';
    $('mgNext').onclick = function () { if (nt.hits >= 12) return finishTower(); nt.qi++; nextTower(); };
  }
  function ntWrong(msg) {
    nt.locked = true; clearTimeout(nt.fallTimer);
    Snd.wrong(); nt.misses++; nt.lives--;
    var lv = document.getElementById('ntLives'); if (lv) lv.textContent = ar(Math.max(0, nt.lives));
    var blk = $('ntBlock'); if (blk) blk.classList.add('smashed');
    var fb = $('mgFb'); fb.hidden = false; fb.className = 'mgfb no';
    fb.innerHTML = '<b>' + App.esc(msg) + '</b><span>الإجابة الصح: ' + App.esc(nt.ans) + (nt.cur && nt.cur.explain ? ' · ' + App.esc(nt.cur.explain) : '') + '</span>' +
      '<button class="btn primary" id="mgNext">' + (nt.lives <= 0 ? 'النتيجة' : 'كمّل') + '</button>';
    $('mgNext').onclick = function () { if (nt.lives <= 0) return finishTower(); nt.qi++; nextTower(); };
  }
  function finishTower() {
    nt.over = true; stopAll();
    var stars = nt.hits >= 10 ? 3 : nt.hits >= 6 ? 2 : nt.hits >= 3 ? 1 : 0;
    var score = nt.hits * 100;
    var prevBest = best('numtower');
    var rec = saveScore('numtower', stars, score);
    var coins = award(stars);
    body.innerHTML =
      '<div class="mgend ' + (stars ? 'win' : 'lose') + '">' +
        '<div class="mgendface">' + svgEnd(stars > 0) + '</div>' +
        '<h3>' + (nt.hits >= 12 ? 'برجك كامل! ' + ar(nt.hits) + ' كتلة' : stars ? 'برجك وصل ' + ar(nt.hits) + ' كتلة' : 'البرج وقع بسرعة') + '</h3>' +
        starRow(stars) +
        '<p>كتل صح: <b>' + ar(nt.hits) + '</b> · النقاط: <b>' + ar(score) + '</b>' + (stars > prevBest ? ' · <b>رقم قياسي جديد!</b>' : '') + '</p>' +
        '<p>أفضل نتيجة عندك: ' + ar(Math.max(prevBest, stars)) + ' من ٣</p>' +
        (coins ? '<p class="mgcoins">+' + ar(coins) + ' ' + COIN + '</p>' : '') +
        '<button class="btn primary" id="mgAgain">العب تاني</button>' +
        '<button class="btn" id="mgOut">رجوع للألعاب</button></div>';
    if (stars) Snd.win();
    $('mgAgain').onclick = function () { Snd.click(); startNumTower(); };
    $('mgOut').onclick = function () { Snd.click(); stopAll(); App.clearGuard(); App.show('games'); };
    App.checkBadges && App.checkBadges();
    if (window.Games) Games.render();
  }


  /* ---------- مطابقة المفاهيم ---------- */
  var cp = null;
  function pairsPool() {
    var gid = App.gradeId(), subs = App.subjectsOf(gid) || [], pairs = [], extra = [];
    subs.forEach(function (sub) {
      (sub.stages || []).forEach(function (st) {
        (st.questions || []).forEach(function (q) {
          if (q.type === 'match' && Array.isArray(q.pairs)) {
            q.pairs.forEach(function (pr) { if (pr && pr[0] && pr[1]) pairs.push({ l: pr[0], r: pr[1] }); });
          } else if (q.type === 'mcq' && q.options && q.options[q.answer] && q.q.length <= 60) {
            extra.push({ l: q.q.replace(/[:：?؟]\s*$/, ''), r: q.options[q.answer] });
          }
        });
      });
    });
    /* التوصيل الحقيقي الأول، وبعده أسئلة قصيرة لو محتاجين */
    var out = shuf(pairs).slice(0, 6);
    if (out.length < 4) out = out.concat(shuf(extra).slice(0, 5 - out.length));
    return out;
  }
  function short(x, n) { x = String(x || ''); return x.length > n ? x.slice(0, n) + '…' : x; }
  function startConcepts() {
    var all = pairsPool();
    if (all.length < 4) { App.toast('محتاج محتوى في صفك الأول'); return; }
    var picked = all.slice(0, 5);
    cp = { pairs: picked, sel: null, done: 0, misses: 0, over: false, left: 100 };
    act = cp;
    open('concepts', 'مطابقة المفاهيم', 'وصّل كل مصطلح بمعناه قبل ما الوقت يخلص', '<span id="cpTime">١٠٠</span> ث');
    drawConcepts();
    every(1000, function () {
      if (!cp || cp.over) return;
      cp.left--;
      var t = document.getElementById('cpTime'); if (t) t.textContent = ar(Math.max(0, cp.left));
      if (cp.left <= 0) finishConcepts(false);
    });
  }
  function drawConcepts() {
    var L = cp.pairs.map(function (p, i) { return { t: short(p.l, 52), k: i }; });
    var R = shuf(cp.pairs.map(function (p, i) { return { t: short(p.r, 46), k: i }; }));
    body.innerHTML =
      '<div class="cpgrid">' +
        '<div class="cpcol" id="cpL">' + L.map(function (o) {
          return '<button class="cptile" data-side="l" data-k="' + o.k + '">' + App.esc(o.t) + '</button>';
        }).join('') + '</div>' +
        '<div class="cpcol" id="cpR">' + R.map(function (o) {
          return '<button class="cptile" data-side="r" data-k="' + o.k + '">' + App.esc(o.t) + '</button>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="cphint" id="cpHint">دوس على مصطلح من الشمال، وبعدها معناه من اليمين.</div>';
    body.onclick = function (e) {
      var b = e.target.closest('[data-side]'); if (!b || cp.over || b.disabled) return;
      var side = b.getAttribute('data-side'), k = +b.getAttribute('data-k');
      if (side === 'l') {
        Array.prototype.forEach.call(document.querySelectorAll('#cpL .cptile'), function (x) { x.classList.remove('sel'); });
        b.classList.add('sel'); cp.sel = { k: k, el: b }; Snd.click(); return;
      }
      if (!cp.sel) { Snd.wrong(); App.toast('اختار مصطلح من الشمال الأول'); return; }
      var good = cp.sel.k === k;
      if (good) {
        cp.sel.el.classList.add('done'); b.classList.add('done');
        cp.sel.el.disabled = true; b.disabled = true; cp.done++; cp.sel = null;
        Snd.correct();
        var h = document.getElementById('cpHint'); if (h) h.textContent = 'تمام! ' + ar(cp.done) + ' من ' + ar(cp.pairs.length);
        if (cp.done >= cp.pairs.length) finishConcepts(true);
      } else {
        cp.misses++; Snd.wrong(); cp.left = Math.max(1, cp.left - 8);
        b.classList.add('shake');
        setTimeout(function () { b.classList.remove('shake'); }, 420);
        cp.sel.el.classList.remove('sel'); cp.sel = null;
        var h2 = document.getElementById('cpHint'); if (h2) h2.textContent = 'مش ده — خدت −٨ ثواني';
      }
    };
  }
  function finishConcepts(won) {
    cp.over = true; stopAll();
    var stars = !won ? 0 : cp.misses === 0 ? 3 : cp.misses <= 2 ? 2 : 1;
    var score = cp.done * 150 + Math.max(0, cp.left) * 5 - cp.misses * 40;
    if (score < 0) score = 0;
    var prevBest = best('concepts');
    var rec = saveScore('concepts', stars, score);
    var coins = award(stars);
    body.innerHTML =
      '<div class="mgend ' + (stars ? 'win' : 'lose') + '">' +
        '<div class="mgendface">' + svgEnd(stars > 0) + '</div>' +
        '<h3>' + (won ? 'وصّلت كل المفاهيم!' : 'الوقت خلص') + '</h3>' +
        starRow(stars) +
        '<p>مفاهيم صح: <b>' + ar(cp.done) + '/' + ar(cp.pairs.length) + '</b> · غلطات: <b>' + ar(cp.misses) + '</b> · النقاط: <b>' + ar(score) + '</b>' + (stars > prevBest ? ' · <b>رقم قياسي جديد!</b>' : '') + '</p>' +
        '<p>أفضل نتيجة عندك: ' + ar(Math.max(prevBest, stars)) + ' من ٣</p>' +
        (coins ? '<p class="mgcoins">+' + ar(coins) + ' ' + COIN + '</p>' : '') +
        '<button class="btn primary" id="mgAgain">العب تاني</button>' +
        '<button class="btn" id="mgOut">رجوع للألعاب</button></div>';
    if (stars) Snd.win();
    $('mgAgain').onclick = function () { Snd.click(); startConcepts(); };
    $('mgOut').onclick = function () { Snd.click(); stopAll(); App.clearGuard(); App.show('games'); };
    App.checkBadges && App.checkBadges();
    if (window.Games) Games.render();
  }

  /* ---------- التسجيل في قائمة الألعاب ---------- */
  var MINE = [{ id: 'boss', name: 'مغامرة الوحوش', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.4"/><circle cx="9" cy="10.4" r="1.2" style="fill:#fff"/><circle cx="15" cy="10.4" r="1.2" style="fill:#fff"/><path d="M8.4 15c1.6 1.6 5.6 1.6 7.2 0" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>', desc: 'اهزم ٣ وحوش بإجاباتك الصح', cost: 45 },
    { id: 'wordrace', name: 'سباق الكلمات', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 16.4h17.2l-1.4-3.8a2.4 2.4 0 0 0-2.3-1.6H7.4a2.4 2.4 0 0 0-2.3 1.6z"/><rect x="2.4" y="16.4" width="19.2" height="2.4" rx="1.2"/><circle cx="7" cy="19.4" r="1.5"/><circle cx="17" cy="19.4" r="1.5"/></svg>', desc: 'كل إجابة صح بتسبق العربية التانية', cost: 40 },
    { id: 'numtower', name: 'برج الأرقام', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="4.6" width="18.4" height="4.4" rx="1.2"/><rect x="2.8" y="9.8" width="18.4" height="4.4" rx="1.2"/><rect x="2.8" y="15" width="18.4" height="4.4" rx="1.2"/></svg>', desc: 'جاوب قبل ما الكتلة تنزل وكمّل البرج', cost: 50 },
    { id: 'concepts', name: 'مطابقة المفاهيم', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 14.4l4.8-4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11.2 7.4 12.8 5.8a4 4 0 0 1 5.6 5.6l-1.6 1.6M8.8 11l-1.6 1.6a4 4 0 0 0 5.6 5.6l1.6-1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', desc: 'وصّل كل مصطلح بمعناه قبل الوقت', cost: 35 }];
  var start = { boss: startBoss, wordrace: startWordRace, numtower: startNumTower, concepts: startConcepts };
  function register() {
    if (!window.Games || !Games.GAMES) return;
    MINE.forEach(function (g) { if (!Games.GAMES.some(function (x) { return x.id === g.id; })) Games.GAMES.push(g); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-play]');
      if (!b) return;
      var id = b.getAttribute('data-play');
      if (!start[id]) return;
      e.preventDefault(); e.stopPropagation();
      Snd.click(); start[id]();
    }, true);
    /* نجوم كل لعبة جنب اسمها */
    /* ملاحظة مهمة: الكتابة في الـDOM جوه الـMutationObserver كانت بتولّد mutation جديد
       فالمراقب يشتغل تاني… لول لا نهائي بيقفل الواجهة. بنكتب بس لما المحتوى يتغير فعلًا
       وبنفصل المراقب وقت الكتابة. */
    var obsBusy = false;
    var obs = new MutationObserver(function () {
      if (obsBusy) return;
      obsBusy = true;
      try {
        MINE.forEach(function (g) {
          var row = document.querySelector('[data-play="' + g.id + '"]');
          if (!row) return;
          var holder = row.parentNode.querySelector('.mgbest');
          if (!holder) {
            holder = document.createElement('span');
            holder.className = 'mgbest';
            row.parentNode.insertBefore(holder, row);
          }
          var n = best(g.id);
          var html = [0, 1, 2].map(function (i) { return '<i class="' + (i < n ? 'on' : '') + '">★</i>'; }).join('');
          if (holder.innerHTML !== html) holder.innerHTML = html;
        });
      } finally { obsBusy = false; }
    });
    var list = document.getElementById('gamesList');
    if (list) obs.observe(list, { childList: true, subtree: true });
  }

  /* ---------- أنماط ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '#scr-mg{padding-bottom:24px}',
    '.mgmon{display:flex;flex-direction:column;align-items:center;gap:6px;margin:2px 0 10px}',
    '.mgmonface{line-height:0;filter:drop-shadow(0 10px 16px rgba(80,60,160,.28));animation:mgbob 2.4s ease-in-out infinite}'+'\n'+'@keyframes mgbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}'+'\n'+'.mghp{display:inline-block;width:54px;height:9px;border-radius:99px;background:#f1d3d9;overflow:hidden;vertical-align:middle;margin-inline-end:5px}.mghp i{display:block;height:100%;background:linear-gradient(90deg,#ff8787,#e03131);transition:width .3s}',
    '.mgmonbar{width:70%;height:12px;border-radius:99px;background:#e6e9f7;overflow:hidden}',
    '.mgmonbar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#ff6b6b,#ffa94d);transition:width .35s}',
    '.mgmonname{font-size:12.5px;color:#6b7280;font-weight:700}',
    '.mgqcard{background:linear-gradient(180deg,#fff,#f7f9ff);border-radius:20px;padding:14px 16px;box-shadow:0 10px 24px rgba(76,110,245,.12);margin-bottom:12px}',
    '.mgqtopic{font-size:11.5px;color:#4c6ef5;font-weight:800;margin-bottom:6px}',
    '.mgqtext{font-size:16.5px;line-height:1.7;font-weight:700;color:#1f2540}',
    '.mgopts{display:flex;flex-direction:column;gap:9px}',
    '.mgopt{text-align:right}',
    '.mgfb{margin-top:12px;border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.6}',
    '.mgfb.ok{background:#e7f9ef;color:#1b7a45}',
    '.mgfb.no{background:#fdecec;color:#b02a2a}',
    '.mgend{text-align:center;padding:18px 10px;display:flex;flex-direction:column;align-items:center;gap:8px}',
    '.mgendface{line-height:0}',
    '.mgstars{display:flex;gap:6px;justify-content:center;margin:2px 0}.mgstars span{font-size:30px;line-height:1;color:#dfe3ee;text-shadow:0 1px 0 #fff}',
    '.mgstars span.on{color:#ffb703;text-shadow:0 3px 8px rgba(255,183,3,.45)}',
    '.mgflash{margin-top:6px;font-size:12.5px;font-weight:800;color:#1b7a45;background:#e7f9ef;border-radius:99px;padding:4px 12px}',
    '.mgcoins{font-weight:800;color:#b8860b}',
    '.mgbest{display:flex;gap:1px;margin-inline-start:6px}.mgbest i{font-style:normal;font-size:12px;color:#d7dbe9}.mgbest i.on{color:#ffb703}',
    '.mgend .btn{margin-top:4px;min-width:180px}',
    '.wrroad{position:relative;height:96px;border-radius:18px;background:linear-gradient(180deg,#e9f0ff,#dfe7fb);overflow:hidden;margin-bottom:12px;box-shadow:inset 0 0 0 2px #dbe3f7}',
    '.wrline{position:absolute;left:0;right:0;top:50%;height:3px;background:repeating-linear-gradient(90deg,#c7d2ee 0 18px,transparent 18px 34px)}',
    '.wrcar{position:absolute;transition:transform .5s cubic-bezier(.3,.9,.4,1);line-height:0}',
    '.wrmine{bottom:6px;inset-inline-end:6px}.wrrival{top:6px;inset-inline-end:6px}',
    '.wrflag{position:absolute;inset-inline-start:6px;top:50%;transform:translateY(-50%);opacity:.85}',
    '.nttower{position:relative;height:180px;border-radius:18px;background:linear-gradient(180deg,#eef3ff,#dbe4fb);overflow:hidden;margin-bottom:10px;box-shadow:inset 0 0 0 2px #dbe3f7}',
    '.ntblock{position:absolute;left:50%;top:10px;transform:translate(-50%,0);background:linear-gradient(180deg,#ffd8a8,#ffa94d);color:#5a3200;font-weight:800;font-size:19px;padding:12px 18px;border-radius:14px;box-shadow:0 8px 18px rgba(255,150,60,.35);transition:transform 7s linear;max-width:88%;text-align:center}',
    '.ntblock.fall{transform:translate(-50%,110px)}',
    '.ntblock.landed{transform:translate(-50%,96px);background:linear-gradient(180deg,#b2f2bb,#51cf66);color:#0b3d1a;box-shadow:0 6px 14px rgba(60,180,90,.35)}',
    '.ntblock.smashed{transform:translate(-50%,150px) rotate(12deg);background:linear-gradient(180deg,#ffc9c9,#ff8787);color:#5c0a0a;opacity:.85}',
    '.ntopts{display:grid;grid-template-columns:1fr 1fr;gap:9px}',
    '.ntopt{justify-content:center;text-align:center;font-weight:800;font-size:17px}',
    '.cpgrid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:10px}',
    '.cpcol{display:flex;flex-direction:column;gap:8px}',
    '.cptile{border:2px solid #e2e7f5;background:#fff;border-radius:14px;padding:10px 10px;font-size:13px;line-height:1.45;font-weight:700;color:#28304d;text-align:right;box-shadow:0 4px 10px rgba(76,110,245,.07);min-height:52px}',
    '.cptile.sel{border-color:#4c6ef5;background:#eef3ff;transform:scale(.98)}',
    '.cptile.done{border-color:#51cf66;background:#e9fbee;color:#1b7a45;opacity:.75}',
    '.cptile.shake{animation:cpshake .4s}',
    '@keyframes cpshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}',
    '.cphint{font-size:12.5px;color:#6b7280;font-weight:700;text-align:center}'
  ].join('\n');
  document.head.appendChild(css);

  window.MiniGames = { register: register, best: best, start: start, state: function () { return act; } };
  if (document.readyState !== 'loading') register(); else document.addEventListener('DOMContentLoaded', register);
})();
