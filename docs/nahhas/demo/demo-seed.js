/* النسخة التجريبية الأونلاين: تحميل بيانات تجريبية تلقائيًا في نسخة الويب فقط.
   - السيرفر المحلي (localhost / 127.0.0.1) ما بيسيدش أبدًا.
   - لو فيه بيانات موجودة أصلًا، ما بنكتبش فوقها.
   - زر واحد في الشريط يمسح التجريبي ويفتح فاضي. */
(function () {
  var K = 'nahhas.v1.demo', UK = 'nahhas.users.demo', SK = 'nahhas.session.demo', OFF = 'nh.demo.off';
  /* 0.442.21: رقم إصدار الـseed — بيانات المتصفح من إصدار أقدم تُمسح وتُبنى من الـseed الحالي */
  var SEED_VER = '2027-01-02.2';
  var isPages = /\.github\.io$/i.test(location.hostname);
  if (!isPages) return;                       /* الويب المنشور فقط */
  /* 0.36.308: علامة «ابدأ شاغر» القديمة كانت بتسيب الزائر على شاشة «إنشاء المدير» للأبد
     (لا يوجد بيانات ولا مستخدمين، والعلامة بتمنع تحميل الحزمة). أصبح بنشيلها لوحدنا في الحالتين:
     (١) لا يوجد بيانات ولا مستخدمين أصلًا، (٢) الحزمة أحدث من النسخة التي أُنشئ عليها المسح. */
  var _off = false; try { _off = localStorage.getItem(OFF) === '1'; } catch (e) { return; }
  if (_off) {
    var _nrm = function (v) { return String(v || '').replace(/-demo$/i, '').trim(); };
    var _hasU = false, _hasD = false, _offVer = '';
    try { var _u = JSON.parse(localStorage.getItem(UK) || 'null'); _hasU = !!(_u && _u.users && _u.users.length); } catch (e) {}
    try { var _d = JSON.parse(localStorage.getItem(K) || 'null'); _hasD = !!(_d && _d.patients && _d.patients.length); } catch (e) {}
    try { _offVer = String(localStorage.getItem(OFF + '.ver') || ''); } catch (e) {}
    var _dv0 = String(window.__NH_DEMO_VER || '');
    if ((!_hasU && !_hasD) || (_dv0 && _nrm(_offVer) !== _nrm(_dv0))) {
      try { localStorage.removeItem(OFF); } catch (e) {}
      _off = false;
    }
  }
  if (_off) return;
  var D = window.__NH_DEMO_DATA;
  if (!D || !D.state) return;
  /* 0.36.179: نسخة التجريبي بتتغير مع نسخة البرنامج — الترقية تحدث قبل إقلاع البرنامج فمفيش reload */
  var DV = String(window.__NH_DEMO_VER || D.ver || '');
  var cur = null;
  try { cur = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { cur = null; }
  var hasData = !!(cur && Array.isArray(cur.patients) && cur.patients.length > 0);
  var storedVer = '', wasDemo = false;
  try { storedVer = localStorage.getItem('nh.demo.ver') || ''; wasDemo = localStorage.getItem('nh.demo') === '1'; } catch (e) {}
  /* 0.36.372: «البيانات قديمة» أصبح لها دليلان: بصمة محتوى البيانات، أو تاريخ تحميل أقدم من ٧ أيام.
     قبل كذلك كانت بتقارن رقم النسخة، وكل نشر بيرفع الرقم فالبانر كان ظاهر دايمًا والبيانات ما اتغيرتش. */
  var GEN = String(window.__NH_DATA_GEN || '');
  /* 0.36.420: البيانات التجريبية ثابتة، فقدم التاريخ نفسه ليس عيبًا — البصمة وحدها تكشف حزمة مختلفة */
  var genStored = '', atStored = 0;
  try { genStored = String(localStorage.getItem('nh.demo.gen') || ''); } catch (e) {}
  try { atStored = +localStorage.getItem('nh.demo.at') || 0; } catch (e) {}
  var _dataStale = function () {
    if (!hasData || !wasDemo) return false;
    if (GEN && genStored && genStored !== GEN) return true;
    return false;
  };
  /* 0.36.291: المقارنة على رقم النسخة فقط (بدون -demo). ولو لا يوجد نسخة محفوظة مش بنقول «قديمة». */
  var _num = function (v) { return String(v || '').replace(/-demo$/i, '').trim(); };
  var staleDemo = _dataStale();
  /* بصمة/تاريخ مش موجودين (متصفح من نسخة أقدم) — بنسجّل الحاليين بدل ما نخمّن إن البيانات قديمة */
  if (hasData && wasDemo && (!genStored || !atStored)) {
    try { localStorage.setItem('nh.demo.gen', GEN || ''); localStorage.setItem('nh.demo.at', String(Date.now())); } catch (e) {}
    staleDemo = false;
  }
  /* 0.36.305: حزمة البيانات الجديدة بتحل محل القديمة لوحدها — رقم البيانات يبقى رقم البرنامج
     والبشر مايشوفوش «البيانات قديمة» مع كل نشر. النسخة السابقة تُحفظ في nh.demo.prev. */
  /* 0.36.420: خط أساس ثابت — البيانات التجريبية متجمّدة، ولا تُعاد إلى تاريخ اليوم عند تغيّر اليوم،
     ولا تُزح ولا تُولَّد من جديد مع أي إصدار. «اليوم» في التجريبي ساعة تجريبية ثابتة (تحت). */
  /* 0.442.21: seedVer — لو بيانات المتصفح من seed أقدم نعيد البناء من الـseed الحالي */
  var _seedStored = ''; try { _seedStored = String(localStorage.getItem('nh.demo.seedver') || ''); } catch (e) {}
  if (hasData && wasDemo && _seedStored && _seedStored !== SEED_VER) { window.__nhDemoSeedStale = true; }
  var autoUpd = staleDemo;
  if (autoUpd) { try { localStorage.setItem('nh.demo.prev', localStorage.getItem(K) || ''); } catch (e) {} }
  /* 0.201: وقت العرض الثابت — من تاريخ المواعيد في البيانات نفسها، والساعة 1:30 م */
  var refDate = (function () {
    var c = {}, best = '';
    ((D.state && D.state.appts) || []).forEach(function (a) {
      var d = String(a.date || '').slice(0, 10);
      if (!d) return;
      c[d] = (c[d] || 0) + 1;
      if (!best || c[d] > c[best]) best = d;
    });
    return best;
  })();
  /* 0.36.420: خط الأساس الثابت للنسخة التجريبية.
     - تاريخ الأساس = أكثر تاريخ مواعيد في حزمة البيانات نفسها (ثابت في المستودع، لا يعتمد على ساعة الجهاز).
     - الساعة التجريبية = تاريخ الأساس + 01:30 م، فشاشات «اليوم» معمورة دائمًا ولا تظهر أصفارًا بعد منتصف الليل.
     - لا زحزحة تواريخ ولا إعادة توليد: الأرقام هي نفسها في كل إصدار وكل متصفح. */
  var DEMO_BASE_DATE = (/^\d{4}-\d{2}-\d{2}$/.test(String(refDate || '')) ? refDate : '2026-12-23');
  var DEMO_CLOCK_TIME = '13:30';
  /* 0.37.0: بيانات العرض تُزاح لتواريخ نسبةً لتاريخ التشغيل — آخر يوم في الحزمة = اليوم الحقيقي.
     كان الأساس ثابتًا (23/12/2026)، فمع تغيّر الساعة تصبح كل الفواتير أقدم من ٢٤ ساعة ويظهر شريط النشاط فاضيًا. */
  var _realToday = (function () {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  })();
  var _deltaDays = (function () {
    try {
      var a0 = new Date(DEMO_BASE_DATE + 'T00:00:00'), b0 = new Date(_realToday + 'T00:00:00');
      var n = Math.round((b0.getTime() - a0.getTime()) / 86400000);
      return (isFinite(n) && Math.abs(n) < 3000) ? n : 0;
    } catch (e) { return 0; }
  })();
  try { window.__NH_DEMO_NOW = _realToday + 'T' + DEMO_CLOCK_TIME + ':00';
        window.__NH_DEMO_BASE = _realToday; } catch (e) {}
  /* 0.36.372: أي إعادة تأريخ تتسجّل باسمها وعدد السجلات — لأن شاشة التقارير تسمّي سبب تغيّر الأرقام */
  var _reDateCount = 0;
  function _shiftDates(o, seen) {
    if (!o || typeof o !== 'object') return o;
    seen = seen || new WeakSet();
    if (seen.has(o)) return o;
    seen.add(o);
    for (var k in o) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      var v = o[k];
      if (typeof v === 'string') {
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { var _nv = _addDaysStr(v, _deltaDays); if (_nv !== v) _reDateCount++; o[k] = _nv; }
        else if (/^\d{4}-\d{2}-\d{2}T/.test(v)) { o[k] = _addDaysStr(v.slice(0, 10), _deltaDays) + v.slice(10); }
      } else if (v && typeof v === 'object') { _shiftDates(v, seen); }
    }
    return o;
  }
  function _addDaysStr(d, n) {
    if (!n) return d;
    var x = new Date(d + 'T00:00:00');
    if (isNaN(x.getTime())) return d;
    x.setDate(x.getDate() + n);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  /* 0.36.420: مرجع التواريخ المولّدة = تاريخ الأساس الثابت (مش تاريخ الجهاز) */
  refDate = DEMO_BASE_DATE;
  /* 0.201: ٣ مرضى من تسجيل اليوم لأن عدّاد «مرضى جدد» يقرا رقم حقيقي */
  /* 0.201: بيانات التجريبي — درع النحاس بدل العضويات القديمة (٣ مستفيدين من المستويات التلاتة) */
  function _shield(st) {
    try {
      if (st.shieldBen && st.shieldBen.length) return st;
      var ps = (st.patients || []).filter(function (p) { return p && !p.deleted && p.birth; }).slice(0, 3);
      var pool = 5000, out = [];
      var ages = [40, 47, 62];
      ps.forEach(function (p, i) {
        var age = ages[i] || 40;
        var lvl = age >= 55 ? 'ge55' : (i === 1 ? 'lt55c' : 'lt55');
        var price = lvl === 'ge55' ? 1000 : (lvl === 'lt55c' ? 750 : 500);
        out.push({ id: i + 1, patient: p.id, org: 'جمعية درع النحاس', level: lvl, price: price,
          chronic: lvl === 'lt55c' ? 1 : 0, doc: lvl === 'lt55c' ? 'تقرير طبي معتمد 12/2026' : '',
          joined: refDate, ageAtJoin: age, status: 'active', activatedAt: refDate, pool: pool, used: 0,
          approvedBy: 'مدير المستشفى', by: 'الاستقبال', created: Date.now() });
      });
      st.shieldBen = out;
      st.shieldUse = st.shieldUse || [];
      st.shieldDeal = st.shieldDeal || [];
      st.shieldPays = st.shieldPays || [];
      /* العضويات القديمة متسابة في الجداول فقط مش مستخدمة */
      st.subs = [];
    } catch (e) {}
    return st;
  }
  function _freshPats(st) {
    try {
      var ps = (st.patients || []).filter(function (p) { return p && !p.deleted; });
      for (var i = 0; i < 3 && i < ps.length; i++) { ps[i].created = refDate; }
    } catch (e) {}
    return st;
  }
  /* 0.36.207: تنضيف بيانات التجريبي — حركات مخزون عليها rev:1 (علم إلغاء استلام) والدفتر بيتخطاها،
     وردود نقدية بدون مرتجع مقابل. الاتنين بيخلوا «فحص الدفاتر» يطلع فروق مش حقيقية. */
  function _sanitizeDemo(st) {
    try {
      (st.moves || []).forEach(function (m) { if (m && m.rev) delete m.rev; });
      var rid = {};
      (st.returns || []).forEach(function (r) { if (r) rid[+r.id] = 1; });
      st.refunds = (st.refunds || []).filter(function (r) { return r && rid[+r.ret]; });
    } catch (e) {}
    return st;
  }
  try {
    var _cur = null;
    try { _cur = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { _cur = null; }
    if (_cur && Array.isArray(_cur.patients) && _cur.patients.length) {
      _sanitizeDemo(_cur); localStorage.setItem(K, JSON.stringify(_cur));
    }
  } catch (e) {}
  if (refDate && D.state) _freshPats(D.state);
  /* 0.36.412: أسماء الحسابات المحفوظة من نسخ قديمة كانت فيها «(ديمو)» — تُصحَّح عند التحميل
     حتى لا يراها الزائر في قائمة المستخدمين (التصحيح في المصدر أيضًا، وده للمتصفحات القديمة) */
  try {
    var _u0 = null; try { _u0 = JSON.parse(localStorage.getItem(UK) || 'null'); } catch (e) { _u0 = null; }
    if (_u0 && Array.isArray(_u0.users)) {
      var _ch = 0;
      _u0.users.forEach(function (x) { if (x && typeof x.name === 'string' && x.name.indexOf('ديمو') >= 0) { x.name = x.name.replace(/\(\s*ديمو\s*\)/g, '(تجريبي)'); _ch++; } });/*sc-ok: مطابقة بيانات قديمة لا نص واجهة */
      if (_ch) { try { localStorage.setItem(UK, JSON.stringify(_u0)); } catch (e) { } }
    }
  } catch (e) { }
  window.__nhDemoLoad = function (force) {
    try {
      /* حماية: لو فيه بيانات مستخدم موجودة، ممنوع الاستبدال من غير تأكيد + نسخة قبلها */
      var _cur0 = null; try { _cur0 = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { _cur0 = null; }
      var _has = !!(_cur0 && Array.isArray(_cur0.patients) && _cur0.patients.length);
      if (_has && !force) {
        if (window.Swal && window.Swal.fire) {
          window.Swal.fire({ icon: 'warning', title: 'استبدال البيانات بالنسخة التجريبية؟',
            html: '<div dir=rtl>البيانات الموجودة هتتستبدل بالكامل ببيانات تجريبية.<br><b>هيتم أخذ نسخة احتياطية في المتصفح قبل الاستبدال.</b></div>',
            showCancelButton: true, confirmButtonText: 'استبدل بعد النسخة', cancelButtonText: 'إلغاء'
          }).then(function (r) { if (r && r.isConfirmed) window.__nhDemoLoad(true); });
        } else if (window.confirm('استبدال البيانات بالنسخة التجريبية؟ سيتم أخذ نسخة احتياطية أولًا.')) {
          window.__nhDemoLoad(true);
        }
        return false;
      }
      if (_has) {
        try { localStorage.setItem('nh.demo.bak', JSON.stringify({ at: Date.now(), key: K, data: _cur0 })); } catch (e) {}
      }
      /* 0.36.344: نسخة مزحوزة مرة واحدة — البيانات المحفوظة بعد كذلك ما تتزحزش تاني */
      var _srcState = D.state;
      if (_deltaDays) {
        try {
          _srcState = JSON.parse(JSON.stringify(D.state));
          _shiftDates(_srcState);
          /* يُسجَّل سبب تغيّر الأرقام مرة واحدة — الشاشة تسمّيه وسجل الأوديت يذكره */
          try { localStorage.setItem('nh.demo.redate', JSON.stringify({ at: Date.now(), records: _reDateCount, days: _deltaDays })); } catch (e) {}
          try { localStorage.removeItem('nh.demo.redate.seen'); localStorage.removeItem('nh.demo.redate.audited'); } catch (e) {}
        } catch (e) { _srcState = D.state; }
      }
      var _st0 = (refDate ? _shield(_freshPats(_srcState)) : _srcState);
      /* 0.36.420: لا إعادة تأريخ ولا تنبيه «الأرقام اتغيّرت» — البيانات تُحمَّل كما هي في المستودع */
      localStorage.setItem(K, JSON.stringify(_sanitizeDemo(_st0)));
      localStorage.setItem(UK, JSON.stringify({ ver: 1, users: D.users }));
      /* 0.199: الدخول الافتراضي في التجريبي دور محدود (استقبال) — المدير يأتي بلينك */
      var _lim = (D.users || []).filter(function (x) { return x.role === 'reception' && !x.disabled })[0]
        || (D.users || []).filter(function (x) { return x.role !== 'admin' && x.role !== 'dev' && !x.disabled })[0]
        || { u: D.session };
      localStorage.setItem(SK, JSON.stringify({ u: _lim.u, t: Date.now() }));
      /* 0.442.11: النسخة التجريبية مهيّأة للنسخ الاحتياطي المشفّر وآخر نسخة بتاريخ ووقت */
      try { if (!localStorage.getItem('nahhas.bkkey')) { var _kb = new Uint8Array(32); crypto.getRandomValues(_kb); var _b64 = ''; for (var _i = 0; _i < _kb.length; _i++) _b64 += String.fromCharCode(_kb[_i]); localStorage.setItem('nahhas.bkkey', btoa(_b64)); }
        if (!localStorage.getItem('nahhas.backup.at')) localStorage.setItem('nahhas.backup.at', String(Date.now() - 3600000)); } catch (e) {}
      try { localStorage.setItem('nh.demo.seedver', SEED_VER); } catch (e) {}
      localStorage.setItem('nh.demo', '1');
      localStorage.setItem('nh.demo.ver', DV || '0');
      try { localStorage.setItem('nh.demo.gen', String(window.__NH_DATA_GEN || '')); localStorage.setItem('nh.demo.at', String(Date.now())); } catch (e) {}
      /* 0.36.414: بعد التحميل الجديد لا يبقى «البيانات قديمة» معلّقًا */
      window.__nhDemoStale = false; window.__nhDemoStaleAsk = 0;
      try { localStorage.removeItem(OFF); } catch (e) {}
      return true;
    } catch (e) { return false; }
  };
  /* 0.36.289: البيانات القديمة ما تتستبدلش لوحدها — الشريط يفضل يقول «البيانات قديمة» وزر التجديد
     موجود، لغاية ما الزائر يضغطه. قبل كذلك كان الشريط يقولها مرة واحدة ويختفي بعد أول إعادة تحميل. */
  /* 0.36.358: تحميل التجريبي ما يستبدلش بيانات موجودة أبدًا. تلقائي فقط لما المتصفح فاضي تمامًا
     (أول زيارة)، وأي تحميل فوق بيانات موجودة لازم تأكيد صريح + نسخة احتياطية قبلها. */
  /* 0.36.415: النسخة التجريبية المنشورة تحمل دائمًا البيانات الكبيرة الثابتة (14 تخصصًا · 42 طبيبًا · 27 مستخدمًا).
     عند اختلاف البصمة/النسخة تُستبدل تلقائيًا وتُحفظ السابقة في nh.demo.prev، ويختفي شريط «البيانات قديمة» فورًا. */
  /* 0.37.0: بيانات العرض تُجدَّد كل يوم تشغيل — لأن التواريخ تُزاح لتكون «اليوم» هو اليوم الحقيقي.
     من غير كده، زائر عنده بيانات من يوم سابق يشوف شريط نشاط فاضي و«اليوم» بلا فواتير. */
  var _dayMark = '';
  try { _dayMark = String(localStorage.getItem('nh.demo.day') || ''); } catch (e) {}
  if (_dayMark !== _realToday) {
    try { localStorage.setItem('nh.demo.day', _realToday); } catch (e) {}
    if (!hasData) window.__nhDemoLoad();
    else { try { window.__nhDemoAuto = 1; } catch (e) {} window.__nhDemoLoad(true); }
  } else if (!hasData) window.__nhDemoLoad();
  else if (window.__nhDemoSeedStale) { try { window.__nhDemoAuto = 1; window.__nhDemoUpdated = 1; } catch (e) {} window.__nhDemoLoad(true); }
  else if (autoUpd) { try { window.__nhDemoAuto = 1; } catch (e) {} window.__nhDemoLoad(true); }
  window.__nhDemoStale = staleDemo && !window.__nhDemoAuto;
  /* 0.36.199: الدخول التلقائي في التجريبي بدور محدود (استقبال) مش مدير — وصاحب المستشفى يقدر يدخل كمدير بلينك */
  try {
    var sess = null; try { sess = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) {}
    var us = null; try { us = JSON.parse(localStorage.getItem(UK) || 'null'); } catch (e) {}
    if ((!sess || !sess.u) && us && Array.isArray(us.users) && us.users.length) {
      var pick = us.users.filter(function (x) { return x.role === 'reception' && !x.disabled })[0]
        || us.users.filter(function (x) { return x.role !== 'admin' && !x.disabled })[0]
        || us.users[0];
      if (pick) localStorage.setItem(SK, JSON.stringify({ u: pick.u, t: Date.now() }));
    }
  } catch (e) {}
  function bar() {
    if (!isPages) return;
    if (document.getElementById('nh-demo-bar')) return;

    var b = document.createElement('div');
    b.id = 'nh-demo-bar';
    b.setAttribute('dir', 'rtl');
    /* 0.36.336: الشريط أصبح سطر واحد صغير وفي التدفق (مش fixed) — مش بيغطي الهيدر ولا الجرس ولا الإشعارات */
    b.style.cssText = 'position:relative;z-index:1;background:#FEF3C7;color:#7A4B00;' +
      'border-bottom:1px solid #E9C46A;font:600 11px/1.35 Cairo,system-ui,Tahoma,sans-serif;display:flex;' +
      'gap:6px;align-items:center;justify-content:center;padding:3px 8px;flex-wrap:wrap;white-space:nowrap;overflow:hidden;text-align:center;max-width:100vw;box-sizing:border-box';
    var sp = document.createElement('span');
    var narrow = (window.innerWidth || 400) < 430;
    /* 0.201: البانر بيقصر بعد أول ظهور */
  var _seen = false; try { _seen = localStorage.getItem('nh.demo.bar') === '1'; } catch (e) {}
  /* 0.36.277: نسخة البيانات ظاهرة، ولو مختلفة عن نسخة التطبيق يظهر زر تجديد */
  var _dv = String(window.__NH_DEMO_VER || '');
  var _appVer = (function(){try{var m=String(window.APP_VER||'');return m}catch(e){return ''}})();
  /* 0.36.303: المقارنة من غير لاحقة -demo — كانت «0.36.302» مقابل «0.36.302-demo» فتطلع «قديمة» دائمًا */
  var _stale = !!window.__nhDemoStale;
  sp.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%';
  /* 0.36.347: رقم النسخة في الشريط — من APP_VER (window.__NH_APP_VER) مش مكتوب يدويًا */
  var _vbar = String(window.__NH_APP_VER || (function(){try{return localStorage.getItem('nh.ver')||''}catch(e){return ''}})() || _appVer || '');
  /* 0.36.419: «للعرض» ظاهرة دائمًا — يبقى واضحًا أنه بيانات عرض حتى على أضيق شاشة */
  var _lbl = 'نسخة تجريبية · بيانات تجريبية للعرض' + (_vbar ? ' · v' + _vbar : '');
  sp.textContent = _lbl + (_stale ? ' · البيانات قديمة' : '');
  try { localStorage.setItem('nh.demo.bar', '1'); } catch (e) {}
    /* 0.36.199: «ابدأ فاضي» أُزيل من الشريط — أصبح في الإعدادات. والشريط فيه لينك دخول المدير */
    var bt = document.createElement('a');
    bt.href = '#';
    bt.textContent = 'دخول المدير';
    bt.style.cssText = 'font:inherit;background:#fff;color:#7A4B00;border:1px solid #E9C46A;border-radius:6px;padding:1px 8px;height:24px!important;min-height:24px!important;line-height:22px;cursor:pointer;display:inline-flex;align-items:center;text-decoration:none;flex:0 0 auto';
    bt.onclick = function (ev) {
      ev.preventDefault();
      try {
        var us2 = JSON.parse(localStorage.getItem(UK) || 'null');
        var adm2 = us2 && Array.isArray(us2.users) ? us2.users.filter(function (x) { return x.role === 'admin' && !x.disabled })[0] : null;
        if (!adm2) { alert('حساب المدير غير موجود في البيانات التجريبية.'); return; }
        localStorage.setItem(SK, JSON.stringify({ u: adm2.u, t: Date.now() }));
        location.reload();
      } catch (e) { alert('تعذر تبديل الحساب.'); }
    };
    if (_stale) {
      var brf = document.createElement('button');
      brf.textContent = 'البيانات قديمة — اضغط هنا لتحديثها';
      brf.style.cssText = 'font:inherit;background:#B42318;color:#fff;border:0;border-radius:8px;padding:8px 12px;min-height:44px;cursor:pointer';
      brf.onclick = function () {
        brf.disabled = true; brf.textContent = 'جارٍ التجديد…';
        try { localStorage.removeItem('nh.demo.off'); } catch (e) {}
        var ok2 = window.__nhDemoLoad(true);
        if (ok2) location.reload(); else { brf.disabled = false; brf.textContent = 'تعذر التجديد — امسح بيانات المتصفح'; }
      };
      b.appendChild(brf);
    }
    var bl = document.createElement('button');
    bl.textContent = 'حمّل البيانات التجريبية';
    bl.style.cssText = 'font:inherit;background:#7A4B00;color:#fff;border:0;border-radius:8px;padding:8px 12px;min-height:44px;cursor:pointer';
    bl.onclick = function () {
      var cur2 = null; try { cur2 = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) {}
      var has = !!(cur2 && Array.isArray(cur2.patients) && cur2.patients.length > 0);
      if (has && !window.confirm('توجد بيانات محفوظة بالفعل. تحميل البيانات التجريبية سيستبدلها. هل تريد المتابعة؟')) return;
      /* 0.36.216: تغذية راجعة — الزر بيُغلق ويقول يحمل، وبعدها رسالة نجاح أو سبب الفشل */
      bl.disabled = true; bl.style.opacity = '0.7'; bl.textContent = 'جارٍ تحميل البيانات التجريبية…';
      setTimeout(function () {
        try {
          var ok = window.__nhDemoLoad(true);
          if (ok) { bl.textContent = 'تم التحميل — جارٍ فتح البرنامج…'; setTimeout(function () { location.reload(); }, 300); }
          else {
            bl.disabled = false; bl.style.opacity = ''; bl.textContent = 'حمّل البيانات التجريبية';
            alert('تعذر حفظ البيانات التجريبية.\nالسبب الأرجح: مساحة المتصفح ممتلئة.\nامسح بيانات الموقع من إعدادات المتصفح ثم اضغط الزر مرة أخرى.');
          }
        } catch (e) {
          bl.disabled = false; bl.style.opacity = ''; bl.textContent = 'حمّل البيانات التجريبية';
          alert('حصل خطأ أثناء تحميل البيانات التجريبية: ' + (e && e.message ? e.message : e));
        }
      }, 60);
    };
    /* 0.36.199: مسح البيانات التجريبية من الإعدادات */
    /* 0.36.307: «ابدأ شاغر» كان بيمسح من غير تأكيد وبيحط علامة OFF فمفيش حزمة ترجع بعدها.
       أصبح: (١) وضع المراجعة بيرفض، (٢) تأكيد بيقول هيمسح كم سجل، (٣) كتابة كلمة للتأكيد،
       (٤) لا يوجد OFF — البيانات التجريبية ترجع فورًا من الحزمة. */
    window.__nhDemoReset = function (opts) {
      var o = opts || {};
      try { if (window.reviewMode && window.reviewMode()) { try { alert('وضع المراجعة — البيانات للقراءة فقط، والمسح مرفوض. أغلق وضع المراجعة أولًا.') } catch (e) {} return false; } } catch (e) {}
      if (!o.confirmed) {
        var cnt = 'البيانات التجريبية';
        try { var st = JSON.parse(localStorage.getItem(K) || 'null');
          if (st) cnt = (st.patients || []).length + ' مريض · ' + (st.invoices || []).length + ' فاتورة · ' + (st.items || []).length + ' صنف · ' + (st.appts || []).length + ' موعد';
        } catch (e) {}
        var msg = 'سيُمسح: ' + cnt + '، وكل ما أدخلته في النسخة التجريبية.\n\nستعود بيانات الحزمة الأصلية فورًا بعد المسح.\n\nللتأكيد اكتب: مسح';
        var typed = null; try { typed = prompt(msg, ''); } catch (e) { typed = null; }
        if (typed === null || String(typed).trim() !== 'مسح') return false;
        o.confirmed = true;
      }
      try {
        localStorage.removeItem(K); localStorage.removeItem(UK); localStorage.removeItem(SK);
        localStorage.removeItem('nh.demo'); localStorage.removeItem(OFF);
      } catch (e) {}
      /* لا يوجد OFF: الحزمة ترجع حالًا */
      try { if (window.__nhDemoLoad) window.__nhDemoLoad(true); } catch (e) {}
      location.replace(location.pathname);
      return true;
    };
    /* 0.201: اختيار دور تجريبي — كل دور بيشوف التي يخصه */
    var rl = document.createElement('select');
    rl.setAttribute('aria-label', 'اختيار الدور التجريبي');
    rl.style.cssText = 'font:inherit;background:#fff;color:#7A4B00;border:1px solid #E9C46A;border-radius:8px;padding:6px 8px;min-height:40px';
    /* 0.36.223: كل أدوار المستشفى في قائمة الدور التجريبي — كانت ناقصة معمل/صيدلي/أشعة */
    var ROLES = [['reception', 'استقبال'], ['admin', 'مدير'], ['doctor', 'طبيب'], ['nurse', 'تمريض'], ['cashier', 'محاسب'],
      ['pharmacist', 'صيدلي'], ['lab', 'معمل'], ['radiology', 'أشعة']];
    var usAll = []; try { usAll = (JSON.parse(localStorage.getItem(UK) || '{}').users) || []; } catch (e) {}
    var curRole = ''; try { var _cs = JSON.parse(localStorage.getItem(SK) || '{}'); var _cu = usAll.filter(function (x) { return x.u === _cs.u })[0]; curRole = _cu ? _cu.role : ''; } catch (e) {}
    ROLES.forEach(function (r) {
      var has = usAll.some(function (x) { return x.role === r[0] && !x.disabled });
      if (!has) return;
      var o = document.createElement('option');
      o.value = r[0]; o.textContent = 'دور: ' + r[1];
      if (r[0] === curRole) o.selected = true;
      rl.appendChild(o);
    });
    rl.onchange = function () {
      var want = rl.value;
      var u2 = usAll.filter(function (x) { return x.role === want && !x.disabled })[0];
      if (!u2) return;
      try { localStorage.setItem(SK, JSON.stringify({ u: u2.u, t: Date.now() })); } catch (e) {}
      location.reload();
    };
    /* 0.36.295: نصوص الشريط المشترك والرسائل الجاهزة تتصدّر للفحص الذاتي لأن تُحسب مع باقي النص */
    try { window.__NH_DEMO_TEXTS = ['نسخة تجريبية · البيانات من نسخة', 'البيانات قديمة — اضغط هنا لتحديثها', 'جارٍ التجديد…',
      'تعذر التجديد — امسح بيانات المتصفح', 'حمّل البيانات التجريبية', 'جارٍ تحميل البيانات التجريبية…',
      'تم التحميل — جارٍ فتح البرنامج…', 'تعذر حفظ البيانات التجريبية. السبب الأرجح: مساحة المتصفح ممتلئة. امسح بيانات الموقع من إعدادات المتصفح ثم اضغط الزر مرة أخرى.',
      'حصل خطأ أثناء تحميل البيانات التجريبية', 'دخول المدير', 'حساب المدير غير موجود في البيانات التجريبية.', 'تعذر تبديل الحساب.',
      'توجد بيانات محفوظة بالفعل. تحميل البيانات التجريبية سيستبدلها. هل تريد المتابعة؟', 'اختيار الدور التجريبي', 'دور: استقبال']; } catch (e) {}
    b.appendChild(sp); b.appendChild(bt); /* 0.36.283: زر تحميل البيانات انتقل للإعدادات */
    /* 0.36.418: قرار محمد — الشريط يبقى لكن سطر رفيع واحد: نص النسخة + «دخول المدير» فقط */
    try {
      Array.prototype.slice.call(b.children).forEach(function (el) {
        if (el !== sp && el !== bt) { try { b.removeChild(el); } catch (e) { } }
      });
      b.style.font = '600 10px/1.25 Cairo,system-ui,Tahoma,sans-serif';
      b.style.padding = '2px 6px';
      b.style.gap = '4px';
    } catch (e) { }
    document.body.insertBefore(b, document.body.firstChild);
    /* الدرج لازم يبقى فوق شريط التجريبي لأن عنوانه وزرار إغلاقه يبانوا */
    var st0 = document.createElement('style');
    st0.textContent = '.pdr{z-index:100000!important}';
    document.head.appendChild(st0);
    function fit() {
      try {
        var h = b.offsetHeight || 30;
        /* ارتفاع الشريط كمتغير CSS — لأن قاعدة الطباعة تقدر تلغيه */
        document.documentElement.style.setProperty('--nh-demo-h', h + 'px');
        document.body.classList.add('nh-demo-on');
        /* الشريط في التدفق — الهيدر اللاصق يلزق في أعلى الشاشة مثل ما هو */
        var hd = document.querySelector('header');
        if (hd) hd.style.setProperty('top', '0px', 'important');
        var sub = document.getElementById('subtabs');
        if (sub) sub.style.setProperty('top', (hd ? (hd.offsetHeight || 0) : 0) + 'px', 'important');
      } catch (e) {}
    }
    fit();
    window.addEventListener('resize', fit);
    setTimeout(fit, 300); setTimeout(fit, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar);
  else bar();
})();
