'use strict';
/* cloud.js — النسخة اليومية المشفّرة على مشروع Firebase بتاع المستشفى (Firestore).
   مفيش أي مكتبة خارجية: تسجيل الدخول Firebase Auth بالـ REST، القراءة والكتابة على Firestore
   بالـ REST، والتشفير AES-256-GCM بمفتاح مشتق من كلمة سر بكلمة PBKDF2.
   النسخة المحلية (ملف على فلاشة/جهاز) هي الأساس — اللي هنا نسخة زيادة برّه المكان. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sec = require('./dpapi.js');

const CHUNK = 600000;        // حروف base64 في المستند الواحد (حد Firestore ~1 ميجا للمستند)
const PBKDF = 200000;
const KEEP_DEFAULT = 14;     // عدد الأيام اللي بتفضل على السحابة

/* 0.36.436: القيم المبدئية لمشروع محمد — تُعرض في الصفحة ويمكن تعديلها، وليست مخبوزة بلا خانة */
const FB_DEFAULTS = {"apiKey": "AIzaSyAdsJaxjpH_5LRg5OLdFSc8WzN8xDavldA", "authDomain": "nahas-server.firebaseapp.com", "projectId": "nahas-server", "storageBucket": "nahas-server.firebasestorage.app", "messagingSenderId": "525150423090", "appId": "1:525150423090:web:e40b56e13df6ebb85f542b"};
function makeCloud(d) {
  /* 0.36.436: إعدادات النسخ خارج مجلد البيانات — ما تُمسحش مع مسح بيانات المرضى ولا تُستبدل باسترجاع نسخة قديمة.
     الملف القديم data/cloud.json يُقرأ مرة واحدة ويُنقل للجديد حتى لا يفقد إعداده. */
  const CF_DIR = path.join(path.dirname(d.DATA), 'config');
  const CF = path.join(CF_DIR, 'cloud.json');
  const CF_OLD = path.join(d.DATA, 'cloud.json');
  try {
    if (!fs.existsSync(CF) && fs.existsSync(CF_OLD)) {
      fs.mkdirSync(CF_DIR, { recursive: true });
      fs.copyFileSync(CF_OLD, CF);
    }
  } catch (e) { }
  let TOK = null;

  /* ---------- الإعدادات ---------- */
  /* الأسرار (باسورد حساب النسخ وكلمة سر التشفير) بتتخزن مشفّرة بـ DPAPI على ويندوز.
     لو الملف قديم وفيه نص عادي، بيترحّل لوحده أول قراءة. */
  const readRaw = () => {
    try { const c = JSON.parse(fs.readFileSync(CF, 'utf8')); return (c && typeof c === 'object') ? c : { on: false }; }
    catch (e) { return { on: false }; }
  };
  const save = c => {
    try {
      const o = Object.assign({}, c);
      if (o.pass) { const e = sec.protect(o.pass); if (e) { o.passEnc = e; delete o.pass; } }
      if (o.phrase) { const e = sec.protect(o.phrase); if (e) { o.phraseEnc = e; delete o.phrase; } }
      try { fs.mkdirSync(CF_DIR, { recursive: true }); } catch (e) { }
      fs.writeFileSync(CF, JSON.stringify(o, null, 1), 'utf8');
      try { fs.chmodSync(CF, 0o600); } catch (_) {}
    } catch (e) { d.log('cloud config save error:', e.message); }
  };
  const cfg = () => {
    const c = readRaw();
    let dirty = false;
    if (c.pass) { const e = sec.protect(c.pass); if (e) { c.passEnc = e; delete c.pass; dirty = true; } }
    if (c.phrase) { const e = sec.protect(c.phrase); if (e) { c.phraseEnc = e; delete c.phrase; dirty = true; } }
    if (dirty) save(c);
    const out = Object.assign({}, c);
    if (c.passEnc) { const v = sec.unprotect(c.passEnc); out.pass = v == null ? '' : v; }
    if (c.phraseEnc) { const v = sec.unprotect(c.phraseEnc); out.phrase = v == null ? '' : v; }
    return out;
  };
  const upd = patch => { const c = Object.assign(cfg(), patch); save(c); return c; };

  const base = c => ({
    auth: c.authBase || 'https://identitytoolkit.googleapis.com',
    token: c.tokenBase || 'https://securetoken.googleapis.com',
    fs: c.fsBase || 'https://firestore.googleapis.com',
    /* 0.36.409: افتراضيات مشروع مستشفى النحاس — مشروع SalesFlow القديم اتشال خالص.
       الـapiKey مفتاح عميل عام (مش سر)، والباسورد لا يوجد في الكود: بيتكتب مرة على جهاز السيرفر ويتخزن مشفّرًا. */
    pid: c.pid || 'nahas-hospital-9ca60',
    key: c.key || 'AIzaSyCxpyzj1h1CsS_pEfgu1d7mzXBp22rCXFg'
  });

  /* 0.36.382: الرسالة بتحمل كود فايربيز الخام بين قوسين — عشان التشخيص ما يبقاش تخمين */
  function rawCode(m) {
    const t = String(m || '');
    const mm = t.match(/[A-Z][A-Z0-9_]{4,}/);
    return mm ? mm[0] : t.slice(0, 60);
  }
  function fbMsg(j) {
    const e = (j && j.error) || {};
    const m = e.message || String((j && j.error) || '');
    const code = rawCode(m);
    const tail = code ? (' [' + code + ']') : '';
    if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/.test(m))
      return 'إيميل أو كلمة سر حساب النسخ غلط — أو الحساب مش موجود في مشروع Firebase ده' + tail;
    if (/OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND/.test(m))
      return 'تسجيل الدخول بالإيميل/كلمة السر مقفول في المشروع ده — Authentication ← Sign-in method ← Email/Password ← Enable' + tail;
    if (/PERMISSION_DENIED|insufficient/i.test(m))
      return 'قواعد Firestore رافضة الحساب ده — تأكد أن إيميل الحساب في الإعدادات هو نفسه المكتوب في القواعد، وأنك دوست Publish' + tail;
    if (/API key|API_KEY/i.test(m)) return 'مفتاح المشروع غلط' + tail;
    if (/QUOTA|RESOURCE_EXHAUSTED/i.test(m)) return 'الكوتة اليومية للمشروع خلصت' + tail;
    return (m || 'مشكلة في فايربيز') + tail;
  }

  /* ---------- الدخول على Firebase ---------- */
  async function signIn(c) {
    const b = base(c);
    const r = await fetch(b.auth + '/v1/accounts:signInWithPassword?key=' + encodeURIComponent(b.key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: c.email, password: c.pass, returnSecureToken: true })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(fbMsg(j));
    TOK = { tok: j.idToken, rt: j.refreshToken, uid: j.localId, exp: Date.now() + (+j.expiresIn || 3600) * 1000 - 120000 };
    if (c.rt !== j.refreshToken) upd({ rt: j.refreshToken, uid: j.localId });
    return TOK;
  }

  async function token(c) {
    if (TOK && TOK.exp > Date.now()) return TOK.tok;
    const b = base(c);
    if (c.rt) {
      try {
        const r = await fetch(b.token + '/v1/token?key=' + encodeURIComponent(b.key), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: c.rt })
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.id_token) {
          TOK = { tok: j.id_token, rt: j.refresh_token || c.rt, uid: j.user_id, exp: Date.now() + (+j.expires_in || 3600) * 1000 - 120000 };
          if (TOK.rt !== c.rt) upd({ rt: TOK.rt });
          return TOK.tok;
        }
      } catch (_) {}
    }
    return (await signIn(c)).tok;
  }

  /* ---------- Firestore REST ---------- */
  const docUrl = (b, p) => b.fs + '/v1/projects/' + b.pid + '/databases/(default)/documents/' + p;

  async function fsSet(c, docPath, fields) {
    const b = base(c); const tk = await token(c);
    const r = await fetch(docUrl(b, docPath), {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk },
      body: JSON.stringify({ fields })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(fbMsg(j));
    return j;
  }

  async function fsGet(c, docPath) {
    const b = base(c); const tk = await token(c);
    const r = await fetch(docUrl(b, docPath), { headers: { Authorization: 'Bearer ' + tk } });
    if (r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(fbMsg(j));
    return j;
  }

  async function fsList(c, coll) {
    const b = base(c); const tk = await token(c);
    const out = []; let page = '';
    for (let k = 0; k < 10; k++) {
      const u = docUrl(b, coll) + '?pageSize=300' + (page ? '&pageToken=' + encodeURIComponent(page) : '');
      const r = await fetch(u, { headers: { Authorization: 'Bearer ' + tk } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(fbMsg(j));
      for (const doc of (j.documents || [])) {
        const full = String(doc.name || '').split('/documents/')[1] || '';
        out.push({ id: full.split('/').pop() || '', path: full, f: doc.fields || {} });
      }
      if (!j.nextPageToken) break;
      page = j.nextPageToken;
    }
    return out;
  }

  async function fsDel(c, docPath) {
    const b = base(c); const tk = await token(c);
    const r = await fetch(docUrl(b, docPath), { method: 'DELETE', headers: { Authorization: 'Bearer ' + tk } });
    if (!r.ok && r.status !== 404) { const j = await r.json().catch(() => ({})); throw new Error(fbMsg(j)); }
  }

  /* ---------- التشفير ---------- */
  function encBackup(obj, phrase) {
    const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
    const key = crypto.pbkdf2Sync(String(phrase), salt, PBKDF, 32, 'sha256');
    const ci = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([ci.update(Buffer.from(JSON.stringify(obj), 'utf8')), ci.final()]);
    return JSON.stringify({
      v: 1, alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256-' + PBKDF, at: d.nowISO(),
      salt: salt.toString('base64'), iv: iv.toString('base64'),
      tag: ci.getAuthTag().toString('base64'), ct: ct.toString('base64')
    });
  }

  function decBackup(txt, phrase) {
    let o;
    try { o = JSON.parse(txt); } catch (e) { throw new Error('الملف المشفّر مش مقروء'); }
    if (!o || o.v !== 1 || !o.salt || !o.iv || !o.tag || !o.ct) throw new Error('الملف المشفّر مش من البرنامج');
    const key = crypto.pbkdf2Sync(String(phrase), Buffer.from(o.salt, 'base64'), PBKDF, 32, 'sha256');
    let pt;
    try {
      const dc = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(o.iv, 'base64'));
      dc.setAuthTag(Buffer.from(o.tag, 'base64'));
      pt = Buffer.concat([dc.update(Buffer.from(o.ct, 'base64')), dc.final()]);
    } catch (e) { throw new Error('كلمة سر التشفير غلط أو الملف اتغيّر'); }
    return JSON.parse(pt.toString('utf8'));
  }

  /* ---------- الرفع ---------- */
  const today = () => new Date().toISOString().slice(0, 10);

  async function upload(manual) {
    const c = cfg();
    /* 0.36.383: الرفع اليدوي («ارفع نسخة الآن») طلب صريح من المستخدم — مرفوضش لأن الرفع الليلي متوقف */
    if (!c.on && !manual) throw new Error('الرفع الليلي متوقف — شغّله من الزر «شغّل الرفع الليلي»، أو ارفع نسخة الآن يدويًا');
    if (!c.email || !c.pass || !c.phrase) throw new Error('إعدادات السحابة ناقصة — الإيميل وكلمة السر وكلمة التشفير مطلوبة');
    const payload = { app: 'el-nahas-hmis', ver: d.APP_VER, at: d.nowISO(), data: d.fullState(), users: { ver: 1, users: d.listUsers(true) } };
    const enc = encBackup(payload, c.phrase);
    const b64 = Buffer.from(enc, 'utf8').toString('base64');
    const sha = crypto.createHash('sha256').update(b64).digest('hex');
    const date = today();
    const parts = [];
    for (let i = 0; i < b64.length; i += CHUNK) parts.push(b64.slice(i, i + CHUNK));
    const t0 = Date.now();
    for (let i = 0; i < parts.length; i++) {
      await fsSet(c, 'hospital_backups/' + date + '_p' + i, {
        s: { stringValue: parts[i] }, n: { integerValue: String(i) }, d: { stringValue: date }, h: { stringValue: sha }
      });
    }
    await fsSet(c, 'hospital_backups/' + date, {
      n: { integerValue: String(parts.length) }, h: { stringValue: sha }, at: { stringValue: d.nowISO() },
      ver: { stringValue: d.APP_VER }, size: { integerValue: String(b64.length) }, ms: { integerValue: String(Date.now() - t0) }
    });
    let pruned = 0;
    try { pruned = await prune(c, date); } catch (e) { d.log('cloud prune failed:', e.message); }
    upd({ lastAt: Date.now(), lastOk: Date.now(), lastDate: date, lastErr: '', lastSize: b64.length, lastParts: parts.length });
    d.log('cloud backup uploaded:', date, '|', parts.length, 'parts |', Math.round(b64.length / 1024), 'KB');
    return { date, parts: parts.length, size: b64.length, pruned };
  }

  async function prune(c, keepDate) {
    const keep = +c.keep > 0 ? +c.keep : KEEP_DEFAULT;
    const docs = await fsList(c, 'hospital_backups');
    const dates = [...new Set(docs.map(x => (x.f.d && x.f.d.stringValue) || '').filter(Boolean))].sort();
    if (dates.length <= keep) return 0;
    const drop = dates.slice(0, dates.length - keep);
    let n = 0;
    for (const dt of drop) for (const x of docs) {
      const f = x.f;
      if (((f.d && f.d.stringValue) || '') !== dt && x.id !== dt) continue;
      await fsDel(c, 'hospital_backups/' + x.id); n++;
    }
    return n;
  }

  /* ---------- القراءة والقائمة ---------- */
  async function list() {
    const c = cfg();
    const docs = await fsList(c, 'hospital_backups');
    const out = [];
    for (const x of docs) {
      if (String(x.id).indexOf('_p') > 0) continue;
      const f = x.f;
      if (!f || !f.n || !f.h) continue;                 // مش مستند نسخة (زي _ping)
      out.push({
        date: x.id,
        at: (f.at && f.at.stringValue) || '',
        parts: +((f.n && f.n.integerValue) || 0),
        size: +((f.size && f.size.integerValue) || 0),
        ver: (f.ver && f.ver.stringValue) || ''
      });
    }
    return out.sort((a, b) => (a.date < b.date ? 1 : -1));
  }

  async function download(date) {
    const c = cfg();
    if (!c.phrase) throw new Error('كلمة سر التشفير مش محفوظة على السيرفر');
    const man = await fsGet(c, 'hospital_backups/' + date);
    if (!man) throw new Error('مفيش نسخة بالتاريخ ده على السحابة');
    const f = man.fields || {};
    const n = +((f.n && f.n.integerValue) || 0);
    const sha = (f.h && f.h.stringValue) || '';
    if (!n) throw new Error('بيانات النسخة السحابية ناقصة');
    let b64 = '';
    for (let i = 0; i < n; i++) {
      const p = await fsGet(c, 'hospital_backups/' + date + '_p' + i);
      if (!p || !p.fields || !p.fields.s) throw new Error('قطعة رقم ' + (i + 1) + ' مش موجودة');
      b64 += p.fields.s.stringValue || '';
    }
    if (sha && crypto.createHash('sha256').update(b64).digest('hex') !== sha) throw new Error('النسخة السحابية تالفة (البصمة مش مطابقة)');
    return decBackup(Buffer.from(b64, 'base64').toString('utf8'), c.phrase);
  }

  /* ---------- الشغل الليلي ---------- */
  let busy = false;
  /* 0.36.409: جدول النسخ السحابي — فروق كل دقيقة (بلا شبكة لو مفيش تغيير) + نسخة كاملة كل ساعة.
     لو الفروق المتراكمة كبرت (انقطاع طويل) يتحول لنسخة كاملة بدل ما يرفع آلاف السجلات. */
  const DELTA_MAX_ROWS = 20000;
  const FULL_EVERY_MS = 60 * 60000;

  async function uploadDelta(fromRev, toRev) {
    const c = cfg();
    if (!c.email || !c.pass || !c.phrase) throw new Error('إعدادات السحابة ناقصة — الإيميل وكلمة السر وكلمة التشفير مطلوبة');
    const delta = (typeof d.delta === 'function') ? d.delta(fromRev) : null;
    if (!delta || delta.full) { await upload(); return { full: true }; }
    const payload = { app: 'el-nahas-hmis', ver: d.APP_VER, at: d.nowISO(), kind: 'delta', from: fromRev, to: toRev, ops: delta.ops || {}, del: delta.del || {} };
    const enc = encBackup(payload, c.phrase);
    const b64 = Buffer.from(enc, 'utf8').toString('base64');
    const sha = crypto.createHash('sha256').update(b64).digest('hex');
    const date = today();
    const docId = date + '_d' + String(toRev);
    await fsSet(c, 'hospital_backups/' + docId, {
      s: { stringValue: b64 }, k: { stringValue: 'delta' }, from: { integerValue: String(fromRev) }, to: { integerValue: String(toRev) },
      d: { stringValue: date }, h: { stringValue: sha }, at: { stringValue: d.nowISO() }, size: { integerValue: String(b64.length) }
    });
    return { full: false, doc: docId, size: b64.length, from: fromRev, to: toRev };
  }

  async function tick() {
    if (busy) return;
    const c = cfg();
    if (!c.on || !c.email || !c.pass || !c.phrase) return;
    /* مفيش تغيير من آخر رفع ناجح = مفيش طلب شبكة خالص */
    let rev = 0; try { rev = (typeof d.curRev === 'function') ? d.curRev() : 0; } catch (e) { rev = 0; }
    const lastRev = +c.lastRev || 0;
    if (rev && lastRev && rev === lastRev && !c.lastErr) return;
    const wait = c.lastErr ? 10 * 60000 : 0;                 // بعد فشل: نحاول تاني بعد ١٠ دقايق
    if (c.lastTry && Date.now() - c.lastTry < wait) return;
    const fullDue = !c.lastFullAt || (Date.now() - (+c.lastFullAt || 0) >= FULL_EVERY_MS) || !lastRev;
    busy = true;
    upd({ lastTry: Date.now() });
    try {
      if (fullDue) {
        const r = await upload();
        upd({ lastErr: '', lastRev: rev || lastRev, lastFullAt: Date.now(), lastKind: 'full' });
        d.log('cloud full upload rev', rev, 'parts', r.parts);
      } else {
        const r = await uploadDelta(lastRev, rev);
        if (r.full) { upd({ lastErr: '', lastRev: rev, lastFullAt: Date.now(), lastKind: 'full' }); d.log('cloud full upload (delta too big) rev', rev); }
        else { upd({ lastErr: '', lastRev: rev, lastKind: 'delta', lastDeltaAt: Date.now() }); d.log('cloud delta uploaded', r.doc, r.size, 'bytes'); }
      }
    } catch (e) { upd({ lastErr: String(e.message || e) }); d.log('cloud backup failed:', e.message); }
    finally { busy = false; }
  }

  function status() {
    const c = cfg();
    const t = today();
    return {
      ok: true, on: !!c.on, email: c.email || 'backup@nahas.app', pid: base(c).pid, keep: +c.keep > 0 ? +c.keep : KEEP_DEFAULT,
      /* 0.36.436: هل القيمة مكتوبة فعلًا أم افتراضية — الشاشة تقول ذلك بدل ما تعرض رقمًا يوهم بأنه محفوظ */
      keepSet: +c.keep > 0,
      /* 0.36.436: ما الذي يمنع الرفع الليلي — قائمة صريحة بدل «متوقف» وحدها */
      /* 0.36.436: بريد لا يصلح حسابًا حقيقيًا (server.local مثلًا) — الشاشة تقول ذلك بدل ما تعرضه كأنه سليم */
      emailOk: !!c.email && /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(String(c.email)) && !/\.local$/i.test(String(c.email)),
      blocks: (!c.email ? ['email'] : []).concat(!c.pass ? ['pass'] : []).concat(!c.phrase ? ['phrase'] : []).concat(!c.on ? ['off'] : []),
      /* 0.36.436: البريد المحفوظ الذي لا يصلح حسابًا — يُذكر صريحًا */
      emailBad: !!c.email && !(/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(String(c.email)) && !/\.local$/i.test(String(c.email))),
      keySet: !!c.key, custom: !!(c.pid || c.key),
      /* 0.36.383: الشاشة بتعرض حالة كل قيمة محفوظة — ممنوع خانة تبان فاضية وفيها قيمة */
      keyTail: c.key ? String(c.key).slice(-4) : '', pidTail: (c.pid || FB_DEFAULTS.projectId).slice(-4),
      fb: {
        apiKey: c.key || FB_DEFAULTS.apiKey,
        authDomain: c.authDomain || FB_DEFAULTS.authDomain,
        projectId: c.pid || FB_DEFAULTS.projectId,
        storageBucket: c.storageBucket || FB_DEFAULTS.storageBucket,
        messagingSenderId: c.senderId || FB_DEFAULTS.messagingSenderId,
        appId: c.appId || FB_DEFAULTS.appId
      },
      fbDefaults: FB_DEFAULTS,
      fbCustom: { apiKey: !!c.key, projectId: !!c.pid, authDomain: !!c.authDomain, storageBucket: !!c.storageBucket, messagingSenderId: !!c.senderId, appId: !!c.appId },
      phraseSet: !!c.phrase, passSet: !!c.pass, emailSet: !!c.email,
      file: CF, updatedAt: (function () { try { return fs.statSync(CF).mtime.toISOString(); } catch (e) { return null; } })(),
      prev: (c.prev && c.prev.pid) ? { pid: c.prev.pid, email: c.prev.email || '', at: c.prev.at || null } : null,
      hasPass: !!c.pass, hasPhrase: !!c.phrase, hasRt: !!c.rt,
      lastAt: c.lastAt || null, lastOk: c.lastOk || null, lastErr: c.lastErr || '',
      lastSize: c.lastSize || 0, lastParts: c.lastParts || 0, lastDate: c.lastDate || '',
      today: t, todayDone: c.lastDate === t
    };
  }

  /* ---------- الـ API ---------- */
  async function handle(p, m, a, req, res, send, readBody) {
    if (p === '/api/cloud' && m === 'GET') {
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'السحابة للمدير أو المطور فقط' }), true;
      return send(res, 200, status()), true;
    }

    if (p === '/api/cloud/config' && m === 'POST') {
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'السحابة للمدير أو المطور فقط' }), true;
      const b = await readBody(req);
      const cur = cfg();
      const next = Object.assign({}, cur);
      if (b.email != null) {
        const _em = String(b.email).trim();
        /* 0.36.436: بريد لا يصلح تسجيل دخول لا يُحفظ بصمت — يُرفض برسالة تشرح */
        if (_em && (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(_em) || /\.local$/i.test(_em))) {
          return send(res, 400, { ok: false, error: 'البريد «' + _em + '» لا يصلح حساب نسخ — لازم بريد حقيقي تقدر تسجّل الدخول به (مثال: name@gmail.com). لم يُحفظ شيء.', status: status() }), true;
        }
        next.email = _em;
      }
      if (b.pass) next.pass = String(b.pass);
      if (b.phrase) next.phrase = String(b.phrase);
      if (b.keep != null) next.keep = Math.max(1, Math.min(60, +b.keep || KEEP_DEFAULT));
      if (b.on != null) next.on = !!b.on;
      /* 0.36.436: حقول المشروع الستة — تنظيف وتحقّق قبل الحفظ */
      const _clean = v => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().replace(/^[\s'"`{\[(]+|[\s'"`}\]),]+$/g, '').trim();
      const _setFb = { apiKey: 'key', authDomain: 'authDomain', projectId: 'pid', storageBucket: 'storageBucket', messagingSenderId: 'senderId', appId: 'appId' };
      const _errs = [];
      Object.keys(_setFb).forEach(k => {
        if (b[k] == null) return;
        const v = _clean(b[k]);
        if (k === 'apiKey') {
          if (v && !/^AIza[0-9A-Za-z_-]{35}$/.test(v)) _errs.push('مفتاح الـAPI غير صحيح: لازم يبدأ بـ AIza وطوله 39 حرفًا بالظبط — المكتوب ' + v.length + ' حرفًا');
          next[_setFb[k]] = v;
        } else if (k === 'projectId') {
          if (v && !/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/.test(v)) _errs.push('معرّف المشروع غير صحيح: حروف إنجليزية صغيرة وأرقام وشرطات فقط، من 6 إلى 30 حرفًا');
          next[_setFb[k]] = v;
        } else if (k === 'messagingSenderId') {
          if (v && !/^\d{6,20}$/.test(v)) _errs.push('رقم المشروع (messagingSenderId) لازم أرقام فقط');
          next[_setFb[k]] = v;
        } else if (k === 'authDomain') {
          if (v && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)) _errs.push('authDomain غير صحيح: لازم يكون شكل example.firebaseapp.com');
          next[_setFb[k]] = v;
        } else { next[_setFb[k]] = v; }
      });
      if (_errs.length) return send(res, 400, { ok: false, error: _errs.join(' · '), status: status() }), true;
      if (b.pid) {
        const np = String(b.pid).trim();
        /* 0.36.381: لو المشروع اتغيّر، نحفظ القديم — عشان النسخ القديمة ما تضيعش وتفضل قابلة للعرض */
        const _curPid = String(cur.pid || 'nahas-hospital-9ca60');
        if (np && np !== _curPid) next.prev = { pid: _curPid, key: cur.key || '', email: cur.email || '', at: new Date().toISOString() };
        next.pid = np;
      }
      if (b.key) next.key = String(b.key).trim();
      if (b.off) { next.on = false; }
      /* 0.36.383: مسح انتقائي — قيمة واحدة بالاسم، من غير ما يمسح الباقي */
      if (Array.isArray(b.clear)) {
        b.clear.forEach(function (k) {
          const kk = String(k || '');
          if (kk === 'key') { delete next.key; delete next.keyEnc; }
          if (kk === 'pass') { delete next.pass; delete next.passEnc; delete next.rt; delete next.uid; }
          if (kk === 'phrase') { delete next.phrase; delete next.phraseEnc; }
          if (kk === 'pid') { delete next.pid; }
          if (kk === 'email') { delete next.email; }
        });
      }
      TOK = null;
      save(next);
      if (next.email && next.pass) {
        try { await signIn(next); upd({ lastErr: '' }); }
        catch (e) { upd({ lastErr: String(e.message || e), on: false }); return send(res, 400, { ok: false, error: String(e.message || e), status: status() }), true; }
      }
      return send(res, 200, { ok: true, status: status() }), true;
    }

    if (p === '/api/cloud/use-prev' && m === 'POST') {
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'السحابة للمدير أو المطور فقط' }), true;
      const c = cfg();
      if (!c.prev || !c.prev.pid) return send(res, 400, { ok: false, error: 'لا يوجد مشروع سابق محفوظ' }), true;
      const now = { pid: c.pid || '', key: c.key || '', email: c.email || '' };
      const next = Object.assign({}, c, { pid: c.prev.pid, key: c.prev.key || '', email: c.prev.email || '', prev: now, rt: '', uid: '' });
      TOK = null;
      save(next);
      return send(res, 200, { ok: true, status: status() }), true;
    }

    if (p === '/api/cloud/now' && m === 'POST') {
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'السحابة للمدير أو المطور فقط' }), true;
      try {
        const r = await upload(true);
        st_audit(a, 'cloud', r);
        return send(res, 200, { ok: true, result: r, status: status() }), true;
      } catch (e) { return send(res, 400, { ok: false, error: String(e.message || e), status: status() }), true; }
    }

    if (p === '/api/cloud/list' && m === 'GET') {
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'السحابة للمدير أو المطور فقط' }), true;
      try { const L = await list(); return send(res, 200, { ok: true, list: L, reached: true }), true; }
      catch (e) {
        /* 0.36.436: فشل الوصول مش «لا توجد نسخ» — الحالتان مختلفتان والمستخدم يتصرف فيهما بشكل مختلف */
        return send(res, 200, { ok: false, reached: false, list: [], error: String(e.message || e) }), true; }
    }

    if (p === '/api/cloud/restore' && m === 'POST') {
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'الرجوع من نسخة للمدير أو المطور فقط' }), true;
      const b = await readBody(req);
      const date = String(b.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return send(res, 400, { ok: false, error: 'اختار تاريخ النسخة' }), true;
      try {
        const payload = await download(date);
        const r = d.restore(payload, a.u.u, 'cloud:' + date);
        st_audit(a, 'cloud-restore', { date });
        return send(res, 200, { ok: true, date, version: r && r.version }), true;
      } catch (e) { return send(res, 400, { ok: false, error: String(e.message || e) }), true; }
    }

    if (p === '/api/cloud/diag' && m === 'POST') {
      /* 0.36.382: تشخيص خطوة بخطوة — كل خطوة بكودها الخام بدل رسالة واحدة عامة */
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'السحابة للمدير أو المطور فقط' }), true;
      const c = cfg(), b = base(c);
      const steps = [];
      const push = (name, ok, code, msg) => steps.push({ name: name, ok: !!ok, code: code || '', msg: msg || '' });
      /* 0) المشروع والمفتاح معًا: مفتاح فايربيز لا يحمل اسم مشروعه، فالفحص الصادق هو رد Identity Toolkit:
         مفتاح غير صالح = لا مشروع معروف · EMAIL_NOT_FOUND = مشروع موجود والدخول بالبريد مفعّل ·
         OPERATION_NOT_ALLOWED = المشروع موجود والدخول بالبريد مقفول · CONFIGURATION_NOT_FOUND = المشروع غير مهيأ.
         لا نقرأ دومين الاستضافة لأنه يغيب لو الاستضافة غير منشورة، وكان سيقول «المشروع غير موجود» ظلمًا. */
      let projOk = false, projKey = '', projMsg = '', projCode = '';
      try {
        const r = await fetch(b.auth + '/v1/accounts:signInWithPassword?key=' + encodeURIComponent(b.key), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'project-check@invalid.local', password: 'x' + Date.now(), returnSecureToken: true })
        });
        const j = await r.json().catch(() => ({}));
        const m = ((j.error || {}).message) || '';
        if (/API key|API_KEY/i.test(m)) { projOk = false; projCode = 'KEY_INVALID'; projMsg = 'المفتاح غير صالح — فايربيز لا يعرف مشروعًا بهذا المفتاح. انسخ Web API key من صفحة المشروع.'; }
        else if (/OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND/i.test(m)) { projOk = true; projCode = 'AUTH_OFF'; projMsg = 'المشروع موجود، لكن تسجيل الدخول بالبريد/كلمة السر غير مفعّل — Authentication ← Sign-in method ← Email/Password ← Enable.'; }
        else { projOk = true; projCode = 'OK'; projMsg = 'المشروع موجود وتسجيل الدخول بالبريد/كلمة السر مفعّل (رد فايربيز على بريد تجريبي: ' + (rawCode(m) || 'EMAIL_NOT_FOUND') + ').'; }
      } catch (e) { projCode = 'NETWORK'; projMsg = 'تعذّر الوصول لفايربيز: ' + e.message; }
      const keyMismatch = false; /* المفتاح وحده لا يقول اسم مشروعه — لا ندّعي تطابقًا ولا اختلافًا */
      push('٠) المشروع والمفتاح', projOk, projCode, projMsg + ' · المشروع المضبوط في البرنامج: ' + b.pid + ' · المفتاح ينتهي بـ ' + (b.key ? String(b.key).slice(-4) : '—') + ' — راجع أنهما من نفس صفحة المشروع في الكونسول.');
      /* 1) المفتاح: بنجرب دخول بإيميل غير موجود — لو المفتاح غلط فايربيز بيرد API key not valid */
      let keyOk = false, keyCode = '', keyMsg = '';
      try {
        const r = await fetch(b.auth + '/v1/accounts:signInWithPassword?key=' + encodeURIComponent(b.key), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'diag-check@invalid.local', password: 'x' + Date.now(), returnSecureToken: true })
        });
        const j = await r.json().catch(() => ({}));
        const m = ((j.error || {}).message) || '';
        keyOk = !/API key|API_KEY|badRequest/i.test(m);
        keyCode = keyOk ? 'OK' : (rawCode(m) || ('HTTP ' + r.status));
        keyMsg = keyOk ? 'المفتاح صالح — Identity Toolkit وصل' : fbMsg(j);
      } catch (e) { keyCode = 'NETWORK'; keyMsg = 'مفيش اتصال بـ identitytoolkit: ' + e.message; }
      push('١) مفتاح المشروع (Web API key)', keyOk, keyCode, keyMsg + ' · المشروع: ' + b.pid);
      /* 2) الحساب: دخول حقيقي بالإيميل والباسورد المحفوظين */
      let credOk = false, credCode = '', credMsg = '';
      try {
        if (!c.email || !c.pass) throw new Error('مفيش إيميل أو كلمة سر محفوظة');
        await signIn(c);
        credOk = true; credCode = 'OK'; credMsg = 'الحساب موجود والباسورد صح · ' + c.email;
      } catch (e) {
        const m = String(e.message || '');
        const mm = m.match(/\[([A-Z0-9_]+)\]/);
        credCode = mm ? mm[1] : rawCode(m);
        credMsg = m;
      }
      push('٢) حساب النسخ (إيميل + كلمة سر)', credOk, credCode, credMsg);
      /* 3) القواعد: كتابة مستند التشخيص */
      let rulesOk = false, rulesCode = '', rulesMsg = '';
      if (!credOk) { rulesCode = 'SKIPPED'; rulesMsg = 'اتخطّت — الحساب مش داخل'; }
      else {
        try {
          await fsSet(c, 'hospital_backups/_diag', { at: { stringValue: d.nowISO() }, by: { stringValue: a.u.u } });
          rulesOk = true; rulesCode = 'OK'; rulesMsg = 'القواعد قبلت الكتابة في hospital_backups';
        } catch (e) {
          const m = String(e.message || '');
          const mm = m.match(/\[([A-Z0-9_]+)\]/);
          rulesCode = mm ? mm[1] : rawCode(m);
          rulesMsg = m;
        }
      }
      push('٣) قواعد Firestore (كتابة في hospital_backups)', rulesOk, rulesCode, rulesMsg);
      const allOk = projOk && keyOk && credOk && rulesOk;
      /* 0.36.436: جملة واحدة تقول أي واحد من الثلاثة فاشل */
      let verdict;
      if (allOk) verdict = 'تمام — المشروع وتسجيل الدخول وقاعدة Firestore كلهم شغالين، والرفع الليلي يقدر يشتغل.';
      else if (!projOk) verdict = 'الفاشل: المفتاح/المشروع — فايربيز لا يعرف مشروعًا بالمفتاح المضبوط. انسخ Web API key من صفحة المشروع «' + b.pid + '» في الكونسول (المفتاح وحده لا يحمل اسم مشروعه، فنحن نصدّق رد فايربيز لا اسمًا مكتوبًا).';
      else if (keyMismatch) verdict = 'الفاشل: المفتاح — مفتاح المشروع المنشور مختلف عن المفتاح المضبوط عندك. انسخ Web API key من نفس المشروع.';
      else if (!keyOk) verdict = 'الفاشل: المفتاح — فايربيز رفض المفتاح.';
      else if (!credOk) verdict = 'الفاشل: تسجيل الدخول — المشروع والمفتاح سليمين، والمشكلة في حساب النسخ (الإيميل/كلمة السر أو تفعيل Email/Password).';
      else verdict = 'الفاشل: قاعدة Firestore — المشروع والدخول سليمين، والكتابة مرفوضة (قاعدة Firestore غير منشأة أو القواعد رافضة).';
      return send(res, 200, { ok: allOk, ver: d.APP_VER, pid: b.pid, email: c.email || '', steps: steps,
        project: { ok: projOk, keyMismatch: keyMismatch }, verdict: verdict }), true;
    }

    if (p === '/api/cloud/test' && m === 'POST') {
      if (!(d.isCloudUser && d.isCloudUser(a.u))) return send(res, 403, { ok: false, error: 'السحابة للمدير أو المطور فقط' }), true;
      const c = cfg();
      try {
        if (!c.email || !c.pass) throw new Error('اكتب إيميل وكلمة سر حساب النسخ الأول');
        await signIn(c);
        await fsSet(c, 'hospital_backups/_ping', { at: { stringValue: d.nowISO() }, by: { stringValue: a.u.u } });
        return send(res, 200, { ok: true, msg: 'الاتصال بمشروع فايربيز شغال والكتابة مسموحة' }), true;
      } catch (e) { return send(res, 400, { ok: false, error: String(e.message || e) }), true; }
    }

    return false;
  }

  function st_audit(a, kind, detail) {
    try { d.audit(a.u.u, kind, JSON.stringify(detail || {})); } catch (_) {}
  }

  return { cfg, status, upload, list, download, tick, handle, encBackup, decBackup, signIn, token };
}

module.exports = { makeCloud, CHUNK, PBKDF };
