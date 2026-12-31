/* net.js — طبقة الاتصال بالخادم (نسخة المستشفى بالخادم)
   بتحمّل قبل app.js وبتدي البرنامج: قراءة البيانات من الخادم، حفظ بتأكيد من الخادم،
   وحالة اتصال واضحة. لا يوجد أي نسخة من بيانات المرضى على الجهاز. */
(function () {
  'use strict';
  var TK = 'nh.tk', DEVK = 'nh.dev', SKEY = 'nahhas.session';
  var S = null, USERS = { ver: 1, users: [] }, VER = 0, SLOT = 0, NEEDSETUP = false, DEVREADY = false;
  /* 0.36.206: ممنوع أي حفظ قبل ما حالة الخادم توصل — كان يعمل حفظ للحالة الافتراضية
     (عيادات 1..5) فتطلع تعارضات وهمية أول ما المستخدم يفتح البرنامج. */
  var LOADED = false;
  var STATE_OK = false;   /* 0.36.398: بيانات الخادم وصلت فعلاً — مش مجرد إن الدخول نجح */
  var LAN = [], SPORT = 0;
  var TOKEN = localStorage.getItem(TK) || '';
  var BASE = new Map(), MB = { cfg: 'null', govs: 'null', ids: 'null' };
  /* 0.36.216: «الأساس» (JSON لكل سجل) غير بيتبني عند فتح البرنامج — بيتبني أول ما المستخدم يحفظ فعلاً.
     على 39 ألف سجل هذا كان ثانيتين من زمن الفتح الأول، وغير مستخدم في أي قراءة. */
  var BASE_PENDING = null;
  /* 0.36.196: SBASE = نسخة السجل وقت آخر تأكيد من الخادم (بمثابة «التي المستخدم شافه»)
     وغير بتتحدث مع السحب في الخلفية — بها نعرف الحقول التي المستخدم عدّلها بنفسه فعلًا */
  var SBASE = new Map();
  /* 0.34.0: المجموعات التي الخادم بعتها في الجلسة هذه. أي مجموعة غير هنا ممنوع نحذف منها — */
  /* كذلك مستخدم غير من حقه يشوف مجموعة مستحيل يمسحها، ولا يوجد مسح بالغلط لو الخادم استعادة بيانات أقل. */
  var SEEN = {};
  var sending = false, frozen = null, failN = 0, mode = 'boot', lastOkAt = 0;
  /* 0.36.411: مجموعات الخادم رفضها/خطّاها لهذا المستخدم — ما تترسلش تاني في الجلسة هذه.
     قبل كذلك كانت البيانات الافتراضية المحلية (عيادات/أقسام/أسرّة/محافظات/محادثات) تفضل «معلّقة حفظ»
     للأبد عند أي دور غير المدير، فالجهاز يقعد في حالة «فيه تعديلات» وما يسحبش أي تحديث من الخادم. */
  var SKIPCOLL = {};
  var saveT = null, retryT = null, pollT = null, booted = false;

  /* ---------- أدوات ---------- */
  var ARRS = ['patients', 'appts', 'invoices', 'pays', 'items', 'moves', 'expenses', 'closings', 'clinics', 'doctors', 'services', 'govs', 'departments', 'ors', 'beds', 'admissions', 'er', 'surgeries', 'orders', 'suppliers', 'purchases', 'employees', 'att', 'payrolls', 'payers', 'compPays', 'prepays', 'refunds', 'returns', 'charges', 'insPays', 'apprReq', 'assets', 'petty', 'pettyTx', 'quality', 'attPunch', 'auths', 'shiftAssign', 'shiftSwap', 'honor', 'locations', 'disposals', 'purInv', 'maintOrders', 'shareholders', 'shAcc', 'shDiv', 'shareTx', 'bmMembers', 'bmMeetings', 'bmActs', 'jobDesc', 'nursingCalls', 'shifts', 'eiDocs', 'maintenance', 'calibration', 'incubators', 'morgue', 'ambulance', 'infection','shieldBen','shieldUse','shieldDeal', 'shieldPays'];
  function colls() { try { return ARR; } catch (e) { return ARRS; } }
  var WRITABLE;   /* 0.36.130: من /api/state — undefined = بعد ما وصلتش (لا يوجد إرسال)، null = مدير (كل شيء) */
  function uid() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('') + Date.now().toString(36); }
  function hhmm() { var d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function timeout(ms) { var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return c; }
  async function req(url, opt) {
    opt = opt || {};
    var h = opt.headers || {};
    if (TOKEN) h['Authorization'] = 'Bearer ' + TOKEN;
    if (opt.body) h['Content-Type'] = 'application/json';
    var r = await fetch(url, { method: opt.method || 'GET', headers: h, body: opt.body, cache: 'no-store', signal: timeout(opt.timeout || 20000).signal });
    var j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { var er = new Error((j && (j.msg || j.error)) || ('HTTP ' + r.status)); er.status = r.status; er.body = j; throw er; }
    return j || {};
  }

  /* ---------- شريط الحالة ---------- */
  function css() {
    if (document.getElementById('nh-css')) return;
    var s = document.createElement('style'); s.id = 'nh-css';
    s.textContent = [
      '#nh-bar{position:fixed;inset-inline:0;bottom:0;z-index:99999;display:flex;align-items:center;gap:10px;',
      '@media print{#nh-bar{display:none!important}}',
      'padding:6px 14px;font:600 13px/1.5 Cairo,system-ui,Tahoma,Arial,sans-serif;direction:rtl;',
      'box-shadow:0 -2px 10px rgba(0,0,0,.12);transition:background .2s}',
      '#nh-bar .nh-dot{width:9px;height:9px;border-radius:50%;background:#fff;flex:0 0 auto}',
      '#nh-bar .nh-txt{flex:1 1 auto}',
      '#nh-bar .nh-addr{opacity:.85;font-weight:600;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto}',
      /* 0.36.435: في حالة الفشل العنوان بياخد عرضًا لا يلزم والرسالة هي المهمة — العنوان يختفي والرسالة تبقى كاملة */
      '#nh-bar.nh-bad .nh-addr{display:none}',
      '#nh-bar.nh-bad .nh-txt{white-space:normal;line-height:1.35}',
      '#nh-bar .nh-btn{white-space:nowrap;flex:0 0 auto}',
      '#nh-bar .nh-btn{background:rgba(255,255,255,.22);color:#fff;border:0;border-radius:6px;padding:3px 10px;',
      'font:inherit;cursor:pointer;display:none}',
      '#nh-bar.nh-bad{background:#B42318;color:#fff}#nh-bar.nh-bad .nh-btn{display:inline-block}',
      '#nh-bar.nh-ok{background:#1F7A3F;color:#fff}',
      '#nh-bar.nh-work{background:#2C58B7;color:#fff}',
      '#nh-bar.nh-boot{background:#5a6478;color:#fff}',
      '#nh-bar.nh-idle{background:#5a6478;color:#fff}',
      /* 0.36.302 (بند ٤): شارة الأجهزة المتصلة في شريط الحالة */
      '#nh-bar .nh-dev{background:rgba(255,255,255,.20);border-radius:6px;padding:2px 9px;margin:0 10px;font-size:12px;cursor:pointer;white-space:nowrap}',
      'body{padding-bottom:34px!important}',
      '@media print{#nh-bar{display:none!important}body{padding-bottom:0!important}}',
      '.nh-gate{max-width:560px;margin:12vh auto;padding:28px;border-radius:14px;background:#fff;',
      'box-shadow:0 10px 30px rgba(0,0,0,.12);font:600 15px/1.9 Cairo,system-ui,Tahoma,Arial,sans-serif;',
      'direction:rtl;text-align:center;color:#1c2333}',
      '.nh-gate h2{margin:0 0 6px;font-size:20px;color:#B42318}',
      '.nh-gate code{background:#eef2f9;padding:3px 8px;border-radius:6px;direction:ltr;display:inline-block}',
      '.nh-gate button{margin-top:14px;background:#2C58B7;color:#fff;border:0;border-radius:8px;padding:10px 22px;font:inherit;cursor:pointer}'
    ].join('');
    document.head.appendChild(s);
  }
  function bar() {
    var d = document.getElementById('nh-bar');
    if (d) return d;
    d = document.createElement('div'); d.id = 'nh-bar'; d.className = 'nh-boot';
    d.innerHTML = '<span class="nh-dot"></span>' +
      '<span class="nh-dev" style="display:none" onclick="location.hash=\'#settings\'" title="الأجهزة المتصلة الآن من اإلى الأقصى"></span>' +
      '<span class="nh-txt">بيدور على الخادم…</span>' +
      '<button class="nh-btn" onclick="nhRetry()">حاول تاني</button>' +
      '<span class="nh-addr">' + (location.host || '') + '</span>';
    document.body.appendChild(d);
    return d;
  }
  function setBar(kind, txt, act) {
    mode = kind;
    var d = bar();
    d.className = 'nh-' + kind;
    d.style.display = '';
    /* 0.36.435: جلسة منتهية = زر تسجيل دخول؛ أي فشل آخر = زر محاولة الحفظ */
    var b = d.querySelector('.nh-btn');
    if (b) {
      if (act === 'login') { b.textContent = 'تسجيل الدخول'; b.onclick = function () { try { localStorage.removeItem('nahhas.session'); } catch (e) { } location.reload(); }; }
      else { b.textContent = 'حاول تاني'; b.onclick = function () { try { window.nhRetry && nhRetry(); } catch (e) { } }; }
    }
    var t = d.querySelector('.nh-txt');
    /* 0.36.220: رقم النسخة أول الشريط في كل الشاشات — لأن يبان هو على أي إصدار */
    if (t) t.textContent = (kind === 'bad' ? '' : ((typeof APP_VER !== 'undefined' && APP_VER) ? ('v' + APP_VER + ' · ') : '')) + txt;
  }
  /* 0.36.302 (بند ٤): عدد الأجهزة المتصلة الآن — شارة ظاهرة في كل شاشة للمدير/المطور.
     لو الخادم رفض (دور غير من حقه) الشارة بتختفي — لا يوجد إظهار لمعلومة غير مسموحة. */
  var DEVSTAT = null, DEV_TICK = 0;
  function devChip() {
    try {
      var d = bar(), c = d.querySelector('.nh-dev');
      if (!c) return;
      c.style.display = 'none';
      barRefresh();
    } catch (e) { }
  }
  function devTick() {
    if (!TOKEN) return;
    req('/api/devcount', { timeout: 8000 }).then(function (r) {
      if (r && r.ok) { DEVSTAT = { n: (+r.n || 0), lim: r.limit || 14 }; devChip(); }
      else { DEVSTAT = null; devChip(); }
    }).catch(function () { });
  }
  function devStart() {
    if (DEV_TICK) return;
    DEV_TICK = setInterval(devTick, 30000);
    setTimeout(devTick, 1500);
  }
  /* 0.36.97: قبل تسجيل الدخول لا يوجد «انقطاع» — الشريط بيتخفي بدل ما يخض الموظف */
  function hideBar() { try { mode = 'idle'; var d = bar(); d.className = 'nh-idle'; d.style.display = 'none'; } catch (e) {} }
  /* 0.36.302 (بند ٨): نص الشريط بيقول إن الحفظ تلقائي + وقت آخر حفظ تلقائي */
  function barTxt() {
    var t = 'متصل بالخادم · حفظ تلقائي · محفوظ ' + hhmmOfStr(lastOkAt);
    if (DEVSTAT) t += ' · الأجهزة المتصلة ' + DEVSTAT.n + ' من ' + (DEVSTAT.lim || 14);
    return t;
  }
  function hhmmOfStr(ms) {
    try { var d = new Date(ms || Date.now()); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    catch (e) { return hhmm(); }
  }
  /* 0.36.302 (بند ٤): عدد الأجهزة المتصلة في نص الشريط — لا يوجد عنصر إضافي يتصادم مع العنوان */
  function okBar() { lastOkAt = Date.now(); setBar('ok', barTxt()); try { devStart(); devChip(); } catch (e) { } }
  function barRefresh() { if (mode === 'ok') setBar('ok', barTxt()); }

  /* ---------- قواعد البيانات في الذاكرة ---------- */
  /* 0.36.216: بناء «الأساس» (JSON لكل سجل) كان يتم كله في نفس اللحظة — على 39 ألف سجل هذا ثانيتين
     قبل ما تظهر أول شاشة. أصبح بيتبني على دفعات في الخلفية، والشاشة تظهر مباشرة، والحفظ بيستنى إلى أن يخلص. */
  var BOOTING = false;
  function setBaseChunked(remote, done) {
    var keys = colls();
    var i = 0;
    BASE = new Map(); SEEN = {};
    Object.keys(remote || {}).forEach(function (k) { SEEN[k] = 1; });
    BOOTING = true;
    function step() {
      var t0 = Date.now();
      while (i < keys.length && Date.now() - t0 < 12) {
        var c = keys[i++];
        var m = new Map();
        var sb = SBASE.get(c); if (!sb) { sb = new Map(); SBASE.set(c, sb); }
        (remote[c] || []).forEach(function (r) { var j = JSON.stringify(r); m.set(+r.id, j); if (!sb.has(+r.id)) sb.set(+r.id, j); });
        BASE.set(c, m);
      }
      if (i < keys.length) setTimeout(step, 0);
      else { BOOTING = false; if (done) { try { done(); } catch (e) { } } }
    }
    setTimeout(step, 0);
  }

  function setBase(remote) {
    var oldBase = BASE;
    BASE = new Map();
    SEEN = {};
    Object.keys(remote || {}).forEach(function (k) { SEEN[k] = 1; });
    colls().forEach(function (c) {
      var m = new Map();
      var sb = SBASE.get(c); if (!sb) { sb = new Map(); SBASE.set(c, sb); }
      (remote[c] || []).forEach(function (r) { m.set(+r.id, JSON.stringify(r)); if (!sb.has(+r.id)) sb.set(+r.id, JSON.stringify(r)); });
      /* 0.36.196: سطر عند الجهاز فيه تعديل بعد ما اتحفظش — أساسه يفضل مثل ما المستخدم شافه،
         لأن السحب في الخلفية ما يخليش الفورم القديم يبان «معدّل» في حقول ما لمسهاش */
      var ob = oldBase && oldBase.get(c);
      if (ob && S) {
        var local = new Map();
        (S[c] || []).forEach(function (r) { local.set(+r.id, r); });
        ob.forEach(function (v, id) {
          var lr = local.get(id);
          if (!lr) return;
          try { if (normJ(v) !== norm(lr)) m.set(id, v); } catch (e) {}
        });
      }
      BASE.set(c, m);
    });
    MB = {
      cfg: JSON.stringify(remote.cfg || null),
      govs: JSON.stringify(remote.govs || null),
      ids: JSON.stringify(remote._id || null)
    };
  }

  function applyAcked(p) {
    for (const coll in p.ops) {
      let m = BASE.get(coll); if (!m) { m = new Map(); BASE.set(coll, m); }
      let sb = SBASE.get(coll); if (!sb) { sb = new Map(); SBASE.set(coll, sb); }
      for (const r of p.ops[coll]) { m.set(+r.id, JSON.stringify(r)); sb.set(+r.id, JSON.stringify(r)); }
    }
    for (const coll in p.del) {
      const m = BASE.get(coll); if (!m) continue;
      for (const id of p.del[coll]) { m.delete(+id); const sb = SBASE.get(coll); if (sb) sb.delete(+id); }
    }
    if (p.meta.cfg !== undefined) MB.cfg = JSON.stringify(p.meta.cfg);
    if (p.meta.govs !== undefined) MB.govs = JSON.stringify(p.meta.govs);
    if (p.meta.ids !== undefined) MB.ids = JSON.stringify(p.meta.ids);
  }

  function _uuid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { }
    return 'u-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  /* 0.36.388: أرقام السجلات من الخادم — بنحجز مدى مقدمًا ونصرفه من المخزون المحلي */
  var POOL = {};
  var POOL_WANT = { patients: 20, invoices: 30, pays: 30, appts: 15, admissions: 10, moves: 20, expenses: 15, closings: 5, refunds: 5, items: 10, fileno: 10 };
  function fillPool() {
    var need = {};
    Object.keys(POOL_WANT).forEach(function (c) {
      if ((POOL[c] || []).length < Math.ceil(POOL_WANT[c] / 2)) need[c] = POOL_WANT[c];
    });
    var keys = Object.keys(need);
    if (!keys.length) return Promise.resolve();
    /* 0.36.390: req() بيرسل الـbody مثل ما هو لـfetch — يجب أن يكون JSON نصي، وإلا الطلب يوصل "[object Object]"
       والخادم يرد 400 «colls مطلوبة» والمخزون يفضل فاضي (هذا كان سبب الـ400 التي المراجع شافه). */
    return req('/api/nextid', { method: 'POST', body: JSON.stringify({ colls: keys.map(function (c) { return { coll: c, n: need[c] }; }) }) })
      .then(function (r) {
        if (r && r.ok && r.ids) Object.keys(r.ids).forEach(function (c) { POOL[c] = (POOL[c] || []).concat(r.ids[c]); });
      }).catch(function () { });
  }
  window.nhIdPool = {
    take: function (coll) { var a = POOL[coll] || []; return a.length ? a.shift() : null; },
    fill: fillPool,
    state: function () { var o = {}; Object.keys(POOL).forEach(function (c) { o[c] = POOL[c].length; }); return o; }
  };
  /* 0.36.390: رقم ملف المريض من الخادم — ممنوع يتولد على الجهاز (كان بيتكرر بين جهازين ويترفض الحفظ).
     لو المخزون فاضي بيرجّع '' والسجل يفضل «في الانتظار رقم» إلى أن الخادم يدّي رقمًا. */
  window.nhFileNo = function () { try { fillPool(); } catch (e) { } var v = window.nhIdPool.take('fileno'); return (v == null ? '' : String(v)); };
  /* نفس الشيء لكن بينتظر الحجز من الخادم — يستخدم في مسارات الحفظ لأن المريض ياخد رقمه في نفس الحركة */
  window.nhFileNoAsync = function () {
    var a = POOL.fileno || [];
    if (a.length) return Promise.resolve(String(a.shift()));
    return fillPool().then(function () { var v = window.nhIdPool.take('fileno'); return (v == null ? '' : String(v)); });
  };
  /* 0.36.388: حالة المزامنة معلنة للواجهة — لأن «تم» ما تظهرش قبل ما السجل يوصل الخادم */
  var NEEDSAVE = false;
  /* 0.36.398: حالة أول تحميل — الواجهة لا تعرض أي أرقام قبلها */
  window.nhLoaded = function () { return !!STATE_OK; };
  window.nhSyncState = function () {
    var p = null; try { p = buildPayload(); } catch (e) { p = null; }
    return { mode: mode, pending: !!p, needSave: NEEDSAVE, lastOkAt: lastOkAt, online: (mode !== 'off') };
  };
  function buildPayload() {
    if (BASE_PENDING) { var _bp = BASE_PENDING; BASE_PENDING = null; try { setBase(_bp); } catch (e) { } }
    if (!S) return null;

    var ops = {}, del = {}, newIds = {}, bases = {}, patches = {};
    /* 0.36.130: لا يوجد إرسال لمجموعة المستخدم غير من حقه يكتبها — كانت ترجع 403/409 وتضيّع الحفظ كله */
    var _wr = WRITABLE;
    colls().forEach(function (c) {
      if (SKIPCOLL[c]) return;
      /* 0.36.130: نبعت المجموعات المسموح بها فقط. لو القائمة بعد ما وصلتش، نبعت التي الخادم بعتهالنا فعلاً —
         كذلك البيانات الافتراضية المحلية لمجموعات ممنوعة (حسابات/بنوك/بنود مصروف) ما تترسلش وتضيّع الحفظ. */
      if (_wr === undefined) { if (!SEEN[c]) return; }
      else if (_wr && _wr.indexOf(c) < 0) return;
      var b = BASE.get(c) || new Map();
      var cur = new Map();
      (S[c] || []).forEach(function (r) { cur.set(+r.id, JSON.stringify(r)); });
      /* 0.7.5 soft delete: tombstones live in S._del and must stay as rows, never as deletes */
      ((S._del && S._del[c]) || []).forEach(function (r) { if (r && r.id != null) cur.set(+r.id, JSON.stringify(r)); });
      cur.forEach(function (j, id) {
        var row0; try { row0 = JSON.parse(j); } catch (e) { row0 = {}; }
        if (normJ(b.get(id)) !== norm(row0)) {
          var row = row0;
          /* 0.36.388: كل سجل جديد يأخذ uuid مرة واحدة — المطابقة على الخادم تكون بالـuuid مش بالرقم */
          if (!b.has(id) && !row.uuid) { try { row.uuid = _uuid(); } catch (e) { } }
          /* 0.36.83: كل سجل يأخذ rev متزايد — الخادم بيرفض الحفظ الأقدم */
          var prevJ = b.get(id), prevRev = 0;
          if (prevJ) { try { prevRev = +(JSON.parse(prevJ).rev || 0); } catch (e) {} }
          if (!(+row.rev > prevRev)) row.rev = prevRev + 1;
          /* 0.36.195: بنبعت نسخة الأساس التي الجهاز فتحها — بها الخادم يعرف
             هل السجل تغيّر من جهاز تاني، ويدمج الحقول المختلفة بدل ما يغطيها.
             الأساس في ماب منفصل غير داخل الصف: الصف بيتخزن في BASE بعد الحفظ،
             فلو الأساس جواه هيفضل يبان «متغير» ويعمل حلقة حفظ لا نهائية. */
          if (prevJ) { try { bases[c + '|' + id] = JSON.parse(prevJ); } catch (e) { } }
          /* 0.36.196: بنبعت الحقول التي المستخدم عدّلها بنفسه فقط مع قيمتها الأصلية التي شافها.
             الحقل يُحسب «معدّل» لو مختلف عن SBASE (آخر نسخة المستخدم شافها) ومختلف عن BASE (حالة الخادم الحالية):
             كذلك فورم مفتوح من زمان بقيمه قديمة غير بيرسل الحقول التي ما لمسهاش، ومستحيل يمحو شغل جهاز تاني. */
          if (prevJ) {
            try {
              var _sb = SBASE.get(c), _sbj = _sb && _sb.get(id), _seen = null;
              try { _seen = _sbj ? JSON.parse(_sbj) : null; } catch (e) { _seen = null; }
              var _b0 = JSON.parse(prevJ), _fl = {};
              Object.keys(row).forEach(function (k) {
                if (BOOK[k] || k === '_wn' || k === '_base') return;
                var _sv = row[k], _fb = _seen ? _seen[k] : undefined, _cb = _b0[k];
                if (JSON.stringify(_sv) === JSON.stringify(_fb)) return;   /* المستخدم ما عدّلش الحقل هذا */
                if (JSON.stringify(_sv) === JSON.stringify(_cb)) return;   /* نفس قيمة الخادم أصلًا */
                _fl[k] = { v: _sv, b: (_fb === undefined ? null : _fb) };
              });
              if (Object.keys(_fl).length) patches[c + '|' + id] = _fl;
              /* سطر قديم ليس له ولا حقل معدّل = لا يوجد شيء تُكتب — بنبعتهوش خالص */
              if (!Object.keys(_fl).length) return;
            } catch (e) { }
          }
          (ops[c] = ops[c] || []).push(row);
          if (!b.has(id)) (newIds[c] = newIds[c] || []).push(id);
        }
      });
      var rm = [];
      /* 0.34.0: مسح سطور مسموح فقط للمجموعات التي الخادم بعتهالنا في الجلسة هذه.
         كذلك مستخدم غير من حقه يشوف مجموعة مستحيل يمسحها، والخادم لو استعادة بيانات أقل لا يوجد مسح بالغلط. */
      if (SEEN[c]) b.forEach(function (v, id) { if (!cur.has(id)) rm.push(id); });
      if (rm.length) del[c] = rm;
    });
    /* 0.36.143: المستندات التي بعد من غير رقم — الخادم بيدّيها رقم مسلسل ذري */
    var wantNos = [];
    Object.keys(ops).forEach(function (c) {
      ops[c].forEach(function (r) { if (r && r._wn && !r.no) wantNos.push({ coll: c, id: +r.id, code: String(r._wn), date: String(r.date || r.dateIn || '') }); });
    });
    var meta = {};
    /* 0.36.411: meta (cfg/govs/ids) بيتخطاه الخادم لأي دور بلا صلاحية إعدادات. لو فضل يترسل
       يبقى «فيه تعديلات» للأبد وطبقة الحفظ تقف. بنوقفه بعد أول مرة الخادم يقول «skipped». */
    if (!SKIPCOLL['cfg'] && JSON.stringify(S.cfg || null) !== MB.cfg) meta.cfg = S.cfg;
    if (!SKIPCOLL['govs'] && JSON.stringify(S.govs || null) !== MB.govs) meta.govs = S.govs;
    if (!SKIPCOLL['ids'] && JSON.stringify(S._id || null) !== MB.ids) meta.ids = S._id;
    if (!Object.keys(ops).length && !Object.keys(del).length && !Object.keys(meta).length) return null;
    var out = { saveId: uid(), ops: ops, del: del, newIds: newIds, meta: meta, baseVersion: VER };
    if (wantNos.length) out.wantNos = wantNos;
    if (Object.keys(bases).length) out.bases = bases;
    if (Object.keys(patches).length) out.patches = patches;
    /* 0.36.414: كلمة سر المعتمد لا تُخزَّن في الحركة — تُبعت مع طلب الحفظ نفسه.
       السبب: الخادم لا يرسل بصمات كلمات السر إلى الأجهزة، فالجهاز لا يقدر يتحقق من كلمة سر حساب آخر. */
    try {
      var _apw = window.__nhApw;
      if (_apw && _apw.u && _apw.p) {
        var _needApw = false, _mv = ops.moves || [];
        for (var _mi = 0; _mi < _mv.length; _mi++) if (String(_mv[_mi].appr || '') === String(_apw.u)) { _needApw = true; break; }
        if (_needApw) out.apw = { u: String(_apw.u), p: String(_apw.p) };
      }
    } catch (e) { }
    return out;
  }

  function busyUI() {
    var ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
    if (document.querySelector('.swal2-container,.nh-gate')) return true;
    return false;
  }
  /* 0.36.87: لو الخادم فتح قاعدة فاضية ويوجد فيه قاعدة تانية فيها بيانات — تحذير أحمر ثابت فوق الشاشة */
  function showDbWarn(w) {
    var el = document.getElementById('nh-dbwarn');
    if (!w) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'nh-dbwarn'; el.className = 'noprint';
      el.style.cssText = 'position:sticky;top:0;z-index:9999;background:#B42318;color:#fff;padding:10px 14px;text-align:center;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.25)';
      document.body.insertBefore(el, document.body.firstChild);
    }
    /* 0.36.146: غير المدير بيشوف رسالة عامة فقط — لا يوجد مسارات ولا أحجام قواعد */
    if (w.msg && !w.others && !w.expected) { el.innerHTML = '<span dir=rtl>' + w.msg + '</span>'; return; }
    var others = (w.others || []).map(function (o) { return o.file + ' — ' + o.rows + ' سجل'; }).join(' · ');
    var head = (w.kind === 'after-update')
      ? '⚠ بعد التحديث البرنامج فتح قاعدة بيانات فاضية — كان متوقع ' + ((w.expected && w.expected.rows) || 0) + ' سجل.'
      : '⚠ البرنامج يعمل على قاعدة بيانات فاضية.';
    el.innerHTML = '<span dir=rtl>' + head
      + (others ? '<br><small>فيه قاعدة بيانات تانية فيها بيانات: ' + others + '</small>' : '')
      + '<br><small>متسجلش أي بيانات جديدة قبل ما تراجع. الانسحاب: زر «رجوع للنسخة السابقة» في الإعدادات، أو استعادة ملف nahhas.db من نسخة احتياطية.</small></span>';
  }
  function safeRender() {
    if (typeof window.render === 'function' && !document.hidden && !busyUI()) { try { window.render(); } catch (e) { console.warn(e); } }
  }

  /* ---------- مقارنة تفصيلية بين نسختي ونسخة الخادم ---------- */
  var FLBL = { name: 'الاسم', no: 'الرقم', patient: 'المريض', date: 'التاريخ', amt: 'المبلغ', paid: 'المدفوع',
    price: 'السعر', qty: 'الكمية', net: 'الصافي', desc: 'البيان', kind: 'النوع', notes: 'ملاحظات', total: 'الإجمالي',
    disc: 'الخصم', vat: 'الضريبة', payer: 'الجهة', compShare: 'حصة التأمين', items: 'البنود', bed: 'السرير',
    status: 'الحالة', by: 'بواسطة', month: 'الشهر', method: 'طريقة الدفع', ref: 'المرجع', reason: 'السبب',
    updated_at: 'آخر تحديث', updatedAt: 'آخر تحديث', at: 'الوقت', sec: 'الثانية', section: 'الشاشة', detail: 'التفاصيل',
    invId: 'الفاتورة', uses: 'الاستخدام', canceled: 'ملغي', op: 'العملية', val: 'القيمة', act: 'الإجراء', user: 'المستخدم' };
  var FHIDE = { rev: 1, updatedAt: 1, updatedBy: 1, updated_at: 1, sec: 1, _del: 1 };
  /* 0.36.119: المقارنة بتتجاهل حقول الحفظ — من غير كذلك السجل التي ما تغيّرش كان بيترسل كل حفظة
     ورقم rev بتاعه بيزيد، فبتحصل تعارضات وهمية وحلقة حفظ مستمرة */
  /* 0.36.411: uuid مفتاح تعريفي بترعاه المزامنة — مايدخلش في مقارنة «السجل اتغيّر» وإلا أي سجل أنشأه المستخدم محليًا يفضل «متغيّر» للأبد ومايقبلش تحديث الخادم (هذا كان سبب إن الطلب يفضل «مطلوب» عند الدكتور بعد ما التحاليل تخلص) */
  var BOOK = { rev: 1, uuid: 1, updatedAt: 1, updatedBy: 1, updated_at: 1, _base: 1 };
  function norm(o) { try { var c = {}; Object.keys(o || {}).forEach(function (k) { if (!BOOK[k]) c[k] = o[k]; }); return JSON.stringify(c); } catch (e) { return JSON.stringify(o); } }
  function normJ(j) { try { return norm(JSON.parse(j)); } catch (e) { return String(j); } }
  function esc2(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sval(v) {
    if (v == null) return '';
    if (Array.isArray(v)) {
      if (v.length && v[0] && typeof v[0] === 'object' && ('price' in v[0] || 'name' in v[0])) {
        var t = v.slice(0, 6).map(function (x) { return (x.name || '') + ' ' + (x.price != null ? x.price : '') + ((x.qty && +x.qty !== 1) ? ' × ' + x.qty : ''); }).join(' · ');
        if (v.length > 6) t += ' … +' + (v.length - 6);
        return t;
      }
    }
    if (typeof v === 'object') { try { v = JSON.stringify(v); } catch (e) { v = String(v); } }
    v = String(v); return v.length > 90 ? v.slice(0, 90) + '…' : v;
  }
  /* 0.36.389: سجل التدقيق (وغيره من سجلات الإضافة-فقط) ما بيعملش تعارض ولا يتوقف حفظ بيانات حد */
  var APPEND_ONLY = { audit: 1, msgs: 1, instrs: 1 };
  var COLL_AR = { patients: 'ملف المريض', invoices: 'الفاتورة', pays: 'الدفعة', refunds: 'المرتجع', expenses: 'المصروف',
    moves: 'الحركة', closings: 'إقفال اليوم', supPays: 'دفعة المورد', claims: 'المطالبة', compPays: 'دفعة الشركة',
    jrnl: 'القيد', charges: 'التحميل', poRecvs: 'استلام أمر الشراء', purchases: 'المشتريات', banks: 'البنك',
    payrolls: 'المرتبات', appointments: 'الحجز', beds: 'السرير', drugs: 'الدواء', users: 'المستخدم',
    labs: 'التحليل', rads: 'الأشعة', ops: 'العملية', admits: 'التنويم', doctors: 'الطبيب', clinics: 'العيادة',
    suppliers: 'المورد', shifts: 'الوردية', pats: 'ملف المريض' };
  function recLabel(c) {
    var ar = COLL_AR[c.coll] || 'السجل';
    var r = c.rec || null;
    if (!r) { try { r = ((S && S[c.coll]) || []).filter(function (x) { return +x.id === +c.id; })[0] || null; } catch (e) { r = null; } }
    var nm = '';
    if (r) nm = String(r.name || r.pname || r.patientName || r.no || r.code || r.title || '').trim();
    return ar + (nm ? ' — ' + nm : (c.id ? ' — رقم ' + c.id : ''));
  }
  function diffTable(c) {
    var local = ((S && S[c.coll]) || []).filter(function (r) { return +r.id === +c.id; })[0];
    var theirs = c.rec;
    if (!local || !theirs) return '';
    var keys = [];
    Object.keys(theirs).forEach(function (k) { if (!FHIDE[k]) keys.push(k); });
    Object.keys(local).forEach(function (k) { if (!FHIDE[k] && keys.indexOf(k) < 0) keys.push(k); });
    var rows = '';
    keys.forEach(function (k) {
      var a = sval(local[k]), b = sval(theirs[k]);
      if (a === b) return;
      rows += '<tr><td style="padding:3px 6px;border-bottom:1px solid #eee;font-weight:700;white-space:nowrap">' + esc2(FLBL[k] || k)
        + '</td><td dir=auto style="padding:3px 6px;border-bottom:1px solid #eee;background:#eef7ee;word-break:break-word">' + esc2(a)
        + '</td><td dir=auto style="padding:3px 6px;border-bottom:1px solid #eee;background:#fdf0f0;word-break:break-word">' + esc2(b) + '</td></tr>';
    });
    if (!rows) rows = '<tr><td colspan=3 style="padding:4px">القيم متطابقة — الفرق فقط في وقت الحفظ</td></tr>';
    return '<div style="margin:6px 0"><b>' + esc2(recLabel(c))
      + (c.label ? ' — ' + esc2(c.label) : '') + '</b>'
      + '<table dir=rtl style="width:100%;border-collapse:collapse;font-size:12px;margin-top:3px">'
      + '<tr><th style="padding:3px 6px;border-bottom:1px solid #ccc">الحقل</th>'
      + '<th style="padding:3px 6px;border-bottom:1px solid #ccc">نسختي</th>'
      + '<th style="padding:3px 6px;border-bottom:1px solid #ccc">نسختهم</th></tr>' + rows + '</table>'
      + (c.by ? '<small>آخر تعديل عندهم: ' + esc2(c.by) + (c.at ? ' · ' + esc2(c.at) : '') + '</small>' : '')
      + '</div>';
  }
  /* 0.36.84: خُذ نسخة الخادم للسجل المتعارض — الشاشة تعرض الحقيقة غير التعديل المرفوض */
  function takeTheirs(c) {
    if (!c || !c.rec || !S) return;
    var arr = S[c.coll] || [], i;
    for (i = 0; i < arr.length; i++) if (+arr[i].id === +c.id) { arr[i] = JSON.parse(JSON.stringify(c.rec)); break; }
    var b = BASE.get(c.coll) || new Map();
    b.set(+c.id, JSON.stringify(c.rec)); BASE.set(c.coll, b);
  }
  /* ---------- الحفظ ---------- */
  function flush(ms) {
    clearTimeout(saveT);
    saveT = setTimeout(doFlush, ms == null ? 120 : ms);
  }
  async function doFlush() {
    if (sending || !S) return;
    if (!frozen) frozen = buildPayload();
    if (!frozen) { if (mode !== 'ok') okBar(); return; }
    sending = true;
    setBar('work', 'يُحفظ على الخادم…');
    var p = frozen;
    try {
      var r = await req('/api/save', { method: 'POST', body: JSON.stringify(p) });
      frozen = null; sending = false; failN = 0; NEEDSAVE = false;
      try { if (window.__nhApw && r && r.rejected && r.rejected.length) { } else { window.__nhApw = null; } } catch (e) { }
      applyAcked(p);
      try { fillPool(); } catch (e) { }
      VER = +r.version || VER;
      /* 0.36.130: لو الخادم خطّى كوليكشنز غير من حق المستخدم، بنقوله — والباقي يُحفظ عادي */
      /* 0.36.130: كوليكشنز غير من حق المستخدم بتتخطى بصمت (بيانات داخلية مثل الحسابات والبنوك)
         — الحفظ بيكمل عادي، والمنع الحقيقي للأفعال الحساسة يرجع 403 برسالة واضحة. */
      if (r.skipped && r.skipped.length) {
        try { console.warn('skipped (not permitted): ' + r.skipped.join(', ')); } catch (e) { }
        /* 0.36.411: ما نبعتهاش تاني — وإلا الحفظ يفضل معلّق والسحب يتوقف */
        r.skipped.forEach(function (c) {
          SKIPCOLL[c] = 1;
          if (c === 'cfg' || c === 'govs' || c === 'ids') { try { MB[c === 'ids' ? 'ids' : c] = JSON.stringify(S[c === 'ids' ? '_id' : c] || null); } catch (e) { } }
        });
        try { if (typeof render === 'function') setTimeout(function () { try { render(); } catch (e) { } }, 60); } catch (e) { }
      }
      /* 0.36.411: سطور رفضها الخادم (صرف بلا شاهد/معتمد مثلًا) — تُزال من الحالة والأساس،
         ويظهر سببها للمستخدم. الحركة ما بتتسجلش أصلًا، والعميل ما بيبطلش يرسل المجموعة. */
      if (r.rejected && r.rejected.length) {
        try {
          r.rejected.forEach(function (rj) {
            var coll = String(rj.coll || ''), id = +rj.id;
            if (S && S[coll]) S[coll] = S[coll].filter(function (x) { return +x.id !== id; });
            var bm = BASE.get(coll); if (bm) bm.delete(id);
            var sb = SBASE.get(coll); if (sb) sb.delete(id);
            if (typeof toast === 'function') toast(rj.msg || 'لم يُسجَّل: ' + (rj.why || ''), 'لم يُحفظ');
          });
        } catch (e) { }
        try { if (typeof render === 'function') setTimeout(function () { try { render(); } catch (e) { } }, 60); } catch (e) { }
      }
      /* 0.36.143: أرقام المستندات التي الخادم دّاها — بتتثبت محليًا وتتشال علامة الانتظار */
      if (r.nos && r.nos.length) {
        r.nos.forEach(function (a) {
          var row = (S[a.coll] || []).filter(function (x) { return +x.id === +a.id; })[0];
          if (row) { row.no = a.no; try { delete row._wn; } catch (e) { } }
        });
        if (typeof render === 'function') { try { render(); } catch (e) { } }
      }
      if (r.fixed && r.fixed.length) {
        r.fixed.forEach(function (f) {
          var inv = (S.invoices || []).filter(function (v) { return +v.id === +f.id; })[0];
          if (inv) inv.no = f.no;
        });
        if (typeof toast === 'function') toast('رقم فاتورة كان مستخدم على جهاز تاني — سُجّل برقم ' + r.fixed[0].no);
      }
      /* 0.36.195: الخادم دمج حقول تانية — بناخد نسخته للسجلات المدمجة */
      /* 0.36.196: الخادم بيرجّع كل سطر كُتب (merged) لأن نتبنى نسخته — التوست فقط لما دمج حصل فعلًا */
      if (r.merged && r.merged.length) {
        var _didMerge = false;
        r.merged.forEach(function (m) {
          var arr = S[m.coll] || [];
          for (var i = 0; i < arr.length; i++) if (+arr[i].id === +m.id) { arr[i] = m.row; break; }
          var bb = BASE.get(m.coll); if (bb) bb.set(+m.id, JSON.stringify(m.row));
          var sbb = SBASE.get(m.coll); if (!sbb) { sbb = new Map(); SBASE.set(m.coll, sbb); } sbb.set(+m.id, JSON.stringify(m.row));
          if (m.merged) _didMerge = true;
        });
        if (_didMerge && typeof toast === 'function') toast('حد تاني كان بيعدل نفس السجل — اتدمجت تعديلاتكم');
        safeRender();
      }
      var again = buildPayload();
      if (again) { okBar(); setBar('work', 'يُحفظ على الخادم…'); frozen = again; sending = false; doFlush(); return; }
      okBar();
      // لو جهاز تاني حفظ في نفس الوقت
      req('/api/version').then(function (v) { if (+v.version > VER) pollNow(); }).catch(function () {});
    } catch (e) {
      sending = false; NEEDSAVE = true;   /* 0.36.388: فشل الحفظ = الشغل لم يزل مش محفوظ */
      /* 0.36.388: جلسة باطلة (تبديل قاعدة أو انتهاء صلاحية) = فشل حفظ معلن، مش سكوت */
      if (e && e.status === 401) {
        window.nhSessionExpired = true;
        setBar('bad', 'انتهت الجلسة — سجّل الدخول من جديد. الشغل الموجود في الشاشة محفوظ على هذا الجهاز.', 'login');
        try { if (typeof toast === 'function') toast('انتهت الجلسة — سجّل الدخول من جديد'); } catch (e2) { }
        return;
      }
      /* 0.36.171: رفض من حماية التزامن (مخزون/حجز) — رسالة واضحة + سحب الحقيقة من الخادم */
      if (e.status === 409 && e.body && e.body.guard) {
        /* 0.36.390: رفض الحارس ما يسكتش — الشغل يفضل معلّم «مش محفوظ» والشريط الأحمر ما يتمسحش
           غير بعد حفظ ناجح فعلي، وإلا الموظف بيكمّل وهو فاكر إنه بيحفظ. */
        frozen = null; NEEDSAVE = true;
        var _gm = e.body.error || 'العملية اترفضت — حد تاني سبقك';
        /* 0.36.196: إقفال مكرر — بنشيل الإقفالة المحلية المكررة لأن ما نفضلش نحاول نحفظها */
        if (e.body.guard === 'closing' && e.body.closing && S && S.closings) {
          try {
            S.closings = S.closings.filter(function (c) {
              if (!c || c.canceled) return true;
              if (String(c.date || '').slice(0, 10) !== String(e.body.closing.date)) return true;
              return String(c.scope || 'day') !== String(e.body.closing.scope);
            });
          } catch (err) { }
        }
        setBar('bad', _gm);
        if (typeof toast === 'function') toast(_gm);
        pull(false).then(function () { safeRender(); }).catch(function () { });
        return;
      }
      if (e.status === 409) {
        var _b = e.body || {};
        var _cf = (_b.conflicts || []).filter(function (c) { return !APPEND_ONLY[c.coll]; });
        /* 0.36.389: لو كل «التعارضات» سطور إضافة-فقط (تدقيق) — لا يوجد تعارض للمستخدم: أعد الإرسال بعد ما نسيبها تعدي */
        if (!_cf.length && (_b.conflicts || []).length) {
          var _pa = frozen;
          if (_pa) { _pa._auto = 1; (_b.conflicts || []).forEach(function (c) { if (_pa.bases) { try { delete _pa.bases[c.coll + '|' + c.id]; } catch (e3) { } } }); }
          frozen = _pa; sending = false; doFlush(); return;
        }
        /* 0.36.216: قبل أي رسالة — لو هذا أول رفض، اسحب أحدث نسخة وحاول تاني مرة واحدة بصمت */
        if (!_b.hard && !(e.body && e.body.boot && BOOT && e.body.boot !== BOOT)) {
          var _p0 = frozen;
          if (_p0 && !_p0._auto) {
            _p0._auto = 1;
            _cf.forEach(function (c) {
              var inOps = ((_p0.ops && _p0.ops[c.coll]) || []).filter(function (r) { return +r.id === +c.id; })[0];
              if (inOps) { inOps.rev = (+c.theirs || 0) + 1; try { delete inOps._base; } catch (e2) { } }
              if (_p0.bases) { try { delete _p0.bases[c.coll + '|' + c.id]; } catch (e2) { } }
            });
            frozen = _p0; sending = false;
            pull(true).then(function () { doFlush(); }).catch(function () { doFlush(); });
            return;
          }
        }
        if (_b.hard) {
          /* 0.36.388: ممنوع السكوت — الشغل يفضل معلّم «مش محفوظ» والشريط أحمر إلى أن يوصل الخادم */
          frozen = null; NEEDSAVE = true;
          var _txt = _cf.slice(0, 5).map(function (c) {
            return recLabel(c) + (c.by ? ' — آخر تعديل: ' + c.by + (c.at ? ' · ' + c.at : '') : '');
          }).join('\n');
          var _det = _cf.filter(function (c) { return c.coll !== 'audit'; }).slice(0, 6).map(diffTable).join('');
          _cf.forEach(takeTheirs);
          pull(false).then(function () {
            safeRender();
            setBar('bad', 'حركة مالية متعارضة — اترفضت بالكامل.\n' + _txt);
            if (window.Swal) Swal.fire({
              title: 'هذا السجل عُدّل من جهاز آخر',
              html: '<div dir=rtl>البيانات اتحدّثت من الخادم.<br><b>حمّل أحدث نسخة وابدأ الحركة تاني</b> — دون إغلاق البرنامج.</div>'
                + '<details style="margin-top:8px;text-align:right"><summary>التفاصيل</summary>' + _det + '<small dir=rtl style="white-space:pre-wrap">' + _txt + '</small></details>',
              icon: 'info', confirmButtonText: 'حمّل أحدث نسخة وأكمل'
            }).then(function () { pull(true).then(function () { safeRender(); if (typeof toast === 'function') toast('البيانات محدّثة — ابدأ الحركة تاني');
              setTimeout(function () { try { if (buildPayload()) flush(600); } catch (e) { } }, 700); }); });
          });
          return;
        }
        /* تعارض عادي: مقارنة وقرار */
        var _p = frozen; frozen = null;
        var _lines = _cf.slice(0, 6).map(function (c) {
          return recLabel(c) + (c.by ? ' — عدّله: ' + c.by : '') + (c.at ? ' · ' + c.at : '');
        }).join('\n');
        var _mine = function () {
          var req2 = [];
          _cf.forEach(function (c) {
            var coll = c.coll, id = +c.id;
            var inOps = ((_p && _p.ops && _p.ops[coll]) || []).filter(function (r) { return +r.id === id; })[0];
            if (inOps) {
              inOps.rev = (+c.theirs || 0) + 1;
              try { delete inOps._base; } catch (e) { }
              /* 0.36.195: «استخدم نسختي» = لا يوجد دمج — بنمسح الأساس لأن الخادم ياخد نسختنا مثل ما هي */
              if (_p.bases) { try { delete _p.bases[coll + '|' + id]; } catch (e) { } }
              req2.push(coll + ':' + id);
            }
          });
          if (!req2.length) { setBar('bad', 'لا أستطيع أفرض نسختك — حدّث الصفحة وجرب تاني'); return; }
          frozen = _p; sending = false; doFlush();
        };
        var _det2 = _cf.filter(function (c) { return c.coll !== 'audit'; }).slice(0, 6).map(diffTable).join('');
        /* 0.36.195: لو نفس الحقل تغيّر من الاتنين — مقارنة حقل بحقل */
        var _fld = '';
        _cf.forEach(function (c) {
          if (!c.fields || !c.fields.length) return;
          _fld += '<table dir=rtl style="width:100%;border-collapse:collapse;margin:6px 0;font-size:12px">'
            + '<tr><th style="border:1px solid #ddd;padding:4px">الحقل</th><th style="border:1px solid #ddd;padding:4px">عندك</th><th style="border:1px solid #ddd;padding:4px">عندهم</th></tr>';
          c.fields.forEach(function (k) {
            var mv = '', tv = '';
            (c.mineVals || []).forEach(function (x) { if (x.k === k) mv = x.v; });
            (c.theirVals || []).forEach(function (x) { if (x.k === k) tv = x.v; });
            /* 0.36.196: الحقول التي القيمة فيها متطابقة غير تعارض — متتعرضش */
            if (JSON.stringify(mv == null ? null : mv) === JSON.stringify(tv == null ? null : tv)) return;
            _fld += '<tr><td style="border:1px solid #ddd;padding:4px">' + k + '</td>'
              + '<td style="border:1px solid #ddd;padding:4px">' + String(mv == null ? '—' : mv) + '</td>'
              + '<td style="border:1px solid #ddd;padding:4px">' + String(tv == null ? '—' : tv) + '</td></tr>';
          });
          _fld += '</table>';
        });
        var _theirs = function () { _cf.forEach(takeTheirs); pull(false).then(function () { safeRender(); setBar('ok', 'اتاخدت نسخة الخادم — راجع الشاشة قبل أي تعديل جديد'); }); };
        if (window.Swal) {
          Swal.fire({ title: 'تعارض: السجل عُدّل من جهاز آخر',
            html: '<div dir=rtl>حد تاني عدّل نفس الملف بعد ما فتحته. الحقول التي تغيّرت في الاتنين:</div>' + (_fld || _det2)
              + (_fld ? '' : '<small dir=rtl style="white-space:pre-wrap">' + _lines + '</small>'),
            width: 720,
            icon: 'warning', showCancelButton: true, confirmButtonText: 'استخدم نسختي', cancelButtonText: 'استخدم نسختهم' })
            .then(function (r) { if (r.isConfirmed) _mine(); else _theirs(); });
        } else { _mine(); }
        return;
      }
      if (e.status === 401) {
        frozen = null;
        setBar('bad', 'الجلسة انتهت — سجّل دخول تاني');
        return;
      }
      if (e.status === 403) {
        /* 0.34.0: ممنوع تعديل — لا يوجد فايدة من إعادة المحاولة، والرسالة يجب أن تكون واضحة */
        frozen = null;
        var m403 = (e.body && (e.body.error || e.body.msg)) || e.message || '';
        setBar('bad', 'ليست لديك صلاحية التعديل البيانات هذه — ' + m403);
        if (typeof toast === 'function') toast('ليست لديك صلاحية التعديل: ' + m403);
        return;
      }
      failN++;
      setBar('bad', 'لا يوجد اتصال بالخادم — ما كتبته لم يُحفظ بعد');
      clearTimeout(retryT);
      retryT = setTimeout(function () { doFlush(); }, Math.min(15000, 1500 * Math.pow(2, Math.min(failN, 4))));
    }
  }
  function hasPending() {
    /* 0.36.118: من غير جلسة مسجّلة لا يوجد شغل «في الانتظار يتحفظ» — كان بينبّه غلط على شاشة الدخول */
    if (!TOKEN) return false;
    if (sending || frozen) return true;
    try { return !!buildPayload(); } catch (e) { return false; }
  }
  window.nhSaving = function () { return !!sending; };
  /* 0.36.411: المجموعات المسموح بكتابتها لهذا المستخدم — null = كل شيء (مدير/مطور) */
  window.nhWritable = function () { try { return WRITABLE === undefined ? undefined : WRITABLE; } catch (e) { return undefined; } };
  /* 0.36.411: تشخيص — ما التي «في الانتظار يتحفظ» بالظبط (اسم المجموعة وعدد السجلات) */
  /* 0.36.411: تشخيص — فرق سجل محلي عن «الأساس» (ما التي مخلي السجل «متغيّر» في نظر المزامنة) */
  window.__nhRowDiff = function (coll, id) {
    try {
      var b = BASE.get(coll); var baseJ = b ? b.get(+id) : null;
      var loc = (S && S[coll] || []).filter(function (r) { return +r.id === +id; })[0];
      if (!loc) return { found: false };
      var bj = null; try { bj = baseJ ? JSON.parse(baseJ) : null; } catch (e) { }
      var keys = {};
      var all = {};
      Object.keys(bj || {}).forEach(function (k) { all[k] = 1; });
      Object.keys(loc || {}).forEach(function (k) { all[k] = 1; });
      Object.keys(all).forEach(function (k) {
        var x = bj ? bj[k] : undefined, y = loc[k];
        if (JSON.stringify(x) !== JSON.stringify(y)) keys[k] = [x === undefined ? null : x, y === undefined ? null : y];
      });
      return { found: true, hasBase: !!baseJ, diff: keys };
    } catch (e) { return { err: String(e && e.message) }; }
  };
  /* 0.36.411: تشخيص — كل السجلات التي المزامنة شايفاها «متغيّرة» عن الأساس، مجموعة بمجموعة */
  window.__nhDirtyColls = function () {
    var out = {};
    try {
      colls().forEach(function (c) {
        var b = BASE.get(c) || new Map();
        var loc = new Map(); (S[c] || []).forEach(function (r) { loc.set(+r.id, r); });
        var d = [];
        loc.forEach(function (r, id) { if (normJ(b.get(id)) !== norm(r)) d.push(id); });
        if (d.length) out[c] = d.slice(0, 8);
      });
    } catch (e) { out._err = String(e && e.message); }
    return out;
  };
  window.__nhDirty = function () {
    try {
      var p = buildPayload();
      if (!p) return { pending: false, sending: sending, frozen: !!frozen };
      var out = {};
      Object.keys(p.ops || {}).forEach(function (k) { out[k] = (p.ops[k] || []).length; });
      Object.keys(p.del || {}).forEach(function (k) { out['-' + k] = (p.del[k] || []).length; });
      if (p.meta && Object.keys(p.meta).length) out.meta = Object.keys(p.meta).join(',');
      return { pending: true, sending: sending, frozen: !!frozen, ops: out };
    } catch (e) { return { err: String(e && e.message) }; }
  };

  /* ---------- السحب من الخادم ---------- */
  function mergeRemote(remote) {
    Object.keys(remote || {}).forEach(function (k) { SEEN[k] = 1; });
    if (!S) { S = remote; BASE_PENDING = remote; return true; }
    /* 0.36.216: لا يوجد أي تعديل محلي بعد (لا يوجد أساس ولا حفظ معلّق) → ناخد بيانات الخادم مثل ما هي
       من غير ما نبني «الأساس» (JSON لكل سجل) — هذا كان يضيف ثانيتين على كل سحب قبل أول حفظ */
    if (!BASE.size && !frozen && !sending) { S = remote; BASE_PENDING = remote; try { checkUnsynced(); } catch (e) { } return true; }
    var changed = false;
    colls().forEach(function (c) {
      var b = BASE.get(c) || new Map();
      var local = new Map();
      (S[c] || []).forEach(function (r) { local.set(+r.id, r); });
      var dirty = new Set();
      local.forEach(function (r, id) { if (normJ(b.get(id)) !== norm(r)) dirty.add(id); });
      var rem = remote[c] || [];
      var remIds = new Set(rem.map(function (r) { return +r.id; }));
      var out = [];
      rem.forEach(function (r) {
        var id = +r.id;
        if (dirty.has(id)) { out.push(local.get(id)); changed = true; }
        else {
          var old = local.get(id);
          if (!old || norm(old) !== norm(r)) changed = true;
          out.push(r);
        }
      });
      local.forEach(function (r, id) { if (!remIds.has(id) && dirty.has(id)) { out.push(r); changed = true; } });
      S[c] = out;
    });
    /* 0.7.5 soft delete: after a pull keep tombstones out of the live arrays */
    if (!S._del || typeof S._del !== 'object') S._del = {};
    colls().forEach(function (c) {
      var live = [], dead = [];
      (S[c] || []).forEach(function (r) { (r && r.deleted) ? dead.push(r) : live.push(r); });
      S[c] = live; S._del[c] = dead;
    });
    if (remote.cfg && JSON.stringify(S.cfg || null) !== MB.cfg) { if (JSON.stringify(S.cfg) !== JSON.stringify(remote.cfg)) changed = true; S.cfg = remote.cfg; }
    if (remote.govs && JSON.stringify(S.govs || null) !== MB.govs) { S.govs = remote.govs; changed = true; }
    if (remote._id && JSON.stringify(S._id || null) !== MB.ids) { S._id = remote._id; changed = true; }
    setBase(remote);
    checkUnsynced();
    try { window.__snapReset && window.__snapReset(); } catch (e) { }
    return changed;
  }
  /* 0.36.196: أي مجموعة فيها بيانات وغير داخلة في المزامنة — الشريط ما يقولش «محفوظ» عليها */
  function checkUnsynced() {
    try {
      if (!S) return;
      var known = {};
      colls().forEach(function (c) { known[c] = 1; });
      var bad = Object.keys(S).filter(function (k) {
        return !known[k] && k.charAt(0) !== '_' && k !== 'cfg' && k !== 'govs' && k !== 'users' && Array.isArray(S[k]) && S[k].length;
      });
      if (bad.length) setBar('bad', 'بيانات لا تُحفظ على الخادم: ' + bad.join(' · '));
      return bad;
    } catch (e) { return []; }
  }

  /* 0.36.411: تنظيف المجموعات غير القابلة للكتابة (حالة + أساس + حذف مؤجل) */
  function pruneReadonly() {
    try {
      var w = WRITABLE;
      if (w === undefined || w === null || !S) return false;
      var ch = false;
      colls().forEach(function (c) {
        if (w.indexOf(c) >= 0) return;
        if ((S[c] || []).length) { S[c] = []; ch = true; }
        if (BASE && BASE.has && BASE.has(c)) { BASE.delete(c); ch = true; }
        if (S._del && S._del[c]) { delete S._del[c]; ch = true; }
      });
      return ch;
    } catch (e) { return false; }
  }
  async function pull(full) {
    try {
      var r = await req('/api/state');
      VER = +r.version || 0;
      if (r.lan && r.lan.length) LAN = r.lan;
      if (+r.port) SPORT = +r.port;
      WRITABLE = (r.writable === undefined) ? undefined : r.writable;
      var changed = mergeRemote(r.state);
      /* 0.36.411: أي مجموعة مش من حق المستخدم يكتبها تُزال من الحالة المحلية **ومن الأساس** —
         كانت البيانات المرجعية المزروعة محليًا (عيادات/أقسام/محافظات/أسرّة) تفضل «معلّقة حفظ» للأبد
         فتوقف السحب من الخادم تمامًا. */
      try { if (pruneReadonly()) changed = true; } catch (e) { }
      LOADED = true;
      STATE_OK = true;
      try { window.__idxReset && window.__idxReset(); } catch (e) { }
      try { window.__snapReset && window.__snapReset(); } catch (e) { }
      if (changed && full !== false) safeRender();
      if (changed && full === 'poll') {
        setBar('work', 'فيه تحديث جديد من جهاز تاني — اتحدّث على الشاشة');
        if (typeof toast === 'function') toast('فيه تحديث جديد من جهاز تاني');
      }
      noteOk();
      if (mode === 'bad') okBar();
      return true;
    } catch (e) {
      if (e.status === 401) { setBar('bad', 'الجلسة انتهت — سجّل دخول تاني'); return false; }
      noteFail(e);
      return false;
    }
  }
  var BOOT = '';   /* 0.36.216: هوية تشغيل الخادم الحالية */
  /* 0.36.434: الشريط الأحمر كان يظهر من أول محاولة فاشلة — نصف ثانية تعطّل أو تبويب نائم يكفي.
     الأحمر لا يظهر إلا بعد ٣ إخفاقات متتالية، وما بينها حالة هادئة، وأي نجاح يرجّعه فورًا. */
  var FAILS = 0, FAIL_T = 0;
  function noteOk() {
    FAILS = 0;
    try { if (FAIL_T) { clearTimeout(FAIL_T); FAIL_T = 0; } } catch (e) { }
  }
  function noteFail(e) {
    FAILS++;
    var st = e && e.status;
    var serverErr = st && st >= 400 && st !== 0;   /* الخادم ردّ بخطأ — هذا ليس انقطاع اتصال */
    if (serverErr && st !== 502 && st !== 503 && st !== 504) {
      setBar('bad', 'الخادم ردّ بخطأ (' + st + ') — العملية لم تُنفَّذ' + (hasPending() ? ' — ما كتبته لم يُحفظ بعد' : ''));
      return;
    }
    if (FAILS < 3) {
      /* محاولة أو اثنتان: لا إنذار — نقول بهدوء إننا نحاول */
      if (hasPending()) setBar('work', 'جارٍ إعادة المحاولة… (ما كتبته لم يُحفظ بعد)');
      else if (mode === 'bad') { /* لا نرفع إنذارًا جديدًا */ }
      else setBar('work', 'جارٍ إعادة المحاولة…');
      return;
    }
    setBar('bad', 'لا يوجد اتصال بالخادم' + (hasPending() ? ' — ما كتبته لم يُحفظ بعد' : ''));
  }
  function pollNow() { pull(true); }
  /* 0.36.195: رجوع التركيز للشاشة = سحب فوري، ومنبّه واضح لو فيه تحديث جديد */
  try {
    window.addEventListener('focus', function () { if (!sending && !frozen) pull(true); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !sending && !frozen) pull(true); });
  } catch (e) { }
  function startPoll() {
    clearInterval(pollT);
    pollT = setInterval(async function () {
      if (document.hidden || sending || frozen) return;
      try {
        var v = await req('/api/version', { timeout: 8000 });
        /* 0.36.216: الخادم اتعاد تشغيله؟ سحب صامت للبيانات قبل أي حفظ — غير شاشة تعارض */
        if (v && v.boot) {
          if (!BOOT) BOOT = v.boot;
          else if (BOOT !== v.boot) {
            BOOT = v.boot;
            await pull(true);
            if (typeof toast === 'function') toast('الخادم اتعاد تشغيله — البيانات اتحدثت');
            if (!sending && !frozen) safeRender();
          }
        }
        noteOk();
        if (+v.version > VER) await pull('poll');
        else if (mode === 'bad') { okBar(); if (hasPending()) doFlush(); }
      } catch (e) {
        var _st = e && e.status;
        var _logged = false; try { _logged = !!(typeof curUser === 'function' && curUser()); } catch (x) {}
        if (_st === 401 || _st === 403 || !_logged) { hideBar(); return; }   /* غير مسجل دخول ≠ الخادم وقع */
        noteFail(e);
      }
    }, 2000);
  }

  /* ---------- شاشة لا يوجد اتصال ---------- */
  function offlineScreen(msg) {
    css();
    document.body.innerHTML = '<div class="nh-gate"><h2>لا يوجد اتصال بالخادم</h2>' +
      '<p>البرنامج بيقرا ويكتب على الخادم، فلا يفتح من غير اتصال — ولا يوجد نسخة على الجهاز لأن البيانات ما تتفرقش.</p>' +
      '<p>اتأكد إن جهاز الخادم يعمل، وإن هذا الجهاز على نفس شبكة المستشفى.<br>العنوان: <code>' + (location.origin || '') + '</code></p>' +
      '<p style="font-size:13px;opacity:.85">لو الخادم على جهاز المستشفى ولا يعمل: افتح البرنامج من <code>start.cmd</code>، أو فعّل «التشغيل التلقائي مع ويندوز» من الإعدادات مرة واحدة لأن يقوم لوحده كل مرة.</p>' +
      '<p style="opacity:.7;font-weight:600">' + (msg || '') + '</p>' +
      '<button onclick="location.reload()">حاول تاني</button></div>';
  }

  /* ---------- الواجهة التي البرنامج بيستخدمها ---------- */
  var NH = window.NH = {
    state: function () { return S; },
    bootId: function () { return BOOT; },   /* 0.36.216: هوية تشغيل الخادم — للتشخيص والاختبار */
    dataVer: function () { return VER; },    /* 0.36.216: نسخة البيانات — كاش أرقام الرئيسية */
    init: function (s) { S = s; if (!BASE.size) setBase({}); },
    users: function () { return USERS; },
    session: function () { try { return JSON.parse(localStorage.getItem(SKEY)); } catch (e) { return null; } },
    setSession: function (u) { localStorage.setItem(SKEY, JSON.stringify({ u: u, t: Date.now() })); },
    clearSession: function () {
      localStorage.removeItem(SKEY); localStorage.removeItem(TK); TOKEN = '';
      /* 0.34.0: نمسح بيانات الجلسة السابقة من الذاكرة — المستخدم الجديد يبدأ من الخادم */
      S = null; BASE = new Map(); BASE_PENDING = null; SEEN = {}; VER = 0; frozen = null;
      MB = { cfg: 'null', govs: 'null', ids: 'null' };
      req('/api/logout', { method: 'POST' }).catch(function () {});
    },
    slot: function () { return SLOT; },
    needSetup: function () { return NEEDSETUP; },
    /* 0.36.96: خانة إنشاء حساب المطور — الخادم هو التي بيقول هل مسموح (loopback + لا يوجد حساب مطور) */
    devSetup: function () { return !!DEVREADY; },
    devInit: async function (pass) {
      try {
        var r = await req('/api/dev/init', { method: 'POST', body: JSON.stringify({ p: String(pass || '') }) });
        DEVREADY = false;
        return { ok: true, u: (r && r.u) || 'gama' };
      } catch (e) { return { ok: false, msg: (e.body && e.body.error) || e.message || 'لا أعرف أعمل الحساب' }; }
    },
    version: function () { return VER; },
    pending: hasPending,
    online: function () { return mode === 'ok' || mode === 'work'; },

    save: function (s) { if (s) S = s; if (!LOADED) return; flush(120); },
    /* 0.36.134: قفل السجل المفتوح للتعديل */
    lock: function (coll, id) { return req('/api/lock', { method: 'POST', body: JSON.stringify({ coll: coll, id: id }) }).catch(function () { return null; }); },
    unlock: function (coll, id) { return req('/api/unlock', { method: 'POST', body: JSON.stringify({ coll: coll, id: id }) }).catch(function () { return null; }); },

    /* 0.10.0 — تحديث البرنامج */
    hello: async function () { return await req('/api/hello', { timeout: 6000 }); },
    updateCheck: async function () {
      try { return await req('/api/update/check', { method: 'POST', body: '{}', timeout: 30000 }); }
      catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },
    updateInfo: async function () { try { return await req('/api/update/info', { timeout: 20000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    updateFromFile: async function (file) {
      try {
        /* 0.36.302 (بند ١٩): بصمة الملف بتتحسب هنا وبتترسل — الخادم بيرفض أي ملف بلا بصمة */
        var sha = '';
        try {
          var buf = await file.arrayBuffer();
          var dg = await crypto.subtle.digest('SHA-256', buf);
          sha = Array.prototype.map.call(new Uint8Array(dg), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
          file = new Blob([buf], { type: 'application/zip' });
        } catch (e0) { return { ok: false, error: 'لا أستطيع أحسب بصمة الملف: ' + (e0 && e0.message) }; }
        if (!sha) return { ok: false, error: 'ملف التحديث بلا بصمة — التثبيت مرفوض' };
        const r = await fetch('/api/update/file', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/zip', 'X-NH-SHA256': sha }, body: file });
        const j = await r.json().catch(function () { return {}; });
        if (!r.ok) return { ok: false, error: (j && (j.error || j.msg)) || ('HTTP ' + r.status) };
        return j;
      } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },
    backupVerify: async function () { try { return await req('/api/backup/verify', { method: 'POST', body: '{}', timeout: 60000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    devices: async function () { try { return await req('/api/devices'); } catch (e) { return { ok: false, error: (e && (e.body && e.body.error)) || e.message }; } },
    devAction: async function (fp, action, on) {
      var _me = ''; try { _me = localStorage.getItem('nahhas.dev.fp') || ''; } catch (e) {}
      try { return await req('/api/devices/action', { method: 'POST', body: JSON.stringify({ fp: fp || _me, action: action, on: !!on }) }); } catch (e) { return { ok: false, error: (e && (e.body && e.body.error)) || e.message }; } },
    diag: async function () { try { return await req('/api/diag', { timeout: 15000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    /* 0.36.410: شاشة الصحة والتنبيهات + فتح الشاشة المقفولة */
    health: async function () { try { return await req('/api/health', { timeout: 15000 }); } catch (e) { return { ok: false, error: (e && (e.body && e.body.error)) || e.message || 'خطأ' }; } },
    healthCfg: async function (o) { try { return await req('/api/health/cfg', { method: 'POST', body: JSON.stringify(o || {}) }); } catch (e) { return { ok: false, error: (e && (e.body && e.body.error)) || e.message || 'خطأ' }; } },
    relock: async function (p2) { try { return await req('/api/relock', { method: 'POST', body: JSON.stringify({ p: String(p2 || '') }), timeout: 20000 }); } catch (e) { return { ok: false, msg: (e && (e.body && e.body.msg)) || e.message || 'تعذّر التحقق من كلمة السر' }; } },
    serviceStatus: async function () { try { return await req('/api/service/status', { timeout: 20000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    serviceInstall: async function () { try { return await req('/api/service/install', { method: 'POST', body: '{}', timeout: 60000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    serviceRemove: async function () { try { return await req('/api/service/remove', { method: 'POST', body: '{}', timeout: 60000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    updateApply: async function () {
      try { return await req('/api/update/apply', { method: 'POST', body: '{}', timeout: 180000 }); }
      catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },
    updateRollback: async function (p) {
      try { return await req('/api/update/rollback', { method: 'POST', body: JSON.stringify({ p: String(p || '') }), timeout: 180000 }); }
      catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },

    /* 0.36.197: توليد UUID للفاتورة الإلكترونية — الخادم هو التي بيقرر، والجهاز يأخذ نتيجته */
    eiIssue: async function (inv, serial) {
      return await req('/api/ei/issue', { method: 'POST', body: JSON.stringify({ inv: +inv, serial: String(serial || '') }) });
    },
    /* 0.36.197: سحب فوري بعد عملية على الخادم لأن الشاشة تعرض الحقيقة */
    refresh: async function () { return await pull(true); },
    /* 0.36.318: تغيير كلمة السر من داخل البرنامج — بيتحقق من القديمة على الخادم */
    pass: async function (oldp, newp) {
      try { return await req('/api/pass', { method: 'POST', body: JSON.stringify({ old: String(oldp || ''), new: String(newp || '') }) }); }
      catch (e) { return { ok: false, msg: (e && (e.body && e.body.msg)) || (e && e.message) || 'تعذّر تغيير كلمة السر' }; }
    },
    login: async function (u, p) {
      try {
        /* 0.36.83: بصمة جهاز ثابتة (غير IP) لإلى الأقصى 14 جهاز وللحجب والطرد */
        var _fp = '';
        try {
          _fp = localStorage.getItem('nahhas.dev.fp') || '';
          if (!_fp) { _fp = 'fp-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36); localStorage.setItem('nahhas.dev.fp', _fp); }
        } catch (e) {}
        var _dn = '';
        try { _dn = localStorage.getItem('nahhas.dev.name') || ''; } catch (e) {}
        var r = await req('/api/login', { method: 'POST', body: JSON.stringify({ u: u, p: p, dev: _fp, devName: _dn, agent: navigator.userAgent || '' }) });
        TOKEN = r.token; localStorage.setItem(TK, TOKEN);
        if (r.users) USERS = { ver: 1, users: r.users };
        await NH.loadState();
        okBar();
        return { ok: true, u: r.u };
      } catch (e) {
        return { ok: false, msg: (e.body && e.body.msg) || e.message || 'لا أعرف أسجل دخول' };
      }
    },

    /* 0.36.216: تبديل الدور (حساب المطور) — جلسة حقيقية للدور المستهدف ورجوع لحسابك */
    impStart: async function (u) {
      var prev = TOKEN;
      var r = await req('/api/imp/start', { method: 'POST', body: JSON.stringify({ u: u }) });
      TOKEN = r.token; localStorage.setItem(TK, TOKEN);
      if (r.users) USERS = { ver: 1, users: r.users };
      try { localStorage.setItem('nh.impBase', prev || ''); localStorage.setItem('nh.impAs', JSON.stringify({ u: r.u, name: r.name, role: r.role })); } catch (e) {}
      await NH.loadState();
      return { ok: true, u: r.u, name: r.name, role: r.role };
    },
    impEnd: async function () {
      try { await req('/api/imp/end', { method: 'POST', body: '{}' }); } catch (e) {}
      var base = ''; try { base = localStorage.getItem('nh.impBase') || ''; } catch (e) {}
      if (base) { TOKEN = base; localStorage.setItem(TK, base); }
      try { localStorage.removeItem('nh.impBase'); localStorage.removeItem('nh.impAs'); } catch (e) {}
      await NH.loadState();
      return { ok: true };
    },
    /* 0.36.107: تنزيل نسخة احتياطية مشفرة من الخادم (المفتاح على الخادم — لا يوجد باسورد على المستخدم) */
    backupFile: async function () {
      var h = {}; if (TOKEN) h['Authorization'] = 'Bearer ' + TOKEN;
      var r = await fetch('/api/backup', { method: 'GET', headers: h, cache: 'no-store' });
      if (!r.ok) { var j = null; try { j = await r.json(); } catch (e) {} throw new Error((j && (j.error || j.msg)) || ('HTTP ' + r.status)); }
      var b = await r.blob();
      var cd = r.headers.get('content-disposition') || '';
      var m = /filename="([^"]+)"/.exec(cd);
      return { blob: b, name: (m && m[1]) || ('nahhas-backup-' + Date.now() + '.nhbak'), size: b.size };
    },
    /* 0.36.107: استرجاع ملف نسخة مشفرة — بمفاتيح الخادم، أو بمفتاح الاسترجاع لو المستخدم لصقه */
    restoreUpload: async function (buf, reckey) {
      var h = { 'Content-Type': 'application/octet-stream' };
      if (TOKEN) h['Authorization'] = 'Bearer ' + TOKEN;
      if (reckey) h['x-nh-reckey'] = String(reckey);
      var r = await fetch('/api/restore', { method: 'POST', headers: h, body: buf, cache: 'no-store' });
      var j = null; try { j = await r.json(); } catch (e) {}
      if (!r.ok || !(j && j.ok)) {
        var er = new Error((j && (j.error || j.msg)) || ('HTTP ' + r.status));
        er.status = r.status; er.body = j; er.needKey = !!(j && j.needKey);
        throw er;
      }
      return j;
    },
    /* 0.36.112: جدول النسخ الاحتياطي */
    bkSched: async function () { try { return await req('/api/bk/sched'); } catch (e) { return null; } },
    /* 0.36.434: قاعدة أدوية مصر من الخادم */
    drugs: async function () { try { return await req('/api/drugs', { timeout: 20000 }); } catch (e) { return { ok: false }; } },
    bkSchedSave: async function (c) {
      try { return await req('/api/bk/sched', { method: 'POST', body: JSON.stringify(c) }); }
      catch (e) { return { ok: false, error: (e.body && e.body.error) || e.message }; }
    },
    bkRun: async function (what) {
      try { return await req('/api/bk/run', { method: 'POST', body: JSON.stringify({ what: what }) }); }
      catch (e) { return { ok: false, error: (e.body && e.body.error) || e.message }; }
    },

    bkKeyStatus: async function () { try { return await req('/api/bk/key'); } catch (e) { return null; } },
    bkKeyShow: async function (p) {
      try { return await req('/api/bk/key/show', { method: 'POST', body: JSON.stringify({ p: String(p || '') }) }); }
      catch (e) { return { ok: false, error: (e.body && e.body.error) || e.message }; }
    },
    bkKeyRegen: async function (word, p) {
      try { return await req('/api/bk/key/regen', { method: 'POST', body: JSON.stringify({ confirm: String(word || ''), p: String(p || '') }) }); }
      catch (e) { return { ok: false, error: (e.body && e.body.error) || e.message }; }
    },

    /* 0.36.106: أحداث الخادم (تحديث/رجوع/فتح قاعدة) لمركز النشاط */
    srvAudit: async function () {
      try { var r = await req('/api/audit'); return (r && r.rows) || []; } catch (e) { return null; }
    },

    /* 0.36.105: تغيير كلمة سر حساب المطور من صفحته */
    devPass: async function (oldP, newP) {
      try {
        var r = await req('/api/dev/password', { method: 'POST', body: JSON.stringify({ old: String(oldP || ''), new: String(newP || '') }) });
        return { ok: !!(r && r.ok), relogin: !!(r && r.relogin) };
      } catch (e) { return { ok: false, msg: (e.body && e.body.error) || 'لا أعرف أغيّر كلمة السر' }; }
    },

    verify: async function (pass) {
      try { var r = await req('/api/verify', { method: 'POST', body: JSON.stringify({ p: String(pass) }) }); return !!r.ok; }
      catch (e) { return false; }
    },

    saveUsers: function (x) {
      USERS = x;
      req('/api/users', { method: 'POST', body: JSON.stringify({ users: x.users }) }).then(function (r) {
        if (r && r.users) USERS = { ver: 1, users: r.users };
      }).catch(function (e) {
        if (typeof warn === 'function') warn((e.body && e.body.error) || 'لا أعرف أحفظ المستخدمين على الخادم', 'المستخدمين');
      });
    },

    loadState: async function () {
      var r = await req('/api/bootstrap');
      VER = +r.version || 0;
      /* 0.36.195: يجب أن نعرف المجموعات المسموح بها من أول تحميل — كانت تُعرَّف فقط داخل pull،
         وأول حفظ على قاعدة فاضية كان بيتخطى كله بصمت */
      WRITABLE = (r.writable === undefined) ? undefined : r.writable;
      S = r.state && Object.keys(r.state).length ? r.state : null;
      try { window.__snapReset && window.__snapReset(); } catch (e) { }
      USERS = { ver: 1, users: r.users || [] };
      /* 0.36.206: البوتستراب أصبح من غير الحالة (noState) — بنجيبها من /api/state
         بدل ما نعتبرها فاضية ونحفظ حالة افتراضية فوق بيانات الخادم */
      if (!S && r.noState) { try { await pull(false); } catch (e) { } }
      if (S) STATE_OK = true;
      /* 0.36.216: غير بنبني «الأساس» هنا — بيتأجل لأول حفظ فعلي (BASE_PENDING) */
      BASE_PENDING = S || {};
      LOADED = true;
      if (!S) { S = (typeof emptyState === 'function') ? emptyState() : {}; flush(50); }
      if (!localStorage.getItem(DEVK)) {
        try { var d = await req('/api/device', { method: 'POST' }); localStorage.setItem(DEVK, String(d.slot)); } catch (e) {}
      }
      SLOT = +(localStorage.getItem(DEVK) || 0) || 0;
      return r;
    },

    /* 0.36.111: نفس ملف .nhbak المشفر المضغوط التي بتيجي من الخادم — فورمات واحد في كل شيء.
       (قبل كذلك كانت الدالة هذه بتقرا رد /api/backup كأنه JSON، والرد أصبح ملف خام، فكانت بتنزّل ملف فاضي) */
    backupDownload: async function () {
      try {
        var r = await NH.backupFile();
        var a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = r.name;
        document.body.appendChild(a); a.click();
        setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 2500);
        try { localStorage.setItem('nahhas.backup.at', String(Date.now())); } catch (e) {}
        return r.name;
      } catch (e) {
        if (typeof warn === 'function') warn((e.body && e.body.error) || e.message || 'لا أعرف أجيب النسخة من الخادم', 'النسخة');
        return null;
      }
    },

    restore: async function (payload) {
      try {
        await req('/api/restore', { method: 'POST', body: JSON.stringify({ payload: payload }), timeout: 120000 });
        frozen = null;
        await NH.loadState();
        return { ok: true };
      } catch (e) { return { ok: false, msg: (e.body && e.body.error) || 'لا أعرف أرجّع النسخة' }; }
    },

    boot: async function () {
      css(); bar();
      var hello = null;
      for (var i = 0; i < 4; i++) {
        try { hello = await req('/api/hello', { timeout: 6000 }); break; } catch (e) { await sleep(500); }
      }
      if (!hello) { offlineScreen(); return; }
      NEEDSETUP = !!hello.setup;
      DEVREADY = !!hello.devSetup;
      try { showDbWarn(hello.dbWarn); } catch (e) { }
      if (TOKEN) {
        try { await NH.loadState(); }
        catch (e) {
          if (e.status === 401) { TOKEN = ''; localStorage.removeItem(TK); }
          else { offlineScreen(e.message); return; }
        }
      }
      booted = true;
      try { if (typeof window.applyUI === 'function') window.applyUI(); } catch (e) {}
      try { if (typeof window.bootAuth === 'function') window.bootAuth(); } catch (e) { console.error(e); }
      if (!S) setBar('idle', 'مستنى تسجيل الدخول');
      else if (typeof curUser === 'function' && curUser()) okBar();
      else setBar('idle', 'مستنى تسجيل الدخول');
      startPoll();
    }
  };

  /* ---------- إضافات على الواجهة ---------- */
  window.nhRetry = function () { failN = 0; frozen = null; if (hasPending()) doFlush(); else pull(true); };
  window.nhPending = hasPending;

  /* ---------- السحابة: نسخة يومية مشفّرة على Firebase ---------- */
  var CL = null;
  function clKb(n) { return n ? Math.round(n / 1024) + ' كيلو' : '—'; }
  function clDate(t) {
    if (!t) return '';
    try { var d = new Date(t); return d.toLocaleDateString('ar-EG') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    catch (e) { return ''; }
  }
  function clLine(c) {
    if (!c) return 'جارٍ تحميل الحالة…';
    if (!c.email || !c.hasPass || !c.hasPhrase) return 'غير مضبوطة — بحاجة إعداد مرة واحدة (الخطوات في CLOUD-SETUP-AR.txt).';
    if (!c.on) return 'الرفع الليلي متوقف.';
    if (c.todayDone) return 'تمام — نسخة اليوم مرفوعة (' + clKb(c.lastSize) + ').';
    if (c.lastErr) return 'آخر محاولة فشلت: ' + c.lastErr + ' — هيحاول تاني لوحده.';
    return 'مظبوطة — آخر نسخة مرفوعة: ' + (c.lastDate || 'لا يوجد بعد') + '.';
  }
  function clBody() {
    var c = CL;
    if (!c) return '<p class=hint>بحمّل الحالة…</p>';
    /* 0.36.383: ملخص ثابت من data/cloud.json — كل قيمة بحالتها، وممنوع خانة تبان فاضية وفيها محفوظ */
    var mask = function (n) { return '••••••••'; };
    var row = function (k, v) { return '<tr><td>' + k + '</td><td>' + v + '</td></tr>'; };
    var h = '<div class=panel style="border-color:#1e3a8a"><b>ملخص الإعداد المحفوظ</b>'
      + '<table class=ptbl>'
      + row('الإيميل', c.email ? '<b dir=ltr>' + c.email + '</b>' : '<span style="color:#b91c1c">غير مضبوط</span>')
      + row('مشروع Firebase', '<b dir=ltr>' + c.pid + '</b> ' + (c.custom ? '(مخصص)' : '(افتراضي)'))
      + row('Web API key', c.keySet ? ('<b>مضبوط</b> — ينتهي بـ <span dir=ltr>' + c.keyTail + '</span>') : '<b>الافتراضي</b> (مفتاح المشروع المدمج)')
      + row('كلمة سر الحساب', c.passSet ? '<b>محفوظة</b> ' + mask() : '<span style="color:#b91c1c">غير مضبوطة</span>')
      + row('كلمة سر التشفير', c.phraseSet ? '<b>محفوظة</b> ' + mask() : '<span style="color:#b91c1c">غير مضبوطة</span>')
      + row('عدد الأيام على السحابة', '<b>' + c.keep + '</b>')
      + row('الرفع الليلي', c.on ? '<b>يعمل</b>' : '<b>متوقف</b>')
      + row('الحالة', '<b>' + clLine(c) + '</b>')
      + '</table>'
      + '<p class=hint>هذه القيم مقروءة من الملف <span dir=ltr>data/cloud.json</span> على الخادم، وليست من حالة الشاشة. '
      + (c.updatedAt ? ('آخر تعديل: <b>' + clDate(c.updatedAt) + '</b>') : '') + '</p></div>';

    /* نموذج واحد: كل خانة تعرض المحفوظ أو حالتها — والجديد اختياري */
    h += '<form onsubmit="return cloudSaveAll(event)"><div class=panel>'
      + '<label>إيميل حساب النسخ<input name=email type=email dir=ltr value="' + (c.email || '') + '" placeholder="اكتب الإيميل"></label>'
      + '<label>كلمة سر الحساب<input name=pass type=password dir=ltr placeholder="' + (c.passSet ? 'محفوظة — اكتب قيمة جديدة للتغيير' : 'اكتب كلمة السر') + '"></label>'
      + '<label>كلمة سر التشفير<input name=phrase type=password dir=ltr placeholder="' + (c.phraseSet ? 'محفوظة — اكتب قيمة جديدة للتغيير' : 'اكتب كلمة التشفير') + '"></label>'
      + '<label>Project ID<input name=pid dir=ltr value="' + (c.pid || 'nahas-hospital-9ca60') + '" placeholder="nahas-hospital-9ca60"></label>'
      + '<label>Web API key<input name=key dir=ltr placeholder="' + (c.keySet ? ('مضبوط — ينتهي بـ ' + c.keyTail + ' — اكتب مفتاح جديد للتغيير') : 'اتركه فارغًا لاستخدام المفتاح المدمج') + '"></label>'
      + '<label>عدد الأيام على السحابة<input name=keep type=number min=1 max=60 value="' + (c.keep || 14) + '"></label>'
      + '<button class=add>حفظ</button></div></form>'
      + '<p class=hint>الخانات التي تظهر عليها «محفوظة» أو «مضبوط» تبقى كما هي إذا تُركت فارغة — الكتابة تغيّر فقط. '
      + 'ولمسح قيمة: <button class="add grey" onclick="cloudClear(\'key\')">امسح المفتاح</button> '
      + '<button class="add grey" onclick="cloudClear(\'pass\')">امسح كلمة السر</button> '
      + '<button class="add grey" onclick="cloudClear(\'phrase\')">امسح كلمة التشفير</button> '
      + '<button class="add grey" onclick="cloudClear(\'pid\')">إرجاع المشروع الافتراضي</button></p>';

    if (c.prev && c.prev.pid) {
      h += '<p class=hint>مشروع سابق محفوظ: <b dir=ltr>' + c.prev.pid + '</b>'
        + (c.prev.email ? (' · الحساب ' + c.prev.email) : '')
        + ' — النسخ الموجودة عليه لا تزال محفوظة: <button class="add grey" onclick="cloudUsePrev()">اعرض نسخ المشروع السابق</button></p>';
    }
    h += '<div id="nh-cloud-list"></div>';
    return h;
  }
  function clPaint() {
    var b = document.getElementById('nh-cloud-body');
    if (b) b.innerHTML = clBody();
  }
  async function clLoad() {
    try { CL = await req('/api/cloud', { timeout: 15000 }); } catch (e) { CL = { on: false, lastErr: e.message }; }
    clPaint();
  }
  function clMsg(t) { try { toast(t); } catch (e) { alert(t); } }
  window.cloudSaveCfg = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    var body = { email: String(f.get('email') || '').trim(), pass: String(f.get('pass') || ''), phrase: String(f.get('phrase') || ''), keep: +f.get('keep') || 14, on: true };
    var _pid = String(f.get('pid') || '').trim(), _key = String(f.get('key') || '').trim();
    if (_pid) body.pid = _pid;
    if (_key) body.key = _key;
    try { var r = await req('/api/cloud/config', { method: 'POST', body: JSON.stringify(body), timeout: 30000 }); CL = r.status; clPaint(); clMsg('ضُبطت — الرفع الليلي يعمل'); }
    catch (e) { clMsg(e.message); clLoad(); }
  };
  window.cloudSaveAll = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    var body = { keep: +f.get('keep') || 14 };
    var e1 = String(f.get('email') || '').trim(); if (e1) body.email = e1;
    var p1 = String(f.get('pass') || ''); if (p1) body.pass = p1;
    var ph = String(f.get('phrase') || ''); if (ph) body.phrase = ph;
    var pi = String(f.get('pid') || '').trim(); if (pi) body.pid = pi;
    var ky = String(f.get('key') || '').trim(); if (ky) body.key = ky;
    try {
      var r = await req('/api/cloud/config', { method: 'POST', body: JSON.stringify(body), timeout: 30000 });
      CL = r.status; clPaint(); clMsg('تم الحفظ — القيم ظاهرة في الملخص أعلى القسم');
    } catch (e) { clMsg(String(e.message || e)); clLoad(); }
    return false;
  };
  window.cloudClear = async function (what) {
    var names = { key: 'مفتاح الويب', pass: 'كلمة سر الحساب', phrase: 'كلمة سر التشفير', pid: 'إرجاع المشروع الافتراضي' };
    if (!confirm('متأكد من مسح: ' + (names[what] || what) + '؟')) return;
    try { var r = await req('/api/cloud/config', { method: 'POST', body: JSON.stringify({ clear: [what] }), timeout: 30000 }); CL = r.status; clPaint(); clMsg('تم المسح'); }
    catch (e) { clMsg(String(e.message || e)); clLoad(); }
  };
  window.cloudSaveProj = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    var pid = String(f.get('pid') || '').trim(), key = String(f.get('key') || '').trim();
    var body = {};
    if (pid) body.pid = pid;
    if (key) body.key = key;
    if (!pid && !key) { clMsg('اكتب Project ID أو مفتاح الويب'); return false; }
    try { var r = await req('/api/cloud/config', { method: 'POST', body: JSON.stringify(body), timeout: 30000 }); CL = r.status; clPaint(); clMsg('تم حفظ المشروع — اضغط «اختبر الاتصال»'); }
    catch (e) { clMsg(e.message); clLoad(); }
    return false;
  };
  window.cloudUsePrev = async function () {
    if (!confirm('هيتم الرجوع لمشروع Firebase السابق (' + ((CL && CL.prev && CL.prev.pid) || '') + ') للوصول لنسخه القديمة. تحفظ التغيير؟')) return;
    try { var r = await req('/api/cloud/use-prev', { method: 'POST', body: '{}', timeout: 30000 }); CL = r.status; clPaint(); clMsg('تم التحويل للمشروع السابق — اعرض النسخ، وبعدها ارجع للمشروع الحالي من نفس الزر'); }
    catch (e) { clMsg(e.message); }
  };
  window.cloudToggle = async function (v) {
    try { var r = await req('/api/cloud/config', { method: 'POST', body: JSON.stringify({ on: !!v }), timeout: 30000 }); CL = r.status; clPaint(); }
    catch (e) { clMsg(e.message); }
  };
  window.cloudTest = async function () {
    clMsg('بجرب الاتصال…');
    try { var r = await req('/api/cloud/test', { method: 'POST', body: '{}', timeout: 40000 }); clMsg(r.msg || 'الاتصال يعمل'); }
    catch (e) { clMsg('فشل: ' + e.message); }
    clLoad();
  };
  window.cloudDiag = async function () {
    var box = document.getElementById('nh-cloud-list');
    if (box) box.innerHTML = '<p class=hint>جارٍ التشخيص… (٣ خطوات)</p>';
    try {
      var r = await req('/api/cloud/diag', { method: 'POST', body: '{}', timeout: 60000 });
      var h = '<div class=panel><b>تشخيص السحابة — ' + (r.pid || '') + '</b><table class=ptbl><tr><th>الخطوة</th><th>النتيجة</th><th>الكود</th></tr>';
      (r.steps || []).forEach(function (x) {
        h += '<tr><td>' + x.name + '</td><td>' + (x.ok ? '✅ تمام' : '✖ ' + String(x.msg || '')) + '</td><td dir=ltr>' + (x.code || '—') + '</td></tr>';
      });
      h += '</table><p class=hint>أرسل هذه الصفوف للمطور إذا فشلت أي خطوة — الكود في العمود الأخير هو الذي يحدد السبب.</p></div>';
      if (box) box.innerHTML = h;
      clMsg(r.ok ? 'التشخيص: الثلاث خطوات سليمة' : 'التشخيص: فيه خطوة فاشلة — شوف الجدول');
    } catch (e) { if (box) box.innerHTML = '<p class=hint>' + String(e.message || e) + '</p>'; }
  };
  window.cloudNow = async function () {
    clMsg('برفع نسخة…');
    try { var r = await req('/api/cloud/now', { method: 'POST', body: '{}', timeout: 180000 }); CL = r.status; clPaint(); clMsg('اترفعت: ' + r.result.date + ' · ' + r.result.parts + ' قطعة'); }
    catch (e) { clMsg('فشل: ' + e.message); clLoad(); }
  };
  window.cloudList = async function () {
    var box = document.getElementById('nh-cloud-list');
    if (box) box.innerHTML = '<p class=hint>بحمّل…</p>';
    try {
      var r = await req('/api/cloud/list', { timeout: 40000 });
      var rows = (r.list || []).map(function (x) {
        return '<tr><td dir=ltr>' + x.date + '</td><td>' + clKb(x.size) + '</td><td>' + x.parts + '</td>' +
          '<td><button class="add sm" onclick="cloudRestore(\'' + x.date + '\')">استعادة النسخة هذه</button></td></tr>';
      }).join('');
      if (box) box.innerHTML = rows
        ? '<table class=grid><tr><th>التاريخ</th><th>الحجم</th><th>قطع</th><th></th></tr>' + rows + '</table>'
        : '<p class=hint>لا توجد نسخ على السحابة بعد.</p>';
    } catch (e) { if (box) box.innerHTML = '<p class=hint>فشل: ' + e.message + '</p>'; }
  };
  window.cloudRestore = async function (date) {
    var ok = confirm('هترجع بيانات الخادم لنسخة يوم ' + date + '.\nكل التي أُنشئ بعد التاريخ هذا هيتشال.\n\nخُذ نسخة محلية الأول لو غير متأكد. نكمل؟');
    if (!ok) return;
    clMsg('برجع من النسخة السحابية…');
    try {
      await req('/api/cloud/restore', { method: 'POST', body: JSON.stringify({ date: date }), timeout: 180000 });
      clMsg('رجعت — البرنامج هيعيد التحميل');
      setTimeout(function () { location.reload(); }, 800);
    } catch (e) { clMsg('فشل: ' + e.message); }
  };

  /* لوحة حالة الخادم داخل الإعدادات (بدل لوحة السحابة القديمة) */  /* لوحة حالة الخادم داخل الإعدادات (بدل لوحة السحابة القديمة) */
  /* ---------- لوحة النسخ الاحتياطي (نسخة الخادم) ---------- */
  var BK = null;
  function clEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]; }); }
  function clKb(n) { n = +n || 0; return n < 1024 ? n + ' بايت' : (n < 1048576 ? (n / 1024).toFixed(0) + ' كيلو' : (n / 1048576).toFixed(1) + ' ميجا'); }
  function clDate(s) { try { return new Date(s).toLocaleString('ar-EG'); } catch (e) { return String(s || ''); } }
  function clOk(v) { return v ? '<b style="color:#1F7A3F">تمام ✅</b>' : '<b style="color:#B42318">فشل ⚠</b>'; }
  function hhmmOf(t) { var m = /^([0-2]?\d):([0-5]\d)$/.exec(String(t || '')); return m ? (m[1].length < 2 ? '0' + m[1] : m[1]) + ':' + m[2] : '23:00'; }

  /* لوحة الحالة: آخر نسخة محلية / آخر رفع خارجي / آخر خطأ */
  /* 0.36.302 (بند ١٨): تقرير حالة اليوم */
  function dailyBody() {
    setTimeout(function () {
      req('/api/report/daily', { timeout: 12000 }).then(function (r) {
        var box = document.getElementById('nh-daily-in'); if (!box) return;
        if (!r || !r.ok) { box.innerHTML = '<p class=hint>التقرير للمدير والمطور فقط.</p>'; return; }
        var rows = '';
        rows += '<tr><td>التشغيلات اليوم</td><td><b>' + (r.starts || 0) + '</b></td></tr>';
        rows += '<tr><td>وقوع (قام من غير قفلة نظيفة)</td><td>' + (r.crashes ? '<b style="color:#B42318">' + r.crashes + '</b>' : '<b style="color:#1F7A3F">لا يوجد</b>') + '</td></tr>';
        rows += '<tr><td>آخر تشغيل</td><td>' + (r.lastStart ? clDate(r.lastStart) : '—') + '</td></tr>';
        rows += '<tr><td>مدة التشغيل الحالية</td><td>' + Math.round((r.upSec || 0) / 60) + ' دقيقة</td></tr>';
        rows += '<tr><td>أجهزة اتصلت اليوم</td><td><b>' + (r.devicesToday || 0) + '</b></td></tr>';
        rows += '<tr><td>آخر نسخة احتياطية</td><td>' + (r.lastBackup ? clDate(r.lastBackup.at) + ' · ' + clKb(r.lastBackup.size) : 'لا يوجد بعد') + '</td></tr>';
        if (r.lastBackupErr && r.lastBackupErr.err) rows += '<tr><td>آخر خطأ في النسخ</td><td style="color:#B42318">' + clEsc(r.lastBackupErr.err) + '</td></tr>';
        rows += '<tr><td>سلامة القاعدة</td><td>' + (r.dbHealth && r.dbHealth.ok ? '<b style="color:#1F7A3F">سليمة</b>' + (r.dbHealth.restoredFrom ? ' (اترجعت من ' + clEsc(r.dbHealth.restoredFrom) + ')' : '') : '<b style="color:#B42318">فيها مشكلة</b>') + '</td></tr>';
        box.innerHTML = '<table class=grid>' + rows + '</table><p class=hint>اليوم: ' + clEsc(r.day || '') + '</p>';
      }).catch(function () { var box = document.getElementById('nh-daily-in'); if (box) box.innerHTML = '<p class=hint>لا أستطيع أجيب التقرير.</p>'; });
    }, 80);
    return '<p class=hint>الخادم اشتغل امتى، وقع ولا لأ، آخر نسخة احتياطية، وعدد الأجهزة التي اتصلت اليوم.</p><div id=nh-daily-in><p class=hint>بحمّل…</p></div>';
  }
  /* 0.36.302 (بند ١٧): سجل الأخطاء من الشاشة — للمطور */
  function logsBody() {
    return '<p class=hint>آخر سطور السجل (data\\log.txt) والمشاكل المسجّلة فيه — دون الحاجة إلى الوصول إلى الجهاز.</p>'
      + '<div class=fbtns><button class="add" onclick="nhLogs()">اعرض آخر الأخطاء</button></div><div id=nh-logs-in></div>';
  }
  window.nhLogs = function () {
    req('/api/logs?lines=400', { timeout: 15000 }).then(function (r) {
      var box = document.getElementById('nh-logs-in'); if (!box) return;
      if (!r || !r.ok) { box.innerHTML = '<p class=hint>سجل الأخطاء للمطور فقط.</p>'; return; }
      var probs = (r.problems || []);
      var h = '<p class=hint>ملف السجل: <span dir=ltr>' + clEsc(r.file || '') + '</span> · ' + (r.total || 0) + ' سطر · آخر ' + ((r.lines || []).length) + ' سطر:</p>';
      h += '<p><b>' + (probs.length ? 'مشاكل: ' + probs.length : 'لا يوجد مشاكل في آخر السطور') + '</b></p>';
      h += '<pre dir=ltr style="max-height:280px;overflow:auto;background:#0f172a;color:#e5e7eb;padding:10px;border-radius:8px;font-size:12px">' + clEsc((r.lines || []).join('\n')) + '</pre>';
      box.innerHTML = h;
    }).catch(function () { var box = document.getElementById('nh-logs-in'); if (box) box.innerHTML = '<p class=hint>لا أستطيع أقرا السجل.</p>'; });
  };
  function bkBody() {
    var c = BK;
    if (!c) return '<p class=hint>بحمّل…</p>';
    var L = c.local || {}, M = c.mail || {}, E = c.enc || {}, V = c.verify || null;
    var rows = '';
    rows += '<tr><td>آخر نسخة محلية (على الجهاز)</td><td>' + (L.last ? clDate(L.last.at) + ' · ' + clKb(L.last.size) : 'لا يوجد بعد') + '</td></tr>';
    rows += '<tr><td>آخر نقل للمكان التي انت اخترته</td><td>' + (L.copy && L.copy.day
      ? (L.copy.ok ? clOk(1) + ' · ' + clDate(L.copy.at) + ' · <span dir=ltr>' + clEsc(L.copy.dir || '') + '</span>' + (L.copy.enc ? ' · مشفّرة 🔒' : '')
        : clOk(0) + ' · ' + clDate(L.copy.at) + ' — ' + clEsc(L.copy.err || ''))
      : 'لا يوجد بعد') + '</td></tr>';
    /* 0.36.101: نجاح / غير مؤكد / فشل — غير كل timeout يبقى فشل */
    var mState = M.last ? (M.last.state || (M.last.ok ? 'ok' : 'failed')) : '';
    var mMark = mState === 'ok' ? clOk(1) : (mState === 'uncertain' ? '<b style="color:#B54708">⚠ غير مؤكد</b>' : clOk(0));
    rows += '<tr><td>آخر رفع على الإيميل</td><td>' + (M.last
      ? mMark + ' · ' + clDate(M.last.at) + ' · ' + (+M.last.parts || 1) + ' رسالة · ' + clKb(M.last.size)
        + (mState === 'uncertain' ? ' — الخادم ماردش في الوقت المحدد، والرسالة اترسلت على الأرجح — راجع بريدك' : '')
        + (mState === 'failed' && M.last.err ? ' — ' + clEsc(M.last.err) : '')
      : 'لا يوجد بعد') + '</td></tr>';
    var errs = [];
    if (L.lastErr && L.lastErr.err) errs.push('نسخة محلية: ' + clEsc(L.lastErr.err));
    if (L.copy && L.copy.day && !L.copy.ok) errs.push('نقل للمكان التاني: ' + clEsc(L.copy.err || ''));
    if (M.last && (M.last.state || (M.last.ok ? 'ok' : 'failed')) === 'failed') errs.push('إيميل: ' + clEsc(M.last.err || ''));
    rows += '<tr><td>آخر خطأ</td><td>' + (errs.length ? errs.join('<br>') : 'لا يوجد أخطاء') + '</td></tr>';
    rows += '<tr><td>التشفير</td><td>' + (E.on && E.hasPass ? 'مشغّل 🔒' : 'مقفول') + '</td></tr>';
    if (V && V.at) rows += '<tr><td>آخر تحقق من النسخة</td><td>' + clDate(V.at) + ' · ' + (V.ok ? clOk(1) + ' (' + (+((V.tables || {}).rec) || 0) + ' سجل)' : clOk(0) + ' — ' + clEsc(V.err || '')) + '</td></tr>';
    var h = '<table class=grid>' + rows + '</table>';
    h += '<div class=fbtns style="margin-top:10px"><button class="add" onclick="bkTestNow()">🧪 جرّب الآن (نسخة + رفع للإيميل)</button>'
      + '<button class="add grey" onclick="bkPrint()">🖨 طباعة حالة النسخ</button></div>'
      + '<div id=nh-bk-res class=hint style="margin-top:6px"></div>';
    h += '<p class=hint>«جرّب الآن» يعمل نسخة فعلية، بينقلها للمكان التي انت اختاره، ويرفعها على الإيميل — وبيقيس الملف ويتأكد إنه سليم.</p>';
    return h;
  }

  /* النسخة المحلية: المكان + الموعد اليومي + عدد النسخ المحفوظة */
  function lbBody() {
    var c = BK; if (!c) return '<p class=hint>بحمّل…</p>';
    var L = c.local || {};
    var h = '<p class=hint>الخادم يعمل نسخة كاملة من البيانات كل يوم لوحده (ملف قاعدة بيانات جاهز)، وبيحتفظ بآخر عدد انت تحدده.</p>';
    h += '<form onsubmit="return lbSave(event)">';
    h += '<p class=hint>مكان النسخة (فولدر على E: أو F: أو ذاكرة USB):<br><input name=dir dir=ltr style="width:320px" placeholder="F:\\nahhas-backup" value="' + clEsc(L.dir || '') + '"></p>';
    h += '<p class=hint>ميعاد النسخة اليومي: <input type=time name=time dir=ltr value="' + hhmmOf(L.time) + '"> '
      + ' عدد النسخ المحفوظة: <input name=keep type=number min=1 max=60 style="width:70px" value="' + (+L.keep || 14) + '"></p>';
    h += '<p><button class=add>حفظ الإعدادات</button> <button type=button class=add grey onclick="lbNow()">💾 أنشئ نسخة الآن</button>'
      + ' <button type=button class=add grey onclick="bkPathCheck()">🔍 افحص المكان</button></p>';
    h += '</form>';
    h += '<div id="nh-pc-res" class=hint></div>';
    /* 0.36.431: لو مفيش نسخ على القرص نقولها بصوت عالي — ما ينفعش نطبع تاريخ كأن فيه نسخة */
    if (!(+L.count || 0)) {
      h += '<p class=hint style="color:#B42318"><b>⚠ لا توجد نسخ محفوظة على القرص الآن</b> — اضغط «أنشئ نسخة الآن» أو «جرّب الآن» لإنشاء أول نسخة، وتأكد أن مكان النسخة موجود ومتاح.</p>'
        + (L.last ? '<p class=hint>آخر محاولة مسجّلة: ' + clDate(L.last.at) + ' — لكن لا يوجد ملف نسخة في المكان المحدد.</p>' : '');
    } else {
      h += '<p class=hint>عدد النسخ الموجودة: <b>' + (+L.count || 0) + '</b>' + (L.last ? ' · آخرها ' + clDate(L.last.at) + ' · ' + clKb(L.last.size) : '') + '</p>';
    }
    if (L.list && L.list.length) {
      h += '<table class=grid><tr><th>اليوم</th><th>الحجم</th></tr>'
        + L.list.slice().reverse().map(function (x) { return '<tr><td dir=ltr>' + clEsc(x.day || '') + '</td><td>' + clKb(x.size) + '</td></tr>'; }).join('') + '</table>';
    }
    if (L.lastErr && L.lastErr.err) h += '<p class=hint>⚠ آخر محاولة فشلت: ' + clEsc(L.lastErr.err) + '</p>';
    return h;
  }

  /* النسخة على الإيميل */
  function mlBody() {
    var c = BK; if (!c) return '<p class=hint>بحمّل…</p>';
    var M = c.mail || {};
    var h = '<p class=hint>الخادم يرسل نسخة البيانات كل يوم على إيميل انت تحدده — لأن لو الجهاز أو الذاكرة USB ضاعوا تفضل البيانات موجودة برّه. لجيميل: يجب أن يكون App Password (غير باسورد الإيميل العادي) من myaccount.google.com/apppasswords.</p>';
    h += '<form onsubmit="return mlSave(event)">';
    h += '<p class=hint>الخادم: <input name=host dir=ltr style="width:200px" value="' + clEsc(M.host || 'smtp.gmail.com') + '"> البورت: <input name=port dir=ltr style="width:70px" value="' + clEsc(M.port || 465) + '"></p>';
    h += '<p class=hint>إيميل المرسل: <input name=user dir=ltr style="width:250px" value="' + clEsc(M.user || '') + '"></p>';
    h += '<p class=hint>App Password: <input name=pass type=password dir=ltr style="width:250px" placeholder="' + (M.hasPass ? 'محفوظ — اتركه فاضي لو غير أريد تغيره' : 'اكتب الـ App Password') + '"></p>';
    h += '<p class=hint>إيميل المستلم: <input name=to dir=ltr style="width:250px" value="' + clEsc(M.to || '') + '"> <span style="opacity:.7">(أكثر من واحد بفاصلة)</span></p>';
    h += '<p class=hint>ميعاد الإرسال: <input type=time name=time dir=ltr value="' + hhmmOf((M.hour == null ? 23 : (+M.hour < 10 ? '0' + M.hour : M.hour)) + ':' + (M.min == null ? '00' : (+M.min < 10 ? '0' + M.min : M.min))) + '"> '
      + ' عدد النسخ المحفوظة على الإيميل: <input name=keep type=number min=1 max=365 style="width:70px" value="' + (+M.keep || 30) + '"> '
      + '<label style="margin-inline-start:14px"><input type=checkbox name=on ' + (M.on ? 'checked' : '') + '> شغّل الإرسال اليومي</label></p>';
    h += '<p><button class=add>حفظ</button> <button type=button class=add grey onclick="mlTest()">📧 جرّب الإرسال</button></p>';
    h += '</form>';
    var l = M.last;
    h += l ? '<p class=hint>آخر إرسال: ' + clOk(l.ok) + ' · ' + clDate(l.at) + (l.ok ? (' · ' + ((+l.parts > 1) ? l.parts + ' رسائل' : 'رسالة واحدة') + ' · ' + clKb(l.size) + (l.enc ? ' · مشفّرة 🔒' : '')) : (' · ' + clEsc(l.err || ''))) + '</p>'
      : '<p class=hint>لا يوجد بعد إرسال.</p>';
    if (M.log && M.log.length) {
      h += '<table class=grid><tr><th>التاريخ</th><th>الحالة</th><th>الحجم</th><th>قطع</th></tr>'
        + M.log.slice().reverse().map(function (x) {
          return '<tr><td>' + clDate(x.at) + '</td><td>' + clOk(x.ok) + '</td><td>' + clKb(x.size) + '</td><td>' + (+x.parts || 1) + '</td></tr>';
        }).join('') + '</table>';
    }
    return h;
  }

  /* التشفير */
  function encBody() {
    var c = BK; if (!c) return '<p class=hint>بحمّل…</p>';
    var E = c.enc || {};
    var h = '<p class=hint>لو شغّلت التشفير، كل نسخة تُكتب مشفّرة (AES-256) بكلمة سر انت تحددها. الملف المشفّر ميتفتحش غير بكلمة السر هذه، فخليها في مكان آمن — لو ضاعت، النسخة غير هتترجع.</p>';
    h += '<form onsubmit="return encSave(event)">';
    h += '<p class=hint><label><input type=checkbox name=on ' + (E.on ? 'checked' : '') + '> شغّل تشفير النسخ</label></p>';
    h += '<p class=hint>كلمة السر: <input name=pass type=password dir=ltr style="width:250px" placeholder="' + (E.hasPass ? 'محفوظة — اكتب واحدة جديدة لو أريد تغيرها' : 'اكتب كلمة سر قوية') + '"></p>';
    h += '<p><button class=add>حفظ</button>' + (E.hasPass ? ' <button type=button class="add grey" onclick="encClear()">شيل كلمة السر</button>' : '') + '</p>';
    h += '</form>';
    h += '<p class=hint>الحالة: ' + (E.on && E.hasPass ? 'مشغّل 🔒' : (E.hasPass ? 'كلمة السر محفوظة، والتشفير مقفول' : 'مقفول')) + '</p>';
    return h;
  }

  /* الرجوع من نسخة */
  function restBody() {
    var h = '<p class=hint>بترجّع كل البيانات من ملف نسخة (من الذاكرة USB أو من الإيميل). البرنامج يأخذ نسخة أمان من الوضع الحالي الأول، ثم يبدّل البيانات — الإعدادات (المكان، الإيميل، التشفير) بتفضل مثل ما هي.</p>';
    h += '<form onsubmit="return restPath(event)">';
    h += '<p class=hint>ملف على الجهاز: <input name=path dir=ltr style="width:320px" placeholder="F:\\nahhas-backup\\nahhas-2026-12-10.db"> <button class=add>استعادة من الملف هذا</button></p>';
    h += '<p class=hint>كلمة سر النسخة (لو مشفّرة): <input name=pass type=password dir=ltr style="width:200px" placeholder="لو غير مشفّرة اتركه فاضي"></p>';
    h += '</form>';
    h += '<p class=hint>أو اختار ملف من الجهاز (نفس الملف التي نزّلته من الإيميل):</p>';
    h += '<p><label class=filebtn for=bk-file>📁 اختيار ملف النسخة</label><input type=file id=bk-file onchange="restUpload(this)" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;clip-path:inset(50%);inset-inline-start:0;top:0"> <span id=bk-fname class=hint>لا يوجد ملف مختار</span></p>';
    h += '<div id=nh-bk-rres class=hint></div>';
    return h;
  }

  var CL = null;
  async function bkLoad() {
    try { BK = await req('/api/bk/status', { timeout: 20000 }); }
    catch (e) { BK = { ok: false, local: {}, mail: { last: { at: new Date().toISOString(), ok: false, err: e.message } }, enc: {} }; }
    try { CL = await req('/api/close/status', { timeout: 20000 }); } catch (e2) { CL = { ok: false, cfg: {}, log: [] }; }
    bkPaint();
  }
  function bkPaint() {
    var a = document.getElementById('nh-bk-body'); if (a) a.innerHTML = bkBody();
    var b = document.getElementById('nh-lb-body'); if (b) b.innerHTML = lbBody();
    var c = document.getElementById('nh-ml-body'); if (c) c.innerHTML = mlBody();
    var d = document.getElementById('nh-enc-body'); if (d) d.innerHTML = encBody();
    var e2 = document.getElementById('nh-cl-body'); if (e2) e2.innerHTML = closeBody();
  }
  function bkLoadSoon(n) {
    Promise.resolve().then(function () {
      if (!document.getElementById('nh-bk-body')) { if ((n || 0) < 12) setTimeout(function () { bkLoadSoon((n || 0) + 1); }, 40); return; }
      bkLoad();
    });
  }
  function bkMsg(id, txt) { var e = document.getElementById(id || 'nh-bk-res'); if (e) e.innerHTML = txt; }

  window.bkTestNow = async function () {
    bkMsg('nh-bk-res', 'بجرب… (نسخة + نقل + رفع) — ممكن ياخد دقيقة');
    try {
      var r = await req('/api/bk/test', { method: 'POST', body: JSON.stringify({ what: 'all' }), timeout: 240000 });
      var L = r.local || {}, M = r.mail || {};
      var t = [];
      if (L.snap) t.push('النسخة: <b>' + clEsc(L.snap.day || '') + '</b> · ' + clKb(L.snap.size || 0));
      if (L.verify) t.push('التحقق: ' + (L.verify.ok ? clOk(1) + ' (' + (+L.verify.rows || 0) + ' سجل)' : clOk(0) + ' — ' + clEsc(L.verify.err || '')));
      if (L.copy) t.push('النقل: ' + (L.copy.ok ? clOk(1) + ' → <span dir=ltr>' + clEsc(L.copy.dir || '') + '</span> · ' + clKb(L.copy.size || 0) : clOk(0) + ' — ' + clEsc(L.copy.err || '') + ' <span style="opacity:.7">(ظبط مكان النسخة تحت)</span>'));
      if (M) t.push('الإيميل: ' + (M.ok ? clOk(1) + ' · ' + (+M.parts || 1) + ' رسالة · ' + clKb(M.size || 0) : clOk(0) + ' — ' + clEsc(M.err || '') + ' <span style="opacity:.7">(ظبط الإيميل تحت)</span>'));
      bkMsg('nh-bk-res', t.join('<br>'));
      await bkLoad();
    } catch (e) { bkMsg('nh-bk-res', 'فشلت التجربة: ' + clEsc(e.message)); }
  };
  /* ---------- فحص مكان النسخة ---------- */
  window.bkPathCheck = async function () {
    var box = document.getElementById('nh-pc-res');
    var inp = document.querySelector('#nh-lb-body input[name=dir]');
    var dir = inp ? String(inp.value || '').trim() : '';
    if (box) box.innerHTML = 'بفحص المكان…';
    try {
      var r = await req('/api/backup/pathcheck', { method: 'POST', body: JSON.stringify({ dir: dir }), timeout: 20000 });
      var t = [];
      if (r.err) t.push(clOk(0) + ' ' + clEsc(r.err));
      else {
        t.push(clOk(1) + ' المكان موجود' + (r.created ? ' (أُنشئ الآن)' : ''));
        t.push(r.writable ? (clOk(1) + ' مكتوب عليه فعلًا') : (clOk(0) + ' لا أستطيع أكتب عليه'));
        if (r.free) t.push('المساحة الفاضية: <b>' + clKb(r.free) + '</b>');
      }
      if (r.systemDrive) t.push('<span style="color:#b3261e"><b>⚠ المكان على درايف النظام (C:) — لو تعطّل الجهاز أو مُسح الويندوز، تضيع هذه النسخة معه. الأفضل درايف آخر أو ذاكرة USB.</b></span>');
      if (box) box.innerHTML = t.join('<br>');
    } catch (e) { if (box) box.innerHTML = clOk(0) + ' فشل الفحص: ' + clEsc(e.message); }
  };

  /* ---------- عند إغلاق الخادم: نسخة + ذاكرة USB + إيميل ---------- */
  function closeBody() {
    var c = CL || {};
    var cfg = c.cfg || {};
    var h = '<p class=hint>لما الخادم يُغلق (زر الإغلاق أو قفل النافذة أو إطفاء الكمبيوتر)، يعمل نسخة اليوم، وينسخها على أول ذاكرة USB موصولة، ويرسلها على الإيميل — كل هذا لو مفعّل. لو أي شيء فشلت بتتسجل هنا والبرنامج بيكمّل عادي.</p>';
    h += '<p class=hint>'
      + '<label style="margin-inline-start:12px"><input type=checkbox id=cl-snap ' + (cfg.on !== false ? 'checked' : '') + '> نسخة محلية</label>'
      + '<label style="margin-inline-start:12px"><input type=checkbox id=cl-usb ' + (cfg.usb !== false ? 'checked' : '') + '> نسخ على الذاكرة USB</label>'
      + '<label style="margin-inline-start:12px"><input type=checkbox id=cl-mail ' + (cfg.mail !== false ? 'checked' : '') + '> إرسال على الإيميل</label>'
      + '</p>';
    h += '<p><button type=button class=add onclick="clSave()">حفظ</button> '
      + '<button type=button class=add grey onclick="clNow()">🧪 جرّب تسلسل الإغلاق الآن</button></p>';
    h += '<div id="nh-cl-res" class=hint></div>';
    var d = (c.drives || []);
    h += '<p class=hint>الوحدات USB الموصولة الآن: <b>' + (d.length ? d.map(function (x) { return clEsc(x.root + (x.label ? ' (' + x.label + ')' : '')); }).join(' · ') : 'لا يوجد') + '</b></p>';
    var u = c.usb || null;
    if (u) h += '<p class=hint>آخر نسخ على ذاكرة USB: ' + (u.ok ? clOk(1) + ' · ' + clEsc(u.drive || '') + ' · ' + clEsc(u.file || '') : clOk(0) + ' — ' + clEsc(u.err || '')) + ' · ' + clDate(u.at) + '</p>';
    var lg = (c.log || []);
    if (lg.length) {
      h += '<table class=grid><tr><th>الوقت</th><th>الخطوة</th><th>النتيجة</th><th>التفاصيل</th></tr>'
        + lg.slice().reverse().map(function (x) {
          return '<tr><td>' + clDate(x.at) + '</td><td>' + clEsc(x.step || '') + '</td><td>' + clOk(x.ok) + '</td><td style="font-size:12px">' + clEsc(x.detail || '') + '</td></tr>';
        }).join('') + '</table>';
    } else h += '<p class=hint>لا يوجد بعد إغلاق سُجّل.</p>';
    return h;
  }
  window.clSave = async function () {
    var g = function (id) { var e = document.getElementById(id); return e ? !!e.checked : true; };
    var body = { on: g('cl-snap'), usb: g('cl-usb'), mail: g('cl-mail') };
    try { await req('/api/close/cfg', { method: 'POST', body: JSON.stringify(body), timeout: 20000 }); await bkLoad(); bkMsg('nh-cl-res', clOk(1) + ' حُفظ'); }
    catch (e) { bkMsg('nh-cl-res', clOk(0) + ' ' + clEsc(e.message)); }
  };
  window.clNow = async function () {
    bkMsg('nh-cl-res', 'بجرّب تسلسل الإغلاق… (نسخة + ذاكرة USB + إيميل)');
    try {
      var r = await req('/api/close/now', { method: 'POST', body: '{}', timeout: 180000 });
      var res = (r && r.result) || {};
      var t = (res.steps || []).map(function (st) {
        var nm = st.step === 'snapshot' ? 'نسخة محلية' : (st.step === 'usb' ? 'الذاكرة USB' : 'الإيميل');
        if (st.ok && st.skipped) return nm + ': ' + clOk(1) + ' نسخة اليوم موجودة';
        if (st.ok) return nm + ': ' + clOk(1) + ' ' + clEsc(st.drive || st.name || st.file || '');
        return nm + ': ' + clOk(0) + ' ' + clEsc(st.err || '');
      });
      await bkLoad();
      bkMsg('nh-cl-res', t.join('<br>') + (res.ms != null ? '<br><span style="opacity:.7">(' + res.ms + ' مللي ثانية)</span>' : ''));
    } catch (e) { bkMsg('nh-cl-res', clOk(0) + ' ' + clEsc(e.message)); }
  };

  window.bkPrint = function () {
    var c = BK; if (!c) return;
    var L = c.local || {}, M = c.mail || {}, E = c.enc || {};
    var rows = [
      ['آخر نسخة محلية', L.last ? clDate(L.last.at) + ' — ' + clKb(L.last.size) : 'لا يوجد بعد'],
      ['مكان النسخة', L.dir || '—'],
      ['ميعاد النسخة اليومي', hhmmOf(L.time)],
      ['عدد النسخ المحفوظة', String(+L.keep || 0)],
      ['آخر نقل للمكان التاني', (L.copy && L.copy.day) ? (L.copy.ok ? 'تمام — ' + clDate(L.copy.at) : 'فشل — ' + (L.copy.err || '')) : 'لا يوجد بعد'],
      ['آخر رفع على الإيميل', M.last ? (((M.last.state || (M.last.ok ? 'ok' : 'failed')) === 'ok' ? 'تمام' : ((M.last.state === 'uncertain') ? 'غير مؤكد — راجع بريدك' : 'فشل')) + ' — ' + clDate(M.last.at) + ' — ' + (+M.last.parts || 1) + ' رسالة') : 'لا يوجد بعد'],
      ['إيميل المستلم', M.to || '—'],
      ['التشفير', (E.on && E.hasPass) ? 'مشغّل' : 'مقفول']
    ];
    var body = '<table class=grid><tr><th>البند</th><th>الحالة</th></tr>'
      + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
    try { accPrint(PRINT.doc({ title: 'حالة النسخ الاحتياطي', sub: 'سجل حالة النسخ — للصيانة', body: body, signs: ['مسؤول النظام', 'مدير المستشفى'] }), 'حالة النسخ الاحتياطي'); }
    catch (e) { alert('تعذرت الطباعة: ' + e.message); }
  };

  window.lbSave = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    try {
      await req('/api/local', { method: 'POST', body: JSON.stringify({ dir: String(f.get('dir') || '').trim(), keep: +f.get('keep') || 14, time: String(f.get('time') || '23:00') }), timeout: 60000 });
      await bkLoad(); clMsg('حُفظت إعدادات النسخة');
    } catch (e) { clMsg(e.message); bkLoad(); }
  };
  window.lbNow = async function () {
    clMsg('بعمل نسخة…');
    try { var r = await req('/api/local/now', { method: 'POST', body: '{}', timeout: 180000 }); await bkLoad(); clMsg('أُنشئت نسخة ' + ((r.snap && r.snap.day) || '')); }
    catch (e) { clMsg('فشل: ' + e.message); }
  };
  window.mlSave = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    var t = /^([0-2]?\d):([0-5]\d)$/.exec(String(f.get('time') || ''));
    var body = { host: f.get('host'), port: +f.get('port'), secure: (+f.get('port') === 465), user: f.get('user'), to: f.get('to'), on: !!f.get('on'), keep: +f.get('keep') || 30 };
    if (t) { body.hour = +t[1]; body.min = +t[2]; }
    var pw = String(f.get('pass') || '').trim();
    if (pw) body.pass = pw;
    try { await req('/api/mail', { method: 'POST', body: JSON.stringify(body), timeout: 60000 }); await bkLoad(); clMsg('حُفظ'); }
    catch (e) { clMsg(e.message); bkLoad(); }
  };
  window.mlTest = async function () {
    clMsg('ببعت تجربة…');
    try { var r = await req('/api/mail/test', { method: 'POST', body: '{}', timeout: 120000 }); clMsg(r.ok ? 'التجربة اترسلت — بص على الإيميل' : 'فشلت: ' + (r.error || '')); await bkLoad(); }
    catch (e) { clMsg('فشلت: ' + e.message); bkLoad(); }
  };
  window.encSave = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    var body = { on: !!f.get('on') };
    var pw = String(f.get('pass') || '').trim();
    if (pw) body.pass = pw;
    if (body.on && !pw && !(BK && BK.enc && BK.enc.hasPass)) { clMsg('اكتب كلمة السر الأول'); return false; }
    try { var r = await req('/api/bk/enc', { method: 'POST', body: JSON.stringify(body), timeout: 60000 }); await bkLoad(); clMsg('حُفظ التشفير: ' + (r.on ? 'شغّال' : 'مقفول')); }
    catch (e) { clMsg(e.message); }
    return false;
  };
  window.encClear = async function () {
    if (!confirm('هتشيل كلمة سر التشفير؟ النسخ الجديدة ستُكتب من غير تشفير.')) return;
    try { await req('/api/bk/enc', { method: 'POST', body: JSON.stringify({ on: false, clearPass: true }), timeout: 60000 }); await bkLoad(); clMsg('أُزيلت كلمة السر'); }
    catch (e) { clMsg(e.message); }
  };
  window.restPath = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    var p = String(f.get('path') || '').trim();
    if (!p) { clMsg('اكتب مسار الملف'); return false; }
    if (!confirm('هترجع كل البيانات من الملف:\n' + p + '\n\nالبرنامج هياخد نسخة أمان من الوضع الحالي الأول.\nالبيانات التي اتكتبت بعد تاريخ النسخة هتتشال.\n\nنكمل؟')) return false;
    bkMsg('nh-bk-rres', 'برجع…');
    try {
      var r = await req('/api/bk/restore', { method: 'POST', body: JSON.stringify({ path: p, pass: String(f.get('pass') || '') }), timeout: 300000 });
      if (!r.ok) { bkMsg('nh-bk-rres', 'فشل: ' + clEsc(r.error || '')); return false; }
      bkMsg('nh-bk-rres', 'رجعت ✅ (' + (r.kind === 'db' ? (+r.rows || 0) + ' سجل · ' + (+r.users || 0) + ' مستخدم' : 'نسخة JSON') + ') — نسخة الأمان: <span dir=ltr>' + clEsc(r.safety || '') + '</span> — بعيد التحميل…');
      setTimeout(function () { location.reload(); }, 1500);
    } catch (e) { bkMsg('nh-bk-rres', 'فشل: ' + clEsc(e.message)); }
    return false;
  };
  window.restUpload = async function (inp) {
    var f = inp.files && inp.files[0];
    if (!f) return;
    var nm = document.getElementById('bk-fname'); if (nm) nm.textContent = f.name + ' · ' + clKb(f.size);
    if (!confirm('هترجع كل البيانات من الملف:\n' + f.name + '\n\nالبرنامج هياخد نسخة أمان من الوضع الحالي الأول.\nنكمل؟')) { inp.value = ''; return; }
    var pw = '';
    try { var e = document.getElementById('bk-file-pass'); if (e) pw = String(e.value || ''); } catch (_) {}
    if (!pw) { pw = prompt('لو الملف مشفّر اكتب كلمة السر (لو غير مشفّر اتركه فاضي):') || ''; }
    bkMsg('nh-bk-rres', 'برفع الملف وبرجع… (' + clKb(f.size) + ')');
    try {
      var r = await fetch('/api/bk/restore-upload', { method: 'POST', headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/octet-stream', 'x-bk-pass': encodeURIComponent(pw) }, body: f });
      var j = null; try { j = await r.json(); } catch (_) {}
      if (!j || !j.ok) { bkMsg('nh-bk-rres', 'فشل: ' + clEsc((j && j.error) || ('HTTP ' + r.status))); return; }
      bkMsg('nh-bk-rres', 'رجعت ✅ (' + (j.kind === 'db' ? (+j.rows || 0) + ' سجل · ' + (+j.users || 0) + ' مستخدم' : 'نسخة JSON') + ') — نسخة الأمان: <span dir=ltr>' + clEsc(j.safety || '') + '</span> — بعيد التحميل…');
      setTimeout(function () { location.reload(); }, 1500);
    } catch (e) { bkMsg('nh-bk-rres', 'فشل: ' + clEsc(e.message)); }
  };

  window.cloudPanel = function () {
    var st = mode;
    var txt = st === 'bad' ? '⚠ لا يوجد اتصال بالخادم' : (hasPending() ? 'يُحفظ…' : 'متصل · كل شيء محفوظ');
    var ips = location.host || '';
    var h = '<h3>🖥 الخادم</h3><div class="panel">' +
      '<p class=hint>البرنامج يعمل من الخادم، وكل الأجهزة بتقرا وتكتب عليه. لا يوجد نسخة من بيانات المرضى على الأجهزة.</p>' +
      '<p class=hint>عنوان الخادم على هذا الجهاز: <b dir=ltr>' + ips + '</b></p>' +
      '<p class=hint>افتح من أي جهاز على نفس الشبكة: <b dir=ltr id="nh-lan">' + (lanUrls() || '…') + '</b><br>نفس العنوان مكتوب أيضًا في ملف data\\addresses.txt جنب البرنامج.</p>' +
      '<p class=hint>الحالة: <b>' + txt + '</b>' + (lastOkAt ? ' · آخر حفظ ' + hhmm() : '') + '</p>' +
      '<p class=hint>رقم آخر تعديل على البيانات: <b>' + VER + '</b></p>' +
      '</div>' +
      '<h3>💾 حالة النسخ الاحتياطي</h3><div class="panel"><div id="nh-bk-body">' + bkBody() + '</div></div>' +
      '<h3>📋 تقرير حالة اليوم</h3><div class="panel"><div id="nh-daily-body">' + dailyBody() + '</div></div>' +
      '<h3>🧾 سجل الأخطاء</h3><div class="panel">' + logsBody() + '</div>' +
      '<h3>🗂 النسخة المحلية اليومية</h3><div class="panel"><div id="nh-lb-body">' + lbBody() + '</div></div>' +
      '<h3>🔌 عند إغلاق الخادم</h3><div class="panel"><div id="nh-cl-body">' + closeBody() + '</div></div>' +
      '<h3>📧 النسخة اليومية على الإيميل</h3><div class="panel"><div id="nh-ml-body">' + mlBody() + '</div></div>' +
      '<h3>🔒 تشفير النسخ</h3><div class="panel"><div id="nh-enc-body">' + encBody() + '</div></div>' +
      '<h3>♻️ الرجوع من نسخة</h3><div class="panel">' + restBody() + '</div>' +
      '<h3>☁ النسخة اليومية على السحابة</h3><div class="panel">' +
      '<p class=hint>الأساس دائمًا: النسخة التي بتنزل على ذاكرة USB أو جهاز تاني (زر «نزّل نسخة» تحت). التي هنا نسخة زيادة برّه المكان — مشفّرة، وبتطلع لوحدها كل يوم بالليل على مشروع Firebase الخاص بك.</p>' +
      '<div id="nh-cloud-body">' + clBody() + '</div></div>';
    clLoadSoon();
    lanLoad();
    bkLoadSoon();
    return h;
  };

  /* عنوان الشبكة: بنجيبه من الخادم ثم نرسمه في مكانه (غير وقت بناء اللوحة) */
  function lanLoad(n) {
    Promise.resolve().then(async function () {
      if (!LAN.length) {
        try { var r = await req('/api/address', { timeout: 8000 }); if (r.lan && r.lan.length) LAN = r.lan; if (+r.port) SPORT = +r.port; } catch (e) {}
      }
      var el = document.getElementById('nh-lan');
      if (!el) { if ((n || 0) < 12) setTimeout(function () { lanLoad((n || 0) + 1); }, 40); return; }
      el.textContent = lanUrls() || 'بعد غير معروف — بص على الشباك الأسود';
    });
  }

  /* عناوين الشبكة التي الأجهزة الأخرى تفتحها (ترجع من الخادم) */
  function lanUrls() {
    if (!LAN.length) return '';
    var p = SPORT || location.port || 80;
    return LAN.map(function (ip) { return 'http://' + ip + ':' + p; }).join('   ·   ');
  }

  /* بنحمّل حالة السحابة بعد ما اللوحة تتحط في الصفحة — ميكروتاسك بدل التايمر */
  function clLoadSoon(n) {
    Promise.resolve().then(function () {
      if (!document.getElementById('nh-cloud-body')) { if ((n || 0) < 10) setTimeout(function () { clLoadSoon((n || 0) + 1); }, 40); return; }
      clLoad();
    });
  }

  window.addEventListener('beforeunload', function (e) {
    if (hasPending()) { e.preventDefault(); e.returnValue = 'بعد فيه شغل غير محفوظ على الخادم'; return e.returnValue; }
  });
  window.addEventListener('online', function () { if (hasPending()) { failN = 0; doFlush(); } });
  window.addEventListener('offline', function () { if (hasPending()) setBar('bad', 'لا يوجد اتصال بالخادم — ما كتبته لم يُحفظ بعد'); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && hasPending()) { failN = 0; doFlush(); } });
})();
