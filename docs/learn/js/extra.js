/* نجّوم المذاكرة — ملفات الطلاب، تحدي اليوم، المراجعة، الامتحان، الشهادة، التخصيص، الأهل، النسخ الاحتياطي */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ar = function (n) { return App.ar(n); };
  var esc = function (s) { return App.esc(s); };
  var X = null;          // الجلسة الحالية (امتحان / مراجعة / تحدي اليوم)

  var AVATARS = ['🦊', '🐼', '🦁', '🐧', '🐨', '🐯', '🐸', '🦄', '🐙', '🐵', '🐳', '🦉'];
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
    gear.textContent = '⚙️';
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
        '<span class="pmeta">' + ar(p.stars) + ' ⭐ · ' + ar(p.coins) + ' 🪙</span></button>';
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
      AVATARS.map(function (a, i) { return '<button class="av' + (i === 0 ? ' on' : '') + '" data-av="' + a + '">' + a + '</button>'; }).join('') +
      '</div>';
    App.openModal('طالب جديد', html, function () {
      var name = ($('npName').value || '').trim();
      if (!name) { App.toast('اكتب الاسم الأول'); return; }
      var av = ($('npAv').querySelector('.av.on') || {}).getAttribute ? $('npAv').querySelector('.av.on').getAttribute('data-av') : '🦊';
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
    var stkLine = stk ? (' · سلسلة ' + ar(stk) + ' يوم 🔥') : '';
    if (d.done) return '<div class="qcard2 done"><span class="qi">✅</span><b>تحدي اليوم خلص</b><span class="qs">نتيجتك ' + ar(d.score) + ' من ' + ar(10) + ' · استنى بكرة' + stkLine + '</span></div>';
    return '<button class="qcard2" data-act="daily"><span class="qi">🎯</span><b>تحدي اليوم</b><span class="qs">١٠ أسئلة من منهجك · مكافأة ٢٠ عملة' + stkLine + '</span></button>';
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
    return '<button class="qcard2" data-act="review"><span class="qi">📕</span><b>دفتر الأخطاء</b><span class="qs">' +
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
  function startSession(opts) {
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
      var raw = it.type === 'tf' ? ['صح ✔', 'خطأ ✘'] : it.options.slice();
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
    var right = it.type === 'tf' ? (it.answer ? 'صح' : 'خطأ') : it.options[it.answer];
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
        : '<p class="pnote" style="text-align:right">مفيش غلط — كل الإجابات صح! 🎉</p>';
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
    App.openModal(q.mode === 'daily' ? 'تحدي اليوم خلص! 🎯' : 'خلصت المراجعة! 🔁',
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
      '<div class="certbadge">🏅</div>' +
      '<h1>شهادة إتمام</h1>' +
      '<p class="certline">نشهد بأن</p>' +
      '<p class="certname">' + esc(p.name || 'الطالب') + '</p>' +
      '<p class="certline">أتمّ كل مراحل مادة</p>' +
      '<p class="certsub">' + esc(s.name) + '</p>' +
      '<p class="certline">في ' + esc(g.name) + ' وحصل على <b>' + ar(stars) + '</b> نجمة</p>' +
      '<div class="certstars">' + '⭐'.repeat(Math.min(stars, 15)) + '</div>' +
      '<div class="certfoot"><span>التاريخ: ' + dateTxt + '</span><span>نجّوم — لعبة المذاكرة</span></div>';
    App.show('scr-cert');
  }

  /* ====================== الإعدادات ====================== */
  function openSettings() {
    var p = Store.get(), st = Store.settings();
    var body = '';
    body += '<div class="pcard"><h3>الطالب</h3><div class="profgrid">' +
      Store.list().map(function (x) {
        return '<button class="profcard' + (x.active ? ' on' : '') + '" data-switch="' + x.id + '">' +
          '<span class="pav">' + x.avatar + '</span><b>' + esc(x.name) + '</b><span class="pmeta">' + ar(x.stars) + ' ⭐</span></button>';
      }).join('') + '</div>' +
      '<div class="settingsrow"><button class="btn ghost small" id="stNewProfile">+ طالب جديد</button>' +
      (Store.list().length > 1 ? '<button class="btn ghost small" id="stDelProfile">حذف الطالب الحالي</button>' : '') + '</div></div>';

    body += '<div class="pcard"><h3>صورة الطالب</h3><div class="avgrid" id="stAv">' +
      AVATARS.map(function (a) { return '<button class="av' + (a === p.avatar ? ' on' : '') + '" data-av="' + a + '">' + a + '</button>'; }).join('') + '</div></div>';

    body += '<div class="pcard"><h3>لون اللعبة</h3><div class="themegrid" id="stTheme">' +
      THEMES.map(function (t) { return '<button class="th' + (t.id === st.theme ? ' on' : '') + '" data-theme="' + t.id + '" style="--tc:' + t.c + '"><i></i>' + t.name + '</button>'; }).join('') + '</div>' +
      '<div class="settingsrow"><button class="btn ghost small" id="stNight">' + (st.night ? '☀️ اقفل الوضع الليلي' : '🌙 الوضع الليلي') + '</button></div></div>';

    body += '<div class="pcard"><h3>رقابة الأهل</h3>' +
      '<label class="lbl">وقت اللعب اليومي</label><div class="pickrow" id="stLimit">' +
      [0, 15, 30, 45, 60].map(function (m) { return '<button class="pick' + (st.limitMinutes === m ? ' on' : '') + '" data-min="' + m + '">' + (m ? ar(m) + ' دقيقة' : 'مفتوح') + '</button>'; }).join('') + '</div>' +
      '<label class="lbl">هدف اليوم (مراحل)</label><div class="pickrow" id="stGoal">' +
      [0, 1, 2, 3, 5].map(function (m) { return '<button class="pick' + (st.goalStages === m ? ' on' : '') + '" data-goal="' + m + '">' + (m ? ar(m) : 'مفتوح') + '</button>'; }).join('') + '</div>' +
      '<p class="pnote" id="stUsage"></p></div>';

    body += '<div class="pcard"><h3>نسخة احتياطية</h3><p class="pnote" style="margin-top:0">صدّر ملف فيه كل الطلاب وتقدّمهم، وارجعه على أي جهاز تاني.</p>' +
      '<div class="settingsrow"><button class="btn primary small" id="stExport">تصدير التقدّم</button>' +
      '<label class="btn ghost small filelabel2">استيراد ملف<input type="file" id="stImport" accept=".json,application/json"></label></div>' +
      '<p class="cstatus" id="stStatus"></p></div>';

    body += '<p class="pnote" style="text-align:center;opacity:.65;margin-top:4px">الإصدار ' +
      (window.APP_VER || '') + (window.Android ? ' · أبك' : ' · ويب') + '</p>';

    $('settingsBody').innerHTML = body;
    App.show('scr-settings');

    $('settingsBody').onclick = function (e) {
      var sw = e.target.closest('[data-switch]');
      if (sw) { var id = sw.getAttribute('data-switch'); if (id !== Store.activeId()) { Store.switchTo(id); location.reload(); } return; }
      var av = e.target.closest('[data-av]');
      if (av) { Store.setAvatar(av.getAttribute('data-av')); openSettings(); return; }
      var th = e.target.closest('[data-theme]');
      if (th) { Store.setSettings({ theme: th.getAttribute('data-theme') }); applyTheme(); openSettings(); return; }
      var lm = e.target.closest('[data-min]');
      if (lm) { Store.setSettings({ limitMinutes: +lm.getAttribute('data-min') }); openSettings(); return; }
      var gl = e.target.closest('[data-goal]');
      if (gl) { Store.setSettings({ goalStages: +gl.getAttribute('data-goal') }); openSettings(); return; }
    };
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
    return '<div class="qcard2 wide factcard"><span class="qi">💡</span><b>معلومة اليوم</b>' +
      '<span class="qs factText">' + esc(factOfDay()) + '</span></div>';
  }
  function cupCard() {
    var b = Store.weekBoard(), top = b[0], me = b.filter(function (p) { return p.active; })[0];
    var line;
    if (!top || !top.stars) line = 'لسه محدش كسب نجوم الأسبوع ده — ابدأ إنت';
    else line = 'المتصدر: ' + top.avatar + ' ' + top.name + ' بـ' + ar(top.stars) + ' ⭐ · إنت ' + ar(me ? me.stars : 0) + ' ⭐';
    return '<button class="qcard2 wide cupcard" data-act="cup"><span class="qi">🏆</span><b>كأس الأسبوع</b>' +
      '<span class="qs">' + line + '</span></button>';
  }
  function openCup() {
    Snd.click();
    var b = Store.weekBoard(), medals = ['🥇', '🥈', '🥉'];
    var rows = b.map(function (p, i) {
      return '<div class="cuprow' + (p.active ? ' me' : '') + '"><span class="cupmed">' + (medals[i] || (i + 1)) + '</span>' +
        '<span class="cupav">' + p.avatar + '</span><span class="cupname">' + esc(p.name) + (p.active ? ' (إنت)' : '') + '</span>' +
        '<span class="cupstars">' + ar(p.stars) + ' ⭐</span></div>';
    }).join('');
    if (b.length < 2) rows += '<p class="pnote">ضيف أخوك أو صاحبك من «مين بيلعب؟» والكأس بيبقى بينكم.</p>';
    App.openModal('🏆 كأس الأسبوع', rows +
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
          '<div class="wkadvice">💡 ' + esc(adviceFor(subjectNameOf(x.g, x.s), x.topic)) + '</div>';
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

  /* ====================== الرئيسية ====================== */
  function renderQuick() {
    var box = $('quickCards');
    if (!box) return;
    box.innerHTML = factCard() + cupCard() + dailyCard() + reviewCard() +
      '<button class="qcard2" data-act="exam"><span class="qi">📝</span><b>امتحان</b><span class="qs">اختار مادة ووقت · درجة من ١٠٠</span></button>';
    box.onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = b.getAttribute('data-act');
      Snd.click();
      if (a === 'daily') startDaily();
      else if (a === 'review') startReview();
      else if (a === 'cup') openCup();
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
    startChampion: function () {
      var pool = allQuestions(App.gradeId());
      if (pool.length < 10) { App.toast('مفيش أسئلة كفاية'); return; }
      startSession({ mode: 'champ', qs: shuffle(pool).slice(0, 10), minutes: 2, grade: App.gradeId() });
    }
  };
  document.addEventListener('DOMContentLoaded', function () { setTimeout(build, 0); });
})();
