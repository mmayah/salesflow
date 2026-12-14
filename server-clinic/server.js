#!/usr/bin/env node
/* ============================================================
   نظام إدارة العيادة — سيرفر العيادة (نسخة السيرفر)
   نفس طريقة سيرفر المستشفى: فولدر واحد، Node مدمج، قاعدة SQLite،
   نسخ احتياطي تلقائي، وتحديث من جوه البرنامج من غير ما البيانات تتلمس.

   التشغيل:  start.cmd   (أو: node server.js)
   الخيارات: --port=8080  --no-open  --selftest
   ============================================================ */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { DatabaseSync } = require('node:sqlite');
const { makeUpdater } = require('./updater.js');

const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const BK = path.join(DATA, 'backups');
const DAILY = path.join(BK, 'daily');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8').replace(/^\uFEFF/, ''));
const APP_VER = PKG.version;
const ARG = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').split('=')[1];
const PORT0 = +(ARG('port') || process.env.PORT || 8080);
const NO_OPEN = process.argv.includes('--no-open');
const SELFTEST = process.argv.includes('--selftest');
const KEEP_BACKUPS = 60;
const KEEP_DAILY = 30;
const BIG_CHANGE = 0.75;      /* لو البيانات نقصت أكتر من ٢٥٪ في حفظة واحدة → نسخة أمان الأول */

fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(BK, { recursive: true });
fs.mkdirSync(DAILY, { recursive: true });

/* ---------------- قاعدة البيانات ---------------- */
const DBF = path.join(DATA, 'clinic.db');
const db = new DatabaseSync(DBF);
db.exec('PRAGMA journal_mode=WAL');
db.exec('PRAGMA synchronous=FULL');
db.exec('PRAGMA busy_timeout=8000');
db.exec('CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL)');
db.exec('CREATE TABLE IF NOT EXISTS snap(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, ver INTEGER NOT NULL, json TEXT NOT NULL)');

