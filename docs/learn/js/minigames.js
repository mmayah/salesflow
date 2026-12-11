/* نجّوم المذاكرة — ألعاب مصغّرة جديدة: مغامرة الوحوش (وسيتم إضافة الباقي) */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ar = function (n) { return App.ar(n); };
  function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* أسئلة من صف الطفل الحالي */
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
  var st = null;
  function startBoss() {
    var qs = pick(14);
    if (qs.length < 4) { App.toast('محتاج محتوى في صفك الأول'); return; }
    st = { qs: qs, qi: 0, mi: 0, php: 100, mhp: BOSSES[0].hp, hits: 0, over: false };
    open('boss', 'مغامرة الوحوش', 'اهزم ٣ وحوش بالأسئلة الصح', '<span class="mghp"><i id="mgHpFill" style="width:100%"></i></span><b id="mgHp">١٠٠</b>');
    drawBoss();
  }
  function drawBoss() {
    if (st.over) return;
    var b = BOSSES[st.mi], item = st.qs[st.qi].q;
    var pct = Math.max(0, st.mhp) / b.hp * 100, hpct = Math.max(0, st.php);
    body.innerHTML =
      '<div class="mgmon">' +
        '<div class="mgmonface">' + svgMon(st.mi) + '</div>' +
        '<div class="mgmonbar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="mgmonname">' + b.n + ' · ' + ar(st.mi + 1) + '/' + ar(BOSSES.length) + '</div>' +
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
    fb.innerHTML = '<b>' + (good ? 'ضربة قوية! ⚔️' : 'الوحش ضربك 💥') + '</b><span>' + App.esc(item.explain || '') + '</span>' +
      '<button class="btn primary" id="mgNext">' + (st.php <= 0 || (st.mi === BOSSES.length - 1 && st.mhp <= 0) ? 'النتيجة' : 'كمّل') + '</button>';
    $('mgNext').onclick = next;
  }
  function next() {
    st.locked = false;
    if (st.php <= 0) return finishBoss(false);
    if (st.mhp <= 0) {
      if (st.mi === BOSSES.length - 1) return finishBoss(true);
      st.mi++; st.mhp = BOSSES[st.mi].hp; Snd.win(); App.toast('خلصت ' + BOSSES[st.mi - 1].n + '!');
    }
    st.qi++;
    if (st.qi >= st.qs.length) return finishBoss(st.mhp <= 0);
    drawBoss();
  }
  function finishBoss(won) {
    st.over = true; stopAll();
    var stars = won ? (st.php >= 80 ? 3 : st.php >= 50 ? 2 : 1) : 0;
    var score = st.hits * 100 + Math.max(0, st.php);
    var rec = saveScore('boss', stars, score);
    var coins = award(stars);
    body.innerHTML =
      '<div class="mgend ' + (won ? 'win' : 'lose') + '">' +
        '<div class="mgendface">' + svgEnd(won) + '</div>' +
        '<h3>' + (won ? 'غلبت الوحوش كلهم!' : 'الوحوش غلبوك المرة دي') + '</h3>' +
        '<div class="mgstars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < stars ? 'on' : '') + '">⭐</span>'; }).join('') + '</div>' +
        '<p>إجابات صح: <b>' + ar(st.hits) + '</b> · النقاط: <b>' + ar(score) + '</b>' + (rec ? ' · <b>رقم قياسي جديد!</b>' : '') + '</p>' +
        '<p>أفضل نتيجة عندك: ' + ar(best('boss')) + ' ⭐</p>' +
        (coins ? '<p class="mgcoins">+' + ar(coins) + ' 🪙</p>' : '') +
        '<button class="btn primary" id="mgAgain">العب تاني</button>' +
        '<button class="btn" id="mgOut">رجوع للألعاب</button>' +
      '</div>';
    if (won) Snd.win();
    $('mgAgain').onclick = function () { Snd.click(); startBoss(); };
    $('mgOut').onclick = function () { Snd.click(); stopAll(); App.clearGuard(); App.show('games'); };
    App.checkBadges && App.checkBadges();
    if (window.Games) Games.render();
  }

  /* ---------- التسجيل في قائمة الألعاب ---------- */
  var MINE = [{ id: 'boss', name: 'مغامرة الوحوش', icon: '🐲', desc: 'اهزم ٣ وحوش بإجاباتك الصح', cost: 45 }];
  var start = { boss: startBoss };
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
    var obs = new MutationObserver(function () {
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
        holder.innerHTML = [0, 1, 2].map(function (i) { return '<i class="' + (i < n ? 'on' : '') + '">★</i>'; }).join('');
      });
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
    '.mgstars span{font-size:26px;opacity:.25}.mgstars span.on{opacity:1}',
    '.mgcoins{font-weight:800;color:#b8860b}',
    '.mgbest{display:flex;gap:1px;margin-inline-start:6px}.mgbest i{font-style:normal;font-size:12px;color:#d7dbe9}.mgbest i.on{color:#ffb703}',
    '.mgend .btn{margin-top:4px;min-width:180px}'
  ].join('\n');
  document.head.appendChild(css);

  window.MiniGames = { register: register, best: best, start: start, state: function () { return st; } };
  if (document.readyState !== 'loading') register(); else document.addEventListener('DOMContentLoaded', register);
})();
