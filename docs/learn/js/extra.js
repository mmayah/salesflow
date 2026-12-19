/* نجّوم المذاكرة — ملفات الطلاب، تحدي اليوم، المراجعة، الامتحان، الشهادة، التخصيص، الأهل، النسخ الاحتياطي */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ar = function (n) { return App.ar(n); };
  var esc = function (s) { return App.esc(s); };
  var X = null;          // الجلسة الحالية (امتحان / مراجعة / تحدي اليوم)

  /* ---------- أفاتار كرتوني (SVG) — مش إيموجي عشان يبان زي ما هو على أي جهاز ---------- */
  var AVATARS = ['fox', 'panda', 'lion', 'penguin', 'koala', 'tiger', 'frog', 'cat'];
  var AV_NAMES = { fox: 'تعلب', panda: 'باندا', lion: 'أسد', penguin: 'بطريق', koala: 'كوالا', tiger: 'نمر', frog: 'ضفدع', cat: 'قطة' };
  function avSvg(id) {
    var pal = {
      fox:     ['#f59f00', '#b35c00', '#fff3bf'],
      panda:   ['#f1f3f5', '#343a40', '#ffffff'],
      lion:    ['#f7b731', '#a9610b', '#ffe8a3'],
      penguin: ['#4dabf7', '#1864ab', '#ffffff'],
      koala:   ['#adb5bd', '#5c636a', '#e9ecef'],
      tiger:   ['#ff922b', '#a34b00', '#fff4e6'],
      frog:    ['#51cf66', '#2b8a3e', '#d3f9d8'],
      cat:     ['#b197fc', '#5f3dc4', '#f3f0ff']
    }[id] || ['#f59f00', '#b35c00', '#fff3bf'];
    var c1 = pal[0], c2 = pal[1], c3 = pal[2];
    var ears = {
      fox:     '<path d="M15 21 L19 5 L33 15 Z" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4" stroke-linejoin="round"/><path d="M49 21 L45 5 L31 15 Z" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4" stroke-linejoin="round"/>',
      cat:     '<path d="M15 22 L18 6 L32 15 Z" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4" stroke-linejoin="round"/><path d="M49 22 L46 6 L32 15 Z" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4" stroke-linejoin="round"/>',
      tiger:   '<circle cx="14" cy="17" r="7.5" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4"/><circle cx="50" cy="17" r="7.5" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4"/>',
      lion:    '<circle cx="32" cy="33" r="26" fill="' + c2 + '"/><circle cx="32" cy="33" r="21" fill="' + c1 + '"/>',
      panda:   '<circle cx="14" cy="18" r="8" fill="' + c2 + '"/><circle cx="50" cy="18" r="8" fill="' + c2 + '"/>',
      koala:   '<circle cx="13" cy="19" r="9" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4"/><circle cx="51" cy="19" r="9" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4"/>',
      penguin: '',
      frog:    '<circle cx="17" cy="17" r="9.5" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4"/><circle cx="47" cy="17" r="9.5" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.4"/>'
    }[id] || '';
    var head = (id === 'penguin')
      ? '<circle cx="32" cy="35" r="21" fill="' + c1 + '"/><ellipse cx="32" cy="39" rx="14" ry="16" fill="' + c3 + '"/>'
      : (id === 'lion' ? '' : '<circle cx="32" cy="35" r="20" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.6"/>');
    var eyes;
    if (id === 'panda') {
      eyes = '<ellipse cx="24" cy="31" rx="5.6" ry="6.4" fill="' + c2 + '" transform="rotate(-14 24 31)"/><ellipse cx="40" cy="31" rx="5.6" ry="6.4" fill="' + c2 + '" transform="rotate(14 40 31)"/>' +
             '<circle cx="24" cy="31" r="2.3" fill="#fff"/><circle cx="40" cy="31" r="2.3" fill="#fff"/>';
    } else if (id === 'frog') {
      eyes = '<circle cx="17" cy="17" r="5.4" fill="#fff"/><circle cx="47" cy="17" r="5.4" fill="#fff"/>' +
             '<circle cx="17" cy="17.6" r="2.6" fill="' + c2 + '"/><circle cx="47" cy="17.6" r="2.6" fill="' + c2 + '"/>';
    } else {
      eyes = '<ellipse cx="25" cy="31" rx="4.4" ry="4.8" fill="#fff"/><ellipse cx="39" cy="31" rx="4.4" ry="4.8" fill="#fff"/>' +
             '<circle cx="25.4" cy="31.4" r="2.5" fill="#242a3d"/><circle cx="39.4" cy="31.4" r="2.5" fill="#242a3d"/>' +
             '<circle cx="26.4" cy="30.2" r="0.9" fill="#fff"/><circle cx="40.4" cy="30.2" r="0.9" fill="#fff"/>';
    }
    var nose = (id === 'penguin')
      ? '<path d="M32 38 L37.5 42.5 L32 47 L26.5 42.5 Z" fill="#f59f00" stroke="#b35c00" stroke-width="1"/>'
      : (id === 'frog' ? '<circle cx="24" cy="39" r="1.2" fill="' + c2 + '"/><circle cx="40" cy="39" r="1.2" fill="' + c2 + '"/>'
      : '<path d="M28.6 40.4 h6.8 l-3.4 3.2 Z" fill="' + c2 + '"/>');
    var mouth = (id === 'frog')
      ? '<path d="M20 44 Q32 53 44 44" fill="none" stroke="' + c2 + '" stroke-width="2.2" stroke-linecap="round"/>'
      : '<path d="M28 46.5 Q32 49.6 36 46.5" fill="none" stroke="' + c2 + '" stroke-width="1.8" stroke-linecap="round"/>';
    var extra = '';
    if (id === 'tiger') extra = '<path d="M24 20.5 h6.5 M33.5 20.5 h6.5 M20.5 26 h4 M39.5 26 h4" stroke="' + c2 + '" stroke-width="2.2" stroke-linecap="round"/>';
    if (id === 'fox') extra = '<path d="M32 14 l-4 6 h8 Z" fill="' + c3 + '" opacity="0.9"/>';
    var muzzle = (id === 'penguin' || id === 'frog') ? '' : '<ellipse cx="32" cy="43" rx="10.5" ry="7.5" fill="' + c3 + '"/>';
    return '<svg viewBox="0 0 64 64" aria-hidden="true">' + ears + head + muzzle + eyes + nose + mouth + extra + '</svg>';
  }
  function avatarHtml(v, cls) {
    var val = String(v == null ? '' : v);
    if (val.indexOf('svg:') === 0) {
      var id = val.slice(4);
      return '<span class="avsvg ' + (cls || '') + '">' + avSvg(id) + '</span>';
    }
    if (val && /[^\x00-\x7F]/.test(val) && val.length <= 4) return '<span class="avemo ' + (cls || '') + '">' + esc(val) + '</span>';
    return '<span class="avsvg ' + (cls || '') + '">' + avSvg('fox') + '</span>';
  }
  window.Avatar = { html: avatarHtml, svg: avSvg, list: AVATARS };
  var THEMES = [
    { id: 'blue', name: 'أزرق', c: '#4c6ef5', d: '#3b5bdb' },
    { id: 'green', name: 'أخضر', c: '#12b886', d: '#0ca678' },
    { id: 'purple', name: 'بنفسجي', c: '#7950f2', d: '#6741d9' },
    { id: 'orange', name: 'برتقالي', c: '#f76707', d: '#e8590c' },
    { id: 'pink', name: 'وردي', c: '#e64980', d: '#d6336c' }
  ];

  function screen(id, html) {
    var s = document.createElement('section');
    s.className = 'screen';
    s.id = id;
    s.innerHTML = html;
    var app = $('app');
    app.insertBefore(s, $('tabbar'));
    return s;
  }

  /* ====================== البنية ====================== */
  function build() {
    // بطاقات سريعة في الرئيسية
    var home = $('scr-home');
    var quick = document.createElement('div');
    quick.className = 'quick';
    quick.id = 'quickCards';
    home.insertBefore(quick, $('gradeTabs'));

    // زر الإعدادات في الشريط العلوي
    var wallet = document.querySelector('.wallet');
    var gear = document.createElement('button');
    gear.className = 'iconbtn';
    gear.id = 'btnSettings';
    gear.setAttribute('aria-label', 'الإعدادات');
    gear.innerHTML = '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.6l1.3 2.5 2.8-.5.6 2.8 2.5 1.3-1.3 2.5 1.3 2.5-2.5 1.3-.6 2.8-2.8-.5L12 21.4l-1.3-2.5-2.8.5-.6-2.8-2.5-1.3 1.3-2.5L4.8 8.7l2.5-1.3.6-2.8 2.8.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
    wallet.appendChild(gear);

    // الشريط العلوي: صورة الطالب قابلة للضغط
    var player = $('player');
    player.setAttribute('role', 'button');
    player.style.cursor = 'pointer';
    player.onclick = function () { openProfiles(); };

    screen('scr-session', '<div class="quizhead"><button class="iconbtn back" id="sxQuit" aria-label="خروج">✕</button>' +
      '<div class="qprogwrap"><div class="qprog" id="sxProg"></div></div>' +
      '<div class="qcount" id="sxCount">١/٥</div></div>' +
      '<div class="quizbody"><div class="qcard"><div class="qmeta"><span class="topic" id="sxTopic">موضوع</span><span class="qtype" id="sxType">اختيار</span></div>' +
      '<p class="qtext" id="sxText">السؤال</p><div class="options" id="sxOptions"></div></div>' +
      '<div class="feedback" id="sxFeedback" hidden><div class="fbTitle" id="sxFbTitle"></div><p class="fbWhy" id="sxFbWhy"></p>' +
      '<button class="btn primary" id="sxNext">التالي</button></div></div>');

    screen('scr-examres', '<div class="resultcard"><div class="resMascot" id="exMascot"></div><h2 id="exTitle">نتيجة الامتحان</h2>' +
      '<div class="exscore" id="exScore">٠</div><p class="resScore" id="exSub"></p><div id="exWrong"></div><div class="resBtns" id="exBtns"></div></div>');

    screen('scr-cert', '<div class="certwrap"><div class="cert" id="certBody"></div>' +
      '<div class="certbtns"><button class="btn primary" id="certPrint">اطبع الشهادة</button>' +
      '<button class="btn ghost" id="certBack">رجوع</button></div></div>');

    screen('scr-settings', '<div class="screenhead"><button class="iconbtn back" data-back="home" aria-label="رجوع">→</button>' +
      '<div class="headtext"><h2>الإعدادات</h2><p>التخصيص ورقابة الأهل والنسخ الاحتياطي</p></div></div><div id="settingsBody"></div>');

    screen('scr-examsetup', '<div class="screenhead"><button class="iconbtn back" data-back="home" aria-label="رجوع">→</button>' +
      '<div class="headtext"><h2>وضع الامتحان</h2><p>اختار المادة وعدد الأسئلة والوقت</p></div></div><div id="examSetupBody"></div>');

    $('btnSettings').onclick = function () { Snd.click(); openSettings(); };
    $('sxQuit').onclick = function () { quitSession(); };
    $('sxNext').onclick = function () { nextSession(); };
    $('certBack').onclick = function () { App.show('scr-map'); };
    $('certPrint').onclick = function () {
      Snd.click();
      try { if (window.Android && Android.printPage) { Android.printPage(); return; } } catch (e) {}
      try { window.print(); } catch (e) { App.toast('الطباعة مش متاحة على الجهاز ده'); }
    };
    applyTheme();
  }

  /* ====================== التخصيص ====================== */
  function applyTheme() {
    var s = Store.settings();
    var t = THEMES.filter(function (x) { return x.id === s.theme; })[0] || THEMES[0];
    document.documentElement.style.setProperty('--brand', t.c);
    document.documentElement.style.setProperty('--brand-d', t.d);
    document.body.classList.toggle('night', !!s.night);
  }

  /* ====================== الملفات ====================== */
  function openProfiles() {
    Snd.click();
    var list = Store.list();
    var html = '<div class="profgrid">' + list.map(function (p) {
      return '<button class="profcard' + (p.active ? ' on' : '') + '" data-switch="' + p.id + '">' +
        '<span class="pav">' + p.avatar + '</span><b>' + esc(p.name) + '</b>' +
        '<span class="pmeta">' + ar(p.stars) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg> · ' + ar(p.coins) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7.6v8.8M9.8 9.6h3.5a2 2 0 0 1 0 4H9.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></span></button>';
    }).join('') + '</div>' +
      '<button class="btn primary" id="btnNewProfile" style="margin-top:14px">+ طالب جديد</button>' +
      (list.length > 1 ? '<p class="pnote">تقدر تحذف ملف من الإعدادات.</p>' : '');
    App.openModal('مين بيلعب؟', html);
    var m = $('modalBody');
    m.querySelectorAll('[data-switch]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-switch');
        if (id === Store.activeId()) { $('modal').hidden = true; return; }
        Store.switchTo(id); location.reload();
      };
    });
    $('btnNewProfile').onclick = function () { newProfileForm(); };
  }

  function newProfileForm() {
    var html = '<label class="lbl">اسم الطالب</label><input id="npName" class="inp" maxlength="20" placeholder="مثال: نور">' +
      '<label class="lbl">اختار صورته</label><div class="avgrid" id="npAv">' +
      AVATARS.map(function (a, i) { return '<button class="av' + (i === 0 ? ' on' : '') + '" data-av="svg:' + a + '">' + avSvg(a) + '</button>'; }).join('') +
      '</div>';
    App.openModal('طالب جديد', html, function () {
      var name = ($('npName').value || '').trim();
      if (!name) { App.toast('اكتب الاسم الأول'); return; }
      var av = ($('npAv').querySelector('.av.on') || {}).getAttribute ? $('npAv').querySelector('.av.on').getAttribute('data-av') : 'svg:fox';
      Store.createProfile(name, av);
      location.reload();
    }, 'ابدأ');
    $('npAv').onclick = function (e) {
      var b = e.target.closest('[data-av]'); if (!b) return;
      $('npAv').querySelectorAll('.av').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
    };
  }

  /* ====================== تحدي اليوم ====================== */
  function dailyCard() {
    var d = Store.dailyState(), stk = d.streak || 0;
    var stkLine = stk ? (' · سلسلة ' + ar(stk) + ' يوم <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6c3.4 3.3 5.6 6.1 5.6 9.4A5.6 5.6 0 0 1 12 21.6a5.6 5.6 0 0 1-5.6-5.7c0-2 .9-3.7 2.2-5.3.3 1.3 1 2.1 2 2.3-.5-3.3.2-6.1 3.4-10.3z"/></svg>') : '';
    if (d.done) return '<div class="qcard2 done"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M7.8 12.2l2.8 2.8 5.6-5.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><b>تحدي اليوم خلص</b><span class="qs">نتيجتك ' + ar(d.score) + ' من ' + ar(10) + ' · استنى بكرة' + stkLine + '</span></div>';
    return '<button class="qcard2" data-act="daily"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.5"/></svg></span><b>تحدي اليوم</b><span class="qs">١٠ أسئلة من منهجك · مكافأة ٢٠ عملة' + stkLine + '</span></button>';
  }
  function startDaily() {
    var g = App.gradeId();
    var pool = allQuestions(g);
    if (pool.length < 10) { App.toast('مفيش أسئلة كفاية'); return; }
    var qs = shuffle(pool).slice(0, 10);
    startSession({ mode: 'daily', qs: qs, title: 'تحدي اليوم' });
  }

  /* ====================== المراجعة ====================== */
  function reviewCard() {
    var due = Store.reviewDue().length, all = Store.reviewCount();
    return '<button class="qcard2" data-act="review"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.4 4.6h6.2a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H5.4z"/><path d="M18.6 4.6h-6.2a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6.2z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span><b>دفتر الأخطاء</b><span class="qs">' +
      (all ? (ar(due) + ' سؤال مستني النهاردة · ' + ar(all) + ' في الدفتر') : 'لسه مفيش أسئلة غلط — تمام!') + '</span></button>';
  }
  function startReview() {
    var due = Store.reviewDue();
    if (!due.length) { App.toast('مفيش أسئلة في دفتر الأخطاء مستنية النهاردة'); return; }
    var qs = [];
    due.slice(0, 30).forEach(function (it) {
      var q = findQuestion(it);
      if (q) qs.push(q);
    });
    if (!qs.length) { App.toast('الأسئلة القديمة مش موجودة في المحتوى الحالي'); return; }
    startSession({ mode: 'review', qs: qs, title: 'دفتر الأخطاء' });
  }

  /* ====================== الامتحان ====================== */
  function openExamSetup() {
    var g = App.gradeId(), subs = App.subjectsOf(g);
    var html = '<div class="pcard"><h3>اختار المادة</h3><div class="pickrow" id="exSubject">' +
      subs.map(function (s, i) { return '<button class="pick' + (i === 0 ? ' on' : '') + '" data-sid="' + s.id + '">' + esc(s.name) + '</button>'; }).join('') +
      '</div><h3 style="margin-top:14px">الوحدة</h3><div class="pickrow" id="exUnit"></div>' +
      '<h3 style="margin-top:14px">عدد الأسئلة</h3><div class="pickrow" id="exCount">' +
      [5, 10, 15, 20, 30].map(function (n, i) { return '<button class="pick' + (i === 0 ? ' on' : '') + '" data-n="' + n + '">' + ar(n) + '</button>'; }).join('') +
      '</div><h3 style="margin-top:14px">الوقت</h3><div class="pickrow" id="exTime">' +
      [5, 10, 15, 20, 30, 45].map(function (n, i) { return '<button class="pick' + (i === 0 ? ' on' : '') + '" data-min="' + n + '">' + ar(n) + ' دقايق</button>'; }).join('') +
      '</div><button class="btn primary" id="exStart" style="margin-top:16px">ابدأ الامتحان</button>' +
      '<p class="pnote">مفيش تصحيح ولا شرح أثناء الامتحان — النتيجة في الآخر بدرجة من ١٠٠.</p></div>' +
      '<div class="pcard"><h3>آخر امتحاناتك</h3>' + examHistory() + '</div>';
    $('examSetupBody').innerHTML = html;
    App.show('scr-examsetup');
    function fillUnits(sid) {
      var sub = App.subjectsOf(g).filter(function (x) { return x.id === sid; })[0] || { stages: [] };
      var html = '<button class="pick on" data-u="-1">كل المادة</button>';
      (sub.stages || []).forEach(function (st, i) {
        var lbl = String(st.title || '').split(':').pop().trim().slice(0, 22) || ('مرحلة ' + (i + 1));
        html += '<button class="pick" data-u="' + i + '">' + ar(i + 1) + ' · ' + esc(lbl) + '</button>';
      });
      $('exUnit').innerHTML = html;
      pickRow('exUnit');
    }
    fillUnits(subs[0] ? subs[0].id : '');
    pickRow('exSubject'); pickRow('exCount'); pickRow('exTime');
    $('exSubject').addEventListener('click', function (e) {
      var b = e.target.closest('.pick'); if (!b) return;
      setTimeout(function () { fillUnits(b.getAttribute('data-sid')); }, 0);
    });
    $('exStart').onclick = function () {
      var sid = $('exSubject').querySelector('.pick.on').getAttribute('data-sid');
      var n = +$('exCount').querySelector('.pick.on').getAttribute('data-n');
      var min = +$('exTime').querySelector('.pick.on').getAttribute('data-min');
      var uEl = $('exUnit').querySelector('.pick.on');
      var unit = uEl ? +uEl.getAttribute('data-u') : -1;
      var pool = subjectQuestions(g, sid);
      if (unit >= 0) pool = pool.filter(function (q) { return q.__si === unit; });
      if (pool.length < 3) { App.toast('الأسئلة مش كفاية في الاختيار ده'); return; }
      var qs = shuffle(pool).slice(0, Math.min(n, pool.length));
      startSession({ mode: 'exam', qs: qs, minutes: min, sid: sid, grade: g, title: 'امتحان' });
    };
  }
  function examHistory() {
    var ex = Store.exams();
    if (!ex.length) return '<div class="empty">لسه مفيش امتحانات</div>';
    return ex.slice(0, 5).map(function (e) {
      return '<div class="prow"><span class="pn">' + esc(e.name || '') + ' · ' + esc(e.date) + '</span><span class="pv">' + ar(e.score) + '/١٠٠</span></div>';
    }).join('');
  }
  function pickRow(id) {
    $(id).onclick = function (e) {
      var b = e.target.closest('.pick'); if (!b) return;
      $(id).querySelectorAll('.pick').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on'); Snd.click();
    };
  }

  /* ====================== جلسة الأسئلة ====================== */
  /* أنواع الأسئلة اللي شاشة الجلسة بتعرف ترسمها فعلًا.
     hotspot / listen / match / dict كانت بتكسر الشاشة (options مش موجودة) */
  function playable(q) { return !!q && (q.type === 'mcq' || q.type === 'tf' || q.type === 'order'); }
  function playableOnly(list, need) {
    var out = list.filter(playable);
    if (out.length < need) {
      var extra = allQuestions(App.gradeId()).filter(playable);
      out = out.concat(shuffle(extra).filter(function (q) { return out.indexOf(q) < 0; }));
    }
    return out;
  }

  function startSession(opts) {
    var want = (opts.qs || []).length;
    opts.qs = playableOnly(opts.qs || [], want);
    if (!opts.qs.length) { App.toast('مفيش أسئلة مناسبة للجلسة دي'); return; }
    X = { mode: opts.mode, qs: opts.qs, i: 0, correct: 0, answers: [], minutes: opts.minutes || 0, sid: opts.sid, grade: opts.grade, answered: false, orderSel: [] };
    if (opts.minutes) {
      X.endsAt = Date.now() + opts.minutes * 60000;
      X.timer = setInterval(function () {
        if (!X) { return; }
        var left = Math.max(0, Math.round((X.endsAt - Date.now()) / 1000));
        $('sxCount').textContent = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
        if (left <= 0) { clearInterval(X.timer); finishSession(true); }
      }, 500);
    }
    App.setGuard(opts.mode === 'exam' ? 'الامتحان' : (opts.mode === 'daily' ? 'تحدي اليوم' : (opts.mode === 'champ' ? 'تحدي الأبطال' : 'المراجعة')), 'session', {
      back: opts.mode === 'exam' ? 'scr-examsetup' : 'home',
      onExit: function () { if (X && X.timer) clearInterval(X.timer); X = null; }
    });
    App.show('scr-session');
    renderSession();
  }
  function renderSession() {
    var q = X, it = q.qs[q.i];
    $('sxProg').style.width = Math.round(q.i / q.qs.length * 100) + '%';
    if (!q.minutes) $('sxCount').textContent = ar(q.i + 1) + '/' + ar(q.qs.length);
    $('sxTopic').textContent = it.topic || 'مذاكرة';
    $('sxType').textContent = it.type === 'tf' ? 'صح أم خطأ' : (it.type === 'order' ? 'ترتيب' : 'اختيار من متعدد');
    $('sxText').textContent = it.q || '';
    $('sxFeedback').hidden = true;
    q.answered = false; q.orderSel = [];
    var box = $('sxOptions');
    box.innerHTML = '';
    if (it.type === 'order') {
      var pool = shuffle(it.items.map(function (t, i) { return { t: t, k: i }; }));
      box.innerHTML = pool.map(function (o) {
        return '<button class="opt" data-order="' + o.k + '"><span class="k">⇅</span><span>' + esc(o.t) + '</span></button>';
      }).join('');
      box.innerHTML += '<div class="orderSlots" id="sxSlots"></div><button class="btn ghost small" id="sxClear">مسح</button>';
      $('sxClear').onclick = function () { q.orderSel = []; drawSlots(); };
      drawSlots();
    } else {
      var raw = it.type === 'tf' ? ['صح ✔', 'خطأ ✘'] : (it.options || []).slice();
    if (!raw.length) { nextSession(); return; }
      var order = shuffle(raw.map(function (_, i) { return i; }));
      box.innerHTML = order.map(function (k, i) {
        return '<button class="opt" data-pick="' + k + '"><span class="k">' + ar(i + 1) + '</span><span>' + esc(raw[k]) + '</span></button>';
      }).join('');
    }
    box.onclick = function (e) {
      var b = e.target.closest('.opt'); if (!b || b.disabled) return;
      if (b.hasAttribute('data-pick')) pick(+b.getAttribute('data-pick'));
      else if (b.hasAttribute('data-order')) {
        var k = +b.getAttribute('data-order');
        if (q.orderSel.indexOf(k) !== -1) return;
        q.orderSel.push(k); b.disabled = true; drawSlots(); Snd.click();
        if (q.orderSel.length === it.items.length) checkOrder();
      }
    };
  }
  function drawSlots() {
    var q = X, it = q.qs[q.i], box = $('sxSlots');
    if (!box) return;
    box.innerHTML = q.orderSel.length ? q.orderSel.map(function (k, i) {
      return '<span class="slot">' + ar(i + 1) + '. ' + esc(it.items[k]) + '</span>';
    }).join('') : '<span class="ph">دوس على العناصر بالترتيب الصح…</span>';
  }
  function pick(idx) {
    var q = X, it = q.qs[q.i];
    var ok = it.type === 'tf' ? ((idx === 0) === it.answer) : (idx === it.answer);
    var right = it.type === 'tf' ? (it.answer ? 'صح' : 'خطأ') : ((it.options || [])[it.answer] || '');
    settle(ok, right);
  }
  function checkOrder() {
    var q = X, it = q.qs[q.i];
    var ok = q.orderSel.length === it.items.length && q.orderSel.every(function (k, i) { return k === i; });
    settle(ok, it.items.join(' ← '));
  }
  function settle(ok, rightText) {
    var q = X, it = q.qs[q.i];
    if (q.answered) return;
    q.answered = true;
    if (ok) q.correct++;
    q.answers.push({ q: it, ok: ok });

    // المراجعة الذكية
    if (it.__key) Store.reviewAnswer(it.__key, ok);
    else if (!ok && it.__g) Store.addReview(it.__g, it.__s, it.__si, it.__qi);
    if (!ok && it.__g) Store.addReview(it.__g, it.__s, it.__si, it.__qi);
    Store.recordTopic(it.__g || q.grade || 'g5', it.__s || q.sid || '', it.topic || 'عام', ok);

    var opts = document.querySelectorAll('#sxOptions .opt');
    if (q.mode === 'exam' || q.mode === 'champ') {
      Array.prototype.forEach.call(opts, function (b) { b.disabled = true; });
      if (ok) Snd.correct(); else Snd.wrong();
      setTimeout(function () { if (X) nextSession(); }, 140);
      return;
    }
    for (var i = 0; i < opts.length; i++) {
      opts[i].disabled = true;
      var k = opts[i].getAttribute('data-pick');
      if (k === null) continue;
      var okIdx = it.type === 'tf' ? (it.answer ? 0 : 1) : it.answer;
      if (+k === okIdx) opts[i].classList.add('correct');
      else if (!ok && +k === it.__picked) opts[i].classList.add('wrong');
    }
    var fb = $('sxFeedback');
    fb.hidden = false;
    fb.className = 'feedback ' + (ok ? 'ok' : 'no');
    $('sxFbTitle').textContent = ok ? 'إجابة صحيحة!' : 'الإجابة الصح: ' + rightText;
    $('sxFbWhy').textContent = it.explain || '';
    if (ok) Snd.correct(); else Snd.wrong();
  }
  function nextSession() {
    if (!X) return;
    Snd.click();
    if (X.i + 1 >= X.qs.length) { finishSession(false); return; }
    X.i++; renderSession();
  }
  function quitSession() {
    App.show(X && X.mode === 'exam' ? 'scr-examsetup' : 'home');
  }
  function finishSession(byTime) {
    App.clearGuard();
    var q = X;
    if (q.timer) clearInterval(q.timer);
    X = null;
    var total = q.qs.length, correct = q.correct;
    if (q.mode === 'exam' || q.mode === 'champ') {
      var score = Math.round(correct / total * 100);
      if (q.mode === 'champ') {
        var stc = score >= 90 ? 3 : (score >= 70 ? 2 : (score >= 50 ? 1 : 0));
        Store.setArcade('champ', stc);
        Store.addCoins(Math.round(score / 5));
        $('exMascot').innerHTML = App.mascot(score >= 50 ? 'party' : 'sad');
        $('exTitle').textContent = 'تحدي الأبطال';
        $('exScore').textContent = ar(score);
        $('exSub').textContent = 'جاوبت ' + ar(correct) + ' من ' + ar(total) + ' صح · نجوم التحدي: ' + [0,1,2].map(function (i) { return i < stc ? '★' : '☆'; }).join('');
        $('exWrong').innerHTML = '';
        $('exBtns').innerHTML = '<button class="btn primary" data-act="home">تمام</button>';
        $('exBtns').onclick = function () { App.show('scr-games'); if (window.Arcade) Arcade.render(); };
        if (score >= 50) Snd.win(); else Snd.wrong();
        App.renderTopbar();
        App.show('scr-examres');
        return;
      }
      var sub = App.subjectsOf(q.grade).filter(function (s) { return s.id === q.sid; })[0];
      Store.addExam({ date: Store.today(), score: score, total: total, name: sub ? sub.name : '', g: q.grade, s: q.sid });
      var coins = Math.round(score / 10);
      Store.addCoins(coins);
      $('exMascot').innerHTML = App.mascot(score >= 50 ? 'party' : 'sad');
      $('exTitle').textContent = byTime ? 'خلص الوقت!' : 'نتيجة الامتحان';
      $('exScore').textContent = ar(score);
      $('exSub').textContent = 'جاوبت ' + ar(correct) + ' من ' + ar(total) + ' صح · ' + (sub ? sub.name : '') + ' · كسبت ' + ar(coins) + ' عملة';
      var wrongs = q.answers.filter(function (a) { return !a.ok; });
      $('exWrong').innerHTML = wrongs.length
        ? ('<div style="margin:14px 0 6px;text-align:right"><b style="font-size:15px">غلطت في ' + ar(wrongs.length) + ' سؤال:</b></div>' +
           wrongs.slice(0, 25).map(function (a) {
             var it = a.q;
             var right = it.type === 'tf' ? (it.answer ? 'صح' : 'خطأ') : (Array.isArray(it.options) ? it.options[it.answer] : '');
             return '<div style="text-align:right;background:#fff;border:1px solid #e6e8f5;border-radius:12px;padding:10px 12px;margin-bottom:8px">' +
               '<div style="font-size:14px;font-weight:700;line-height:1.7">' + esc(it.q) + '</div>' +
               '<div style="font-size:13px;color:#1f9d55;margin-top:4px">الإجابة الصح: ' + esc(right) + '</div>' +
               (it.explain ? '<div style="font-size:12.5px;color:#5b6183;margin-top:4px;line-height:1.7">' + esc(it.explain) + '</div>' : '') +
               '</div>';
           }).join('') + '<p class="pnote" style="text-align:right">الأسئلة دي اتسجلت في دفتر الأخطاء وهترجعلك بعد يوم.</p>')
        : '<p class="pnote" style="text-align:right">مفيش غلط — كل الإجابات صح! <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20.4l3-9.4 6.4 6.4z"/><path d="M13.4 4.4l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/><circle cx="18.4" cy="13.4" r="1.3"/><circle cx="19.6" cy="7.6" r="1"/></svg></p>';
      $('exBtns').innerHTML = '<button class="btn primary" data-act="again">امتحان تاني</button><button class="btn ghost" data-act="home">الرئيسية</button>';
      $('exBtns').onclick = function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return;
        if (b.getAttribute('data-act') === 'again') openExamSetup(); else App.show('home');
      };
      if (score >= 50) Snd.win(); else Snd.wrong();
      App.renderTopbar();
      App.show('scr-examres');
      return;
    }
    var coins2 = correct * 2;
    if (q.mode === 'daily') { Store.dailyDone(correct, 20 + coins2); }
    else { Store.addCoins(coins2); }
    Snd.win();
    App.renderTopbar(); App.renderHome();
    App.show('home');
    App.openModal(q.mode === 'daily' ? 'تحدي اليوم خلص! <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.5"/></svg>' : 'خلصت المراجعة! <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 10.4a6 6 0 0 1 6-6h7.2M19.4 13.6a6 6 0 0 1-6 6H6.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M15.4 2.2l2.8 2.2-2.8 2.2M8.6 21.8L5.8 19.6l2.8-2.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '<p>جاوبت <b>' + ar(correct) + '</b> من <b>' + ar(total) + '</b> صح، وكسبت <b>' + ar(coins2 + (q.mode === 'daily' ? 20 : 0)) + '</b> عملة.</p>' +
      (q.mode === 'daily' ? '<p class="pnote">تعالى بكرة لتحدي جديد — سلسلة أيامك بقت ' + ar(Store.dailyStreak()) + ' يوم.</p>' : '<p class="pnote">الأسئلة اللي غلطت فيها اتسجلت في دفتر الأخطاء وهترجعلك بعد يوم.</p>'),
      function () { App.show('home'); });
  }

  /* ====================== الشهادة ====================== */
  function openCert(gid, sid) {
    var g = App.gradeById(gid), s = App.subjectOf(gid, sid);
    if (!g || !s) return;
    var n = (s.stages || []).length, stars = Store.subjectStars(gid, sid, n);
    var p = Store.get();
    var date = new Date();
    var dateTxt = date.getDate() + '/' + (date.getMonth() + 1) + '/' + date.getFullYear();
    $('certBody').innerHTML =
      '<div id="certPhoto"></div>' +
      '<div class="certbadge"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 2.4h3.2L12 8.6 9 10.2zM16.6 2.4h-3.2L12 8.6 15 10.2z"/><circle cx="12" cy="15.2" r="6" /><path d="M12 11.8l1.1 2.3 2.5.4-1.8 1.8.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.8 2.5-.4z" style="fill:#fff"/></svg></div>' +
      '<h1>شهادة إتمام</h1>' +
      '<p class="certline">نشهد بأن</p>' +
      '<p class="certname">' + esc(p.name || 'الطالب') + '</p>' +
      '<p class="certline">أتمّ كل مراحل مادة</p>' +
      '<p class="certsub">' + esc(s.name) + '</p>' +
      '<p class="certline">في ' + esc(g.name) + ' وحصل على <b>' + ar(stars) + '</b> نجمة</p>' +
      '<div class="certstars">' + '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg>'.repeat(Math.min(stars, 15)) + '</div>' +
      '<div class="certfoot"><span>التاريخ: ' + dateTxt + '</span><span>نجّوم — لعبة المذاكرة</span></div>';
    App.show('scr-cert');
    applyPhoto();
  }

  /* ====================== الإعدادات ====================== */
  function openSettings() {
    var p = Store.get(), st = Store.settings();
    var body = '';
    body += '<div class="pcard"><h3>الطالب</h3><div class="profgrid">' +
      Store.list().map(function (x) {
        return '<button class="profcard' + (x.active ? ' on' : '') + '" data-switch="' + x.id + '">' +
          '<span class="pav">' + (x.active && photoCache ? '<img class="avimg" src="' + photoCache + '" alt="">' : avatarHtml(x.avatar)) + '</span><b>' + esc(x.name) + '</b><span class="pmeta">' + ar(x.stars) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg></span></button>';
      }).join('') + '</div>' +
      '<div class="settingsrow"><button class="btn ghost small" id="stNewProfile">+ طالب جديد</button>' +
      (Store.list().length > 1 ? '<button class="btn ghost small" id="stDelProfile">حذف الطالب الحالي</button>' : '') + '</div></div>';

    body += '<div class="pcard"><h3>صورة الطالب</h3>' +
      '<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><div id="stPhoto" class="pavbox">' + avatarHtml(p.avatar) + '</div>' +
      '<div class="settingsrow" style="margin:0"><button class="btn ghost small" id="stPhotoCam">كاميرا</button>' +
      '<button class="btn ghost small" id="stPhotoGal">معرض</button>' +
      '<button class="btn ghost small" id="stPhotoDel">امسح</button></div></div>' +
      '<p class="pnote" style="margin:0 0 8px">الصورة محفوظة على الجهاز بس (مفيش رفع لأي مكان).</p>' +
      '<div class="avgrid" id="stAv">' +
      AVATARS.map(function (a) {
        var on = (p.avatar === 'svg:' + a);
        return '<button class="av' + (on ? ' on' : '') + '" data-av="svg:' + a + '" aria-label="' + esc(AV_NAMES[a] || a) + '">' + avSvg(a) + '</button>';
      }).join('') + '</div>' +
      '<p class="pnote" style="margin:8px 0 0">أو اختار صورة من عندك بالكاميرا أو المعرض، وهتقدر تقصّها قبل الحفظ.</p></div>';

    body += '<div class="pcard"><h3>لون اللعبة</h3><div class="themegrid" id="stTheme">' +
      THEMES.map(function (t) { return '<button class="th' + (t.id === st.theme ? ' on' : '') + '" data-theme="' + t.id + '" style="--tc:' + t.c + '"><i></i>' + t.name + '</button>'; }).join('') + '</div>' +
      '<div class="settingsrow"><button class="btn ghost small" id="stNight">' + (st.night ? '<svg class="nico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.4" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.2 5.2l1.9 1.9M16.9 16.9l1.9 1.9M18.8 5.2l-1.9 1.9M7.1 16.9l-1.9 1.9"/></g></svg> اقفل الوضع الليلي' : '<svg class="nico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="currentColor"/></svg> الوضع الليلي') + '</button></div></div>';

    body += '<div class="pcard"><h3>رقابة الأهل</h3>' +
      '<label class="lbl">وقت اللعب اليومي</label><div class="pickrow" id="stLimit">' +
      [0, 15, 30, 45, 60].map(function (m) { return '<button class="pick' + (st.limitMinutes === m ? ' on' : '') + '" data-min="' + m + '">' + (m ? ar(m) + ' دقيقة' : 'مفتوح') + '</button>'; }).join('') + '</div>' +
      '<label class="lbl">هدف اليوم (مراحل)</label><div class="pickrow" id="stGoal">' +
      [0, 1, 2, 3, 5].map(function (m) { return '<button class="pick' + (st.goalStages === m ? ' on' : '') + '" data-goal="' + m + '">' + (m ? ar(m) : 'مفتوح') + '</button>'; }).join('') + '</div>' +
      '<p class="pnote" id="stUsage"></p></div>';

    var rm = remindGet(), hasN = !!nativeRemind();
    body += '<div class="pcard"><h3>تذكير الموبايل</h3>' +
      '<p class="pnote" style="margin-top:0">إشعار حقيقي على الموبايل كل يوم في الوقت اللي تختاره، وجواه خطة النهاردة.</p>' +
      '<label class="lbl">وقت التذكير اليومي</label><input type="time" id="stRemTime" class="inp" value="' + fmtTime(rm.h, rm.m) + '">' +
      '<div class="settingsrow" style="margin-top:10px"><button class="btn primary small" id="stRemOn">' + (rm.on ? 'حدّث الوقت' : 'شغّل التذكير') + '</button>' +
      (rm.on ? '<button class="btn ghost small" id="stRemOff">اقفله</button>' : '') +
      '<button class="btn ghost small" id="stRemTest">جرّب إشعار</button></div>' +
      '<p class="cstatus" id="stRemStatus">' + esc(remindStatusText(rm, hasN)) + '</p></div>';

    var bks = (Store.localBackups ? Store.localBackups() : []);
    body += '<div class="pcard"><h3>نسخ محفوظة على الجهاز</h3>' +
      '<p class="pnote" style="margin-top:0">نسخة تلقائية كل يوم (آخر ٣ أيام). لو حصلت مشكلة تقدر ترجّع تقدّمك من هنا.</p>' +
      (bks.length ? bks.map(function (b) {
        return '<div class="settingsrow" style="margin:0 0 6px"><span style="flex:1;font-size:13px">' + esc(b.date) + ' · ' + ar(b.stars) + ' نجمة · ' + ar(b.profiles) + ' طالب</span>' +
          '<button class="btn ghost small" data-bk="' + esc(b.key) + '">رجّع</button></div>';
      }).join('') : '<div class="empty">مفيش نسخ لسه</div>') + '</div>';

    body += '<div class="pcard"><h3>نسخة احتياطية</h3><p class="pnote" style="margin-top:0">صدّر ملف فيه كل الطلاب وتقدّمهم، وارجعه على أي جهاز تاني.</p>' +
      '<div class="settingsrow"><button class="btn primary small" id="stExport">تصدير التقدّم</button>' +
      '<label class="btn ghost small filelabel2">استيراد ملف<input type="file" id="stImport" accept=".json,application/json"></label></div>' +
      '<p class="cstatus" id="stStatus"></p></div>';

    body += '<p class="pnote" style="text-align:center;opacity:.65;margin-top:4px">الإصدار ' +
      (window.APP_VER || '') + (window.Android ? ' · أبك' : ' · ويب') + '</p>';

    $('settingsBody').innerHTML = body;
    App.show('scr-settings');

    $('stPhotoCam').onclick = function () { pickPhoto(true); };
    $('stPhotoGal').onclick = function () { pickPhoto(false); };
    $('stPhotoDel').onclick = function () {
      photoDel(Store.activeId()).then(function () { applyPhoto(); openSettings(); App.toast('اتمسحت الصورة'); });
    };
    photoGet(Store.activeId()).then(function (d) {
      var box = $('stPhoto');
      if (d && box) box.innerHTML = '<img class="avimg" src="' + d + '" alt="">';
      if (d) {
        var pc = document.querySelector('#settingsBody .profcard.on .pav');
        if (pc) pc.innerHTML = '<img class="avimg" src="' + d + '" alt="">';
      }
    });
    $('settingsBody').onclick = function (e) {
      var sw = e.target.closest('[data-switch]');
      if (sw) { var id = sw.getAttribute('data-switch'); if (id !== Store.activeId()) { Store.switchTo(id); location.reload(); } return; }
      var av = e.target.closest('[data-av]');
      if (av) {
        /* اختيار أفاتار كرتوني بيشيل الصورة الشخصية عشان يبان فورًا */
        Store.setAvatar(av.getAttribute('data-av'));
        photoDel(Store.activeId()).then(function () { applyPhoto(); openSettings(); }).catch(function () { applyPhoto(); openSettings(); });
        return;
      }
      var th = e.target.closest('[data-theme]');
      if (th) { Store.setSettings({ theme: th.getAttribute('data-theme') }); applyTheme(); openSettings(); return; }
      var lm = e.target.closest('[data-min]');
      if (lm) { Store.setSettings({ limitMinutes: +lm.getAttribute('data-min') }); openSettings(); return; }
      var gl = e.target.closest('[data-goal]');
      if (gl) { Store.setSettings({ goalStages: +gl.getAttribute('data-goal') }); openSettings(); return; }
      var bk = e.target.closest('[data-bk]');
      if (bk) {
        if (Store.restoreLocal(bk.getAttribute('data-bk'))) { App.toast('رجّعنا النسخة'); setTimeout(function () { location.reload(); }, 500); }
        else App.toast('النسخة مش صالحة');
        return;
      }
    };
    var rOn = $('stRemOn'); if (rOn) rOn.onclick = turnOnReminder;
    var rOff = $('stRemOff'); if (rOff) rOff.onclick = turnOffReminder;
    var rTest = $('stRemTest'); if (rTest) rTest.onclick = testReminder;
    var n1 = $('stNewProfile'); if (n1) n1.onclick = function () { newProfileForm(); };
    var d1 = $('stDelProfile'); if (d1) d1.onclick = function () {
      App.openModal('حذف الملف', '<p>هيتشال تقدّم الطالب ده كله. متأكد؟</p>', function () { Store.removeProfile(Store.activeId()); location.reload(); }, 'احذف');
    };
    $('stNight').onclick = function () { Store.setSettings({ night: !Store.settings().night }); applyTheme(); openSettings(); };
    var usage = Store.settings();
    $('stUsage').textContent = 'استخدم النهاردة ' + ar(usage.usedMinutes || 0) + ' دقيقة، وخلّص ' + ar(usage.stagesToday || 0) + ' مرحلة.';
    $('stExport').onclick = exportBackup;
    $('stImport').onchange = importBackup;
  }

  function exportBackup() {
    var data = JSON.stringify(Store.exportAll());
    var name = 'nogoom-backup-' + Store.today() + '.json';
    var stt = $('stStatus');
    if (window.Android && Android.saveBackup) {
      var path = '';
      try { path = Android.saveBackup(name, data); } catch (e) { path = ''; }
      if (path) {
        if (stt) { stt.className = 'cstatus ok'; stt.textContent = 'اتحفظ الملف في: ' + path; }
        Snd.win(); return;
      }
    }
    var blob = new Blob([data], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nogoom-backup-' + Store.today() + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    var st = $('stStatus'); if (st) { st.className = 'cstatus ok'; st.textContent = 'اتصدّر الملف — احتفظ بيه في مكان آمن.'; }
    Snd.win();
  }
  function importBackup(e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    var st = $('stStatus');
    rd.onload = function () {
      try {
        var n = Store.importAll(JSON.parse(rd.result));
        st.className = 'cstatus ok';
        st.textContent = 'تم استيراد ' + ar(n) + ' ملف. اللعبة هتعيد التحميل…';
        setTimeout(function () { location.reload(); }, 900);
      } catch (err) {
        st.className = 'cstatus err';
        st.textContent = 'الملف مش صالح: ' + err.message;
      }
    };
    rd.readAsText(f);
  }

  /* ====================== بيانات الأسئلة ====================== */
  function allQuestions(gid) {
    var out = [];
    App.subjectsOf(gid).forEach(function (s) {
      (s.stages || []).forEach(function (st, si) {
        (st.questions || []).forEach(function (q, qi) {
          var c = JSON.parse(JSON.stringify(q));
          c.__g = gid; c.__s = s.id; c.__si = si; c.__qi = qi;
          out.push(c);
        });
      });
    });
    return out;
  }
  function subjectQuestions(gid, sid) {
    return allQuestions(gid).filter(function (q) { return q.__s === sid; });
  }
  function findQuestion(rec) {
    var s = App.subjectOf(rec.g, rec.s);
    if (!s) return null;
    var st = (s.stages || [])[rec.si];
    if (!st) return null;
    var q = (st.questions || [])[rec.qi];
    if (!q) return null;
    var c = JSON.parse(JSON.stringify(q));
    c.__g = rec.g; c.__s = rec.s; c.__si = rec.si; c.__qi = rec.qi;
    c.__key = Store.reviewKey(rec.g, rec.s, rec.si, rec.qi);
    return c;
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ====================== معلومة اليوم + كأس الأسبوع ====================== */
  var FACTS = [
    'القلب البشري بينبض حوالي ١٠٠ ألف نبضة في اليوم، وده بيضخ دم يكفي لملء حوض سباحة صغير كل أسبوع.',
    'النيل أطول نهر في العالم تقريبًا: حوالي ٦٦٥٠ كم من منبعه في شرق أفريقيا لحد مصبه في البحر المتوسط.',
    'النملة تقدر تشيل من ١٠ لـ٥٠ ضعف وزنها، يعني لو إنت عندك ٣٠ كيلو كنت هتشيل عربية!',
    'الشمس محتاجة حوالي ٨ دقايق و٢٠ ثانية عشان ضوءها يوصل للأرض.',
    'العسل الطبيعي مش بيتلف: لقوا عسل في مقابر مصر الفرعونية لسه صالح للأكل.',
    'الأخطبوط عنده ٣ قلوب و٩ مخاخ صغيرة، ودمه لونه أزرق.',
    'الهرم الأكبر فضل أعلى مبنى في العالم لمدة أكتر من ٣٨٠٠ سنة.',
    'الماء بيغلي عند ١٠٠ درجة مئوية على سطح البحر، لكن على قمة إيفرست بيغلي عند ٧٠ درجة بس.',
    'الضوء بيقطع ٣٠٠ ألف كم في الثانية، يعني ممكن يلف الكرة الأرضية ٧ مرات ونص في ثانية واحدة.',
    'عظمة الفخذ أقوى من الخرسانة بالنسبة لوزنها، وهي أطول عظمة في جسمك.',
    'الحوت الأزرق أكبر كائن عاش على الأرض، وقلبه بحجم عربية صغيرة.',
    'مصر فيها ٢٧ محافظة، وأكبرها مساحة الوادي الجديد وأصغرها كفر الشيخ وبورسعيد تقريبًا.',
    'الفراعنة اخترعوا الورق من نبات البردي، والكلمة الإنجليزية Paper جاية من Papyrus.',
    'الصحراء الغربية في مصر فيها بحيرات ملح وواحات، رغم إنها من أجفّ أماكن الأرض.',
    'البرق أسخن من سطح الشمس ٥ مرات، وبيوصل لحوالي ٣٠ ألف درجة مئوية.',
    'النحلة بترقص رقصة خاصة عشان تقول لباقي الخلية فين الأزهار، والرقصة دي بتحدد الاتجاه والمسافة.',
    'الأرض بتلف حول الشمس بسرعة ١٠٧ ألف كم في الساعة، وإحنا مش حاسين بحاجة.',
    'قناة السويس اختصرت طريق السفن بين أوروبا وآسيا بحوالي ٧ آلاف كيلومتر.',
    'الزرافة عندها نفس عدد فقرات رقبتك: ٧ فقرات بس، كل واحدة طولها حوالي ٢٥ سم.',
    'الماء بيتحول لبخار عند أي درجة حرارة، حتى في الشتاء، وده اسمه التبخر.',
    'المغناطيس بيجذب الحديد بس، ومش بيجذب الدهب ولا النحاس ولا البلاستيك.',
    'في كل نفس بتاخده، بيدخل رئتيك حوالي ٢١٪ أكسجين وبيطلع منه حوالي ١٦٪، والباقي بيتحول لثاني أكسيد الكربون.',
    'أول من قاس محيط الأرض بدقة تقريبًا كان العالم اليوناني إراتوستينس، من غير ما يسيب مصر.',
    'نجم الشمال (الجدي) شبه ثابت في السما، عشان هو فوق محور دوران الأرض، وده اللي بيهتدوا بيه المسافرين.'
  ];
  function factOfDay() {
    var days = Math.floor(Date.now() / 86400000);
    return FACTS[((days % FACTS.length) + FACTS.length) % FACTS.length];
  }
  function factCard() {
    return '<div class="qcard2 wide factcard"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6a6 6 0 0 0-3.5 10.9v2.4h7v-2.4A6 6 0 0 0 12 2.6z"/><rect x="9.2" y="17.4" width="5.6" height="2" rx="1"/><rect x="10" y="20.2" width="4" height="1.6" rx=".8"/></svg></span><b>معلومة اليوم</b>' +
      '<span class="qs factText">' + esc(factOfDay()) + '</span></div>';
  }
  function cupCard() {
    var b = Store.weekBoard(), top = b[0], me = b.filter(function (p) { return p.active; })[0];
    var line;
    if (!top || !top.stars) line = 'لسه محدش كسب نجوم الأسبوع ده — ابدأ إنت';
    else line = 'المتصدر: ' + top.avatar + ' ' + top.name + ' بـ' + ar(top.stars) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg> · إنت ' + ar(me ? me.stars : 0) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg>';
    return '<button class="qcard2 wide cupcard" data-act="cup"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 2.8h10.8v4.4a5.4 5.4 0 0 1-10.8 0z"/><path d="M6.6 4.4H3.8v1.8a3.2 3.2 0 0 0 3.2 3.2M17.4 4.4h2.8v1.8a3.2 3.2 0 0 1-3.2 3.2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="10.9" y="12.2" width="2.2" height="3.4"/><rect x="7.4" y="15.6" width="9.2" height="2.6" rx="1.3"/><rect x="8.8" y="18.6" width="6.4" height="2.2" rx="1.1"/></svg></span><b>كأس الأسبوع</b>' +
      '<span class="qs">' + line + '</span></button>';
  }
  function openCup() {
    Snd.click();
    var b = Store.weekBoard(), medals = ['<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6 2.6h3L12 8.2l-3 1.6zM16.4 2.6h-3L12 8.2l3 1.6z"/><circle cx="12" cy="15.4" r="5.6" style="fill:#e0b32a"/></svg>', '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6 2.6h3L12 8.2l-3 1.6zM16.4 2.6h-3L12 8.2l3 1.6z"/><circle cx="12" cy="15.4" r="5.6" style="fill:#b9c0cc"/></svg>', '<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6 2.6h3L12 8.2l-3 1.6zM16.4 2.6h-3L12 8.2l3 1.6z"/><circle cx="12" cy="15.4" r="5.6" style="fill:#c98a4b"/></svg>'];
    var rows = b.map(function (p, i) {
      return '<div class="cuprow' + (p.active ? ' me' : '') + '"><span class="cupmed">' + (medals[i] || (i + 1)) + '</span>' +
        '<span class="cupav">' + p.avatar + '</span><span class="cupname">' + esc(p.name) + (p.active ? ' (إنت)' : '') + '</span>' +
        '<span class="cupstars">' + ar(p.stars) + ' <svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg></span></div>';
    }).join('');
    if (b.length < 2) rows += '<p class="pnote">ضيف أخوك أو صاحبك من «مين بيلعب؟» والكأس بيبقى بينكم.</p>';
    App.openModal('<svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 2.8h10.8v4.4a5.4 5.4 0 0 1-10.8 0z"/><path d="M6.6 4.4H3.8v1.8a3.2 3.2 0 0 0 3.2 3.2M17.4 4.4h2.8v1.8a3.2 3.2 0 0 1-3.2 3.2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="10.9" y="12.2" width="2.2" height="3.4"/><rect x="7.4" y="15.6" width="9.2" height="2.6" rx="1.3"/><rect x="8.8" y="18.6" width="6.4" height="2.2" rx="1.1"/></svg> كأس الأسبوع', rows +
      '<p class="pnote">الكأس بيتحسب من النجوم اللي كسبتها من يوم الاثنين، وبيتصفّر كل أسبوع.</p>');
  }

  /* ====================== تقرير الأسبوع للأهل ====================== */
  var ADVICE = {
    'رياضيات': 'اقعد معاه ١٠ دقايق وحلّوا ٣ مسائل على الورق خطوة خطوة، وخلّيه هو اللي يشرح الخطوة بصوته.',
    'علوم': 'اربط الدرس بحاجة في البيت أو الشارع (نبات، ماء، طقس) واسأله سؤال واحد بعد ما يشوفها.',
    'لغة': 'اقرأ معاه فقرة قصيرة بصوت عالي، وبعدها اسأله عن معنى كلمتين منها.',
    'دراسات': 'افتحوا الخريطة مع بعض وخلّيه يلاقي المحافظات والبحار بنفسه.',
    'إنجليزي': 'راجعوا ٥ كلمات بس كل يوم، وكرروها في جملة من حياته اليومية.',
    'دين': 'احكي له القصة قبل السؤال، وبعدها اسأله عن الحكمة منها.',
    'تكنولوجيا': 'خلّيه يشرح لك إيه الفرق بين وحدة الإدخال والإخراج على جهازك.',
    'فنية': 'اطلب منه يرسم أو يلون الفكرة اللي اتعلمها في دقيقة واحدة.',
    'مهارات': 'طبّقوا مهارة واحدة من الدرس في البيت الأسبوع ده (تنظيم الوقت مثلًا).',
    'فلسفة': 'ناقشه في السؤال نفسه: إيه رأيك إنت؟ وليه؟',
    'تاريخ': 'اربط الحدث بحاجة موجودة دلوقتي (شارع، ميدان، عيد).',
    'فرنساوي': 'اسمعوا الكلمات بصوت عالي مع بعض، والنطق بيتحسن بالتكرار.',
    'عامة': 'راجع الموضوع ده ١٠ دقايق، واطلب منه يشرحه لك بصوته كأنه مدرّس.'
  };
  function adviceFor(subjectName, topic) {
    for (var k in ADVICE) if (subjectName && subjectName.indexOf(k) >= 0) return ADVICE[k];
    return ADVICE['عامة'];
  }
  function subjectNameOf(gid, sid) {
    var s = App.subjectOf(gid, sid);
    return s ? s.name : sid;
  }
  function weekRangeText() {
    var d = new Date(), day = (d.getDay() + 6) % 7;
    var mon = new Date(d); mon.setDate(d.getDate() - day);
    var sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    function f(x) { return x.getDate() + '/' + (x.getMonth() + 1); }
    return 'من ' + f(mon) + ' إلى ' + f(sun);
  }
  function weeklyHTML() {
    var r = Store.weekReport(), name = (Store.get() && Store.get().name) || 'الطالب';
    var acc = r.q ? Math.round(r.c / r.q * 100) : 0;
    var strong = r.rows.filter(function (x) { return x.acc >= 0.6; }).slice(0, 3);
    var weak = r.rows.filter(function (x) { return x.acc < 0.6; }).slice().reverse().slice(0, 3);
    var h = '<div class="wkhead"><b>تقرير الأسبوع</b><span>' + esc(name) + ' · ' + weekRangeText() + '</span></div>' +
      '<div class="wkstats">' +
        '<div class="wkstat"><b>' + ar(r.q) + '</b><span>سؤال</span></div>' +
        '<div class="wkstat"><b>' + ar(acc) + '%</b><span>إجابات صح</span></div>' +
        '<div class="wkstat"><b>' + ar(r.min) + '</b><span>دقيقة لعب</span></div>' +
      '</div>';
    if (!r.fresh) h += '<p class="pnote">مفيش بيانات مسجّلة الأسبوع ده لسه — الأرقام اللي تحت من إجمالي اللعب.</p>';
    h += '<div class="wksec"><h4>أقوى ٣ مواضيع</h4>' + (strong.length ? strong.map(function (x) {
        return '<div class="wkrow good"><span class="wkt">' + esc(subjectNameOf(x.g, x.s)) + ' · ' + esc(x.topic) + '</span><span class="wkv">' + ar(Math.round(x.acc * 100)) + '%</span></div>';
      }).join('') : '<div class="empty">لسه مفيش مواضيع قوية واضحة.</div>') + '</div>';
    h += '<div class="wksec"><h4>محتاج تقوية</h4>' + (weak.length ? weak.map(function (x) {
        return '<div class="wkrow bad"><span class="wkt">' + esc(subjectNameOf(x.g, x.s)) + ' · ' + esc(x.topic) + '</span><span class="wkv">' + ar(Math.round(x.acc * 100)) + '%</span></div>' +
          '<div class="wkadvice"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6a6 6 0 0 0-3.5 10.9v2.4h7v-2.4A6 6 0 0 0 12 2.6z"/><rect x="9.2" y="17.4" width="5.6" height="2" rx="1"/><rect x="10" y="20.2" width="4" height="1.6" rx=".8"/></svg> ' + esc(adviceFor(subjectNameOf(x.g, x.s), x.topic)) + '</div>';
      }).join('') : '<div class="empty">تمام — مفيش موضوع محتاج تقوية الأسبوع ده.</div>') + '</div>' +
      '<p class="pnote">التقرير بيتحسب من اللعب المحفوظ على الجهاز، وبيتصفّر مع بداية كل أسبوع (من يوم الاثنين).</p>';
    return h;
  }
  function openWeekly() {
    Snd.click();
    App.openModal('تقرير الأسبوع', weeklyHTML() +
      '<div class="wkbtns"><button class="btn primary" id="wkPrintBtn">طباعة / حفظ PDF</button>' +
      '<button class="btn ghost" id="wkShareBtn">مشاركة</button></div>');
    $('wkPrintBtn').onclick = function () {
      var box = document.createElement('div');
      box.id = 'wkPrint';
      box.innerHTML = '<h2 style="margin:0 0 10px">نجّوم المذاكرة — تقرير الأسبوع</h2>' + weeklyHTML();
      document.body.appendChild(box);
      document.body.classList.add('wkprinting');
      window.print();
      setTimeout(function () { document.body.classList.remove('wkprinting'); box.remove(); }, 400);
    };
    $('wkShareBtn').onclick = function () {
      var r = Store.weekReport();
      var txt = 'نجّوم المذاكرة — تقرير أسبوع ' + weekRangeText() + '\n' +
        'الأسئلة: ' + r.q + ' · الصح: ' + (r.q ? Math.round(r.c / r.q * 100) : 0) + '% · الوقت: ' + r.min + ' دقيقة';
      var weak = r.rows.slice().reverse().filter(function (x) { return x.acc < 0.6; }).slice(0, 2);
      if (weak.length) txt += '\nمحتاج تقوية: ' + weak.map(function (x) { return subjectNameOf(x.g, x.s) + ' · ' + x.topic; }).join(' | ');
      if (navigator.share) { navigator.share({ title: 'تقرير الأسبوع', text: txt }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { App.toast('اتنقل التقرير — الصقه في أي مكان'); }).catch(function () { App.toast('مش قادر أنسخ هنا'); });
      else App.toast('المشاركة مش متاحة على الجهاز ده');
    };
  }

  /* ====================== خطة المذاكرة ====================== */
  function dstr(d) { var p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function planToday(pl) {
    if (!pl || !pl.days) return null;
    var t = Store.today();
    for (var i = 0; i < pl.days.length; i++) if (pl.days[i].date === t) return pl.days[i];
    return null;
  }
  function planLeft(pl) {
    if (!pl) return 0;
    var t = Store.today(), n = 0;
    pl.days.forEach(function (d) { if (d.date >= t) n++; });
    return n;
  }
  function buildPlan(examDate) {
    var g = App.gradeId(), subs = App.subjectsOf(g), tasks = [];
    subs.forEach(function (s) {
      (s.stages || []).forEach(function (st, si) {
        if (Store.getStars(g, s.id, si) < 1) tasks.push({ sid: s.id, name: s.name, si: si, title: st.title || '' });
      });
    });
    if (!tasks.length) return null;
    var now = new Date(); var start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var end = new Date(examDate + 'T00:00:00');
    var days = Math.round((end - start) / 86400000) + 1;
    if (!(days > 0)) days = 1;
    if (days > 60) days = 60;
    var per = Math.ceil(tasks.length / days);
    var plan = { exam: examDate, made: Store.today(), grade: g, days: [] };
    for (var d = 0; d < days; d++) {
      var dt = new Date(start.getTime()); dt.setDate(dt.getDate() + d);
      plan.days.push({ date: dstr(dt), items: tasks.slice(d * per, (d + 1) * per) });
    }
    return plan;
  }
  function planCard() {
    var pl = Store.planGet();
    if (!pl) return '<button class="qcard2" data-act="plan"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.6" y="5" width="16.8" height="15.4" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.6 10h16.8M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><b>خطة المذاكرة</b><span class="qs">حدّد تاريخ الامتحان ونعمل لك خطة يومية</span></button>';
    var td = planToday(pl), left = planLeft(pl);
    var seenS = {}, uniq = [];
    if (td) td.items.forEach(function (i) { var nm = subjectNameOf(pl.grade, i.sid); if (!seenS[nm]) { seenS[nm] = 1; uniq.push(nm); } });
    var names = uniq.length ? uniq.slice(0, 2).join(' · ') : 'يوم راحة';
    return '<button class="qcard2" data-act="plan"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.6" y="5" width="16.8" height="15.4" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.6 10h16.8M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><b>خطة المذاكرة</b><span class="qs">النهاردة: ' + esc(names) +
      ' · فاضل ' + ar(left) + ' يوم للامتحان</span></button>';
  }
  function openPlan() {
    Snd.click();
    var pl = Store.planGet();
    if (!pl) {
      App.openModal('خطة المذاكرة',
        '<p class="pnote" style="margin-top:0">اكتب تاريخ الامتحان، وإحنا نوزّع المراحل اللي لسه ما خلصتهاش على الأيام لحد التاريخ ده.</p>' +
        '<label class="lbl">تاريخ الامتحان</label><input type="date" id="plDate" class="inp">' +
        '<p class="cstatus" id="plStatus"></p>', function () {
          var v = ($('plDate') || {}).value;
          if (!v) { App.toast('اختار التاريخ الأول'); return; }
          var built = buildPlan(v);
          if (!built) { App.toast('كل المراحل خلصت — مفيش حاجة تتخطّط'); return; }
          Store.planSet(built);
          App.renderHome(); App.toast('الخطة جاهزة');
          setTimeout(openPlan, 350);
        }, 'اعمل الخطة');
      return;
    }
    var rows = pl.days.map(function (d) {
      var isT = d.date === Store.today();
      var items = d.items.length ? d.items.map(function (i) {
        return '<div class="wkrow"><span class="wkt">' + esc(subjectNameOf(pl.grade, i.sid)) + ' · ' + esc(String(i.title).split(':').pop().trim().slice(0, 30)) + '</span></div>';
      }).join('') : '<div class="empty">راحة</div>';
      return '<div class="pcard" style="' + (isT ? 'border:2px solid var(--brand)' : '') + '"><h3>' + esc(d.date) + (isT ? ' · النهاردة' : '') + '</h3>' + items + '</div>';
    }).join('');
    App.openModal('خطة المذاكرة — الامتحان ' + esc(pl.exam),
      '<p class="pnote" style="margin-top:0">فاضل <b>' + ar(planLeft(pl)) + '</b> يوم. الخطة بتتحدّث تلقائيًا لو خلصت مرحلة.</p>' +
      rows +
      '<div class="settingsrow" style="margin-top:10px"><button class="btn primary small" id="plRemind">تذكير بيومي</button>' +
      '<button class="btn ghost small" id="plRemake">اعمل خطة جديدة</button>' +
      '<button class="btn ghost small" id="plClear">امسح الخطة</button></div>');
    $('plRemind').onclick = function () { planRemind(pl); };
    $('plRemake').onclick = function () { Store.planClear(); App.renderHome(); App.openModal('خطة جديدة', '', function () {}); setTimeout(openPlan, 250); };
    $('plClear').onclick = function () { Store.planClear(); App.renderHome(); App.toast('اتمسحت الخطة'); setTimeout(function () { App.show('home'); }, 250); };
  }
  function planText(pl) {
    var td = planToday(pl);
    if (!td || !td.items.length) return 'النهاردة راحة في خطة المذاكرة.';
    return 'خطة النهاردة: ' + td.items.map(function (i) { return subjectNameOf(pl.grade, i.sid) + ' · ' + String(i.title).split(':').pop().trim().slice(0, 40); }).join(' | ');
  }
  function planRemind(pl) {
    /* التذكير بقى إشعار حقيقي على الموبايل من الإعدادات */
    openRemind();
  }
  function planAutoNote() {
    var pl = Store.planGet();
    if (!pl) return;
    if (Store.planNoteGet() === Store.today()) return;
    Store.planNoteSet(Store.today());
    var txt = planText(pl);
    if (window.Notification && Notification.permission === 'granted') {
      try { new Notification('نجّوم — خطة النهاردة', { body: txt }); } catch (e) {}
    }
    /* تنبيه جوه التطبيق نفسه — بيشتغل من غير أي إذن إشعارات */
    try {
      App.openModal('خطة النهاردة',
        '<p style="margin:0 0 10px;font-size:16px;line-height:1.8">' + esc(txt) + '</p>' +
        '<p class="pnote" style="margin:0">فاضل ' + ar(planLeft(pl)) + ' يوم للامتحان.</p>',
        function () { goStages(); }, 'يلا نذاكر');
    } catch (e) { App.toast(txt); }
  }

  /* ====================== صورة الطالب (IndexedDB، على الجهاز بس) ====================== */
  var PDB = null;
  function pdb() {
    return new Promise(function (res, rej) {
      if (PDB) return res(PDB);
      if (!window.indexedDB) return rej(new Error('no idb'));
      var r = indexedDB.open('nogoom_photos', 1);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos'); };
      r.onsuccess = function () { PDB = r.result; res(PDB); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function photoGet(id) {
    return pdb().then(function (d) {
      return new Promise(function (res) {
        var t = d.transaction('photos', 'readonly').objectStore('photos').get(id);
        t.onsuccess = function () { res(t.result || null); };
        t.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }
  function photoPut(id, data) {
    return pdb().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction('photos', 'readwrite').objectStore('photos').put(data, id);
        t.onsuccess = function () { res(true); }; t.onerror = function () { rej(t.error); };
      });
    });
  }
  function photoDel(id) {
    return pdb().then(function (d) {
      return new Promise(function (res) {
        var t = d.transaction('photos', 'readwrite').objectStore('photos').delete(id);
        t.onsuccess = function () { res(true); }; t.onerror = function () { res(false); };
      });
    }).catch(function () { return false; });
  }
  function shrink(file, max, q) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height, sc = Math.min(1, max / Math.max(w, h));
          var cv = document.createElement('canvas');
          cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          try { res(cv.toDataURL('image/jpeg', q || 0.82)); } catch (e) { rej(e); }
        };
        img.onerror = function () { rej(new Error('img')); };
        img.src = fr.result;
      };
      fr.onerror = function () { rej(new Error('read')); };
      fr.readAsDataURL(file);
    });
  }
  var photoCache = null;
  function applyPhoto() {
    var id = Store.activeId();
    photoGet(id).then(function (d) {
      photoCache = d || null;
      var av = $('avatar');
      if (av) av.innerHTML = d ? '<img class="avimg" src="' + d + '" alt="">' : avatarHtml(Store.get().avatar);
      var cp = $('certPhoto');
      if (cp) cp.innerHTML = d ? '<img class="certav" src="' + d + '" alt="">' : '<div class="certav">' + avatarHtml(Store.get().avatar) + '</div>';
      var sp = $('stPhoto');
      if (sp) sp.innerHTML = d ? '<img class="avimg" src="' + d + '" alt="">' : avatarHtml(Store.get().avatar);
    });
  }
  /* ====================== قص الصورة قبل الحفظ ====================== */
  var cropSt = null;
  function buildCrop() {
    var ov = document.getElementById('cropOv');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'cropOv'; ov.className = 'cropov'; ov.hidden = true;
    ov.innerHTML = '<div class="cropcard">' +
      '<h3>ظبط صورة الطالب</h3>' +
      '<p class="cropnote">اسحب الصورة بصباعك لحد ما الوش يبقى في نص الدايرة، وبعدين كبّر أو صغّر.</p>' +
      '<div class="cropstage" id="cropStage"><img id="cropImg" alt=""><span class="cropring"></span></div>' +
      '<div class="cropzoomrow"><button class="zbtn" id="cropMinus" aria-label="تصغير">\u2212</button>' +
      '<input type="range" id="cropZoom" min="1" max="3" step="0.01" value="1">' +
      '<button class="zbtn" id="cropPlus" aria-label="تكبير">+</button></div>' +
      '<div class="cropprev"><span class="croplab">الشكل النهائي</span><span class="cropprevbox" id="cropPrev"></span><span class="cropprevbox sm" id="cropPrevSm"></span></div>' +
      '<div class="cropbtns"><button class="btn ghost" id="cropCancel">إلغاء</button><button class="btn primary" id="cropSave">استخدم الصورة</button></div></div>';
    document.body.appendChild(ov);
    return ov;
  }
  function cropRender() {
    if (!cropSt) return;
    var ov = document.getElementById('cropOv');
    var stage = ov.querySelector('#cropStage'), img = ov.querySelector('#cropImg');
    var S0 = cropSt.S0;
    var eff = cropSt.base * cropSt.zoom;
    var dw = cropSt.nat.w * eff, dh = cropSt.nat.h * eff;
    var mx = Math.max(0, (dw - S0) / 2), my = Math.max(0, (dh - S0) / 2);
    cropSt.ox = Math.min(mx, Math.max(-mx, cropSt.ox));
    cropSt.oy = Math.min(my, Math.max(-my, cropSt.oy));
    var left = S0 / 2 + cropSt.ox - dw / 2, top = S0 / 2 + cropSt.oy - dh / 2;
    img.style.width = dw + 'px'; img.style.height = dh + 'px';
    img.style.left = left + 'px'; img.style.top = top + 'px';
    cropSt.left = left; cropSt.top = top; cropSt.dw = dw; cropSt.dh = dh;
    [['#cropPrev', 56], ['#cropPrevSm', 34]].forEach(function (pr) {
      var el = ov.querySelector(pr[0]); if (!el) return;
      var f = pr[1] / S0;
      el.style.backgroundImage = 'url("' + cropSt.src + '")';
      el.style.backgroundSize = (dw * f) + 'px ' + (dh * f) + 'px';
      el.style.backgroundPosition = (left * f) + 'px ' + (top * f) + 'px';
    });
  }
  function openCrop(src) {
    var ov = buildCrop();
    var stage = ov.querySelector('#cropStage'), img = ov.querySelector('#cropImg');
    var zoom = ov.querySelector('#cropZoom');
    cropSt = null;
    ov.hidden = false;
    img.style.width = '0'; img.style.height = '0';
    img.onload = function () {
      var S0 = Math.round(stage.clientWidth || Math.min(300, window.innerWidth - 88));
      cropSt = { S0: S0, nat: { w: img.naturalWidth || 1, h: img.naturalHeight || 1 }, base: 1, zoom: 1, ox: 0, oy: 0, src: src };
      cropSt.base = Math.max(S0 / cropSt.nat.w, S0 / cropSt.nat.h);
      zoom.value = 1;
      cropRender();
    };
    img.src = src;
    zoom.oninput = function () { if (!cropSt) return; cropSt.zoom = +zoom.value; cropRender(); };
    ov.querySelector('#cropPlus').onclick = function () { if (!cropSt) return; cropSt.zoom = Math.min(3, cropSt.zoom + 0.15); zoom.value = cropSt.zoom; cropRender(); };
    ov.querySelector('#cropMinus').onclick = function () { if (!cropSt) return; cropSt.zoom = Math.max(1, cropSt.zoom - 0.15); zoom.value = cropSt.zoom; cropRender(); };
    /* سحب بإصباع أو ماوس */
    var drag = null;
    function pt(e) { var t = (e.touches && e.touches[0]) || e; return { x: t.clientX, y: t.clientY }; }
    stage.onpointerdown = function (e) { if (!cropSt) return; e.preventDefault(); var q = pt(e); drag = { x: q.x, y: q.y, ox: cropSt.ox, oy: cropSt.oy }; try { stage.setPointerCapture(e.pointerId); } catch (er) {} };
    stage.onpointermove = function (e) { if (!drag || !cropSt) return; e.preventDefault(); var q = pt(e); cropSt.ox = drag.ox + (q.x - drag.x); cropSt.oy = drag.oy + (q.y - drag.y); cropRender(); };
    stage.onpointerup = function () { drag = null; };
    stage.onpointercancel = function () { drag = null; };
    /* عجلة الماوس للتكبير على الكمبيوتر */
    stage.onwheel = function (e) { if (!cropSt) return; e.preventDefault(); cropSt.zoom = Math.min(3, Math.max(1, cropSt.zoom + (e.deltaY < 0 ? 0.08 : -0.08))); zoom.value = cropSt.zoom; cropRender(); };
    ov.querySelector('#cropCancel').onclick = function () { ov.hidden = true; cropSt = null; Snd.click(); };
    ov.querySelector('#cropSave').onclick = function () {
      if (!cropSt) return;
      Snd.click();
      var out = 320, k = out / cropSt.S0;
      var cv = document.createElement('canvas'); cv.width = out; cv.height = out;
      var cx = cv.getContext('2d');
      cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, out, out);
      var im = new Image();
      im.onload = function () {
        cx.drawImage(im, cropSt.left * k, cropSt.top * k, cropSt.dw * k, cropSt.dh * k);
        var data = cv.toDataURL('image/jpeg', 0.86);
        ov.hidden = true; cropSt = null;
        photoCache = data;
        photoPut(Store.activeId(), data).then(function () {
          applyPhoto(); App.toast('اتحفظت الصورة على الجهاز');
          if (document.getElementById('settingsBody')) openSettings();
        }).catch(function () { App.toast('مش قادر أحفظ الصورة'); });
      };
      im.src = cropSt.src;
    };
    Snd.click();
  }

  function pickPhoto(fromCamera) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    if (fromCamera) inp.setAttribute('capture', 'environment');
    /* لازم يكون جوّه الصفحة: الويب فيو مش بيفتح منتقي الملفات لعنصر مش في الشجرة */
    inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(inp);
    function drop() { try { inp.remove(); } catch (e) {} }
    inp.onchange = function () {
      drop();
      var f = inp.files && inp.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { openCrop(String(rd.result)); };
      rd.onerror = function () { App.toast('مش قادر أقرا الصورة'); };
      rd.readAsDataURL(f);
    };
    setTimeout(function () { if (!inp.files || !inp.files.length) drop(); }, 180000);
    inp.click();
  }

  /* ====================== تذكير الموبايل (إشعار حقيقي) ====================== */
  function remindGet() {
    var r = Store.settings().remind;
    if (!r || typeof r !== 'object') r = { on: false, h: 19, m: 0 };
    return { on: !!r.on, h: (typeof r.h === 'number' ? r.h : 19), m: (typeof r.m === 'number' ? r.m : 0) };
  }
  function remindSet(r) { Store.setSettings({ remind: { on: !!r.on, h: r.h, m: r.m } }); }
  function nativeRemind() { return (window.Android && Android.setReminder) ? Android : null; }
  function fmtTime(h, m) { return ('0' + h).slice(-2) + ':' + ('0' + m).slice(-2); }
  function planDaysMap() {
    var pl = Store.planGet(), out = {};
    if (!pl) return out;
    (pl.days || []).forEach(function (d) {
      if (!d.items || !d.items.length) { out[d.date] = 'النهاردة راحة في خطة المذاكرة — خد بريك صغير وارجع بكرة أقوى.'; return; }
      out[d.date] = 'مذاكرة النهاردة: ' + d.items.map(function (i) {
        return subjectNameOf(pl.grade, i.sid) + ' · ' + String(i.title).split(':').pop().trim().slice(0, 40);
      }).join(' | ');
    });
    return out;
  }
  var lastSync = '';
  function syncReminder() {
    var n = nativeRemind(); if (!n) return;
    var r = remindGet(), pl = Store.planGet(), days = planDaysMap();
    var sig = JSON.stringify(days) + '|' + (r.on ? r.h + ':' + r.m : 'off');
    if (sig === lastSync) return;
    lastSync = sig;
    try { if (n.setPlan) n.setPlan(JSON.stringify(days)); } catch (e) {}
    try { if (r.on && pl) n.setReminder(r.h, r.m); else n.clearReminder(); } catch (e) {}
  }
  function remindStatusText(r, hasN) {
    if (!hasN) return 'الإشعارات الحقيقية بتشتغل في نسخة الأبك بس.';
    var st = 'granted';
    try { st = (Android.notifyState ? Android.notifyState() : 'granted'); } catch (e) {}
    if (st !== 'granted') return 'محتاج تسمح بالإشعارات للموبايل عشان التذكير يظهر — هيسألك أول ما تشغّله.';
    if (!Store.planGet()) return 'اعمل خطة المذاكرة عشان الإشعار يبقى فيه خطة النهاردة.';
    if (!r.on) return 'التذكير مقفول — تقدر تشغّله في أي وقت.';
    return 'التذكير شغال كل يوم الساعة ' + fmtTime(r.h, r.m) + '، وبيفضل شغال بعد ما تقفل الموبايل وتفتحه.';
  }
  function readTime(id, dh, dm) {
    var el = $(id), v = el && el.value ? el.value : '';
    var m = /^(\d{1,2}):(\d{2})/.exec(v);
    return m ? { h: Math.min(23, parseInt(m[1], 10)), m: Math.min(59, parseInt(m[2], 10)) } : { h: dh, m: dm };
  }
  function testReminder() {
    if (!nativeRemind()) { App.toast('الإشعارات الحقيقية بتشتغل في نسخة الأبك'); return; }
    try { Android.notifyTest(); App.toast('بعتنا إشعار تجريبي'); } catch (e) { App.toast('مش قادر أبعت إشعار'); }
  }
  function turnOnReminder() {
    var cur = remindGet();
    var t = readTime($('rmTime') ? 'rmTime' : 'stRemTime', cur.h, cur.m);
    var n = nativeRemind();
    if (!n) { App.toast('الإشعارات الحقيقية بتشتغل في نسخة الأبك'); return; }
    if (!Store.planGet()) { App.toast('اعمل خطة المذاكرة الأول'); return; }
    remindSet({ on: true, h: t.h, m: t.m });
    lastSync = '';
    try { if (n.askNotify) n.askNotify(); } catch (e) {}
    syncReminder();
    App.toast('التذكير اتظبط كل يوم ' + fmtTime(t.h, t.m));
    refreshRemindUI();
  }
  function turnOffReminder() {
    var cur = remindGet();
    remindSet({ on: false, h: cur.h, m: cur.m });
    lastSync = '';
    try { if (nativeRemind()) Android.clearReminder(); } catch (e) {}
    App.toast('التذكير اتقفل');
    refreshRemindUI();
  }
  function refreshRemindUI() {
    if (document.getElementById('settingsBody') && !$('scr-settings').hidden) { openSettings(); return; }
    try { $('modal').hidden = true; } catch (e) {}
  }
  function openRemind() {
    var r = remindGet(), hasN = !!nativeRemind(), pl = Store.planGet();
    App.openModal('تذكير الموبايل',
      '<p class="pnote" style="margin-top:0">إشعار حقيقي على الموبايل كل يوم في الوقت اللي تختاره، وجواه خطة النهاردة.</p>' +
      (pl ? '' : '<p class="cstatus err" style="margin:0 0 8px">اعمل خطة المذاكرة الأول عشان الإشعار يبقى فيه خطة.</p>') +
      '<label class="lbl">وقت التذكير</label><input type="time" id="rmTime" class="inp" value="' + fmtTime(r.h, r.m) + '">' +
      '<div class="settingsrow" style="margin-top:10px">' +
      '<button class="btn primary small" id="rmOn" type="button">' + (r.on ? 'حدّث الوقت' : 'شغّل التذكير') + '</button>' +
      (r.on ? '<button class="btn ghost small" id="rmOff" type="button">اقفله</button>' : '') +
      '<button class="btn ghost small" id="rmTest" type="button">جرّب إشعار دلوقتي</button></div>' +
      '<p class="cstatus" id="rmStatus">' + esc(remindStatusText(r, hasN)) + '</p>', null, 'تمام');
    var a = $('rmOn'); if (a) a.onclick = turnOnReminder;
    var b = $('rmOff'); if (b) b.onclick = turnOffReminder;
    var c = $('rmTest'); if (c) c.onclick = testReminder;
  }

  /* ====================== الرئيسية ====================== */
  function renderQuick() {
    var box = $('quickCards');
    if (!box) return;
    box.innerHTML = factCard() + planCard() + dailyCard() + reviewCard() + cupCard() +
      '<button class="qcard2" data-act="exam"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.4" y="3.6" width="15.2" height="16.8" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8.6h8M8 12.4h8M8 16.2h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span><b>امتحان</b><span class="qs">اختار مادة ووقت · درجة من ١٠٠</span></button>' +
      '<button class="qcard2" data-act="tofas"><span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5 6.2 20.6l1.1-6.5L2.6 9.5l6.5-.9z"/></svg></span><b>اختبار توفاس</b><span class="qs">TOFAS · ٢٠ سؤال في ٤٠ دقيقة</span></button>';
    box.onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = b.getAttribute('data-act');
      Snd.click();
      if (a === 'daily') startDaily();
      else if (a === 'review') startReview();
      else if (a === 'cup') openCup();
      else if (a === 'plan') openPlan();
      else if (a === 'tofas') { if (window.Tofas) Tofas.open(); }
      else openExamSetup();
    };
  }

  /* ====================== أوامر من app.js ====================== */
  window.Extra = {
    build: build,
    renderQuick: renderQuick,
    applyTheme: applyTheme,
    openProfiles: openProfiles,
    openSettings: openSettings,
    openCert: openCert,
    openExamSetup: openExamSetup,
    openWeekly: openWeekly,
    openPlan: openPlan,
    openRemind: openRemind,
    openCup: openCup,
    syncReminder: syncReminder,
    applyPhoto: applyPhoto,
    planAutoNote: planAutoNote,
    startChampion: function () {
      var pool = allQuestions(App.gradeId()).filter(playable);
      if (pool.length < 10) { App.toast('مفيش أسئلة كفاية'); return; }
      startSession({ mode: 'champ', qs: shuffle(pool).slice(0, 10), minutes: 2, grade: App.gradeId() });
    }
  };
  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () {
      build();
      try { syncReminder(); } catch (e) {}
      if (window.__restoredFromBackup) { try { App.toast('رجّعنا تقدّمك من النسخة الاحتياطية'); } catch (e) {} }
    }, 0);
  });
})();