const kvGet = k => { try { const r = db.prepare('SELECT v FROM kv WHERE k=?').get(k); return r ? r.v : null; } catch (e) { return null; } };
const kvSet = (k, v) => db.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, String(v));
const metaGet = k => { try { const v = kvGet('meta:' + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const metaSet = (k, o) => kvSet('meta:' + k, JSON.stringify(o));

/* ---------------- الحالة ---------------- */
function emptyState() {
  return { clinic: {}, settings: {}, patients: [], appts: [], visits: [], drugs: [], users: [], audit: [], cx: {} };
}
let state = emptyState();
let version = 0;
let savedAt = null;

function loadState() {
  const raw = kvGet('state');
  if (raw) {
    try {
      const j = JSON.parse(raw);
      state = Object.assign(emptyState(), j.state || {});
      version = j.version || 1;
      savedAt = j.savedAt || null;
    } catch (e) { state = emptyState(); }
  }
  if (!version) { version = 1; saveState(); }
}
function saveState() {
  const payload = JSON.stringify({ version: version, savedAt: new Date().toISOString(), state: state });
  db.exec('BEGIN');
  try {
    kvSet('state', payload);
    kvSet('version', version);
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    throw e;
  }
  savedAt = new Date().toISOString();
  /* لقطة داخل قاعدة البيانات كل ٢٥ حفظة (شبكة أمان إضافية) */
  if (version % 25 === 0) {
    try {
      db.prepare('INSERT INTO snap(at,ver,json) VALUES(?,?,?)').run(savedAt, version, payload);
      db.prepare('DELETE FROM snap WHERE id NOT IN (SELECT id FROM snap ORDER BY id DESC LIMIT 30)').run();
    } catch (e) { }
  }
}

/* ---------------- نسخ احتياطي ---------------- */
/* نسخة من قاعدة البيانات نفسها (ملف .db) — أقوى من نسخة JSON لأنها بتشتغل
   حتى لو فيه عطل في كود الحفظ نفسه. بتتنفذ عند التشغيل وقبل أي مسح. */
const DBBK = path.join(BK, 'db');
function dbSnapshot(tag) {
  try {
    fs.mkdirSync(DBBK, { recursive: true });
    try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (e) { }
    const name = tag + '-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.db';
    fs.copyFileSync(DBF, path.join(DBBK, name));
    const files = fs.readdirSync(DBBK).filter(f => f.endsWith('.db')).sort();
    while (files.length > 40) { try { fs.unlinkSync(path.join(DBBK, files.shift())); } catch (_) { } }
    log('db snapshot: ' + name);
    return name;
  } catch (e) { log('db snapshot failed: ' + (e && e.message)); return null; }
}
const COLLS = ['patients', 'appts', 'visits', 'drugs', 'users'];
function collCounts(s) {
  const o = {};
  COLLS.forEach(c => { o[c] = ((s && s[c]) || []).length; });
  return o;
}

function backup(tag) {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const body = JSON.stringify({ version: version, savedAt: new Date().toISOString(), state: state });
    const name = 'state-' + stamp + (tag ? '-' + tag : '') + '.json';
    fs.writeFileSync(path.join(BK, name), body);
    /* نسخة يومية واحدة (أول نسخة في اليوم) */
    const day = new Date().toISOString().slice(0, 10);
    const dailyName = path.join(DAILY, 'day-' + day + '.json');
    if (!fs.existsSync(dailyName)) fs.writeFileSync(dailyName, body);
    /* تنظيم القديم */
    const files = fs.readdirSync(BK).filter(f => f.endsWith('.json')).sort();
    while (files.length > KEEP_BACKUPS) { try { fs.unlinkSync(path.join(BK, files.shift())); } catch (_) {} }
    const days = fs.readdirSync(DAILY).filter(f => f.endsWith('.json')).sort();
    while (days.length > KEEP_DAILY) { try { fs.unlinkSync(path.join(DAILY, days.shift())); } catch (_) {} }
    metaSet('lastBackup', { at: new Date().toISOString(), tag: tag || 'auto', file: name, version: version });
    return name;
  } catch (e) {
    log('backup failed: ' + (e && e.message));
    return null;
  }
}
function listBackups() {
  const out = [];
  try {
    for (const f of fs.readdirSync(BK).filter(x => x.endsWith('.json'))) {
      const st = fs.statSync(path.join(BK, f));
      out.push({ name: f, size: st.size, at: st.mtime.toISOString(), daily: false });
    }
    for (const f of fs.readdirSync(DAILY).filter(x => x.endsWith('.json'))) {
      const st = fs.statSync(path.join(DAILY, f));
      out.push({ name: 'daily/' + f, size: st.size, at: st.mtime.toISOString(), daily: true });
    }
  } catch (e) { }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function restoreBackup(name) {
  const clean = String(name || '').replace(/^daily\//, '');
  const file = String(name || '').startsWith('daily/') ? path.join(DAILY, clean) : path.join(BK, clean);
  if (!file.startsWith(BK)) throw new Error('اسم ملف غير صالح');
  if (!fs.existsSync(file)) throw new Error('الملف مش موجود');
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!j || !j.state) throw new Error('الملف مش نسخة احتياطية صالحة');
  dbSnapshot('pre-restore');
  backup('before-restore');
  state = Object.assign(emptyState(), j.state);
  version = (version || 0) + 1;
  saveState();
  backup('after-restore');
  return { ok: true, version: version, from: name };
}

/* ---------------- دمج: آخر تعديل بيكسب ---------------- */
const ts = r => Date.parse((r && (r.updatedAt || r.createdAt || r.ts)) || 0) || 0;
function mergeList(a, b) {
  const m = new Map();
  (a || []).forEach(r => { if (r && r.id) m.set(r.id, r); });
  (b || []).forEach(r => {
    if (!r || !r.id) return;
    const cur = m.get(r.id);
    if (!cur || ts(r) >= ts(cur)) m.set(r.id, r);
  });
  return Array.from(m.values());
}
function mergePatients(oldList, newList) {
  const m = new Map();
  (oldList || []).forEach(p => { if (p && p.id) m.set(p.id, p); });
  (newList || []).forEach(p => {
    if (!p || !p.id) return;
    const cur = m.get(p.id) || {};
    const merged = Object.assign({}, cur, p);
    /* الحقول الطبية متتمسحش لو الجهاز اللي بعت مش معاه مفتاح طبي */
    ['chronic', 'allergy', 'notes'].forEach(k => { if (!(k in p) && (k in cur)) merged[k] = cur[k]; });
    m.set(p.id, merged);
  });
  return Array.from(m.values());
}
function countRecords(s) {
  s = s || {};
  return (s.patients || []).length + (s.appts || []).length + (s.visits || []).length + (s.drugs || []).length;
}
/* بيرجع {ok, conflict, deleted} — conflict معناها إن الجهاز اللي بعت عنده نسخة قديمة
   لسطور اتغيرت على السيرفر بعده. بنرفض الحفظة (409) عشان الجهاز يسحب الأول ويدمج
   وبعدين يبعت تاني، بدل ما يكتب فوق تعديل حد تاني. */
function applyPush(incoming, withMed, base) {
  if (!incoming) return { ok: true };
  const countsBefore = collCounts(state);

  /* كشف التعارض: أي سطر جاي من الجهاز أقدم من اللي على السيرفر */
  const conflicts = [];
  COLLS.forEach(c => {
    const cur = new Map();
    (state[c] || []).forEach(r => { if (r && r.id) cur.set(r.id, r); });
    (incoming[c] || []).forEach(r => {
      if (!r || !r.id) return;
      const sv = cur.get(r.id);
      if (sv && ts(r) < ts(sv)) conflicts.push(c + ':' + r.id);
    });
  });
  if (conflicts.length && typeof base === 'number' && base < version) {
    log('push conflict: ' + conflicts.length + ' rows (base ' + base + ' < ' + version + ')');
    return { ok: false, conflict: true, version: version, rows: conflicts.slice(0, 20) };
  }

  /* حماية قبل أي مسح: لو أي مجموعة هتقل ٢٠٪ أو أكتر، خد نسخة من قاعدة البيانات الأول */
  const willShrink = COLLS.filter(c => {
    const a = countsBefore[c], b = ((incoming[c] || []).length);
    return a >= 5 && b < a * 0.8;
  });
  if (willShrink.length) {
    const snap = dbSnapshot('predelete');
    backup('predelete');
    log('predelete guard: ' + willShrink.join(',') + ' (' + JSON.stringify(countsBefore) + ') snapshot=' + snap);
  }
  state.clinic = Object.assign({}, state.clinic, incoming.clinic || {});
  state.settings = Object.assign({}, state.settings, incoming.settings || {});
  state.patients = mergePatients(state.patients, incoming.patients);
  state.appts = mergeList(state.appts, incoming.appts);
  state.drugs = mergeList(state.drugs, incoming.drugs);
  state.users = mergeList(state.users, incoming.users);
  state.audit = mergeList(state.audit, incoming.audit).sort((a, b) => ts(b) - ts(a)).slice(0, 5000);
  if (withMed) {
    state.visits = mergeList(state.visits, incoming.visits);
    state.cx = Object.assign({}, state.cx, incoming.cx || {});
  }
  /* قاعدة تعارض الأدوار: حجزين بنفس الرقم في نفس اليوم — اللي حجز الأول
     (createdAt الأقدم) بياخد الرقم، والتاني بياخد أول رقم فاضي بعده. */
  const renumbered = [];
  (function fixQueue() {
    const byDate = {};
    (state.appts || []).filter(a => a && a.status !== 'cancelled')
      .sort((a, b) => String(a.createdAt || a.updatedAt || '').localeCompare(String(b.createdAt || b.updatedAt || '')))
      .forEach(a => {
        const k = a.date || '';
        byDate[k] = byDate[k] || {};
        const no = Number(a.queueNo) || 0;
        if (no && !byDate[k][no]) { byDate[k][no] = a.id; return; }
        let n = 1; while (byDate[k][n]) n++;
        renumbered.push({ id: a.id, from: no, to: n, date: k });
        a.queueNo = n; a.updatedAt = nowISO();
        byDate[k][n] = a.id;
      });
  })();
  if (renumbered.length) log('queue renumber: ' + JSON.stringify(renumbered.slice(0, 5)));

  version++;
  saveState();
  return { ok: true, deleted: willShrink.length > 0, renumbered: renumbered };
}
function publicState(withMed) {
  const out = {
    clinic: state.clinic, settings: state.settings, patients: state.patients,
    appts: state.appts, drugs: state.drugs, users: state.users, audit: state.audit
  };
  if (withMed) { out.visits = state.visits; out.cx = state.cx; }
  return out;
}

/* ---------------- أدوات HTTP ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};
/* CORS: تطبيق الأندرويد بيحمّل البرنامج من أصل داخلي (appassets) وبيكلم السيرفر
   على الشبكة، فالمتصفح بيعتبره أصل تاني. بنسمح بده للسيرفر المحلي بس
   (مفيش كوكيز ولا جلسات على السيرفر، فالسماح مش بيفتح حاجة). */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Private-Network': 'true',
  'Access-Control-Max-Age': '86400'
};
function send(res, code, body, type) {
  res.writeHead(code, Object.assign({
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  }, CORS));
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, limitMb) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = []; const lim = (limitMb || 60) * 1024 * 1024;
    req.on('data', c => { size += c.length; if (size > lim) { reject(new Error('too big')); req.destroy(); } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function lanAddresses() {
  const out = [];
  const ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(name => {
    (ifs[name] || []).forEach(i => { if (i.family === 'IPv4' && !i.internal) out.push({ name, address: i.address }); });
  });
  return out;
}
const nowISO = () => new Date().toISOString();
const log = (...a) => { try { console.log(...a); } catch (_) {} };
const updater = makeUpdater({ ROOT: ROOT, DATA: DATA, APP_VER: APP_VER, log: log, metaGet: metaGet, metaSet: metaSet });


/* ---------------- البريد اليومي (SMTP) ----------------
   إعدادات البريد بتتخزن على السيرفر في data/email.json (مش بتوصل للعميل تاني)،
   والباسورد بيتبعت مرة واحدة من شاشة الإعدادات. */
const EMAIL_CFG = path.join(DATA, 'email.json');
function emailGet() {
  try { return JSON.parse(fs.readFileSync(EMAIL_CFG, 'utf8')); } catch (e) { return { enabled: false, time: '21:00', host: 'smtp.gmail.com', port: 465, secure: true, from: '', to: '', user: '', pass: '', log: [] }; }
}
function emailSave(cfg) {
  try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(EMAIL_CFG, JSON.stringify(cfg, null, 1), { mode: 0o600 }); } catch (e) { log('email save fail', e.message); }
}
function emailPublic(c) {
  return { enabled: !!c.enabled, time: c.time || '21:00', host: c.host || 'smtp.gmail.com', port: c.port || 465,
    secure: c.secure !== false, from: c.from || '', to: c.to || c.from || '', hasPass: !!c.pass,
    lastSent: c.lastSent || '', lastResult: c.lastResult || null };
}
function emailLog(c, entry) {
  c.log = ([entry].concat(c.log || [])).slice(0, 30);
  c.lastResult = entry; emailSave(c);
}

/* SMTP بسيط: TLS مباشر (465) أو STARTTLS (587) + AUTH LOGIN + مرفق واحد */
function smtpSend(cfg, msg) {
  return new Promise((resolve, reject) => {
    const tls = require('tls'), net = require('net');
    const host = cfg.host || 'smtp.gmail.com', port = +(cfg.port || 465);
    const secure = cfg.secure !== false;
    let sock, buf = '', step = 0, done = false;
    const steps = [];
    const b64 = s => Buffer.from(s, 'utf8').toString('base64');
    const from = cfg.from || cfg.user, to = cfg.to || from;
    const boundary = 'clinic' + Date.now();
    const bodyText = msg.text || '';
    const payload =
      'From: ' + from + '\r\nTo: ' + to + '\r\nSubject: =?UTF-8?B?' + b64(msg.subject || 'Clinic') + '?=\r\n' +
      'MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="' + boundary + '"\r\n\r\n' +
      '--' + boundary + '\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' +
      b64(bodyText).replace(/(.{76})/g, '$1\r\n') + '\r\n' +
      (msg.fileName && msg.fileBase64 ? '--' + boundary + '\r\nContent-Type: application/json; name="' + msg.fileName + '"\r\n' +
        'Content-Disposition: attachment; filename="' + msg.fileName + '"\r\nContent-Transfer-Encoding: base64\r\n\r\n' +
        msg.fileBase64.replace(/(.{76})/g, '$1\r\n') + '\r\n' : '') +
      '--' + boundary + '--\r\n';

    const fail = e => { if (done) return; done = true; try { sock && sock.destroy(); } catch (_) { } reject(e); };
    const ok = () => { if (done) return; done = true; try { sock.end(); } catch (_) { } resolve(true); };
    const write = s => { try { sock.write(s + '\r\n'); } catch (e) { fail(e); } };

    const onLine = line => {
      const code = parseInt(line.slice(0, 3), 10);
      if (step === 0) {                       /* greeting */
        if (code !== 220) return fail(new Error('SMTP: ' + line));
        write('EHLO clinic'); step = 1; return;
      }
      if (step === 1) {
        if (line.indexOf('250-') === 0) return;   /* multi-line EHLO */
        if (code !== 250) return fail(new Error('EHLO: ' + line));
        if (!secure) { write('STARTTLS'); step = 2; return; }
        write('AUTH LOGIN'); step = 4; return;
      }
      if (step === 2) {
        if (code !== 220) return fail(new Error('STARTTLS: ' + line));
        sock = tls.connect({ socket: sock, servername: host }, () => { buf = ''; write('EHLO clinic'); step = 3; });
        sock.on('data', onData); sock.on('error', fail); return;
      }
      if (step === 3) { if (line.indexOf('250-') === 0) return; write('AUTH LOGIN'); step = 4; return; }
      if (step === 4) { write(b64(cfg.user || cfg.from)); step = 5; return; }
      if (step === 5) { write(b64(cfg.pass || '')); step = 6; return; }
      if (step === 6) {
        if (code !== 235) return fail(new Error('AUTH: ' + line));
        write('MAIL FROM:<' + from + '>'); step = 7; return;
      }
      if (step === 7) { if (code !== 250) return fail(new Error('MAIL: ' + line)); write('RCPT TO:<' + to + '>'); step = 8; return; }
      if (step === 8) { if (code !== 250 && code !== 251) return fail(new Error('RCPT: ' + line)); write('DATA'); step = 9; return; }
      if (step === 9) { if (code !== 354) return fail(new Error('DATA: ' + line)); write(payload.replace(/\r\n\./g, '\r\n..') + '\r\n.'); step = 10; return; }
      if (step === 10) { if (code !== 250) return fail(new Error('SEND: ' + line)); write('QUIT'); return ok(); }
    };
    /* ردود SMTP ممكن تيجي على أكتر من سطر (535-... وبعدها 535 ...).
       بنجمعهم في سطر واحد، وإلا الرسالة بتتقطع في نصها (زي «go to» وبعدها اللينك). */
    let multi = '';
    function onData(chunk) {
      buf += chunk.toString('utf8');
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        const cont = line.length > 3 && line.charAt(3) === '-';
        if (multi) {
          multi += ' ' + line.slice(4);
          if (cont) continue;
          const full = multi; multi = '';
          try { onLine(full); } catch (e) { fail(e); }
          continue;
        }
        if (cont) { multi = line.slice(0, 3) + ' ' + line.slice(4); continue; }
        try { onLine(line); } catch (e) { fail(e); }
      }
    }
    try {
      if (secure) { sock = tls.connect({ host: host, port: port, servername: host }, () => { }); }
      else { sock = net.connect({ host: host, port: port }, () => { }); }
      sock.setTimeout(30000, () => fail(new Error('SMTP timeout')));
      sock.on('data', onData);
      sock.on('error', fail);
    } catch (e) { fail(e); }
  });
}

function emailSummaryText() {
  const d = new Date();
  const key = d.toISOString().slice(0, 10);
  let st = {};
  try { st = publicState(false) || {}; } catch (e) { }
  const appts = (st.appts || []).filter(a => a.date === key && a.status !== 'cancelled');
  const paid = appts.filter(a => a.paid);
  const total = paid.reduce((s, a) => s + (+a.fee || 0), 0);
  const consults = appts.filter(a => a.type === 'consult').length;
  const ins = appts.filter(a => a.insurerId);
  const insShare = ins.reduce((s, a) => s + (+a.companyShare || 0), 0);
  return 'ملخص يوم ' + key + '\n' +
    '• عدد المرضى: ' + appts.length + ' (كشوف ' + (appts.length - consults) + ' · استشارات ' + consults + ')\n' +
    '• المحصل: ' + total + ' ج.م\n' +
    (ins.length ? '• تأمين: ' + ins.length + ' حالة · حصة الشركات ' + insShare + ' ج.م\n' : '') +
    '• المرضى المسجلين: ' + ((st.patients || []).length) + ' · الزيارات: ' + ((st.visits || []).length) + '\n' +
    '\nالنسخة الاحتياطية الكاملة في المرفق.\n— برنامج العيادة';
}

async function emailSendNow(reason) {
  const c = emailGet();
  if (!c.from || !c.pass) { emailLog(c, { at: nowISO(), ok: false, reason: reason || 'manual', error: 'مفيش بيانات بريد محفوظة' }); return { ok: false, error: 'no-config' }; }
  const stamp = nowISO().slice(0, 19).replace(/[:T]/g, '-');
  const fileName = 'clinic-backup-' + stamp + '.json';
  let fileBase64 = '';
  try {
    /* النسخة الكاملة اللي على السيرفر — بالبيانات الطبية لو جهاز بيمفتاح طبي بعتها.
       (مش publicState، عشان منسيبش حاجة بره النسخة الاحتياطية) */
    fileBase64 = Buffer.from(JSON.stringify({ app: 'clinic', ver: APP_VER, savedAt: nowISO(), state: state }), 'utf8').toString('base64');
  } catch (e) { }
  try {
    await smtpSend(c, { subject: 'نسخة العيادة اليومية — ' + new Date().toISOString().slice(0, 10), text: emailSummaryText(), fileName, fileBase64 });
    c.lastSent = nowISO();
    emailLog(c, { at: nowISO(), ok: true, reason: reason || 'manual', to: c.to || c.from });
    return { ok: true };
  } catch (e) {
    emailLog(c, { at: nowISO(), ok: false, reason: reason || 'manual', error: String(e.message || e).slice(0, 200) });
    return { ok: false, error: String(e.message || e).slice(0, 200) };
  }
}

/* إرسال يومي: بيتأكد كل دقيقة، ولو الوقت جه والنهارده مابعتش، يبعت */
setInterval(function () {
  const c = emailGet();
  if (!c.enabled) return;
  const now = new Date();
  const hm = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
  if (hm !== (c.time || '21:00')) return;
  const today = now.toISOString().slice(0, 10);
  if ((c.lastSent || '').slice(0, 10) === today) return;
  emailSendNow('daily').then(function (r) { log('daily email:', r.ok ? 'sent' : r.error); });
}, 60000);

/* ---------------- السيرفر ---------------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);
  const m = req.method;
  if (m === 'OPTIONS') { send(res, 204, ''); return; }
  try {
    if (p === '/api/health') {
      return send(res, 200, { ok: true, app: 'clinic', ver: APP_VER, version: version, savedAt: savedAt });
    }
    if (p === '/api/state' && m === 'GET') {
      const withMed = url.searchParams.get('med') === '1';
      return send(res, 200, { version: version, savedAt: savedAt, state: publicState(withMed) });
    }
    if (p === '/api/state' && m === 'POST') {
      const raw = await readBody(req, 60);
      let body;
      try { body = JSON.parse(raw); } catch (e) { return send(res, 400, { ok: false, error: 'bad json' }); }
      const r = applyPush(body.state, !!body.med, body.base);
      if (r.conflict) return send(res, 409, { ok: false, conflict: true, version: version, savedAt: savedAt, rows: r.rows });
      return send(res, 200, { ok: true, version: version, savedAt: savedAt, protected: !!r.deleted, renumbered: (r.renumbered || []).length });
    }
    if (p === '/api/backup' && m === 'POST') {
      const name = backup('manual');
      return send(res, 200, { ok: !!name, file: name, dir: BK });
    }
    if (p === '/api/backups') {
      return send(res, 200, { ok: true, dir: BK, list: listBackups(), last: metaGet('lastBackup') || null });
    }
    if (p === '/api/restore' && m === 'POST') {
      const body = JSON.parse(await readBody(req, 2) || '{}');
      try { return send(res, 200, restoreBackup(body.name)); }
      catch (e) { return send(res, 200, { ok: false, error: e.message }); }
    }
    if (p === '/api/info') {
      const urls = lanAddresses().map(a => 'http://' + a.address + ':' + PORT + '/');
      return send(res, 200, {
        ok: true, app: 'clinic', ver: APP_VER, version: version, savedAt: savedAt,
        urls: urls, port: PORT, dataPath: DATA, backupDir: BK,
        backups: listBackups().length, lastBackup: metaGet('lastBackup') || null,
        dbSnapshots: (() => { try { return fs.readdirSync(DBBK).filter(f => f.endsWith('.db')).length; } catch (e) { return 0; } })(),
        update: { check: metaGet('updCheck') || null, apply: metaGet('updApply') || null, rollback: metaGet('updRollbackDone') || null }
      });
    }
    if (p === '/api/diag') {
      let disk = null;
      try { const st = fs.statSync(DBF); disk = { dbBytes: st.size, freeBytes: null }; } catch (e) { }
      return send(res, 200, {
        ok: true, ver: APP_VER, version: version, savedAt: savedAt, node: process.version,
        platform: process.platform, dataPath: DATA, db: DBF, disk: disk,
        backups: listBackups().slice(0, 5), counts: {
          patients: (state.patients || []).length, appts: (state.appts || []).length,
          visits: (state.visits || []).length, drugs: (state.drugs || []).length, users: (state.users || []).length
        }
      });
    }
    /* ---------- التحديث ---------- */
    if (p === '/api/update/check' && m === 'POST') {
      try {
        const info = await updater.check();
        metaSet('updCheck', { at: nowISO(), cur: APP_VER, latest: info.latest, newer: info.newer });
        return send(res, 200, Object.assign({ ok: true }, info));
      } catch (e) { return send(res, 200, { ok: false, error: 'مش عارف يتحقق من التحديث: ' + e.message }); }
    }
    if (p === '/api/update/info') {
      return send(res, 200, {
        ok: true, ver: APP_VER, check: metaGet('updCheck') || null, apply: metaGet('updApply') || null,
        rollback: metaGet('updRollbackDone') || null, lastBackup: metaGet('lastBackup') || null,
        lastResult: (() => { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'update', 'last-result.json'), 'utf8')); } catch (e) { return null; } })()
      });
    }
    if (p === '/api/update/apply' && m === 'POST') {
      let r;
      try { r = await updater.apply({ port: (server.address() || {}).port || PORT0, who: 'manager' }); }
      catch (e) { log('update apply failed:', e.message); return send(res, 200, { ok: false, error: e.message }); }
      metaSet('updApply', { at: nowISO(), from: APP_VER, to: r.to, backup: r.backup });
      send(res, 200, Object.assign({ ok: true }, r));
      log('update: restarting for', r.to);
      setTimeout(() => process.exit(0), 1500);
      return;
    }
    if (p === '/api/update/rollback' && m === 'POST') {
      let r;
      try { r = await updater.rollback({ port: (server.address() || {}).port || PORT0, who: 'manager' }); }
      catch (e) { return send(res, 200, { ok: false, error: e.message }); }
      metaSet('updRollbackDone', { at: nowISO(), to: r.to });
      send(res, 200, Object.assign({ ok: true }, r));
      setTimeout(() => process.exit(0), 1500);
      return;
    }
    if (p === '/api/email/config' && m === 'GET') {
      return send(res, 200, { ok: true, config: emailPublic(emailGet()) });
    }
    if (p === '/api/email/config' && m === 'POST') {
      const body = JSON.parse(await readBody(req, 2) || '{}');
      const c = emailGet();
      ['enabled', 'time', 'host', 'port', 'secure', 'from', 'to', 'user'].forEach(function (k) { if (body[k] !== undefined) c[k] = body[k]; });
      if (body.pass) c.pass = body.pass;
      emailSave(c);
      return send(res, 200, { ok: true, config: emailPublic(c) });
    }
    if (p === '/api/email/send' && m === 'POST') {
      const r = await emailSendNow('manual');
      return send(res, 200, r);
    }
    if (p === '/api/email/log') {
      const c = emailGet();
      return send(res, 200, { ok: true, log: (c.log || []).slice(0, 20), config: emailPublic(c) });
    }
    if (p === '/api/update/file' && m === 'POST') {
      try {
        fs.mkdirSync(path.join(DATA, 'update'), { recursive: true });
        const dest = path.join(DATA, 'update', 'upload-' + Date.now() + '.zip');
        await new Promise((resolve, reject) => {
          const ws = fs.createWriteStream(dest);
          let n = 0;
          req.on('data', c => { n += c.length; if (n > 150 * 1024 * 1024) { req.destroy(); reject(new Error('الملف كبير أوي')); } });
          req.on('error', reject); ws.on('error', reject); ws.on('finish', resolve);
          req.pipe(ws);
        });
        const r = await updater.apply({ port: (server.address() || {}).port || PORT0, who: 'manager', file: dest });
        send(res, 200, Object.assign({ ok: true }, r));
        setTimeout(() => process.exit(0), 1500);
        return;
      } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
    }
    if (p === '/join') {
      const urlsJson = JSON.stringify(lanAddresses().map(a => 'http://' + a.address + ':' + PORT + '/'));
      let qrjs = '';
      try { qrjs = fs.readFileSync(path.join(PUB, 'qrcode.js'), 'utf8'); } catch (e) { }
      let html = '';
      try { html = fs.readFileSync(path.join(PUB, 'join.html'), 'utf8'); } catch (e) { }
      if (!html) return send(res, 404, 'join page missing', 'text/plain; charset=utf-8');
      html = html.replace('__URLS__', () => urlsJson).replace('__QRJS__', () => qrjs);
      return send(res, 200, html, 'text/html; charset=utf-8');
    }

    /* ملفات الواجهة */
    let file = p === '/' ? '/index.html' : p;
    const full = path.join(PUB, path.normalize(file).replace(/^(\.\.[\/\\])+/, ''));
    if (!full.startsWith(PUB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      return send(res, 404, 'not found', 'text/plain; charset=utf-8');
    }
    const type = MIME[path.extname(full).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, Object.assign({ 'Content-Type': type, 'Cache-Control': 'no-cache' }, CORS));
    res.end(fs.readFileSync(full));
  } catch (e) {
    log('request error:', e && e.message);
    send(res, 500, { ok: false, error: String((e && e.message) || e) });
  }
});

