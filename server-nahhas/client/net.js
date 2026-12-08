/* net.js — طبقة الاتصال بالسيرفر (نسخة المستشفى بالسيرفر)
   بتحمّل قبل app.js وبتدي البرنامج: قراءة البيانات من السيرفر، حفظ بتأكيد من السيرفر،
   وحالة اتصال واضحة. مفيش أي نسخة من بيانات المرضى على الجهاز. */
(function () {
  'use strict';
  var TK = 'nh.tk', DEVK = 'nh.dev', SKEY = 'nahhas.session';
  var S = null, USERS = { ver: 1, users: [] }, VER = 0, SLOT = 0, NEEDSETUP = false;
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

  /* لوحة حالة السيرفر جوه الإعدادات (بدل لوحة السحابة القديمة) */
  window.cloudPanel = function () {
    var st = mode;
    var txt = st === 'bad' ? '⚠ مفيش اتصال بالسيرفر' : (hasPending() ? 'بيتحفظ…' : 'متصل · كل حاجة محفوظة');
    var ips = location.host || '';
    return '<h3>🖥 السيرفر</h3><div class="panel">' +
      '<p class=hint>البرنامج شغال من السيرفر، وكل الأجهزة بتقرا وتكتب عليه. مفيش نسخة من بيانات المرضى على الأجهزة.</p>' +
      '<p class=hint>عنوان السيرفر: <b dir=ltr>' + ips + '</b><br>افتح نفس العنوان من أي جهاز على شبكة المستشفى.</p>' +
      '<p class=hint>الحالة: <b>' + txt + '</b>' + (lastOkAt ? ' · آخر حفظ ' + hhmm() : '') + '</p>' +
      '<p class=hint>عدد النسخ المحفوظة على السيرفر: <b>' + VER + '</b></p>' +
      '</div>';
  };

  window.addEventListener('beforeunload', function (e) {
    if (hasPending()) { e.preventDefault(); e.returnValue = 'لسه فيه شغل مش محفوظ على السيرفر'; return e.returnValue; }
  });
  window.addEventListener('online', function () { if (hasPending()) { failN = 0; doFlush(); } });
  window.addEventListener('offline', function () { if (hasPending()) setBar('bad', 'مفيش اتصال بالسيرفر — اللي كتبته لسه مش محفوظ'); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && hasPending()) { failN = 0; doFlush(); } });
})();
