/* نجوم المذاكرة — قسم اختبار توفاس (تدريب بنمط TOFAS) */
(function () {
  var D = window.TOFAS_DATA || null;
  if (!D) return;
  var ar = function (n) { return window.App && App.ar ? App.ar(n) : String(n); };
  var esc = function (s) { return window.App && App.esc ? App.esc(s) : String(s); };
  var ST = { grade: 'g10', sub: 'prog', qs: [], i: 0, ok: 0, picked: -1, left: 0, timer: null, started: 0, wrong: [] };
  var BEST = 'nogoom_tofas_best';

  function gradeOf(id) { for (var i = 0; i < D.grades.length; i++) if (D.grades[i].id === id) return D.grades[i]; return D.grades[0]; }
  function subOf(g, id) { for (var i = 0; i < g.subs.length; i++) if (g.subs[i].id === id) return g.subs[i]; return g.subs[0]; }

  function mkScreen(id, html) {
    var s = document.createElement('section');
    s.className = 'screen'; s.id = id; s.innerHTML = html;
    var app = document.getElementById('app') || document.body;
    var tb = document.getElementById('tabbar');
    app.insertBefore(s, tb);
    return s;
  }

  function bestOf(key) {
    try { var m = JSON.parse(localStorage.getItem(BEST) || '{}'); return m[key] || null; } catch (e) { return null; }
  }
  function setBest(key, rec) {
    try {
      var m = JSON.parse(localStorage.getItem(BEST) || '{}');
      if (!m[key] || rec.pct > m[key].pct) m[key] = rec;
      localStorage.setItem(BEST, JSON.stringify(m));
    } catch (e) {}
  }

  /* ---------------- شاشة الاختيار ---------------- */
  function renderSetup() {
    var g = gradeOf(ST.grade), sub = subOf(g, ST.sub);
    var best = bestOf(ST.grade + '|' + ST.sub);
    var html = '<div class="screenhead"><button class="iconbtn back" data-back="home" aria-label="رجوع">→</button>' +
      '<div class="headtext"><h2>اختبار توفاس</h2><p>تدريب على اختبار TOFAS الدولي</p></div></div>' +
      '<div class="pcard"><h3>الصف</h3><div class="settingsrow">' +
      D.grades.map(function (x) {
        return '<button class="btn ' + (x.id === ST.grade ? 'primary' : 'ghost') + ' small" data-tgrade="' + x.id + '">' + esc(x.name) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="pcard"><h3>القسم</h3><div class="settingsrow">' +
      g.subs.map(function (x) {
        return '<button class="btn ' + (x.id === ST.sub ? 'primary' : 'ghost') + ' small" data-tsub="' + x.id + '">' + esc(x.name) + '</button>';
      }).join('') + '</div>' +
      '<p class="pnote" style="margin:10px 0 0">' + esc(sub.note) + '</p></div>' +
      '<div class="pcard"><h3>شكل الاختبار</h3>' +
      '<p class="pnote" style="margin:0 0 10px">' + esc(D.meta.src) + '</p>' +
      '<div class="tofrow"><span>الأسئلة</span><b>' + ar(D.meta.questions) + ' سؤال اختيار من متعدد</b></div>' +
      '<div class="tofrow"><span>الوقت</span><b>' + ar(D.meta.minutes) + ' دقيقة</b></div>' +
      '<div class="tofrow"><span>النجاح</span><b>' + ar(D.meta.pass) + '٪ أو أكتر</b></div>' +
      '<div class="tofrow"><span>آلة حاسبة</span><b>ممنوعة (زي الاختبار الرسمي)</b></div>' +
      (best ? '<div class="tofrow"><span>أحسن نتيجة ليك</span><b>' + ar(best.score) + '/' + ar(best.total) + ' — ' + ar(best.pct) + '٪</b></div>' : '') +
      '</div>' +
      '<div class="settingsrow" style="margin-top:14px"><button class="btn primary" id="tofStart">ابدأ الاختبار</button>' +
      '<button class="btn ghost small" data-back="home">رجوع</button></div>';
    var el = document.getElementById('scr-tofas');
    el.innerHTML = html;
    el.querySelectorAll('[data-tgrade]').forEach(function (b) {
      b.onclick = function () {
        Snd.click(); ST.grade = b.getAttribute('data-tgrade');
        var gg = gradeOf(ST.grade); ST.sub = gg.subs[0].id; renderSetup();
      };
    });
    el.querySelectorAll('[data-tsub]').forEach(function (b) {
      b.onclick = function () { Snd.click(); ST.sub = b.getAttribute('data-tsub'); renderSetup(); };
    });
    document.getElementById('tofStart').onclick = function () { Snd.click(); startExam(); };
    App.show('scr-tofas');
  }

  /* ---------------- الاختبار ---------------- */
  function startExam() {
    var g = gradeOf(ST.grade), sub = subOf(g, ST.sub);
    ST.qs = sub.q.slice(); ST.i = 0; ST.ok = 0; ST.picked = -1; ST.wrong = [];
    ST.left = D.meta.minutes * 60; ST.started = Date.now();
    if (ST.timer) clearInterval(ST.timer);
    ST.timer = setInterval(tick, 1000);
    App.setGuard('اختبار توفاس', 'scr-tofasq', { onExit: quitExam, back: 'home' });
    renderQ();
    App.show('scr-tofasq');
  }
  function tick() {
    ST.left--;
    var t = document.getElementById('tofTimer');
    if (t) t.textContent = clock(ST.left);
    if (ST.left <= 0) { clearInterval(ST.timer); ST.timer = null; finish(true); }
  }
  function clock(s) {
    if (s < 0) s = 0;
    var m = Math.floor(s / 60), r = s % 60;
    return ar(m < 10 ? '0' + m : m) + ':' + ar(r < 10 ? '0' + r : r);
  }
  function renderQ() {
    var q = ST.qs[ST.i];
    var pct = Math.round((ST.i / ST.qs.length) * 100);
    document.getElementById('tofProg').style.width = pct + '%';
    document.getElementById('tofCount').textContent = ar(ST.i + 1) + '/' + ar(ST.qs.length);
    document.getElementById('tofTimer').textContent = clock(ST.left);
    document.getElementById('tofText').textContent = q.q;
    document.getElementById('tofTopic').textContent = gradeOf(ST.grade).name + ' · ' + subOf(gradeOf(ST.grade), ST.sub).name;
    document.getElementById('tofOptions').innerHTML = q.o.map(function (o, k) {
      return '<button class="opt" data-tpick="' + k + '"><span class="k">' + ar(k + 1) + '</span><span dir="auto">' + esc(o) + '</span></button>';
    }).join('');
    document.getElementById('tofFeedback').hidden = true;
    ST.picked = -1;
  }
  function pick(k) {
    if (ST.picked !== -1) return;
    var q = ST.qs[ST.i];
    ST.picked = k;
    var ok = (k === q.a);
    if (ok) ST.ok++; else ST.wrong.push({ q: q, picked: k });
    var opts = document.querySelectorAll('#tofOptions .opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].disabled = true;
      var kk = +opts[i].getAttribute('data-tpick');
      if (kk === q.a) opts[i].classList.add('correct');
      else if (kk === k) opts[i].classList.add('wrong');
    }
    if (ok) Snd.correct(); else Snd.wrong();
    var fb = document.getElementById('tofFeedback');
    document.getElementById('tofFbTitle').textContent = ok ? 'إجابة صحيحة' : 'الإجابة الصح: ' + q.o[q.a];
    document.getElementById('tofFbWhy').textContent = q.e || '';
    document.getElementById('tofNext').textContent = (ST.i === ST.qs.length - 1) ? 'شوف النتيجة' : 'التالي';
    fb.hidden = false;
    fb.scrollIntoView({ block: 'nearest' });
  }
  function next() {
    Snd.click();
    if (ST.i >= ST.qs.length - 1) { finish(false); return; }
    ST.i++; renderQ();
  }
  function quitExam() {
    if (ST.timer) { clearInterval(ST.timer); ST.timer = null; }
    App.clearGuard();
  }
  function finish(byTime) {
    if (ST.timer) { clearInterval(ST.timer); ST.timer = null; }
    App.clearGuard();
    var total = ST.qs.length, score = ST.ok;
    var pct = Math.round((score / total) * 100);
    var passed = pct >= D.meta.pass;
    var used = Math.min(D.meta.minutes * 60, Math.round((Date.now() - ST.started) / 1000));
    var key = ST.grade + '|' + ST.sub;
    setBest(key, { score: score, total: total, pct: pct, at: Date.now() });
    try { Store.addCoins(score); } catch (e) {}
    try {
      Store.addExam({
        id: 'tofas-' + Date.now(), kind: 'tofas', grade: ST.grade, subject: ST.sub,
        score: pct, right: score, total: total, at: new Date().toISOString(),
        minutes: Math.round(used / 60)
      });
    } catch (e) {}
    var el = document.getElementById('scr-tofasres');
    var wrongHtml = ST.wrong.length ? '<div class="tofreview"><h3>اللي محتاج مراجعة</h3>' +
      ST.wrong.map(function (w) {
        return '<div class="tofrevrow"><p class="q">' + esc(w.q.q) + '</p>' +
          '<p class="a">إجابتك: ' + esc(w.q.o[w.picked]) + '</p>' +
          '<p class="b">الصح: ' + esc(w.q.o[w.q.a]) + '</p>' +
          '<p class="e">' + esc(w.q.e || '') + '</p></div>';
      }).join('') + '</div>' : '<p class="pnote">مفيش ولا سؤال غلط — نتيجة كاملة.</p>';
    el.innerHTML = '<div class="resultcard">' +
      '<div class="resMascot">' + (App.mascot ? App.mascot(passed ? 'party' : 'sad') : '') + '</div>' +
      '<h2>' + (passed ? 'نجحت في تدريب توفاس' : 'محتاج تحاول تاني') + '</h2>' +
      '<div class="exscore">' + ar(pct) + '٪</div>' +
      '<p class="resScore">' + ar(score) + ' صح من ' + ar(total) + ' · الوقت ' + clock(used) + (byTime ? ' · الوقت خلص' : '') + '</p>' +
      '<p class="resScore">النجاح من ' + ar(D.meta.pass) + '٪ · ' + (passed ? 'عديت' : 'لسه تحت النجاح') + ' · كسبت ' + ar(score) + ' عملة</p>' +
      '<div class="resBtns"><button class="btn primary" id="tofAgain">أعد الاختبار</button>' +
      '<button class="btn ghost" id="tofBackHome">رجوع للرئيسية</button></div>' +
      wrongHtml + '</div>';
    document.getElementById('tofAgain').onclick = function () { Snd.click(); startExam(); };
    document.getElementById('tofBackHome').onclick = function () { Snd.click(); renderSetup(); };
    App.show('scr-tofasres');
  }

  /* ---------------- التهيئة ---------------- */
  function build() {
    mkScreen('scr-tofas', '');
    mkScreen('scr-tofasq', '<div class="quizhead"><button class="iconbtn back" id="tofQuit" aria-label="خروج">✕</button>' +
      '<div class="qprogwrap"><div class="qprog" id="tofProg"></div></div>' +
      '<div class="qcount" id="tofCount">١/٢٠</div></div>' +
      '<div class="quizbody"><div class="tofbar"><span class="tofclock" id="tofTimer">٤٠:٠٠</span>' +
      '<span class="tofnote">من غير آلة حاسبة</span></div>' +
      '<div class="qcard"><div class="qmeta"><span class="topic" id="tofTopic">توفاس</span><span class="qtype">TOFAS</span></div>' +
      '<p class="qtext" id="tofText">السؤال</p><div class="options" id="tofOptions"></div></div>' +
      '<div class="feedback" id="tofFeedback" hidden><div class="fbTitle" id="tofFbTitle"></div>' +
      '<p class="fbWhy" id="tofFbWhy"></p><button class="btn primary" id="tofNext">التالي</button></div></div>');
    mkScreen('scr-tofasres', '');
    document.getElementById('tofQuit').onclick = function () { Snd.click(); quitExam(); renderSetup(); };
    document.getElementById('tofNext').onclick = next;
    var box = document.getElementById('quickCards');
    if (box) {
      var b = document.createElement('button');
      b.className = 'qcard2'; b.setAttribute('data-act', 'tofas');
      b.innerHTML = '<span class="qi"><svg class="emi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.4" y="3.6" width="15.2" height="16.8" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8.6h8M8 12.4h8M8 16.2h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span>' +
        '<b>اختبار توفاس</b><span class="qs">تدريب على TOFAS · ٢٠ سؤال في ٤٠ دقيقة</span>';
      box.appendChild(b);
    }
  }

  document.addEventListener('DOMContentLoaded', build);
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act="tofas"]') : null;
    if (t) { Snd.click(); renderSetup(); return; }
    var p = e.target.closest ? e.target.closest('[data-tpick]') : null;
    if (p) { pick(+p.getAttribute('data-tpick')); return; }
  });

  window.Tofas = { open: renderSetup, start: startExam };
})();
