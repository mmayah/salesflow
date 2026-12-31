/* 0.36.434: نسخة بلا خادم — الشكل لا يُحفظ كإعداد مشترك هنا */
try{window.__nhNoServer=1}catch(e){}
/* ============================================================
   0.36.204: طبقة البيانات لنسخة المتصفح (الويب) — بديل net.js التي يعمل مع خادم.
   نفس الواجهة التي app.js بينده عليها (window.NH)، فقط التخزين في المتصفح نفسه:
   nahhas.v1 (البيانات) · nahhas.users (المستخدمين) · nahhas.session (الجلسة).
   كل شيء خاصة بالخادم (تحديث/نسخ/خدمة/أجهزة) ترجع رسالة واضحة بدل ما تقع.
   ============================================================ */
(function () {
  var K = 'nahhas.v1.demo', UK = 'nahhas.users.demo', SK = 'nahhas.session.demo';
  var S = null, USERS = null, _t = 0;
  function ls(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function serverOnly() { return { ok: false, error: 'هذه الميزة في نسخة الخادم فقط — نسخة المتصفح تحفظ على الجهاز نفسه' }; }
  function norm(u) { return String(u == null ? '' : u).trim().toLowerCase(); }

  var NH = window.NH = {
    /* ---------- البيانات ---------- */
    state: function () { return S; },
    init: function (s) { if (s) S = s; return S; },
    save: function (s) {
      if (s) S = s;
      clearTimeout(_t);
      _t = setTimeout(function () { try { lset(K, S); } catch (e) { } }, 120);
      return true;
    },
    flush: function () { try { lset(K, S); } catch (e) { } },
    refresh: async function () { return S; },
    loadState: async function () { S = ls(K); return S; },

    /* ---------- المستخدمين والجلسة ---------- */
    users: function () { return USERS || { ver: 1, users: [] }; },
    saveUsers: function (x) { USERS = x; lset(UK, x); return { ok: true }; },
    session: function () { return ls(SK); },
    setSession: function (u) { lset(SK, { u: u, t: Date.now() }); },
    clearSession: function () { try { localStorage.removeItem(SK); } catch (e) { } },
    slot: function () { return 1; },
    needSetup: function () { var u = NH.users(); return !(u && u.users && u.users.length); },
    devSetup: function () { return false; },
    devInit: async function () { return { ok: false, msg: 'حساب المطور في نسخة الخادم فقط' }; },
    devPass: async function () { return serverOnly(); },
    version: function () { return 0; },
    pending: function () { return false; },
    online: function () { return true; },
    lock: async function () { return { ok: true }; },
    unlock: async function () { return { ok: true }; },

    /* ---------- الدخول ---------- */
    login: async function (un, pw) {
      var us = (NH.users() || {}).users || [];
      var u = null;
      for (var i = 0; i < us.length; i++) if (norm(us[i].u) === norm(un)) { u = us[i]; break; }
      if (!u) return { ok: false, msg: 'اسم المستخدم أو كلمة المرور غير صحيح' };
      if (u.disabled) return { ok: false, msg: 'هذا الحساب موقوف — تواصل مع المدير' };
      var h = '';
      try { h = await window.pbk(String(pw || ''), String(u.salt || '')); } catch (e) { return { ok: false, msg: 'تعذّر التحقق من كلمة السر' }; }
      if (String(h) !== String(u.hash)) return { ok: false, msg: 'اسم المستخدم أو كلمة المرور غير صحيح' };
      return { ok: true, u: u.u, name: u.name || u.u, role: u.role || 'admin' };
    },
    verify: async function (pass, acc) {
      var us = (NH.users() || {}).users || [];
      var u = null;
      if (acc && typeof acc === 'object') u = acc;
      else for (var i = 0; i < us.length; i++) if (norm(us[i].u) === norm(acc)) { u = us[i]; break; }
      if (!u) return false;
      try { var h = await window.pbk(String(pass || ''), String(u.salt || '')); return String(h) === String(u.hash); }
      catch (e) { return false; }
    },

    /* ---------- الإقلاع ---------- */
    boot: async function () {
      S = ls(K);
      USERS = ls(UK) || { ver: 1, users: [] };
      try { if (typeof window.applyUI === 'function') window.applyUI(); } catch (e) { }
      try { if (typeof window.bootAuth === 'function') window.bootAuth(); }
      catch (e) { try { console.error(e); } catch (_) { } }
      return true;
    },

    /* ---------- أشياء الخادم: رسالة واضحة بدل الوقوع ---------- */
    hello: async function () { return { ok: true, app: 'nahhas-web', ver: (typeof APP_VER !== 'undefined' ? APP_VER : ''), setup: NH.needSetup(), devSetup: false }; },
    srvAudit: async function () { return { ok: false, rows: [] }; },
    updateInfo: async function () { return { ok: false }; },
    updateCheck: async function () { return { ok: false, error: 'التحديث متاح في نسخة الخادم فقط' }; },
    updateApply: async function () { return serverOnly(); },
    updateRollback: async function () { return serverOnly(); },
    updateFromFile: async function () { return serverOnly(); },
    backupFile: async function () { return serverOnly(); },
    backupDownload: async function () { return serverOnly(); },
    backupVerify: async function () { return serverOnly(); },
    restore: async function () { return serverOnly(); },
    restoreUpload: async function () { return serverOnly(); },
    bkSched: async function () { return null; },
    bkSchedSave: async function () { return serverOnly(); },
    bkRun: async function () { return serverOnly(); },
    bkSize: async function () { return null; },
    bkKeyStatus: async function () { return null; },
    bkKeyShow: async function () { return serverOnly(); },
    bkKeyRegen: async function () { return serverOnly(); },
    devices: async function () { return { ok: false, rows: [] }; },
    devAction: async function () { return serverOnly(); },
    diag: async function () { return serverOnly(); },
    serviceStatus: async function () { return { ok: false }; },
    serviceInstall: async function () { return serverOnly(); },
    serviceRemove: async function () { return serverOnly(); },
    eiIssue: async function () { return serverOnly(); },
    aud: async function () { return { ok: true, n: 0 }; }
  };
})();
