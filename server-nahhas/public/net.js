/* net.js — طبقة الاتصال بالسيرفر (نسخة المستشفى بالسيرفر)
   بتحمّل قبل app.js وبتدي البرنامج: قراءة البيانات من السيرفر، حفظ بتأكيد من السيرفر،
   وحالة اتصال واضحة. مفيش أي نسخة من بيانات المرضى على الجهاز. */
(function () {
  'use strict';
  var TK = 'nh.tk', DEVK = 'nh.dev', SKEY = 'nahhas.session';
  var S = null, USERS = { ver: 1, users: [] }, VER = 0, SLOT = 0, NEEDSETUP = false;
  var LAN = [], SPORT = 0;
  var TOKEN = localStorage.getItem(TK) || '';
  var BASE = new Map(), MB = { cfg: 'null', govs: 'null', ids: 'null' };
  var sending = false, frozen = null, failN = 0, mode = 'boot', lastOkAt = 0;
  var saveT = null, retryT = null, pollT = null, booted = false;

  /* ---------- أدوات ---------- */
  var ARRS = ['patients', 'appts', 'invoices', 'pays', 'items', 'moves', 'expenses', 'closings', 'clinics', 'doctors', 'services', 'govs', 'departments', 'ors', 'beds', 'admissions', 'er', 'surgeries', 'orders', 'suppliers', 'purchases', 'employees', 'att', 'payrolls', 'payers', 'compPays'];
  function colls() { try { return ARR; } catch (e) { return ARRS; } }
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
      'padding:6px 14px;font:600 13px/1.5 Cairo,system-ui,Tahoma,Arial,sans-serif;direction:rtl;',
      'box-shadow:0 -2px 10px rgba(0,0,0,.12);transition:background .2s}',
      '#nh-bar .nh-dot{width:9px;height:9px;border-radius:50%;background:#fff;flex:0 0 auto}',
      '#nh-bar .nh-txt{flex:1 1 auto}',
      '#nh-bar .nh-addr{opacity:.85;font-weight:600;white-space:nowrap}',
      '#nh-bar .nh-btn{background:rgba(255,255,255,.22);color:#fff;border:0;border-radius:6px;padding:3px 10px;',
      'font:inherit;cursor:pointer;display:none}',
      '#nh-bar.nh-bad{background:#B42318;color:#fff}#nh-bar.nh-bad .nh-btn{display:inline-block}',
      '#nh-bar.nh-ok{background:#1F7A3F;color:#fff}',
      '#nh-bar.nh-work{background:#2C58B7;color:#fff}',
      '#nh-bar.nh-boot{background:#5a6478;color:#fff}',
      '#nh-bar.nh-idle{background:#5a6478;color:#fff}',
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
    d.innerHTML = '<span class="nh-dot"></span><span class="nh-txt">بيدور على السيرفر…</span>' +
      '<button class="nh-btn" onclick="nhRetry()">حاول تاني</button>' +
      '<span class="nh-addr">' + (location.host || '') + '</span>';
    document.body.appendChild(d);
    return d;
  }
  function setBar(kind, txt) {
    mode = kind;
    var d = bar();
    d.className = 'nh-' + kind;
    var t = d.querySelector('.nh-txt'); if (t) t.textContent = txt;
  }
  function okBar() { lastOkAt = Date.now(); setBar('ok', 'متصل بالسيرفر · محفوظ ' + hhmm()); }

  /* ---------- قواعد البيانات في الذاكرة ---------- */
  function setBase(remote) {
    BASE = new Map();
    colls().forEach(function (c) {
      var m = new Map();
      (remote[c] || []).forEach(function (r) { m.set(+r.id, JSON.stringify(r)); });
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
      for (const r of p.ops[coll]) m.set(+r.id, JSON.stringify(r));
    }
    for (const coll in p.del) {
      const m = BASE.get(coll); if (!m) continue;
      for (const id of p.del[coll]) m.delete(+id);
    }
    if (p.meta.cfg !== undefined) MB.cfg = JSON.stringify(p.meta.cfg);
    if (p.meta.govs !== undefined) MB.govs = JSON.stringify(p.meta.govs);
    if (p.meta.ids !== undefined) MB.ids = JSON.stringify(p.meta.ids);
  }

  function buildPayload() {
    if (!S) return null;
    var ops = {}, del = {}, newIds = {};
    colls().forEach(function (c) {
      var b = BASE.get(c) || new Map();
      var cur = new Map();
      (S[c] || []).forEach(function (r) { cur.set(+r.id, JSON.stringify(r)); });
      /* 0.7.5 soft delete: tombstones live in S._del and must stay as rows, never as deletes */
      ((S._del && S._del[c]) || []).forEach(function (r) { if (r && r.id != null) cur.set(+r.id, JSON.stringify(r)); });
      cur.forEach(function (j, id) {
        if (b.get(id) !== j) {
          (ops[c] = ops[c] || []).push(JSON.parse(j));
          if (!b.has(id)) (newIds[c] = newIds[c] || []).push(id);
        }
      });
      var rm = [];
      b.forEach(function (v, id) { if (!cur.has(id)) rm.push(id); });
      if (rm.length) del[c] = rm;
    });
    var meta = {};
    if (JSON.stringify(S.cfg || null) !== MB.cfg) meta.cfg = S.cfg;
    if (JSON.stringify(S.govs || null) !== MB.govs) meta.govs = S.govs;
    if (JSON.stringify(S._id || null) !== MB.ids) meta.ids = S._id;
    if (!Object.keys(ops).length && !Object.keys(del).length && !Object.keys(meta).length) return null;
    return { saveId: uid(), ops: ops, del: del, newIds: newIds, meta: meta, baseVersion: VER };
  }

  function busyUI() {
    var ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
    if (document.querySelector('.swal2-container,.nh-gate')) return true;
    return false;
  }
  function safeRender() {
    if (typeof window.render === 'function' && !document.hidden && !busyUI()) { try { window.render(); } catch (e) { console.warn(e); } }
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
    setBar('work', 'بيتحفظ على السيرفر…');
    var p = frozen;
    try {
      var r = await req('/api/save', { method: 'POST', body: JSON.stringify(p) });
      frozen = null; sending = false; failN = 0;
      applyAcked(p);
      VER = +r.version || VER;
      if (r.fixed && r.fixed.length) {
        r.fixed.forEach(function (f) {
          var inv = (S.invoices || []).filter(function (v) { return +v.id === +f.id; })[0];
          if (inv) inv.no = f.no;
        });
        if (typeof toast === 'function') toast('رقم فاتورة كان مستخدم على جهاز تاني — اتسجل برقم ' + r.fixed[0].no);
      }
      var again = buildPayload();
      if (again) { okBar(); setBar('work', 'بيتحفظ على السيرفر…'); frozen = again; sending = false; doFlush(); return; }
      okBar();
      // لو جهاز تاني حفظ في نفس الوقت
      req('/api/version').then(function (v) { if (+v.version > VER) pollNow(); }).catch(function () {});
    } catch (e) {
      sending = false;
      if (e.status === 409) {
        frozen = null;
        pull(false).then(function () {
          setBar('bad', 'في تعارض مع جهاز تاني في نفس السجل — البيانات اللي كتبتها على الشاشة. اقفل الصفحة وافتحها تاني.');
        });
        return;
      }
      if (e.status === 401) {
        frozen = null;
        setBar('bad', 'الجلسة انتهت — سجّل دخول تاني');
        return;
      }
      failN++;
      setBar('bad', 'مفيش اتصال بالسيرفر — اللي كتبته لسه مش محفوظ');
      clearTimeout(retryT);
      retryT = setTimeout(function () { doFlush(); }, Math.min(15000, 1500 * Math.pow(2, Math.min(failN, 4))));
    }
  }
  function hasPending() {
    if (sending || frozen) return true;
    try { return !!buildPayload(); } catch (e) { return false; }
  }

  /* ---------- السحب من السيرفر ---------- */
  function mergeRemote(remote) {
    if (!S) { S = remote; setBase(remote); return true; }
    var changed = false;
    colls().forEach(function (c) {
      var b = BASE.get(c) || new Map();
      var local = new Map();
      (S[c] || []).forEach(function (r) { local.set(+r.id, r); });
      var dirty = new Set();
      local.forEach(function (r, id) { if (b.get(id) !== JSON.stringify(r)) dirty.add(id); });
      var rem = remote[c] || [];
      var remIds = new Set(rem.map(function (r) { return +r.id; }));
      var out = [];
      rem.forEach(function (r) {
        var id = +r.id;
        if (dirty.has(id)) { out.push(local.get(id)); changed = true; }
        else {
          var old = local.get(id);
          if (!old || JSON.stringify(old) !== JSON.stringify(r)) changed = true;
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
    return changed;
  }

  async function pull(full) {
    try {
      var r = await req('/api/state');
      VER = +r.version || 0;
      if (r.lan && r.lan.length) LAN = r.lan;
      if (+r.port) SPORT = +r.port;
      var changed = mergeRemote(r.state);
      if (changed && full !== false) safeRender();
      if (mode === 'bad') okBar();
      return true;
    } catch (e) {
      if (e.status === 401) { setBar('bad', 'الجلسة انتهت — سجّل دخول تاني'); return false; }
      setBar('bad', 'مفيش اتصال بالسيرفر' + (hasPending() ? ' — اللي كتبته لسه مش محفوظ' : ''));
      return false;
    }
  }
  function pollNow() { pull(true); }
  function startPoll() {
    clearInterval(pollT);
    pollT = setInterval(async function () {
      if (document.hidden || sending || frozen) return;
      try {
        var v = await req('/api/version', { timeout: 8000 });
        if (+v.version > VER) await pull(true);
        else if (mode === 'bad') { okBar(); if (hasPending()) doFlush(); }
      } catch (e) {
        if (hasPending()) setBar('bad', 'مفيش اتصال بالسيرفر — اللي كتبته لسه مش محفوظ');
        else setBar('bad', 'مفيش اتصال بالسيرفر');
      }
    }, 4000);
  }

  /* ---------- شاشة مفيش اتصال ---------- */
  function offlineScreen(msg) {
    css();
    document.body.innerHTML = '<div class="nh-gate"><h2>مفيش اتصال بالسيرفر</h2>' +
      '<p>البرنامج بيقرا ويكتب على السيرفر، فمش بيفتح من غير اتصال — ومفيش نسخة على الجهاز عشان البيانات ما تتفرقش.</p>' +
      '<p>اتأكد إن جهاز السيرفر شغال، وإن الجهاز ده على نفس شبكة المستشفى.<br>العنوان: <code>' + (location.origin || '') + '</code></p>' +
      '<p style="font-size:13px;opacity:.85">لو السيرفر على جهاز المستشفى ومش شغال: افتح البرنامج من <code>start.cmd</code>، أو فعّل «التشغيل التلقائي مع ويندوز» من الإعدادات مرة واحدة عشان يقوم لوحده كل مرة.</p>' +
      '<p style="opacity:.7;font-weight:600">' + (msg || '') + '</p>' +
      '<button onclick="location.reload()">حاول تاني</button></div>';
  }

  /* ---------- الواجهة اللي البرنامج بيستخدمها ---------- */
  var NH = window.NH = {
    state: function () { return S; },
    init: function (s) { S = s; if (!BASE.size) setBase({}); },
    users: function () { return USERS; },
    session: function () { try { return JSON.parse(localStorage.getItem(SKEY)); } catch (e) { return null; } },
    setSession: function (u) { localStorage.setItem(SKEY, JSON.stringify({ u: u, t: Date.now() })); },
    clearSession: function () { localStorage.removeItem(SKEY); localStorage.removeItem(TK); TOKEN = ''; req('/api/logout', { method: 'POST' }).catch(function () {}); },
    slot: function () { return SLOT; },
    needSetup: function () { return NEEDSETUP; },
    version: function () { return VER; },
    pending: hasPending,
    online: function () { return mode === 'ok' || mode === 'work'; },

    save: function (s) { if (s) S = s; flush(120); },

    /* 0.10.0 — تحديث البرنامج */
    hello: async function () { return await req('/api/hello', { timeout: 6000 }); },
    updateCheck: async function () {
      try { return await req('/api/update/check', { method: 'POST', body: '{}', timeout: 30000 }); }
      catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },
    updateInfo: async function () { try { return await req('/api/update/info', { timeout: 20000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    updateFromFile: async function (file) {
      try {
        const r = await fetch('/api/update/file', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/zip' }, body: file });
        const j = await r.json().catch(function () { return {}; });
        if (!r.ok) return { ok: false, error: (j && (j.error || j.msg)) || ('HTTP ' + r.status) };
        return j;
      } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },
    backupVerify: async function () { try { return await req('/api/backup/verify', { method: 'POST', body: '{}', timeout: 60000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    serviceStatus: async function () { try { return await req('/api/service/status', { timeout: 20000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    serviceInstall: async function () { try { return await req('/api/service/install', { method: 'POST', body: '{}', timeout: 60000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    serviceRemove: async function () { try { return await req('/api/service/remove', { method: 'POST', body: '{}', timeout: 60000 }); } catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; } },
    updateApply: async function () {
      try { return await req('/api/update/apply', { method: 'POST', body: '{}', timeout: 180000 }); }
      catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },
    updateRollback: async function () {
      try { return await req('/api/update/rollback', { method: 'POST', body: '{}', timeout: 180000 }); }
      catch (e) { return { ok: false, error: (e && e.message) || 'خطأ' }; }
    },

    login: async function (u, p) {
      try {
        var r = await req('/api/login', { method: 'POST', body: JSON.stringify({ u: u, p: p }) });
        TOKEN = r.token; localStorage.setItem(TK, TOKEN);
        if (r.users) USERS = { ver: 1, users: r.users };
        await NH.loadState();
        okBar();
        return { ok: true, u: r.u };
      } catch (e) {
        return { ok: false, msg: (e.body && e.body.msg) || e.message || 'مش عارف أسجل دخول' };
      }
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
        if (typeof warn === 'function') warn((e.body && e.body.error) || 'مش عارف أحفظ المستخدمين على السيرفر', 'المستخدمين');
      });
    },

    loadState: async function () {
      var r = await req('/api/bootstrap');
      VER = +r.version || 0;
      S = r.state && Object.keys(r.state).length ? r.state : null;
      USERS = { ver: 1, users: r.users || [] };
      setBase(S || {});
      if (!S) { S = (typeof emptyState === 'function') ? emptyState() : {}; flush(50); }
      if (!localStorage.getItem(DEVK)) {
        try { var d = await req('/api/device', { method: 'POST' }); localStorage.setItem(DEVK, String(d.slot)); } catch (e) {}
      }
      SLOT = +(localStorage.getItem(DEVK) || 0) || 0;
      return r;
    },

    backupDownload: async function () {
      try {
        var r = await req('/api/backup', { timeout: 60000 });
        var blob = new Blob([JSON.stringify(r)], { type: 'application/json' });
        var d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
        var name = 'nahhas-backup-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click();
        setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 2500);
        try { localStorage.setItem('nahhas.backup.at', String(Date.now())); } catch (e) {}
        return name;
      } catch (e) {
        if (typeof warn === 'function') warn((e.body && e.body.error) || 'مش عارف أجيب النسخة من السيرفر', 'النسخة');
        return null;
      }
    },

    restore: async function (payload) {
      try {
        await req('/api/restore', { method: 'POST', body: JSON.stringify({ payload: payload }), timeout: 120000 });
        frozen = null;
        await NH.loadState();
        return { ok: true };
      } catch (e) { return { ok: false, msg: (e.body && e.body.error) || 'مش عارف أرجّع النسخة' }; }
    },

    boot: async function () {
      css(); bar();
      var hello = null;
      for (var i = 0; i < 4; i++) {
        try { hello = await req('/api/hello', { timeout: 6000 }); break; } catch (e) { await sleep(500); }
      }
      if (!hello) { offlineScreen(); return; }
      NEEDSETUP = !!hello.setup;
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
    if (!c) return 'بحمّل الحالة…';
    if (!c.email || !c.hasPass || !c.hasPhrase) return 'مش مظبوطة — محتاجة إعداد مرة واحدة (الخطوات في CLOUD-SETUP-AR.txt).';
    if (!c.on) return 'الرفع الليلي متوقف.';
    if (c.todayDone) return 'تمام — نسخة النهاردة مرفوعة (' + clKb(c.lastSize) + ').';
    if (c.lastErr) return 'آخر محاولة فشلت: ' + c.lastErr + ' — هيحاول تاني لوحده.';
    return 'مظبوطة — آخر نسخة مرفوعة: ' + (c.lastDate || 'لسه مفيش') + '.';
  }
  function clBody() {
    var c = CL;
    var h = '<p class=hint>الحالة: <b>' + clLine(c) + '</b></p>';
    if (!c) return h;
    if (!c.email || !c.hasPass || !c.hasPhrase) {
      h += '<form onsubmit="return cloudSaveCfg(event)">' +
        '<input name=email type=email dir=ltr placeholder="إيميل حساب النسخ" value="' + (c.email || '') + '" required>' +
        '<input name=pass type=password dir=ltr placeholder="كلمة سر حساب النسخ" required>' +
        '<input name=phrase type=password dir=ltr placeholder="كلمة سر التشفير — اكتبها واحفظها في مكان آمن" required>' +
        '<input name=keep type=number min=1 max=60 value="' + (c.keep || 14) + '" placeholder="عدد الأيام على السحابة">' +
        '<button class=add>حفظ وتشغيل</button></form>' +
        '<p class=hint>كلمة سر التشفير هي مفتاح النسخ: من غيرها مفيش حد يقدر يفتح النسخة السحابية، ولا إحنا. لو ضاعت، النسخ القديمة مش هتتفتح.</p>';
      return h;
    }
    h += '<p class=hint>الحساب: <b dir=ltr>' + c.email + '</b> · بتفضل على السحابة <b>' + c.keep + '</b> يوم · آخر رفع: <b>' + (clDate(c.lastOk) || 'لسه مفيش') + '</b></p>';
    h += '<p><button class=add onclick="cloudNow()">⬆ ارفع نسخة دلوقتي</button> ' +
      '<button class="add grey" onclick="cloudList()">☁ النسخ اللي على السحابة</button> ' +
      '<button class="add grey" onclick="cloudTest()">اختبر الاتصال</button></p>';
    h += c.on
      ? '<p><button class="add grey" onclick="cloudToggle(0)">وقّف الرفع الليلي</button></p>'
      : '<p><button class=add onclick="cloudToggle(1)">شغّل الرفع الليلي</button></p>';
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
    try { var r = await req('/api/cloud/config', { method: 'POST', body: JSON.stringify(body), timeout: 30000 }); CL = r.status; clPaint(); clMsg('اتظبطت — الرفع الليلي شغال'); }
    catch (e) { clMsg(e.message); clLoad(); }
  };
  window.cloudToggle = async function (v) {
    try { var r = await req('/api/cloud/config', { method: 'POST', body: JSON.stringify({ on: !!v }), timeout: 30000 }); CL = r.status; clPaint(); }
    catch (e) { clMsg(e.message); }
  };
  window.cloudTest = async function () {
    clMsg('بجرب الاتصال…');
    try { var r = await req('/api/cloud/test', { method: 'POST', body: '{}', timeout: 40000 }); clMsg(r.msg || 'الاتصال شغال'); }
    catch (e) { clMsg('فشل: ' + e.message); }
    clLoad();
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
          '<td><button class="add sm" onclick="cloudRestore(\'' + x.date + '\')">رجّع النسخة دي</button></td></tr>';
      }).join('');
      if (box) box.innerHTML = rows
        ? '<table class=grid><tr><th>التاريخ</th><th>الحجم</th><th>قطع</th><th></th></tr>' + rows + '</table>'
        : '<p class=hint>مفيش نسخ على السحابة لسه.</p>';
    } catch (e) { if (box) box.innerHTML = '<p class=hint>فشل: ' + e.message + '</p>'; }
  };
  window.cloudRestore = async function (date) {
    var ok = confirm('هترجع بيانات السيرفر لنسخة يوم ' + date + '.\nكل اللي اتعمل بعد التاريخ ده هيتشال.\n\nخد نسخة محلية الأول لو مش متأكد. نكمل؟');
    if (!ok) return;
    clMsg('برجع من النسخة السحابية…');
    try {
      await req('/api/cloud/restore', { method: 'POST', body: JSON.stringify({ date: date }), timeout: 180000 });
      clMsg('رجعت — البرنامج هيعيد التحميل');
      setTimeout(function () { location.reload(); }, 800);
    } catch (e) { clMsg('فشل: ' + e.message); }
  };

  /* لوحة حالة السيرفر جوه الإعدادات (بدل لوحة السحابة القديمة) */  /* لوحة حالة السيرفر جوه الإعدادات (بدل لوحة السحابة القديمة) */
  /* ---------- النسخة اليومية على الإيميل ---------- */
  var ML = null;
  function mlHours(cur) {
    var o = '';
    for (var i = 0; i < 24; i++) o += '<option value=' + i + (i === (+cur || 0) ? ' selected' : '') + '>' + (i < 10 ? '0' + i : i) + ':00</option>';
    return o;
  }
  function mlBody() {
    var c = ML;
    if (!c) return '<p class=hint>بحمّل…</p>';
    var h = '<p class=hint>السيرفر يبعت نسخة البيانات كل يوم على إيميل انت تحدده. لجيميل: لازم App Password (مش باسورد الإيميل العادي) من myaccount.google.com/apppasswords.</p>';
    h += '<form onsubmit="return mlSave(event)">';
    h += '<p class=hint>السيرفر: <input name=host dir=ltr style="width:200px" value="' + clEsc(c.host || 'smtp.gmail.com') + '"> البورت: <input name=port dir=ltr style="width:70px" value="' + clEsc(c.port || 465) + '"></p>';
    h += '<p class=hint>إيميل المرسل: <input name=user dir=ltr style="width:250px" value="' + clEsc(c.user || '') + '"></p>';
    h += '<p class=hint>App Password: <input name=pass type=password dir=ltr style="width:250px" placeholder="' + (c.hasPass ? 'محفوظ — سيبه فاضي لو مش عايز تغيره' : 'اكتب الـ App Password') + '"></p>';
    h += '<p class=hint>إيميل المستلم: <input name=to dir=ltr style="width:250px" value="' + clEsc(c.to || '') + '"></p>';
    h += '<p class=hint>ميعاد الإرسال: <select name=hour>' + mlHours(c.hour) + '</select> <label style="margin-inline-start:14px"><input type=checkbox name=on ' + (c.on ? 'checked' : '') + '> شغّل الإرسال اليومي</label></p>';
    h += '<p><button class=add>حفظ</button> <button type=button class=add onclick="mlTest()">جرّب الإيميل</button></p>';
    h += '</form>';
    var l = c.last;
    h += l
      ? '<p class=hint>آخر إرسال: <b>' + (l.ok ? 'تمام' : 'فشل') + '</b> · ' + clDate(l.at) + (l.ok ? (' · ' + ((+l.parts > 1) ? l.parts + ' رسايل' : 'رسالة واحدة')) : (' · ' + clEsc(l.err || ''))) + '</p>'
      : '<p class=hint>لسه مفيش إرسال.</p>';
    if (c.test && !c.test.ok) h += '<p class=hint>آخر تجربة فشلت: ' + clEsc(c.test.err || '') + '</p>';
    return h;
  }
  async function mlLoad() {
    try { ML = await req('/api/mail', { timeout: 15000 }); } catch (e) { ML = { ok: false, last: { at: new Date().toISOString(), ok: false, err: e.message } }; }
    mlPaint();
  }
  function mlPaint() { var b = document.getElementById('nh-ml-body'); if (b) b.innerHTML = mlBody(); }
  function mlLoadSoon(n) {
    Promise.resolve().then(function () {
      if (!document.getElementById('nh-ml-body')) { if ((n || 0) < 10) setTimeout(function () { mlLoadSoon((n || 0) + 1); }, 40); return; }
      mlLoad();
    });
  }
  window.mlSave = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    var body = { host: f.get('host'), port: +f.get('port'), secure: (+f.get('port') === 465), user: f.get('user'), to: f.get('to'), hour: +f.get('hour'), on: !!f.get('on') };
    var pw = String(f.get('pass') || '').trim();
    if (pw) body.pass = pw;
    try { ML = await req('/api/mail', { method: 'POST', body: JSON.stringify(body), timeout: 60000 }); mlPaint(); clMsg('اتحفظ'); }
    catch (e) { clMsg(e.message); mlLoad(); }
  };
  window.mlTest = async function () {
    clMsg('ببعت تجربة…');
    try { var r = await req('/api/mail/test', { method: 'POST', body: '{}', timeout: 90000 }); clMsg(r.ok ? 'التجربة اتبعتت — بص على الإيميل' : 'فشلت: ' + (r.error || '')); await mlLoad(); }
    catch (e) { clMsg('فشلت: ' + e.message); mlLoad(); }
  };

  /* ---------- النسخة المحلية اليومية ---------- */
  var LB = null;
  function clEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]; }); }
  function lbBody() {
    var c = LB;
    if (!c) return '<p class=hint>بحمّل…</p>';
    var last = c.last || null;
    var h = '<p class=hint>السيرفر بيعمل نسخة كاملة من البيانات كل يوم لوحده (ملف قاعدة بيانات جاهز) في فولدر data\\backups على نفس الجهاز.</p>';
    h += '<p class=hint>آخر نسخة محلية: <b>' + (last ? clDate(last.at) + ' · ' + clKb(last.size) : 'لسه مفيش') + '</b>' +
      ' · عدد الملفات: <b>' + (+c.count || 0) + '</b> · بيحتفظ بآخر <b>' + (+c.keep || 14) + '</b> يوم</p>';
    if (c.lastErr && c.lastErr.err) h += '<p class=hint>⚠ آخر محاولة فشلت: ' + clEsc(c.lastErr.err) + '</p>';
    h += '<p class=hint>مكان تاني للنسخة (اختياري) — فولدر على فلاشة أو هارد تاني:</p>' +
      '<form onsubmit="return lbSave(event)"><input name=dir dir=ltr placeholder="F:\\nahhas-backup" value="' + clEsc(c.dir || '') + '">' +
      '<button class=add>حفظ المكان</button></form>';
    if (c.dir) {
      var cp = c.copy || null;
      h += cp && cp.day
        ? (cp.ok ? '<p class=hint>آخر نقل للمكان التاني: <b>تمام</b> · ' + clDate(cp.at) + '</p>'
                 : '<p class=hint>آخر محاولة نقل: <b>ماحصلتش</b> — ' + clEsc(cp.err || '') + ' (هيحاول تاني بكرة لوحده)</p>')
        : '<p class=hint>لسه مفيش محاولة نقل.</p>';
    }
    h += '<p><button class=add onclick="lbNow()">اعمل نسخة دلوقتي</button></p>';
    return h;
  }
  async function lbLoad() {
    try { LB = await req('/api/local', { timeout: 15000 }); } catch (e) { LB = { ok: false, lastErr: { err: e.message } }; }
    lbPaint();
  }
  function lbPaint() { var b = document.getElementById('nh-lb-body'); if (b) b.innerHTML = lbBody(); }
  function lbLoadSoon(n) {
    Promise.resolve().then(function () {
      if (!document.getElementById('nh-lb-body')) { if ((n || 0) < 10) setTimeout(function () { lbLoadSoon((n || 0) + 1); }, 40); return; }
      lbLoad();
    });
  }
  window.lbSave = async function (ev) {
    ev.preventDefault();
    var f = new FormData(ev.target);
    try {
      LB = await req('/api/local', { method: 'POST', body: JSON.stringify({ dir: String(f.get('dir') || '').trim(), keep: (LB && LB.keep) || 14 }), timeout: 60000 });
      lbPaint(); clMsg('اتحفظ المكان');
    } catch (e) { clMsg(e.message); lbLoad(); }
  };
  window.lbNow = async function () {
    clMsg('بعمل نسخة…');
    try { var r = await req('/api/local/now', { method: 'POST', body: '{}', timeout: 120000 }); await lbLoad(); clMsg('اتعملت نسخة ' + ((r.snap && r.snap.day) || '')); }
    catch (e) { clMsg('فشل: ' + e.message); }
  };

  window.cloudPanel = function () {
    var st = mode;
    var txt = st === 'bad' ? '⚠ مفيش اتصال بالسيرفر' : (hasPending() ? 'بيتحفظ…' : 'متصل · كل حاجة محفوظة');
    var ips = location.host || '';
    var h = '<h3>🖥 السيرفر</h3><div class="panel">' +
      '<p class=hint>البرنامج شغال من السيرفر، وكل الأجهزة بتقرا وتكتب عليه. مفيش نسخة من بيانات المرضى على الأجهزة.</p>' +
      '<p class=hint>عنوان السيرفر على الجهاز ده: <b dir=ltr>' + ips + '</b></p>' +
      '<p class=hint>افتح من أي جهاز على نفس الشبكة: <b dir=ltr id="nh-lan">' + (lanUrls() || '…') + '</b><br>نفس العنوان مكتوب كمان في ملف data\\addresses.txt جنب البرنامج.</p>' +
      '<p class=hint>الحالة: <b>' + txt + '</b>' + (lastOkAt ? ' · آخر حفظ ' + hhmm() : '') + '</p>' +
      '<p class=hint>رقم آخر تعديل على البيانات: <b>' + VER + '</b></p>' +
      '</div>' +
      '<h3>💾 النسخة المحلية اليومية</h3><div class="panel"><div id="nh-lb-body">' + lbBody() + '</div></div>' +
      '<h3>📧 النسخة اليومية على الإيميل</h3><div class="panel"><div id="nh-ml-body">' + mlBody() + '</div></div>' +
      '<h3>☁ النسخة اليومية على السحابة</h3><div class="panel">' +
      '<p class=hint>الأساس دايمًا: النسخة اللي بتنزل على فلاشة أو جهاز تاني (زرار «نزّل نسخة» تحت). اللي هنا نسخة زيادة برّه المكان — مشفّرة، وبتطلع لوحدها كل يوم بالليل على مشروع Firebase بتاعك.</p>' +
      '<div id="nh-cloud-body">' + clBody() + '</div></div>';
    clLoadSoon();
    lanLoad();
    lbLoadSoon();
    mlLoadSoon();
    return h;
  };

  /* عنوان الشبكة: بنجيبه من السيرفر وبعدين نرسمه في مكانه (مش وقت بناء اللوحة) */
  function lanLoad(n) {
    Promise.resolve().then(async function () {
      if (!LAN.length) {
        try { var r = await req('/api/address', { timeout: 8000 }); if (r.lan && r.lan.length) LAN = r.lan; if (+r.port) SPORT = +r.port; } catch (e) {}
      }
      var el = document.getElementById('nh-lan');
      if (!el) { if ((n || 0) < 12) setTimeout(function () { lanLoad((n || 0) + 1); }, 40); return; }
      el.textContent = lanUrls() || 'لسه مش معروف — بص على الشباك الأسود';
    });
  }

  /* عناوين الشبكة اللي الأجهزة التانية تفتحها (بترجع من السيرفر) */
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
    if (hasPending()) { e.preventDefault(); e.returnValue = 'لسه فيه شغل مش محفوظ على السيرفر'; return e.returnValue; }
  });
  window.addEventListener('online', function () { if (hasPending()) { failN = 0; doFlush(); } });
  window.addEventListener('offline', function () { if (hasPending()) setBar('bad', 'مفيش اتصال بالسيرفر — اللي كتبته لسه مش محفوظ'); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && hasPending()) { failN = 0; doFlush(); } });
})();