let PORT = PORT0;

function listen(port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => resolve(port));
  });
}

function banner(port) {
  const urls = lanAddresses();
  console.log('');
  console.log('============================================================');
  console.log('   نظام إدارة العيادة — السيرفر شغال');
  console.log('   (إصدار ' + APP_VER + ')');
  console.log('============================================================');
  console.log('   على الجهاز ده:            http://localhost:' + port + '/');
  urls.forEach(a => console.log('   من الموبايل/الأجهزة:      http://' + a.address + ':' + port + '/'));
  console.log('   صفحة الانضمام (فيها QR):  http://localhost:' + port + '/join');
  console.log('------------------------------------------------------------');
  console.log('   البيانات:        ' + DBF);
  console.log('   النسخ الاحتياطية: ' + BK);
  console.log('------------------------------------------------------------');
  console.log('   ما تقفلش الشاشة السودة دي — دي السيرفر.');
  console.log('   لو اتقفلت، الأجهزة التانية مش هتوصل للبيانات.');
  console.log('============================================================');
  console.log('');
}

(async () => {
  loadState();
  backup('start');
  dbSnapshot('startup');
  if (SELFTEST) {
    const ok = !!kvGet('state');
    console.log(ok ? 'selftest ok' : 'selftest failed');
    process.exit(ok ? 0 : 1);
  }
  let port = PORT0;
  for (let i = 0; i < 12; i++) {
    try { await listen(port); break; } catch (e) {
      if (e && e.code === 'EADDRINUSE') { port++; continue; }
      console.error('مش قادر يفتح البورت:', e.message); process.exit(1);
    }
  }
  PORT = (server.address() || {}).port || port;
  banner(PORT);
  metaSet('lastStart', { at: nowISO(), port: PORT, ver: APP_VER, node: process.version });
  if (!NO_OPEN && process.platform === 'win32') {
    try { spawn('cmd', ['/c', 'start', '', 'http://localhost:' + PORT + '/'], { detached: true, stdio: 'ignore' }).unref(); } catch (e) { }
  }
  /* نسخة احتياطية كل ٦ ساعات + عند الإغلاق */
  setInterval(() => backup('auto'), 6 * 60 * 60 * 1000);
  const bye = () => { try { backup('exit'); } catch (e) { } process.exit(0); };
  process.on('SIGINT', bye);
  process.on('SIGTERM', bye);
})();
