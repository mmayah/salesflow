/* نجّوم المذاكرة — التطبيق الرئيسي */
(function () {
  var S = Store.get();
  var App = { grade: null, subject: null, quiz: null, lastResult: null };

  function $(id) { return document.getElementById(id); }
  function ar(n) {
    var d = '٠١٢٣٤٥٦٧٨٩', s = String(n), o = '';
    for (var i = 0; i < s.length; i++) o += (d[+s[i]] !== undefined ? d[+s[i]] : s[i]);
    return o;
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function plainText(x) {
    return String(x == null ? '' : x).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = plainText(msg); t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2300);
  }
  /* ---------- تأكيد الخروج ---------- */
  var guard = null, pendingNav = null;
  function normId(id) { return String(id || '').replace(/^scr-/, ''); }
  var APP_VER = '3.7';
  window.APP_VER = APP_VER;
  function setGuard(label, screen, opts) {
    opts = opts || {};
    guard = { label: label || 'التحدي', screen: normId(screen), onExit: opts.onExit || null, back: opts.back || 'home' };
    guardSentinel = false;
  }
  function clearGuard() { guard = null; }
  function buildExitOv() {
    var ov = document.getElementById('exitOv');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'exitOv'; ov.className = 'exitov'; ov.hidden = true;
    ov.innerHTML = '<div class="exitbox"><div class="exitIcon"><svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><defs><linearGradient id="exitG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f7cf7"/><stop offset="1" stop-color="#7b5cf0"/></linearGradient></defs><rect x="6" y="7" width="22" height="34" rx="4" fill="url(#exitG)" opacity="0.14"/><rect x="6" y="7" width="22" height="34" rx="4" fill="none" stroke="url(#exitG)" stroke-width="2.4"/><circle cx="23" cy="24" r="1.9" fill="url(#exitG)"/><path d="M33 16l8 8-8 8" fill="none" stroke="url(#exitG)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M41 24H30" fill="none" stroke="url(#exitG)" stroke-width="2.8" stroke-linecap="round"/></svg></div><div class="exitT">هل تريد الخروج من التحدي؟</div>' +
      '<div class="exitN">اللي خلصته اتحفظ. لو خرجت هترجع للمرحلة من الأول.</div>' +
      '<div class="exitB"><button class="btn primary" id="exitStay">أكمل</button><button class="btn ghost" id="exitLeave">خروج</button></div></div>';
    document.body.appendChild(ov);
    return ov;
  }
  function askExit(onStay) {
    var ov = buildExitOv();
    ov.querySelector('.exitT').textContent = 'هل تريد الخروج من ' + (guard ? guard.label : 'التحدي') + '؟';
    ov.hidden = false;
    document.getElementById('exitStay').onclick = function () { Snd.click(); ov.hidden = true; if (onStay) onStay(); };
    document.getElementById('exitLeave').onclick = function () {
      Snd.click(); ov.hidden = true;
      var g = guard; guard = null;
      if (g && g.onExit) { try { g.onExit(); } catch (e) {} }
      var t = pendingNav; pendingNav = null;
      if (!t && g) t = g.back;
      if (navTop().id === 'quiz') navStack.pop();
      var hadSentinel = guardSentinel; guardSentinel = false;
      show._force = true; show(t || 'home', { silent: true }); show._force = false;
      if (hadSentinel) { try { history.go(-2); } catch (e) {} }
      setTimeout(function () {
        try { history.replaceState(navState(), '', navHash(navTop().id)); } catch (e) {}
      }, hadSentinel ? 180 : 0);
    };
  }
  /* ---------- سجل الشاشات في تاريخ المتصفح ---------- */
  var lastBack = 0, navStack = [{ id: 'home' }], guardSentinel = false, guardReentry = false;

  function navHash(id) { return '#/' + normId(id); }
  function navTop() { return navStack[navStack.length - 1] || { id: 'home' }; }
  function navState() { return { nogoom: 1, n: navStack.length }; }
  function navSet(id, replace) {
    var h = navHash(id), st = navState();
    try {
      if (replace) history.replaceState(st, '', h);
      else history.pushState(st, '', h);
    } catch (e) {
      try { if (replace) location.replace(h); else location.hash = h.slice(1); } catch (e2) {}
    }
  }
  function navRender() {
    var e = navTop();
    show(e.id, { silent: true });
    if (e.id === 'home') renderHome();
  }
  function onPop(ev) {
    if (guard) {
      if (guardReentry) { guardReentry = false; return; }
      try { history.pushState(navState(), '', navHash(guard.screen)); } catch (e) {}
      guardSentinel = true; guardReentry = true;
      setTimeout(function () { guardReentry = false; }, 80);
      pendingNav = guard.back; askExit();
      return;
    }
    var n = (ev && ev.state && ev.state.n) ? ev.state.n : 0;
    if (!n) { try { history.replaceState(navState(), '', navHash(navTop().id)); } catch (e) {} return; }
    if (n >= navStack.length) return;
    while (navStack.length > n) navStack.pop();
    navRender();
  }
  window.addEventListener('popstate', onPop);
  window.addEventListener('hashchange', onPop);

  /* رجوع خطوة واحدة — ولو الـWebView ماعملش history.back بنعملها بإيدينا */
  function navBack() {
    if (navStack.length > 1) {
      var depth = navStack.length;
      try { history.back(); } catch (e) { navStack.pop(); navRender(); navSet(navTop().id, true); return; }
      setTimeout(function () {
        if (navStack.length === depth) { navStack.pop(); navRender(); navSet(navTop().id, true); }
      }, 260);
      return;
    }
    navStack.push({ id: 'home' }); navRender(); navSet('home', true);
  }
  window.navBack = navBack;

  /* ضغطة واحدة جوه تحدٍ = سؤال، وبره التحدي = خطوة لورا، والرجوع من الرئيسية بس يخرج */
  function backPress() {
    if (guard) { pendingNav = guard.back; askExit(); return 'stay'; }
    if (navStack.length > 1) { navBack(); return 'stay'; }
    var now = Date.now();
    if (now - lastBack < 2000) { lastBack = 0; return 'exit'; }
    lastBack = now;
    toast('اضغط رجوع تاني للخروج');
    return 'stay';
  }
  window.addEventListener('beforeunload', function (e) {
    if (!guard) return;
    e.preventDefault(); e.returnValue = 'هل تريد الخروج من التحدي؟'; return e.returnValue;
  });

  function show(id, opts) {
    opts = opts || {};
    id = String(id || 'home');
    if (id.indexOf('scr-') !== 0) id = 'scr-' + id;
    if (guard && !show._force && normId(id) !== guard.screen) { pendingNav = id; askExit(); return; }
    if (window.Arcade && Arcade.stopAll && id !== 'scr-race' && id !== 'scr-fish') Arcade.stopAll();
    var scr = document.querySelectorAll('.screen');
    for (var i = 0; i < scr.length; i++) scr[i].classList.remove('active');
    var el = $(id); if (el) el.classList.add('active');
    var tabs = document.querySelectorAll('.tab');
    for (var j = 0; j < tabs.length; j++) tabs[j].classList.toggle('active', tabs[j].getAttribute('data-nav') === id.replace('scr-', ''));
    var tb = $('tabbar');
    tb.style.display = (['home', 'games', 'parents'].indexOf(id.replace('scr-', '')) !== -1) ? '' : 'none';
    window.scrollTo(0, 0);
    if (!opts.silent) {
      var nid = normId(id), top = navTop();
      if (top.id === nid) { navSet(nid, true); }
      else { navStack.push({ id: nid }); navSet(nid, false); }
    }
  }

  function mascot(mood) {
    var mouth = mood === 'sad' ? 'M40 68 q10 -9 20 0' : (mood === 'party' ? 'M36 60 q14 17 28 0' : 'M40 62 q10 10 20 0');
    var eyes = mood === 'sad'
      ? '<circle cx="40" cy="50" r="4" fill="#3B3B58"/><circle cx="60" cy="50" r="4" fill="#3B3B58"/><path d="M34 43 l11 3M66 43 l-11 3" stroke="#3B3B58" stroke-width="3" stroke-linecap="round"/>'
      : '<circle cx="40" cy="50" r="4.5" fill="#3B3B58"/><circle cx="60" cy="50" r="4.5" fill="#3B3B58"/>';
    return '<svg viewBox="0 0 100 100" role="img" aria-label="نجّوم">' +
      '<polygon points="50,3 61,36 96,36 68,57 78,92 50,71 22,92 32,57 4,36 39,36" fill="#FFD43B" stroke="#F59F00" stroke-width="4" stroke-linejoin="round"/>' +
      eyes + '<path d="' + mouth + '" stroke="#3B3B58" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
      '<circle cx="28" cy="62" r="4" fill="#FF8787" opacity=".5"/><circle cx="72" cy="62" r="4" fill="#FF8787" opacity=".5"/></svg>';
  }
  var ICONS = {
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="bkA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD08A"/><stop offset="1" stop-color="#F2913B"/></linearGradient><linearGradient id="bkP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F3E7D6"/></linearGradient></defs><path d="M2.6 5.4c0-.9.7-1.6 1.6-1.6h5.1c.9 0 1.7.5 2.1 1.2.4-.7 1.2-1.2 2.1-1.2h5.1c.9 0 1.6.7 1.6 1.6v12.1c0 .5-.4.9-.9.9h-6.6c-.7 0-1.3.6-1.3 1.3 0-.7-.6-1.3-1.3-1.3H3.5c-.5 0-.9-.4-.9-.9z" fill="url(#bkA)"/><path d="M6 6.6h4.4c.5 0 .9.4.9.9v9.7c0 .5-.4.9-.9.9H6c-.5 0-.9-.4-.9-.9V7.5c0-.5.4-.9.9-.9z" fill="url(#bkP)" opacity=".95"/><path d="M13.7 6.6H18c.5 0 .9.4.9.9v9.7c0 .5-.4.9-.9.9h-4.3c-.5 0-.9-.4-.9-.9V7.5c0-.5.4-.9.9-.9z" fill="url(#bkP)" opacity=".95"/><path d="M7 9h3M7 11.5h3M14.6 9h3M14.6 11.5h3" stroke="#D9BE9B" stroke-width=".9" stroke-linecap="round"/></svg>',
    shapes: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="shA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD08A"/><stop offset="1" stop-color="#F2913B"/></linearGradient><linearGradient id="shB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9BD6FF"/><stop offset="1" stop-color="#3B8FD9"/></linearGradient><linearGradient id="shC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B7F0A8"/><stop offset="1" stop-color="#4FA85B"/></linearGradient></defs><circle cx="7.4" cy="7.4" r="4.2" fill="url(#shA)"/><rect x="13.2" y="3.4" width="7.6" height="7.6" rx="1.8" fill="url(#shB)"/><path d="M7.4 13.2 11.8 21H3z" fill="url(#shC)" stroke-linejoin="round"/><rect x="13.4" y="13.6" width="7.4" height="6.6" rx="1.6" fill="url(#shB)" opacity=".75"/></svg>',
    flask: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="flG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B7F0A8"/><stop offset="1" stop-color="#3E9E57"/></linearGradient><linearGradient id="flL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DFF7FF"/><stop offset="1" stop-color="#A9D8EE"/></linearGradient></defs><path d="M9.6 3.2h4.8c.6 0 1 .5 1 1s-.4 1-1 1h-.4v3.3l5 8.4c1 1.7-.2 3.9-2.2 3.9H7.2c-2 0-3.2-2.2-2.2-3.9l5-8.4V5.2h-.4c-.6 0-1-.5-1-1s.4-1 1-1z" fill="url(#flL)" stroke="#9CC6DA" stroke-width=".7"/><path d="M7.7 15.4h8.6l2.2 3.7c.5.9-.1 2-1.1 2H6.6c-1 0-1.6-1.1-1.1-2z" fill="url(#flG)"/><circle cx="10.4" cy="17.8" r=".9" fill="#DFF7FF" opacity=".9"/><circle cx="13.6" cy="19" r=".7" fill="#DFF7FF" opacity=".85"/></svg>',
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="glS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9BD6FF"/><stop offset="1" stop-color="#2E7FC4"/></linearGradient><linearGradient id="glL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B7F0A8"/><stop offset="1" stop-color="#4FA85B"/></linearGradient></defs><circle cx="12" cy="12" r="9.4" fill="url(#glS)"/><path d="M4.4 8.6c1.9-.6 3.4.6 4.6 1.4 1.3.9 2.6.3 3.6-.6 1-1 2.6-.6 2.9.8.2 1.1-.6 1.8-1.6 2.2-1.1.5-2 .3-2.9 1-.9.8-.5 2 .4 2.5.9.5 1.2 1.5.6 2.4l-.6.8c-3.6-.7-6.4-3.7-6.9-7.3z" fill="url(#glL)"/><path d="M14.8 4.9c1.3.5 2.4 1.3 3.2 2.4-.5.9-1.6 1.3-2.5 1.1-.9-.2-1.6-1-1.5-1.9.1-.7.4-1.3.8-1.6z" fill="url(#glL)" opacity=".9"/></svg>',
    abc: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="abA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC0C8"/><stop offset="1" stop-color="#E0566C"/></linearGradient><linearGradient id="abB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F6E9EE"/></linearGradient></defs><rect x="2.6" y="4.4" width="18.8" height="15.2" rx="3.2" fill="url(#abA)"/><path d="M6.2 15.6 8 9.2h1.7l1.8 6.4h-1.6l-.3-1.3H8.1l-.3 1.3z" fill="url(#abB)"/><path d="M12 9.2h2.6c1.1 0 1.8.6 1.8 1.5 0 .6-.3 1-.8 1.2.6.2 1 .7 1 1.4 0 1-.8 1.6-2 1.6H12zm1.5 2.2h.9c.4 0 .6-.2.6-.5s-.2-.5-.6-.5h-.9zm0 2.5h1c.4 0 .7-.2.7-.6s-.3-.6-.7-.6h-1z" fill="url(#abB)"/><path d="M18.9 15.7c-1.6 0-2.6-1.4-2.6-3.3s1-3.3 2.6-3.3c1.3 0 2.2.9 2.4 2.2h-1.5c-.1-.5-.4-.8-.9-.8-.6 0-1 .7-1 1.9s.4 1.9 1 1.9c.5 0 .8-.3.9-.8h1.5c-.2 1.3-1.1 2.2-2.4 2.2z" fill="url(#abB)"/></svg>',
    brain: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="brA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4C8FF"/><stop offset="1" stop-color="#A65FD6"/></linearGradient><linearGradient id="brB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD8E8"/><stop offset="1" stop-color="#E86FA8"/></linearGradient></defs><path d="M12 4.2c.9-1.1 2.6-1 3.3.2.9-.4 2 .1 2.2 1.1.9.1 1.5 1 1.3 1.9.8.5 1 1.6.5 2.4.4.9 0 2-.9 2.3.1 1-.6 1.9-1.6 1.9-.4.9-1.5 1.3-2.3.8-.6.6-1.6.6-2.2 0V4.2z" fill="url(#brA)"/><path d="M12 4.2c-.9-1.1-2.6-1-3.3.2-.9-.4-2 .1-2.2 1.1-.9.1-1.5 1-1.3 1.9-.8.5-1 1.6-.5 2.4-.4.9 0 2 .9 2.3-.1 1 .6 1.9 1.6 1.9.4.9 1.5 1.3 2.3.8.6.6 1.6.6 2.2 0V4.2z" fill="url(#brB)"/><path d="M12 5v14.4" stroke="#8C4FA8" stroke-width=".8" opacity=".5"/></svg>',
    columns: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="coA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0DCB4"/><stop offset="1" stop-color="#C79B54"/></linearGradient><linearGradient id="coB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBF1DA"/><stop offset="1" stop-color="#E4CB9B"/></linearGradient></defs><path d="M2.4 6.6 12 2.6l9.6 4v2.2H2.4z" fill="url(#coA)"/><rect x="4.2" y="9.4" width="15.6" height="1.8" rx=".9" fill="url(#coB)"/><rect x="5.4" y="11.6" width="2.6" height="7.4" rx="1" fill="url(#coB)"/><rect x="10.7" y="11.6" width="2.6" height="7.4" rx="1" fill="url(#coB)"/><rect x="16" y="11.6" width="2.6" height="7.4" rx="1" fill="url(#coB)"/><rect x="3.8" y="19.2" width="16.4" height="2.2" rx="1" fill="url(#coA)"/></svg>',
    pc: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="pcA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9BD6FF"/><stop offset="1" stop-color="#2E7FC4"/></linearGradient><linearGradient id="pcB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8EEF6"/><stop offset="1" stop-color="#B9C6D6"/></linearGradient></defs><rect x="2.4" y="3.6" width="19.2" height="12.6" rx="2.2" fill="url(#pcB)"/><rect x="4.2" y="5.4" width="15.6" height="9" rx="1.4" fill="url(#pcA)"/><path d="M9 18.6h6l.8 2.2H8.2z" fill="url(#pcB)"/></svg>',
    lang: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="lnA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B7E4FF"/><stop offset="1" stop-color="#3D9BE0"/></linearGradient><linearGradient id="lnB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFF3E6"/><stop offset="1" stop-color="#4FB79B"/></linearGradient></defs><path d="M2.6 6.2c0-1.3 1.1-2.4 2.4-2.4h8.2c1.3 0 2.4 1.1 2.4 2.4v5.6c0 1.3-1.1 2.4-2.4 2.4H7.8L4.4 17v-2.8h-.2c-.9 0-1.6-.7-1.6-1.6z" fill="url(#lnA)"/><path d="M12.4 11.4c0-1.2 1-2.2 2.2-2.2h4.6c1.2 0 2.2 1 2.2 2.2v3.4c0 1.2-1 2.2-2.2 2.2h-.6v2l-2.6-2h-1.4c-1.2 0-2.2-1-2.2-2.2z" fill="url(#lnB)"/><path d="M6 6.6h6M6 9.4h4" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" opacity=".85"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="stA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF0A8"/><stop offset="1" stop-color="#F5B72E"/></linearGradient></defs><path d="M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6 6.1 20.8l1.2-6.6L2.5 9.6l6.6-.9z" fill="url(#stA)"/></svg>',
    calc: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="caA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD8B0"/><stop offset="1" stop-color="#D98B4A"/></linearGradient><linearGradient id="caB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E8EEF6"/></linearGradient></defs><rect x="4" y="2.6" width="16" height="18.8" rx="3" fill="url(#caA)"/><rect x="6" y="4.8" width="12" height="4.4" rx="1.2" fill="url(#caB)"/><g fill="#FFFFFF" opacity=".92"><circle cx="8" cy="12.2" r="1.1"/><circle cx="12" cy="12.2" r="1.1"/><circle cx="16" cy="12.2" r="1.1"/><circle cx="8" cy="15.6" r="1.1"/><circle cx="12" cy="15.6" r="1.1"/><circle cx="16" cy="15.6" r="1.1"/><circle cx="8" cy="19" r="1.1"/><circle cx="12" cy="19" r="1.1"/><circle cx="16" cy="19" r="1.1"/></g></svg>',
    earth: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="eaA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B7F0A8"/><stop offset="1" stop-color="#4FA85B"/></linearGradient><linearGradient id="eaB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9BD6FF"/><stop offset="1" stop-color="#2E7FC4"/></linearGradient></defs><circle cx="12" cy="12" r="9.4" fill="url(#eaB)"/><path d="M3.4 10.4c2.4-.4 3.6 1.4 5.6 1.6 2 .2 2.6-1.4 4.4-1.2 1.6.2 2.4 1.4 4.2 1.2.9-.1 1.6-.5 2.2-1 .8 4.6-2.4 8.9-7.1 9.6-3.2.5-6.2-.8-8-3.2-1-1.3-1.5-2.9-1.3-4.6z" fill="url(#eaA)"/><path d="M8.4 4.6c1.6.6 2 2.2 3.4 2.8 1.2.5 2.6-.2 3.6.8.8.8.4 2-.6 2.4-1.4.6-2.8-.4-4.2-.2-1.4.2-2.4 1.4-3.8 1.2-1-.2-1.6-1-1.8-1.8.8-2.2 2.2-4 3.4-5.2z" fill="url(#eaA)" opacity=".95"/></svg>',
    mosque: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="mqA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFF3E6"/><stop offset="1" stop-color="#3FA98C"/></linearGradient><linearGradient id="mqB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A8"/><stop offset="1" stop-color="#F0B429"/></linearGradient></defs><path d="M4 20.4V13c0-2.4 3.6-4.2 8-4.2s8 1.8 8 4.2v7.4z" fill="url(#mqA)"/><path d="M12 4.2c1.4 1 2.2 2.2 2.2 3.4H9.8c0-1.2.8-2.4 2.2-3.4z" fill="url(#mqB)"/><rect x="2.2" y="12.2" width="1.8" height="8.2" rx=".9" fill="url(#mqA)"/><rect x="20" y="12.2" width="1.8" height="8.2" rx=".9" fill="url(#mqA)"/><path d="M10.4 20.4v-4.2c0-.9.7-1.6 1.6-1.6s1.6.7 1.6 1.6v4.2z" fill="#FFFFFF" opacity=".85"/></svg>',
    palette: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="paA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBF1DA"/><stop offset="1" stop-color="#E0C79A"/></linearGradient></defs><path d="M12 2.8c5.2 0 9.2 3.4 9.2 7.6 0 2.6-2 4-4.2 4h-1.6c-.9 0-1.6.7-1.6 1.6 0 .4.2.8.4 1.1.3.4.4.8.4 1.2 0 1-.9 1.7-2.2 1.7-5 0-9.6-3.7-9.6-8.6S6.8 2.8 12 2.8z" fill="url(#paA)"/><circle cx="8" cy="8.4" r="1.6" fill="#E0566C"/><circle cx="13.4" cy="6.6" r="1.6" fill="#F0B429"/><circle cx="17" cy="9.6" r="1.6" fill="#4FA85B"/><circle cx="7.4" cy="13.6" r="1.6" fill="#3B8FD9"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ckA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE9FA"/><stop offset="1" stop-color="#4A9BD6"/></linearGradient></defs><circle cx="12" cy="12" r="9.2" fill="url(#ckA)"/><circle cx="12" cy="12" r="6.8" fill="#FFFFFF" opacity=".95"/><path d="M12 8.2v4.2l3 1.8" stroke="#2E7FC4" stroke-width="1.4" stroke-linecap="round" fill="none"/></svg>'
  };
  function starMark(size) { return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true"><path d="M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6 6.1 20.8l1.2-6.6L2.5 9.6l6.6-.9z" fill="#F5B72E" stroke="#E09A00" stroke-width="1.1" stroke-linejoin="round"/></svg>'; }
  function icon(name) { return ICONS[name] || ICONS.star; }

  function grades() { var c = Content.get(); return (c.data && c.data.grades) || []; }
  function gradeById(id) { return grades().filter(function (g) { return g.id === id; })[0] || grades()[0]; }
  function subjectOf(gid, sid) {
    var g = gradeById(gid); if (!g) return null;
    return (g.subjects || []).filter(function (s) { return s.id === sid; })[0] || null;
  }
  function currentGrade() { return gradeById(App.grade || S.grade || 'g5'); }

  function renderTopbar() {
    $('avatar').innerHTML = mascot('happy');
    if (window.Extra && Extra.applyPhoto) Extra.applyPhoto();
    $('pname').textContent = S.name ? S.name : 'لاعب جديد';
    $('coinCount').textContent = ar(S.coins);
    $('starCount').textContent = ar(Store.totalStars());
    $('soundBtn').innerHTML = S.muted ? '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.2v13.6L7.6 14.6H4z"/><path d="M15 9.6l5 4.8M20 9.6l-5 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' : '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.2v13.6L7.6 14.6H4z"/><path d="M15.4 8.6a5 5 0 0 1 0 6.8M17.9 6.1a8.6 8.6 0 0 1 0 11.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  function nextStageOf(gid, sid) {
    var s = subjectOf(gid, sid); if (!s || !s.stages) return null;
    for (var i = 0; i < s.stages.length; i++) {
      if (Store.isOpen(gid, sid, i) && Store.getStars(gid, sid, i) < 3) return { i: i, st: s.stages[i] };
    }
    return null;
  }
  function renderContinue(g) {
    var box = $('continueBox');
    if (!box) return;
    var last = S.last, gid = (last && last.g) || g.id, sid = last && last.s;
    var nx = sid ? nextStageOf(gid, sid) : null;
    if (!nx) {
      var subs = (g.subjects || []);
      for (var k = 0; k < subs.length && !nx; k++) { var t2 = nextStageOf(g.id, subs[k].id); if (t2) { gid = g.id; sid = subs[k].id; nx = t2; } }
    }
    if (!nx) { box.hidden = true; box.innerHTML = ''; return; }
    var s = subjectOf(gid, sid);
    var total = 0, done = 0;
    (g.subjects || []).forEach(function (sub) { total += (sub.stages || []).length; });
    for (var gi = 0; gi < (g.subjects || []).length; gi++) {
      var sb = g.subjects[gi];
      for (var si = 0; si < (sb.stages || []).length; si++) if (Store.getStars(g.id, sb.id, si) > 0) done++;
    }
    box.hidden = false;
    box.innerHTML = '<span class="cicon">\u25B6</span><span class="cbody">' +
      '<span class="clabel">كمّل من حيث وقفت</span>' +
      '<span class="ctitle">' + esc(s ? s.name : '') + ' \u00b7 ' + esc(nx.st.title || ('مرحلة ' + ar(nx.i + 1))) + '</span>' +
      '<span class="cmeta">المرحلة ' + ar(nx.i + 1) + ' \u00b7 خلّصت ' + ar(done) + ' من ' + ar(total) + ' مرحلة في ' + esc(g.name) + '</span></span>' +
      '<span class="cgo">كمّل</span>';
    box.onclick = function () {
      Snd.click();
      App.grade = gid; S.grade = gid;
      var go = function () { openMap(sid); startStage(nx.i); };
      if (window.Content && Content.ensureGrade) Content.ensureGrade(gid).then(go).catch(function () { openMap(sid); });
      else go();
    };
  }
  function renderHome() {
    var g = currentGrade();
    if (!g) return;
    App.grade = g.id;
    $('homeMascot').innerHTML = mascot('happy');
    $('heroTitle').textContent = S.name ? ('أهلًا ' + S.name + ' ') : 'أهلًا بيك في نجّوم';
    $('heroSub').textContent = 'اختار صفك، وبعدها اختار المادة، وابدأ تكسب نجوم وعملات.';
    $('streakText').textContent = 'سلسلة: ' + ar(S.streak.count) + ' يوم';
    $('nameBox').style.display = S.name ? 'none' : '';
    renderContinue(g);
    if ($('appVer')) $('appVer').textContent = 'نجّوم \u00b7 الإصدار ' + APP_VER;
    if (!S.name) $('nameInput').value = '';

    $('gradeTabs').innerHTML = grades().map(function (gr) {
      return '<button class="gtab' + (gr.id === g.id ? ' active' : '') + '" data-grade="' + esc(gr.id) + '">' + esc(gr.name) + '</button>';
    }).join('');
    $('gradeTabs').onclick = function (e) {
      var b = e.target.closest('[data-grade]'); if (!b) return;
      Snd.click(); App.grade = b.getAttribute('data-grade'); S.grade = App.grade; Store.save();
      /* مواد الصف بتتحمل أول ما يتختار — الإقلاع مايستناش كل الصفوف */
      if (window.Content && Content.ensureGrade) {
        Content.ensureGrade(App.grade).then(function () { renderTopbar(); renderHome(); }).catch(function () { renderHome(); });
      } else renderHome();
    };

    if (window.Extra) Extra.renderQuick();
    $('worlds').innerHTML = (g.subjects || []).map(function (s) {
      var n = (s.stages || []).length;
      var got = Store.subjectStars(g.id, s.id, n), max = n * 3;
      var pct = max ? Math.round(got / max * 100) : 0;
      var color = s.color || '#4c6ef5';
      return '<button class="world" data-sub="' + esc(s.id) + '" style="--wc:' + color + ';--wbg:' + hexA(color, .13) + '">' +
        '<span class="wicon" style="color:' + color + '">' + icon(s.icon) + '</span>' +
        '<span class="wbody"><span class="wname">' + esc(s.name) + (s.core ? '<span class="wcore">أساسية</span>' : '') + '</span>' +
        '<span class="wsub">' + (s.unitLabel ? esc(s.unitLabel) : (ar(n) + ' مراحل · ' + ar(countQ(s)) + ' سؤال')) + '</span>' +
        '<span class="wbar"><i style="width:' + pct + '%"></i></span></span>' +
        '<span class="wstars">' + ar(got) + '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg></span></button>';
    }).join('');
    $('worlds').onclick = function (e) {
      var b = e.target.closest('[data-sub]'); if (!b) return;
      Snd.click(); openMap(b.getAttribute('data-sub'));
    };
  }
  function countQ(s) { return (s.stages || []).reduce(function (t, st) { return t + (st.questions || []).length; }, 0); }
  function hexA(hex, a) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function openMap(sid) {
    var g = currentGrade(), s = subjectOf(g.id, sid);
    if (!s) return;
    App.subject = sid;
    var color = s.color || '#4c6ef5';
    $('mapTitle').textContent = s.name;
    $('mapSub').textContent = ar((s.stages || []).length) + ' مراحل';
    $('mapStars').textContent = ar(Store.subjectStars(g.id, sid, (s.stages || []).length));
    $('mapPath').innerHTML = (s.stages || []).map(function (st, i) {
      var open = Store.isOpen(g.id, sid, i);
      var stars = Store.getStars(g.id, sid, i);
      var stTxt = '';
      for (var k = 0; k < 3; k++) stTxt += '<span class="mstar" style="opacity:' + (k < stars ? 1 : .22) + '">' + starMark(15) + '</span>';
      return '<div class="node' + (open ? '' : ' locked') + '" data-stage="' + i + '" style="--nc:' + (open ? color : '#b9c0d8') + '">' +
        '<span class="badge-num">' + (open ? ar(i + 1) : '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.6" y="10" width="14.8" height="11" rx="2.6"/><path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10" fill="none" stroke="currentColor" stroke-width="2"/></svg>') + '</span>' +
        '<span class="ntext"><span class="ntitle">' + esc(st.title || ('مرحلة ' + ar(i + 1))) + '</span>' +
        '<span class="nsub">' + esc(st.unit || ((st.questions || []).length + ' أسئلة')) +
        (function () { var qn = (st.questions || []).length, md = Store.stageMastered ? Store.stageMastered(g.id, sid, i) : 0, lf = Math.max(0, qn - md);
          return ' · ' + (lf ? ('فاضلك ' + ar(lf) + ' سؤال مش متقن') : 'متقنة ✓'); })() + '</span></span>' +
        '<span class="nstars">' + stTxt + '</span></div>';
    }).join('');
    $('mapFoot').innerHTML = '<div class="tip" style="margin-top:0"><b>النجوم إزاي؟</b> النجوم على أول محاولة بس: ٣ نجوم لو كل الأسئلة صح من أول مرة، ونجمتين من ٧٥٪، ونجمة من ٥٠٪. والأسئلة اللي تغلط فيها بترجع تاني في آخر الجولة لحد ما تتقنها، والمرحلة مش بتتقفل غير بالإتقان الكامل.</div>';
    var doneAll = (s.stages || []).length > 0;
    for (var di = 0; di < (s.stages || []).length; di++) if (Store.getStars(g.id, sid, di) < 1) doneAll = false;
    if (doneAll && window.Extra) {
      var cb = document.createElement('button');
      cb.className = 'btn gold';
      cb.id = 'btnCert';
      cb.textContent = ' خد شهادة إتمام ' + s.name;
      cb.style.margin = '0 0 12px';
      $('mapFoot').insertBefore(cb, $('mapFoot').firstChild);
      cb.onclick = function () { Snd.win(); Extra.openCert(g.id, sid); };
    }
    $('mapPath').onclick = function (e) {
      var n = e.target.closest('[data-stage]'); if (!n) return;
      var i = +n.getAttribute('data-stage');
      if (!Store.isOpen(g.id, sid, i)) { Snd.wrong(); toast('المرحلة دي مقفولة — خلّص اللي قبلها الأول'); return; }
      Snd.click(); startStage(i);
    };
    show('scr-map');
  }

  function startStage(si) {
    var g = currentGrade(), s = subjectOf(g.id, App.subject);
    var st = s.stages[si];
    var qlist = (st.questions || []).map(function (it, idx) { var c = {}; for (var k in it) c[k] = it[k]; c.__qi = idx; return c; });
    App.quiz = { grade: g.id, sid: s.id, si: si, stage: st, qs: shuffle(qlist), i: 0, correct: 0, answered: false, orderSel: [], total: qlist.length, first: {}, solved: {}, tries: 0 };
    S.last = { g: g.id, s: s.id, si: si }; try { Store.save(); } catch (e) {}
    setGuard('المرحلة', 'quiz', { back: 'scr-map', onExit: function () {
      var qq = App.quiz;
      if (qq && Store.setMastery) for (var sk in qq.solved) Store.setMastery(qq.grade, qq.sid, qq.si, +sk, !!qq.first[sk]);
      if (qq) openMap(qq.sid);
    } });
    $('qprog').style.width = '0%';
    show('scr-quiz');
    renderQuestion();
  }
  function renderQuestion() {
    var q = App.quiz, item = q.qs[q.i];
    var solvedN = Object.keys(q.solved || {}).length, totQ = q.total || q.qs.length;
    $('qprog').style.width = Math.round(solvedN / totQ * 100) + '%';
    $('qcount').textContent = ar(Math.min(solvedN + 1, totQ)) + '/' + ar(totQ);
    $('qTopic').textContent = item.topic || 'مذاكرة';
    $('qType').textContent = item.type === 'tf' ? 'صح أم خطأ' : (item.type === 'order' ? 'ترتيب' : (item.type === 'hotspot' ? 'دوس على الصورة' : (item.type === 'listen' ? 'اسمع واختار' : (item.type === 'match' ? 'وصّل' : (item.type === 'dict' ? 'إملاء' : 'اختيار من متعدد')))));
    $('qText').textContent = item.q || ''; $('qText').dir = 'auto';
    $('feedback').hidden = true;
    $('quizMascot').innerHTML = mascot('happy');
    $('quizMascot').className = 'quizmascot';
    var box = $('qOptions'), bar = $('orderBar');
    box.innerHTML = '';
    q.answered = false; q.orderSel = []; q.qStart = Date.now();
    if (typeof q.level !== 'number') q.level = 1;

    if (item.type === 'hotspot') {
      bar.hidden = true;
      box.innerHTML = '<div class="hotwrap">' + ((window.Arts && Arts[item.img]) || '<div class="empty">الصورة مش موجودة</div>') + '</div>';
    } else if (item.type === 'match') {
      bar.hidden = true;
      q.matchSel = {};
      var L = item.pairs.map(function (x, i) { return { t: x[0], k: i }; });
      var R = item.pairs.map(function (x, i) { return { t: x[1], k: i }; });
      var Ls = shuffle(L), Rs = shuffle(R);
      box.innerHTML = '<div class="matchwrap">' +
        '<div class="mcol">' + Ls.map(function (o) { return '<button class="mopt" dir="auto" data-left="' + o.k + '">' + esc(o.t) + '</button>'; }).join('') + '</div>' +
        '<div class="mcol">' + Rs.map(function (o) { return '<button class="mopt" dir="auto" data-right="' + o.k + '">' + esc(o.t) + '</button>'; }).join('') + '</div>' +
        '</div><p class="mhint" id="mHint">دوس على كلمة من العمود الأول، وبعدها اللي ليها علاقة من العمود التاني.</p>';
    } else if (item.type === 'dict') {
      bar.hidden = true;
      box.innerHTML = '<div class="dictwrap"><input id="dictInput" class="inp dictinp" type="text" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="اكتب الكلمة الناقصة…">' +
        '<button class="btn primary" id="dictCheck">تحقق</button></div>' +
        '<p class="mhint">اكتب الكلمة بس، من غير تشكيل.</p>';
      var di = document.getElementById('dictInput'), dc = document.getElementById('dictCheck');
      if (dc) dc.onclick = function () { checkDict(); };
      if (di) di.addEventListener('keydown', function (e) { if (e.key === 'Enter') checkDict(); });
    } else if (item.type === 'order') {
      bar.hidden = false;
      var pool = shuffle(item.items.map(function (t, i) { return { t: t, k: i }; }));
      box.innerHTML = pool.map(function (o) {
        return '<button class="opt" data-order="' + o.k + '"><span class="k">⇅</span><span dir="auto">' + esc(o.t) + '</span></button>';
      }).join('');
      renderSlots();
    } else {
      bar.hidden = true;
      var head = '';
      if (item.type === 'listen') {
        head = '<button class="speakbtn" id="speakBtn"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.2v13.6L7.6 14.6H4z"/><path d="M15.4 8.6a5 5 0 0 1 0 6.8M17.9 6.1a8.6 8.6 0 0 1 0 11.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg> اسمع الكلمة</button>' +
          (speakable(item) ? '<div class="sayfallback">' + esc(item.say || '') + '</div>' : '');
      }
      var raw = item.type === 'tf' ? ['صح ✔', 'خطأ ✘'] : item.options.slice();
      var order = shuffle(raw.map(function (_, i) { return i; }));
      box.innerHTML = head + order.map(function (k, i) {
        return '<button class="opt" data-pick="' + k + '"><span class="k">' + ar(i + 1) + '</span><span dir="auto">' + esc(raw[k]) + '</span></button>';
      }).join('');
      if (item.type === 'listen') {
        var sb = document.getElementById('speakBtn');
        if (sb) sb.onclick = function () { Snd.click(); sayItem(item, true); };
        sayItem(item, false);
      }
    }
    $('fbNext').textContent = (q.i + 1 >= q.qs.length) ? 'شوف نتيجتك' : 'التالي';
  }
  function normAr(x) {
    return String(x || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function checkDict() {
    var q = App.quiz, item = q.qs[q.i]; if (q.answered) return;
    var el = document.getElementById('dictInput'); if (!el) return;
    var val = normAr(el.value);
    if (!val) { App.toast('اكتب الكلمة الأول'); return; }
    var ok = normAr(item.answer) === val || (item.accept || []).some(function (a) { return normAr(a) === val; });
    el.disabled = true;
    finishAnswer(ok, item, item.answer);
  }
  function pairMatch(leftK, rightEl) {
    var q = App.quiz, item = q.qs[q.i];
    var rightK = +rightEl.getAttribute('data-right');
    var leftEl = document.querySelector('#qOptions [data-left="' + leftK + '"]');
    if (!leftEl) return;
    q.matchSel[leftK] = rightK;
    leftEl.classList.add('paired'); leftEl.disabled = true; rightEl.disabled = true; rightEl.classList.add('paired');
    var n = Object.keys(q.matchSel).length;
    leftEl.setAttribute('data-num', ar(n)); rightEl.setAttribute('data-num', ar(n));
    if (n >= item.pairs.length) {
      var ok = Object.keys(q.matchSel).every(function (k) { return +q.matchSel[k] === +k; });
      var right = item.pairs.map(function (x) { return x[0] + ' ← ' + x[1]; }).join(' · ');
      finishAnswer(ok, item, right);
    }
  }
  function renderSlots() {
    var q = App.quiz, item = q.qs[q.i], slots = $('orderSlots');
    if (!q.orderSel.length) slots.innerHTML = '<span class="ph">دوس على العناصر بالترتيب الصح…</span>';
    else slots.innerHTML = q.orderSel.map(function (k, idx) {
      return '<span class="slot" data-slot="' + idx + '">' + ar(idx + 1) + '. ' + esc(item.items[k]) + '</span>';
    }).join('');
  }
  function checkOrder() {
    var q = App.quiz, item = q.qs[q.i];
    var ok = q.orderSel.length === item.items.length && q.orderSel.every(function (k, i) { return k === i; });
    finishAnswer(ok, item, item.items.join(' ← '));
  }
  var speechOk = (typeof window !== 'undefined' && 'speechSynthesis' in window);
  function sayItem(item, force) {
    if (!item || item.type !== 'listen' || !item.say) return;
    if (!speechOk) return;
    try {
      if (!force && S && S.muted) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(item.say);
      u.lang = item.lang || 'ar-EG';
      u.rate = 0.9;
      var vs = window.speechSynthesis.getVoices() || [];
      for (var i = 0; i < vs.length; i++) {
        if ((vs[i].lang || '').toLowerCase().indexOf((item.lang || 'ar').slice(0, 2)) === 0) { u.voice = vs[i]; break; }
      }
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }
  function speakable(item) {
    if (!speechOk) return true;
    try { return !(window.speechSynthesis.getVoices() || []).length; } catch (e) { return true; }
  }
  function pickHot(el) {
    var q = App.quiz, item = q.qs[q.i];
    if (q.answered) return;
    var z = el.getAttribute('data-zone');
    var ok = z === item.answer;
    var all = document.querySelectorAll('#qOptions [data-zone]');
    for (var i = 0; i < all.length; i++) {
      var zz = all[i].getAttribute('data-zone');
      if (zz === item.answer) all[i].classList.add('ok');
      else if (zz === z && !ok) all[i].classList.add('no');
    }
    var right = (item.zones || []).filter(function (x) { return x.id === item.answer; })[0];
    finishAnswer(ok, item, right ? right.label : '');
  }
  function pickAnswer(idx) {
    var q = App.quiz; if (q.answered) return;
    q.picked = idx;
    var item = q.qs[q.i], ok;
    if (item.type === 'tf') ok = (idx === 0) === item.answer;
    else ok = idx === item.answer;
    var right = item.type === 'tf' ? (item.answer ? 'صح' : 'خطأ') : item.options[item.answer];
    finishAnswer(ok, item, right);
  }
  function diffScore(it) {
    if (typeof it.d === 'number') return it.d;
    var t = { tf: 0, mcq: 1, dict: 2, match: 2, order: 2, hotspot: 1, listen: 2 }[it.type];
    return (t === undefined) ? 1 : t;
  }
  function adapt(q, item, ok) {
    var secs = q.qStart ? (Date.now() - q.qStart) / 1000 : 99;
    var before = q.level;
    if (ok && secs <= 9 && q.level < 2) q.level++;
    else if (!ok && q.level > 0) q.level--;
    if (!q.wrongs) q.wrongs = {};
    if (!ok) q.wrongs[item.__qi] = (q.wrongs[item.__qi] || 0) + 1;
    if (q.level !== before && window.App && App.toast) {
      if (q.level > before) App.toast('شكلك فهمت! هنجيب لك أسئلة أصعب شوية');
      else App.toast('تعالى ناخدها بالراحة — أسئلة أسهل شوية');
    }
    var rest = q.qs.slice(q.i + 1);
    if (rest.length > 1) {
      rest.sort(function (a, b) {
        var da = diffScore(a), db = diffScore(b);
        return (q.level === 0) ? (da - db) : (q.level === 2 ? (db - da) : 0);
      });
      q.qs = q.qs.slice(0, q.i + 1).concat(rest);
    }
  }
  function finishAnswer(ok, item, rightText) {
    var q = App.quiz; if (q.answered) return;
    q.answered = true;
    q.tries = (q.tries || 0) + 1;
    if (typeof item.__qi === 'number') {
      if (!Object.prototype.hasOwnProperty.call(q.first, item.__qi)) q.first[item.__qi] = ok;
      if (ok) q.solved[item.__qi] = true;
      else {
        q.qs.push(item);
        if (Store.addReview) Store.addReview(q.grade, q.sid, q.si, item.__qi, true);
      }
      q.correct = Object.keys(q.solved).length;
    } else if (ok) q.correct++;
    Store.recordTopic(q.grade, q.sid, item.topic || 'عام', ok);
    adapt(q, item, ok);
    var opts = document.querySelectorAll('#qOptions .opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].disabled = true;
      var k = opts[i].getAttribute('data-pick');
      if (k === null) continue;
      var okIdx = item.type === 'tf' ? (item.answer ? 0 : 1) : item.answer;
      if (+k === okIdx) opts[i].classList.add('correct');
      else if (!ok && +k === q.picked) opts[i].classList.add('wrong');
    }
    var fb = $('feedback');
    fb.hidden = false;
    fb.className = 'feedback ' + (ok ? 'ok' : 'no');
    $('fbTitle').textContent = ok ? 'إجابة صحيحة!' : 'الإجابة الصح: ' + rightText;
    var why = item.explain || '';
    if (!ok && q.wrongs && q.wrongs[item.__qi] >= 2) why = (item.hint ? item.hint + ' · ' : '') + 'خلاصة تكرر معاك: ' + why;
    $('fbWhy').textContent = why;
    $('fbTitle').dir = 'auto'; $('fbWhy').dir = 'auto';
    $('quizMascot').innerHTML = mascot(ok ? 'party' : 'sad');
    $('quizMascot').className = 'quizmascot ' + (ok ? 'happy' : 'sad');
    if (ok) Snd.correct(); else Snd.wrong();
    $('qprog').style.width = Math.round(Object.keys(q.solved).length / (q.total || q.qs.length) * 100) + '%';
  }
  function nextQuestion() {
    var q = App.quiz;
    Snd.click();
    if (Object.keys(q.solved || {}).length >= (q.total || q.qs.length)) { finishStage(); return; }
    if (q.i + 1 >= q.qs.length) { finishStage(); return; }
    q.i++; renderQuestion();
  }

  function finishStage() {
    clearGuard();
    var q = App.quiz, total = q.total || q.qs.length;
    var firstOk = 0;
    for (var fk in q.first) if (q.first[fk]) firstOk++;
    var pct = total ? firstOk / total : 0;
    var stars = pct >= 1 ? 3 : (pct >= 0.75 ? 2 : 1);   // الإتقان الكامل يضمن نجمة على الأقل
    for (var mk in q.first) if (Store.setMastery) Store.setMastery(q.grade, q.sid, q.si, +mk, q.first[mk]);
    Store.setStars(q.grade, q.sid, q.si, stars);
    var coins = firstOk * 5 + (stars > 0 ? 10 + stars * 5 : 0);
    Store.addCoins(coins);
    var hadNext = Store.unlockedCount(q.grade, q.sid);
    if (stars > 0) Store.openNext(q.grade, q.sid, q.si);
    var nowNext = Store.unlockedCount(q.grade, q.sid);
    if (nowNext > hadNext && Snd.stageOpen) Snd.stageOpen();
    if (Store.bumpStage) Store.bumpStage();
    var streak = Store.touchStreak();
    App.lastResult = { grade: q.grade, sid: q.sid, si: q.si, stars: stars, coins: coins, correct: firstOk, total: total };
    var s = subjectOf(q.grade, q.sid);

    $('resMascot').innerHTML = mascot(stars > 0 ? 'party' : 'sad');
    $('resTitle').textContent = stars === 3 ? 'ممتاز جدًا! ' : (stars === 2 ? 'شغل حلو! ' : (stars === 1 ? 'كويس، كمّل!' : 'محاولة كويسة، جرّب تاني'));
    $('resStars').innerHTML = [0, 1, 2].map(function (i) { return '<span class="rstars' + (i < stars ? '' : ' off') + '">' + starMark(46) + '</span>'; }).join('');
    $('resScore').innerHTML = 'جاوبت <b>' + ar(firstOk) + '</b> من <b>' + ar(total) + '</b> صح من أول مرة — ' + (s ? esc(s.name) : '') + ' · ' + esc(q.stage.title || '') +
      '<br><span style="font-size:13px;color:#5b6183">المرحلة اتقفلت بإتقان بعد <b>' + ar(q.tries || total) + '</b> محاولة. النجوم بتتحسب على أول محاولة بس.</span>';
    var nm = (S && S.name) ? S.name : '';
    var todayStages = (Store.settings && Store.settings().stagesToday) || 1;
    var stWord = todayStages === 1 ? 'مرحلة واحدة' : (todayStages === 2 ? 'مرحلتين' : (todayStages <= 10 ? ar(todayStages) + ' مراحل' : ar(todayStages) + ' مرحلة'));
    var say = (nm ? 'برافو يا ' + nm : 'برافو') + '، خلصت ' + stWord + ' النهاردة!';
    if (stars === 3) say += ' وإجاباتك كلها صح من أول مرة';
    else if (stars === 1) say += ' وكمان بتتحسن كل مرة';
    var sayBox = $('resSay');
    if (sayBox) {
      sayBox.hidden = false;
      var sayIco = stars === 3
        ? '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/><circle cx="19" cy="5" r="1.6"/></svg>'
        : (stars === 1 ? '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.4 16.2a6 6 0 0 1 6-6h2.4l2.2-3.4 3 2-2.2 3.4v4.2a4 4 0 0 1-4 4H8.4a4 4 0 0 1-4-4z"/></svg>' : '');
      sayBox.innerHTML = (sayIco ? '<span class="sayico">' + sayIco + '</span>' : '') + '<span class="saytxt">' + esc(say) + '</span><button class="saybtn" id="sayBtn" aria-label="اسمع"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.2v13.6L7.6 14.6H4z"/><path d="M15.4 8.6a5 5 0 0 1 0 6.8M17.9 6.1a8.6 8.6 0 0 1 0 11.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>';
      var sb2 = $('sayBtn');
      if (sb2) sb2.onclick = function () {
        Snd.click();
        if (!('speechSynthesis' in window)) { App.toast('الصوت مش متاح على الجهاز ده'); return; }
        try {
          window.speechSynthesis.cancel();
          var u = new SpeechSynthesisUtterance(say);
          u.lang = 'ar-EG'; u.rate = 0.95;
          var vs = window.speechSynthesis.getVoices() || [];
          for (var vi = 0; vi < vs.length; vi++) if ((vs[vi].lang || '').toLowerCase().indexOf('ar') === 0) { u.voice = vs[vi]; break; }
          window.speechSynthesis.speak(u);
        } catch (e) {}
      };
    }
    $('resRewards').innerHTML = '<span class="rw"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7.6v8.8M9.8 9.6h3.5a2 2 0 0 1 0 4H9.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg> +' + ar(coins) + ' عملة</span><span class="rw"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6c3.4 3.3 5.6 6.1 5.6 9.4A5.6 5.6 0 0 1 12 21.6a5.6 5.6 0 0 1-5.6-5.7c0-2 .9-3.7 2.2-5.3.3 1.3 1 2.1 2 2.3-.5-3.3.2-6.1 3.4-10.3z"/></svg> ' + ar(streak) + ' يوم متتالي</span>';
    var btns = [];
    var hasNext = q.si + 1 < (s.stages || []).length;
    if (stars > 0 && hasNext) btns.push('<button class="btn primary" data-act="next">المرحلة اللي بعدها</button>');
    btns.push('<button class="btn ghost" data-act="master">أعد المرحلة للإتقان</button>');
    btns.push('<button class="btn ghost" data-act="retry">جرّب تاني</button>');
    btns.push('<button class="btn ghost" data-act="map">الخريطة</button>');
    $('resBtns').innerHTML = btns.join('');
    $('resBtns').onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = b.getAttribute('data-act');
      Snd.click();
      if (a === 'next') startStage(q.si + 1);
      else if (a === 'retry' || a === 'master') startStage(q.si);
      else openMap(q.sid);
    };
    confetti(stars >= 2 ? 26 : 0);
    if (stars > 0) Snd.win(); else Snd.wrong();
    [0, 1, 2].slice(0, stars).forEach(function (i) { setTimeout(function () { Snd.star(i); }, 260 + i * 180); });
    checkBadges();
    renderTopbar();
    /* شاشة النتيجة بتحل مكان شاشة الأسئلة في السجل، فالرجوع منها يروح للخريطة */
    if (navTop().id === 'quiz') {
      navStack[navStack.length - 1] = { id: 'result' };
      show._force = true; show('scr-result', { silent: true }); show._force = false;
      navSet('result', true);
    } else {
      show('scr-result');
    }
  }
  function confetti(n) {
    var box = $('confetti'); box.innerHTML = '';
    var colors = ['#ffd43b', '#4c6ef5', '#12b886', '#ff8787', '#7950f2', '#ffa94d'];
    for (var i = 0; i < n; i++) {
      var s = document.createElement('i');
      s.style.background = colors[i % colors.length];
      s.style.left = Math.random() * 100 + '%';
      s.style.animationDelay = (Math.random() * .5) + 's';
      s.style.animationDuration = (1.2 + Math.random()) + 's';
      box.appendChild(s);
    }
    setTimeout(function () { box.innerHTML = ''; }, 2400);
  }

  function badgeList() {
    var list = [
      { id: 'first_star', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg>', name: 'أول نجمة', desc: 'خلّصت أول مرحلة' },
      { id: 'ten_right', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.5"/></svg>', name: '١٠ صح', desc: '١٠ إجابات صحيحة' },
      { id: 'fifty_right', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.4 16.2a6 6 0 0 1 6-6h2.4l2.2-3.4 3 2-2.2 3.4v4.2a4 4 0 0 1-4 4H8.4a4 4 0 0 1-4-4z"/></svg>', name: '٥٠ صح', desc: '٥٠ إجابة صحيحة' },
      { id: 'streak3', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6c3.4 3.3 5.6 6.1 5.6 9.4A5.6 5.6 0 0 1 12 21.6a5.6 5.6 0 0 1-5.6-5.7c0-2 .9-3.7 2.2-5.3.3 1.3 1 2.1 2 2.3-.5-3.3.2-6.1 3.4-10.3z"/></svg>', name: '٣ أيام ورا بعض', desc: 'ذاكرت ٣ أيام متتالية' },
      { id: 'streak7', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 2.8h10.8v4.4a5.4 5.4 0 0 1-10.8 0z"/><path d="M6.6 4.4H3.8v1.8a3.2 3.2 0 0 0 3.2 3.2M17.4 4.4h2.8v1.8a3.2 3.2 0 0 1-3.2 3.2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="10.9" y="12.2" width="2.2" height="3.4"/><rect x="7.4" y="15.6" width="9.2" height="2.6" rx="1.3"/><rect x="8.8" y="18.6" width="6.4" height="2.2" rx="1.1"/></svg>', name: 'أسبوع كامل', desc: 'ذاكرت ٧ أيام متتالية' },
      { id: 'perfect', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3.4h8l4 6-8 11.6L4 9.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4 9.4h16M9 3.4l3 6 3-6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>', name: 'مرحلة كاملة', desc: 'كل أسئلة مرحلة صح' },
      { id: 'games_all', icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6 8.4h8.8a5 5 0 0 1 4.6 7l-.9 2.2a2.6 2.6 0 0 1-4.5.6L14.4 16H9.6l-1.2 2.2a2.6 2.6 0 0 1-4.5-.6l-.9-2.2a5 5 0 0 1 4.6-7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11.2v3M6.5 12.7h3" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="15.4" cy="11.6" r="1.1"/><circle cx="17.6" cy="13.6" r="1.1"/></svg>', name: 'صاحب الألعاب', desc: 'فتحت كل الألعاب' }
    ];
    grades().forEach(function (g) {
      (g.subjects || []).forEach(function (s) {
        list.push({ id: 'champ_' + g.id + '_' + s.id, icon: '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 18.4h17.2L19 8.6l-4.6 3.6L12 5.4 9.6 12.2 5 8.6z"/><rect x="3.4" y="19" width="17.2" height="2" rx="1"/></svg>', name: 'بطل ' + s.name, desc: 'كل مراحل ' + s.name + ' بـ٣ نجوم' });
      });
    });
    return list;
  }
  function checkBadges() {
    var gained = [];
    if (Store.totalStars() > 0 && Store.award('first_star')) gained.push('أول نجمة');
    if (S.correct >= 10 && Store.award('ten_right')) gained.push('١٠ صح');
    if (S.correct >= 50 && Store.award('fifty_right')) gained.push('٥٠ صح');
    if (S.streak.count >= 3 && Store.award('streak3')) gained.push('٣ أيام ورا بعض');
    if (S.streak.count >= 7 && Store.award('streak7')) gained.push('أسبوع كامل');
    var lr = App.lastResult;
    if (lr && lr.total > 0 && lr.correct === lr.total && Store.award('perfect')) gained.push('مرحلة كاملة');
    var hubGames = (window.Hub && Hub.ROSTER) ? Hub.ROSTER.length : 3;
    var gotGames = 0;
    if (S.games) for (var gk in S.games) if (S.games[gk]) gotGames++;
    if (gotGames >= hubGames && Store.award('games_all')) gained.push('صاحب الألعاب');
    grades().forEach(function (g) {
      (g.subjects || []).forEach(function (s) {
        var n = (s.stages || []).length, full = n > 0;
        for (var i = 0; i < n; i++) if (Store.getStars(g.id, s.id, i) < 3) full = false;
        if (full && Store.award('champ_' + g.id + '_' + s.id)) gained.push('بطل ' + s.name);
      });
    });
    if (gained.length) { Snd.coin(); toast('شارة جديدة: ' + gained[0]); }
  }
  function openBadges() {
    var list = badgeList();
    var html = '<div class="badges">' + list.map(function (b) {
      var on = Store.has(b.id);
      return '<div class="bdg' + (on ? ' on' : '') + '"><div class="bi">' + (on ? b.icon : '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.6" y="10" width="14.8" height="11" rx="2.6"/><path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10" fill="none" stroke="currentColor" stroke-width="2"/></svg>') + '</div><b>' + esc(b.name) + '</b><span>' + esc(b.desc) + '</span></div>';
    }).join('') + '</div><p class="pnote" style="margin-top:12px">عندك ' + ar(S.badges.length) + ' من ' + ar(list.length) + ' شارة.</p>';
    openModal('الشارات', html);
  }

  function openParents() {
    var body = '';
    var totalQ = S.answered, acc = totalQ ? Math.round(S.correct / totalQ * 100) : 0;
    body += '<div class="pcard"><h3>تقرير الأسبوع</h3>' +
      '<p class="pnote" style="margin:0 0 10px">أقوى وأضعف المواضيع، وعدد الأسئلة والوقت، ونصيحة عملية لكل موضوع محتاج تقوية — جاهز للطباعة أو المشاركة.</p>' +
      '<button class="btn primary small" id="btnWeekly">افتح تقرير الأسبوع</button></div>';
    body += '<div class="pcard"><h3>ملخص عام</h3>' +
      '<div class="prow"><span class="pn">إجمالي الأسئلة اللي اتحلّت</span><span class="pv">' + ar(totalQ) + '</span></div>' +
      '<div class="prow"><span class="pn">نسبة الإجابات الصحيحة</span><span class="pv">' + ar(acc) + '%</span></div>' +
      '<div class="prow"><span class="pn">النجوم</span><span class="pv">' + ar(Store.totalStars()) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg></span></div>' +
      '<div class="prow"><span class="pn">سلسلة الأيام</span><span class="pv">' + ar(S.streak.count) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6c3.4 3.3 5.6 6.1 5.6 9.4A5.6 5.6 0 0 1 12 21.6a5.6 5.6 0 0 1-5.6-5.7c0-2 .9-3.7 2.2-5.3.3 1.3 1 2.1 2 2.3-.5-3.3.2-6.1 3.4-10.3z"/></svg></span></div></div>';

    grades().forEach(function (g) {
      var rows = (g.subjects || []).map(function (s) {
        var topics = Store.topicsFor(g.id, s.id);
        var c = topics.reduce(function (t, x) { return t + x.c; }, 0);
        var w = topics.reduce(function (t, x) { return t + x.w; }, 0);
        var acc2 = (c + w) ? Math.round(c / (c + w) * 100) : 0;
        var n = (s.stages || []).length, done = 0;
        for (var i = 0; i < n; i++) if (Store.getStars(g.id, s.id, i) > 0) done++;
        return '<div class="prow"><span class="pn">' + esc(s.name) + '<br><span style="font-size:12px;color:#8a90ab">' + ar(done) + '/' + ar(n) + ' مرحلة · ' + ar(Store.subjectStars(g.id, s.id, n)) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg></span></span>' +
          '<span class="pbar"><i style="width:' + acc2 + '%"></i></span><span class="pv">' + ar(acc2) + '%</span></div>';
      }).join('');
      body += '<div class="pcard"><h3>' + esc(g.name) + '</h3>' + (rows || '<div class="empty">لسه مفيش بيانات</div>') + '</div>';
    });

    var weak = [];
    grades().forEach(function (g) {
      (g.subjects || []).forEach(function (s) {
        Store.topicsFor(g.id, s.id).forEach(function (t) {
          if (t.total >= 2 && t.acc < 0.6) weak.push({ label: s.name + ' · ' + t.topic, acc: t.acc });
        });
      });
    });
    weak.sort(function (a, b) { return a.acc - b.acc; });
    var ms = Store.masteryStats ? Store.masteryStats() : { first: 0, repeat: 0, weak: 0 };
    body += '<div class="pcard"><h3>الإتقان</h3>' +
      '<div class="prow"><span class="pn">فهم من أول مرة</span><span class="pv">' + ar(ms.first) + ' سؤال</span></div>' +
      '<div class="prow"><span class="pn">فهم بعد التكرار</span><span class="pv">' + ar(ms.repeat) + ' سؤال</span></div>' +
      '<div class="prow"><span class="pn">لسه محتاج مراجعة</span><span class="pv">' + ar(ms.weak) + ' سؤال</span></div></div>';

    body += '<div class="pcard"><h3>مواضيع محتاجة مراجعة</h3>' +
      (weak.length ? weak.slice(0, 8).map(function (t) {
        return '<div class="weak"><span class="wt">' + esc(t.label) + '</span><span class="wv">' + ar(Math.round(t.acc * 100)) + '% صح</span></div>';
      }).join('') : '<div class="empty">تمام! مفيش موضوع واضح إنه محتاج مراجعة لحد دلوقتي.</div>') + '</div>';

    body += '<div class="pcard"><h3>المحتوى والتحديث</h3>' +
      '<div class="prow"><span class="pn">إصدار المحتوى</span><span class="pv">' + ar(Content.get().version) + '</span></div>' +
      '<div class="prow"><span class="pn">إصدار التطبيق</span><span class="pv">' + APP_VER + '</span></div>' +
      '<div class="prow"><span class="pn">مصدر المحتوى</span><span class="pv">' + (Content.get().source === 'cache' ? 'محفوظ على الجهاز' : 'من النت') + '</span></div>' +
      '<div style="display:grid;gap:8px;margin-top:10px">' +
      '<button class="btn ghost small" id="btnAppUpdate">تحقق من تحديث التطبيق</button>' +
      '<button class="btn ghost small" id="btnUpdate">تحقق من تحديثات المحتوى</button>' +
      '<button class="btn ghost small" id="btnImport">استيراد محتوى من ملف</button>' +
      '<button class="btn ghost small" id="btnReset">تصفير تقدّم اللاعب</button>' +
      '</div><p class="cstatus" id="cstatus"></p>' +
      '<p class="pnote" style="margin-top:10px">التقدّم محفوظ على الجهاز نفسه. اللعبة شغالة أوفلاين، والمحتوى يقدر يتحدّث من النت أو من ملف JSON أو ZIP.</p></div>';

    $('parentsBody').innerHTML = body;
    if ($('btnWeekly')) $('btnWeekly').onclick = function () { if (window.Extra && Extra.openWeekly) Extra.openWeekly(); };
    $('btnAppUpdate').onclick = doAppUpdate;
    $('btnUpdate').onclick = doUpdate;
    $('btnImport').onclick = openImport;
    /* تحديث التطبيق نفسه من جوه البرنامج (APK) */
    function doAppUpdate() {
      var st = $('cstatus');
      function say(t) { if (st) st.textContent = t; }
      if (!(window.Android && Android.installUpdate)) { say('التحديث من جوه البرنامج شغال في نسخة أندرويد بس.'); return; }
      say('بندوّر على آخر إصدار…');
      /* مصدر الإصدارات: ملف على موقع التطبيق نفسه (مش محتاج GitHub) */
      var API = 'https://mmayah.github.io/salesflow/dl/nogoom-versions.json?t=' + Date.now();
      fetch(API, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.latest || !(j.versions || []).length) { say('مفيش بيانات إصدارات على الموقع.'); return; }
        var rel = (j.versions || []).filter(function (v) { return String(v.version) === String(j.latest); })[0] || j.versions[0];
        var latest = String(rel.version || j.latest);
        function cmp(a, b) {
          var A = String(a).split('.').map(Number), B = String(b).split('.').map(Number);
          for (var i = 0; i < Math.max(A.length, B.length); i++) { if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0) ? 1 : -1; }
          return 0;
        }
        if (cmp(latest, APP_VER) <= 0) { say('إنت على آخر إصدار — ' + APP_VER); return; }
        if (!rel.file) { say('مفيش ملف APK في الإصدار ' + latest); return; }
        var apk = { size: rel.size || 0, name: rel.file, url: 'https://mmayah.github.io/salesflow/dl/' + rel.file };
        var mb = ((rel.size || 0) / 1048576).toFixed(1);
        if (!confirm('فيه تحديث جديد — النسخة ' + latest + ' — الحجم ' + mb + ' ميجا.\nننزّله ونثبته فوق النسخة الحالية؟ (بياناتك وتقدّمك بتفضل زي ما هي)')) { say(''); return; }
        say('بنزّل التحديث… (' + mb + ' ميجا)');
        try { Android.installUpdate(apk.url, apk.name); } catch (e) { say('فشل بدء التنزيل.'); }
      }).catch(function () { say('مفيش نت أو حصل خطأ في الاتصال — جرّب تاني بعد شوية.'); });
    }
    $('btnReset').onclick = function () {
      openModal('تصفير التقدّم', '<p>هيتشال كل التقدّم (نجوم، عملات، شارات) ومش هينفع نرجّعه. متأكد؟</p>', function () {
        Store.reset(); location.reload();
      }, 'امسح');
    };
    show('scr-parents');
  }
  function doUpdate() {
    var st = $('cstatus');
    st.className = 'cstatus'; st.textContent = 'بيدوّر على تحديث…';
    Content.checkUpdates().then(function (r) {
      st.className = 'cstatus ok';
      st.textContent = r.updated ? ('تم تحديث المحتوى للإصدار ' + ar(r.version)) : ('المحتوى محدّث (إصدار ' + ar(r.version) + ')');
      if (r.updated) { renderTopbar(); renderHome(); }
    }).catch(function () {
      st.className = 'cstatus err';
      st.textContent = 'مفيش نت أو التحديث مش متاح — اللعبة شغالة بالمحتوى المحفوظ.';
    });
  }
  function openImport() {
    var html = '<p style="font-size:14px;color:#5b6183;margin:0 0 6px">اختار ملف JSON لمادة واحدة، أو ZIP فيه محتوى كامل. اللعبة هتتحقق من الملف قبل ما تطبّقه.</p>' +
      '<label class="filelabel">اختار ملف محتوى<input type="file" id="fileInput" accept=".json,.zip,application/json,application/zip"></label>' +
      '<p class="cstatus" id="istatus"></p>';
    openModal('استيراد محتوى', html);
    $('fileInput').onchange = function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      var st = $('istatus');
      st.className = 'cstatus'; st.textContent = 'بيتحقق من الملف…';
      Content.importFile(f, App.grade).then(function (r) {
        st.className = 'cstatus ok';
        st.textContent = 'تم استيراد المحتوى (إصدار ' + ar(r.version) + ').';
        Snd.win(); renderTopbar(); renderHome();
      }).catch(function (err) {
        st.className = 'cstatus err';
        st.innerHTML = esc(err.message) + (err.details && err.details.length ? '<br>• ' + err.details.map(esc).join('<br>• ') : '');
      });
    };
  }

  function openModal(title, html, onOk, okLabel) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = html;
    $('modal').hidden = false;
    $('modalClose').textContent = okLabel || 'تمام';
    $('modalClose').onclick = function () { $('modal').hidden = true; if (onOk) onOk(); };
  }

  /* رسالة واضحة لما اللعبة تكون مقفولة: كام ناقص، ومنين ييجي، وزرار يوديه للمراحل */
  function needMore(kind, need, have, name) {
    var isCoins = kind === 'coins';
    var left = Math.max(1, need - have);
    var unit = isCoins ? 'عملة' : 'نجمة';
    openModal(isCoins ? 'العملات مش كفاية' : 'اللعبة لسه مقفولة',
      '<p style="margin:0 0 8px;font-size:16px">محتاج <b>' + ar(need) + '</b> ' + unit + ' عشان «' + esc(name) + '»، ومعاك <b>' + ar(have) + '</b>.</p>' +
      '<p style="margin:0 0 10px;font-size:18px">فاضلك <b>' + ar(left) + '</b> ' + unit + ' بس.</p>' +
      '<p style="margin:0 0 12px;color:#5b6480;font-size:14px;line-height:1.7">' +
      (isCoins
        ? 'العملات بتزيد لما تجاوب صح في مراحل المواد (٥ عملات لكل إجابة صح)، وخلاص المرحلة بيديك مكافأة أكبر.'
        : 'النجوم بتيجي من مراحل المواد — نجمة على الأقل لما تخلّص المرحلة من أول محاولة.') +
      '</p>' +
      '<button class="btn ghost small" id="needLater" type="button">بعدين</button>',
      function () { goStages(); }, 'روح للمراحل');
    var b = document.getElementById('needLater');
    if (b) b.onclick = function () { $('modal').hidden = true; };
  }
  function goStages() {
    try { $('modal').hidden = true; } catch (e) {}
    try { if (window.Arcade && Arcade.stopAll) Arcade.stopAll(); } catch (e) {}
    renderHome();
    show('scr-home');
  }

  function wire() {
    $('saveName').onclick = function () {
      var v = ($('nameInput').value || '').trim();
      if (!v) { toast('اكتب اسمك الأول'); return; }
      S.name = v; Store.save(); Snd.unlock(); Snd.correct(); renderTopbar(); renderHome();
    };
    $('nameInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('saveName').click(); });
    $('soundBtn').onclick = function () {
      S.muted = !S.muted; Store.save(); renderTopbar();
      if (S.muted) { if (Snd.music) Snd.music.stop(); toast('الصوت اتقفل'); }
      else { if (Snd.music) Snd.music.start(); Snd.click(); toast('الصوت اتفتح'); }
    };
    $('quitQuiz').onclick = function () {
      if (guard) { pendingNav = guard.back; askExit(); }
      else { openMap(App.quiz.sid); show('scr-map'); }
    };
    $('fbNext').onclick = nextQuestion;
    $('qOptions').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick],[data-order],[data-zone],[data-left],[data-right]'); if (!b || b.disabled) return;
      if (b.hasAttribute('data-left')) {
        document.querySelectorAll('#qOptions [data-left]').forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel'); App.quiz.matchPick = +b.getAttribute('data-left'); return;
      }
      if (b.hasAttribute('data-right')) {
        if (App.quiz.matchPick === undefined || App.quiz.matchPick === null) { toast('اختار كلمة من العمود الأول'); return; }
        pairMatch(App.quiz.matchPick, b); App.quiz.matchPick = null; return;
      }
      if (b.hasAttribute('data-pick')) pickAnswer(+b.getAttribute('data-pick'));
      else if (b.hasAttribute('data-zone')) pickHot(b);
      else if (b.hasAttribute('data-order')) {
        var k = +b.getAttribute('data-order');
        App.quiz.orderSel.push(k);
        b.disabled = true; b.style.opacity = .35;
        renderSlots();
        if (App.quiz.orderSel.length === App.quiz.qs[App.quiz.i].items.length) checkOrder();
      }
    });
    $('orderSlots').addEventListener('click', function (e) {
      var s = e.target.closest('[data-slot]'); if (!s) return;
      var idx = +s.getAttribute('data-slot');
      var k = App.quiz.orderSel.splice(idx, 1)[0];
      var btn = document.querySelector('#qOptions [data-order="' + k + '"]');
      if (btn) { btn.disabled = false; btn.style.opacity = 1; }
      renderSlots();
    });
    $('orderClear').onclick = function () { renderQuestion(); };
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-back]') : null;
      if (!b) return;
      Snd.click();
      if (navStack.length > 1) { navBack(); return; }
      var to = b.getAttribute('data-back');
      if (to === 'home') { renderHome(); show('scr-home'); }
      else if (to === 'games') { if (window.Games) Games.render(); show('scr-games'); }
    });
    $('tabbar').onclick = function (e) {
      var t = e.target.closest('[data-nav]'); if (!t) return;
      var nav = t.getAttribute('data-nav');
      Snd.click();
      if (nav === 'home') { renderHome(); show('scr-home'); }
      else if (nav === 'games') { Games.render(); show('scr-games'); }
      else if (nav === 'parents') openParents();
      else if (nav === 'badges') openBadges();
    };
    document.addEventListener('click', function () { Snd.unlock(); }, { once: true });

    // عدّاد وقت اللعب اليومي + تنبيه لما الوقت يخلص
    setInterval(function () {
      var st = Store.bumpMinutes ? Store.bumpMinutes(1) : null;
      if (!st || !st.limitMinutes) return;
      var left = Store.timeLeft();
      if (left <= 0 && st.parentAlert !== Store.today()) {
        Store.setSettings({ parentAlert: Store.today() });
        openModal('خلص وقت اللعب النهاردة <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.4" r="7.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9.4v4.2l2.6 1.8M5.4 4.6 3 7M18.6 4.6 21 7M5 20l1.8-1.8M19 20l-1.8-1.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
          '<p>أهل البيت حددوا وقت للعب، والوقت خلص. تعالى بكرة تكمّل مذاكرتك.</p>' +
          '<p class="pnote">تقدّمك كله محفوظ ومش هيتأثر.</p>');
      }
    }, 60000);
  }

  function inQuiz() {
    var sc = document.querySelector('.screen.active');
    return !!sc && sc.id === 'scr-quiz';
  }
  function syncContent(silent) {
    return Content.checkUpdates().then(function (r) {
      if (!r.updated) return r;
      renderTopbar();
      if (inQuiz()) return r;              /* مش بنقاطع كويز شغال؛ الشاشة بتترسم تاني لما يرجع */
      renderHome();
      if (!silent) toast('تم تحديث المحتوى');
      return r;
    }).catch(function () { return { updated: false }; });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) syncContent(true); });
  window.addEventListener('focus', function () { syncContent(true); });

  var bootWarnTimer = null, bootReady = false;
  function bootWarnDone() {
    bootReady = true;
    if (bootWarnTimer) { clearTimeout(bootWarnTimer); bootWarnTimer = null; }
    var bw = document.getElementById('bootWarn');
    if (bw && bw.parentNode) bw.parentNode.removeChild(bw);
  }
  function bootWarn(msg) {
    try {
      if (document.getElementById('bootWarn')) return;
      var el = document.createElement('div');
      el.id = 'bootWarn';
      el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;padding:10px;background:#fff3cd;color:#7a5b00;font:14px Tahoma,Arial,sans-serif;text-align:center;z-index:9999';
      el.textContent = msg;
      document.body.appendChild(el);
    } catch (e) {}
  }
  function boot() {
    /* أي خطأ JS يبان كرسالة بدل ما الشاشة تتجمّد في صمت */
    window.addEventListener('error', function (ev) {
      try { toast('حصل خطأ غير متوقع، جرّب تقفل الشاشة وتفتحها تاني'); } catch (e) {}
      try { console.error('window.error', ev && ev.message); } catch (e) {}
    });
    /* التنبيه ده للتحميل البطيء بس: لو المحتوى جه قبل الـ٩ ثواني مبيظهرش خالص،
       ولو ظهر بيتشال أول ما التحميل يخلص أو يفشل — مينفعش يفضل عالق على الشاشة */
    bootWarnTimer = setTimeout(function () {
      bootWarnTimer = null;
      if (bootReady) return;
      bootWarn('المحتوى بياخد وقت أطول من المعتاد… استنى شوية أو اقفل التطبيق وافتحه تاني.');
    }, 9000);
    wire();
    renderTopbar();
    Content.load().then(function () {
      var g = currentGrade();
      App.grade = g ? g.id : 'g5';
      bootWarnDone();
      renderTopbar(); renderHome();
      var deep = (location.hash || '').replace(/^#\/?/, '').split('/')[0];
      var startId = deep && $('scr-' + deep) ? 'scr-' + deep : 'scr-home';
      navStack = [{ id: 'home' }];
      if (startId === 'scr-home') { navSet('home', true); }
      else {
        navStack.push({ id: normId(startId) });
        navSet(normId(startId), true);
        show(startId, { silent: true });
      }
      checkBadges();
      if (window.Games) Games.render();
      /* مزامنة فورية مع الشبكة بعد أول رسم، وبعدها بشكل دوري */
      syncContent(false);
      /* بلّغ غلاف الأندرويد إن الصفحة فتحت فعلًا — لو مسمعش، بيصلّح التخزين ويعيد التحميل */
      try { if (window.Android && Android.ready) Android.ready(); } catch (e) {}
      if (window.Extra && Extra.planAutoNote) setTimeout(function () { Extra.planAutoNote(); }, 1500);
      setInterval(function () { if (!document.hidden) syncContent(true); }, 5 * 60 * 1000);
    }).catch(function (e) {
      bootWarnDone();
      document.body.innerHTML = '<div style="padding:24px;font-family:Tahoma,sans-serif;direction:rtl">تعذر تحميل المحتوى. جرّب تحديث الصفحة.<br><small>' + esc(e.message) + '</small></div>';
    });
    if ('serviceWorker' in navigator) {
      var hadController = !!navigator.serviceWorker.controller;
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
          if (reg.update) reg.update();
          setInterval(function () { if (reg.update && !document.hidden) reg.update(); }, 10 * 60 * 1000);
          document.addEventListener('visibilitychange', function () { if (!document.hidden && reg.update) reg.update(); });
        }).catch(function () {});
      });
      var swReloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        /* سيرفس ووركر جديد: نعمل ريلود مرة واحدة (مش وقت كويز شغال) */
        if (swReloaded || !hadController) return;
        swReloaded = true;
        if (inQuiz()) return;
        location.reload();
      });
    }
  }

  window.App = {
    boot: boot, renderHome: renderHome, renderTopbar: renderTopbar, show: show, toast: toast,
    ar: ar, mascot: mascot, currentGrade: currentGrade, subjectOf: subjectOf, grades: grades,
    openMap: openMap, startStage: startStage, checkBadges: checkBadges, openModal: openModal, quiz: function () { return App.quiz; },
    needMore: needMore, goStages: goStages,
    esc: esc, plainText: plainText, gradeId: function () { return currentGrade().id; }, gradeById: gradeById,
    subjectsOf: function (gid) { var g = gradeById(gid); return (g && g.subjects) || []; },
    openParents: openParents, startSessionExt: function (o) { return window.Extra && Extra.openExamSetup && o; },
    setGuard: setGuard, clearGuard: clearGuard, askExit: askExit, guardOn: function () { return !!guard; },
    apkBack: function () { return backPress(); }
  };
  document.addEventListener('DOMContentLoaded', boot);
})();
