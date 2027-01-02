'use strict';
/* مستشفى النحاس التخصصي — خادم محلي
   Node + SQLite (بدون أي مكتبات خارجية).
   البرنامج نفسه (public/) هو نسخة الويب المولّدة من docs/nahhas، فقط الحفظ هنا على الخادم. */
/* 0.36.188e: تبديل ملف الـEXE نفسه (تحديث النسخة المحزومة) — يجب أن يكون أول شيء قبل أي إعداد */
if (process.argv.includes('--apply-exe')) {
  require('./selfupdate.js').run(process.argv).then(c => process.exit(c || 0)).catch(e => { console.error('self-update failed:', e && e.message); process.exit(1); });
  return;
}
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { makeCloud } = require('./cloud.js');
const { makeUpdater } = require('./updater.js');
const { makeService } = require('./service.js');
const { runInstall } = require('./setup.js');
const { makeSite } = require('./site-public.js');

/* 0.36.182: نسخة EXE واحدة — الجذر هو فولدر الملف التنفيذي، وإلا فولدر السكربت */
const ROOT = process.pkg ? path.dirname(process.execPath) : __dirname;
/* 0.36.182: نفس الـEXE هو المثبّت — ElNahas-Setup.exe --install */
const _isSetupExe = /setup/i.test(path.basename(process.execPath || ''));
if (process.argv.includes('--install') || (_isSetupExe && !process.argv.includes('--server') && !process.argv.includes('--no-install'))) {
  Promise.resolve(runInstall()).then(c => process.exit(c || 0)).catch(e => { console.error('setup failed:', e && e.message); process.exit(1); });
  return;
}
/* 0.36.182: لو لا يوجد فولدر public جنب الـEXE، بنقرأ الواجهة المدمجة جوّه الملف نفسه */
const PUB_EXT = path.join(ROOT, 'public');
const PUB_SNAP = path.join(__dirname, 'public');
const PUB = fs.existsSync(path.join(PUB_EXT, 'index.html')) ? PUB_EXT
  : (fs.existsSync(path.join(PUB_SNAP, 'index.html')) ? PUB_SNAP : PUB_EXT);
const DATA = path.join(ROOT, 'data');
/* 0.36.211: الحزمة لو اتفكت داخل مجلد data نفسه تكون data\data\nahhas.db والخادم يشوف قاعدة فاضية.
   بنصلّح المكان لوحدنا بدل ما نخلّي المستخدم يدوّر. */
const fixNestedData = () => {
  try {
    const nested = path.join(DATA, 'data');
    const main = path.join(DATA, 'nahhas.db');
    const inner = path.join(nested, 'nahhas.db');
    if (!fs.existsSync(inner)) return false;
    if (fs.existsSync(main)) return false;
    fs.mkdirSync(DATA, { recursive: true });
    for (const ext of ['', '-wal', '-shm']) {
      const a = path.join(nested, 'nahhas.db' + ext), b = path.join(DATA, 'nahhas.db' + ext);
      if (fs.existsSync(a)) { try { fs.renameSync(a, b); } catch (e) { try { fs.copyFileSync(a, b); } catch (e2) {} } }
    }
    try { fs.rmSync(nested, { recursive: true, force: true }); } catch (e) {}
    console.log('  OK - fixed database location (was data\\data, moved to data)');
    return true;
  } catch (e) { return false; }
};
fixNestedData();
/* 0.36.182: package.json من جنب الـEXE، ولو غير موجود فالمدمج جوّه الملف */
const PKG = (() => {
  for (const f of [path.join(ROOT, 'package.json'), path.join(__dirname, 'package.json')]) {
    try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (_) { }
  }
  return { version: '0.0.0' };
})();
const APP_VER = PKG.version;
const BOOT_ID = crypto.randomBytes(8).toString('hex');   /* 0.36.216: هوية تشغيل الخادم — الواجهة تعرف إنه اتعاد تشغيله */
const HITER = 150000;                 // نفس عدد تكرارات التشفير التي في البرنامج
const SESSION_DAYS = 30;
const PORT_ARG = (process.argv.find(a => /^--port=/.test(a)) || '').split('=')[1];
const PORT0 = +(PORT_ARG || process.env.PORT || 8080);
const OPEN_BROWSER = !process.argv.includes('--no-open');

fs.mkdirSync(DATA, { recursive: true });
let DBF = path.join(DATA, 'nahhas.db');
/* 0.36.91: «افتح القاعدة هذه» بيسجّل مسار القاعدة — الخادم يفتحها مكان قاعدة فولدره بدون نسخ ولا لمس أي ملف */
try {
  const _pj = JSON.parse(fs.readFileSync(path.join(DATA, 'dbpath.json'), 'utf8'));
  if (_pj && _pj.file && fs.existsSync(_pj.file)) { DBF = String(_pj.file); console.log('db path override:', DBF); }
} catch (_) { }
/* 0.36.88: لو التحديث ساب قاعدة فاضية، بنرجّع بيانات ما قبل التحديث تلقائيًا قبل أي فتح */
let AUTORESTORE = null;
try {
  const expF = path.join(DATA, 'update', 'expect.json');
  if (fs.existsSync(expF)) {
    let exp = null; try { exp = JSON.parse(fs.readFileSync(expF, 'utf8')); } catch (_) { }
    const cur = fs.existsSync(DBF) ? dbCountsOf(DBF) : { rows: 0, users: 0 };
    if (exp && +exp.rows > 0 && cur && cur.rows < +exp.rows) {
      const cands = [];
      try {
        for (const f of fs.readdirSync(path.join(DATA, 'backups'))) {
          const q = path.join(DATA, 'backups', f, 'nahhas.db');
          if (fs.existsSync(q)) cands.push(q);
          if (/\.db\.nhbak$/i.test(f)) {
            try {
              const p = bkkey.open(fs.readFileSync(path.join(DATA, 'backups', f)));
              if (p && p.length > 16) { const t = path.join(DATA, 'backups', '.auto-' + f + '.db'); fs.writeFileSync(t, p); cands.push(t); }
            } catch (_) { }
          }
        }
      } catch (_) { }
      cands.sort().reverse();
      for (const q of cands) {
        const c = dbCountsOf(q);
        if (!c || c.rows < +exp.rows) continue;
        try { if (fs.existsSync(DBF)) fs.copyFileSync(DBF, DBF + '.empty-' + Date.now()); } catch (_) { }
        fs.copyFileSync(q, DBF);
        try { fs.rmSync(DBF + '-wal', { force: true }); } catch (_) { }
        try { fs.rmSync(DBF + '-shm', { force: true }); } catch (_) { }
        AUTORESTORE = { from: q, rows: c.rows, expected: +exp.rows, at: new Date().toISOString() };
        break;
      }
    }
  }
} catch (e) { console.error('auto-restore failed:', e.message); }
/* 0.36.112: لو ملف القاعدة تالف (قطع كهرباء/قرص)، بنرجّع آخر نسخة سليمة قبل الفتح — لأن البرنامج يقوم غير يقف */
function dbHeaderOk() {
  try {
    const fd = fs.openSync(DBF, 'r');
    const b = Buffer.alloc(16); const n = fs.readSync(fd, b, 0, 16, 0); fs.closeSync(fd);
    if (!n) return true;                                  /* ملف جديد فاضي */
    return b.slice(0, 15).toString('latin1') === 'SQLite format 3';
  } catch (e) { return true; }
}
/* 0.36.302 (بند ١٦): رجوع تلقائي من النسخة الاحتياطية عند أي شكل تلف — قبل أي جدول أو أي حفظ.
   الترتيب: اليومية الأول، وبعدها الساعية، وبعدها نسخ التشغيل. وكل نسخة يجب أن يكون فيها سجلات فعلية. */
const BKD0 = path.join(DATA, 'backups');
const LOGF0 = path.join(DATA, 'log.txt');
let CORRUPT_NO_BACKUP = false;
function backupCandidates() {
  let files = [];
  try { files = fs.readdirSync(BKD0); } catch (e) { return []; }
  const tier = f => /^nahhas-\d{4}-\d{2}-\d{2}\.db\.nhbak$/.test(f) ? 0
    : (/^hour-.*\.db\.nhbak$/.test(f) ? 1
      : (/^startup-.*\.db\.nhbak$/.test(f) ? 2 : 9));
  return files.map(f => {
    let m = 0; try { m = fs.statSync(path.join(BKD0, f)).mtimeMs; } catch (e) { }
    return { f: f, t: tier(f), m: m };
  }).filter(x => x.t < 9).sort((a, b) => a.t - b.t || b.m - a.m);
}
function setAsideCorrupt(tag) {
  try { if (fs.existsSync(DBF)) fs.renameSync(DBF, DBF + '.bad-' + Date.now() + (tag ? '-' + tag : '')); } catch (_) { }
  try { fs.rmSync(DBF + '-wal', { force: true }); } catch (_) { }
  try { fs.rmSync(DBF + '-shm', { force: true }); } catch (_) { }
}
let _recovered = null;
function restoreFromNewestBackup(why) {
  let keys = null;
  try { keys = require('./bkkey.js').makeKeys(DATA); } catch (e) { console.log('bkkey: ' + e.message); return null; }
  for (const c of backupCandidates()) {
    try {
      const plain = keys.open(fs.readFileSync(path.join(BKD0, c.f)));
      if (!plain || plain.length < 100) { console.log('backup empty/short: ' + c.f); continue; }
      const tmp = path.join(BKD0, '.recover-' + Date.now() + '.db');
      fs.writeFileSync(tmp, plain);
      const cnt = dbCountsOf(tmp);
      if (!cnt || !cnt.rows) { try { fs.rmSync(tmp, { force: true }); } catch (_) { } console.log('backup has no rows: ' + c.f); continue; }
      setAsideCorrupt('corrupt');
      fs.copyFileSync(tmp, DBF);
      try { fs.rmSync(tmp, { force: true }); } catch (_) { }
      _recovered = { file: c.f, rows: cnt.rows, why: why, at: new Date().toISOString() };
      console.log('!! db restored from backup — ' + c.f + ' — ' + cnt.rows + ' (' + why + ')');
      try { fs.appendFileSync(LOGF0, '[' + new Date().toLocaleTimeString('en-GB') + '] db restored from backup — ' + c.f + ' — rows=' + cnt.rows + ' (' + why + ')\n', 'utf8'); } catch (_) { }
      return _recovered;
    } catch (e) { console.log('backup unusable: ' + c.f + ' — ' + e.message); }
  }
  return null;
}
function openDbFile() {
  const d = new DatabaseSync(DBF);
  d.exec('PRAGMA journal_mode=WAL');
  d.exec('PRAGMA busy_timeout=8000');
  return d;
}
function dbQuickHealth(d) {
  try {
    const r = d.prepare('PRAGMA integrity_check').all();
    const t = String((r[0] && Object.values(r[0])[0]) || '').toLowerCase();
    return { ok: t === 'ok', detail: t.slice(0, 200) };
  } catch (e) { return { ok: false, detail: e.message }; }
}
function schemaGone(d) {
  try {
    const n = d.prepare("SELECT COUNT(*) c FROM sqlite_master WHERE type='table' AND name IN ('rec','users')").get().c;
    return (+n || 0) < 2;
  } catch (e) { return true; }
}
function recRowCount(d) { try { return +d.prepare('SELECT COUNT(*) c FROM rec').get().c || 0; } catch (e) { return -1; } }

/* قاعدة موجودة أصلاً؟ (تنصيب جديد = لا يوجد ملف) — الفحوصات التي تحت للقواعد الموجودة فقط */
let DB_EXISTED = false;
try { DB_EXISTED = fs.existsSync(DBF) && fs.statSync(DBF).size > 0; } catch (e) { DB_EXISTED = false; }
/* 0.36.392: قاعدة صفر بايت = ضياع صامت (كانت تُفتح فاضية والمستخدم ما يعرفش).
   لو الملف موجود وفاضي: نرجّع من نسخة سليمة ونقول للمستخدم، ولو لا يوجد نسخة نرفع تحذيرًا واضحًا. */
let ZERO_DB_RECOVERED = null, ZERO_DB_WARN = false;
try {
  const _exists = fs.existsSync(DBF);
  const _size = _exists ? fs.statSync(DBF).size : -1;
  if (_exists && _size === 0) {
    let _cands = [];
    try { _cands = backupCandidates(); } catch (e) { _cands = []; }
    if (_cands.length) {
      const _r = restoreFromNewestBackup('zero-byte');
      try { DB_EXISTED = fs.existsSync(DBF) && fs.statSync(DBF).size > 0; } catch (e) { }
      if (DB_EXISTED) ZERO_DB_RECOVERED = { from: (_r && _r.from) || 'backup', at: new Date().toISOString() };
    }
    if (!DB_EXISTED) ZERO_DB_WARN = true;
    try { console.log('!! قاعدة البيانات كانت صفر بايت — ' + (ZERO_DB_RECOVERED ? ('تم الرجوع من نسخة: ' + ZERO_DB_RECOVERED.from) : 'لا توجد نسخة سليمة — الخادم يعمل على قاعدة فارغة!')); } catch (_) { }
  }
} catch (e) { try { console.log('zero-db check failed: ' + e.message); } catch (_) { } }
/* ١) هيدر تالف (صفر بايت / مقصوص / تالف) */
if (DB_EXISTED && !dbHeaderOk()) restoreFromNewestBackup('header-bad');
/* ٢) الملف لا أستطيع يفتح */
let db = null;
try { db = openDbFile(); }
catch (e) {
  console.log('!! DB open failed: ' + e.message);
  restoreFromNewestBackup('open-failed');
  try { db = openDbFile(); } catch (e2) { console.log('!! still unreadable: ' + e2.message); db = null; }
}
/* ٣) الملف يفتح لكن الصفحات تالفة (integrity_check غير ok) */
if (db) {
  const h = dbQuickHealth(db);
  if (!h.ok) {
    console.log('!! DB integrity failed: ' + h.detail);
    try { db.close(); } catch (_) { }
    const r = restoreFromNewestBackup('integrity:' + h.detail);
    try { db = openDbFile(); } catch (e3) { db = null; }
    if (!r) { CORRUPT_NO_BACKUP = true; }
  }
}
/* ٤) الملف يفتح لكن الجداول اختفت (قاعدة فاضية) ويوجد فيه نسخة فيها بيانات — قاعدة موجودة فقط */
if (db && DB_EXISTED && schemaGone(db)) {
  try { db.close(); } catch (_) { }
  const r = restoreFromNewestBackup('schema-missing');
  try { db = openDbFile(); } catch (e4) { db = null; }
  if (!r && db && schemaGone(db)) {
    /* لا يوجد نسخة سليمة خالص — غير ننفّذ قاعدة جديدة بصمت: الحفظ بيُغلق بشاشة حمراء */
    CORRUPT_NO_BACKUP = true;
  }
}
/* ٥) لا يوجد قاعدة صالحة بأي حال: الملف التالف بيتنقل جانبًا (غير يُحذف)، وقاعدة جديدة تُنفَّذ والحفظ مقفول */
if (!db) {
  setAsideCorrupt('unreadable');
  db = openDbFile();
  if (DB_EXISTED) CORRUPT_NO_BACKUP = true;
}
/* 0.36.203: ضبط الـWAL — الـcheckpoint التلقائي على قاعدة كبيرة كان يتوقف كل الطلبات ثواني */
try {
  /* 0.36.392: FULL افتراضيًا — قطع الكهرباء كان يضيّع شغل لأن الـWAL ما بيتفريغش غير عند السقف */
  db.exec('PRAGMA synchronous=' + (process.env.NH_SYNC || 'FULL'));
  db.exec('PRAGMA wal_autocheckpoint=' + (process.env.NH_WAL_AC ? +process.env.NH_WAL_AC : 1000));
  db.exec('PRAGMA cache_size=-65536');
} catch (e) { log('pragmas: ' + e.message); }
db.exec(`CREATE TABLE IF NOT EXISTS rec(coll TEXT NOT NULL,id INTEGER NOT NULL,json TEXT NOT NULL,PRIMARY KEY(coll,id))`);
db.exec(`CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL)`);
/* 0.36.143: عدّاد ترقيم المستندات — ذري لكل (نوع، سنة) لأن ١٤ جهاز ما يطلعوش نفس الرقم */
db.exec(`CREATE TABLE IF NOT EXISTS docno(code TEXT NOT NULL,year INTEGER NOT NULL,last INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(code,year))`);
db.exec(`CREATE TABLE IF NOT EXISTS users(u TEXT PRIMARY KEY COLLATE NOCASE,json TEXT NOT NULL)`);
db.exec(`CREATE TABLE IF NOT EXISTS saves(save_id TEXT PRIMARY KEY,at TEXT NOT NULL)`);
db.exec(`CREATE TABLE IF NOT EXISTS sessions(tok TEXT PRIMARY KEY,u TEXT NOT NULL,at TEXT NOT NULL,exp INTEGER NOT NULL)`);
/* 0.36.216: جلسة «تبديل الدور» بتحمل مين صاحب الحساب الأصلي */
try { db.exec('ALTER TABLE sessions ADD COLUMN imp_by TEXT'); } catch (_) {}
/* 0.36.83: سجل الأجهزة — حد أقصى 14 جهاز، بصمة جهاز غير IP، وحجب/طرد */
db.exec(`CREATE TABLE IF NOT EXISTS dev_reg(fp TEXT PRIMARY KEY,name TEXT,ip TEXT,user TEXT,first_at TEXT,last_at TEXT,blocked INTEGER DEFAULT 0,agent TEXT)`);
db.exec(`CREATE TABLE IF NOT EXISTS sess_dev(tok TEXT PRIMARY KEY,fp TEXT,at TEXT)`);
db.exec(`CREATE TABLE IF NOT EXISTS admin_bind(u TEXT PRIMARY KEY,fp TEXT,at TEXT)`);
db.exec(`CREATE TABLE IF NOT EXISTS devices(slot INTEGER PRIMARY KEY,at TEXT NOT NULL,note TEXT)`);
/* 0.36.302 (بند ١٨): سجل تشغيلات الخادم — كل قومة وكل قفلة. القفلة الناقصة = الخادم وقع */
db.exec(`CREATE TABLE IF NOT EXISTS boots(id INTEGER PRIMARY KEY AUTOINCREMENT,boot TEXT,at TEXT NOT NULL,ver TEXT,clean_at TEXT,reason TEXT)`);
try {
  const _last = db.prepare('SELECT id,boot,at FROM boots ORDER BY id DESC LIMIT 1').get();
  if (_last && !_last.clean_at) db.prepare('UPDATE boots SET reason=? WHERE id=?').run('crash', _last.id);
  db.prepare('INSERT INTO boots(boot,at,ver) VALUES(?,?,?)').run(BOOT_ID, new Date().toISOString(), APP_VER);
} catch (e) { console.log('boot log: ' + e.message); }
/* علامة القفلة النظيفة — لو الخادم أُغلق بأمر غير بوقع */
function markCleanBoot() { try { st('UPDATE boots SET clean_at=? WHERE boot=?').run(new Date().toISOString(), BOOT_ID); } catch (e) { } }
/* 0.36.392: أُزيل المعالج القديم — كان يعمل process.exit فورًا فيمنع الإغلاق الآمن (checkpoint + نسخة) */
/* 0.36.203: جلسات الدخول التجريبي (المطور يدخل بحساب أي مستخدم) — للسجل والإلغاء */
db.exec(`CREATE TABLE IF NOT EXISTS sess_imp(tok TEXT PRIMARY KEY,dev TEXT NOT NULL,target TEXT NOT NULL,at TEXT NOT NULL,ended TEXT)`);
/* 0.36.203: تتبّع التغييرات للمزامنة بالفروق (delta).
   عدّاد عام + عمود chg على كل سجل + تريجرات، فكل كتابة (من أي مسار) بتاخد رقم متزايد
   من غير ما نلمس كود الحفظ. المحذوف يُسجَّل في rec_del لأن الأجهزة تعرف تشيله. */
try {
  const _cols = db.prepare("PRAGMA table_info(rec)").all().map(c => c.name);
  if (_cols.indexOf('chg') < 0) db.exec("ALTER TABLE rec ADD COLUMN chg INTEGER NOT NULL DEFAULT 0");
  db.exec(`CREATE TABLE IF NOT EXISTS chgseq(id INTEGER PRIMARY KEY CHECK(id=1), v INTEGER NOT NULL DEFAULT 0)`);
  db.exec(`INSERT OR IGNORE INTO chgseq(id,v) VALUES(1,0)`);
  db.exec(`CREATE TABLE IF NOT EXISTS rec_del(coll TEXT NOT NULL,id INTEGER NOT NULL,chg INTEGER NOT NULL)`);
  db.exec(`CREATE INDEX IF NOT EXISTS rec_chg_idx ON rec(chg)`);
  db.exec(`CREATE INDEX IF NOT EXISTS rec_del_idx ON rec_del(chg)`);
  db.exec(`CREATE TRIGGER IF NOT EXISTS rec_ai AFTER INSERT ON rec BEGIN
    UPDATE chgseq SET v=v+1 WHERE id=1;
    UPDATE rec SET chg=(SELECT v FROM chgseq WHERE id=1) WHERE rowid=new.rowid;
  END`);
  db.exec(`CREATE TRIGGER IF NOT EXISTS rec_au AFTER UPDATE ON rec BEGIN
    UPDATE chgseq SET v=v+1 WHERE id=1;
    UPDATE rec SET chg=(SELECT v FROM chgseq WHERE id=1) WHERE rowid=new.rowid;
  END`);
  db.exec(`CREATE TRIGGER IF NOT EXISTS rec_ad AFTER DELETE ON rec BEGIN
    UPDATE chgseq SET v=v+1 WHERE id=1;
    INSERT INTO rec_del(coll,id,chg) VALUES(old.coll,old.id,(SELECT v FROM chgseq WHERE id=1));
  END`);
  /* بداية العدّاد عند أكبر رقم موجود (أول تشغيل بعد الترقية) */
  const _mx = db.prepare("SELECT COALESCE(MAX(chg),0) m FROM rec").get().m;
  const _cur = db.prepare("SELECT v FROM chgseq WHERE id=1").get().v;
  if (+_cur < +_mx) db.exec("UPDATE chgseq SET v=" + (+_mx) + " WHERE id=1");
} catch (e) { log('delta schema: ' + e.message); }
/* 0.36.388: أرقام السجلات بقت من الخادم — عدّاد ذري لكل مجموعة، وخريطة uuid للمطابقة */
try {
  db.exec(`CREATE TABLE IF NOT EXISTS idseq(coll TEXT PRIMARY KEY, last INTEGER NOT NULL DEFAULT 0)`);
  db.exec(`CREATE TABLE IF NOT EXISTS uuid_map(uuid TEXT PRIMARY KEY, coll TEXT NOT NULL, id INTEGER NOT NULL)`);
  db.exec(`CREATE INDEX IF NOT EXISTS uuid_map_ci ON uuid_map(coll,id)`);
} catch (e) { log('idseq schema: ' + e.message); }
function idSeqNext(coll, n) {
  const c = String(coll), k = Math.max(1, Math.min(500, +n || 1));
  let row = st('SELECT last FROM idseq WHERE coll=?').get(c);
  /* 0.36.388: العدّاد ما يسبقش الواقع — لو فيه صفوف بأرقام أكبر من العدّاد (داتا قديمة أو استيراد)
     بنرفعه لأكبر رقم موجود قبل الحجز، وإلا الأرقام الجديدة تتكرر. */
  const mx = +st('SELECT COALESCE(MAX(id),0) m FROM rec WHERE coll=?').get(c).m || 0;
  if (!row) {
    st('INSERT INTO idseq(coll,last) VALUES(?,?) ON CONFLICT(coll) DO NOTHING').run(c, mx);
    row = { last: mx };
  } else if (+row.last < mx) {
    st('UPDATE idseq SET last=? WHERE coll=?').run(mx, c);
  }
  const got = st('UPDATE idseq SET last=last+? WHERE coll=? RETURNING last').get(k, c);
  const end = +got.last, out = [];
  for (let i = k; i >= 1; i--) out.push(end - i + 1);
  return out;
}
/* 0.36.390: رقم ملف المريض من الخادم — كان بيتولد على الجهاز فيتصادم بين جهازين
   ويترفض الحفظ بـdenyDupNo. العدّاد هذا مستقل عن أرقام السجلات، وبيبدأ من أكبر رقم ملف موجود. */
function fileNoNext(n) {
  const k = Math.max(1, Math.min(200, +n || 1));
  let row = st("SELECT last FROM idseq WHERE coll='@fileno'").get();
  let mx = 0;
  try {
    mx = +st("SELECT COALESCE(MAX(CAST(json_extract(json,'$.no') AS INTEGER)),0) m FROM rec WHERE coll='patients'").get().m || 0;
  } catch (e) { mx = 0; }
  if (!row) { st("INSERT INTO idseq(coll,last) VALUES('@fileno',?) ON CONFLICT(coll) DO NOTHING").run(mx); row = { last: mx }; }
  else if (+row.last < mx) { st("UPDATE idseq SET last=? WHERE coll='@fileno'").run(mx); }
  const got = st("UPDATE idseq SET last=last+? WHERE coll='@fileno' RETURNING last").get(k);
  const end = +got.last, out = [];
  for (let i = k; i >= 1; i--) out.push(end - i + 1);
  return out;
}
/* 0.36.388: ترحيل الـuuid — مرة واحدة، داخل معاملة واحدة. لو فشل بنرفض الحفظ برسالة واضحة
   بدل ما نعدّي بقاعدة نصها بلا uuid. */
function uuidBackfill() {
  try {
    if (metaGet('uuidMig') === '1') return { ok: true, skipped: true };
    const t0 = Date.now();
    const rows = st('SELECT coll,id,json FROM rec WHERE instr(json,?) = 0').all('"uuid"');
    if (!rows.length) { metaSet('uuidMig', '1'); metaSet('uuidMigMs', '0'); return { ok: true, n: 0, ms: 0 }; }
    db.exec('DROP TRIGGER IF EXISTS rec_au');
    const upd = st('UPDATE rec SET json=? WHERE coll=? AND id=?');
    const map = st('INSERT OR IGNORE INTO uuid_map(uuid,coll,id) VALUES(?,?,?)');
    let n = 0;
    db.exec('BEGIN');
    try {
      for (const r of rows) {
        let o = null; try { o = JSON.parse(r.json); } catch (e) { continue; }
        if (!o || o.uuid) continue;
        o.uuid = crypto.randomUUID();
        upd.run(JSON.stringify(o), r.coll, +r.id);
        map.run(o.uuid, r.coll, +r.id);
        n++;
      }
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch (_) { } throw e; }
    db.exec(`CREATE TRIGGER IF NOT EXISTS rec_au AFTER UPDATE ON rec BEGIN
      UPDATE chgseq SET v=v+1 WHERE id=1;
      UPDATE rec SET chg=(SELECT v FROM chgseq WHERE id=1) WHERE rowid=new.rowid;
    END`);
    const ms = Date.now() - t0;
    metaSet('uuidMig', '1'); metaSet('uuidMigAt', nowISO()); metaSet('uuidMigMs', String(ms)); metaSet('uuidMigRows', String(n));
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'system', 'uuidBackfill', n + ' سجل · ' + ms + ' مللي'); } catch (_) { }
    log('uuid backfill', n, 'rows in', ms, 'ms');
    return { ok: true, n: n, ms: ms };
  } catch (e) {
    try { metaSet('uuidMigFail', String(e.message || e)); } catch (_) { }
    log('uuid backfill FAILED', e.message);
    return { ok: false, err: String(e.message || e) };
  }
}
db.exec(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,at TEXT,u TEXT,kind TEXT,detail TEXT)`);

const PS = new Map();
const st = sql => { let p = PS.get(sql); if (!p) { p = db.prepare(sql); PS.set(sql, p); } return p; };
/* 0.36.323: فهرس أرقام المستندات — رقم مكرر = 409 حتى لو العميل بعت الرقم جاهز */
db.exec(`CREATE TABLE IF NOT EXISTS docnum(coll TEXT, no TEXT, id INTEGER, PRIMARY KEY(coll,no))`);
/* 0.36.392: فهرس أرقام تليفونات المرضى — منع التكرار على الخادم لا في الواجهة فقط */
db.exec(`CREATE TABLE IF NOT EXISTS phones(phone TEXT PRIMARY KEY, id INTEGER NOT NULL)`);
/* مرة واحدة: تعبئة فهرس التليفونات من المرضى الموجودين (أول سجل لكل رقم يفوز) */
/* 0.36.409: تعبئة فهرس التليفونات بـSQL (json_extract) — كانت تحلل 260 ألف صف في JS فتأخذ ثواني عند كل إقلاع */
try {
  const _cnt = st('SELECT COUNT(*) c FROM phones').get().c;
  const _pat = st("SELECT COUNT(*) c FROM rec WHERE coll='patients'").get().c;
  if (!_cnt || _cnt < _pat) {
    const t0 = Date.now();
    st("INSERT OR IGNORE INTO phones(phone,id) SELECT replace(replace(replace(json_extract(json,'$.phone'),' ',''),'-',''),'+',''), id " +
      "FROM rec WHERE coll='patients' AND json_extract(json,'$.deleted') IS NULL " +
      "AND json_extract(json,'$.phone') GLOB '01?????????' ORDER BY id").run();
    console.log('phones index: seeded from ' + _pat + ' patients in ' + (Date.now() - t0) + 'ms');
  }
} catch (e) { console.log('phones index seed failed: ' + e.message); }
/* 0.36.409: فهرسة أرقام المستندات بـSQL — كانت تحلل JSON لكل صف في JS (16.7 ثانية على 179 ألف رقم) */
try {
  const _dn = st('SELECT COUNT(*) c FROM docnum').get().c;
  if (!_dn) {
    const t0 = Date.now();
    st("INSERT OR IGNORE INTO docnum(coll,no,id) SELECT coll, trim(json_extract(json,'$.no')), id FROM rec " +
      "WHERE json_type(json,'$.no')='text' AND trim(json_extract(json,'$.no'))<>''").run();
    console.log('docnum indexed: ' + st('SELECT COUNT(*) c FROM docnum').get().c + ' in ' + (Date.now() - t0) + 'ms');
  }
} catch (e) { console.log('docnum index failed: ' + e.message); }

const tx = fn => {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} throw e; }
};
const nowISO = () => new Date().toISOString();
/* الكونسول على ويندوز بيفضل ASCII — نطبع إنجليزي فقط، والنص الكامل (بالعربي) يُكتب في data\log.txt */
const LOGF = path.join(DATA, 'log.txt');
const asciiOnly = s => String(s).replace(/[^\x20-\x7E\r\n\t]/g, '?');
/* 0.442.22: تدوير السجل — لو زاد عن 2 ميجا يُنقل إلى logs/server-<وقت>.log ويُحتفظ بآخر 10 ملفات */
const LOGROT_MAX = 2 * 1024 * 1024;
const logRotate = () => {
  try {
    if (!fs.existsSync(LOGF) || fs.statSync(LOGF).size < LOGROT_MAX) return;
    const ld = path.join(DATA, 'logs'); fs.mkdirSync(ld, { recursive: true });
    const d = new Date(); const ts = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + String(d.getSeconds()).padStart(2, '0');
    fs.renameSync(LOGF, path.join(ld, 'server-' + ts + '.log'));
    const fsx = fs.readdirSync(ld).filter(x => /^server-.*\.log$/.test(x)).sort();
    while (fsx.length > 10) { try { fs.rmSync(path.join(ld, fsx.shift()), { force: true }); } catch (_) { } }
  } catch (_) { }
};
const log = (...a) => {
  const line = '[' + new Date().toLocaleTimeString('en-GB') + '] ' + a.map(x => (x && x.message) ? x.message : String(x)).join(' ');
  try { logRotate(); fs.appendFileSync(LOGF, line + '\n', 'utf8'); } catch (_) {}
  console.log(asciiOnly(line));
};

/* ---------- الحالة ---------- */
const metaGet = k => { const r = st('SELECT v FROM meta WHERE k=?').get(k); return r ? JSON.parse(r.v) : null; };
/* 0.36.436: إعدادات النسخ (الجدول والمشفّر والبريد) تُنسخ إلى config/backup.json خارج قاعدة البيانات،
   فتبقى معه لو مسح بيانات المرضى أو استرجع نسخة قديمة. القراءة تفضل من القاعدة؛ الملف مرآة وبديل عند الفقد. */
const CFG_BK = ['bkSched', 'bkEnc', 'bkMail', 'bkHourly'];
const CFG_DIR = path.join(path.dirname(DATA), 'config');
const CFG_FILE = path.join(CFG_DIR, 'backup.json');
const cfgMirrorRead = () => { try { return JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')) || {}; } catch (e) { return {}; } };
const cfgMirrorWrite = (k, v) => {
  try { fs.mkdirSync(CFG_DIR, { recursive: true }); const o = cfgMirrorRead(); o[k] = v;
    fs.writeFileSync(CFG_FILE, JSON.stringify(o, null, 1), 'utf8'); try { fs.chmodSync(CFG_FILE, 0o600); } catch (e) { } } catch (e) { }
};
const metaSet = (k, v) => { if (CFG_BK.indexOf(k) >= 0) cfgMirrorWrite(k, v);
  return st('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, JSON.stringify(v)); };
/* 0.36.436: لو قاعدة البيانات اتغيرت/اتمسحت، إعدادات النسخ ترجع من ملف الإعدادات */
const cfgMirrorRestore = () => { try { const o = cfgMirrorRead(); let n = 0;
  CFG_BK.forEach(k => { if (o[k] !== undefined && metaGet(k) == null) { st('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, JSON.stringify(o[k])); n++; } });
  if (n) log('config: restored ' + n + ' backup setting(s) from config/backup.json'); } catch (e) { } };
cfgMirrorRestore();
const getVer = () => +metaGet('version') || 0;
const bumpVer = () => { const v = getVer() + 1; metaSet('version', v); return v; };
/* 0.36.191: الموقع العام والحجز الأونلاين — وحدة مستقلة (site-public.js) */
const sitePub = makeSite({
  st: st, tx: tx, metaGet: metaGet, metaSet: metaSet, fullState: fullState, bumpVer: bumpVer,
  nowISO: nowISO, log: log, DATA: DATA, send: send, readBody: readBody,
  isAdmin: (u) => isAdmin(u), me: (req) => { const x = auth(req); return x ? x.u : null; },
  appVer: () => APP_VER
});

/* ---------- النسخة المحلية اليومية (VACUUM INTO) ---------- */
const BKD = path.join(DATA, 'backups');
/* 0.36.107: مفتاح تشفير النسخ الاحتياطية + مفتاح الاسترجاع */
const bkkey = require('./bkkey.js').makeKeys(DATA);
fs.mkdirSync(BKD, { recursive: true });
const BK_KEEP = 14;
const BKRE = /^nahhas-\d{4}-\d{2}-\d{2}\.db$/;
const ymd = (d) => { const x = d || new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const lbCfg = () => {
  const c = metaGet('localBackup') || {};
  const t = /^([0-2]?\d):([0-5]\d)$/.test(String(c.time || '')) ? String(c.time) : '23:00';
  return { dir: String(c.dir || ''), keep: Math.max(1, Math.min(60, +c.keep || BK_KEEP)), time: t };
};
/* 0.36.92: وضع اختبار للنسخة اليومية — يتخطى شرط الساعة لأن يتجرّب من غير انتظار يوم */
const BK_TEST = (process.env.NH_BK_TEST === '1') || process.argv.includes('--bk-test');
/* وقت النسخة المحلية اليومي */
function bkTime() { const t = lbCfg().time.split(':'); return { h: +t[0] || 0, m: +t[1] || 0 }; }
function bkDueNow() {
  const day = ymd();
  const last = metaGet('lbLast') || {};
  if (last.day === day) return false;                 /* عملنا نسخة اليوم خلاص */
  const t = bkTime(), n = new Date();
  if (BK_TEST) { log('bk test mode: treating scheduled time as due'); return true; }
  const passed = n.getHours() > t.h || (n.getHours() === t.h && n.getMinutes() >= t.m);
  if (passed) return true;
  if (!last.at) return true;                          /* أول مرة */
  return (Date.now() - new Date(last.at).getTime()) > 24 * 3600 * 1000; /* الجهاز كان مقفول وقت الميعاد */
}
/* التشفير بكلمة سر: الإعداد بيتخزن مشفر بـDPAPI، والباسورد نفسه غير يُسجَّل في أي مكان ظاهر */
function bkSealPass(pw) {
  const s = String(pw || '');
  if (!s) return null;
  const d = dpapi.protect(s);
  return d || ('plain:' + Buffer.from(s, 'utf8').toString('base64'));
}
function bkOpenPass(v) {
  const s = String(v || '');
  if (!s) return '';
  if (s.indexOf('plain:') === 0) { try { return Buffer.from(s.slice(6), 'base64').toString('utf8'); } catch (e) { return ''; } }
  return dpapi.unprotect(s) || '';
}
function bkEncCfg() { const c = metaGet('bkEnc') || {}; return { on: !!c.on, pass: c.passEnc ? bkOpenPass(c.passEnc) : '' }; }
/* 0.36.431: العدّ كان يقرأ مجلد البيانات الافتراضي فقط وبفلتر قديم (.db) — فكان يقول ٠ نسخة
   وهو بيحفظ في الفولدر الذي اختاره المدير وبامتداد .db.nhbak. الآن يقرأ المجلد المُعرَّف فعليًا بنفس فلتر الحذف. */
function lbDirNow() { try { const c = lbCfg(); return (c && c.dir) ? String(c.dir) : BKD; } catch (e) { return BKD; } }
function lbList() { try { return fs.readdirSync(lbDirNow()).filter(f => BKREX.test(f)).sort(); } catch (e) { return []; } }
const BKREX = /^nahhas-\d{4}-\d{2}-\d{2}\.db(\.nhbak)?$/;
function lbPrune(dir, keep) {
  try {
    const list = fs.readdirSync(dir).filter(f => BKREX.test(f)).sort();
    while (list.length > keep) { const f = list.shift(); try { fs.unlinkSync(path.join(dir, f)); } catch (_) {} }
  } catch (_) {}
}
function lbSnapshot() {
  const day = ymd();
  const name = 'nahhas-' + day + '.db.nhbak';
  const dst = path.join(BKD, name);
  const tmp = path.join(BKD, '.tmp-' + Date.now() + '.db');
  try { fs.rmSync(tmp, { force: true }); } catch (_) {}
  db.exec("VACUUM INTO '" + tmp.replace(/'/g, "''") + "'");
  /* 0.36.107: النسخة المحلية تُكتب مشفرة دائمًا — لا يوجد ملف نسخة مفتوح على الجهاز */
  const sealed = bkkey.seal(fs.readFileSync(tmp));
  try { fs.rmSync(tmp, { force: true }); } catch (_) {}
  try { fs.rmSync(dst, { force: true }); } catch (_) {}
  fs.writeFileSync(dst, sealed);
  const size = sealed.length;
  metaSet('lbLast', { at: nowISO(), day: day, size: size, name: name });
  metaSet('lbLastErr', null);
  lbPrune(BKD, lbCfg().keep);
  return { day: day, size: size, name: name };
}
/* 0.442.24: نسخ النسخة اليومية إلى المكان المختار — سبب فشل صريح + بديل backup-fallback + تحقق من السلامة */
const FB_DIR = () => path.join(DATA, 'backup-fallback');
function lbErrText(e, dir) {
  const c = String((e && e.code) || '');
  if (c === 'ENOENT') return 'المسار غير موجود — الهارد الخارجي غير متصل أو المجلد غير موجود: ' + dir;
  if (c === 'EACCES' || c === 'EPERM') return 'لا توجد صلاحية كتابة في المسار: ' + dir;
  if (c === 'ENOSPC') return 'المساحة غير كافية في المسار: ' + dir;
  if (c === 'EBUSY') return 'المسار مشغول ببرنامج آخر: ' + dir;
  return 'تعذّر النسخ إلى ' + dir + ': ' + ((e && e.message) || e);
}
function lbVerifyFile(fp) {
  try {
    if (!fs.existsSync(fp)) return { ok: false, err: 'الملف غير موجود بعد الكتابة' };
    const stt = fs.statSync(fp); if (!stt.size || stt.size < 1000) return { ok: false, err: 'حجم الملف غير معقول (' + stt.size + ' بايت)' };
    const raw = fs.readFileSync(fp);
    if (bkkey.isEnc(raw)) { const p = bkkey.open(raw); if (!p || p.length < 1000) return { ok: false, err: 'النسخة مشفرة ولا تُفتح' }; }
    return { ok: true, err: '', size: stt.size };
  } catch (e) { return { ok: false, err: 'تعذّر التحقق: ' + e.message }; }
}
function lbCopy(dir, name) {
  if (!String(dir || '').trim()) return { ok: false, err: 'لم يُحدَّد مكان للنسخة بعد — اختر مجلدًا بزر «اختر مجلد»', fallback: false };
  const src = path.join(BKD, name);
  let buf = null;
  try {
    if (!fs.existsSync(src)) return { ok: false, err: 'لا توجد نسخة اليوم على الخادم بعد', fallback: false };
    buf = fs.readFileSync(src);
    if (!bkkey.isEnc(buf)) buf = bkkey.seal(buf);
  } catch (e) { return { ok: false, err: 'تعذّر قراءة النسخة: ' + e.message, fallback: false }; }
  const put = (d) => {
    let outName = name; if (!/\.nhbak$/i.test(outName)) outName += '.nhbak';
    const dst = path.join(d, outName);
    try { fs.mkdirSync(d, { recursive: true }); } catch (e) { throw e; }
    fs.writeFileSync(dst, buf);
    return outName;
  };
  try {
    const outName = put(dir);
    const v = lbVerifyFile(path.join(dir, outName));
    lbPrune(dir, lbCfg().keep);
    /* 0.442.24: لو الهارد رجع — ننقل اللي اتعمل في backup-fallback */
    let moved = 0;
    try { const fb = FB_DIR(); if (fs.existsSync(fb)) { for (const f of fs.readdirSync(fb).filter(x => BKREX.test(x))) { try { fs.copyFileSync(path.join(fb, f), path.join(dir, f)); fs.rmSync(path.join(fb, f), { force: true }); moved++; } catch (_) { } } if (moved) log('fallback backups moved to ' + dir + ': ' + moved); } } catch (_) { }
    return { ok: v.ok, err: v.ok ? '' : v.err, file: outName, size: buf.length, enc: true, verified: v.ok, fallback: false, moved: moved };
  } catch (e) {
    const why = lbErrText(e, dir);
    try {
      const outName = put(FB_DIR());
      const v = lbVerifyFile(path.join(FB_DIR(), outName));
      log('الهارد الخارجي غير متاح — تم النسخ على قرص الخادم مؤقتًا: ' + outName + ' (' + why + ')');
      return { ok: false, err: why, fallback: true, fallbackFile: outName, size: buf.length, verified: v.ok, note: 'الهارد الخارجي غير متاح — تم النسخ على قرص الخادم مؤقتًا' };
    } catch (e2) { return { ok: false, err: why + ' — وفشل البديل أيضًا: ' + e2.message, fallback: false }; }
  }
}
/* ---------- اختبار استرجاع حقيقي للنسخة الاحتياطية ----------
   يفتح ملف النسخة كقاعدة قراءة فقط، ويقارن عدد الصفوف ورقم النسخة بالحالية.
   النتيجة بتتسجل في meta + الأوديت، فالنسخة تكون "مجرّبة" غير فقط موجودة. */
function bkVerify(name) {
  /* لو لا يوجد نسخة بعد، ننفّذ واحدة الآن الأول */
  if (!name) {
    const last = metaGet('lbLast') || {};
    if (!last.name || !fs.existsSync(path.join(BKD, last.name))) {
      try { lbSnapshot(); } catch (e) { log('snapshot before verify failed:', e.message); }
    }
    name = (metaGet('lbLast') || {}).name || '';
  }
  const f = path.join(BKD, name || '');
  const out = { at: nowISO(), name: name || '', ok: false, err: '', tables: {}, live: {}, version: null, liveVersion: getVer() };
  try {
    if (!name || !fs.existsSync(f) || !fs.statSync(f).isFile()) { out.err = 'ملف النسخة غير موجود'; return out; }
    /* 0.36.107: النسخة بقت مشفرة — بنفكها في ملف مؤقت للفحص ثم بنمسحه */
    let _read = f, _tmpv = '';
    const _raw = fs.readFileSync(f);
    if (bkkey.isEnc(_raw)) {
      const _p = bkkey.open(_raw);
      if (!_p) { out.err = 'النسخة مشفرة ولا أستطيع فتحها'; metaSet('lbVerify', out); return out; }
      _tmpv = path.join(BKD, '.verify-' + Date.now() + '.db');
      fs.writeFileSync(_tmpv, _p); _read = _tmpv;
    }
    const bdb = new DatabaseSync(_read, { readOnly: true });
    const cnt = (d, t) => { try { return d.prepare('SELECT COUNT(*) n FROM ' + t).get().n; } catch (e) { return -1; } };
    for (const t of ['rec', 'users', 'meta']) { out.tables[t] = cnt(bdb, t); out.live[t] = cnt(db, t); }
    try { out.version = JSON.parse((bdb.prepare("SELECT v FROM meta WHERE k='version'").get() || {}).v || '0'); } catch (_) { out.version = 0; }
    bdb.close();
    /* 0.36.379: قاعدة فاضية (0 صفوف) = اختبار ناجح، مش فشل — وكان بيدي «النسخة ناقصة أو غير مطابقة»
       على أي تثبيت جديد، فيفقد الثقة في النسخ الاحتياطية كلها. الرسالة بقت تفرّق بين الحالات. */
    const _bRec = out.tables.rec, _bUsr = out.tables.users, _lRec = out.live.rec;
    const _broken = _bRec < 0 || _bUsr < 0 || _lRec < 0;
    out.empty = (!_broken && _bRec === 0 && _lRec === 0);
    if (_broken) { out.ok = false; out.err = 'النسخة تالفة أو ليست نسخة من البرنامج (تعذّر قراءة جداولها)'; }
    else if (out.empty) { out.ok = true; out.err = ''; out.note = 'قاعدة البيانات فاضية — لا يوجد ما يُقارن، والنسخة سليمة'; }
    else if (_bUsr === 0) { out.ok = false; out.err = 'النسخة لا تحتوي حسابات — ناقصة'; }
    else if (_bRec > _lRec + 5) { out.ok = false; out.err = 'النسخة أحدث من القاعدة الحالية (صفوف ' + _bRec + ' مقابل ' + _lRec + ') — ليست نسخة من هذه القاعدة'; }
    else out.ok = true;
    if (_tmpv) { try { fs.rmSync(_tmpv, { force: true }); } catch (_) { } }
  } catch (e) { out.err = e.message; }
  metaSet('lbVerify', out);
  try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'system', 'backupVerify', out.name + ' ok=' + out.ok + ' rows=' + out.tables.rec + '/' + out.live.rec + (out.err ? ' err=' + out.err : '')); } catch (_) {}
  log('backup verify:', out.name, 'ok=' + out.ok, 'rows=' + out.tables.rec + '/' + out.live.rec);
  return out;
}

/* ---------- استرجاع كامل من ملف نسخة (db أو مشفر أو JSON) ----------
   يأخذ نسخة أمان من الحالة الحالية الأول، ثم بيستبدل البيانات.
   إعدادات النسخ والإيميل والتشفير بتفضل مثل ما هي (غير ترجع من الملف). */
const BK_KEEP_META = ['localBackup', 'mail', 'bkEnc', 'lbLast', 'lbCopy', 'lbLastErr', 'mailLast', 'mailTest', 'bkMailLog', 'lbVerify', 'updRollback', 'updApply', 'updCheck', 'backupAt', 'version'];
function dbRestoreFrom(file, who) {
  const bdb = new DatabaseSync(file, { readOnly: true });
  try {
    const has = t => !!bdb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(t);
    if (!has('rec') || !has('users')) throw new Error('الملف هذا غير نسخة من البرنامج');
    const cnt = t => { try { return bdb.prepare('SELECT COUNT(*) n FROM ' + t).get().n; } catch (e) { return 0; } };
    const recN = cnt('rec'), usrN = cnt('users');
    if (!usrN) throw new Error('النسخة مفيهاش مستخدمين');
    const safety = lbSnapshot();
    const rows = bdb.prepare('SELECT coll,id,json FROM rec').all();
    const usrs = bdb.prepare('SELECT u,json FROM users').all();
    let metas = [];
    try { metas = bdb.prepare('SELECT k,v FROM meta').all().filter(r => !BK_KEEP_META.includes(r.k)); } catch (e) {}
    tx(() => {
      st('DELETE FROM rec').run();
      /* 0.36.436: استرجاع بيانات المرضى **لا يمسّ الحسابات**. قبل كده كان يمسح جدول users ويعيد
         كتابته من النسخة، فرجوع نسخة قديمة يعيد حسابًا قديمًا بكلمة سر قديمة ويمسح كلمة سر المدير الحالية.
         حسابات النسخة تبقى بيانات مرجعية، واستعادتها فعل منفصل صريح. */
      const up = st('INSERT INTO rec(coll,id,json) VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET json=excluded.json');
      for (const r of rows) up.run(r.coll, r.id, r.json);
      const mm = st('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v');
      for (const r of metas) mm.run(r.k, r.v);
      bumpVer();
    });
    /* 0.36.203: بعد أي استرجاع، أي جهاز عنده rev قديم ياخد الحالة كاملة
       بدل ما يفضل على نسخته القديمة ويرسل تعارضات. */
    try { metaSet('restoreRev', +st('SELECT v FROM chgseq WHERE id=1').get().v || 0); } catch (_) { }
    try { fixInvoiceNumbers(); } catch (_) {}
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), who || 'system', 'restore', 'db rows=' + recN + ' — الحسابات لم تُمس (النسخة فيها ' + usrN + ' حسابًا مرجعيًا) safety=' + safety.name); } catch (_) {}
    log('restore from db:', recN, 'rows — accounts untouched (backup holds', usrN, 'reference accounts)');
    return { ok: true, rows: recN, users: 0, usersRef: usrN, accountsUntouched: true, safety: safety.name, version: getVer() };
  } finally { try { bdb.close(); } catch (_) {} }
}
function bkRestoreBuf(buf, pass, who) {
  let data = buf;
  if (bk.isEnc(data)) {
    const opened = bkkey.open(data, String(pass || ''));
    if (opened) data = opened;
    else {
      const pw = String(pass || '') || bkEncCfg().pass;
      /* 0.36.203: نفرّق بين «بحاجة مفتاح» و«الملف ناقص/مقطوع» — قبل كذلك الملف المقطوع كان بيقول بحاجة مفتاح */
      if (!pw) {
        const _hdr = data.slice(0, 24).toString('latin1');
        if (/^NHBAK/i.test(_hdr) && data.length < 2 * 1024 * 1024) throw new Error('الملف ناقص — النسخة هذه ما اكتملتش، هات نسخة تانية');
        throw new Error('الملف مشفر — بحاجة مفتاح الاسترجاع');
      }
      try { data = bk.decrypt(data, pw); }
      catch (e) {
        const _hdr = data.slice(0, 24).toString('latin1');
        if (/^NHBAK/i.test(_hdr)) throw new Error('الملف ناقص أو تالف — النسخة هذه ما اكتملتش، هات نسخة تانية');
        throw e;
      }
    }
  }
  /* 0.36.110: لو الملف مضغوط gzip من غير تشفير، بنفك الضغط الأول */
  if (bk.isPlainGz && bk.isPlainGz(data)) { try { data = bk.gunzip(data); } catch (e) { throw new Error('الملف المضغوط تالف'); } }
  if (data.length > 3 && data.slice(0, 1).toString('utf8') === '{') {
    let payload = null;
    try { payload = JSON.parse(data.toString('utf8')); } catch (e) { throw new Error('الملف تالف'); }
    /* 0.36.203: نسخة أمان من الوضع الحالي **قبل** أي استرجاع — لو الاسترجاع طلع غلط نقدر نرجع */
    try { const pre = lbSnapshot(); log('pre-restore snapshot', pre.name, pre.day); } catch (e) { log('pre-restore snapshot failed', e.message); }
    const r = doRestore(payload, who, 'file');
    return { kind: 'json', version: r.version };
  }
  if (data.slice(0, 16).toString('latin1') === 'SQLite format 3\u0000') {
    try { const pre = lbSnapshot(); log('pre-restore snapshot', pre.name, pre.day); } catch (e) { log('pre-restore snapshot failed', e.message); }
    const tmp = path.join(BKD, '.restore-' + Date.now() + '.db');
    fs.writeFileSync(tmp, data);
    try { return Object.assign({ kind: 'db' }, dbRestoreFrom(tmp, who)); }
    finally { try { fs.rmSync(tmp, { force: true }); } catch (_) {} }
  }
  throw new Error('الملف هذا غير نسخة من البرنامج');
}

/* 0.36.112: جدول النسخ الاحتياطي — كل ساعة (محلي + ذاكرة USB، آخر 24) · كل 6 ساعات إيميل · يومية (آخر 30) */
function bkSchedCfg() {
  const c = metaGet('bkSched') || {};
  return {
    /* 0.36.438: العلم المتوقف بيُحفظ false (بوليان) لا 0 — والمقارنة الصارمة كانت بتعتبره شغّال،
       فطبقة الإيميل تظهر «تعمل» رغم إن الإرسال اليومي متوقف. القاعدة: شغّال إلا لو 0 أو false صريحًا */
    hOn: !(c.hOn === 0 || c.hOn === false), hMin: Math.max(5, +c.hMin || 60), hKeep: Math.max(2, +c.hKeep || 24),
    mOn: !(c.mOn === 0 || c.mOn === false), mMin: Math.max(30, +c.mMin || 360),
    dOn: !(c.dOn === 0 || c.dOn === false), dKeep: Math.max(2, +c.dKeep || 30)
  };
}
function bkDirStatus() {
  const c = lbCfg(); const dir = String(c.dir || '').trim();
  if (!dir) return { path: '', ok: null, err: '' };
  try {
    if (!fs.existsSync(dir)) return { path: dir, ok: false, err: 'الذاكرة USB/المسار غير موجود — النسخ المحلي واقف' };
    let used = 0, n = 0;
    for (const f of fs.readdirSync(dir)) {
      if (!/\.nhbak$/i.test(f)) continue;
      try { used += fs.statSync(path.join(dir, f)).size; n++; } catch (_) { }
    }
    return { path: dir, ok: true, err: '', files: n, usedMb: Math.round(used / 1048576 * 10) / 10 };
  } catch (e) { return { path: dir, ok: false, err: e.message }; }
}
function bkHourly() {
  const c = bkSchedCfg();
  const now = new Date();
  const stamp = ymd(now) + '-' + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0') + String(now.getSeconds()).padStart(2, '0');
  const name = 'hour-' + stamp + '.db.nhbak';
  const tmp = path.join(BKD, '.h-' + Date.now() + '.db');
  try {
    db.exec("VACUUM INTO '" + tmp.replace(/'/g, "''") + "'");
    const sealed = bkkey.seal(fs.readFileSync(tmp));
    try { fs.rmSync(tmp, { force: true }); } catch (_) { }
    fs.writeFileSync(path.join(BKD, name), sealed);
    /* التقادم: آخر hKeep نسخة ساعية */
    const list = fs.readdirSync(BKD).filter(f => /^hour-.*\.db\.nhbak$/.test(f)).sort();
    while (list.length > c.hKeep) { const f = list.shift(); try { fs.unlinkSync(path.join(BKD, f)); } catch (_) { } }
    const d = String(lbCfg().dir || '').trim();
    let copy = null;
    if (d) {
      copy = lbCopy(d, name);
      const dl = fs.existsSync(d) ? fs.readdirSync(d).filter(f => /^hour-.*\.db\.nhbak$/.test(f)).sort() : [];
      while (dl.length > c.hKeep) { const f = dl.shift(); try { fs.unlinkSync(path.join(d, f)); } catch (_) { } }
    }
    const out = { at: nowISO(), ok: true, file: name, size: sealed.length, copy: copy, dir: bkDirStatus() };
    metaSet('bkHourly', out);
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'system', 'bkHourly', name + ' ' + sealed.length + (copy && copy.ok ? ' +copy' : (copy ? ' copy-fail:' + copy.err : ''))); } catch (_) { }
    log('hourly backup: ' + name + ' ' + sealed.length + ' bytes' + (copy && copy.ok ? ' +copy' : ''));
    return out;
  } catch (e) {
    const out = { at: nowISO(), ok: false, err: e.message };
    metaSet('bkHourly', out); log('hourly backup failed: ' + e.message); return out;
  }
}
/* 0.36.409: نسخة محلية للفروق كل دقيقة — ملف صغير مشفّر في data/backups، ويتقص بعد ٦٠ ملف (ساعة).
   لا يوجد VACUUM على القاعدة الحية: الفروق بتُبنى من rec.chg مثل المزامنة. */
let MIN_LAST_REV = 0;
function minuteDeltaTick() {
  try {
    const rev = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0;
    if (!rev || rev === MIN_LAST_REV) return null;
    const from = MIN_LAST_REV || 0;
    const d0 = stateDeltaSince(from);
    if (d0.full) { MIN_LAST_REV = rev; return null; }   /* فروق كبيرة: النسخة الساعية/اليومية تكفي */
    const body = JSON.stringify({ kind: 'minute-delta', at: nowISO(), from: from, to: rev, ops: d0.ops || {}, del: d0.del || {} });
    const now = new Date();
    const stamp = ymd(now) + '-' + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0');
    const name = 'min-' + stamp + '.nhbak';
    const sealed = bkkey.seal(Buffer.from(body, 'utf8'));
    fs.writeFileSync(path.join(BKD, name), sealed);
    const list = fs.readdirSync(BKD).filter(f => /^min-.*\.nhbak$/.test(f)).sort();
    while (list.length > 60) { const f = list.shift(); try { fs.unlinkSync(path.join(BKD, f)); } catch (e) { } }
    MIN_LAST_REV = rev;
    return { file: name, bytes: sealed.length, from: from, to: rev };
  } catch (e) { log('minute delta failed: ' + e.message); return null; }
}
function bkSchedTick() {
  const c = bkSchedCfg();
  const now = Date.now();
  const h = metaGet('bkHourly') || {};
  const m = metaGet('mailLast') || {};
  const d = metaGet('lbLast') || {};
  if (c.hOn && (!h.at || now - Date.parse(h.at) >= c.hMin * 60000)) { try { bkHourly(); } catch (e) { log('hourly tick: ' + e.message); } }
  if (c.mOn && (!m.at || now - Date.parse(m.at) >= c.mMin * 60000)) { try { mailTick(); } catch (e) { log('mail tick: ' + e.message); } }
  if (c.dOn && (!d.at || now - Date.parse(d.at) >= 24 * 3600000 || d.day !== ymd())) { try { lbTick(); } catch (e) { log('daily tick: ' + e.message); } }
  try { metaSet('bkSchedStatus', { at: nowISO(), dir: bkDirStatus() }); } catch (_) { }
}
function lbTick() {
  const day = ymd();
  let last = metaGet('lbLast');
  const due = bkDueNow();
  if (due && (!last || last.day !== day || !fs.existsSync(path.join(BKD, last.name || '')))) {
    try { last = lbSnapshot(); } catch (e) { metaSet('lbLastErr', { at: nowISO(), err: e.message }); log('local backup failed:', e.message); return; }
  }
  /* كل نسخة جديدة بتتجرّب فورًا (استرجاع فعلي بالقراءة والمقارنة) */
  const v = metaGet('lbVerify') || {};
  if (v.name !== last.name) { try { bkVerify(last.name); } catch (e) { log('backup verify failed:', e.message); } }
  const c = lbCfg();
  const cp = metaGet('lbCopy') || {};
  if (due && c.dir && cp.day !== day) {
    const r = lbCopy(c.dir, last.name);
    metaSet('lbCopy', { at: nowISO(), day: day, dir: c.dir, ok: r.ok, err: r.err || '', fallback: !!r.fallback, fallbackFile: r.fallbackFile || '', verified: !!r.verified, size: r.size || 0, file: r.file || '', note: r.note || '' });
    if (!r.ok) log('local backup copy failed:', r.err);
  }
}


/* ---------- النسخة اليومية على الإيميل ---------- */
const zlib = require('zlib');
const mailer = require('./mail.js');
const dpapi = require('./dpapi.js');
const bk = require('./bk.js');
/* 0.36.203: جيميل بيقبل 25 ميجا للرسالة **بعد** ترميز base64 (×1.37)، فالسقف الحقيقي للخام ~17 ميجا */
const MAIL_MAX = 17 * 1024 * 1024;
const MAIL_PART = 16 * 1024 * 1024;

function mailCfg() {
  const c = metaGet('mail') || {};
  let pass = '';
  if (c.passEnc) { const p = dpapi.unprotect(c.passEnc); pass = p || ''; }
  if (!pass && c.passPlain) pass = String(c.passPlain);
  return {
    on: !!c.on,
    host: String(c.host || 'smtp.gmail.com').trim(),
    port: +c.port || 465,
    secure: !!c.secure,
    user: String(c.user || '').trim(),
    to: String(c.to || '').trim(),
    hour: Math.max(0, Math.min(23, c.hour == null ? 23 : +c.hour)),
    min: Math.max(0, Math.min(59, c.min == null ? 0 : +c.min)),
    keep: Math.max(1, Math.min(365, +c.keep || 30)),
    fromName: String(c.fromName || 'El-Nahas Server'),
    pass: pass,
    hasPass: !!pass
  };
}
function mailState() {
  const c = mailCfg();
  return { ok: true, on: c.on, host: c.host, port: c.port, secure: c.secure, user: c.user, to: c.to, hour: c.hour, min: c.min, keep: c.keep, hasPass: c.hasPass, last: metaGet('mailLast') || null, test: metaGet('mailTest') || null, log: (metaGet('bkMailLog') || []).slice(-10) };
}
/* ===== 0.36.438: إعدادات الخادم — تصدير مشفّر / استيراد / عرض للطباعة ===== */
const crypto2 = require('crypto');
const SET_KEYS = ['mail', 'cloud', 'bkEnc', 'bkSched', 'bkMail', 'bkHourly', 'alertCfg', 'alertMailAt', 'autoAccounts'];
const SET_PRICE_COLLS = ['services', 'items', 'labTests', 'docRates'];
function setCloudRead() { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'cloud.json'), 'utf8')) || {}; } catch (e) { return {}; } }
function setSnap() {
  const meta = {};
  SET_KEYS.forEach(k => { const v = metaGet(k); if (v != null) meta[k] = v; });
  const prices = {};
  SET_PRICE_COLLS.forEach(c => { try { prices[c] = st('SELECT id,json FROM rec WHERE coll=?').all(c).map(r => { try { return JSON.parse(r.json) } catch (e) { return null } }).filter(Boolean); } catch (e) { prices[c] = []; } });
  return { app: 'nahhas-settings', v: 1, at: nowISO(), ver: APP_VER, meta: meta, cfg: cfgMirrorRead(), cloud: setCloudRead(), prices: prices };
}
function setCounts(snap) {
  const c = {};
  SET_PRICE_COLLS.forEach(k => c[k] = ((snap.prices && snap.prices[k]) || []).length);
  c.meta = Object.keys(snap.meta || {}).length;
  return c;
}
function setEncrypt(obj, pass) {
  const salt = crypto2.randomBytes(16), iv = crypto2.randomBytes(12);
  const key = crypto2.scryptSync(String(pass), salt, 32, { N: 16384, r: 8, p: 1 });
  const ci = crypto2.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([ci.update(Buffer.from(JSON.stringify(obj), 'utf8')), ci.final()]);
  return { app: 'nahhas-settings', enc: 'aes-256-gcm', kdf: 'scrypt', v: 1, at: nowISO(),
    salt: salt.toString('base64'), iv: iv.toString('base64'), tag: ci.getAuthTag().toString('base64'), data: data.toString('base64') };
}
function setDecrypt(f, pass) {
  if (!f || f.enc !== 'aes-256-gcm' || !f.data) throw new Error('ليس ملف إعدادات');
  const key = crypto2.scryptSync(String(pass), Buffer.from(String(f.salt || ''), 'base64'), 32, { N: 16384, r: 8, p: 1 });
  const di = crypto2.createDecipheriv('aes-256-gcm', key, Buffer.from(String(f.iv || ''), 'base64'));
  di.setAuthTag(Buffer.from(String(f.tag || ''), 'base64'));
  const out = Buffer.concat([di.update(Buffer.from(String(f.data), 'base64')), di.final()]).toString('utf8');
  return JSON.parse(out);
}
function setApply(snap) {
  const out = { meta: [], cfg: 0, cloud: 0, prices: {} };
  const m = snap.meta || {};
  Object.keys(m).forEach(k => { if (SET_KEYS.indexOf(k) >= 0) { metaSet(k, m[k]); out.meta.push(k); } });
  if (snap.cfg && typeof snap.cfg === 'object') CFG_BK.forEach(k => { if (snap.cfg[k] !== undefined) { metaSet(k, snap.cfg[k]); out.cfg++; } });
  if (snap.cloud && typeof snap.cloud === 'object') {
    try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, 'cloud.json'), JSON.stringify(snap.cloud, null, 1), 'utf8'); out.cloud = 1; } catch (e) { out.cloud = 0; }
  }
  const up = st('INSERT INTO rec(coll,id,json) VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET json=excluded.json');
  SET_PRICE_COLLS.forEach(c => {
    const rows = (snap.prices && snap.prices[c]) || []; let n = 0;
    rows.forEach(r => { if (r && r.id != null) { try { up.run(c, +r.id, JSON.stringify(r)); n++; } catch (e) { } } });
    out.prices[c] = n;
  });
  try { bumpVer(); } catch (e) { }
  return out;
}
function setMaskObj(o, depth) {
  depth = depth || 0;
  if (o == null || typeof o !== 'object') return o;
  if (depth > 3) return '…';
  if (Array.isArray(o)) return o.slice(0, 20).map(x => (x && typeof x === 'object') ? setMaskObj(x, depth + 1) : x);
  const out = {};
  Object.keys(o).forEach(k => {
    const v = o[k];
    if (/pass|secret|token|apikey|phrase|key$/i.test(k)) out[k] = (v ? 'مضبوط ✔' : '—');
    else if (v && typeof v === 'object') out[k] = setMaskObj(v, depth + 1);
    else out[k] = v;
  });
  return out;
}
function setView() {
  const m = mailCfg();
  const counts = {};
  SET_PRICE_COLLS.forEach(c => { try { counts[c] = st('SELECT count(*) n FROM rec WHERE coll=?').get(c).n; } catch (e) { counts[c] = 0; } });
  return {
    ok: true, ver: APP_VER, at: nowISO(),
    smtp: { on: !!m.on, host: m.host, port: m.port, secure: !!m.secure, user: m.user, to: m.to, hour: m.hour, min: m.min, hasPass: !!m.hasPass },
    cloud: setMaskObj(setCloudRead()),
    backup: setMaskObj({ sched: metaGet('bkSched') || {}, enc: metaGet('bkEnc') || {}, hourly: metaGet('bkHourly') || {} }),
    alerts: setMaskObj(metaGet('alertCfg') || {}),
    prices: counts
  };
}
function mailParts(buf, name) {
  if (buf.length <= MAIL_MAX) return [{ filename: name, data: buf }];
  const gz = zlib.gzipSync(buf, { level: 9 });
  if (gz.length <= MAIL_MAX) return [{ filename: name + '.gz', data: gz }];
  const out = [];
  const parts = Math.ceil(gz.length / MAIL_PART);
  for (let i = 0; i < parts; i++) out.push({ filename: name + '.gz.' + String(i + 1).padStart(2, '0'), data: gz.slice(i * MAIL_PART, (i + 1) * MAIL_PART) });
  return out;
}
/* 0.36.101: ترجمة أخطاء الإرسال لمصري مفهوم — الكود التقني بيتخزن في errRaw فقط */
function mailErrAr(raw) {
  const t = String(raw || '');
  if (/connect timeout|SMTP timeout|timeout|ETIMEDOUT|timed out/i.test(t)) return 'الخادم ماردش في الوقت المحدد';
  if (/rejected|\bsend:|RCPT|MAIL FROM|DATA:/i.test(t)) return 'الخادم رفض استقبال الرسالة';
  if (/login failed|AUTH|535|534|credentials/i.test(t)) return 'بيانات الدخول على الإيميل مرفوضة';
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(t)) return 'غير لاقي خادم الإيميل — اتأكد من العنوان';
  if (/ECONNREFUSED/i.test(t)) return 'خادم الإيميل رفض الاتصال — اتأكد من البورت';
  if (/certificate|self signed|SSL|TLS/i.test(t)) return 'مشكلة في شهادة الأمان — جرّب بورت 587';
  return 'الرسالة ماوصلتش';
}
async function mailSendDaily(force) {
  const c = mailCfg();
  if (!force) {
    if (!c.on) return { ok: false, err: 'off' };
    if (!c.user || !c.hasPass || !c.to) return { ok: false, err: 'settings incomplete' };
    const l0 = metaGet('mailLast') || {};
    if (l0.day === ymd() && l0.ok) return { ok: true, skipped: true };
    const _n = new Date();
    const passed = _n.getHours() > c.hour || (_n.getHours() === c.hour && _n.getMinutes() >= c.min);
    const okAt = metaGet('mailOkAt') || '';
    const age = okAt ? (Date.now() - new Date(okAt).getTime()) : Infinity;
    if (!passed && age < 24 * 3600 * 1000) return { ok: false, err: 'not time yet' };
    if (l0.at && !l0.ok && (Date.now() - new Date(l0.at).getTime()) < 60 * 60 * 1000) return { ok: false, err: 'retry later' };
  }
  let snap;
  try { snap = lbSnapshot(); } catch (e) {
    const r = { ok: false, err: 'snapshot: ' + e.message, parts: 0, sent: 0 };
    if (!force) metaSet('mailLast', { at: nowISO(), day: ymd(), ok: false, err: r.err, parts: 0, sent: 0 });
    return r;
  }
  let buf, fname = snap.name;
  try { buf = fs.readFileSync(path.join(BKD, snap.name)); } catch (e) { return { ok: false, err: 'read: ' + e.message, parts: 0, sent: 0 }; }
  /* 0.36.107: المرفق مشفر دائمًا — لو الملف غير مشفر لأي سبب نُغلقه قبل الإرسال */
  if (!bkkey.isEnc(buf)) buf = bkkey.seal(buf);
  if (!/\.nhbak$/i.test(fname)) fname += '.nhbak';
  const atts = mailParts(buf, fname);
  const body = 'نسخة قاعدة بيانات خادم مستشفى النحاس بتاريخ ' + snap.day + '.\nالحجم: ' + Math.round(buf.length / 1024) + ' كيلو بايت.\n' + (atts.length > 1 ? 'اترسلت على ' + atts.length + ' رسائل لأن حجمها أكبر من حد جيميل 25 ميجا.\n' : '');
  let sent = 0, err = '', errRaw = '';
  for (let i = 0; i < atts.length; i++) {
    const sub = atts.length > 1 ? ('نسخة بيانات المستشفى ' + snap.day + ' - جزء ' + (i + 1) + ' من ' + atts.length) : ('نسخة بيانات المستشفى ' + snap.day);
    let r = await mailer.sendMail(c, { to: c.to, subject: sub, text: body, attachments: [atts[i]] });
    /* 0.36.101: قبل ما نكتب «فشل» بنحاول تاني مرة واحدة */
    if (!r.ok) { await new Promise(x => setTimeout(x, 2500)); r = await mailer.sendMail(c, { to: c.to, subject: sub, text: body, attachments: [atts[i]] }); }
    if (!r.ok) { errRaw = r.err || 'send failed'; err = mailErrAr(errRaw); break; }
    sent++;
  }
  const _uncertain = !!(errRaw && /timeout|closed|ECONNRESET|socket/i.test(errRaw));
  if (_uncertain) err = 'الخادم ماردش في الوقت المحدد — الرسالة اترسلت على الأرجح، راجع بريدك';
  const out = { ok: sent === atts.length, uncertain: _uncertain, parts: atts.length, sent: sent, err: err, errRaw: errRaw, day: snap.day, size: buf.length };
  metaSet('mailLast', { at: nowISO(), day: snap.day, ok: out.ok, state: out.ok ? 'ok' : (_uncertain ? 'uncertain' : 'failed'),
    err: err, errRaw: errRaw, parts: atts.length, sent: sent, size: buf.length, to: c.to, enc: true, file: fname });
  if (out.ok) metaSet('mailOkAt', nowISO());
  /* سجل الرفع الخارجي + الاحتفاظ بآخر (keep) نسخة في السجل */
  try {
    const logList = (metaGet('bkMailLog') || []).filter(x => x && x.day !== snap.day);
    logList.push({ at: nowISO(), day: snap.day, ok: out.ok, state: out.ok ? 'ok' : (_uncertain ? 'uncertain' : 'failed'), parts: atts.length, sent: sent, size: buf.length, file: fname, enc: true });
    while (logList.length > c.keep) logList.shift();
    metaSet('bkMailLog', logList);
  } catch (_) {}
  log('mail backup: parts=' + atts.length + ' sent=' + sent + ' ok=' + out.ok + (err ? ' err=' + err : ''));
  return out;
}
function mailTick() { mailSendDaily(false).catch((e) => log('mail tick failed:', e.message)); }

/* ============ 0.36.410: شاشة الصحة والتنبيهات ============
   كل رقم هنا مقروء من مصدره الحقيقي (ملف القاعدة، meta النسخ، ساعة العملية).
   الشاشة والتنبيهات بيقروا من نفس الدالة — لا يوجد رقمين مختلفين لنفس الحاجة. */
function _agoMin(iso) { const t = Date.parse(String(iso || '')); if (!t) return null; return Math.max(0, Math.round((Date.now() - t) / 60000)); }
function alertCfg() { const c = metaGet('alertCfg') || {}; return { mail: c.mail !== 0 }; }
function _fileInfo(p2) { try { const s = fs.statSync(p2); return { path: p2, size: s.size, at: s.mtime.toISOString() }; } catch (e) { return null; } }
function _lastIn(dir, re) {
  try {
    const l = fs.readdirSync(dir).filter(f => re.test(f)).sort(); const f = l[l.length - 1]; if (!f) return null;
    const s = fs.statSync(path.join(dir, f)); return { file: f, size: s.size, at: s.mtime.toISOString(), n: l.length };
  } catch (e) { return null; }
}
function healthReport() {
  const now = Date.now();
  let dbSize = 0; try { dbSize = fs.statSync(DBF).size; } catch (e) { }
  let walSize = 0; try { walSize = fs.statSync(DBF + '-wal').size; } catch (e) { }
  let recs = 0; try { recs = +st('SELECT COUNT(*) n FROM rec').get().n || 0; } catch (e) { }
  let rev = 0; try { rev = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0; } catch (e) { }
  let usersN = 0; try { usersN = +st('SELECT COUNT(*) n FROM users').get().n || 0; } catch (e) { }
  let sessN = 0; try { sessN = +st('SELECT COUNT(*) n FROM sessions WHERE exp>?').get(now).n || 0; } catch (e) { }
  let devN = 0; try { devN = +st('SELECT COUNT(*) n FROM devices').get().n || 0; } catch (e) { }
  let lastSave = null; try { const r = st('SELECT at FROM saves ORDER BY at DESC LIMIT 1').get(); lastSave = r ? r.at : null; } catch (e) { }
  let badLines = 0; try {
    const lines = fs.readFileSync(LOGF, 'utf8').split('\n').filter(Boolean).slice(-400);
    badLines = lines.filter(l => /failed|error|تعارض|conflict|deny/i.test(l)).length;
  } catch (e) { }
  const mem = process.memoryUsage();
  const bkH = metaGet('bkHourly') || {};
  const lb = metaGet('lbLast') || {};
  const lbv = metaGet('lbVerify') || {};
  const mailL = metaGet('mailLast') || {};
  const snap = metaGet('lastBootSnap') || {};
  const cs = (() => { try { return cloud.status(); } catch (e) { return { on: false }; } })();
  const h = {
    ok: true, ver: APP_VER, dbVer: getVer(), boot: BOOT_ID,
    startedAt: new Date(now - process.uptime() * 1000).toISOString(), up: Math.round(process.uptime()),
    mem: { rss: mem.rss, heap: mem.heapUsed },
    db: { size: dbSize, wal: walSize, recs: recs, rev: rev },
    disk: { dir: DATA, free: dirFree(DATA) },
    users: usersN, sessions: sessN, devices: devN, locks: LOCKS.size,
    log: Object.assign({ bad: badLines }, _fileInfo(LOGF) || {}),
    save: { last: lastSave, agoMin: _agoMin(lastSave) },
    hourly: { at: bkH.at || null, ok: bkH.ok, err: bkH.err || '', file: bkH.file || '', size: bkH.size || 0, agoMin: _agoMin(bkH.at) },
    local: { at: lb.at || null, day: lb.day || '', name: lb.name || '', size: lb.size || 0, agoMin: _agoMin(lb.at), verify: { name: lbv.name || '', at: lbv.at || null, ok: lbv.ok } },
    mail: { at: mailL.at || null, ok: mailL.ok, err: mailL.err || '', day: mailL.day || '', agoMin: _agoMin(mailL.at) },
    cloud: { on: !!cs.on, at: cs.lastAt || null, ok: cs.lastOk, err: cs.lastErr || '', size: cs.lastSize || 0, parts: cs.lastParts || 0, date: cs.lastDate || '', agoMin: _agoMin(cs.lastAt), kind: cs.lastKind || '' },
    snap: { at: snap.at || null, file: snap.file || '', rows: snap.rows || 0 },
    minute: _lastIn(BKD, /^min-.*\.nhbak$/),
    usb: bkDirStatus(),
    port: (server.address() || {}).port || PORT0,
    srv: { restarts: +(metaGet('srvRestarts') || 0), lastStart: metaGet('srvLastStart') || null, platform: process.platform, node: process.version, pid: process.pid, imgRoot: IMG_ROOT }
  };
  h.alerts = healthAlerts(h);
  h.alertLog = (metaGet('alertLog') || []).slice(-40).reverse();
  h.alertCfg = alertCfg();
  return h;
}
/* التنبيهات كلها مشتقة من الأرقام نفسها — لا يوجد تنبيه مكتوب يدويًا ولا رقم مخمّن */
function healthAlerts(h) {
  const out = []; const GB = 1073741824;
  const A = (k, sev, title, detail) => out.push({ k: k, sev: sev, title: title, detail: detail || '' });
  if (h.hourly.ok === false) A('bk_fail', 'danger', 'النسخة الساعية فشلت', h.hourly.err || 'الخطأ غير مسجل');
  else if (h.hourly.agoMin == null) A('bk_none', 'warn', 'لا توجد نسخة ساعية بعد', 'لم تُنشأ أي نسخة ساعية على الخادم');
  else if (h.hourly.agoMin > 180) A('bk_old', 'danger', 'آخر نسخة ساعية قديمة', 'منذ ' + h.hourly.agoMin + ' دقيقة');
  else if (h.hourly.agoMin > 90) A('bk_old', 'warn', 'آخر نسخة ساعية قديمة', 'منذ ' + h.hourly.agoMin + ' دقيقة');
  if (!h.local.at) A('lb_none', 'warn', 'لا توجد نسخة محلية يومية', 'النسخة اليومية لم تُنشأ بعد');
  else if (h.local.agoMin > 48 * 60) A('lb_old', 'danger', 'آخر نسخة محلية يومية قديمة', 'منذ ' + Math.round(h.local.agoMin / 60) + ' ساعة');
  else if (h.local.agoMin > 26 * 60) A('lb_old', 'warn', 'آخر نسخة محلية يومية قديمة', 'منذ ' + Math.round(h.local.agoMin / 60) + ' ساعة');
  if (h.local.verify && h.local.verify.ok === false) A('lb_verify', 'danger', 'اختبار النسخة المحلية فشل', 'النسخة لا تُقرأ كما يجب');
  if (h.mail.ok === false && h.mail.at) A('mail_fail', 'warn', 'النسخة على الإيميل فشلت', h.mail.err || '');
  if (!h.cloud.on) A('cloud_off', 'info', 'النسخة السحابية متوقفة', 'لا يوجد رفع للسحابة من هذا الخادم');
  else if (h.cloud.err) A('cloud_err', 'danger', 'الرفع للسحابة فشل', h.cloud.err);
  else if (h.cloud.agoMin != null && h.cloud.agoMin > 180) A('cloud_old', 'warn', 'آخر رفع للسحابة قديم', 'منذ ' + Math.round(h.cloud.agoMin / 60) + ' ساعة');
  if (h.disk.free && h.disk.free < 1 * GB) A('disk', 'danger', 'مساحة القرص أقل من ١ جيجا', Math.round(h.disk.free / 1048576) + ' ميجا متاحة');
  else if (h.disk.free && h.disk.free < 3 * GB) A('disk', 'warn', 'مساحة القرص أقل من ٣ جيجا', Math.round(h.disk.free / 1048576) + ' ميجا متاحة');
  if (h.db.size > 4 * GB) A('db_big', 'warn', 'حجم قاعدة البيانات كبير', Math.round(h.db.size / 1048576) + ' ميجا');
  if (h.usb && h.usb.ok === false) A('usb', 'warn', 'نسخة الذاكرة (USB) واقفة', h.usb.err || '');
  if (h.save.agoMin != null && h.save.agoMin > 48 * 60) A('save_old', 'warn', 'لا يوجد حفظ جديد من يومين', 'آخر حفظ منذ ' + Math.round(h.save.agoMin / 60) + ' ساعة');
  if (h.log.bad > 0) A('log_bad', 'info', 'أخطاء في سجل الخادم', h.log.bad + ' سطر في آخر ٤٠٠ سطر');
  return out;
}
/* تنبيه جديد (غير موجود في اللقطة السابقة) يُسجَّل، والخطير بيترسل بالإيميل مرة كل ٦ ساعات لكل نوع */
let _ALERT_LAST = 0;
function alertTick() {
  if (Date.now() - _ALERT_LAST < 4 * 60000) return null;
  _ALERT_LAST = Date.now();
  let h; try { h = healthReport(); } catch (e) { return null; }
  const prev = metaGet('alertState');
  const prevItems = (prev && Array.isArray(prev.items)) ? prev.items : null;
  const items = h.alerts.map(x => ({ k: x.k, sev: x.sev, title: x.title }));
  if (!prevItems) {
    /* أول تقييم بعد التشغيل: التنبيهات الظاهرة تُسجَّل في السجل فورًا (بلا إيميل) —
       الشاشة كانت تعرض «تنبيهات حالية» وسجلها فاضي، وهذا تناقض. */
    if (h.alerts.length) {
      const lg0 = (metaGet('alertLog') || []);
      h.alerts.forEach(a => lg0.push({ at: nowISO(), k: a.k, sev: a.sev, title: a.title, detail: a.detail, ev: 'on' }));
      metaSet('alertLog', lg0.slice(-200));
      h.alerts.forEach(a => log('alert seed:', a.k, a.sev));
    }
    metaSet('alertState', { at: nowISO(), items: items });
    return h.alerts;
  }
  const prevK = prevItems.map(x => x.k);
  const nowK = items.map(x => x.k);
  const added = h.alerts.filter(x => prevK.indexOf(x.k) < 0);
  const gone = prevItems.filter(x => nowK.indexOf(x.k) < 0);
  if (!added.length && !gone.length) return h.alerts;
  const lg = (metaGet('alertLog') || []);
  added.forEach(a => lg.push({ at: nowISO(), k: a.k, sev: a.sev, title: a.title, detail: a.detail, ev: 'on' }));
  gone.forEach(a => lg.push({ at: nowISO(), k: a.k, sev: 'ok', title: 'انتهى: ' + a.title, detail: '', ev: 'off' }));
  metaSet('alertLog', lg.slice(-200));
  metaSet('alertState', { at: nowISO(), items: items });
  added.forEach(a => { try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'system', 'alert', a.k + ' ' + a.sev); } catch (e) { } log('alert on:', a.k, a.sev); });
  gone.forEach(a => log('alert off:', a.k));
  if (added.length && alertCfg().mail) {
    const c = mailCfg();
    if (c.on && c.user && c.hasPass && c.to) {
      const sentAt = metaGet('alertMailAt') || {};
      const due = added.filter(a => a.sev !== 'info' && (!sentAt[a.k] || Date.now() - Date.parse(sentAt[a.k]) > 6 * 3600000));
      if (due.length) {
        const body = 'تنبيهات خادم مستشفى النحاس (' + nowISO() + ')\n\n' + due.map(x => '- ' + x.title + (x.detail ? ' — ' + x.detail : '')).join('\n') + '\n\nرسالة تلقائية من البرنامج عند ظهور تنبيه جديد. تظهر كل التنبيهات في شاشة الإعدادات ← الصحة والتنبيهات.';
        mailer.sendMail(c, { to: c.to, subject: 'تنبيه خادم المستشفى: ' + due.length + ' تنبيه', text: body })
          .then(r => { if (r && r.ok) { due.forEach(a => sentAt[a.k] = nowISO()); metaSet('alertMailAt', sentAt); log('alert mail sent:', due.length); } else log('alert mail failed:', (r && r.err) || ''); })
          .catch(e => log('alert mail error:', e.message));
      }
    }
  }
  return h.alerts;
}

/* ---------- الإغلاق الآمن: نسخة محلية + ذاكرة USB + إيميل ----------
   كل خطوة لها مهلة، وأي فشل يُسجَّل في «سجل الإغلاق» والبرنامج بيكمّل.
   الإغلاق عمره ما بيتعلق بسبب الإيميل أو الذاكرة USB. */
const CLOSE_MAX_MS = 20000;
const _sleep = (ms) => new Promise(r => setTimeout(r, ms));

function closeCfg() {
  const c = metaGet('closeCfg') || {};
  return { on: c.on !== false, usb: c.usb !== false, mail: c.mail !== false };
}
function closeLogAdd(step, ok, detail) {
  const list = metaGet('closeLog') || [];
  list.push({ at: nowISO(), step: String(step), ok: !!ok, detail: String(detail == null ? '' : detail).slice(0, 300) });
  metaSet('closeLog', list.slice(-40));
}
function dirFree(dir) {
  try { const st2 = fs.statfsSync(dir); return st2.bavail * st2.bsize; } catch (e) { return 0; }
}
/* الوحدات USB المتاحة: ويندوز DriveType=2، ولينكس من /media و/run/media و/Volumes */
function usbDrives() {
  const out = [];
  if (process.env.NH_USB_DIR) { out.push({ root: process.env.NH_USB_DIR, label: 'test', free: dirFree(process.env.NH_USB_DIR) }); return out; }
  try {
    if (process.platform === 'win32') {
      const ps = 'Get-CimInstance Win32_LogicalDisk -Filter "DriveType=2" | Select-Object DeviceID,VolumeName,FreeSpace | ConvertTo-Json -Compress';
      const txt = require('child_process').execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', windowsHide: true, timeout: 15000 }) || '';
      let j = [];
      try { j = JSON.parse(txt || '[]'); } catch (e) { j = []; }
      for (const d of (Array.isArray(j) ? j : [j])) {
        if (!d || !d.DeviceID) continue;
        out.push({ root: String(d.DeviceID) + '\\', label: String(d.VolumeName || ''), free: +d.FreeSpace || 0 });
      }
    } else {
      const seen = {};
      for (const base of ['/media', '/run/media', '/Volumes']) {
        let ents = [];
        try { ents = fs.readdirSync(base, { withFileTypes: true }); } catch (e) { continue; }
        for (const e of ents) {
          if (!e.isDirectory()) continue;
          const p1 = path.join(base, e.name);
          const cands = [p1];
          try { for (const s2 of fs.readdirSync(p1)) cands.push(path.join(p1, s2)); } catch (e2) { }
          for (const c of cands) {
            if (seen[c]) continue;
            try { if (fs.statSync(c).isDirectory()) { seen[c] = 1; out.push({ root: c, label: path.basename(c), free: dirFree(c) }); } } catch (e3) { }
          }
        }
      }
    }
  } catch (e) { log('usb detect failed:', e.message); }
  return out;
}
/* نسخ آخر نسخة على أول ذاكرة USB فيها مساحة — لو لا يوجد ذاكرة USB يرجع سبب واضح وغير بيفشل */
function usbCopy(name) {
  if (!name) return { ok: false, err: 'لا يوجد نسخة محلية بعد' };
  const src = path.join(BKD, name);
  if (!fs.existsSync(src)) return { ok: false, err: 'لا يوجد نسخة اليوم على القرص' };
  const drives = usbDrives();
  if (!drives.length) { metaSet('usbLast', { at: nowISO(), ok: false, err: 'لا يوجد ذاكرة USB موصولة' }); return { ok: false, err: 'لا يوجد ذاكرة USB موصولة' }; }
  const enc = bkEncCfg();
  const need = fs.statSync(src).size + 2 * 1024 * 1024;
  let lastErr = 'لا يوجد ذاكرة USB فيها مساحة كفاية';
  for (const d of drives) {
    const free = d.free || dirFree(d.root);
    if (free && free < need) { lastErr = 'مساحة الذاكرة USB غير كافٍ (' + Math.round(free / 1048576) + ' ميجا)'; continue; }
    try {
      const dir = path.join(d.root, 'El-Nahas-Backup');
      fs.mkdirSync(dir, { recursive: true });
      let outName = name, bytes = 0;
      if (enc.on && enc.pass) {
        outName = name + '.nhbak';
        const buf = bk.encrypt(fs.readFileSync(src), enc.pass);
        fs.writeFileSync(path.join(dir, outName), buf);
        bytes = buf.length;
      } else {
        fs.copyFileSync(src, path.join(dir, name));
        bytes = fs.statSync(src).size;
      }
      lbPrune(dir, lbCfg().keep);
      metaSet('usbLast', { at: nowISO(), ok: true, drive: d.root, file: outName, size: bytes });
      return { ok: true, drive: d.root, file: outName, size: bytes };
    } catch (e) { lastErr = e.message; }
  }
  metaSet('usbLast', { at: nowISO(), ok: false, err: lastErr });
  return { ok: false, err: lastErr };
}
async function closeSequence(reason) {
  const c = closeCfg();
  const out = { at: nowISO(), reason: String(reason || ''), steps: [] };
  const t0 = Date.now();
  if (!c.on) { out.skipped = true; metaSet('closeLast', out); return out; }
  /* 1) نسخة اليوم */
  try {
    const last0 = metaGet('lbLast') || {};
    if (last0.day === ymd() && last0.name && fs.existsSync(path.join(BKD, last0.name))) {
      out.steps.push({ step: 'snapshot', ok: true, skipped: true, name: last0.name });
    } else {
      const sn = lbSnapshot();
      out.steps.push({ step: 'snapshot', ok: true, name: sn.name, size: sn.size });
      closeLogAdd('نسخة محلية', true, sn.name);
    }
  } catch (e) {
    out.steps.push({ step: 'snapshot', ok: false, err: e.message });
    closeLogAdd('نسخة محلية', false, e.message);
  }
  const last = metaGet('lbLast') || {};
  /* 2) الذاكرة USB */
  if (c.usb) {
    try {
      const r = usbCopy(last.name);
      out.steps.push(Object.assign({ step: 'usb' }, r));
      closeLogAdd('نسخ على الذاكرة USB', r.ok, r.ok ? (r.drive + ' — ' + r.file) : r.err);
    } catch (e) {
      out.steps.push({ step: 'usb', ok: false, err: e.message });
      closeLogAdd('نسخ على الذاكرة USB', false, e.message);
    }
  }
  /* 3) الإيميل — محاولتين، وغير يتوقف الإغلاق */
  if (c.mail) {
    const mc = mailCfg();
    if (!mc.on || !mc.user || !mc.hasPass || !mc.to) {
      out.steps.push({ step: 'mail', ok: false, err: 'إعدادات الإيميل غير كاملة' });
      closeLogAdd('إرسال إيميل', false, 'إعدادات الإيميل غير كاملة — تتحط من الإعدادات');
    } else {
      let r = null;
      for (let i = 0; i < 2; i++) {
        try { r = await mailSendDaily(true); } catch (e) { r = { ok: false, err: e.message }; }
        if (r && r.ok) break;
        if (i === 0) await _sleep(3000);
      }
      const okM = !!(r && r.ok);
      out.steps.push({ step: 'mail', ok: okM, err: okM ? '' : String((r && r.err) || 'فشل') });
      closeLogAdd('إرسال إيميل', okM, okM ? ('تم — ' + String((r && (r.file || r.files)) || '')) : String((r && r.err) || 'فشل'));
    }
  }
  out.ms = Date.now() - t0;
  metaSet('closeLast', out);
  log('close sequence:', JSON.stringify(out).slice(0, 400));
  return out;
}
async function runClose(reason) {
  const t0 = Date.now();
  try { await Promise.race([closeSequence(reason), _sleep(CLOSE_MAX_MS)]); }
  catch (e) { log('close sequence error:', e.message); }
  log('close done in', Date.now() - t0, 'ms');
}
/* فحص مسار النسخة: موجود؟ مكتوب عليه؟ مساحة؟ وعلى درايف النظام؟
   بيتنفذ async وبمهلة 3 ثواني — لأن بعض المسارات الغريبة (مثل /proc) بتعلق الـmkdir العودي. */
const fsp = fs.promises;
async function ensureDirPath(d) {
  const missing = [];
  let cur = d;
  for (let k = 0; k < 40; k++) {
    let stt = null;
    try { stt = await fsp.stat(cur); } catch (e) { stt = null; }
    if (stt) {
      if (!stt.isDirectory()) { const err = new Error('المسار موجود فقط هذا ملف غير فولدر'); err.code = 'ENOTDIR2'; throw err; }
      break;
    }
    missing.unshift(cur);
    const up = path.dirname(cur);
    if (up === cur) throw new Error('المسار غير صالح');
    cur = up;
  }
  for (const m of missing) await fsp.mkdir(m);
  return missing.length > 0;
}
async function pathCheckWork(d) {
  const out = { dir: d, exists: false, dirOk: false, writable: false, free: 0, systemDrive: false, created: false, err: '' };
  if (!d) { out.err = 'لم يُحدَّد مسار بعد — اختر مجلدًا بزر «اختر مجلد»'; return out; }
  try {
    out.created = await ensureDirPath(d);
    const stt = await fsp.stat(d);
    out.exists = true;
    out.dirOk = stt.isDirectory();
  } catch (e) {
    out.err = (e && e.code === 'ENOTDIR2') ? e.message : ('المسار غير موجود ولا أستطيع إنشاءه: ' + (e && e.message));
    return out;
  }
  const f = path.join(d, '.nh-write-test-' + Date.now() + '.tmp');
  try { await fsp.writeFile(f, 'ok'); await fsp.rm(f, { force: true }); out.writable = true; }
  catch (e) { out.err = 'لا أستطيع أكتب في المسار: ' + (e && e.message); }
  out.free = dirFree(d);
  if (process.platform === 'win32') {
    const sys = String(process.env.SystemDrive || 'C:').toUpperCase();
    out.systemDrive = d.replace(/\//g, '\\').toUpperCase().indexOf(sys) === 0;
  }
  return out;
}
async function pathCheck(dir) {
  const d = String(dir || '').trim();
  const t = await Promise.race([
    pathCheckWork(d).catch(e => ({ dir: d, exists: false, dirOk: false, writable: false, free: 0, systemDrive: false, created: false, err: String(e && e.message) })),
    _sleep(3000).then(() => ({ timeout: true }))
  ]);
  if (t && t.timeout) return { dir: d, exists: false, dirOk: false, writable: false, free: 0, systemDrive: false, created: false, err: 'المسار غير بيرد (أكثر من 3 ثواني) — جرّب مسار تاني' };
  return t;
}

const updater = makeUpdater({ ROOT: ROOT, DATA: DATA, APP_VER: APP_VER, log: log, metaGet: metaGet, metaSet: metaSet });
const isAdmin = u => !!u && (u.role === 'admin' || u.role === 'dev');   /* 0.36.100: المطور أعلى صلاحية */
/* 0.36.93: حساب المطور (GAMA SOLUTIONS) — غير دور مستشفى، ومحدش يشوفه */
const isDev = u => !!u && (u.role === 'dev');
/* 0.36.217: العمليات الخطيرة في صفحة المطور (كشف/توليد مفتاح الاسترجاع، الرجوع لنسخة) —
   أي حساب فتح الصفحة بالكود يقدر يعملها، فقط بعد ما يكتب باسورد حساب المطور mm. */
function mmDevUser() { try { for (const r of st('SELECT json FROM users').all()) { const u = JSON.parse(r.json || '{}'); if (u && u.role === 'dev') return u; } } catch (e) { } return null; }
function mmPassOk(p) { const u = mmDevUser(); if (!u || !u.salt || !u.hash || !p) return false; try { return pbk(String(p), u.salt) === String(u.hash); } catch (e) { return false; } }

/* ---------- صلاحيات على الخادم (0.11.0) ----------
   كل مجموعة بيانات مربوطة بالشاشات التي لها حق تشوفها أو تكتبها.
   المدير بيشوف ويكتب كل شيء. غيره بيتفلتر له الحالة قبل ما تنزل الجهاز،
   وأي كتابة لمجموعة غير من حقه ترجع 403. */
const COLL_ACT = { periods: 'periodClose', suppliers: 'supplierEdit', costCenters: 'expense', expCats: 'expense', insPays: 'jrnlNew' };
const COLL_PAGES = {
  /* 0.201: درع النحاس (المسؤولية المجتمعية) */
  shieldBen: ['ct', 'patients'],
  shieldUse: ['ct', 'accounts', 'reports'],
  shieldDeal: ['ct', 'accounts'],
  shieldPays: ['ct', 'accounts'],
  /* 0.36.91: مجموعات كانت تُحفظ محليًا وغير معروفة للخادم (كانت تُرفض أو متتزامنش) */
  prepays: ['patients', 'invoices', 'accounts', 'reports'],
  purInv: ['materials', 'stock', 'accounts', 'reports'],
  maintOrders: ['assets', 'maintenance', 'materials', 'accounts', 'reports'],
  insPays: ['ins', 'hr', 'accounts'],
  apprReq: ['banks', 'accounts', 'invoices'],
  refunds: ['invoices', 'accounts', 'pharmacy', 'reports'],
  assets: ['assets', 'accounts'],
  disposals: ['assets'],
  locations: ['stkloc', 'stock'],
  honor: ['honor', 'hr'],
  shareholders: ['shareholders', 'capital', 'accounts'],
  shAcc: ['shareholders', 'accounts'],
  shDiv: ['shareholders', 'accounts'],
  shareTx: ['shareholders', 'capital'],
  eiDocs: ['einvoice', 'invoices'],
  maintenance: ['maintenance', 'assets'],
  calibration: ['calibration', 'maintenance'],
  incubators: ['incubators', 'nursing'],
  morgue: ['morgue', 'nursing'],
  ambulance: ['ambulance', 'er'],
  infection: ['infection', 'quality'],
  bmMembers: ['boardmtg'],
  bmMeetings: ['boardmtg'],
  bmActs: ['boardmtg'],
  jobDesc: ['jobdesc', 'hr'],
  nursingCalls: ['nursing'],
  shifts: ['shifts', 'shiftgrid', 'hr'],
  petty: ['petty', 'accounts'],
  pettyTx: ['petty', 'accounts'],
  quality: ['quality'],
  shiftAssign: ['shiftgrid', 'shifts', 'hr'],
  shiftSwap: ['shiftswap', 'shifts', 'hr'],
  attPunch: ['att', 'attimp', 'hr'],
  auths: ['insurance', 'claims'],
  patients: ['patients', 'queue', 'inpatient', 'er', 'or', 'lab', 'pharmacy', 'invoices', 'nursing', 'claims', 'insurance'],
  charges: ['patients', 'invoices', 'accounts'],
  allergies: ['patients'],
  medHist: ['patients'],
  dxs: ['patients'],
  plans: ['patients'],
  consents: ['patients'],
  incidents: ['incidents', 'patients'],
  appts: ['queue', 'patients'],
  invoices: ['invoices', 'accounts', 'reports'],
  pays: ['invoices', 'accounts', 'reports'],
  items: ['stock', 'pharmacy', 'materials'],
  moves: ['stock', 'pharmacy', 'materials'],
  expenses: ['accounts', 'reports', 'materials'],
  closings: ['accounts', 'reports'],
  clinics: ['settings', 'queue'],
  doctors: ['settings', 'queue', 'patients'],
  services: ['settings', 'invoices'],
  govs: ['settings', 'patients'],
  departments: ['settings', 'hr'],
  ors: ['or', 'settings'],
  beds: ['inpatient', 'settings', 'board'],
  admissions: ['inpatient', 'nursing', 'er'],
  er: ['er', 'inpatient'],
  surgeries: ['or'],
  orders: ['orders', 'lab', 'rad', 'nursing', 'pharmacy'],
  docSettles: ['or', 'accounts'],
  assetCounts: ['assets', 'capital', 'accounts'],
  suppliers: ['materials', 'stock'],
  purchases: ['materials'],
  employees: ['hr', 'payroll', 'chat', 'nursing', 'inpatient', 'er', 'or', 'queue', 'patients'],
  att: ['hr'],
  payrolls: ['payroll', 'hr'],
  payers: ['insurance', 'claims', 'settings'],
  /* 0.36.216: أموال بتأثر على رصيد المريض — أي حد شايف الفواتير يجب أن يشوفها، وإلا «مستحق على المرضى» يطلع رقم مختلف لكل دور */
  compPays: ['insurance', 'claims', 'invoices', 'accounts'],
  advances: ['payroll', 'hr'],
  accounts: ['accounts'],
  banks: ['accounts'],
  jrnl: ['accounts', 'reports'],
  labTests: ['lab', 'settings'],
  claims: ['claims', 'insurance'],
  rxs: ['pharmacy'],
  returns: ['pharmacy', 'invoices', 'accounts'],
  leaves: ['hr'],
  ot: ['hr'],
  pen: ['hr'],
  units: ['hr', 'settings'],
  empDocs: ['hr'],
  audit: ['settings', 'reports'],
  costCenters: ['accounts', 'settings'],
  expCats: ['accounts', 'settings'],
  counts: ['stock'],
  custody: ['stock'],
  periods: ['accounts', 'settings'],
  images: ['patients', 'lab', 'settings'],
  chatGroups: ['chat'],
  msgs: ['chat'],
  instrs: ['chat'],
  /* 0.36.130: مجموعات كانت تُرفض لأنها غير معروفة للخادم */
  poRecvs: ['materials', 'stock'],
  rfqs: ['materials'],
  rfqQuotes: ['materials'],
  preqs: ['materials', 'stock'],
  supPays: ['materials', 'accounts'],
  ctTerms: ['ct', 'settings'],
  ctTypes: ['ct', 'settings'],
  subs: ['ct', 'mkt'],
  mktItems: ['mkt'],
  mktTasks: ['mkt'],
  mealTpl: ['meals'],
  meals: ['meals'],
  soap: ['patients', 'nursing']
};
/* بيانات مرجعية كل الشاشات محتاجاها (غير فيها بيانات مرضى ولا أموال) */
const CORE_COLLS = ['cfg', 'govs', '_id', 'clinics', 'doctors', 'services', 'departments', 'units', 'items'];
/* ---------- 0.36.123: صلاحيات على مستوى الفعل غير المجموعة ----------
   الشاشة بتخفي الزرار، وهذا غير كافٍ: أي حد يقدر يرسل نداء مباشر للخادم.
   هنا بنفحص الفعل نفسه (خصم/حذف فاتورة/تقفيل/رد نقدي/تعديل سعر/حركة مخزون/مصروف)
   قبل أي كتابة، والقرار 403 برسالة عربية واضحة + سطر في سجل التدقيق. */
function userActs(u){ return (u && u.perm && Array.isArray(u.perm.acts)) ? u.perm.acts : []; }
function hasAct(u, act){ if(!u) return false; if(u.role === 'admin' || u.role === 'dev') return true; return userActs(u).includes(act); }
const ACT_NAME = {
  discount: 'عمل خصم', delInv: 'حذف فاتورة', closeDay: 'تقفيلة اليوم', refund: 'رد نقدي',
  priceEdit: 'تعديل الأسعار', stockEdit: 'تعديل المخزون', issueDept: 'صرف مخزون للأقسام',
  expense: 'تسجيل مصروف', cashEdit: 'الخزينة والبنوك', jrnlDel: 'حذف تسوية يدوية',
  countApprove: 'اعتماد فروق الجرد', payrollRun: 'كشف الرواتب', deptEdit: 'سجلات الأقسام',
  custodyEdit: 'العهد', poRecv: 'استلام مشتريات', poNew: 'أمر شراء',
  collect: 'تحصيل مبلغ', chargeAdd: 'تحميل خدمة على حساب المريض',
  expApprove: 'اعتماد مصروف', jrnlEdit: 'تعديل قيد مرحّل', countApprove: 'اعتماد فروق جرد', periodClose: 'فتح/قفل فترة مالية'
};
const DEL_ACT = {
  invoices: 'delInv', refunds: 'refund', expenses: 'expense', closings: 'closeDay', moves: 'stockEdit',
  counts: 'countApprove', banks: 'cashEdit', jrnl: 'jrnlDel', advances: 'cashEdit', supPays: 'cashEdit',
  payrolls: 'payrollRun', assets: 'deptEdit', disposals: 'deptEdit', maintOrders: 'deptEdit',
  purInv: 'poRecv', purchases: 'poNew', poRecvs: 'poRecv', prepays: 'collect', charges: 'chargeAdd',
  custody: 'custodyEdit', pays: 'collect', compPays: 'collect', insPays: 'cashEdit', shieldPays: 'collect'
};
const NEW_ACT = { closings: 'closeDay', services: 'priceEdit', refunds: 'refund', invoices: 'invNew',
  pays: 'collect', prepays: 'collect', compPays: 'collect', insPays: 'cashEdit', shieldPays: 'collect',
  advances: 'cashEdit', supPays: 'cashEdit', banks: 'cashEdit', jrnl: 'jrnlNew', charges: 'chargeAdd',
  custody: 'custodyEdit', payrolls: 'payrollRun', purchases: 'poNew', poRecvs: 'poRecv', purInv: 'poRecv',
  items: 'stockEdit', counts: 'countApprove', assets: 'deptEdit', disposals: 'deptEdit', maintOrders: 'deptEdit',
  employees: 'empEdit', doctors: 'deptEdit', shieldBen: 'ctAdd', shieldUse: 'ctAdd', shieldDeal: 'ctAdd' };
const PRICE_FIELDS = ['price', 'price2', 'cost', 'buy', 'sell', 'sellDisc', 'examFee', 'roomPrice', 'privatePrice', 'fee', 'amount'];
const AUTO_EXP_SRC = /^(issue|maint|dispense|count|dispose|purchase)/;
function _recJson(coll, id){ try { const r = st('SELECT json FROM rec WHERE coll=? AND id=?').get(String(coll), +id); return r ? JSON.parse(r.json) : null; } catch (e) { return null; } }
function _priceChanged(o, n){
  if(!o || !n) return false;
  for(const f of PRICE_FIELDS) if((f in o) || (f in n)) { if((+o[f] || 0) !== (+n[f] || 0)) return true; }
  return false;
}
/* 0.440.7: هل على السجل خصم بأي شكل — للفحص على الإنشاء وليس التعديل فقط */
function _hasDisc(r){
  try{
    if((+r.disc||0)>0||(+r.discPct||0)>0||(+r.ctDisc||0)>0||(+r.insDisc||0)>0||r.ctOff)return true;
    return (r.items||[]).some(i=>(+i.disc||0)>0||(+i.discPct||0)>0);
  }catch(e){return false}
}
function _discSig(r){
  if(!r) return '';
  return JSON.stringify([+r.disc || 0, +r.discPct || 0, +r.ctDisc || 0, r.ctOff ? 1 : 0, +r.insDisc || 0,
    (r.items || []).map(i => [+i.disc || 0, +i.discPct || 0])]);
}
/* 0.36.135: الفترات المالية المقفولة — لا يوجد حركة مالية على شهر مقفول غير بصلاحية periodClose */
const FIN_DATE_COLLS = ['invoices', 'pays', 'expenses', 'jrnl', 'closings', 'refunds', 'prepays', 'charges', 'purInv', 'purchases', 'poRecvs', 'supPays', 'compPays', 'claims', 'payrolls', 'banks'];
function closedMonths() {
  try {
    const rows = st("SELECT json FROM rec WHERE coll='periods'").all();
    const out = new Set();
    for (const r of rows) { const p = JSON.parse(r.json); if (p && p.closed && p.month) out.add(String(p.month)); }
    return out;
  } catch (e) { return new Set(); }
}
/* 0.36.140: المطابقة الثلاثية على الخادم — ممنوع سداد أمر شراء فيه فرق كمية/سعر
   من غير اعتماد فرق بسبب من المدير أو مدير الحسابات. */
function matchBlock(b) {
  const pays = (b.ops && b.ops.supPays) || [];
  if (!pays.length) return [];
  const out = [];
  let invRows = null, recvRows = null;
  for (const p of pays) {
    if (!p || !(p.alloc || []).length) continue;
    try { if (_recJson('supPays', +p.id)) continue; } catch (e) { }
    for (const a of (p.alloc || [])) {
      let po = null;
      try { po = _recJson('purchases', +a.po); } catch (e) { }
      if (!po) continue;
      try {
        if (!invRows) invRows = st("SELECT json FROM rec WHERE coll='purInv'").all().map(r => JSON.parse(r.json));
        if (!recvRows) recvRows = st("SELECT json FROM rec WHERE coll='poRecvs'").all().map(r => JSON.parse(r.json));
      } catch (e) { return out }
      const recvs = recvRows.filter(r => +r.po === +po.id);
      const recvQty = (item) => recvs.reduce((t, r) => t + ((r.lines || []).filter(l => +l.item === +item).reduce((x, l) => x + (+l.qty || 0), 0)), 0);
      for (const v of invRows.filter(v => !v.canceled && +v.poId === +po.id)) {
        if (v.variance && v.variance.by) continue;
        let bad = '';
        for (const l of (v.lines || [])) {
          if ((+l.qty || 0) > recvQty(l.item) + 0.001) { bad = 'فرق كمية'; break }
          const pi = (po.items || []).find(x => +x.item === +l.item);
          if (pi && +pi.price > 0 && (+l.buy || 0) > +pi.price + 0.009) { bad = 'فرق سعر'; break }
        }
        if (bad) out.push('فاتورة ' + (v.no || v.id) + ' (' + bad + ')');
      }
    }
  }
  return Array.from(new Set(out));
}
function actViolations(u, b){
  const out = [], del = b.del || {}, ops = b.ops || {};
  /* 0.36.411: سطور تتخطى بدل ما ترفض الحفظ كله (تُقرأ بعد الاستدعاء) */
  b._skipRows = b._skipRows || [];
  const _cm = closedMonths();
  /* 0.36.409: قرار محمد — الشهر المقفول ممنوع الكتابة عليه للجميع، المدير أيضًا.
     المسار الوحيد: إعادة فتح الفترة صراحةً بسبب مسجل في التدقيق، ثم الإقفال بعد الانتهاء. */
  const _periodOK = !_cm.size;
  const push = (act, why) => out.push({ act: act, why: why });
  for(const coll in del) for(const id of (del[coll] || [])){
    /* 0.36.128: حذف ملف مريض للمدير فقط — الملف يُزيل فواتير وزيارات ورصيد */
    if(coll === 'patients' && !(u.role === 'admin' || u.role === 'dev')){
      push('patientDel', 'حذف ملف مريض — للمدير فقط (أو أنشئ له أرشفة)'); continue;
    }
    const act = DEL_ACT[coll];
    if(act && !hasAct(u, act)) push(act, (ACT_NAME[act] || act) + ' — حذف ' + coll + ' #' + id);
  }
  for(const coll in ops) for(const r of (ops[coll] || [])){
    if(!r || r.id == null) continue;
    const old = _recJson(coll, r.id);
    if(!old){
      let act = NEW_ACT[coll];
      /* 0.36.411: بند زيارة الطوارئ بيتحمّل تلقائيًا عند قفل الحالة — صلاحية erIntake تكفي لهذا البند وحده
         (كان الطبيب يقفل الحالة في الواجهة والخادم يرفض البند، فتضيع الزيارة من حساب المريض). */
      if(coll === 'charges' && act === 'chargeAdd' && (+r.er || 0) > 0 && String(r.kind || '') === 'طوارئ' && hasAct(u, 'erIntake')) act = null;
      if(act && !hasAct(u, act)) push(act, (ACT_NAME[act] || act) + ' — إضافة ' + coll);
    }
    /* فترة مالية مقفولة */
    if(!_periodOK && FIN_DATE_COLLS.includes(coll) && String(r.date || '').slice(0, 7) && _cm.has(String(r.date).slice(0, 7)))
      push('periodClose', 'حركة على شهر مقفول (' + String(r.date).slice(0, 7) + ') في ' + coll);
    if((coll === 'invoices' || coll === 'charges' || coll === 'prepays') && old && _discSig(old) !== _discSig(r) && !hasAct(u, 'discount'))
      push('discount', 'تعديل خصم على ' + coll + ' #' + r.id);
    /* 0.440.7: خصم على سجل جديد من دور بلا صلاحية «عمل خصم» — رفض من الخادم نفسه (كان يُفحص على التعديل فقط) */
    if((coll === 'invoices' || coll === 'charges' || coll === 'prepays') && !old && _hasDisc(r) && !hasAct(u, 'discount'))
      push('discount', 'خصم على ' + coll + ' جديد من دور بلا صلاحية «عمل خصم»');
    if((coll === 'services' || coll === 'items' || coll === 'labTests') && old && _priceChanged(old, r) && !hasAct(u, 'priceEdit'))
      push('priceEdit', 'تعديل سعر في ' + coll + ' #' + r.id);
    /* 0.36.240: سجل جديد بسعر من دور غير مالي = رفض صريح (كان بيمرّ بصلاحية المخزون).
       الحماية هنا على الخادم — غير في الواجهة. */
    if((coll === 'items' || coll === 'labTests' || coll === 'services') && !old && !hasAct(u, 'priceEdit')){
      const _hp = PRICE_FIELDS.some(f => (+r[f] || 0) > 0);
      /* 0.36.411: بدل ما ترفض الحفظ كله، السطر نفسه يُزال من الطلب ويُسجل في «skipped».
         السبب: شاشة الطلب بتزرع كتالوج الأشعة/التحاليل محليًا لأي دور، فالطبيب كان يرسل
         خدمات بسعر فيترفض الحفظ كله ويضيع الطلب. الحماية باقية: الخدمة لا تُنشأ أصلًا. */
      if(_hp) { b._skipRows.push({ coll: coll, id: r.id, why: 'priceEdit' }); }
    }
    if(coll === 'moves'){
      /* 0.36.439: حركة صرف أو صرف دواء بلا شاهد = رفض من الخادم نفسه (اختبار القبول ٢) */
      if(!old && ['issue','dispense'].indexOf(String(r.refKind||''))>=0 && !String(r.wit||'').trim())
        push('noWitness', 'حركة مخزون بلا شاهد (' + String(r.refKind||'') + ') — اسم الشاهد مطلوب قبل الحفظ');
      if(!old){
        /* الحركة مسموحة لو صاحبها عنده الفعل التي بيولّدها: صرف قسم · عملية · صرف وصفة طبية · مرتجع صيدلية · تحويل · أو تعديل مخزون عام */
        const rk = String(r.refKind || ''), why = String(r.why || '');
        let okMove = hasAct(u, 'stockEdit');
        if(!okMove && rk === 'issue' && hasAct(u, 'issueDept')) okMove = true;
        if(!okMove && rk === 'surgery' && hasAct(u, 'orManage')) okMove = true;
        if(!okMove && rk === 'dispense' && hasAct(u, 'rxDispense')) okMove = true;
        if(!okMove && /مرتجع/.test(why) && hasAct(u, 'pharmReturn')) okMove = true;
        if(!okMove && /صرف/.test(why) && hasAct(u, 'issueDept')) okMove = true;
        if(!okMove) push('stockEdit', 'حركة مخزون غير من صلاحيتك (تعديل المخزون)');
        /* 0.36.411: قرار محمد — كل صرف مخزون يجب أن يكون سبب + شاهد بالاسم + معتمد بحساب تاني،
           والناقص مايتسجلش أصلًا (السطر يُزال من الحفظ) بدل ما يتسجل ويتعلّم.
           أمين المخزن يعتمد الصرف العادي، والمدير العام يجب أن يعتمد لو الصارف أمين المخزن أو الكمية كبيرة. */
        /* 0.36.413: قرار محمد — كل حركة تُخرج بضاعة من المنشأة يجب أن يكون سبب + شاهد بالاسم + معتمد بحساب آخر:
           صرف · بيع · إتلاف · مستهلكات العملية · مرتجع (صيدلية/عملية) · إلغاء استلام مشتريات.
           التحويل بين الأماكن: سبب + شاهد فقط (البضاعة لا تخرج). التسوية: شاهد. */
        const _apwB = (b.apw && b.apw.u && b.apw.p) ? b.apw : null;
        const _isRet = (String(r.type || '') === 'in' && /مرتجع/.test(why));
        const _needsAppr = (rk === 'issue' || rk === 'dispense' || rk === 'sale' || rk === 'dispose'
          || (rk === 'surgery' && String(r.type || '') === 'out') || _isRet
          || (rk === 'poRecv' && +r.rev === 1) || /^صرف/.test(why));
        const _needsWit = (_needsAppr || rk === 'transfer' || rk === 'count');
        if(_needsWit){
          const _rs = String(r.why || '').replace(/^صرف\s*(مخزن|قسم)?\s*—?\s*/, '').trim();
          const _w = String(r.wit || '').trim(), _a = String(r.appr || '').trim();
          let _bad = '';
          if(!_rs) _bad = 'السبب مطلوب';
          else if(!_w) _bad = 'اسم الشاهد مطلوب';
          else if(_needsAppr && !_a) _bad = 'المعتمد مطلوب';
          else if(_needsAppr && _a === String(u.u || '')) _bad = 'يجب أن يكون المعتمد حسابًا آخر غير المستخدم الذي نفّذ الحركة';
          if(!_bad && _needsAppr){
            let _ap = null;
            try{ const _r0 = st('SELECT json FROM users WHERE u=?').get(_a); _ap = _r0 ? JSON.parse(_r0.json || '{}') : null }catch(e){}
            const _big = ((+r.cost || 0) * (+r.qty || 0)) >= 1000;
            const _needAdmin = (rk === 'issue' && String(u.role || '') === 'store') || _big;
            /* 0.36.412: صرف الدواء والبيع يقدر يعتمدهما أمين المخزن أو أي حساب له صلاحية صرف */
            let _acts = []; try { _acts = userActs(_ap) || []; } catch (e) { _acts = []; }
            const _canApprove = ['admin','dev','store'].includes(String(_ap.role || '')) || _acts.includes('rxDispense') || _acts.includes('stockEdit');
            /* 0.36.414: كلمة سر المعتمد يتحقق منها الخادم — الجهاز لا يملك بصمات كلمات السر */
            if(_ap && !_bad && String(_ap.salt || '') && String(_ap.hash || '')){
              if(!_apwB || String(_apwB.u) !== String(_a) || pbk(String(_apwB.p || ''), _ap.salt) !== String(_ap.hash))
                _bad = 'كلمة سر المعتمد غير صحيحة';
            }
            if(!_ap) _bad = 'المعتمد ليس حسابًا معروفًا';
            else if(_needAdmin && !['admin','dev'].includes(String(_ap.role || ''))) _bad = 'هذا الصرف يتطلب اعتماد المدير العام (الصارف أمين المخزن أو الكمية كبيرة)';
            else if(!_canApprove) _bad = 'المعتمد يجب أن يكون أمين المخزن أو المدير العام أو من له صلاحية الصرف';
          }
          if(_bad) b._skipRows.push({ coll: 'moves', id: r.id, why: 'issueAppr', msg: _bad });
        }
      } else if(!hasAct(u, 'stockEdit')) push('stockEdit', 'تعديل حركة مخزون #' + r.id);
    }
    if(coll === 'closings' && old && !hasAct(u, 'closeDay')) push('closeDay', 'تعديل تقفيلة اليوم');
    /* 0.36.247: نتائج الطلبات — التمريض/المحاسب/المشتريات عندهم صفحة الطلبات،
       وكانوا يقدروا يكتبوا نتيجة أو يعتمدوا طلب. القرار هنا على الخادم:
       إدخال/تعديل نتيجة أو تحويل الحالة لـ«نتيجة مسجّلة/معتمدة/مُسلَّمة» = صلاحية labResult،
       وإنشاء طلب أو تعديل بياناته (إلغاء/أولوية) = صلاحية orderAdd. */
    if(coll === 'orders'){
      const _ordSig = x => JSON.stringify([(x.items || []).map(i => [String(i.result == null ? '' : i.result), String(i.value == null ? '' : i.value), i.done ? 1 : 0]),
        String(x.status || ''), String(x.findings || ''), String(x.impression || ''), String(x.resultNote || '')]);
      const _RESULT_ST = ['resulted', 'verified', 'delivered'];
      if(!old){
        if(!hasAct(u, 'orderAdd')) push('orderAdd', 'إنشاء طلب #' + (r.id == null ? '' : r.id));
      } else {
        if(_ordSig(old) !== _ordSig(r) && !hasAct(u, 'labResult')) push('labResult', 'إدخال/تعديل نتيجة طلب #' + r.id);
        if(String(old.status || '') !== String(r.status || '') && _RESULT_ST.includes(String(r.status || '')) && !hasAct(u, 'labResult'))
          push('labResult', 'تحويل طلب #' + r.id + ' إلى «' + String(r.status) + '»');
        if(!hasAct(u, 'orderAdd') && (String(old.prio || '') !== String(r.prio || '') || (String(old.status || '') === 'canceled') !== (String(r.status || '') === 'canceled')))
          push('orderAdd', 'تعديل طلب #' + r.id);
      }
    }
    /* 0.36.411: الطوارئ — تسجيل حالة أو قفلها أو ربطها بملف مريض بصلاحية erIntake، على الخادم مش في الواجهة فقط */
    if(coll === 'er'){
      if(!old){ if(!hasAct(u, 'erIntake')) push('erIntake', 'تسجيل حالة طوارئ #' + (r.id == null ? '' : r.id)); }
      else {
        if(String(r.status || '') === 'closed' && String(old.status || '') !== 'closed' && !hasAct(u, 'erIntake')) push('erIntake', 'قفل حالة طوارئ #' + r.id);
        if((+r.patient || 0) !== (+old.patient || 0) && !hasAct(u, 'erIntake')) push('erIntake', 'ربط حالة طوارئ #' + r.id + ' بملف مريض');
        /* 0.36.412: الملف الإداري يستكمله الاستقبال فقط — والطبيب مايلمسش حقول التسجيل والعكس */
        if(String(r.adminFile || '') !== String(old.adminFile || '') && !hasAct(u, 'erAdminFile')) push('erAdminFile', 'استكمال الملف الإداري لحالة طوارئ #' + r.id);
        const _regSig = x => JSON.stringify([String(x.name || ''), +x.age || 0, String(x.sex || ''), String(x.complaint || ''), String(x.triage || '')]);
        if(_regSig(old) !== _regSig(r) && !hasAct(u, 'erIntake')) push('erIntake', 'تعديل بيانات تسجيل حالة طوارئ #' + r.id);
      }
    }
    /* 0.36.133: فصل مهام محاسبي — اعتماد مصروف · اعتماد فروق جرد · تعديل قيد مرحّل */
    if(coll === 'expenses' && old && ('approved' in r) && (!!r.approved !== !!old.approved) && !hasAct(u, 'expApprove'))
      push('expApprove', 'اعتماد مصروف #' + r.id);
    if(coll === 'counts' && old && ('approved' in r) && (!!r.approved !== !!old.approved) && !hasAct(u, 'countApprove'))
      push('countApprove', 'اعتماد فروق جرد #' + r.id);
    if(coll === 'jrnl' && old && (old.posted || old.locked) && !hasAct(u, 'jrnlEdit'))
      push('jrnlEdit', 'تعديل قيد مرحّل #' + r.id + ' — التصحيح بقيد عكسي');
    /* 0.36.208: تجاوز رصيد الخزينة بالسالب يجب أن يكون صلاحية اعتماد المصروف أو مدير — أي محاولة تانية تُرفض وتتسجل */
    if(coll === 'audit' && !old && String(r.action || '') === 'cashOver' && !hasAct(u, 'expApprove') && !isAdmin(u))
      push('expApprove', 'تجاوز رصيد الخزينة بالسالب — ' + String(r.detail || '').slice(0, 80));
    if(coll === 'expenses' && !hasAct(u, 'expense') && !AUTO_EXP_SRC.test(String(r.src || '')))
      push('expense', 'تسجيل مصروف يدوي' + (old ? ' #' + r.id : ''));
  }
  /* 0.36.207: فحص حقول الأموال + التعديل المباشر (patches) — الصيدلي كان يقدر يسجل تحصيل ٩٠٠ ج
     أو يغيّر paid على فاتورة قائمة بنداء مباشر للخادم من غير أي فعل صلاحية */
  for(const coll in ops) for(const r of (ops[coll] || [])){
    if(!r || r.id == null) continue;
    const old = _recJson(coll, r.id); if(!old) continue;
    if(coll === 'invoices'){
      if((+r.paid || 0) !== (+old.paid || 0) && !hasAct(u, 'collect')) push('collect', 'تعديل المدفوع على فاتورة #' + r.id);
      if(((+r.compShare || 0) !== (+old.compShare || 0)) || ((+r.cover || 0) !== (+old.cover || 0)) || ((+r.payerId || 0) !== (+old.payerId || 0)))
        push('payerEdit', 'تعديل حصة/جهة التأمين على فاتورة #' + r.id);
      if(!!r.canceled !== !!old.canceled && !hasAct(u, 'delInv')) push('delInv', 'إلغاء فاتورة #' + r.id);
    }
    if((coll === 'pays' || coll === 'prepays' || coll === 'compPays' || coll === 'shieldPays') && !hasAct(u, 'collect'))
      push('collect', 'تحصيل/دفعة في ' + coll + ' #' + r.id);
  }
  const _pat = b.patches || {};
  for(const _k in _pat){
    const _c = String(_k).split('|')[0];
    const _keys = Object.keys(_pat[_k] || {});
    if(!_keys.length) continue;
    const _need = NEW_ACT[_c];
    if(_need && !hasAct(u, _need)) push(_need, (ACT_NAME[_need] || _need) + ' — تعديل مباشر ' + _c);
    if(_c === 'invoices' && _keys.some(k => ['paid','compShare','cover','payerId'].includes(k))){
      if(!hasAct(u, 'collect')) push('collect', 'تعديل مباشر لحقول أموال في فاتورة');
    }
    if((_c === 'pays' || _c === 'prepays' || _c === 'compPays') && !hasAct(u, 'collect')) push('collect', 'تعديل مباشر في ' + _c);
  }
  return out;
}
/* قراءة القوائم المرجعية: بنخلي الأصول/المراكز/بنود المصروف/الفحوصات حسب الدور مثل المصفوفة */
const ROLE_ONLY_COLLS = ['costCenters', 'expCats', 'labTests'];
/* ---------- 0.34.0: بوابة الموديولات ----------
   كل تنصيب لماذا ملف data/site.json فيه الموديولات المفتوحة:
   { "site": "clinic", "mods": { "inpatient": 0, "pharmacy": 0 } }
   لا يوجد ملف = كل الموديولات مفتوحة (نسخة المستشفى).
   الموديول المقفول: شاشته متخفية وبياناته غير بتنزل على الأجهزة. البيانات نفسها بتفضل في القاعدة. */
const SITEF = path.join(DATA, 'site.json');
function siteCfg() { try { const j = JSON.parse(fs.readFileSync(SITEF, 'utf8')); return (j && typeof j === 'object') ? j : null; } catch (_) { return null; } }
const MOD_COLLS = {
  inpatient: ['admissions'],
  er: ['er'],
  or: ['surgeries'],
  orders: ['orders'],
  store: ['moves', 'suppliers', 'purchases', 'counts', 'custody'],
  pharmacy: ['rxs', 'returns'],
  insurance: ['payers', 'compPays', 'claims'],
  hr: ['employees', 'att', 'payrolls', 'leaves', 'ot', 'pen', 'empDocs'],
  accounts: ['accounts', 'banks', 'jrnl', 'advances'],
  reports: [],
  incidents: ['incidents']
};
function effMods(stObj) {
  const m = stObj && stObj.cfg && stObj.cfg.mods;
  if (m && typeof m === 'object') return m;
  const sc = siteCfg();
  return (sc && sc.mods && typeof sc.mods === 'object') ? sc.mods : null;
}
function offColls(mods) {
  const off = new Set();
  if (!mods) return off;
  for (const k in MOD_COLLS) if (mods[k] === 0 || mods[k] === false) for (const c of MOD_COLLS[k]) off.add(c);
  return off;
}
const EMP_SECRET = ['salary', 'allow', 'ins', 'insurance', 'bonus', 'ded', 'net', 'basic'];

function userPages(u) {
  if (!u) return [];
  if (u.role === 'admin') return null;                 // null = كل شيء
  const p = (u.perm && Array.isArray(u.perm.pages)) ? u.perm.pages.slice() : [];
  return p;
}
function canColl(u, coll) {
  const pages = userPages(u);
  if (pages === null) return true;
  if (CORE_COLLS.includes(coll)) return true;
  const need = COLL_PAGES[coll];
  if (!need) return false;                             // مجموعة غير معروفة = ممنوعة
  if (!need.some(p => pages.includes(p))) return false;
  /* 0.36.208: مجموعات بحاجة فعل صريح غير صفحة فقط — المحاسب كان يُغلق الشهر المالي
     والتمريض كان يضيف موردين لأن صفحات accounts/stock كانت كافية */
  const act = COLL_ACT[coll];
  if (act && !hasAct(u, act)) return false;
  return true;
}
/* 0.36.247: من يشوف تكلفة المخزون — التسعير أو إدارة المخزون أو اعتماد الجرد (إدارة/مالية/مشتريات) */
const COST_FIELDS = ['buy', 'cost', 'avgCost', 'lastBuy', 'buyPrice', 'purchasePrice'];
const COST_HIDDEN = new Set(['items', 'labTests']);
function costVisible(u) {
  if (!u) return false;
  if (u.role === 'admin' || u.role === 'dev') return true;
  return ['priceEdit', 'stockEdit', 'countApprove', 'poRecv', 'poNew'].some(a => hasAct(u, a));
}
function filterState(u, stObj) {
  const pages = userPages(u);
  const all = pages === null || (u && u.role === 'dev');   /* المطور بيقرأ كل شيء لأن شاشة إعداداته تشتغل، وغير بيكتب بيانات مستشفى */
  const mods = effMods(stObj);
  const off = offColls(mods);
  const out = {};
  const hideMoney = all ? false : !(pages.includes('hr') || pages.includes('payroll'));
  for (const k in stObj) {
    if (off.has(k)) continue;                                   /* موديول مقفول: بياناته غير بتنزل */
    if (!all && !canColl(u, k)) continue;
    let v = stObj[k];
    if (k === 'employees' && Array.isArray(v) && hideMoney) {
      v = v.map(e => { const c = Object.assign({}, e); for (const f of EMP_SECRET) delete c[f]; return c; });
    }
    /* 0.36.247: تكلفة المخزون (سعر الشراء/التكلفة) غير بتنزل على الجهاز لدور غير مالي/مخزني.
       قبل كذلك كانت تصل للكاشير والتمريض والاستقبال في /api/state لأن items من المجموعات الأساسية. */
    if (!all && COST_HIDDEN.has(k) && Array.isArray(v) && !costVisible(u)) {
      v = v.map(it => { const c = Object.assign({}, it); COST_FIELDS.forEach(f => { delete c[f]; }); return c; });
    }
    out[k] = v;
  }
  if (mods) out.cfg = Object.assign({}, stObj.cfg || {}, { mods: mods });
  return out;
}
/* 0.36.134: أقفال السجلات المفتوحة للتعديل (في الذاكرة — بتفك بالحفظ أو الخروج أو 5 دقايق سكون) */
const LOCKS = new Map();
const LOCK_TTL = 5 * 60 * 1000;
function lockGet(k) { const r = LOCKS.get(k); if (!r) return null; if (Date.now() - r.at > LOCK_TTL) { LOCKS.delete(k); return null; } return r; }
const service = makeService({ ROOT: ROOT, DATA: DATA, log: log });

function fullState() {
  const out = {};
  for (const r of st('SELECT coll,id,json FROM rec ORDER BY coll,id').all()) {
    (out[r.coll] = out[r.coll] || []).push(JSON.parse(r.json));
  }
  const cfg = metaGet('cfg'); if (cfg) out.cfg = cfg;
  const govs = metaGet('govs'); if (govs) out.govs = govs;
  const ids = metaGet('_id'); if (ids) out._id = ids;
  return out;
}
const usersCount = () => st('SELECT COUNT(*) n FROM users').get().n;
/* 0.36.93: حساب المطور غير ظاهر في أي قائمة مستخدمين إلا للمطور نفسه */
/* 0.36.216: حساب المطور بيشوف نفسه في القائمة — من غير كذلك كان يدخل وغير لاقي سجله */
const visUsers = (u) => listUsers(false).filter(x => isDev(u) || x.role !== 'dev' || !!(u && x.u === u.u));
/* عدد مستخدمي المستشفى من غير حساب المطور — لأن شاشة أول مرة تفضل تظهر للمدير */
const hospUsersCount = () => st('SELECT COUNT(*) n FROM users WHERE json NOT LIKE ?').get('%"role":"dev"%').n;
/* 0.36.96: حساب المطور يُنفَّذ من شاشة الدخول — من جهاز الخادم نفسه (loopback) وبس، ومرة واحدة */
const devUsersCount = () => st('SELECT COUNT(*) n FROM users WHERE json LIKE ?').get('%"role":"dev"%').n;
const isLoopback = (req) => { try { const a = String((req.socket && req.socket.remoteAddress) || ''); return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'; } catch (e) { return false; } };

/* ---------- المستخدمين ---------- */
const pbk = (pass, salt) => crypto.pbkdf2Sync(String(pass), String(salt), HITER, 32, 'sha256').toString('hex');
const stripUser = u => ({ u: u.u, name: u.name, role: u.role, perm: u.perm || { pages: [], acts: [] }, disabled: !!u.disabled, created: u.created });
const listUsers = (full) => st('SELECT json FROM users ORDER BY u').all().map(r => {
  const u = JSON.parse(r.json);
  return full ? u : stripUser(u);
});

/* ---------- الجلسات ---------- */
const LOGIN_TRIES = new Map();
/* 0.36.136: بوابة المريض — جلسات قصيرة ومحاولات محدودة */
const PORTAL_TOK = new Map();
const PORTAL_TRIES = new Map();
const DEV_LIMIT = 14;
function devList() { try { return st('SELECT * FROM dev_reg ORDER BY last_at DESC').all(); } catch (e) { return []; } }
function devActive() { return devList().filter(d => !d.blocked); }
function adminSingleOn() { return metaGet('adminSingle') === '1'; }
function devTouch(fp, name, ip, u, agent, ignoreLimit) {
  if (!fp) return { ok: true };
  const ex = st('SELECT * FROM dev_reg WHERE fp=?').get(String(fp));
  if (ex) {
    if (ex.blocked) return { ok: false, blocked: true };
    st('UPDATE dev_reg SET last_at=?,ip=?,user=?,name=COALESCE(?,name),agent=COALESCE(?,agent) WHERE fp=?')
      .run(nowISO(), String(ip || ''), String(u || ''), name || null, agent || null, String(fp));
    return { ok: true };
  }
  /* 0.36.216: حساب المطور غير محكوم بحد الـ14 جهاز، وغير يأخذ مكان في القائمة أيضًا */
  if (ignoreLimit) return { ok: true };
  /* 0.36.392: جهاز غايب أكثر من ٧ أيام يتحرر تلقائيًا — كان اإلى ١٤ مصيدة لما جهاز يتعاد تثبيته */
  try {
    const _cut = new Date(Date.now() - 7 * 864e5).toISOString();
    st('DELETE FROM dev_reg WHERE blocked=0 AND last_at < ?').run(_cut);
  } catch (_) { }
  if (devActive().length >= DEV_LIMIT) return { ok: false, limit: true, active: devActive().length };
  st('INSERT INTO dev_reg(fp,name,ip,user,first_at,last_at,blocked,agent) VALUES(?,?,?,?,?,?,0,?)')
    .run(String(fp), String(name || 'جهاز جديد'), String(ip || ''), String(u || ''), nowISO(), nowISO(), String(agent || ''));
  return { ok: true, added: true };
}
function auth(req) {
  const h = String(req.headers['authorization'] || '');
  const t = (h.replace(/^Bearer\s+/i, '') || String(req.headers['x-nh-token'] || '')).trim();
  if (!t) return null;
  const s = st('SELECT u,exp FROM sessions WHERE tok=?').get(t);
  if (!s) return null;
  if (+s.exp < Date.now()) { st('DELETE FROM sessions WHERE tok=?').run(t); return null; }
  /* 0.36.392: جلسة متجددة — أي استخدام يمدد ٣٠ يوم من آخر استخدام، فالموظف ما يتطردش في نص الشغل */
  try { if (+s.exp - Date.now() < (SESSION_DAYS - 1) * 864e5) st('UPDATE sessions SET exp=? WHERE tok=?').run(Date.now() + SESSION_DAYS * 864e5, t); } catch (e) { }
  const row = st('SELECT json FROM users WHERE u=?').get(s.u);
  if (!row) return null;
  const u = JSON.parse(row.json);
  if (u.disabled) return null;
  return { tok: t, u };
}

/* ---------- أدوات HTTP ---------- */
function wantsGzip(res) {
  try { return /\bgzip\b/.test(String((res.req && res.req.headers && res.req.headers['accept-encoding']) || '')); } catch (e) { return false; }
}
function sendBuf(res, code, b) {
  try { if (res && res._nh0) { const _ms = Date.now() - res._nh0; _mrec(res._nhp || '?', _ms); res._nh0 = 0;
    if (_ms > 200 && res._nhp === '/api/save') log('slow save', _ms, 'read=' + (res._pA || 0), 'checks=' + ((res._pB || 0) - (res._pA || 0)), 'write=' + ((res._pC || 0) - (res._pB || 0)), 'tail=' + (_ms - (res._pC || 0))); } } catch (e) { }
  /* 0.36.203: ضغط gzip — القاعدة الكبيرة كانت بتترسل 37 ميجا خام في كل فتح.
     المتصفح بيفكّها لوحده، فالواجهة غير بتتغير. */
  if (b.length > 2048 && wantsGzip(res)) {
    let z = null;
    try { z = zlib.gzipSync(b, { level: 4 }); } catch (e) { z = null; }
    if (z) {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding', 'Content-Length': z.length });
      return res.end(z);
    }
  }
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': b.length });
  return res.end(b);
}
function send(res, code, obj) {
  return sendBuf(res, code, Buffer.from(JSON.stringify(obj)));
}
function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > (limit || 8 * 1024 * 1024)) { req.destroy(); reject(new Error('الملف كبير جدًا')); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
/* 0.442.21: مجلد الصور برّه مجلد البرنامج عشان تحديث البرنامج لا يمسحه */
const IMG_ROOT = process.env.NH_IMG_DIR || path.join(__dirname, '..', 'nahhas-images');
function readBody(req, limit) {
  limit = limit || 24 * 1024 * 1024;
  return new Promise((res, rej) => {
    let n = 0; const ch = [];
    req.on('data', c => { n += c.length; if (n > limit) { rej(Object.assign(new Error('الطلب كبير'), { code: 413 })); req.destroy(); } else ch.push(c); });
    req.on('end', () => { try { res(ch.length ? JSON.parse(Buffer.concat(ch).toString('utf8')) : {}); } catch (e) { rej(Object.assign(new Error('JSON غلط'), { code: 400 })); } });
    req.on('error', rej);
  });
}
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf'
};
/* 0.36.216: ضغط + ETag للملفات الثابتة — app.js 3.4 ميجا كانت بتنزل كاملة كل فتح */
const _GZCACHE = new Map();
function sendFile(res, f, req) {
  fs.readFile(f, (e, buf) => {
    if (e) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('غير موجود'); }
    const ext = path.extname(f).toLowerCase();
    const base = path.basename(f).toLowerCase();
    const noStore = (base === 'index.html' || base === 'version.json' || base === 'sw.js');
    const cache = noStore
      ? 'no-store, must-revalidate'
      : (/\.(woff2?|png|jpe?g|svg|ico|gif)$/.test(ext) ? 'public, max-age=2592000' : 'no-cache');
    let st = null; try { st = fs.statSync(f); } catch (_) { }
    const etag = 'W/"' + (st ? st.size : buf.length).toString(16) + '-' + (st ? Math.floor(st.mtimeMs).toString(16) : '0') + '"';
    const inm = String((req && req.headers && req.headers['if-none-match']) || '');
    if (!noStore && inm && inm === etag) {
      res.writeHead(304, { 'ETag': etag, 'Cache-Control': cache });
      return res.end();
    }
    const gzOk = /\.(js|mjs|css|json|svg|txt|html|webmanifest)$/.test(ext) && buf.length > 2048 &&
      /\bgzip\b/.test(String((req && req.headers && req.headers['accept-encoding']) || ''));
    const hdr = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache, 'ETag': etag, 'Vary': 'Accept-Encoding' };
    if (gzOk) {
      let z = _GZCACHE.get(f);
      if (!z || z.size !== buf.length || z.mtime !== (st ? Math.floor(st.mtimeMs) : 0)) {
        try { z = { buf: zlib.gzipSync(buf, { level: 6 }), size: buf.length, mtime: st ? Math.floor(st.mtimeMs) : 0 }; _GZCACHE.set(f, z); } catch (_) { z = null; }
        if (_GZCACHE.size > 60) { try { _GZCACHE.clear(); } catch (_) { } }
      }
      if (z && z.buf) {
        hdr['Content-Encoding'] = 'gzip';
        hdr['Content-Length'] = z.buf.length;
        res.writeHead(200, hdr);
        return res.end(z.buf);
      }
    }
    hdr['Content-Length'] = buf.length;
    res.writeHead(200, hdr);
    res.end(buf);
  });
}
/* 0.36.88: مانع الإقلاع — الحالة الوحيدة: قاعدة فاضية بعد تحديث وكان فيه بيانات */
/* 0.36.90: المانع يعمل في الحالتين — بعد تحديث، أو فولدر جديد شايف قاعدة تانية فيها بيانات */
function dbWarnScope() {
  if (!DB_WARN) return '';
  return String(DB_WARN.kind || '') + '|' + ((DB_WARN.expected && DB_WARN.expected.rows) || 0)
    + '|' + (((DB_WARN.others || [])[0] || {}).file || '');
}
function dbGuardOn() {
  try {
    /* 0.36.302 (بند ١٦): قاعدة تالفة ولا يوجد نسخة سليمة → لا يوجد حفظ خالص */
    if (typeof CORRUPT_NO_BACKUP !== 'undefined' && CORRUPT_NO_BACKUP) return true;
    if (!DB_WARN) return false;
    const after = DB_WARN.kind === 'after-update';
    const newFolder = DB_WARN.kind === 'empty-db' && (DB_WARN.others || []).length > 0;
    if (!after && !newFolder) return false;
    const ack = metaGet('dbWarnAck');
    if (ack && ack.at && ack.scope === dbWarnScope()) return false;
    return true;
  } catch (e) { return false; }
}
/* 0.36.106: كل عملية إنقاذ بتتسجل بمين وامتى ومن أنهي جهاز */
function reqInfo(req) {
  try {
    const ip = String((req.socket && req.socket.remoteAddress) || '').replace('::ffff:', '');
    const ua = String(req.headers['user-agent'] || '').slice(0, 120);
    return { ip: ip, ua: ua, at: nowISO() };
  } catch (e) { return { ip: '', ua: '', at: nowISO() }; }
}
function escHtml(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function warnPage() {
  if (typeof CORRUPT_NO_BACKUP !== 'undefined' && CORRUPT_NO_BACKUP) {
    return '<!doctype html><html lang=ar dir=rtl><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'
      + '<title>قاعدة البيانات تالفة</title><style>body{font:600 16px/1.9 Cairo,system-ui,Tahoma,Arial,sans-serif;background:#fff5f4;color:#1c2333;margin:0;padding:40px}'
      + '.box{max-width:760px;margin:8vh auto;background:#fff;border:2px solid #B42318;border-radius:14px;padding:28px;box-shadow:0 10px 30px rgba(0,0,0,.08)}'
      + 'h1{color:#B42318;margin:0 0 10px;font-size:22px}code{background:#eef2f9;padding:2px 8px;border-radius:6px;direction:ltr;display:inline-block}'
      + 'ul{margin:10px 0 0;padding-inline-start:22px}li{margin:6px 0}</style></head><body><div class="box">'
      + '<h1>⚠ قاعدة البيانات تالفة ولا يوجد نسخة سليمة</h1>'
      + '<p>الخادم فتح، فقط قاعدة البيانات فيها تلف ومقدرتش ألاقي نسخة احتياطية سليمة أرجع منها. '
      + '<b>الحفظ مقفول</b> إلى أن تختار نسخة — لا يوجد أي بيانات ستُكتب في قاعدة تالفة.</p>'
      + '<ul><li>الملف التالف نُقل جانبًا باسم <code>nahhas.db.bad-…</code> (لم يُحذف).</li>'
      + '<li>اختار نسخة احتياطية من الإعدادات ← النسخ الاحتياطي، أو استعادة ملف من فولدر النسخ.</li>'
      + '<li>لو بحاجة مساعدة، ابعت للمطور آخر سطور من <code>data/log.txt</code>.</li></ul>'
      + '<p style="margin-top:16px"><button onclick="location.reload()" style="background:#B42318;color:#fff;border:0;border-radius:8px;padding:10px 22px;font:inherit;cursor:pointer">حاول تاني</button></p>'
      + '</div></body></html>';
  }
  const w = DB_WARN || {};
  const exp = (w.expected && w.expected.rows) || 0;
  const rows = (w.others || []).map(o =>
    '<tr><td dir=ltr style="padding:6px;border-bottom:1px solid #eee;font-size:12px">' + escHtml(o.file) + '</td>'
    + '<td style="padding:6px;border-bottom:1px solid #eee">' + o.rows + ' سجل</td>'
    + '<td style="padding:6px;border-bottom:1px solid #eee">' + escHtml(String(o.at || '').slice(0, 16).replace('T', ' ')) + '</td>'
    + '<td style="padding:6px;border-bottom:1px solid #eee"><button onclick="useDb(' + JSON.stringify(o.file).replace(/"/g, '&quot;') + ')" style="padding:6px 10px;cursor:pointer">افتح القاعدة هذه</button></td></tr>').join('');
  return '<!doctype html><html lang=ar dir=rtl><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'
    + '<title>تحذير: قاعدة بيانات فاضية</title><style>body{font-family:system-ui,Segoe UI,Tahoma,sans-serif;background:#fff5f5;color:#111;margin:0;padding:24px}'
    + '.box{max-width:900px;margin:auto;background:#fff;border:2px solid #B42318;border-radius:12px;padding:20px}'
    + 'h1{color:#B42318;font-size:20px;margin:0 0 10px}p{line-height:1.7;margin:8px 0}table{width:100%;border-collapse:collapse;margin-top:10px}'
    + 'button{font:inherit;border-radius:8px;border:1px solid #B42318;background:#B42318;color:#fff;padding:8px 14px;cursor:pointer}'
    + 'button.sec{background:#fff;color:#B42318}input{font:inherit;padding:6px;border:1px solid #ccc;border-radius:6px;width:160px}'
    + '.row{margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}.muted{color:#666;font-size:13px}</style></head><body><div class=box>'
    + '<h1>' + (w.kind === 'after-update'
        ? ('⚠ البرنامج فتح قاعدة بيانات فاضية بعد تحديث — كان متوقع ' + exp + ' سجل.')
        : '⚠ البرنامج فتح قاعدة بيانات فاضية — ويوجد فيه قاعدة بيانات تانية فيها بيانات على نفس الجهاز.') + '</h1>'
    + '<p><b>متسجلش أي بيانات هنا.</b> القاعدة الحالية: <span dir=ltr style="font-size:12px">' + escHtml(w.db || DBF) + '</span> — فيها ' + (w.rows || 0) + ' سجل.</p>'
    + ((w.others || []).length
      ? '<p>فيه قواعد بيانات تانية فيها بيانات على الجهاز. اختار واحدة لأن البرنامج يشتغل عليها (يُنفَّذ نسخة أمان من الحالية الأول):</p>'
        + '<table><tr><th style="text-align:right;padding:6px">المسار</th><th style="text-align:right;padding:6px">السجلات</th><th style="text-align:right;padding:6px">آخر تعديل</th><th></th></tr>' + rows + '</table>'
      : '<p>لا يوجد قاعدة بيانات تانية فيها بيانات اتلقيت جانب البرنامج. هات ملف <b>nahhas.db</b> من النسخة الاحتياطية (ذاكرة USB أو <span dir=ltr>data\backups</span>) وحطه في فولدر <span dir=ltr>data</span> والخادم مقفول.</p>')
    + '<div class=row><button class=sec onclick="rollback()">↩ رجوع للنسخة السابقة</button></div>'
    + '<div class=row><input id=cf placeholder="اكتب: متأكد" ><button class=sec onclick="accept()">أنا متأكد إن هذه قاعدة جديدة فعلاً — كمّل</button></div>'
    + '<p class=muted id=msg></p>'
    + '<script>'
    + 'function msg(t){document.getElementById("msg").textContent=t||""}'
    + 'async function post(p,b){const r=await fetch(p,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b||{})});let j={};try{j=await r.json()}catch(e){};return j}'
    + 'async function useDb(f){if(!confirm("هيتم فتح القاعدة هذه:\n"+f+"\n\nنسخة أمان من القاعدة الحالية تُنفَّذ الأول. تكمل؟"))return;msg("بيحوّل…");const j=await post("/api/db/use",{file:f});if(j.ok){location.reload()}else msg(j.error||"فشل")}'
    + 'async function rollback(){if(!confirm("سيتم الرجوع إلى ملفات وبيانات النسخة السابقة. هل تريد المتابعة؟"))return;const w=(prompt("تأكيد نهائي: اكتب كلمة رجوع")||"").trim();if(w!=="رجوع"){msg("يجب أن تكتب كلمة: رجوع");return}msg("جارٍ الرجوع…");const j=await post("/api/db/rollback",{confirm:w});if(j.ok){msg("تم — البرنامج يعيد التشغيل");setTimeout(()=>location.reload(),6000)}else msg(j.error||"فشل")}'
    + 'async function accept(){const v=document.getElementById("cf").value.trim();if(v!=="متأكد"){msg("اكتب كلمة: متأكد");return}const j=await post("/api/db/accept",{word:v});if(j.ok){location.reload()}else msg(j.error||"فشل")}'
    + '</script></div></body></html>';
}
function serveStatic(req, res, u) {
  /* 0.36.391: أي رابط مشفّر غلط (/% أو %zz) كان يرمي URIError ويقتل العملية كلها.
     الآن بيرد 400 والبرنامج يكمل. */
  let p;
  try { p = decodeURIComponent(String(u).split('?')[0]); }
  catch (e) { try { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('رابط غير صالح'); } catch (_) { } return; }
  if (p === '/' || p === '') p = '/index.html';
  if (dbGuardOn() && (p === '/index.html' || /\.html?$/i.test(p) || !path.extname(p))) {
    const b = Buffer.from(warnPage(), 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': b.length });
    return res.end(b);
  }
  const f = path.normalize(path.join(PUB, p));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end('forbidden'); }
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) {
      /* ملف ناقص: لو الطلب صفحة (لا يوجد امتداد) استعادة الواجهة، ولو ملف (js/css/...) استعادة 404 صريح.
         قبل كذلك كنا بنرجّع index.html مكان أي ملف ناقص، فالمتصفح كان يأخذ HTML مكان السكربت
         والبرنامج ما كانش يفتح. */
      if (!path.extname(p)) return sendFile(res, path.join(PUB, 'index.html'));
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end('غير موجود');
    }
    sendFile(res, f, req);
  });
}

/* ---------- أرقام الفواتير: منع التكرار ---------- */
/* ---------- 0.36.379: حراس الأمان والترقيم (بيستخدمها الـAPI والفحص الذاتي) ---------- */
/* الاستعادة: المدير أو المطور — وقت العطل المطور غير موجود، والمدير يجب أن يقدر يرجع بنسخة */
function canRestore(u) { try { return !!(u && isDev(u)); } catch (e) { return false; } }

/* مسارات البرنامج والقاعدة للمطور فقط */
function whoamiFor(a, dbVer) {
  const dev = !!(a && isDev(a.u));
  const o = { app: 'nahhas-server', product: 'nahhas', ok: true, ver: APP_VER, port: PORT0, at: nowISO() };
  if (dev) { o.path = ROOT; o.data = DATA; o.dbVer = dbVer; }
  return o;
}

/* حالة الخادم: مسار قاعدة البيانات وحالتها التفصيلية للمطور فقط */
function statusFor(u) {
  const dev = !!(u && isDev(u));
  const o = {
    ok: true, ver: APP_VER, version: getVer(), user: u && u.u, role: u && u.role,
    users: usersCount(),
    invoices: st("SELECT COUNT(*) n FROM rec WHERE coll='invoices'").get().n,
    patients: st("SELECT COUNT(*) n FROM rec WHERE coll='patients'").get().n,
    backupAt: metaGet('backupAt') || null,
    size: (function () { try { return (fs.statSync(DBF).size / 1048576).toFixed(1) + ' MB'; } catch (e) { return ''; } })(),
    /* 0.36.392: مساحة القرص الحرة + حالة قاعدة البيانات — تحذير قبل ما القرص يتملى */
    diskFreeMB: (function () { try { const st2 = fs.statfsSync(DATA); return Math.round(st2.bfree * st2.bsize / 1048576); } catch (e) { return null; } })(),
    dbZeroRecovered: ZERO_DB_RECOVERED,
    dbZeroWarn: ZERO_DB_WARN
  };
  if (dev) {
    o.db = DBF;
    o.dbHealth = DB_HEALTH || metaGet('dbHealth') || null;
  } else {
    const h = DB_HEALTH || metaGet('dbHealth') || null;
    o.dbHealth = h ? { ok: !!h.ok, at: h.at || '' } : null;
  }
  return o;
}

/* رقم الفاتورة التالي — نفس قاعدة العميل: أكبر INV-n موجود + 1، ولا يتكرر مع رقم محجوز */
function nextInvoiceNo() {
  let mx = 0;
  try {
    for (const r of st("SELECT json FROM rec WHERE coll='invoices'").all()) {
      let o = {}; try { o = JSON.parse(r.json); } catch (_) { }
      const t = String(o && o.no == null ? '' : o.no).trim();
      const m = /INV-(\d+)/i.exec(t) || /^(\d+)$/.exec(t);
      if (m) mx = Math.max(mx, +m[1]);
    }
    const c = +((metaGet('cfg') || {}).invno) || 0;
    if (c > mx) mx = c;
  } catch (e) { }
  for (let n = mx + 1, i = 0; i < 2000; i++, n++) {
    const no = 'INV-' + n;
    let hit = null;
    try { hit = st('SELECT id FROM docnum WHERE coll=? AND no=?').get('invoices', no); } catch (e) { }
    if (!hit) return no;
  }
  return 'INV-' + Date.now();
}

/* الفحص الذاتي للخادم — بنود دائمة تغطي: بصمة التحديث، ترقيم الفواتير، صلاحية الاستعادة، تسريب المسارات */
function serverSelfCheck() {
  const secs = [];
  /* ١) التحديث: بصمة معلنة إجبارية (delta والكامل) */
  const b1 = [];
  try {
    const noDig = updater.deltaOf({ assets: [{ name: 'El-Nahas-Server-9.9.9-delta.zip', size: 10, browser_download_url: 'http://x/y.zip' }] }, '9.9.9');
    if (noDig) b1.push('delta بلا بصمة مقبول — يجب رفضه');
    const withDig = updater.deltaOf({ assets: [{ name: 'El-Nahas-Server-9.9.9-delta.zip', size: 10, browser_download_url: 'http://x/y.zip', digest: 'sha256:' + 'a'.repeat(64) }] }, '9.9.9');
    if (!withDig || !withDig.digest) b1.push('delta ببصمة صحيحة غير مقبول');
  } catch (e) { b1.push('تعذر فحص بصمة التحديث: ' + e.message); }
  secs.push({ n: '١) بصمة التحديث إجبارية', ok: !b1.length,
    lines: ['القاعدة: لا تنزيل ولا تركيب من غير بصمة معلنة — الـdelta والكامل بنفس القاعدة',
            'المخالفات: ' + b1.length].concat(b1) });
  /* ٢) ترقيم الفواتير من الخادم */
  const b2 = [];
  try {
    const seen = new Map();
    for (const r of st("SELECT id,json FROM rec WHERE coll='invoices'").all()) {
      let o = {}; try { o = JSON.parse(r.json); } catch (_) { }
      if (o.deleted) continue;
      const no = String(o.no == null ? '' : o.no).trim();
      if (!no) { b2.push('فاتورة رقم ' + r.id + ' بلا رقم'); continue; }
      if (seen.has(no)) b2.push('رقم مكرر ' + no + ' — السجل ' + seen.get(no) + ' والسجل ' + r.id);
      else seen.set(no, r.id);
    }
    const probe = nextInvoiceNo();
    if (!/^INV-\d+$/.test(probe)) b2.push('الرقم المقترح ليس بصيغة INV-n: ' + probe);
    if (seen.has(probe)) b2.push('الرقم المقترح مستخدم بالفعل: ' + probe);
  } catch (e) { b2.push('تعذر فحص الترقيم: ' + e.message); }
  secs.push({ n: '٢) رقم الفاتورة من الخادم', ok: !b2.length,
    lines: ['القاعدة: لا فاتورة بلا رقم، ولا رقمان متساويان — الخادم يعيّن الرقم التالي وقت الحفظ',
            'المخالفات: ' + b2.length].concat(b2.slice(0, 6)) });
  /* ٣) صلاحية الاستعادة */
  const b3 = [];
  if (canRestore({ role: 'admin' })) b3.push('المدير يستطيع الاستعادة العادية — المطلوب للمطور فقط');
  if (!canRestore({ role: 'dev' })) b3.push('المطور لا يستطيع الاستعادة');
  if (canRestore({ role: 'cashier' })) b3.push('الكاشير يستطيع الاستعادة');
  if (canRestore(null)) b3.push('الاستعادة متاحة من غير دخول');
  secs.push({ n: '٣) صلاحية الاستعادة', ok: !b3.length,
    lines: ['القاعدة: المدير والمطور يستعيدان، والباقي مرفوض', 'المخالفات: ' + b3.length].concat(b3) });
  /* ٤) عدم تسريب المسارات */
  const b4 = [];
  try {
    const anon = whoamiFor(null, 0);
    if (anon.path || anon.data) b4.push('/api/whoami يسرّب المسارات من غير دخول');
    const stA = statusFor({ u: 'm', role: 'admin' });
    if (stA.db) b4.push('/api/status يسرّب مسار القاعدة للمدير');
    const dev = whoamiFor({ u: { u: 'mm', role: 'dev' } }, 0);
    if (!dev.path || !dev.data) b4.push('/api/whoami لا يعطي المسارات للمطور');
    const stD = statusFor({ u: 'mm', role: 'dev' });
    if (!stD.db) b4.push('/api/status لا يعطي المسار للمطور');
  } catch (e) { b4.push('تعذر فحص المسارات: ' + e.message); }
  secs.push({ n: '٤) لا تسريب للمسارات', ok: !b4.length,
    lines: ['القاعدة: مسار البرنامج وقاعدة البيانات للمطور فقط، ولا يظهران من غير دخول',
            'المخالفات: ' + b4.length].concat(b4) });
  /* ٥) رسالة فشل التحديث تفرّق بين الأسباب (0.36.379) */
  const b5 = [];
  try {
    const ui = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8');
    [['net', 'لا يوجد اتصال'], ['noRelease', 'لا إصدار بالتاج المتوقع'], ['download', 'فشل التنزيل']].forEach(function (pr) {
      if (ui.indexOf("_code==='" + pr[0] + "'") < 0) b5.push('الواجهة لا تفرّق حالة ' + pr[0] + ' (' + pr[1] + ')');
    });
    const upSrc = fs.readFileSync(path.join(ROOT, 'updater.js'), 'utf8');
    if (upSrc.indexOf("er.code = 'net'") < 0) b5.push('الـupdater لا يصنّف فشل الاتصال');
    if (upSrc.indexOf("er.code = 'noRelease'") < 0) b5.push('الـupdater لا يصنّف غياب الإصدار');
    if (upSrc.indexOf("code: 'notStable'") < 0) b5.push('الـupdater لا يصنّف الإصدار غير المعتمد');
  } catch (e) { b5.push('تعذر فحص رسائل التحديث: ' + e.message); }
  secs.push({ n: '٥) رسالة فشل التحديث تفرّق بين الأسباب', ok: !b5.length,
    lines: ['القاعدة: انقطاع الاتصال · لا إصدار بالتاج المتوقع · إصدار غير معتمد · فشل التنزيل — لكل حالة رسالة مختلفة، وليست رسالة إنترنت عامة',
            'المخالفات: ' + b5.length].concat(b5) });
  /* ٦) النسخ على السحابة: المشروع قابل للتغيير، وغير الصحيحة بيرجّع رسالة مفهومة (0.36.381) */
  const b6 = [];
  try {
    const cs = cloud.status();
    if (typeof cs.pid !== 'string' || !cs.pid) b6.push('لا يوجد مشروع Firebase محدد');
    if (!('custom' in cs)) b6.push('الحالة ما بتقولش إذا كان المشروع مخصص ولا افتراضي');
    const csrc0 = fs.readFileSync(path.join(ROOT, 'cloud.js'), 'utf8');
    /* 0.36.411: الفحص كان بيقرأ التعليقات كأنها كود، فكان بيفشل بسبب تعليق يشرح إن المشروع القديم أُزيل.
       بنشيل التعليقات الأول ثم نفحص الكود الفعلي. */
    const csrc = csrc0.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (csrc.indexOf('nahas-hospital-9ca60') < 0) b6.push('الافتراضي لمشروع النسخ السحابي ليس مشروع المستشفى (nahas-hospital-9ca60)');
    if (/salesflow/i.test(csrc)) b6.push('كود السحابة ما زال فيه أثر لمشروع SalesFlow القديم');
    if (csrc.indexOf('قواعد Firestore رافضة') < 0) b6.push('رسالة رفض القواعد غير واضحة');
    if (csrc.indexOf('مفتاح المشروع غلط') < 0) b6.push('رسالة مفتاح المشروع غير واضحة');
    if (!/api\/cloud\/use-prev/.test(csrc)) b6.push('لا يوجد مسار للرجوع لمشروع سابق');
    if (csrc.indexOf("' [' + code + ']'") < 0) b6.push('الرسائل لا تحمل كود فايربيز الخام');
    if (csrc.indexOf('/api/cloud/diag') < 0) b6.push('لا توجد نقطة تشخيص للسحابة');
    /* 0.36.383: كل قيمة محفوظة يجب أن تظهر في الشاشة — ممنوع خانة فاضية وفيها محفوظ */
    if (typeof cs.emailSet !== 'boolean' || typeof cs.phraseSet !== 'boolean' || typeof cs.passSet !== 'boolean') b6.push('الحالة لا تعرض وجود القيم المحفوظة');
    if (cs.keySet && !cs.keyTail) b6.push('المفتاح مضبوط لكن الشاشة لا تعرض آخره');
    const netSrc = fs.readFileSync(path.join(ROOT, 'public', 'net.js'), 'utf8');
    if (netSrc.indexOf('ملخص الإعداد المحفوظ') < 0) b6.push('الشاشة لا تعرض ملخص الإعداد المحفوظ');
    if (netSrc.indexOf('cloudClear') < 0) b6.push('لا يوجد زر مسح لكل قيمة');
    /* 0.36.383: الرفع اليدوي ما يترفضش لأن الرفع الليلي متوقف */
    if (csrc.indexOf('async function upload(manual)') < 0) b6.push('الرفع اليدوي مربوط بحالة الرفع الليلي');
    if (csrc.indexOf('await upload(true)') < 0) b6.push('نقطة الرفع اليدوي لا تمرر manual=true');
    try {
      const cf = path.join(DATA, 'cloud.json');
      if (fs.existsSync(cf)) {
        const j = JSON.parse(fs.readFileSync(cf, 'utf8'));
        if (j.email && !cs.emailSet) b6.push('الإيميل محفوظ في الملف والشاشة تقول غير مضبوط');
        if ((j.key || j.keyEnc) && !cs.keySet) b6.push('المفتاح محفوظ في الملف والشاشة تقول غير مضبوط');
        if ((j.phrase || j.phraseEnc) && !cs.phraseSet) b6.push('كلمة التشفير محفوظة في الملف والشاشة تقول غير مضبوطة');
        if ((j.pass || j.passEnc) && !cs.passSet) b6.push('كلمة السر محفوظة في الملف والشاشة تقول غير مضبوطة');
      }
    } catch (e) { b6.push('تعذر فحص ملف الإعدادات: ' + e.message); }
  } catch (e) { b6.push('تعذر فحص السحابة: ' + e.message); }
  secs.push({ n: '٦) النسخ على السحابة', ok: !b6.length,
    lines: ['القاعدة: المشروع قابل للتغيير (Project ID + Web API key) · الفاضي = الافتراضي فما تتكسرش نسخة قديمة · رفض القواعد والمفتاح غير الصحيحة لهم رسالة مفهومة · فيه رجوع للمشروع السابق',
            'المخالفات: ' + b6.length].concat(b6) });
  const bad = secs.filter(x => !x.ok).length;
  /* ٩) الطلبات غير الصحيحة ما تقتلش الخادم (0.36.391) */
  const b9 = [];
  try {
    if (process.listenerCount('uncaughtException') < 1) b9.push('لا يوجد حارس uncaughtException');
    if (process.listenerCount('unhandledRejection') < 1) b9.push('لا يوجد حارس unhandledRejection');
    try { new URL('//', 'http://x'); b9.push('new URL("//") لم يرمِ — الاختبار لا يمثل الحالة'); } catch (_) { }
    let _bad = false;
    try { decodeURIComponent('/%'); } catch (_) { _bad = true; }
    if (!_bad) b9.push('decodeURIComponent("/%") لم يرمِ — الاختبار لا يمثل الحالة');
  } catch (e) { b9.push('تعذر فحص الحراس: ' + e.message); }
  secs.push({ n: '٩) الطلبات غير الصحيحة لا تقتل الخادم', ok: !b9.length,
    lines: ['القاعدة: رابط غلط (// أو /% أو %zz) يرد 400 ويُسجَّل، والخادم يكمل — أي سكانر على الشبكة لا يوقف المستشفى',
      'المخالفات: ' + b9.length].concat(b9.slice(0, 5)) });
  return { ok: !bad, bad: bad, ver: APP_VER, at: nowISO(), secs: secs };
}

function fixInvoiceNumbers() {
  /* 0.36.409: كشف التكرار بـSQL (json_extract) بدل تحليل كل صفوف الفواتير في JS.
     الأرقام الرقمية فقط تُصحَّح — أرقام INV-2026-0001 تُترك كما هي. */
  let dups = [];
  try {
    dups = st("SELECT json_extract(json,'$.no') AS no, COUNT(*) c FROM rec WHERE coll='invoices' " +
      "AND json_extract(json,'$.no') GLOB '[0-9]*' GROUP BY no HAVING c > 1").all();
  } catch (e) { return []; }
  if (!dups.length) return [];
  let maxNo = 0;
  try { maxNo = +st("SELECT MAX(CAST(json_extract(json,'$.no') AS INTEGER)) m FROM rec WHERE coll='invoices' AND json_extract(json,'$.no') GLOB '[0-9]*'").get().m || 0; } catch (e) { maxNo = 0; }
  const fixed = [];
  const sel = st("SELECT id,json FROM rec WHERE coll='invoices' AND json_extract(json,'$.no')=? ORDER BY id");
  const upd = st("UPDATE rec SET json=? WHERE coll='invoices' AND id=?");
  for (const d of dups) {
    const rows = sel.all(String(d.no));
    for (let i = 1; i < rows.length; i++) {
      let o = null; try { o = JSON.parse(rows[i].json); } catch (e) { continue; }
      maxNo++;
      o.no = String(maxNo);
      upd.run(JSON.stringify(o), rows[i].id);
      fixed.push({ id: rows[i].id, no: o.no });
    }
  }
  return fixed;
}

/* ---------- API ---------- */
/* 0.36.203: كاش حالة الخادم — بناء الحالة كلها (260 ألف سجل) في كل فتح كان يعمل 1.6 ث
   لكل جهاز وبيتصفّ لما أكثر من جهاز يفتح مع بعض. الكاش يُزال مع أي كتابة (rev). */
let STATE_REV = 1;
let SCACHE = null;          /* { rev, lanKey, plain: Buffer, gz: Buffer|null } */
/* 0.36.203: كاش لكل مستخدم + طابور بناء واحد في المرة.
   السبب: بناء الحالة ككائنات JS لـ331 ألف سجل يأخذ ~500 ميجا، فخادم بـ2 جيجا كان بيتقتل
   لما 14 جهاز يفتحوا مع بعض. الآن بنبني النص من صفوف SQLite مباشرة ونضغطه مباشرة،
   فمفيش كائنات JS خالص، وبنحتفظ بالمضغوط فقط. */
const SCACHE_MAP = new Map();      /* key -> { rev, lanKey, gz } */
const S_BUILD = new Map();         /* key -> Promise (طابور البناء) */
let S_BUILD_CHAIN = Promise.resolve();
function stateBust() { STATE_REV++; SCACHE = null; SCACHE_MAP.clear(); S_BUILD.clear(); }
/* 0.36.409: كاش الحالة بالأجزاء — كل مجموعة تتضغط لوحدها، والحفظة تعيد بناء المجموعات التي تغيّرت فقط.
   الأجزاء المضغوطة تُلصق كما هي (gzip بيقبل أعضاء متتالية) فالتسليم نسخ ذاكرة مش بناء من الأول. */
const COLL_VER = new Map();
let ALL_VER = 0;
function bumpColls(colls) {
  if (!colls || !colls.length) { ALL_VER++; COLL_VER.clear(); return; }
  for (const c of colls) COLL_VER.set(String(c), (COLL_VER.get(String(c)) || 0) + 1);
}
const PART_CACHE = new Map();   /* userKey -> { order, parts: Map(coll -> {v, buf}) } */

async function buildStateJsonStream(u, write) {
  const pages = userPages(u);
  const all = pages === null || (u && u.role === 'dev');
  const _cfg = metaGet('cfg') || {};
  const mods = effMods(_cfg);
  const off = offColls(mods);
  const hideMoney = all ? false : !(pages.includes('hr') || pages.includes('payroll'));
  const cols = st('SELECT DISTINCT coll FROM rec ORDER BY coll').all().map(r => String(r.coll));
  const wr = isAdmin(u) ? null : Object.keys(COLL_PAGES).filter(c => canColl(u, c)).concat(canColl(u, 'audit') ? ['audit'] : []);
  write('{"ok":true,"version":' + JSON.stringify(getVer()) + ',"state":{');
  let first = true;
  const _metaGovs = metaGet('govs'), _metaIds = metaGet('_id');
  for (const c of cols) {
    if (off.has(c)) continue;
    if (!all && !canColl(u, c)) continue;
    /* مفاتيح الميتا (govs/_id) تُكتب في الآخر وبتغلب — فمنكتبهاش مرتين في نفس الـJSON */
    if ((c === 'govs' && _metaGovs) || (c === '_id' && _metaIds)) continue;
    if (!first) write(','); first = false;
    write(JSON.stringify(c) + ':[');
    const rows = st('SELECT json FROM rec WHERE coll=? ORDER BY id').all(c);
    let f2 = true, _n = 0;
    const _hideCost = !all && COST_HIDDEN.has(c) && !costVisible(u);
    for (const r of rows) {
      let j = r.json;
      if (c === 'employees' && hideMoney) { try { const o = JSON.parse(j); for (const f of EMP_SECRET) delete o[f]; j = JSON.stringify(o); } catch (e) { } }
      /* 0.36.247: نفس فلتر تكلفة المخزون في مسار الحالة المتدفّق (هو المسار التي بيستخدمه العميل) */
      if (_hideCost) { try { const o = JSON.parse(j); COST_FIELDS.forEach(f => { delete o[f]; }); j = JSON.stringify(o); } catch (e) { } }
      if (!f2) write(','); f2 = false;
      write(j);
      /* 0.36.203: بنسلّم الـevent loop كل 2000 سجل — بناء 116 ميجا مرة واحدة كان يُغلق الخادم 7.8 ث */
      if ((++_n % 2000) === 0 && !process.env.NH_NOBATCH) await new Promise(r => setImmediate(r));
    }
    write(']');
    await new Promise(r => setImmediate(r));
  }
  /* 0.36.411: نفس إصلاح الفاصلة الأولى في المسار المتدفّق — قاعدة فاضية أو دور بلا مجموعات
     كان يطلع `{"state":{,"cfg":...}` = JSON غير صالح. */
  if (_cfg && Object.keys(_cfg).length) { if (!first) write(','); first = false; write(JSON.stringify('cfg') + ':' + JSON.stringify(mods ? Object.assign({}, _cfg, { mods: mods }) : _cfg)); }
  const _govs = metaGet('govs'); if (_govs) { if (!first) write(','); first = false; write(JSON.stringify('govs') + ':' + JSON.stringify(_govs)); }
  const _ids = metaGet('_id'); if (_ids) { if (!first) write(','); first = false; write(JSON.stringify('_id') + ':' + JSON.stringify(_ids)); }
  let _rev = 0; try { _rev = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0; } catch (e) { }
  write('},"rev":' + _rev + ',"lan":' + JSON.stringify(lanAddresses()) + ',"port":' + ((server.address() || {}).port || PORT0) + ',"writable":' + JSON.stringify(wr) + '}');
}
function buildStateGz(u) {
  return new Promise((resolve, reject) => {
    const gz = zlib.createGzip({ level: 4 });
    const out = [];
    gz.on('data', c => out.push(c));
    gz.on('end', () => resolve(Buffer.concat(out)));
    gz.on('error', reject);
    try { buildStateJsonStream(u, str => gz.write(str)).then(() => gz.end()).catch(reject); }
    catch (e) { try { gz.end(); } catch (x) { } reject(e); }
  });
}
/* 0.36.409: نص مجموعة واحدة كما يراه هذا المستخدم */
function collText(u, c, hideMoney) {
  const rows = st('SELECT json FROM rec WHERE coll=? ORDER BY id').all(c);
  const _hideCost = !(userPages(u) === null || (u && u.role === 'dev')) && COST_HIDDEN.has(c) && !costVisible(u);
  const out = [];
  for (const r of rows) {
    let j = r.json;
    if (c === 'employees' && hideMoney) { try { const o = JSON.parse(j); for (const f of EMP_SECRET) delete o[f]; j = JSON.stringify(o); } catch (e) { } }
    if (_hideCost) { try { const o = JSON.parse(j); COST_FIELDS.forEach(f => { delete o[f]; }); j = JSON.stringify(o); } catch (e) { } }
    out.push(j);
  }
  return out.join(',');
}
async function getStateGz(u) {
  const key = String((u && u.u) || '') + '|' + String((u && u.role) || '');
  const pages = userPages(u);
  const all = pages === null || (u && u.role === 'dev');
  const _cfg = metaGet('cfg') || {};
  const off = offColls(effMods(_cfg));
  const hideMoney = all ? false : !(pages.includes('hr') || pages.includes('payroll'));
  const cols = st('SELECT DISTINCT coll FROM rec ORDER BY coll').all().map(r => String(r.coll))
    .filter(c => !off.has(c) && (all || canColl(u, c)) && !(c === 'govs' && metaGet('govs')) && !(c === '_id' && metaGet('_id')));
  let ent = PART_CACHE.get(key);
  if (!ent || ent.order !== cols.join(',')) { ent = { order: cols.join(','), parts: new Map() }; PART_CACHE.set(key, ent); }
  /* 0.36.411: الضغط مرة واحدة على الرد كله. قبل كذلك كان كل جزء gzip لوحده، والمتصفح
     بيقرأ أول عضو gzip فقط — فكان يصل أول مجموعة والـJSON يبقى مقطوع/غير صالح. */
  const _ck = key + '|' + STATE_REV;
  const _hit = SCACHE_MAP.get(_ck); if (_hit && _hit.rev === STATE_REV) return _hit.gz;
  const bufs = [];
  bufs.push(Buffer.from('{"ok":true,"version":' + JSON.stringify(getVer()) + ',"state":{', 'utf8'));
  /* 0.36.411: الفاصلة بقت جزءًا من التجميع مش من الجزء المخزّن.
     قبل كذلك كانت الفاصلة الأولى محفوظة داخل الجزء المخزّن؛ فلو المستخدم ما عندهوش ولا مجموعة
     (دور ضيق الصلاحيات) كان الرد يطلع `{"state":{,"cfg":...}` — JSON غير صالح والشاشة تفضل فاضية. */
  const _sep = () => bufs.push(Buffer.from(',', 'utf8'));
  let first = true;
  for (const c of cols) {
    const v = ALL_VER + '|' + (COLL_VER.get(c) || 0);
    let pc = ent.parts.get(c);
    if (!pc || pc.v !== v) { pc = { v: v, buf: Buffer.from(JSON.stringify(c) + ':[' + collText(u, c, hideMoney) + ']', 'utf8') }; ent.parts.set(c, pc); }
    if (!first) _sep();
    bufs.push(pc.buf);
    first = false;
  }
  if (_cfg && Object.keys(_cfg).length) { if (!first) _sep(); first = false; bufs.push(Buffer.from(JSON.stringify('cfg') + ':' + JSON.stringify(Object.assign({}, _cfg, { mods: effMods(_cfg) })), 'utf8')); }
  const _govs = metaGet('govs'); if (_govs) { if (!first) _sep(); first = false; bufs.push(Buffer.from(JSON.stringify('govs') + ':' + JSON.stringify(_govs), 'utf8')); }
  const _ids = metaGet('_id'); if (_ids) { if (!first) _sep(); first = false; bufs.push(Buffer.from(JSON.stringify('_id') + ':' + JSON.stringify(_ids), 'utf8')); }
  let _rev = 0; try { _rev = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0; } catch (e) { }
  const wr = isAdmin(u) ? null : Object.keys(COLL_PAGES).filter(c => canColl(u, c)).concat(canColl(u, 'audit') ? ['audit'] : []);
  bufs.push(Buffer.from('},"rev":' + _rev + ',"lan":' + JSON.stringify(lanAddresses()) + ',"port":' + ((server.address() || {}).port || PORT0) + ',"writable":' + JSON.stringify(wr) + '}', 'utf8'));
  const gz = zlib.gzipSync(Buffer.concat(bufs), { level: 4 });
  SCACHE_MAP.set(_ck, { rev: STATE_REV, gz: gz });
  return gz;
}
async function getStateGzLegacy(u) {
  const key = String((u && u.u) || '') + '|' + String((u && u.role) || '');
  const hit = SCACHE_MAP.get(key);
  if (hit && hit.rev === STATE_REV) return hit.gz;
  if (S_BUILD.has(key)) return await S_BUILD.get(key);
  const p = (async () => {
    /* طابور: بناء واحد في المرة لأن الذاكرة ما تتضاعفش */
    const run = S_BUILD_CHAIN.then(async () => {
      const cur = SCACHE_MAP.get(key);
      if (cur && cur.rev === STATE_REV) return cur.gz;
      const gz = await buildStateGz(u);
      SCACHE_MAP.set(key, { rev: STATE_REV, gz: gz });
      /* لا يوجد أكثر من 4 مستخدمين في الكاش — كل واحد ~14 ميجا */
      while (SCACHE_MAP.size > 4) { const k0 = SCACHE_MAP.keys().next().value; SCACHE_MAP.delete(k0); }
      return gz;
    });
    S_BUILD_CHAIN = run.catch(() => { });
    return run;
  })();
  S_BUILD.set(key, p);
  try { return await p; } finally { S_BUILD.delete(key); }
}

/* 0.36.203: قياس زمن الخادم نفسه (غير زمن الشبكة/العميل) — لأن نقيس من غير ما جهاز الاختبار يلوّث النتيجة */
const METRICS = new Map();
function _mrec(path, ms) {
  if (ms < 0) return;
  let a = METRICS.get(path); if (!a) { a = []; METRICS.set(path, a); }
  if (a.length < 5000) a.push(ms);
}
function _mstat() {
  const out = {};
  METRICS.forEach((a, k) => {
    const b = a.slice().sort((x, y) => x - y);
    out[k] = { n: b.length, p50: b[Math.floor(b.length * 0.5)] || 0, p95: b[Math.floor(b.length * 0.95)] || 0, max: b[b.length - 1] || 0 };
  });
  return out;
}

/* 0.36.409: فروق الحالة من رقم معيّن — تُستخدم في المزامنة وفي النسخ السحابي (نفس المصدر) */
function stateDeltaSince(since) {
  const rev = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0;
  const MAXOPS = 20000;
  if (!since || since <= 0 || since > rev) return { full: true, rev: rev };
  const n = +st('SELECT COUNT(*) n FROM rec WHERE chg>?').get(since).n || 0;
  if (n > MAXOPS) return { full: true, rev: rev, big: n };
  const ops = {}, del = {};
  for (const r of st('SELECT coll,json FROM rec WHERE chg>? ORDER BY chg').all(since)) {
    (ops[r.coll] = ops[r.coll] || []).push(JSON.parse(r.json));
  }
  for (const r of st('SELECT coll,id FROM rec_del WHERE chg>?').all(since)) {
    (del[r.coll] = del[r.coll] || []).push(+r.id);
  }
  return { full: false, rev: rev, since: since, ops: ops, del: del, n: n };
}

let LAST_REQ_AT = Date.now();
async function handleApi(req, res, url) {
  LAST_REQ_AT = Date.now();
  const p = url.pathname;
  const m = req.method.toUpperCase();
  res._nh0 = Date.now(); res._nhp = p;
  /* 0.36.203: أي كتابة (POST/PUT/DELETE) بتلغي كاش الحالة — القاعدة تغيّرت */
  /* 0.36.409: الحفظة تعيد بناء مجموعاتها فقط — غير الحفظة تلغي كل الأجزاء */
  if (m !== 'GET' && m !== 'HEAD') { stateBust(); if (p !== '/api/save') bumpColls(null); }

  /* 0.36.191: الموقع العام + الحجز — قبل تسجيل الدخول (زوار من خارج) */
  if (p.startsWith('/api/public/') || p.startsWith('/api/site/')) {
    if (await sitePub.handle(req, res, url)) return;
  }

  if (dbGuardOn() && p === '/api/save') {
    return send(res, 503, { ok: false, error: 'db-guard', msg: 'البرنامج واقف: قاعدة بيانات فاضية بعد تحديث — افتح الشاشة الرئيسية واختار القاعدة الصح' });
  }
  /* 0.36.209: فحص سريع للخادم — تستخدمه status.bat و«اختبر-التشغيل-التلقائي» (من غير تسجيل دخول) */
  if (p === '/api/ping') return send(res, 200, { ok: true, ver: APP_VER, at: nowISO(), boot: BOOT_ID, up: Math.round(process.uptime()) });
  /* 0.36.210: هوية النسخة — لأن أي نسخة تانية على الجهاز تعرف مسارها وإصدار قاعدة بياناتها */
  if (p === '/api/whoami') { let _dbv = 0; try { _dbv = getVer() } catch (e) {}
    /* 0.36.379: مسارات البرنامج وقاعدة البيانات للمطور فقط — كانت بتطلع لأي حد من غير دخول */
    return send(res, 200, whoamiFor(auth(req), _dbv)); }
  if (p === '/api/db/info') {
    /* 0.36.123: تفاصيل القاعدة للمدير فقط — غير كذلك بنقول فقط هل فيه مشكلة */
    const _a = auth(req);
    if(_a && isAdmin(_a.u)) return send(res, 200, { ok: true, guard: dbGuardOn(), warn: DB_WARN });
    return send(res, 200, { ok: true, guard: dbGuardOn(), warn: DB_WARN ? { kind: (DB_WARN.kind || '') } : undefined });
  }
  if (p === '/api/hello') {
    /* 0.36.146: تفاصيل القاعدة (مسارات/أحجام) للأدمن أو من نفس جهاز الخادم وقت أول تشغيل فقط */
    const _ha = auth(req);
    const _nousers = hospUsersCount() === 0;
    const _canSee = (_ha && isAdmin(_ha.u)) || (_nousers && isLoopback(req));
    const _w = DB_WARN ? (_canSee ? DB_WARN : { kind: (DB_WARN.kind || 'db'), msg: 'قاعدة البيانات غير جاهزة — اتصل بالمدير' }) : null;
    return send(res, 200, { app: 'nahhas-server', ver: APP_VER, setup: _nousers, users: hospUsersCount(), devSetup: (isLoopback(req) && devUsersCount() === 0), dbWarn: _w, dbLocked: !!DB_WARN, time: nowISO() });
  }

  /* 0.36.96: إنشاء حساب المطور من الواجهة — loopback فقط، ومرة واحدة في العمر */
  if (p === '/api/dev/init' && m === 'POST') {
    if (!isLoopback(req)) return send(res, 403, { ok: false, error: 'إنشاء حساب المطور من جهاز الخادم نفسه فقط' });
    if (devUsersCount() > 0) return send(res, 409, { ok: false, error: 'حساب المطور موجود بالفعل — سجّل دخول باسم gama' });
    const b = await readBody(req);
    const pw = String(b.p || '');
    if (pw.length < 8) return send(res, 400, { ok: false, error: 'الباسورد 8 حروف/أرقام على الأقل' });
    const salt = crypto.randomBytes(16).toString('hex');
    const rec = { u: 'gama', name: 'GAMA SOLUTIONS', role: 'dev', salt: salt, hash: pbk(pw, salt), disabled: false, perm: { pages: ['devset'], acts: [] }, created: nowISO() };
    st('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run('gama', JSON.stringify(rec));
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'gama', 'devInit', 'dev account created from UI (loopback)'); } catch (_) {}
    log('dev account created from UI');
    return send(res, 200, { ok: true, u: 'gama' });
  }

  /* 0.36.318: تغيير كلمة السر من داخل البرنامج — أي حساب بيغيّر باسورده بعد ما يكتب القديم */
  if (p === '/api/pass' && m === 'POST') {
    const a0 = auth(req);
    if (!a0 || !a0.u || a0.u.u === 'setup') return send(res, 401, { ok: false, msg: 'سجّل الدخول أولًا' });
    const b = await readBody(req);
    const oldp = String(b.old || ''), np = String(b.new || '');
    if (np.length < 8) return send(res, 200, { ok: false, msg: 'كلمة السر الجديدة 8 حروف/أرقام على الأقل' });
    const row = st('SELECT json FROM users WHERE u=?').get(a0.u.u);
    if (!row) return send(res, 200, { ok: false, msg: 'الحساب غير موجود' });
    const rec = JSON.parse(row.json);
    if (!rec.salt || !rec.hash || pbk(oldp, rec.salt) !== String(rec.hash)) return send(res, 200, { ok: false, msg: 'كلمة السر الحالية غلط' });
    const salt2 = crypto.randomBytes(16).toString('hex');
    rec.salt = salt2; rec.hash = pbk(np, salt2); delete rec.mustChange; rec.passAt = nowISO();
    st('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run(rec.u, JSON.stringify(rec));
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), rec.u, 'passChange', 'تغيير كلمة السر من داخل البرنامج'); } catch (_) {}
    log('password changed by ' + rec.u);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/login' && m === 'POST') {
    const ip = (req.socket.remoteAddress || '') + '';
    /* 0.36.203: الحماية من التخمين بقت على المحاولات **الفاشلة** لكل (مستخدم + جهاز)،
       غير على كل الدخول لكل IP. قبل كذلك 14 جهاز يدخلوا الصبح من نفس شبكة المستشفى
       (نفس IP) كانوا يُغلقوا كلهم بعد 20 محاولة. */
    const _k0 = () => {
      let f = ''; try { f = String((LOGIN_FP_HINT || '')); } catch (e) { }
      return ip + '|' + f;
    };
    let LOGIN_FP_HINT = '';
    const _tGet = (k) => { const t = LOGIN_TRIES.get(k) || { n: 0, at: 0 }; if (Date.now() - t.at > 60000) { t.n = 0; t.at = Date.now(); } return t; };
    const _tFail = (k) => { const t = _tGet(k); t.n++; t.at = t.at || Date.now(); LOGIN_TRIES.set(k, t); };
    /* حد أقصى للفشل: 30 محاولة فاشلة/دقيقة لنفس المستخدم+الجهاز، و200/دقيقة لنفس الـIP (حماية عامة) */
    const _ipT = _tGet('ip:' + ip);
    if (_ipT.n > 200) return send(res, 429, { ok: false, msg: 'محاولات كثير — انتظر دقيقة وجرب تاني' });

    const b = await readBody(req);
    const un = String(b.u || '').trim(), pw = String(b.p || '');
    LOGIN_FP_HINT = String(b.dev || '');
    const _fk = un.toLowerCase() + '|' + LOGIN_FP_HINT;
    if (_tGet(_fk).n > 30) return send(res, 429, { ok: false, msg: 'محاولات دخول فاشلة كثير للحساب هذا — انتظر دقيقة وجرب تاني' });
    const _fail = (code, obj) => { _tFail(_fk); _tFail('ip:' + ip); return send(res, code, obj); };
    if (!un || !pw) return _fail(400, { ok: false, msg: 'اكتب اسم المستخدم وكلمة السر' });
    let row = st('SELECT json FROM users WHERE u=?').get(un);
    /* 0.36.216: الاسم بحروف كبيرة (MM) — بندوّر عليه من غير حساسية للحالة */
    if (!row) {
      try {
        const hit = st('SELECT json FROM users').all().map(r => JSON.parse(r.json))
          .find(x => String(x.u || '').toLowerCase() === un.toLowerCase());
        if (hit) row = { json: JSON.stringify(hit) };
      } catch (_) {}
    }
    if (!row) return _fail(401, { ok: false, msg: 'لا يوجد مستخدم بالاسم هذا' });
    const u = JSON.parse(row.json);
    if (u.disabled) return send(res, 403, { ok: false, msg: 'المستخدم متوقف — كلم مدير المستشفى' });
    if (!u.salt || !u.hash || pbk(pw, u.salt) !== String(u.hash)) return _fail(401, { ok: false, msg: 'كلمة السر غلط' });
    LOGIN_TRIES.delete(_fk);
    /* 0.36.83: حد الأجهزة + إعداد «الأدمن من جهاز واحد» */
    const fp = String(b.dev || '').trim();
    if (fp) {
      const dv = devTouch(fp, String(b.devName || '').trim(), ip, u.u, String(b.agent || '').slice(0, 120), u.role === 'dev');
      if (!dv.ok) {
        if (dv.blocked) return send(res, 403, { ok: false, msg: 'هذا الجهاز محجوب من المدير — كلم مدير المستشفى' });
        return send(res, 403, { ok: false, msg: 'اإلى الأقصى ' + DEV_LIMIT + ' جهاز — لا يمكن دخول جهاز جديد. اطلب من مدير المستشفى أن يفصل جهازًا من شاشة الأجهزة (الإعدادات ← الأجهزة) ثم حاول الدخول.', limit: true, devLimit: DEV_LIMIT });
      }
    }
    if (u.role === 'admin' && adminSingleOn()) {
      const bind = st('SELECT * FROM admin_bind WHERE u=?').get(u.u);
      if (bind && fp && bind.fp !== fp) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), u.u, 'denyAdminDevice', fp.slice(0, 12)); } catch (_) {}
        return send(res, 403, { ok: false, msg: 'إعداد «الأدمن من جهاز واحد» مفعّل — الدخول كأدمن من هذا الجهاز ممنوع. الجهاز المعتمد سُجّل قبل كذلك.', singleDevice: true });
      }
      if (!bind && fp) st('INSERT INTO admin_bind(u,fp,at) VALUES(?,?,?)').run(u.u, fp, nowISO());
    }
    const tok = crypto.randomBytes(32).toString('hex');
    st('INSERT INTO sessions(tok,u,at,exp) VALUES(?,?,?,?)').run(tok, u.u, nowISO(), Date.now() + SESSION_DAYS * 864e5);
    if (fp) st('INSERT OR REPLACE INTO sess_dev(tok,fp,at) VALUES(?,?,?)').run(tok, fp, nowISO());
    st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), u.u, 'login', ip);
    log('login:', u.u);
    return send(res, 200, { ok: true, token: tok, u: u.u, name: u.name || u.u, users: visUsers(u), mustChange: !!u.mustChange });
  }

  /* 0.36.216: تبديل الدور لحساب المطور — يدخل بجلسة حقيقية للدور المستهدف ويرجع لحسابه بضغطة.
     كل تبديل يُسجَّل في سجل التدقيق (مين، لأي دور، امتى). */
  if (p === '/api/imp/start' && m === 'POST') {
    const a2 = auth(req);
    if (!a2) return send(res, 401, { ok: false, msg: 'انتهت الجلسة' });
    /* لو الجلسة الحالية جلسة تبديل، صاحبها الأصلي يجب أن يكون مطور — ونقدر نبدّل لدور تاني مباشرة */
    let _owner = a2.u;
    if (!isDev(a2.u)) {
      const _sr = st('SELECT imp_by FROM sessions WHERE tok=?').get(a2.tok);
      const _by = _sr && _sr.imp_by ? String(_sr.imp_by) : '';
      const _dr = _by ? st('SELECT json FROM users WHERE u=?').get(_by) : null;
      const _du = _dr ? JSON.parse(_dr.json) : null;
      if (!_du || !isDev(_du)) return send(res, 403, { ok: false, msg: 'تبديل الدور متاح لحساب المطور فقط' });
      _owner = _du;
      st('DELETE FROM sessions WHERE tok=?').run(a2.tok);
    }
    const b = await readBody(req);
    const target = String(b.u || '').trim();
    const row = target ? st('SELECT json FROM users WHERE u=?').get(target) : null;
    if (!row) return send(res, 404, { ok: false, msg: 'لا يوجد مستخدم بالاسم هذا' });
    const tu = JSON.parse(row.json);
    if (tu.disabled) return send(res, 400, { ok: false, msg: 'الحساب موقوف' });
    if (tu.role === 'dev') return send(res, 400, { ok: false, msg: 'لا يمكن تبدّل لحساب مطور' });
    const tk2 = crypto.randomBytes(32).toString('hex');
    st('INSERT INTO sessions(tok,u,at,exp,imp_by) VALUES(?,?,?,?,?)').run(tk2, tu.u, nowISO(), Date.now() + SESSION_DAYS * 864e5, _owner.u);
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), _owner.u, 'impStart', JSON.stringify({ as: tu.u, role: tu.role || 'user', name: tu.name || tu.u })); } catch (_) {}
    log('impersonate:', _owner.u, '->', tu.u);
    return send(res, 200, { ok: true, token: tk2, u: tu.u, name: tu.name || tu.u, role: tu.role || 'user', users: visUsers(tu) });
  }
  if (p === '/api/imp/end' && m === 'POST') {
    const a2 = auth(req);
    if (!a2) return send(res, 401, { ok: false, msg: 'انتهت الجلسة' });
    const sr = st('SELECT imp_by FROM sessions WHERE tok=?').get(a2.tok);
    const by = sr && sr.imp_by ? String(sr.imp_by) : '';
    if (by) {
      st('DELETE FROM sessions WHERE tok=?').run(a2.tok);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), by, 'impEnd', JSON.stringify({ was: a2.u.u })); } catch (_) {}
      log('impersonate end:', by, 'was', a2.u.u);
    }
    return send(res, 200, { ok: true });
  }

  /* ---------- 0.36.136: بوابة المريض — قراءة فقط ---------- */
  if (p === '/api/portal/login' && m === 'POST') {
    const ip = String((req.socket && req.socket.remoteAddress) || '');
    const t = PORTAL_TRIES.get(ip) || { n: 0, at: 0 };
    if (Date.now() - t.at > 60000) { t.n = 0; t.at = Date.now(); }
    if (t.n > 15) return send(res, 429, { ok: false, msg: 'محاولات كثيرة — انتظر دقيقة ثم أعد المحاولة' });
    t.n++; t.at = t.at || Date.now(); PORTAL_TRIES.set(ip, t);
    const b = await readBody(req);
    const norm = v => String(v == null ? '' : v).replace(/[\s\-]/g, '');
    const idv = norm(b.id), code = norm(b.code);
    if (!idv || !code) return send(res, 400, { ok: false, msg: 'أدخل الرقم القومي أو رقم التليفون ورقم الملف' });
    const s = fullState();
    const cand = (s.patients || []).filter(x => !x.deleted && (norm(x.nid) === idv || norm(x.phone) === idv));
    const pt = cand.find(x => norm(x.no) === code);
    if (!pt) {
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'portal', 'portalDeny', ip.slice(0, 24)); } catch (_) {}
      return send(res, 401, { ok: false, msg: 'البيانات غير مطابقة — راجع الاستقبال' });
    }
    const tok = crypto.randomBytes(24).toString('hex');
    PORTAL_TOK.set(tok, { pid: +pt.id, exp: Date.now() + 30 * 60000 });
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'portal', 'portalLogin', 'ملف ' + (+pt.id)); } catch (_) {}
    return send(res, 200, { ok: true, token: tok, name: String(pt.name || '') });
  }
  if (p === '/api/portal/data' && m === 'GET') {
    const tk = String(url.searchParams.get('t') || '') || String((req.headers.authorization || '') || '').replace(/^Bearer /i, '');
    const sess = PORTAL_TOK.get(tk);
    if (!sess || sess.exp < Date.now()) return send(res, 401, { ok: false, msg: 'انتهت الجلسة — سجّل الدخول مرة أخرى' });
    const s = fullState();
    const pid = sess.pid;
    const pt = (s.patients || []).find(x => +x.id === pid) || {};
    const r2 = n => Math.round((+n || 0) * 100) / 100;
    const pays = (s.pays || []).filter(x => !x.deleted);
    const invs = (s.invoices || []).filter(v => !v.deleted && +v.patient === pid).map(v => {
      const tot = r2(v.total);
      const paid = r2(pays.filter(x => +x.invoice === +v.id).reduce((a, x) => a + (+x.amt || 0), 0));
      return { no: String(v.no || ''), date: String(v.date || ''), total: tot, paid: paid, due: r2(tot - paid), status: (tot - paid) <= 0.01 ? 'مدفوعة' : (paid > 0 ? 'مدفوعة جزئيًا' : 'غير مدفوعة') };
    }).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 25);
    const today = nowISO().slice(0, 10);
    const appts = (s.appts || []).filter(a => !a.deleted && +a.patient === pid)
      .map(a => ({ date: String(a.date || ''), at: String(a.at || a.time || ''), doctor: String(a.doctor || ''), clinic: String(a.clinic || ''), state: String(a.status || '') }))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const subs = (s.subs || []).filter(x => !x.deleted && +x.patient === pid)
      .map(x => { const t = (s.ctTypes || []).find(y => +y.id === +x.type) || {}; return { cardNo: String(x.cardNo || ''), type: String((x.snapshot && x.snapshot.typeName) || t.name || ''), start: String(x.start || ''), end: String(x.end || ''), active: String(x.status || '') !== 'canceled' }; });
    const docs = (Array.isArray(pt.docs) ? pt.docs : []).map(d => ({ name: String(d.name || ''), at: String(d.at || '') }));
    const due = r2(invs.reduce((a, v) => a + Math.max(0, v.due), 0));
    return send(res, 200, { ok: true, patient: { name: String(pt.name || ''), no: String(pt.no || ''), phone: String(pt.phone || '') },
      due: due, invoices: invs, appts: appts, subs: subs, docs: docs, today: today });
  }
  const firstRunUsers = (p === '/api/users' && m === 'POST' && hospUsersCount() === 0);
  const a = firstRunUsers ? { tok: '', u: { u: 'setup', role: 'admin' } } : auth(req);
  /* 0.36.92: الإعدادات الحساسة (إيميل/سحابة/تحديث/خدمة/تشخيص/نسخ) للمدير فقط — على الخادم غير في الواجهة فقط.
     /api/db/info و/api/db/use|accept|rollback مستثناة لأنها صفحة الإنقاذ وقت القاعدة الفاضية. */
  /* 0.36.203: bk/size مسموح للمدير (حجم فولدر النسخ) — الباقي للمطور فقط */
  /* 0.36.217: العمليات الخطيرة هذه بقت متاحة لأي حساب فتح صفحة المطور بالكود — فقط بعد باسورد حساب المطور mm،
     والتحقق نفسه داخل كل مسار (mmPassOk). باقي /api/update/* و/api/bk/* بعد للمطور فقط. */
  const MM_GATE = ['/api/bk/key/show', '/api/bk/key/regen', '/api/update/rollback', '/api/bk/restore', '/api/bk/restore-upload'];
  const ADM_OK = ['/api/bk/run', '/api/bk/emergency/status', '/api/bk/emergency/restore'];
  if (/^\/api\/(mail|update|service|diag|devices|restore|local|bk\/(?!(size|sched)$)[a-z-]+|backup\/(pathcheck|usb|verify))(\/|$)/.test(p) && !(a && isDev(a.u)) && MM_GATE.indexOf(p) < 0 && ADM_OK.indexOf(p) < 0) {
    return send(res, 403, { ok: false, error: 'الإعدادات هذه للمطور فقط' });
  }
  if (p === '/api/db/use' && m === 'POST') {
    const _who = (a && a.u && a.u.u) || 'local';
    /* 0.36.106: المدير والمطور فقط — المحاسب وأي دور تاني 403 (والمسموح من غير جلسة في وضع الإنقاذ فقط) */
    if (!(a && isAdmin(a.u)) && !(dbGuardOn() && !a)) return send(res, 403, { ok: false, error: 'للمدير فقط' });
    const b = await readBody(req);
    const f = String(b.file || '');
    const cand = (DB_WARN && DB_WARN.others || []).find(o => o.file === f);
    if (!cand) return send(res, 400, { ok: false, error: 'المسار غير في القائمة' });
    try {
      /* 0.36.91: بنسجّل مسار القاعدة المختارة ونفتحها مثل ما هي — لا يوجد نسخ ولا خطر على WAL */
      fs.writeFileSync(path.join(DATA, 'dbpath.json'), JSON.stringify({ file: f, at: nowISO(), by: _who }, null, 2), 'utf8');
      try { fs.rmSync(path.join(DATA, 'update', 'expect.json'), { force: true }); } catch (_) { }
      try { const _i = reqInfo(req); st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), _who, 'dbSwitch', JSON.stringify({ file: f, from: DBF, ip: _i.ip, ua: _i.ua })); } catch (_) { }
      log('db switched to ' + f + ' by ' + _who);
      /* 0.36.91: يجب أن نرجّع الخادم بنفسنا — process.exit لوحده بيسيب البرنامج مقفول لو غير متسطب كخدمة */
      const _port = (server.address() || {}).port || PORT0;
      try {
        /* نسيب العملية القديمة تخرج الأول (وإلا البورت هيفضل مشغول والخادم الجديد ياخد بورت تاني) */
        const _code = 'setTimeout(function(){var cp=require("child_process");var ch=cp.spawn(process.execPath,["server.js","--port=' + _port + '","--no-open"],{cwd:' + JSON.stringify(ROOT) + ',detached:true,stdio:"ignore",windowsHide:true});ch.unref();process.exit(0)},2500)';
        const ch = require('child_process').spawn(process.execPath, ['-e', _code], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true });
        ch.unref();
        log('server restart scheduled on port ' + _port + ' (helper pid ' + ch.pid + ')');
      } catch (e) { log('restart after db switch failed: ' + e.message); }
      setTimeout(() => process.exit(0), 1000);
      return send(res, 200, { ok: true, from: f, restart: true });
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }
  if (p === '/api/db/accept' && m === 'POST') {
    const _who = (a && a.u && a.u.u) || 'local';
    if (!(a && isAdmin(a.u)) && !(dbGuardOn() && !a)) return send(res, 403, { ok: false, error: 'للمدير فقط' });
    const b = await readBody(req);
    if (String(b.word || '').trim() !== 'متأكد') return send(res, 400, { ok: false, error: 'اكتب كلمة التأكيد' });
    try {
      metaSet('dbWarnAck', { at: nowISO(), by: _who, scope: dbWarnScope(), expected: (DB_WARN && DB_WARN.expected && DB_WARN.expected.rows) || 0 });
      st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), _who, 'dbWarnAccept', JSON.stringify({ expected: DB_WARN && DB_WARN.expected }));
      fs.rmSync(path.join(DATA, 'update', 'expect.json'), { force: true });
    } catch (e) { }
    return send(res, 200, { ok: true });
  }
  if (p === '/api/db/rollback' && m === 'POST') {
    const _who = (a && a.u && a.u.u) || 'local';
    if (!(a && isAdmin(a.u)) && !(dbGuardOn() && !a)) return send(res, 403, { ok: false, error: 'للمدير فقط' });
    const b = await readBody(req).catch(() => ({}));
    /* 0.36.106: الرجوع للنسخة السابقة يجب أن تأكيد صريح بكلمة «رجوع» */
    if (String((b && b.confirm) || '').trim() !== 'رجوع') return send(res, 400, { ok: false, error: 'يجب أن تكتب كلمة رجوع للتأكيد' });
    try {
      const _i = reqInfo(req);
      const r = await updater.rollback({ port: (server.address() || {}).port || PORT0, who: _who });
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), _who, 'dbRollback', JSON.stringify({ from: APP_VER, to: (r && r.to) || '', ip: _i.ip, ua: _i.ua })); } catch (_) { }
      log('db rollback by ' + _who + ' from ' + _i.ip);
      return send(res, 200, Object.assign({ ok: true }, r));
    }
    catch (e) {
      try { const _i = reqInfo(req); st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), _who, 'dbRollbackFail', JSON.stringify({ err: e.message, ip: _i.ip })); } catch (_) { }
      return send(res, 200, { ok: false, error: e.message });
    }
  }

  /* 0.36.106: مركز النشاط — آخر أحداث الخادم (تحديث، رجوع، فتح قاعدة، نسخ احتياطي) للمدير والمطور */
  if (p === '/api/audit' && m === 'GET') {
    if (!a) return send(res, 401, { ok: false, error: 'غير مسجل دخول' });
    if (!isAdmin(a.u)) return send(res, 403, { ok: false, error: 'للمدير فقط' });
    let rows = [];
    try { rows = st('SELECT id,at,u,kind,detail FROM audit ORDER BY id DESC LIMIT 200').all(); } catch (e) { rows = []; }
    return send(res, 200, { ok: true, rows: rows });
  }
  /* 0.36.216: الخروج من غير جلسة غير خطأ — العميل بينادي عليه وهو بيمسح جلسة قديمة،
     وكان بيرجّع 401 ويسجّل «طلب فشل» في فحص الإصدار */
  if (p === '/api/logout' && m === 'POST' && !a) return send(res, 200, { ok: true });
  if (!a) return send(res, 401, { ok: false, error: 'غير مسجل دخول' });

  /* 0.36.203: تسجيل «فتح ملف» من غير ما العميل يرفع كل البيانات — سطر صغير فقط */
  if (p === '/api/aud' && m === 'POST') {
    const b = await readBody(req);
    const rows = Array.isArray(b && b.rows) ? b.rows.slice(0, 50) : [];
    let n = 0;
    for (const r of rows) {
      try {
        st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(String((r && r.at) || nowISO()), a.u.u || '', String((r && r.k) || '').slice(0, 40), String((r && r.d) || '').slice(0, 300));
        n++;
      } catch (_) { }
    }
    return send(res, 200, { ok: true, n: n });
  }
  if (p === '/api/logout' && m === 'POST') {
    st('DELETE FROM sessions WHERE tok=?').run(a.tok);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/bootstrap') {
    /* 0.36.195: نفس قائمة writable التي /api/state بيرسلها — من غيرها أول حفظ على قاعدة فاضية
       كان بيتخطى كل المجموعات بصمت (SEEN فاضي) والبيانات تتوه من غير أي رسالة */
    /* 0.36.203: الحالة نفسها مبقتش تترسل هنا — بناء كائن كامل للقاعدة كان يأخذ ~500 ميجا
       لكل جهاز، و14 جهاز في الصباح كانوا بيقتلوا الخادم. العميل يأخذ الميتا من هنا،
       وبعدها الحالة من /api/state (نص مضغوط + كاش + طابور). */
    let _rv = 0; try { _rv = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0; } catch (e) { }
    return send(res, 200, { ok: true, ver: APP_VER, version: getVer(), noState: 1, rev: _rv, users: visUsers(a.u), backupAt: metaGet('backupAt') || null, lan: lanAddresses(), port: (server.address() || {}).port || PORT0, time: nowISO(),
      writable: (a && isAdmin(a.u)) ? null : Object.keys(COLL_PAGES).filter(c => canColl(a.u, c)).concat(['audit']) });
  }

  if (p === '/api/version') return send(res, 200, { ok: true, version: getVer(), time: nowISO(), boot: BOOT_ID });

  /* 0.36.83: شاشة الأجهزة — عرض · حجب/فك حجب · طرد · إعداد الأدمن من جهاز واحد */
  if (p === '/api/devices' && m === 'GET') {
    if (!isAdmin(a.u)) return send(res, 403, { ok: false, error: 'قائمة الأجهزة للمدير والمطور فقط' });
    return send(res, 200, { ok: true, limit: DEV_LIMIT, single: adminSingleOn(), adminBind: st('SELECT * FROM admin_bind').all(),
      devices: devList().map(d => ({ fp: d.fp, name: d.name || '', ip: d.ip || '', user: d.user || '', first: d.first_at || '', last: d.last_at || '',
        blocked: !!d.blocked, agent: d.agent || '', sessions: st('SELECT COUNT(*) c FROM sess_dev WHERE fp=?').get(d.fp).c })) });
  }
  if (p === '/api/devices/action' && m === 'POST') {
    const _who = (a && a.u && a.u.u) || 'local';
    if (!(a && isAdmin(a.u)) && !dbGuardOn()) return send(res, 403, { ok: false, error: 'للمدير فقط' });
    const b = await readBody(req);
    const fp = String(b.fp || '');
    const act = String(b.action || '');
    if (act === 'block' || act === 'unblock') {
      st('UPDATE dev_reg SET blocked=? WHERE fp=?').run(act === 'block' ? 1 : 0, fp);
      if (act === 'block') st('DELETE FROM sessions WHERE tok IN (SELECT tok FROM sess_dev WHERE fp=?)').run(fp);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, act === 'block' ? 'devBlock' : 'devUnblock', fp.slice(0, 16)); } catch (_) {}
      return send(res, 200, { ok: true });
    }
    if (act === 'kick') {
      const r = st('DELETE FROM sessions WHERE tok IN (SELECT tok FROM sess_dev WHERE fp=?)').run(fp);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'devKick', fp.slice(0, 16)); } catch (_) {}
      return send(res, 200, { ok: true, kicked: r.changes || 0 });
    }
    /* 0.36.216: مسح الأجهزة — واحد بعينه، القديمة، أو الكل (مع استثناء الجهاز الحالي) */
    if (act === 'remove' || act === 'clearOld' || act === 'clearAll') {
      let n = 0;
      if (act === 'remove') {
        st('DELETE FROM sessions WHERE tok IN (SELECT tok FROM sess_dev WHERE fp=?)').run(fp);
        st('DELETE FROM sess_dev WHERE fp=?').run(fp);
        n = st('DELETE FROM dev_reg WHERE fp=?').run(fp).changes || 0;
      } else if (act === 'clearOld') {
        const cut = new Date(Date.now() - 14 * 864e5).toISOString();
        const old = st('SELECT fp FROM dev_reg WHERE last_at < ?').all(cut).map(r => r.fp);
        old.forEach(f => { st('DELETE FROM sessions WHERE tok IN (SELECT tok FROM sess_dev WHERE fp=?)').run(f); st('DELETE FROM sess_dev WHERE fp=?').run(f); });
        n = st('DELETE FROM dev_reg WHERE last_at < ?').run(cut).changes || 0;
      } else {
        const keep = fp;
        const all = st('SELECT fp FROM dev_reg').all().map(r => r.fp).filter(f => f !== keep);
        all.forEach(f => { st('DELETE FROM sessions WHERE tok IN (SELECT tok FROM sess_dev WHERE fp=?)').run(f); st('DELETE FROM sess_dev WHERE fp=?').run(f); });
        n = st('DELETE FROM dev_reg WHERE fp<>?').run(keep).changes || 0;
      }
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), (a && a.u && a.u.u) || 'local', 'devClean', act + ' ' + n); } catch (_) {}
      return send(res, 200, { ok: true, removed: n, active: devActive().length, limit: DEV_LIMIT });
    }
    if (act === 'single') {
      const on = b.on ? '1' : '0';
      const was = adminSingleOn() ? '1' : '0';
      metaSet('adminSingle', on);
      if (!b.on) st('DELETE FROM admin_bind').run();
      /* أول ما يتفتح: نربط الإعداد بالجهاز التي فتحه */
      if (b.on) {
        const _fp = String(b.fp || '').trim();
        if (_fp) st('INSERT OR REPLACE INTO admin_bind(u,fp,at) VALUES(?,?,?)').run(a.u.u, _fp, nowISO());
      }
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'cfg',
        'الأدمن من جهاز واحد — من ' + (was === '1' ? 'مفتوح' : 'مقفول') + ' إلى ' + (on === '1' ? 'مفتوح' : 'مقفول')); } catch (_) {}
      return send(res, 200, { ok: true, single: on === '1' });
    }
    return send(res, 400, { ok: false, error: 'إجراء غير معروف' });
  }

  if (p === '/api/backup/verify' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    try {
      const last = metaGet('lbLast') || {};
      const r = bkVerify(last.name);
      return send(res, 200, Object.assign({ ok: r.ok }, r));
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }

  if (p === '/api/local' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخة المحلية للمطور فقط' });
    const c = lbCfg();
    const e = bkEncCfg();
    return send(res, 200, { ok: true, dir: c.dir, keep: c.keep, time: c.time, last: metaGet('lbLast') || null, lastErr: metaGet('lbLastErr') || null, copy: metaGet('lbCopy') || null, count: lbList().length, enc: { on: e.on, hasPass: !!e.pass } });
  }

  if (p === '/api/local' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخة المحلية للمطور فقط' });
    const b = await readBody(req);
    const dir = String(b.dir || '').trim();
    const keep = Math.max(1, Math.min(60, +b.keep || BK_KEEP));
    const time = /^([0-2]?\d):([0-5]\d)$/.test(String(b.time || '')) ? String(b.time) : lbCfg().time;
    metaSet('localBackup', { dir: dir, keep: keep, time: time });
    metaSet('lbCopy', null);
    try { lbTick(); } catch (e) { log('local backup tick failed:', e.message); }
    const c = lbCfg();
    return send(res, 200, { ok: true, dir: c.dir, keep: c.keep, time: c.time, last: metaGet('lbLast') || null, copy: metaGet('lbCopy') || null });
  }

  if (p === '/api/local/now' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخة المحلية للمطور فقط' });
    try {
      const snap = lbSnapshot();
      const c = lbCfg();
      let copy = null;
      if (c.dir) { const r = lbCopy(c.dir, snap.name); copy = { ok: r.ok, err: r.err || '', dir: c.dir, fallback: !!r.fallback, fallbackFile: r.fallbackFile || '', verified: !!r.verified, size: r.size || 0, note: r.note || '' }; metaSet('lbCopy', { at: nowISO(), day: snap.day, dir: c.dir, ok: r.ok, err: r.err || '', fallback: !!r.fallback, fallbackFile: r.fallbackFile || '', verified: !!r.verified, size: r.size || 0, file: r.file || '', note: r.note || '' }); }
      return send(res, 200, { ok: true, snap: snap, copy: copy });
    } catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }

  /* ---------- الإغلاق الآمن + الذاكرة USB + فحص مسار النسخة ---------- */
  if (p === '/api/close/status' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    const c = closeCfg();
    return send(res, 200, {
      ok: true, cfg: c, last: metaGet('closeLast') || null, log: (metaGet('closeLog') || []).slice(-20),
      usb: metaGet('usbLast') || null, drives: usbDrives()
    });
  }
  if (p === '/api/close/cfg' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    const b = await readBody(req);
    const cur = closeCfg();
    const cfg = { on: b.on == null ? cur.on : !!b.on, usb: b.usb == null ? cur.usb : !!b.usb, mail: b.mail == null ? cur.mail : !!b.mail };
    metaSet('closeCfg', cfg);
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'closeCfg', JSON.stringify(cfg)); } catch (_) { }
    return send(res, 200, { ok: true, cfg: closeCfg() });
  }
  if (p === '/api/close/now' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    try { return send(res, 200, { ok: true, result: await closeSequence('manual') }); }
    catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }
  if (p === '/api/backup/pathcheck' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    const b = await readBody(req);
    return send(res, 200, Object.assign({ ok: true }, await pathCheck(b.dir)));
  }
  /* 0.442.24: اختيار مجلد من نافذة — قائمة الوحدات والمجلدات */
  if (p === '/api/fs/dirs' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'اختيار المجلد للمطور فقط' });
    const q = new URL(req.url, 'http://x').searchParams;
    const cur = String(q.get('path') || '').trim();
    try {
      if (!cur) {
        const drives = [];
        if (process.platform === 'win32') { for (let i = 67; i <= 90; i++) { const dr = String.fromCharCode(i) + ':'; try { if (fs.existsSync(dr + '\\')) drives.push({ name: dr + '\\', path: dr + '\\' }); } catch (_) { } } }
        else drives.push({ name: '/', path: '/' });
        return send(res, 200, { ok: true, path: '', dirs: drives, parent: '' });
      }
      const stt = fs.statSync(cur); if (!stt.isDirectory()) return send(res, 200, { ok: false, error: 'هذا ليس مجلدًا' });
      const dirs = fs.readdirSync(cur, { withFileTypes: true }).filter(d => d.isDirectory()).slice(0, 200).map(d => ({ name: d.name, path: path.join(cur, d.name) }));
      const up = path.dirname(cur); const parent = (up && up !== cur) ? up : '';
      return send(res, 200, { ok: true, path: cur, dirs: dirs, parent: parent });
    } catch (e) { return send(res, 200, { ok: false, error: lbErrText(e, cur) }); }
  }
  if (p === '/api/backup/usb' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    return send(res, 200, { ok: true, drives: usbDrives(), last: metaGet('usbLast') || null });
  }

  /* ---------- النسخ الاحتياطي: حالة / تشفير / تجربة / استرجاع ---------- */
  /* 0.36.434: قاعدة أدوية مصر — تُخدم من الخادم كاملة (مضغوطة على القرص) ولا تُحمّل على الواجهة إلا عند الفتح */
  if (p === '/api/drugs' && m === 'GET') {
    if (!a.u) return send(res, 401, { ok: false, error: 'سجّل الدخول أولًا' });
    try {
      if (!global.__drugRows) {
        /* 0.36.436: قائمة واحدة فقط — المنسّقة التي تستخدمها الواجهة نفسها. لا ملف كامل ولا مسار ميت. */
        const _cur = path.join(ROOT, 'public', 'refdata', 'drugs-web.json');
        global.__drugRows = JSON.parse(fs.readFileSync(_cur, 'utf8'));
      }
      return send(res, 200, { ok: true, rows: global.__drugRows });
    } catch (e) { return send(res, 200, { ok: false, error: 'قاعدة الأدوية غير متوفرة على هذا الخادم' }); }
  }

  if (p === '/api/bk/status' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    const c = lbCfg(), e = bkEncCfg(), m2 = mailCfg();
    return send(res, 200, {
      ok: true,
      local: { dir: c.dir, keep: c.keep, time: c.time, last: metaGet('lbLast') || null, lastErr: metaGet('lbLastErr') || null, copy: metaGet('lbCopy') || null, count: lbList().length, list: lbList().slice(-14).map(f => ({ day: f, size: (() => { try { return fs.statSync(path.join(BKD, f)).size; } catch (e) { return 0; } })(), ok: (() => { const v = metaGet('lbVerify') || {}; if (v.name === f) return !!v.ok; try { return lbVerifyFile(path.join(BKD, f)).ok; } catch (e) { return false; } })(), place: (() => { const cp = metaGet('lbCopy') || {}; const m = /(\d{4}-\d{2}-\d{2})/.exec(f); const fd = m ? m[1] : ''; return (cp.day === fd && cp.ok) ? 'dir' : ((cp.day === fd && cp.fallback) ? 'fallback' : ''); })() })) },
      mail: { on: m2.on, host: m2.host, port: m2.port, secure: m2.secure, user: m2.user, to: m2.to, hour: m2.hour, min: m2.min, keep: m2.keep, hasPass: m2.hasPass, last: metaGet('mailLast') || null, test: metaGet('mailTest') || null, log: (metaGet('bkMailLog') || []).slice(-10) },
      enc: { on: e.on, hasPass: !!e.pass },
      verify: metaGet('lbVerify') || null
    });
  }

  if (p === '/api/bk/enc' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'تشفير النسخ للمطور فقط' });
    const b = await readBody(req);
    const cur = metaGet('bkEnc') || {};
    const on = b.on == null ? !!cur.on : !!b.on;
    let passEnc = cur.passEnc || null;
    if (b.clearPass) passEnc = null;
    if (b.pass) { const enc = bkSealPass(String(b.pass)); passEnc = enc || null; }
    metaSet('bkEnc', { on: on, passEnc: passEnc });
    const e = bkEncCfg();
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'bkEnc', (e.on ? 'on' : 'off') + (e.pass ? ' +pass' : '')); } catch (_) {}
    return send(res, 200, { ok: true, on: e.on, hasPass: !!e.pass });
  }

  if (p === '/api/bk/test' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'النسخ الاحتياطي للمطور فقط' });
    const b = await readBody(req);
    const what = String(b.what || 'all');
    const out = { ok: true, local: null, mail: null };
    if (what === 'local' || what === 'all') {
      try {
        const snap = lbSnapshot();
        const v = bkVerify(snap.name);
        const c = lbCfg();
        let copy = null;
        if (c.dir) {
          const r = lbCopy(c.dir, snap.name);
          copy = { ok: r.ok, err: r.err || '', dir: c.dir, file: r.file || '', size: r.size || 0, enc: !!r.enc, fallback: !!r.fallback, fallbackFile: r.fallbackFile || '', verified: !!r.verified, note: r.note || '' };
          metaSet('lbCopy', { at: nowISO(), day: snap.day, dir: c.dir, ok: r.ok, err: r.err || '', file: r.file || '', enc: !!r.enc, fallback: !!r.fallback, fallbackFile: r.fallbackFile || '', verified: !!r.verified, size: r.size || 0, note: r.note || '' });
          if (!r.ok) out.ok = false;
        }
        out.local = { snap: snap, verify: { ok: v.ok, rows: v.tables.rec, live: v.live.rec, err: v.err || '' }, copy: copy };
      } catch (e) { out.local = { ok: false, err: e.message }; out.ok = false; }
    }
    if (what === 'mail' || what === 'all') {
      try { const r = await mailSendDaily(true); out.mail = r; if (!r.ok) out.ok = false; }
      catch (e) { out.mail = { ok: false, err: e.message }; out.ok = false; }
    }
    return send(res, 200, out);
  }

  if (p === '/api/bk/restore' && m === 'POST') {
    if (!canRestore(a.u)) return send(res, 403, { ok: false, error: 'الرجوع من نسخة للمدير أو المطور فقط' });
    const b = await readBody(req);
    const f = String(b.path || '').trim();
    if (!f) return send(res, 400, { ok: false, error: 'اكتب مسار ملف النسخة' });
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return send(res, 400, { ok: false, error: 'الملف غير موجود: ' + f });
    try {
      const r = bkRestoreBuf(fs.readFileSync(f), b.pass, a.u.u);
      return send(res, 200, Object.assign({ ok: true, file: f }, r));
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }

  if (p === '/api/bk/restore-upload' && m === 'POST') {
    if (!canRestore(a.u)) return send(res, 403, { ok: false, error: 'الرجوع من نسخة للمدير أو المطور فقط' });
    let raw = null;
    try { raw = await readRaw(req, 200 * 1024 * 1024); } catch (e) { return send(res, 400, { ok: false, error: e.message }); }
    let pass = '';
    try { pass = decodeURIComponent(String(req.headers['x-bk-pass'] || '')); } catch (_) { pass = String(req.headers['x-bk-pass'] || ''); }
    try {
      const r = bkRestoreBuf(raw, pass, a.u.u);
      return send(res, 200, Object.assign({ ok: true, size: raw.length }, r));
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }

  if (p === '/api/mail' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'الإيميل للمطور فقط' });
    return send(res, 200, mailState());
  }

  if (p === '/api/mail' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'الإيميل للمطور فقط' });
    const b = await readBody(req);
    const cur = metaGet('mail') || {};
    const next = {
      on: b.on == null ? !!cur.on : !!b.on,
      host: String(b.host == null ? (cur.host || 'smtp.gmail.com') : b.host).trim(),
      port: +b.port || +cur.port || 465,
      secure: b.secure == null ? !!cur.secure : !!b.secure,
      user: String(b.user == null ? (cur.user || '') : b.user).trim(),
      to: String(b.to == null ? (cur.to || '') : b.to).trim(),
      hour: Math.max(0, Math.min(23, b.hour == null ? (cur.hour == null ? 23 : cur.hour) : +b.hour)),
      min: Math.max(0, Math.min(59, b.min == null ? (+cur.min || 0) : +b.min)),
      keep: Math.max(1, Math.min(365, b.keep == null ? (+cur.keep || 30) : +b.keep)),
      passEnc: cur.passEnc || null,
      passPlain: cur.passPlain || null
    };
    /* 0.36.436: تحقق قبل الحفظ — دومين وهمي أو App Password أقصر من 16 يُرفض برسالة مفهومة */
    if (next.user && (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(next.user) || /\.(local|lan|test|invalid)$/i.test(next.user)))
      return send(res, 400, { ok: false, error: 'إيميل المرسل «' + next.user + '» ليس بريدًا حقيقيًا — استخدم نفس حساب الجيميل الذي أنشأت له App Password.' }), true;
    if (b.pass && String(b.pass).replace(/\s+/g, '').length !== 16)
      return send(res, 400, { ok: false, error: 'App Password من جوجل 16 حرفًا — المكتوب ' + String(b.pass).replace(/\s+/g, '').length + '. انسخه من myaccount.google.com/apppasswords (المسافات تُحذف تلقائيًا).' }), true;
    if (b.clearPass) { next.passEnc = null; next.passPlain = null; }
    if (b.pass) {
      const enc = dpapi.protect(String(b.pass));
      if (enc) { next.passEnc = enc; next.passPlain = null; }
      else { next.passPlain = String(b.pass); }
    }
    metaSet('mail', next);
    return send(res, 200, mailState());
  }

  if (p === '/api/mail/now' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'الإيميل للمطور فقط' });
    try { const r = await mailSendDaily(true); return send(res, 200, r); }
    catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }

  if (p === '/api/mail/test' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'الإيميل للمطور فقط' });
    try {
      const c = mailCfg();
      if (!c.user || !c.hasPass || !c.to) return send(res, 400, { ok: false, error: 'الإيميل أو الباسورد أو المستلم ناقص' });
      const r = await mailer.sendMail(c, { to: c.to, subject: 'تجربة إيميل من خادم النحاس', text: 'لو وصلت هذه الرسالة فإن إعداد الإيميل يعمل.', attachments: [] });
      metaSet('mailTest', { at: nowISO(), ok: r.ok, err: r.err || '' });
      return send(res, 200, { ok: r.ok, error: r.err || '' });
    } catch (e) { return send(res, 400, { ok: false, error: e.message }); }
  }

  /* 0.36.182: اسم البرنامج والشعار — يُحفظ على الخادم وبيعيد كتابة اختصارات ويندوز */
  if (p === '/api/brand') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    return readBody(req, 20000).then(b => {
      let j = {}; try { j = JSON.parse(b || '{}'); } catch (_) { }
      const appName = String(j.appName || '').trim().slice(0, 60);
      const hospital = String(j.hospital || '').trim().slice(0, 80);
      try {
        fs.writeFileSync(path.join(DATA, 'app-name.json'),
          JSON.stringify({ appName: appName, hospital: hospital, at: new Date().toISOString() }, null, 1), 'utf8');
      } catch (_) { }
      let made = 0;
      if (process.platform === 'win32' && appName) {
        const BS = String.fromCharCode(92);
        const dq = function (x) { return String(x).split(BS).join(BS + BS); };
        const nm = appName.replace(/['"]/g, '');
        const exe = path.join(ROOT, 'ElNahas-Server.exe');
        const psCmd = [
          '$ws=New-Object -ComObject WScript.Shell;',
          "$t='" + dq(exe) + "';",
          "$dir='" + dq(ROOT) + "';",
          "$nm='" + nm + "';",
          "foreach($p in @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:ProgramData 'Microsoft" + BS + "Windows" + BS + "Start Menu" + BS + "Programs'))){",
          "  Get-ChildItem $p -Filter '*.lnk' -ErrorAction SilentlyContinue | ForEach-Object {",
          "    $s=$ws.CreateShortcut($_.FullName);",
          "    if($s.TargetPath -eq $t){",
          "      $s.WorkingDirectory=$dir; $s.IconLocation=$t; $s.Save();",
          "      $new=Join-Path $p ($nm+'.lnk');",
          "      if($_.Name -ne ($nm+'.lnk')){ Move-Item -LiteralPath $_.FullName -Destination $new -Force; }",
          "      $global:k = $global:k + 1;",
          "    } } }",
          "if($global:k -eq $null){0}else{$global:k}"
        ].join(' ');
        try {
          execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], { windowsHide: true, timeout: 30000 });
          made = 2;
        } catch (_) { }
      }
      return send(res, 200, { ok: true, appName: appName, shortcuts: made, platform: process.platform });
    }).catch(() => send(res, 400, { ok: false }));
  }
  /* 0.36.302 (بند ١٧): قراءة سجل الأخطاء من غير ما حد يروح الجهاز — للمطور فقط */
  if (p === '/api/logs') {
    if (!isDev(a.u) && !isAdmin(a.u)) return send(res, 403, { ok: false, error: 'سجل الأخطاء للمدير والمطور فقط' });
    let txt = '';
    try { txt = fs.readFileSync(LOGF, 'utf8'); } catch (e) { txt = ''; }
    const lines = txt.split('\n').filter(Boolean);
    const want = Math.max(20, Math.min(3000, +(new URL(req.url, 'http://x').searchParams.get('lines') || 300)));
    const tail = lines.slice(-want);
    const bad = tail.filter(l => /!!|failed|خطأ|تعارض|deny|conflict|error/i.test(l)).slice(-40);
    return send(res, 200, { ok: true, file: LOGF, size: txt.length, total: lines.length,
      lines: tail, problems: bad, boots: (() => { try { return st('SELECT at,reason,clean_at FROM boots ORDER BY id DESC LIMIT 10').all(); } catch (e) { return []; } })() });
  }
  if (p === '/api/selfcheck') {
    /* 0.36.379: فحص ذاتي دائم للخادم — بصمة التحديث · ترقيم الفواتير · صلاحية الاستعادة · تسريب المسارات */
    if (!(isAdmin(a.u) || isDev(a.u))) return send(res, 403, { ok: false, error: 'الفحص الذاتي للمدير أو المطور فقط' });
    return send(res, 200, serverSelfCheck());
  }
  if (p === '/api/diag') {
    const _who = (a && a.u && a.u.u) || 'local';
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'التشخيص للمطور فقط' });
    const counts = {};
    let total = 0;
    for (const r of st('SELECT coll, COUNT(*) c FROM rec GROUP BY coll').all()) { counts[r.coll] = r.c; total += r.c; }
    let dbSize = 0; try { dbSize = fs.statSync(DBF).size; } catch (_) {}
    try { dbSize += fs.statSync(DBF + '-wal').size; } catch (_) {}
    let backups = []; try { backups = fs.readdirSync(BKD).filter(f => /\.db$/.test(f)).sort().slice(-5); } catch (_) {}
    const lastSave = st('SELECT at FROM saves ORDER BY at DESC LIMIT 1').get();
    return send(res, 200, {
      ok: true, ver: getVer(), appVer: APP_VER,
      dataDir: DATA, dbPath: DBF, dbSize: dbSize,
      counts: counts, total: total,
      lastSave: lastSave ? lastSave.at : null,
      backups: backups, site: siteCfg() || null,
      port: (server.address() || {}).port || PORT0, up: Math.round(process.uptime())
    });
  }
  /* 0.36.410: شاشة الصحة — المدير والمطور فقط، والأرقام من الخادم نفسه */
  if (p === '/api/health') {
    if (!(isAdmin(a.u) || isDev(a.u))) return send(res, 403, { ok: false, error: 'شاشة الصحة للمدير أو المطور فقط' });
    return send(res, 200, healthReport());
  }
  if (p === '/api/health/cfg' && m === 'POST') {
    if (!(isAdmin(a.u) || isDev(a.u))) return send(res, 403, { ok: false, error: 'الإعداد للمدير أو المطور فقط' });
    const b = await readBody(req);
    const c = Object.assign({}, alertCfg());
    if (b.mail != null) c.mail = !!b.mail;
    metaSet('alertCfg', c);
    return send(res, 200, { ok: true, cfg: c });
  }
  /* 0.36.410: فتح الشاشة المقفولة — يتحقق من كلمة سر صاحب الجلسة نفسه، ولا يوجد جلسة جديدة */
  if (p === '/api/relock' && m === 'POST') {
    const b = await readBody(req);
    const tk = String((req.headers['authorization'] || '').replace(/^Bearer\s+/i, '') || req.headers['x-nh-token'] || '').trim();
    const key = 'relock:' + tk.slice(0, 16);
    const g = LOGIN_TRIES.get(key) || { n: 0, at: 0 };
    if (Date.now() - g.at > 60000) { g.n = 0; g.at = Date.now(); }
    if (g.n >= 10) return send(res, 429, { ok: false, msg: 'محاولات كثيرة — انتظر دقيقة ثم حاول مرة أخرى' });
    const pw = String(b.p || '');
    if (!pw) return send(res, 400, { ok: false, msg: 'اكتب كلمة السر' });
    let okp = false;
    try { okp = !!a.u.salt && pbk(pw, a.u.salt) === String(a.u.hash); } catch (e) { okp = false; }
    if (!okp) {
      g.n++; LOGIN_TRIES.set(key, g);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'relockFail', ''); } catch (e) { }
      return send(res, 401, { ok: false, msg: 'كلمة السر غلط' });
    }
    LOGIN_TRIES.delete(key);
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'relock', 'فتح الشاشة بعد القفل'); } catch (e) { }
    return send(res, 200, { ok: true });
  }
  if (p === '/api/address') return send(res, 200, { ok: true, lan: lanAddresses(), port: (server.address() || {}).port || PORT0 });

  /* ---------- 0.36.134: قفل السجل — «مفتوح عند فلان» لمنع الكتابة فوق شغل بعض ---------- */
  if (p === '/api/lock' && m === 'POST') {
    const b = await readBody(req);
    const coll = String(b.coll || ''), id = +b.id || 0;
    if (!coll || !id) return send(res, 400, { ok: false, error: 'السجل غير محدد' });
    const key = coll + ':' + id;
    const cur = lockGet(key);
    if (cur && String(cur.u) !== String(a.u.u)) return send(res, 200, { ok: false, locked: true, by: cur.name || cur.u, at: cur.at });
    LOCKS.set(key, { u: a.u.u, name: a.u.name || a.u.u, at: Date.now() });
    return send(res, 200, { ok: true, locked: false });
  }
  if (p === '/api/unlock' && m === 'POST') {
    const b = await readBody(req);
    const key = String(b.coll || '') + ':' + (+b.id || 0);
    const cur = LOCKS.get(key);
    if (cur && String(cur.u) === String(a.u.u)) LOCKS.delete(key);
    return send(res, 200, { ok: true });
  }
  if (p === '/api/locks' && m === 'GET') {
    const out = {};
    for (const [k, v] of LOCKS) { if (Date.now() - v.at > LOCK_TTL) { LOCKS.delete(k); continue; } out[k] = { by: v.name, at: v.at }; }
    return send(res, 200, { ok: true, locks: out });
  }

  /* 0.36.203: مزامنة بالفروق — الجهاز بيطلب التي تغيّر بعد الرقم التي عنده.
     لو الرقم قديم جدًا (أو غير معروف) بنرجّع full:1 وهو يعمل تحميل كامل. */
  if (p === '/api/state' && url.searchParams.get('since') != null) {
    try {
      const since = Math.max(0, +url.searchParams.get('since') || 0);
      const rev = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0;
      const MAXOPS = 20000;
      const pages = userPages(a.u);
      const all = pages === null || (a.u && a.u.role === 'dev');
      const _cfg0 = metaGet('cfg') || {};
      const mods = effMods(_cfg0), off = offColls(mods);
      const hideMoney = all ? false : !(pages.includes('hr') || pages.includes('payroll'));
      const okColl = c => !off.has(c) && (all || canColl(a.u, c));
      /* 0.36.203: لو حصل استرجاع بعد آخر مرة هذا الجهاز سحب، ياخد الحالة كاملة */
      try {
        const _rr = +(metaGet('restoreRev') || 0);
        if (_rr && since > 0 && since <= _rr) return send(res, 200, { ok: true, full: 1, rev: rev, version: getVer(), restored: 1 });
        if (_rr && since > _rr) metaSet('restoreRev', 0);
      } catch (_) { }
      const changed = since > 0 ? +st('SELECT COUNT(*) n FROM rec WHERE chg>?').get(since).n : 999999;
      if (since <= 0 || since > rev || changed > MAXOPS) {
        return send(res, 200, { ok: true, full: 1, rev: rev, version: getVer() });
      }
      const ops = {};
      for (const r of st('SELECT coll,json FROM rec WHERE chg>? ORDER BY chg').all(since)) {
        const c = r.coll;
        if (!okColl(c)) continue;
        let j = r.json;
        if (c === 'employees' && hideMoney) { try { const o = JSON.parse(j); for (const f of EMP_SECRET) delete o[f]; j = JSON.stringify(o); } catch (e) { } }
        (ops[c] = ops[c] || []).push(JSON.parse(j));
      }
      const del = {};
      for (const r of st('SELECT coll,id FROM rec_del WHERE chg>?').all(since)) {
        if (!okColl(r.coll)) continue;
        (del[r.coll] = del[r.coll] || []).push(+r.id);
      }
      return send(res, 200, { ok: true, full: 0, rev: rev, since: since, version: getVer(), ops: ops, del: del,
        cfg: (mods ? Object.assign({}, _cfg0, { mods: mods }) : undefined) });
    } catch (e) {
      log('delta failed: ' + e.message);
      return send(res, 200, { ok: true, full: 1, rev: 0, version: getVer() });
    }
  }

  if (p === '/api/state') {
    /* 0.36.203: الحالة بتتبني نص من SQLite وتتضغط مباشرة — لا يوجد كائنات JS ولا نسخة خام في الذاكرة.
       الكاش لكل مستخدم + طابور بناء واحد في المرة، فأول موجة فتح ما بتضاعفش الذاكرة. */
    try {
      const _gz = await getStateGz(a.u);
      if (wantsGzip(res)) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding', 'Content-Length': _gz.length });
        return res.end(_gz);
      }
      const _plain = zlib.gunzipSync(_gz);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': _plain.length });
      return res.end(_plain);
    } catch (e) {
      log('state stream failed, falling back:', e.message);
    }
  }
  if (p === '/api/metrics') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    const r = _mstat(); METRICS.clear();
    return send(res, 200, { ok: true, metrics: r, rssMB: Math.round(process.memoryUsage().rss / 1048576) });
  }
  if (p === '/api/state') return send(res, 200, { ok: true, version: getVer(), state: filterState(a.u, fullState()), lan: lanAddresses(), port: (server.address() || {}).port || PORT0,
    /* 0.36.130: المجموعات التي المستخدم هذا يقدر يكتب فيها — العميل بيرسل الفروق عليها فقط */
    writable: (a && isAdmin(a.u)) ? null : Object.keys(COLL_PAGES).filter(c => canColl(a.u, c)).concat(['audit']) });

  /* ---------- تحديث البرنامج (0.10.0) ---------- */
  if (p === '/api/update/check' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'التحديث للمطور فقط' });
    try {
      const info = await updater.check();
      metaSet('updCheck', { at: nowISO(), cur: APP_VER, latest: info.latest, newer: info.newer });
      st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'updateCheck', APP_VER + ' -> ' + info.latest);
      return send(res, 200, Object.assign({ ok: true }, info));
    } catch (e) {
      log('update check failed: url=' + ((e && e.url) || '') + ' code=' + ((e && e.code) || 'unknown') + ' ms=' + ((e && e.ms) || '') + ' err=' + e.message);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'updateCheckFail', ((e && e.code) || 'unknown') + ' ' + ((e && e.url) || '') + ' ' + ((e && e.ms) || '') + 'ms ' + e.message); } catch (_) { }
      return send(res, 200, { ok: false, code: (e && e.code) || 'unknown', url: (e && e.url) || '', ms: (e && e.ms) || 0, tries: (e && e.tries) || [], tags: (e && e.tags) || null, error: 'لا أعرف يتحقق من التحديث: ' + e.message });
    }
  }

  if (p === '/api/update/info') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'التحديث للمطور فقط' });
    return send(res, 200, {
      ok: true, ver: APP_VER, check: metaGet('updCheck') || null, apply: metaGet('updApply') || null,
      rollback: metaGet('updRollback') || null, rollbackDone: metaGet('updRollbackDone') || null,
      backup: metaGet('lbLast') || null, verify: metaGet('lbVerify') || null, copy: metaGet('lbCopy') || null,
      local: lbCfg(), lastResult: (() => { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'update', 'last-result.json'), 'utf8')); } catch (e) { return null; } })()
    });
  }

  /* تحديث من ملف (زيب على ذاكرة USB) — نفس مسار التحديث بالتحقق الكامل */
  if (p === '/api/update/file' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'التحديث للمطور فقط' });
    try {
      fs.mkdirSync(path.join(DATA, 'update'), { recursive: true });
      const dest = path.join(DATA, 'update', 'upload-' + Date.now() + '.zip');
      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(dest);
        let n = 0;
        req.on('data', c => { n += c.length; if (n > 120 * 1024 * 1024) { req.destroy(); reject(new Error('الملف كبير جدًا')); } });
        req.on('error', reject);
        ws.on('error', reject);
        ws.on('finish', resolve);
        req.pipe(ws);
      });
      writeUpdateExpect();
      /* 0.36.302 (بند ١٩): البصمة يجب أن تيجي مع الملف — من غيرها لا يوجد تثبيت */
      const _sha = String(req.headers['x-nh-sha256'] || '').trim();
      const r = await updater.apply({ port: (server.address() || {}).port || PORT0, who: a.u.u, file: dest, expectSha: _sha });
      try {
        metaSet('updApply', { at: nowISO(), from: APP_VER, to: r.to, by: a.u.u, backup: r.backup, kind: 'file' });
        st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'updateFile', APP_VER + ' -> ' + r.to + ' | backup ' + r.backup);
      } catch (_) {}
      send(res, 200, Object.assign({ ok: true }, r));
      log('update from file:', r.to, 'restarting');
      setTimeout(() => { process.exit(0); }, 1500);
      return;
    } catch (e) {
      try { for (const f of fs.readdirSync(path.join(DATA, 'update'))) if (/^upload-/.test(f)) fs.unlinkSync(path.join(DATA, 'update', f)); } catch (_) {}
      log('update from file failed:', e.message);
      return send(res, 200, { ok: false, error: e.message });
    }
  }

  /* ---------- التشغيل التلقائي مع ويندوز ---------- */
  if (p === '/api/service/status') {
    try { return send(res, 200, Object.assign({ ok: true, admin: isAdmin(a.u), dev: isDev(a.u) }, service.status())); }
    catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }
  if (p === '/api/service/install' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'التشغيل التلقائي للمطور فقط' });
    try {
      const svc = service.install((server.address() || {}).port || PORT0);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'serviceOn', 'auto start enabled'); } catch (_) {}
      return send(res, 200, Object.assign({ ok: true }, svc));
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }
  if (p === '/api/service/remove' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'التشغيل التلقائي للمطور فقط' });
    try {
      const svc = service.remove();
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'serviceOff', 'auto start disabled'); } catch (_) {}
      return send(res, 200, Object.assign({ ok: true }, svc));
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }

  /* 0.36.87: قبل أي تحديث بنسجّل أعداد البيانات المتوقعة — بعد الإقلاع لو الأعداد أقل، بنحذّر ونقول السبب */
  function writeUpdateExpect() {
    try {
      const rows = st('SELECT COUNT(*) c FROM rec').get().c;
      const users = st('SELECT COUNT(*) c FROM users').get().c;
      const d = path.join(DATA, 'update');
      fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, 'expect.json'), JSON.stringify({ rows: rows, users: users, from: APP_VER, at: nowISO() }, null, 2), 'utf8');
      log('update expect written rows=' + rows + ' users=' + users);
    } catch (e) { log('write expect failed', e.message); }
  }
  if (p === '/api/update/apply' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'التحديث للمطور فقط' });
    let r;
    writeUpdateExpect();
    try { r = await updater.apply({ port: (server.address() || {}).port || PORT0, who: a.u.u }); }
    catch (e) { log('update apply failed:', e.message); return send(res, 200, { ok: false, error: e.message }); }
    try {
      metaSet('updApply', { at: nowISO(), from: APP_VER, to: r.to, by: a.u.u, backup: r.backup, kind: r.kind || 'net' });
      st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'update', APP_VER + ' -> ' + r.to + ' | backup ' + r.backup);
    } catch (_) {}
    send(res, 200, Object.assign({ ok: true }, r));
    log('update: restarting for', r.to);
    setTimeout(() => { process.exit(0); }, 1500);
    return;
  }

  /* رجوع للنسخة السابقة (0.32.0) — بضغطة المدير فقط */
  if (p === '/api/update/rollback' && m === 'POST') {
    { const b = await readBody(req); if (!isDev(a.u) && !mmPassOk(b && b.p)) return send(res, 403, { ok: false, error: 'الرجوع لنسخة قديمة بحاجة باسورد حساب المطور (mm)' }); }
    let r;
    try { r = await updater.rollback({ port: (server.address() || {}).port || PORT0, who: a.u.u }); }
    catch (e) { log('rollback failed:', e.message); return send(res, 200, { ok: false, error: e.message }); }
    try {
      metaSet('updRollbackDone', { at: nowISO(), from: APP_VER, to: r.to, by: a.u.u });
      st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'rollback', APP_VER + ' -> ' + r.to);
    } catch (_) {}
    send(res, 200, Object.assign({ ok: true }, r));
    log('rollback: restarting for', r.to);
    setTimeout(() => { process.exit(0); }, 1500);
    return;
  }

  if (p === '/api/device' && m === 'POST') {
    const slot = tx(() => {
      const r = st('SELECT COALESCE(MAX(slot),0)+1 s FROM devices').get();
      st('INSERT INTO devices(slot,at,note) VALUES(?,?,?)').run(r.s, nowISO(), (req.socket.remoteAddress || '') + '');
      return r.s;
    });
    return send(res, 200, { ok: true, slot });
  }


/* ---------- 0.36.171: حماية التزامن على الخادم (مخزون + حجوزات) ----------
   المشكلة: جهازين بيقروا نفس الرصيد في نفس اللحظة ويصرفوا الاتنين، أو بيحجزوا نفس ميعاد الدكتور.
   الحل: الخادم نفسه يرفض العملية الأخرى قبل ما تُكتب — غير الشاشة. */
const r2s = n => Math.round((+n || 0) * 100) / 100;
function dbCollRows(coll) {
  try {
    return st('SELECT id,json FROM rec WHERE coll=?').all(String(coll))
      .map(x => { try { return JSON.parse(x.json); } catch (e) { return null; } }).filter(Boolean);
  } catch (e) { return []; }
}
function stockGuard(b) {
  const inc = (b.ops && b.ops.moves) || [];
  if (!inc.length) return [];
  const bal = {};
  dbCollRows('moves').forEach(m => {
    const q = +m.qty || 0; if (!m.item) return;
    bal[+m.item] = r2s((bal[+m.item] || 0) + (m.type === 'out' ? -q : q));
  });
  const out = [];
  for (const m of inc) {
    if (!m || !m.item) continue;
    const it = +m.item, q = +m.qty || 0;
    if (m.type === 'out') {
      const have = r2s(bal[it] || 0);
      if (q > have + 0.001) {
        const nm = (dbCollRows('items').find(x => +x.id === it) || {}).name || ('#' + it);
        out.push({ kind: 'stock', item: it, name: nm, need: q, have: have,
          msg: 'الرصيد ما يكفيش — ' + nm + ': المتاح ' + have + ' والمطلوب ' + q + ' (حد صرف في نفس اللحظة). الحفظة اترفضت بالكامل.' });
      } else bal[it] = r2s(have - q);
    } else bal[it] = r2s((bal[it] || 0) + q);
  }
  return out;
}
function apptGuard(b) {
  const inc = (b.ops && b.ops.appts) || [];
  if (!inc.length) return [];
  const dead = r => /cancel|ملغ|deleted/i.test(String((r && r.status) || ''));
  const keyOf = r => String(+r.doctor || 0) + '|' + String(r.date || '') + '|' + String(r.time || '').slice(0, 5);
  const slot = new Map();
  dbCollRows('appts').forEach(a => {
    if (!a || dead(a) || !a.doctor || !a.date || !a.time) return;
    slot.set(keyOf(a), +a.id);
  });
  const out = [];
  for (const a of inc) {
    if (!a || dead(a) || !a.doctor || !a.date || !a.time) continue;
    if (+a.overlap === 1) continue;              /* المدير أكّد التعارض صريح */
    const k = keyOf(a), ex = slot.get(k);
    if (ex != null && +ex !== +a.id) {
      const dn = (dbCollRows('doctors').find(d => +d.id === +a.doctor) || {}).name || ('#' + a.doctor);
      out.push({ kind: 'appt', id: +a.id, doctor: +a.doctor, date: a.date, time: a.time,
        msg: dn + ' عنده حجز في نفس الوقت (' + a.date + ' ' + String(a.time).slice(0, 5) + ') — الحجز هذا غير يُسجَّل.' });
    } else slot.set(k, +a.id);
  }
  return out;
}
function saveGuards(b) { return [].concat(stockGuard(b), apptGuard(b)); }

  /* 0.36.388: أرقام السجلات من الخادم — عدّاد ذري لكل مجموعة */
  if (p === '/api/nextid' && m === 'POST') {
    if (!a) return send(res, 401, { ok: false, error: 'سجّل الدخول أولًا' });
    if (metaGet('uuidMigFail')) return send(res, 503, { ok: false, error: 'قاعدة البيانات تحتاج ترحيلًا فاشلًا — راجع سجل الخادم' });
    const bb = await readBody(req);
    const list = Array.isArray(bb && bb.colls) ? bb.colls.slice(0, 20) : [];
    if (!list.length) return send(res, 400, { ok: false, error: 'colls مطلوبة' });
    const out = {};
    try {
      db.exec('BEGIN IMMEDIATE');
      for (const it of list) {
        const raw = String((it && it.coll) || '');
        const n = Math.max(1, Math.min(200, +(it && it.n) || 1));
        if (raw === 'fileno') { out.fileno = fileNoNext(n); continue; }
        const coll = raw.replace(/[^A-Za-z_]/g, '').slice(0, 40);
        if (!coll) continue;
        out[coll] = idSeqNext(coll, n);
      }
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch (_) { } log('nextid fail', e.message); return send(res, 500, { ok: false, error: 'تعذر توليد أرقام الآن' }); }
    return send(res, 200, { ok: true, ids: out, version: getVer() });
  }
  /* 0.442.21: صور المرضى — الملفات على القرص images/<patientId>/ وقاعدة البيانات تسجل المسار والوصف فقط */
  if (p === '/api/img/save' && m === 'POST') {
    const _a = auth(req); if (!_a) return send(res, 401, { ok: false, error: 'يلزم تسجيل الدخول' });
    let _b; try { _b = await readBody(req, 8 * 1024 * 1024); } catch (e) { return send(res, 413, { ok: false, error: 'الملف كبير' }); }
    const _pid = String(_b.patientId || '').replace(/[^0-9]/g, ''); if (!_pid) return send(res, 400, { ok: false, error: 'رقم المريض مطلوب' });
    const _mime = String(_b.mime || ''); if (!/^image\/(png|jpeg|jpg|webp)$/.test(_mime)) return send(res, 400, { ok: false, error: 'الملف ليس صورة مدعومة (PNG/JPG/WEBP)' });
    const _buf = Buffer.from(String(_b.dataUrl || '').replace(/^data:[^,]+,/, ''), 'base64');
    if (!_buf.length || _buf.length > 2 * 1024 * 1024) return send(res, 400, { ok: false, error: 'حجم الصورة أكبر من ٢ ميجا' });
    const _ext = _mime.indexOf('png') >= 0 ? '.png' : (_mime.indexOf('webp') >= 0 ? '.webp' : '.jpg');
    const _nm = String(_b.name || '').replace(/[^\w.\-]/g, '_').slice(0, 60).replace(/\.[a-z0-9]+$/i, '') || 'img';
    const _fn = Date.now().toString(36) + '-' + _nm + _ext;
    const _dir = path.join(IMG_ROOT, _pid);
    fs.mkdirSync(_dir, { recursive: true });
    fs.writeFileSync(path.join(_dir, _fn), _buf);
    let _th = '';
    if (_b.thumb) { const _tb = Buffer.from(String(_b.thumb).replace(/^data:[^,]+,/, ''), 'base64'); if (_tb.length && _tb.length < 512 * 1024) { fs.writeFileSync(path.join(_dir, 't-' + _fn), _tb); _th = 'images/' + _pid + '/t-' + _fn; } }
    return send(res, 200, { ok: true, file: 'images/' + _pid + '/' + _fn, thumb: _th, size: _buf.length });
  }
  /* 0.442.21: رفع ملف خام (PDF / DICOM / أي صيغة) بدون ضغط — سقف 200 ميجا للملف */
  if (p === '/api/img/put' && m === 'POST') {
    const _a = auth(req); if (!_a) return send(res, 401, { ok: false, error: 'يلزم تسجيل الدخول' });
    const _pid = String(req.headers['x-pid'] || '').replace(/[^0-9]/g, ''); if (!_pid) return send(res, 400, { ok: false, error: 'رقم المريض مطلوب' });
    const CAP = 200 * 1024 * 1024;
    const _buf = await new Promise((resolve, reject) => { let n = 0; const ch = []; req.on('data', c => { n += c.length; if (n > CAP) { reject(Object.assign(new Error('big'), { code: 413 })); try { req.destroy(); } catch (_) { } } else ch.push(c); }); req.on('end', () => resolve(Buffer.concat(ch))); req.on('error', reject); }).catch(() => null);
    if (!_buf) return send(res, 413, { ok: false, error: 'الملف أكبر من ٢٠٠ ميجا — لم يُحفظ' });
    if (!_buf.length) return send(res, 400, { ok: false, error: 'الملف فارغ' });
    const _orig = decodeURIComponent(String(req.headers['x-name'] || 'file')).replace(/[^\w.\-]+/g, '_').slice(-80);
    const _ext = ((_orig.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0] || '').toLowerCase();
    const _base = (_orig.replace(/\.[A-Za-z0-9]{1,8}$/, '') || 'file').slice(0, 40) || 'file';
    const _fn = Date.now().toString(36) + '-' + _base + _ext;
    const _dir = path.join(IMG_ROOT, _pid);
    fs.mkdirSync(_dir, { recursive: true });
    fs.writeFileSync(path.join(_dir, _fn), _buf);
    return send(res, 200, { ok: true, file: 'images/' + _pid + '/' + _fn, size: _buf.length });
  }
  /* 0.442.21: إجمالي حجم مجلد الصور وعدد الملفات */
  if (p === '/api/img/stats' && m === 'GET') {
    const _a = auth(req); if (!_a) return send(res, 401, { ok: false, error: 'يلزم تسجيل الدخول' });
    let cnt = 0, bytes = 0; const per = {};
    try { const root = IMG_ROOT; if (fs.existsSync(root)) { for (const d of fs.readdirSync(root)) { const dp = path.join(root, d); if (!fs.statSync(dp).isDirectory()) continue; let pb = 0; for (const fn of fs.readdirSync(dp)) { if (fn.startsWith('t-')) continue; try { const st = fs.statSync(path.join(dp, fn)); if (st.isFile()) { cnt++; bytes += st.size; pb += st.size; } } catch (_) { } } per[d] = pb; } } } catch (_) { }
    return send(res, 200, { ok: true, count: cnt, bytes: bytes, perPatient: per });
  }
  if (p.startsWith('/api/img/file/') && m === 'GET') {
    const _a = auth(req); if (!_a) return send(res, 401, { ok: false, error: 'يلزم تسجيل الدخول' });
    const rel = decodeURIComponent(p.slice('/api/img/file/'.length));
    if (!/^images\/\d+\/[A-Za-z0-9._-]+$/.test(rel)) return send(res, 400, { ok: false, error: 'مسار غير صالح' });
    const fp = path.join(IMG_ROOT, rel.replace(/^images\//, ''));
    if (!fs.existsSync(fp)) return send(res, 404, { ok: false, error: 'الصورة غير موجودة على القرص' });
    const _ct = /\.png$/i.test(fp) ? 'image/png' : (/\.webp$/i.test(fp) ? 'image/webp' : (/\.jpe?g$/i.test(fp) ? 'image/jpeg' : (/\.pdf$/i.test(fp) ? 'application/pdf' : (/\.dcm$/i.test(fp) ? 'application/dicom' : 'application/octet-stream'))));
    const _dl = /[?&]dl=1/.test(req.url || '');
    const _hd = { 'Content-Type': _ct, 'Cache-Control': 'private, max-age=3600' };
    if (_dl) _hd['Content-Disposition'] = 'attachment; filename="' + path.basename(fp).replace(/[^A-Za-z0-9._-]/g, '_') + '"';
    res.writeHead(200, _hd);
    return res.end(fs.readFileSync(fp));
  }
  if (p === '/api/img/check' && m === 'POST') {
    const _a = auth(req); if (!_a) return send(res, 401, { ok: false, error: 'يلزم تسجيل الدخول' });
    let _b; try { _b = await readBody(req); } catch (e) { return send(res, 400, { ok: false, error: 'طلب غير صالح' }); }
    const _files = Array.isArray(_b.files) ? _b.files : [];
    const missing = _files.filter(f => /^images\/\d+\/[A-Za-z0-9._-]+$/.test(String(f)) && !fs.existsSync(path.join(IMG_ROOT, String(f).replace(/^images\//, ''))));
    return send(res, 200, { ok: true, missing: missing, total: _files.length });
  }
  if (p === '/api/save' && m === 'POST') {
    const _t0 = Date.now();
    const b = await readBody(req);
    res._pA = Date.now() - _t0;
    const saveId = String(b.saveId || '');
    if (!saveId) return send(res, 400, { ok: false, error: 'saveId مطلوب' });
    /* 0.442.3: نقل الدم بلا شاهد موظف مسجّل مرفوض على الخادم */
    try {
      const admRows = (b.ops && b.ops.admissions) || [];
      for (const ar of admRows) {
        const bl = (ar && ar.blood) || [];
        for (const e of bl) {
          if (e && String(e.step || '') === 'نقل دم' && !(+e.witnessId > 0)) {
            return send(res, 403, { ok: false, error: 'نقل الدم بلا شاهد موظف مسجّل مرفوض — اختر الشاهد من الموظفين' });
          }
        }
      }
    } catch (e) { }
    const dup = st('SELECT 1 x FROM saves WHERE save_id=?').get(saveId);
    if (dup) return send(res, 200, { ok: true, version: getVer(), dup: true });
    // منع تصادم الأرقام بين الأجهزة
    /* صلاحيات الكتابة: ممنوع تكتب في مجموعة ليست لديك صلاحية */
    if (!isAdmin(a.u)) {
      /* 0.36.130: الحفظ ما بيضيعش كله لأن كوليكشن واحد غير من حق المستخدم.
         الكوليكشنز المرفوضة تُزال من الطلب، والباقي يُحفظ، والرد بيرجّع قائمة «skipped»
         لأن الشاشة تقول للمستخدم ما التي اتخطى. أي فعل حساس (خصم/حذف/سعر/تقفيل/رد/مخزون/مصروف)
         بعد يُرفض بـ403 من فحص الفعل التي تحت. */
      const skipped = [], denied = [];
      const _allowAny = [];   /* 0.36.130: مجموعات مسموحة لأي مستخدم (فاضية حاليًا) */
      const _recExists = (coll, id) => { try { return !!st('SELECT 1 x FROM rec WHERE coll=? AND id=?').get(String(coll), +id); } catch (e) { return false; } };
      /* مجموعة غير من حق المستخدم:
         · لو كل التي باعته سجلات موجودة عنده على الخادم (بيانات داخلية مثل الحسابات والبنوك) → بتتخطى بصمت والحفظ بيكمل.
         · لو يحاول يعمل سجل جديد أو يمسح → 403 برسالة واضحة. */
      /* 0.36.138: مجموعات مرجعية (محافظات/إعدادات/عدّادات) بتتخطى بهدوء لأي مستخدم —
         غير بيانات يكتبها الموظف، وكانت بتفشّل حفظ الإقفال والفاتورة عند غير المدير */
      const META_COLLS = ['govs', 'cfg', '_id', 'ids'];
      /* 0.36.411: سجل التدقيق. كان أي دور غير المدير (دكتور/استقبال/تمريض) بيكتب سطر تدقيق
         في الحفظ، والخادم يرفض المجموعة (صفحتها settings/reports) فيرفض الحفظ كله — يعني
         أي إجراء بيسجل تدقيق كان بيمنع حفظ بيانات المريض/الطلب. بقت تُتخطى بهدوء. */
      /* سجل التدقيق مقبول من أي مستخدم (سجل إجراءاته هو)، وبيتخزن باسمه من الجلسة */
      if (b.ops && b.ops.audit) {
        b.ops.audit = b.ops.audit.map(r => Object.assign({}, r, { by: String(a.u.u || ''), at: r.at || nowISO() }));
      }
      for (const coll in (b.ops || {})) {
        if (META_COLLS.includes(coll)) { skipped.push(coll); delete b.ops[coll]; if (b.newIds) delete b.newIds[coll]; continue; }
        if (coll === 'audit') continue;   /* 0.36.411: سجل تدقيق المستخدم نفسه — مقبول دائمًا */
        if (_allowAny.includes(coll) || canColl(a.u, coll)) continue;
        const rows = b.ops[coll] || [];
        const allKnown = rows.length > 0 && rows.every(r => r && r.id != null && _recExists(coll, r.id));
        /* 0.36.207: تعديل سجل موجود في مجموعة بحاجة فعل (مثل تعديل مدفوع فاتورة) ما يتخطاش بصمت —
           يترفض 403 صريح بدل 200 مع «skipped» */
        if (allKnown && NEW_ACT[coll] && !hasAct(a.u, NEW_ACT[coll])) { denied.push(coll); delete b.ops[coll]; if (b.newIds) delete b.newIds[coll]; }
        else if (allKnown) { skipped.push(coll); delete b.ops[coll]; if (b.newIds) delete b.newIds[coll]; }
        else denied.push(coll);
      }
      for (const coll in (b.del || {})) if (!_allowAny.includes(coll) && !canColl(a.u, coll)) denied.push(coll);
      const meta = b.meta || {};
      const pages = userPages(a.u) || [];
      /* عدّادات الأرقام (fileno/invno/…) بتتحدث لأي مستخدم من غير صلاحية الإعدادات —
         من غيرها إنشاء مريض أو فاتورة كان يرجع 403 ويفشل الحفظ كله. أي إعداد تاني يجب أن يكون صلاحية. */
      if (meta.cfg && !pages.includes('settings')) {
        const _picked = {}, _other = [];
        for (const k in meta.cfg) { if (/no$/i.test(k) && typeof meta.cfg[k] === 'number') _picked[k] = meta.cfg[k]; else _other.push(k); }
        delete b.meta.cfg;
        if (Object.keys(_picked).length) b._cfgCounters = _picked;
        /* أي إعداد حقيقي (غير عدّاد رقم) بيتخطى بصمت — شاشة الإعدادات أصلاً غير متاحة لغير المدير،
           والعميل يعمل تعديلات محلية على cfg (مثل أنواع الغرف الافتراضية) غير المفروض تفشل الحفظ. */
        if (_other.length) skipped.push('cfg');
      }
      /* 0.36.138: المحافظات مرجع للقراءة فقط — كانت بتفشّل حفظ الإقفال/الفاتورة عند غير المدير */
      if (meta.govs && !pages.includes('settings')) { delete b.meta.govs; skipped.push('govs'); }
      if (denied.length) {
        const uniq = Array.from(new Set(denied));
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyWrite', uniq.join(',')); } catch (_) {}
        log('deny write', a.u.u, uniq.join(','));
        return send(res, 403, { ok: false, error: 'ليست لديك صلاحية التعديل: ' + uniq.join('، ') });
      }
      if (skipped.length) {
        const uniq = Array.from(new Set(skipped));
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'skipWrite', uniq.join(',')); } catch (_) {}
        log('skip write', a.u.u, uniq.join(','));
        b._skipped = uniq;
      }
      /* 0.36.123: فحص الفعل نفسه (خصم/حذف/تقفيل/رد/سعر/مخزون/مصروف) */
      const vActs = actViolations(a.u, b);
      /* 0.36.411: نشيل السطور المتخطاة من الطلب قبل الحفظ */
      if(b._skipRows && b._skipRows.length){
        /* 0.36.411: السطر المرفوض يُزال من الطلب ويتقال للعميل بالاسم والسبب،
           ومايتحسبش «مجموعة ممنوعة» — وإلا العميل يبطل يرسل المجموعة كلها بعد أول سطر مرفوض. */
        b._rejRows = [];
        for(const sk of b._skipRows){
          if(b.ops && b.ops[sk.coll]) b.ops[sk.coll] = b.ops[sk.coll].filter(r => !(r && +r.id === +sk.id));
          b._rejRows.push({ coll: sk.coll, id: sk.id, why: sk.why, msg: sk.msg || '' });
        }
        delete b._skipRows;
      }
      if (vActs.length) {
        /* 0.36.203: الرسالة كانت بتسرد كل سجل مرفوض (مئات الأسطر) — بنقصّرها لـ3 أسباب × 80 حرف */
        const lbl = Array.from(new Set(vActs.map(x => String(x.why || '')))).slice(0, 3).map(w => w.slice(0, 80)).join(' | ')
          + (vActs.length > 3 ? (' و' + (vActs.length - 3) + ' غيرها') : '');
        const acts = Array.from(new Set(vActs.map(x => x.act))).join(',');
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyAct', acts + ' :: ' + lbl); } catch (_) {}
        log('deny act', a.u.u, acts);
        return send(res, 403, { ok: false, error: 'ليست لديك صلاحية هذه العملية: ' + lbl, acts: Array.from(new Set(vActs.map(x => x.act))) });
      }
    }
    /* 0.36.140: بوابة المطابقة الثلاثية — السداد ممنوع قبل اعتماد الفرق */
    const _mB = matchBlock(b);
    if (_mB.length) {
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyMatch', _mB.join(' | ')); } catch (_) {}
      log('deny match', a.u.u, _mB.join(' | '));
      return send(res, 403, { ok: false, error: 'ممنوع السداد: ' + _mB.join('، ') + ' — يجب أن يكون اعتماد الفرق من المدير أو مدير الحسابات بسبب مكتوب من شاشة فاتورة الشراء.' });
    }
    res._pB = Date.now() - _t0;
    /* 0.36.171: حماية التزامن — مخزون وحجوزات: العملية الأخرى تُرفض قبل أي كتابة */
    const _gv = saveGuards(b);
    if (_gv.length) {
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denySync', JSON.stringify(_gv.map(x => x.kind + ':' + (x.item || x.id)))); } catch (_) {}
      /* 0.36.203: ممنوع نكتب بيانات مرضى/أصناف كاملة في السجل — سطر واحد قصير يكفي */
      log('deny sync', a.u.u, _gv.slice(0, 3).map(x => String(x.msg || '').slice(0, 100)).join(' | ') + (_gv.length > 3 ? (' +' + (_gv.length - 3)) : ''));
      return send(res, 409, { ok: false, error: _gv[0].msg, guard: _gv[0].kind, items: _gv });
    }
    /* 0.34.0: قبل أي حفظ بيمسح جزء كبير من البيانات، ننفّذ نسخة أمان على القرص الأول.
       لو حصل مسح بغير الصحيحة (جهاز قديم/تبديل مستخدم/خادم رجع فاضي) البيانات ترجع بضغطة. */
    let preSnap = '';
    try {
      const dels = {};
      for (const coll in (b.del || {})) dels[coll] = (b.del[coll] || []).length;
      let risky = null;
      for (const coll in dels) {
        if (dels[coll] < 3) continue;
        const total = st('SELECT COUNT(*) c FROM rec WHERE coll=?').get(String(coll)).c;
        if (total && dels[coll] / total >= 0.2) { risky = { coll: coll, del: dels[coll], total: total }; break; }
      }
      if (risky) {
        preSnap = 'predelete-' + ymd() + '-' + String(Date.now()).slice(-6) + '.db';
        db.exec("VACUUM INTO '" + path.join(BKD, preSnap).replace(/'/g, "''") + "'");
        log('pre-delete snapshot', preSnap, risky.coll, risky.del + '/' + risky.total);
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'preDeleteSnapshot', preSnap + ' ' + risky.coll + ' ' + risky.del + '/' + risky.total); } catch (_) {}
      }
    } catch (e) { log('snapshot failed', e.message); }
    /* 0.36.83: حماية تعارض على مستوى السجل — كل سجل له rev، والحفظ الأقدم يُرفض */
    /* 0.36.143: ترقيم المستندات على الخادم — الرقم بيتحجز داخل الحفظ نفسه:
       لا يوجد تكرار (عداد ذري) ولا يوجد فجوات (لو الحفظ فشل بعد كذلك الرقم غير يُحفظ معاه شيء) */
    let _assigned = [];
    if (Array.isArray(b.wantNos) && b.wantNos.length) {
      const upNo = st('INSERT INTO docno(code,year,last) VALUES(?,?,1) ON CONFLICT(code,year) DO UPDATE SET last=last+1 RETURNING last');
      for (const w of b.wantNos) {
        try {
          if (!w || !w.coll || w.id == null || !w.code) continue;
          const row = ((b.ops || {})[w.coll] || []).find(r => r && +r.id === +w.id);
          if (!row) continue;
          const yr = +(String(w.date || row.date || row.dateIn || '').slice(0, 4)) || new Date().getFullYear();
          const code = String(w.code).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
          if (!code) continue;
          const got = upNo.get(code, yr);
          const seq = got && got.last != null ? +got.last : 1;
          const no = code + '-' + yr + '-' + String(seq).padStart(4, '0');
          row.no = no;
          try { delete row._wn; } catch (e) { }
          _assigned.push({ coll: w.coll, id: +w.id, no: no });
        } catch (e) { log('docno fail', e.message); }
      }
    }
    const HARD_COLLS = ['invoices','pays','refunds','expenses','moves','closings','supPays','claims','compPays','jrnl','charges','poRecvs','purchases','banks','payrolls'];
    /* 0.36.389: مجموعات إضافة-فقط (سجل التدقيق وأي سجل أحداث) ما بتعملش تعارض أبدًا —
       معرّفها فريد عالميًا من العميل، ولو اتكرر الـuuid يتجاهل بدل ما يوقف الحفظ. */
    const APPEND_ONLY = new Set(['audit','msgs','instrs']);
    const conflicts = [];
    const incoming = {};
    for (const coll in (b.ops || {})) for (const r of b.ops[coll]) if (r && r.id != null) incoming[coll + ':' + (+r.id)] = JSON.stringify(r);
    /* 0.36.388: عميل قديم بيرسل سجلات جديدة بلا uuid → 426 برسالة عربية تفتح شاشة التحديث */
    try {
      const _noU = [];
      for (const coll in (b.ops || {})) for (const r of b.ops[coll]) {
        if (!r || r.id == null || r.uuid) continue;
        const _isNew = (b.newIds && b.newIds[coll] || []).some(x => +x === +r.id);
        if (_isNew) _noU.push(coll + ':' + r.id);
      }
      if (_noU.length) {
        return send(res, 426, { ok: false, code: 'needUuid', needUpdate: true,
          error: 'النسخة التي على هذا الجهاز قديمة — يجب أن تحدّث البرنامج قبل ما تسجّل بيانات جديدة.',
          items: _noU.slice(0, 8) });
      }
      if (metaGet('uuidMigFail')) {
        return send(res, 503, { ok: false, error: 'قاعدة البيانات تحتاج ترحيلًا فاشلًا — أوقف الخادم وراجع السجل' });
      }
    } catch (e) { log('uuid guard', e.message); }
    const ins = b.newIds || {};
    /* 0.36.197: الفاتورة الإلكترونية — ممنوع UUID مكرر أو رقمين عالميين لنفس الفاتورة */
    for (const r of (b.ops && b.ops.eiDocs) || []) {
      if (!r || r.id == null || !r.uuid) continue;
      const _ei = st("SELECT id,json FROM rec WHERE coll='eiDocs'").all();
      for (const x of _ei) {
        if (+x.id === +r.id) continue;
        let o; try { o = JSON.parse(x.json); } catch (_) { continue; }
        if (o.uuid && String(o.uuid) === String(r.uuid)) {
          try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyEiDup', JSON.stringify({ uuid: r.uuid, id: +x.id })); } catch (_) { }
          return send(res, 409, { ok: false, error: 'UUID مكرر — الرقم هذا مسجل لفاتورة تانية', guard: 'eiDup', uuid: o.uuid });
        }
        if (o.uuid && +o.inv === +r.inv) {
          return send(res, 409, { ok: false, error: 'الفاتورة لها UUID بالفعل — ' + o.uuid, guard: 'eiDup', uuid: o.uuid, serial: o.serial || '' });
        }
      }
    }
    /* 0.36.196: إقفال اليوم من جهازين = إقفالة واحدة — رسالة واضحة برقم الإقفالة الأولى (حتى لو نفس الـid) */
    for (const r of (b.ops && b.ops.closings) || []) {
      if (!r || r.id == null || r.canceled) continue;
      const _d = String(r.date || '').slice(0, 10), _sc = String(r.scope || 'day');
      const hit = st("SELECT id,json FROM rec WHERE coll='closings'").all().find(x => {
        let o; try { o = JSON.parse(x.json); } catch (_) { return false; }
        if (o.canceled) return false;
        return String(o.date || '').slice(0, 10) === _d && String(o.scope || 'day') === _sc;
      });
      if (hit) {
        let o = {}; try { o = JSON.parse(hit.json); } catch (_) { }
        const msg = 'اليوم مقفول بالفعل — الإقفالة رقم ' + (o.no || ('#' + hit.id)) + (o.by ? ' (بواسطة ' + o.by + ')' : '');
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyCloseDup', JSON.stringify({ id: +hit.id, no: o.no || '' })); } catch (_) { }
        return send(res, 409, { ok: false, error: msg, guard: 'closing', closing: { id: +hit.id, no: o.no || '', by: o.by || '', date: _d, scope: _sc }, version: getVer() });
      }
    }
    for (const coll in ins) {
      if (APPEND_ONLY.has(String(coll))) continue;
      for (const id of ins[coll]) {
        const ex = st('SELECT json FROM rec WHERE coll=? AND id=?').get(coll, +id);
        if (ex && ex.json !== incoming[coll + ':' + (+id)]) conflicts.push({ coll, id: +id, why: 'same-new-id' });
      }
    }
    const mergedOut = [];
    const _skipKeys = { rev: 1, updatedAt: 1, updatedBy: 1, updated_at: 1, _base: 1, _wn: 1 };
    const _diff = (a, bb) => Object.keys(a || {}).filter(k => !_skipKeys[k] && JSON.stringify(a[k]) !== JSON.stringify(bb ? bb[k] : undefined));
    for (const coll in (b.ops || {})) for (const r of b.ops[coll]) {
      if (!r || r.id == null) continue;
      if (APPEND_ONLY.has(String(coll))) {
        /* نفس الـuuid موجود؟ يبقى مكرر — يتجاهل بهدوء */
        if (r.uuid) { const _u = st('SELECT 1 x FROM uuid_map WHERE uuid=?').get(String(r.uuid)); if (_u) continue; }
        /* الرقم مشغول بسجل تاني (جهاز آخر)؟ يبقى نديها رقمًا جديدًا بدل ما نكتب فوق سطر حد */
        const _ex2 = st('SELECT json FROM rec WHERE coll=? AND id=?').get(String(coll), +r.id);
        if (_ex2) {
          let _other = null; try { _other = JSON.parse(_ex2.json); } catch (e) { }
          if (!_other || String(_other.uuid || '') !== String(r.uuid || '')) {
            try { r.id = idSeqNext(String(coll), 1)[0]; } catch (e) { }
          }
        }
      }
      const ex = st('SELECT json FROM rec WHERE coll=? AND id=?').get(String(coll), +r.id);
      if (!ex) continue;
      let prev = null; try { prev = JSON.parse(ex.json); } catch (_) {}
      const prevRev = +(prev && prev.rev || 0);
      const myRev = +(r.rev || 0);
      /* 0.36.196: القرار من الحقول التي المستخدم عدّلها فقط — غير من الـrev.
         كل حقل بييجي مع قيمته الأصلية التي المستخدم شافها وقت ما بدأ يعدّل:
         - الخادم مثل الأصل → اكتب
         - الخادم مثل التي الجهاز عايزه → لا يوجد شيء
         - الخادم أصبح شيء تانية → تعارض على الحقل هذا فقط
         الحقول التي المستخدم ما لمسهاش مبتتكتبش خالص، ففورم قديم مستحيل يمحو تعديل جهاز تاني. */
      const _bk = String(coll) + '|' + (+r.id);
      const base = (b.bases && b.bases[_bk] && typeof b.bases[_bk] === 'object') ? b.bases[_bk] : ((r._base && typeof r._base === 'object') ? r._base : null);
      const pset = (b.patches && b.patches[_bk]) ? b.patches[_bk] : null;
      if (prevRev > 0 && HARD_COLLS.indexOf(String(coll)) >= 0 && base && +(base.rev || 0) < prevRev) {
        conflicts.push({ coll: String(coll), id: +r.id, mine: myRev, theirs: prevRev, fields: ['*'], hard: true,
          by: (prev && prev.updatedBy) || '', at: (prev && prev.updatedAt) || '',
          label: (prev && (prev.no || prev.name || prev.t || '')) || '',
          rec: (conflicts.length < 6 ? prev : undefined) });
        continue;
      }
      if (pset && Object.keys(pset).length) {
        const merged = Object.assign({}, prev);
        const bad = [];
        for (const k of Object.keys(pset)) {
          const cell = pset[k] || {};
          const cur = prev[k], want = cell.v, was = (cell.b === undefined ? null : cell.b);
          if (JSON.stringify(cur) === JSON.stringify(want)) continue;
          if (JSON.stringify(cur === undefined ? null : cur) === JSON.stringify(was)) merged[k] = want;
          else bad.push({ k: k, mine: want, theirs: (cur === undefined ? null : cur) });
        }
        if (bad.length) {
          conflicts.push({ coll: String(coll), id: +r.id, mine: myRev, theirs: prevRev, fields: bad.map(x => x.k),
            mineVals: bad.map(x => ({ k: x.k, v: x.mine })), theirVals: bad.map(x => ({ k: x.k, v: x.theirs })),
            by: (prev && prev.updatedBy) || '', at: (prev && prev.updatedAt) || '',
            label: (prev && (prev.no || prev.name || prev.t || '')) || '',
            rec: (conflicts.length < 6 ? prev : undefined) });
          continue;
        }
        merged.rev = prevRev + 1;
        Object.keys(r).forEach(k => { delete r[k]; });
        Object.assign(r, merged);
        mergedOut.push({ coll: String(coll), id: +r.id, row: merged, merged: !!(base && _diff(prev, base).length) });
        continue;
      }
      if (base && prevRev > 0) {
        const theirF = _diff(prev, base), mineF = _diff(r, base);
        if (!theirF.length) {
          /* الخادم ما تغيّرش عن الأساس — لا يوجد تعارض، فقط نضمن إن الـrev طالع */
          if (myRev <= prevRev) r.rev = prevRev + 1;
        } else {
          const overlap = mineF.filter(k => theirF.indexOf(k) >= 0);
          if (!overlap.length) {
            const merged = Object.assign({}, prev);
            mineF.forEach(k => { merged[k] = r[k]; });
            merged.rev = prevRev + 1;
            Object.keys(r).forEach(k => { delete r[k]; });
            Object.assign(r, merged);
            mergedOut.push({ coll: String(coll), id: +r.id, row: merged, merged: true });
            continue;
          }
          conflicts.push({ coll: String(coll), id: +r.id, mine: myRev, theirs: prevRev, fields: overlap,
            by: (prev && prev.updatedBy) || '', at: (prev && prev.updatedAt) || '',
            label: (prev && (prev.no || prev.name || prev.t || '')) || '',
            mineVals: overlap.map(k => ({ k: k, v: r[k] })), theirVals: overlap.map(k => ({ k: k, v: prev[k] })),
            rec: (conflicts.length < 6 ? prev : undefined) });
          continue;
        }
      }
      if (prevRev > 0 && myRev <= prevRev) {
        conflicts.push({ coll: String(coll), id: +r.id, mine: myRev, theirs: prevRev,
          by: (prev && prev.updatedBy) || '', at: (prev && prev.updatedAt) || '',
          label: (prev && (prev.no || prev.name || prev.t || '')) || '',
          rec: (conflicts.length < 6 ? prev : undefined) });
      }
    }
    if (conflicts.length) {
      const hard = conflicts.some(c => HARD_COLLS.indexOf(String(c.coll)) >= 0);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'conflict',
        JSON.stringify({ n: conflicts.length, hard, colls: conflicts.map(c => c.coll + ':' + c.id) })); } catch (_) {}
      try {
        fs.writeFileSync(path.join(DATA, 'last-error.txt'),
          nowISO() + ' conflict by ' + (a.u && a.u.u) + ' hard=' + hard + ' ' +
          JSON.stringify(conflicts.map(c => ({ coll: c.coll, id: c.id, mine: c.mine, theirs: c.theirs, by: c.by, at: c.at }))) + '\n', 'utf8');
      } catch (_) {}
      return send(res, 409, { ok: false, error: 'conflict', hard, conflicts, version: getVer(), boot: BOOT_ID });
    }
    let out;
    try {
      out = tx(() => {
        let n = 0;
        const up = st('INSERT INTO rec(coll,id,json) VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET json=excluded.json');
        const dl = st('DELETE FROM rec WHERE coll=? AND id=?');
        for (const coll in (b.ops || {})) for (const r of b.ops[coll]) {
          if (!r || r.id == null) continue;
          /* 0.36.391: لا يصل مريض للخادم بلا رقم ملف — لو جه أوفلاين بلا رقم، الخادم يدّيه رقمًا
             من عدّاده ويرجّعه للعميل في nos، فمفيش سجل برقم ملف فاضي على الخادم. */
          if (String(coll) === 'patients' && !String(r.no == null ? '' : r.no).trim()) {
            try { r.no = String(fileNoNext(1)[0]); _assigned.push({ coll: 'patients', id: +r.id, no: r.no }); } catch (_) { }
          }
          /* 0.36.196: إقفال اليوم من جهازين = إقفالة واحدة — الفحص داخل نفس المعاملة */
          if (String(coll) === 'closings' && !r.canceled) {
            const _d = String(r.date || '').slice(0, 10), _sc = String(r.scope || 'day');
            /* 0.36.392: ما ينفعش تقفّل اليوم ويوجد فيه فواتير مفتوحة (اتحصّل منها أقل من إجماليها) —
               إلا بموافقة مدير مع سبب مسجل. */
            /* 0.36.392: لا إقفال بدون عدّ نقدية فعلي — الفرق الوهمي «صفر» كان يخفي العجز */
            if (r.cashActual == null || r.cashActual === '') {
              const e7 = new Error('اكتب النقدية الفعلية التي عدّيتها في الدرج قبل الإقفال');
              e7.noCount = { date: _d, scope: _sc };
              throw e7;
            }
            if (_sc === 'day' && !r.overReason) {
              let _open = [];
              try {
                _open = st("SELECT id,json FROM rec WHERE coll='invoices'").all().filter(function (x) {
                  try {
                    const o = JSON.parse(x.json);
                    if (!o || o.canceled) return false;
                    if (String(o.date || '').slice(0, 10) !== _d) return false;
                    return (+(o.total || 0) - +(o.paid || 0)) > 0.5;
                  } catch (_) { return false; }
                });
              } catch (_) { }
              if (_open.length) {
                const e6 = new Error('يوجد ' + _open.length + ' فاتورة مفتوحة في هذا اليوم — حصّلها أو خُذ موافقة المدير مع سبب');
                e6.openInv = { date: _d, count: _open.length, ids: _open.slice(0, 10).map(x => +x.id) };
                throw e6;
              }
            }
            const _dup = st("SELECT id,json FROM rec WHERE coll='closings'").all().find(x => {
              if (+x.id === +r.id) return false;
              let o; try { o = JSON.parse(x.json); } catch (_) { return false; }
              if (o.canceled) return false;
              return String(o.date || '').slice(0, 10) === _d && String(o.scope || 'day') === _sc;
            });
            if (_dup) {
              let o = {}; try { o = JSON.parse(_dup.json); } catch (_) { }
              const err = new Error('اليوم مقفول بالفعل — الإقفالة رقم ' + (o.no || ('#' + _dup.id)) + (o.by ? ' (بواسطة ' + o.by + ')' : ''));
              err.dupClose = { id: +_dup.id, no: o.no || '', by: o.by || '', date: _d, scope: _sc };
              throw err;
            }
          }
          /* 0.36.379: رقم الفاتورة من الخادم — أي فاتورة توصل بلا رقم تاخد الرقم التالي داخل نفس المعاملة،
             بنفس صيغة العميل (INV-n) لأن الويب والـAPK يحسبوا نفس الأرقام. الفاتورة التي جاية برقمها ما تتلمسش. */
          if (String(coll) === 'invoices') {
            const _noIn = (typeof r.no === 'string') ? r.no.trim() : (r.no == null ? '' : String(r.no).trim());
            if (!_noIn) { r.no = nextInvoiceNo(); _assigned.push({ coll: 'invoices', id: +r.id, no: r.no }); }
          }
          /* 0.36.392: فاتورة عليها تحصيل لا تُلغى — إلغاؤها كان يخفي الإيراد ويترك الأموال في الخزنة */
          if (String(coll) === 'invoices' && r.canceled) {
            const _pj = st('SELECT json FROM rec WHERE coll=? AND id=?').get('invoices', +r.id);
            let _pv = null; try { _pv = JSON.parse(_pj.json); } catch (_) { }
            const _wasCanceled = !!(_pv && _pv.canceled);
            const _paid = Math.max(+(r.paid || 0), +((_pv && _pv.paid) || 0));
            let _pays = 0;
            try {
              _pays = st("SELECT json FROM rec WHERE coll='pays'").all().filter(function (x) {
                try { const o = JSON.parse(x.json); return o && !o.canceled && +o.inv === +r.id; } catch (_) { return false; }
              }).length;
            } catch (_) { }
            if (!_wasCanceled && (_paid > 0 || _pays > 0)) {
              const e3 = new Error('الفاتورة عليها تحصيل — لا تُلغى قبل رد نقدي أو إشعار دائن');
              e3.paidInv = { id: +r.id, no: r.no || '', paid: _paid, pays: _pays };
              throw e3;
            }
          }
          /* 0.36.392: تليفون المريض إجباري وفريد على الخادم — جهازين سجلوا نفس الرقم في نفس اللحظة = ملفان */
          if (String(coll) === 'patients' && !r.deleted) {
            const _ph = String(r.phone == null ? '' : r.phone).replace(/[^0-9]/g, '');
            /* 0.36.409: قاعدة محمد الثابتة تُفرض من الخادم على إنشاء المريض — ٣ كلمات وتليفون إجباري */
            let _isNewPat = false;
            try { _isNewPat = !st('SELECT 1 x FROM rec WHERE coll=? AND id=?').get('patients', +r.id); } catch (_) { }
            if (_isNewPat) {
              const _nm = String(r.name || '').replace(/\s+/g, ' ').trim();
              if (_nm.split(' ').filter(Boolean).length < 3) {
                const e6 = new Error('اسم المريض يجب أن يكون ٣ كلمات على الأقل');
                e6.badName = { id: +r.id, name: _nm };
                throw e6;
              }
              if (!_ph) {
                const e7 = new Error('تليفون المريض إجباري — ١١ رقمًا يبدأ بـ 01');
                e7.badPhone = { id: +r.id, phone: '' };
                throw e7;
              }
            }
            if (_ph) {
              if (!/^01[0-9]{9}$/.test(_ph)) {
                const e4 = new Error('رقم التليفون يجب أن يكون ١١ رقم ويبدأ بـ 01');
                e4.badPhone = { id: +r.id, phone: _ph };
                throw e4;
              }
              const _own = st('SELECT id FROM phones WHERE phone=?').get(_ph);
              if (_own && +_own.id !== +r.id) {
                let _nm = ''; try { const _o = JSON.parse(st('SELECT json FROM rec WHERE coll=? AND id=?').get('patients', +_own.id).json); _nm = _o.name || ''; } catch (_) { }
                const e5 = new Error('رقم التليفون مسجل بالفعل لمريض: ' + (_nm || ('#' + _own.id)));
                e5.dupPhone = { id: +_own.id, name: _nm, phone: _ph };
                throw e5;
              }
              st('INSERT INTO phones(phone,id) VALUES(?,?) ON CONFLICT(phone) DO UPDATE SET id=excluded.id').run(_ph, +r.id);
            }
          }
          /* 0.36.394: كشف رواتب مكرر لنفس الشهر — كان يتقبل فيتكرر استحقاق نفس الموظف */
          if (String(coll) === 'payrolls' && !r.canceled) {
            const _m = String(r.month || '').slice(0, 7);
            if (_m) {
              const _dup = st("SELECT id,json FROM rec WHERE coll='payrolls'").all().find(function (x) {
                if (+x.id === +r.id) return false;
                try { const o = JSON.parse(x.json); return o && !o.canceled && String(o.month || '').slice(0, 7) === _m; } catch (_) { return false; }
              });
              if (_dup) {
                const e8 = new Error('يوجد كشف رواتب بالفعل لشهر ' + _m + ' — اعتمده أو ألغِه قبل إنشاء كشف جديد');
                e8.dupPayroll = { month: _m, id: +_dup.id };
                throw e8;
              }
            }
          }
          /* 0.36.323: رقم مستند مكرر — حارس واحد بيغطي كل المستندات التي لها رقم (فاتورة/إيصال/سند/مطالبة/عملية…) */
          const _no = (r && typeof r.no === 'string') ? r.no.trim() : '';
          if (_no) {
            const _hit = st('SELECT id FROM docnum WHERE coll=? AND no=?').get(String(coll), _no);
            if (_hit && +_hit.id !== +r.id) {
              const e2 = new Error('رقم المستند ' + _no + ' مستخدم بالفعل في ' + coll);
              e2.dupNo = { coll: String(coll), no: _no, id: +_hit.id };
              throw e2;
            }
            st('INSERT INTO docnum(coll,no,id) VALUES(?,?,?) ON CONFLICT(coll,no) DO UPDATE SET id=excluded.id').run(String(coll), _no, +r.id);
          }
          const _row = Object.assign({}, r);
          try { delete _row._base; } catch (e) { }
          _row.rev = +(r.rev || 0) || 1;
          _row.updatedAt = nowISO();
          _row.updatedBy = (a.u && a.u.u) || '';
          up.run(String(coll), +r.id, JSON.stringify(_row)); n++;
        }
        for (const coll in (b.del || {})) for (const id of b.del[coll]) { dl.run(String(coll), +id); try { st('DELETE FROM docnum WHERE coll=? AND id=?').run(String(coll), +id); } catch (_) { } n++; }
        const meta = b.meta || {};
        if (meta.cfg) metaSet('cfg', meta.cfg);
        else if (b._cfgCounters) { const _c = metaGet('cfg') || {}; for (const k in b._cfgCounters) _c[k] = b._cfgCounters[k]; metaSet('cfg', _c); }
        if (meta.govs) metaSet('govs', meta.govs);
        if (meta.ids) metaSet('_id', meta.ids);
        /* 0.36.409: ممنوع مسح كل الفواتير داخل حفظة — كان يقرأ 150 ألف صف ويحلل JSON لكل واحد.
           الأرقام بقت من الخادم (nextInvoiceNo) والتصحيح الشامل يجري عند الإقلاع/الاسترجاع فقط. */
        const fixed = [];
        const version = bumpVer();
        /* 0.36.409: المجموعات التي اتكتبت فعلاً فقط تعيد بناء جزءها */
        bumpColls(Object.keys(b.ops || {}).concat(Object.keys(b.del || {})));
        st('INSERT INTO saves(save_id,at) VALUES(?,?)').run(saveId, nowISO());
        res._pC = Date.now() - _t0;
        st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'save', JSON.stringify({ n, version, fixed: fixed.length }));
        return { ok: true, version, fixed, snapshot: preSnap || undefined, skipped: (b._skipped && b._skipped.length) ? b._skipped : undefined,
          rejected: (b._rejRows && b._rejRows.length) ? b._rejRows : undefined,
          nos: (_assigned && _assigned.length) ? _assigned : undefined,
          merged: mergedOut.length ? mergedOut : undefined };
      });
    } catch (e) {
      if (e && e.dupPayroll) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyDupPayroll', JSON.stringify(e.dupPayroll)); } catch (_) { }
        return send(res, 409, { ok: false, error: e.message, guard: 'dupPayroll', dup: e.dupPayroll, version: getVer() });
      }
      if (e && e.noCount) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyCloseNoCount', JSON.stringify(e.noCount)); } catch (_) { }
        return send(res, 409, { ok: false, error: e.message, guard: 'noCount', close: e.noCount, version: getVer() });
      }
      if (e && e.openInv) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyCloseOpenInv', JSON.stringify(e.openInv)); } catch (_) { }
        return send(res, 409, { ok: false, error: e.message, guard: 'openInv', open: e.openInv, version: getVer() });
      }
      if (e && e.paidInv) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyCancelPaid', JSON.stringify(e.paidInv)); } catch (_) { }
        return send(res, 409, { ok: false, error: 'الفاتورة «' + (e.paidInv.no || ('#' + e.paidInv.id)) + '» عليها تحصيل — سجّل ردًا نقديًا أو إشعارًا دائنًا أولًا، ثم تُلغى', guard: 'cancelPaid', inv: e.paidInv, version: getVer() });
      }
      if (e && e.dupPhone) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyDupPhone', JSON.stringify(e.dupPhone)); } catch (_) { }
        return send(res, 409, { ok: false, error: e.message, guard: 'dupPhone', dup: e.dupPhone, version: getVer() });
      }
      /* 0.36.409: اسم أقل من ٣ كلمات = خطأ إدخال → 400 مش 500 */
      if (e && e.badName) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyBadName', JSON.stringify(e.badName)); } catch (_) { }
        return send(res, 400, { ok: false, error: e.message, guard: 'badName', bad: e.badName, version: getVer() });
      }
      if (e && e.badPhone) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyBadPhone', JSON.stringify(e.badPhone)); } catch (_) { }
        return send(res, 409, { ok: false, error: e.message, guard: 'badPhone', dup: e.badPhone, version: getVer() });
      }
      if (e && e.dupNo) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyDupNo', JSON.stringify(e.dupNo)); } catch (_) { }
        return send(res, 409, { ok: false, error: 'رقم المستند «' + e.dupNo.no + '» مستخدم بالفعل — اختر رقمًا آخر أو اتركه فارغًا ليأخذه الخادم', guard: 'dupNo', dup: e.dupNo, version: getVer() });
      }
      if (e && e.dupClose) {
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'denyCloseDup', JSON.stringify(e.dupClose)); } catch (_) { }
        return send(res, 409, { ok: false, error: e.message, guard: 'closing', closing: e.dupClose, version: getVer() });
      }
      log('save error:', e.message);
      /* 0.36.392: رسالة عربية واضحة بدل الإنجليزية عند امتلاء القرص */
      if (e && /disk is full|SQLITE_FULL|database or disk is full/i.test(String(e.message || ''))) {
        return send(res, 507, { ok: false, error: 'مساحة القرص ممتلئة — لا يمكن الحفظ الآن. أفرغ مساحة على جهاز الخادم ثم أعد المحاولة. العمل غير المحفوظ يبقى على الجهاز.', guard: 'diskFull', version: getVer() });
      }
      return send(res, 500, { ok: false, error: 'لا أعرف أحفظ: ' + e.message });
    }
    return send(res, 200, out);
  }

  /* 0.36.197: توليد UUID للفاتورة الإلكترونية قرار الخادم — جهازين مستحيل يولّدوا رقمين لنفس الفاتورة */
  if (p === '/api/ei/issue' && m === 'POST') {
    if (!isAdmin(a.u)) return send(res, 403, { ok: false, error: 'الفاتورة الإلكترونية للمدير والمطور فقط' });
    const b = await readBody(req);
    const inv = +b.inv || 0;
    if (!inv) return send(res, 400, { ok: false, error: 'رقم الفاتورة ناقص' });
    const all = st("SELECT id,json FROM rec WHERE coll='eiDocs'").all().map(x => { let o = {}; try { o = JSON.parse(x.json); } catch (_) { } return { id: +x.id, o: o }; });
    const has = all.find(x => +x.o.inv === inv && x.o.uuid);
    if (has) return send(res, 200, { ok: true, already: true, rec: has.o });
    const serial = String(b.serial || ('NH-' + ymd().slice(0, 4) + '-' + String(inv).padStart(5, '0'))).slice(0, 40);
    const rec = { id: (Math.max(0, ...all.map(x => x.id)) + 1), inv: inv, uuid: crypto.randomUUID(), serial: serial, issuedAt: nowISO(), issuedBy: (a.u && a.u.u) || '' };
    try {
      tx(() => {
        const dup = st("SELECT id,json FROM rec WHERE coll='eiDocs'").all().map(x => { let o = {}; try { o = JSON.parse(x.json); } catch (_) { } return o; }).find(o => +o.inv === inv && o.uuid);
        if (dup) { const e = new Error('الفاتورة لها UUID بالفعل'); e.eiDup = dup; throw e; }
        st('INSERT INTO rec(coll,id,json) VALUES(?,?,?)').run('eiDocs', rec.id, JSON.stringify(rec));
        bumpVer();
        st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'eiIssue', JSON.stringify({ inv: inv, uuid: rec.uuid, serial: serial }));
      });
    } catch (e) {
      if (e && e.eiDup) return send(res, 200, { ok: true, already: true, rec: e.eiDup });
      return send(res, 500, { ok: false, error: e.message });
    }
    return send(res, 200, { ok: true, rec: rec, version: getVer() });
  }
  if (p === '/api/verify' && m === 'POST') {
    const b = await readBody(req);
    const row = st('SELECT json FROM users WHERE u=?').get(a.u.u);
    const u = row ? JSON.parse(row.json) : null;
    const ok = !!(u && u.salt && pbk(String(b.p || ''), u.salt) === String(u.hash));
    return send(res, 200, { ok });
  }

  /* 0.36.112: جدول النسخ الاحتياطي — قراءة/حفظ (للمطور فقط) + حالة كاملة */
  /* 0.36.203: حجم فولدر النسخ والمساحة الفاضية — للمدير، لأن يعرف قبل ما القرص يتملى */
  if (p === '/api/bk/size') {
    if (!isAdmin(a.u)) return send(res, 403, { ok: false, error: 'هذا للمدير فقط' });
    let files = 0, bytes = 0;
    try { for (const f of fs.readdirSync(BKD)) { try { const stt = fs.statSync(path.join(BKD, f)); if (stt.isFile()) { files++; bytes += stt.size; } } catch (e) { } } } catch (e) { }
    let disk = null;
    try { const stt = fs.statfsSync ? fs.statfsSync(DATA) : null; if (stt) disk = { free: stt.bavail * stt.bsize, total: stt.blocks * stt.bsize }; } catch (e) { }
    return send(res, 200, { ok: true, files: files, bytes: bytes, dir: BKD, disk: disk });
  }
  if (p === '/api/bk/sched' && (m === 'GET' || m === 'POST')) {
    /* 0.442.0: المدير يقرأ حالة النسخ المجدول (بطاقة حماية البيانات) — التعديل للمطور فقط */
    if (m === 'POST' && !isDev(a.u)) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    if (m === 'GET' && !isAdmin(a.u)) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    if (m === 'POST') {
      const b = await readBody(req);
      const c = bkSchedCfg();
      const n = {
        hOn: b.hOn === undefined ? c.hOn : !!b.hOn, hMin: Math.max(5, +b.hMin || c.hMin), hKeep: Math.max(2, +b.hKeep || c.hKeep),
        mOn: b.mOn === undefined ? c.mOn : !!b.mOn, mMin: Math.max(30, +b.mMin || c.mMin),
        dOn: b.dOn === undefined ? c.dOn : !!b.dOn, dKeep: Math.max(2, +b.dKeep || c.dKeep)
      };
      metaSet('bkSched', n);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'bkSched', JSON.stringify(n)); } catch (_) { }
      return send(res, 200, { ok: true, sched: n });
    }
    return send(res, 200, { ok: true, sched: bkSchedCfg(), hourly: metaGet('bkHourly') || null, daily: metaGet('lbLast') || null,
      mail: metaGet('mailLast') || null, dir: bkDirStatus(), at: nowISO() });
  }
  /* 0.36.436: حالة طبقات النسخ من سجل فعلي — آخر محاولة ونتيجتها المسجّلة، لا من checkbox */
  if (p === '/api/bk/layers' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    const c = bkSchedCfg();
    const h = metaGet('bkHourly') || {}, m2 = metaGet('mailLast') || {}, d = metaGet('lbLast') || {};
    const cp = metaGet('lbCopy') || {}, le = metaGet('lbLastErr') || {}, ml = metaGet('mailTest') || {};
    const cs = (typeof cloud !== 'undefined' && cloud && cloud.status) ? cloud.status() : {};
    const L = [];
    /* الموعد القادم يُحسب من نفس الإعدادات، لا رقم ثابت في الواجهة */
    const nextOf = (at, everyMin) => { if (!everyMin) return ''; const t = at ? Date.parse(at) : 0;
      return new Date((t || Date.now()) + everyMin * 60000).toISOString(); };
    L.push({ k: 'local', name: 'النسخة المحلية', on: !!c.hOn, every: (+c.hMin || 60), at: h.at || d.at || '',
      next: nextOf(h.at || d.at, +c.hMin || 60),
      ok: !le.at || Date.parse(le.at) < Date.parse(h.at || d.at || 0), err: le.err || '',
      detail: (d.name || ''), size: +(h.size || d.size || 0) });
    L.push({ k: 'usb', name: 'الفلاشة / المسار الخارجي', on: !!(lbCfg().dir), every: 1440, at: cp.at || '',
      next: nextOf(cp.at, 1440), ok: cp.ok !== false, err: cp.err || '', detail: cp.dir || '', size: 0 });
    L.push({ k: 'mail', name: 'الإيميل', on: !!c.mOn, every: (+c.mMin || 360), at: m2.at || ml.at || '',
      next: nextOf(m2.at || ml.at, +c.mMin || 360),
      ok: !(ml && ml.ok === false), err: (ml && ml.err) || '', detail: (metaGet('mail') || {}).to || '', size: +(m2.size || 0) });
    L.push({ k: 'cloud', name: 'السحابة', on: !!cs.on, every: 1440, at: cs.lastAt || '', next: nextOf(cs.lastAt, 1440),
      ok: cs.lastOk !== false, err: cs.lastErr || '',
      detail: (cs.pid || '') + (cs.emailSet ? ' · ' + (cs.email || '') : ' · بلا حساب'), size: +(cs.lastSize || 0) });
    /* مكان آخر نسخة صريح + درجة الأمان + نتيجة آخر اختبار استرجاع + حجم قاعدة البيانات */
    const lc = lbCfg(); const lastD = metaGet('lbLast') || {};
    L.forEach(x => {
      if (x.k === 'local') x.where = lastD.name ? path.join(BKD, lastD.name) : '';
      if (x.k === 'usb') x.where = lc.dir ? path.join(lc.dir, lastD.name || '') : '';
      if (x.k === 'mail') x.where = (metaGet('mail') || {}).to || '';
      if (x.k === 'cloud') x.where = 'Firebase: hospital_backups/' + (cs.lastDate || '—');
    });
    const nowMs = Date.now();
    const gaps = L.filter(x => x.on && x.at).map(x => Math.round((nowMs - Date.parse(x.at)) / 60000));
    const onN = L.filter(x => x.on).length;
    const maxGap = gaps.length ? Math.max.apply(null, gaps) : null;
    let dbBytes = 0; try { dbBytes = fs.statSync(path.join(DATA, 'nahhas.db')).size; } catch (e) { }
    return send(res, 200, { ok: true, layers: L, at: nowISO(),
      safety: { on: onN, total: L.length, maxGapMin: maxGap },
      verify: metaGet('lbVerify') || null,
      dbBytes: dbBytes,
      todayUpload: +(metaGet('cloudToday') || 0) });
  }

  /* 0.36.437: قائمة النسخ المتاحة لكل طبقة + معاينة قبل الاستعادة (للمطور فقط) */
  /* 0.36.438: مسح بيانات المرضى والحركة — للمطور فقط، بنسخة أمان إجبارية قبل أي حذف.
     يفضل: العيادات والأطباء والخدمات والأدوية والمستلزمات والأقسام والأسرّة (تعريف) والموردون
     وجهات التحصيل والموظفون والإعدادات والمستخدمون. */
  if (p === '/api/data/clear' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'المسح للمطور فقط' });
    const b = await readBody(req);
    if (String(b.confirm || '').trim() !== 'امسح') return send(res, 400, { ok: false, error: 'يجب أن تكتب كلمة: امسح' });
    const DEL = ['patients', 'appts', 'invoices', 'pays', 'refunds', 'returns', 'prepays', 'charges', 'insPays',
      'compPays', 'claims', 'expenses', 'moves', 'closings', 'admissions', 'bedOcc', 'er', 'surgeries', 'orders',
      'purchases', 'purInv', 'payrolls', 'att', 'attPunch', 'leaves', 'ot', 'pen', 'custody', 'petty', 'pettyTx',
      'auths', 'nursingCalls', 'shiftAssign', 'shiftSwap', 'morgue', 'ambulance', 'infection', 'shieldBen',
      'shieldUse', 'shieldDeal', 'shieldPays', 'disposals', 'stocktake', 'writeoff', 'quality', 'incidents', 'meals'];
    if (b.alsoStock) DEL.push('items');
    /* ١) نسخة أمان إجبارية — لو فشلت، المسح لا يحدث */
    let safety = null;
    try { const sn = lbSnapshot(); safety = { name: sn.name, day: sn.day, size: sn.size, path: path.join(BKD, sn.name) }; }
    catch (e) { return send(res, 500, { ok: false, error: 'لم تُنشأ نسخة الأمان — لم يُمسح أي شيء: ' + e.message }); }
    if (!safety || !safety.name) return send(res, 500, { ok: false, error: 'لم تُنشأ نسخة الأمان — لم يُمسح أي شيء' });
    /* ٢) عدّ قبل، ثم حذف من الجداول المحددة فقط */
    const before = {}, after = {}, removed = {};
    const cnt = (c) => { try { return st('SELECT COUNT(*) n FROM rec WHERE coll=?').get(c).n; } catch (e) { return 0; } };
    const KEEP_SHOW = ['items', 'clinics', 'doctors', 'services', 'departments', 'beds', 'suppliers', 'payers', 'employees'];
    KEEP_SHOW.concat(DEL).forEach(c => { before[c] = cnt(c); });
    try {
      const del = st('DELETE FROM rec WHERE coll IN (' + DEL.map(() => '?').join(',') + ')');
      DEL.forEach(c => { del.run(c); });
    } catch (e) { return send(res, 500, { ok: false, error: 'فشل الحذف بعد النسخة: ' + e.message, safety: safety }); }
    KEEP_SHOW.concat(DEL).forEach(c => { after[c] = cnt(c); });
    DEL.forEach(c => { removed[c] = before[c] || 0; });
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'dataClear', 'مسح بيانات المرضى والحركة — نسخة ' + safety.name + ' — صفوف ' + Object.keys(removed).reduce((t, k) => t + removed[k], 0)); } catch (_) { }
    log('data clear by', a.u.u, '— removed rows', Object.keys(removed).reduce((t, k) => t + removed[k], 0), '— safety', safety.name);
    return send(res, 200, { ok: true, safety: safety, before: before, after: after, removed: removed, alsoStock: !!b.alsoStock });
  }

  /* 0.36.438: تقرير الأثر — قراءة فقط، للمطور. يكشف أي فاتورة فيها رقم مخزّن متعارض مع الحركة */
  if (p === '/api/audit/money' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'تقرير الأثر للمطور فقط' });
    const num = (x) => { const v = +x || 0; return Math.round(v * 100) / 100; };
    const rows = st('SELECT coll,id,json FROM rec').all();
    const invs = [], pays = [];
    for (const r of rows) {
      let o; try { o = JSON.parse(r.json); } catch (_) { continue; }
      if (r.coll === 'invoices') invs.push(o);
      else if (r.coll === 'pays') pays.push(o);
    }
    const paysBy = new Map();
    for (const p2 of pays) { if (p2 && p2.invoice) { const k = +p2.invoice; paysBy.set(k, num((paysBy.get(k) || 0) + (+p2.amt || 0))); } }
    const A = [], B = [], C = [];
    let live = 0;
    for (const v of invs) {
      if (!v || v.deleted) continue;
      live++;
      const sub = (v.items || []).reduce((t, i) => t + (+i.price || 0) * (+i.qty || 0), 0);
      const total = Math.max(0, num(sub - (+v.disc || 0) - (v.ctOff ? 0 : (+v.ctDisc || 0)) + (+v.vat || 0)));
      const stored = num(v.paid), fromPays = num(paysBy.get(+v.id) || 0);
      if (stored > 0 && fromPays > 0) A.push({ no: v.no || ('#' + v.id), stored: stored, fromPays: fromPays, total: total, extra: stored });
      const cv = num(v.compShare), sh = num(v.shieldShare);
      if (cv > total + 0.01) B.push({ no: v.no || ('#' + v.id), total: total, comp: cv, diff: num(cv - total) });
      const ps = num(total - cv - sh);
      if (ps < -0.01) C.push({ no: v.no || ('#' + v.id), total: total, comp: cv, shield: sh, patient: ps });
    }
    const sumOf = (arr, k) => num(arr.reduce((t, x) => t + (+x[k] || 0), 0));
    const rep = {
      ok: true, at: nowISO(), invoices: live,
      A: { label: 'مدفوع مخزّن + دفعات (يُحسب مرتين)', n: A.length, egp: sumOf(A, 'extra'), ex: A.slice(0, 5) },
      B: { label: 'حصة جهة أكبر من الإجمالي', n: B.length, egp: sumOf(B, 'diff'), ex: B.slice(0, 5) },
      C: { label: 'نصيب مريض بالسالب', n: C.length, egp: 0, ex: C.slice(0, 5) }
    };
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'auditMoney', 'A=' + A.length + ' B=' + B.length + ' C=' + C.length); } catch (_) { }
    return send(res, 200, rep);
  }

  /* ===== 0.36.438: تصدير/استيراد/طباعة الإعدادات — ملف واحد مشفّر بكلمة سر يختارها المستخدم ===== */
  if (p === '/api/set/view' && m === 'GET') {
    if (!(isDev(a.u) || isAdmin(a.u))) return send(res, 403, { ok: false, error: 'إعدادات الخادم للمدير أو المطور فقط' });
    return send(res, 200, setView());
  }
  if (p === '/api/set/export' && m === 'POST') {
    if (!(isDev(a.u) || isAdmin(a.u))) return send(res, 403, { ok: false, error: 'إعدادات الخادم للمدير أو المطور فقط' });
    const b = await readBody(req);
    const pass = String(b.pass || '');
    if (pass.length < 8) return send(res, 400, { ok: false, error: 'كلمة السر يجب أن تكون ٨ حروف على الأقل' });
    const snap = setSnap();
    const blob = setEncrypt(snap, pass);
    const name = 'nahhas-settings-' + String(nowISO()).slice(0, 10) + '.nhset';
    return send(res, 200, { ok: true, name: name, blob: blob, counts: setCounts(snap) });
  }
  if (p === '/api/set/import' && m === 'POST') {
    if (!(isDev(a.u) || isAdmin(a.u))) return send(res, 403, { ok: false, error: 'إعدادات الخادم للمدير أو المطور فقط' });
    const b = await readBody(req);
    const pass = String(b.pass || '');
    let snap = null;
    try { snap = setDecrypt(b.blob, pass); }
    catch (e) { return send(res, 400, { ok: false, error: 'كلمة السر غير صحيحة أو الملف تالف' }); }
    if (!snap || snap.app !== 'nahhas-settings') return send(res, 400, { ok: false, error: 'هذا الملف ليس ملف إعدادات للمستشفى' });
    const applied = setApply(snap);
    return send(res, 200, { ok: true, applied: applied, ver: APP_VER });
  }

  if (p === '/api/bk/list' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'قائمة النسخ للمطور فقط' });
    const out = { ok: true, layers: [] };
    const take = (dir, where) => {
      const r = [];
      try {
        for (const f of fs.readdirSync(dir)) {
          if (!BKREX.test(f)) continue;
          let sz = 0; try { sz = fs.statSync(path.join(dir, f)).size; } catch (_) { }
          r.push({ name: f, size: sz, path: path.join(dir, f), where: where });
        }
      } catch (e) { }
      return r.sort((x, y) => (x.name < y.name ? 1 : -1)).slice(0, 20);
    };
    out.layers.push({ k: 'local', name: 'النسخة المحلية', dir: BKD, items: take(BKD, 'local') });
    const lc = lbCfg();
    out.layers.push({ k: 'usb', name: 'الفلاشة / المسار الخارجي', dir: lc.dir || '', items: lc.dir ? take(lc.dir, 'usb') : [] });
    const ml = metaGet('mailLast') || {};
    out.layers.push({ k: 'mail', name: 'الإيميل', dir: (metaGet('mail') || {}).to || '', items: ml.at ? [{ name: 'آخر رسالة مرفوعة' + (ml.parts ? ' (' + ml.parts + ' جزء)' : ''), size: +(ml.size || 0), at: ml.at, where: 'mail', path: '' }] : [] });
    const cs = (typeof cloud !== 'undefined' && cloud && cloud.status) ? cloud.status() : {};
    out.layers.push({ k: 'cloud', name: 'السحابة', dir: cs.pid || '', items: cs.lastAt ? [{ name: 'Firebase: ' + (cs.lastDate || ''), size: +(cs.lastSize || 0), at: cs.lastAt, where: 'cloud', path: '' }] : [] });
    return send(res, 200, out);
  }
  if (p === '/api/bk/preview' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'المعاينة قبل الاستعادة للمطور فقط' });
    const b = await readBody(req);
    const fp = String(b.path || '').trim();
    if (!fp || !BKREX.test(path.basename(fp))) return send(res, 400, { ok: false, error: 'اسم الملف ليس اسم نسخة صحيحة' });
    const inB = path.dirname(path.resolve(fp)) === path.resolve(BKD);
    const ud = String(lbCfg().dir || '').trim();
    const inU = ud && path.dirname(path.resolve(fp)) === path.resolve(ud);
    if (!inB && !inU) return send(res, 400, { ok: false, error: 'يجب أن يكون الملف في مكان النسخ المحدد أو على الفلاشة' });
    if (!fs.existsSync(fp)) return send(res, 404, { ok: false, error: 'الملف غير موجود' });
    const res0 = { ok: true, path: fp, name: path.basename(fp), size: 0, enc: false, rows: 0, users: 0, version: 0, tables: {} };
    try {
      const raw = fs.readFileSync(fp); res0.size = raw.length;
      let read = fp, tmp = '';
      if (bkkey.isEnc(raw)) {
        const p2 = bkkey.open(raw);
        if (!p2) return send(res, 400, { ok: false, error: 'النسخة مشفرة ولا أستطيع فتحها — اكتب كلمة السر' });
        tmp = path.join(BKD, '.preview-' + Date.now() + '.db'); fs.writeFileSync(tmp, p2); read = tmp; res0.enc = true;
      }
      const bdb = new DatabaseSync(read, { readOnly: true });
      const cnt = (t) => { try { return bdb.prepare('SELECT COUNT(*) n FROM ' + t).get().n; } catch (e) { return -1; } };
      res0.tables = { rec: cnt('rec'), users: cnt('users'), meta: cnt('meta') };
      res0.rows = res0.tables.rec; res0.users = res0.tables.users;
      try { res0.version = JSON.parse((bdb.prepare("SELECT v FROM meta WHERE k='version'").get() || {}).v || '0'); } catch (_) { res0.version = 0; }
      bdb.close();
      if (tmp) try { fs.unlinkSync(tmp); } catch (_) { }
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'bkPreview', path.basename(fp) + ' rows=' + res0.rows); } catch (_) { }
      return send(res, 200, res0);
    } catch (e) { return send(res, 200, { ok: false, error: 'لا أستطيع أقرا الملف: ' + e.message }); }
  }

  if (p === '/api/bk/run' && m === 'POST') {
    /* 0.442.28: «نسخة الآن» متاحة للمدير — كل نسخة تُسجَّل في التدقيق: مين وامتى وفين */
    const b = await readBody(req);
    const what = String(b.what || 'hourly');
    if (!(isDev(a.u) || (isAdmin(a.u) && (what === 'daily' || what === 'hourly')))) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    try {
      if (what === 'hourly') { const r = bkHourly(); try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'backupNow', 'hourly ' + (r && r.file || '') + ' ok=' + !!(r && r.ok)); } catch (_) { } return send(res, 200, { ok: true, r: r }); }
      if (what === 'daily') { const r = lbSnapshot(); try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'backupNow', 'daily ' + (r && r.name || '') + ' size=' + (r && r.size || 0) + ' dir=' + (lbCfg().dir || '')); } catch (_) { } return send(res, 200, { ok: true, r: r }); }
      if (what === 'mail') { const r = await mailSendDaily(true); return send(res, 200, { ok: true, r: r }); }
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }
  /* 0.442.28: الاسترجاع الاضطراري — للمدير فقط عندما لا تُفتح قاعدة البيانات، بسبب مكتوب إلزامي ونسخة إنقاذ */
  if (p === '/api/bk/emergency/status' && m === 'GET') {
    if (!(isDev(a.u) || isAdmin(a.u))) return send(res, 403, { ok: false, error: 'للمدير فقط' });
    let ok = true, why = '';
    try { const r = st('PRAGMA quick_check').get(); const v = r ? Object.values(r)[0] : ''; ok = (String(v).toLowerCase() === 'ok'); if (!ok) why = 'فحص القاعدة: ' + v; } catch (e) { ok = false; why = 'القاعدة لا تُفتح: ' + e.message; }
    let rescue = []; try { const rd = path.join(DATA, 'rescue'); if (fs.existsSync(rd)) rescue = fs.readdirSync(rd).sort().slice(-10); } catch (_) { }
    return send(res, 200, { ok: true, dbOk: ok, why: why, rescue: rescue, emergencyLog: (metaGet('emergencyLog') || []).slice(-10).reverse() });
  }
  if (p === '/api/bk/emergency/restore' && m === 'POST') {
    if (!(isDev(a.u) || isAdmin(a.u))) return send(res, 403, { ok: false, error: 'للمدير فقط' });
    let ok = true; try { const r = st('PRAGMA quick_check').get(); ok = (String(r ? Object.values(r)[0] : '').toLowerCase() === 'ok'); } catch (e) { ok = false; }
    if (ok) return send(res, 400, { ok: false, error: 'قاعدة البيانات سليمة — الاسترجاع الاضطراري لا يُستخدم إلا عند تلف القاعدة' });
    const b = await readBody(req);
    const reason = String(b.reason || '').trim();
    if (reason.length < 5) return send(res, 400, { ok: false, error: 'اكتب سبب الاسترجاع (٥ أحرف على الأقل)' });
    const file = String(b.file || '').trim();
    if (!file || !fs.existsSync(file)) return send(res, 400, { ok: false, error: 'ملف النسخة غير موجود' });
    try {
      const rd = path.join(DATA, 'rescue'); fs.mkdirSync(rd, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      try { fs.copyFileSync(path.join(DATA, 'nahhas.db'), path.join(rd, 'rescue-' + stamp + '.db')); } catch (_) { }
      const r = bkRestoreBuf(fs.readFileSync(file), b.pass, a.u.u);
      const ev = { at: nowISO(), by: a.u.u, reason: reason, file: file, rescue: 'rescue-' + stamp + '.db' };
      metaSet('emergencyLog', (metaGet('emergencyLog') || []).concat([ev]).slice(-50));
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'emergencyRestore', 'reason=' + reason + ' file=' + path.basename(file) + ' rescue=rescue-' + stamp + '.db'); } catch (_) { }
      log('emergency restore by ' + a.u.u + ': ' + reason + ' from ' + path.basename(file));
      return send(res, 200, Object.assign({ ok: true, rescue: 'rescue-' + stamp + '.db' }, r));
    } catch (e) { return send(res, 200, { ok: false, error: e.message }); }
  }

  /* 0.36.107: مفتاح تشفير النسخ الاحتياطية ومفتاح الاسترجاع — للمطور فقط */
  if (p === '/api/bk/key' && m === 'GET') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    return send(res, 200, Object.assign({ ok: true }, bkkey.status()));
  }
  if (p === '/api/bk/key/show' && m === 'POST') {
    { const b = await readBody(req); if (!isDev(a.u) && !mmPassOk(b && b.p)) return send(res, 403, { ok: false, error: 'العملية هذه بحاجة باسورد حساب المطور (mm)' }); }
    const r = bkkey.showOnce();
    if (!r.ok) return send(res, 400, { ok: false, error: r.error });
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'bkKeyShow', 'عرض مفتاح الاسترجاع مرة واحدة'); } catch (_) { }
    return send(res, 200, { ok: true, key: r.key });
  }
  if (p === '/api/bk/key/regen' && m === 'POST') {
    const b = await readBody(req);
    if (!isDev(a.u) && !mmPassOk(b && b.p)) return send(res, 403, { ok: false, error: 'العملية هذه بحاجة باسورد حساب المطور (mm)' });
    if (String((b && b.confirm) || '').trim() !== 'جديد') return send(res, 400, { ok: false, error: 'يجب أن تكتب كلمة: جديد' });
    const r = bkkey.regen();
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'bkKeyRegen', 'توليد مفتاح استرجاع جديد (النسخ القديمة تفضل تتفتح)'); } catch (_) { }
    return send(res, 200, { ok: true, key: r.key });
  }

  /* 0.36.105: المطور بيغيّر كلمة سره بنفسه — يجب أن يكون كلمة السر الحالية، وكل الجلسات تُغلق بعد التغيير */
  if (p === '/api/dev/password' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    const b = await readBody(req);
    const oldP = String(b.old || ''), newP = String(b.new || '');
    const row = st('SELECT json FROM users WHERE u=?').get(a.u.u);
    const u = row ? JSON.parse(row.json) : null;
    if (!u || !u.salt || pbk(oldP, u.salt) !== String(u.hash)) return send(res, 400, { ok: false, error: 'كلمة السر الحالية غلط' });
    if (newP.length < 8) return send(res, 400, { ok: false, error: 'كلمة السر الجديدة 8 حروف/أرقام على الأقل' });
    if (!/[A-Za-z]/.test(newP) || !/[0-9]/.test(newP)) return send(res, 400, { ok: false, error: 'يجب أن يكون حروف وأرقام مع بعض' });
    if (newP === oldP) return send(res, 400, { ok: false, error: 'الجديدة يجب أن تختلف عن الحالية' });
    const salt = crypto.randomBytes(16).toString('hex');
    u.salt = salt; u.hash = pbk(newP, salt); u.passAt = nowISO();
    st('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run(String(u.u), JSON.stringify(u));
    try { st('DELETE FROM sessions WHERE u=?').run(String(u.u)); } catch (e) {}
    st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'password', 'تغيير كلمة سر حساب المطور');
    log('dev password changed');
    return send(res, 200, { ok: true, relogin: true });
  }

  /* 0.36.203: الدخول التجريبي — المطور فقط، بينشئ جلسة للمستخدم المستهدَف بنفس صلاحياته بالحرف */
  if (p === '/api/dev/imp' && m === 'POST') {
    const b = await readBody(req);
    const _impRow = (tok) => { try { return st('SELECT * FROM sess_imp WHERE tok=? AND ended IS NULL').get(String(tok || '')) || null; } catch (e) { return null; } };
    if (b && b.off) {
      /* الرجوع لحساب المطور: يجب أن توكن مطور سليم */
      const devTok = String(b.devToken || '');
      const ds = st('SELECT u,exp FROM sessions WHERE tok=?').get(devTok);
      const du = ds ? JSON.parse((st('SELECT json FROM users WHERE u=?').get(ds.u) || {}).json || '{}') : null;
      if (!ds || !du || du.role !== 'dev' || +ds.exp < Date.now()) return send(res, 401, { ok: false, error: 'جلسة المطور انتهت — سجّل دخول تاني' });
      const me = String(a.u.u || '');
      try { st('DELETE FROM sessions WHERE tok=?').run(String(a.tok || '')); } catch (e) {}
      try { st('UPDATE sess_imp SET ended=? WHERE tok=? AND ended IS NULL').run(nowISO(), String(a.tok || '')); } catch (e) {}
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), du.u, 'impEnd', JSON.stringify({ target: me })); } catch (e) {}
      return send(res, 200, { ok: true });
    }
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'هذا للمطور فقط' });
    const t = String(b.u || '').trim();
    const row = st('SELECT json FROM users WHERE u=?').get(t);
    if (!row) return send(res, 404, { ok: false, error: 'لا يوجد مستخدم بالاسم هذا' });
    const tu = JSON.parse(row.json);
    const tok = crypto.randomBytes(32).toString('hex');
    st('INSERT INTO sessions(tok,u,at,exp) VALUES(?,?,?,?)').run(tok, tu.u, nowISO(), Date.now() + SESSION_DAYS * 864e5);
    st('INSERT OR REPLACE INTO sess_imp(tok,dev,target,at,ended) VALUES(?,?,?,?,NULL)').run(tok, a.u.u, tu.u, nowISO());
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'impersonate', JSON.stringify({ by: a.u.u, target: tu.u, role: tu.role || '', disabled: !!tu.disabled })); } catch (e) {}
    log('impersonate: ' + a.u.u + ' -> ' + tu.u);
    return send(res, 200, { ok: true, token: tok, u: tu.u, name: tu.name || tu.u, role: tu.role || '', disabled: !!tu.disabled, by: a.u.u, byName: a.u.name || a.u.u });
  }

  if (p === '/api/users') {
    if (m === 'GET') {
      /* 0.36.123: قائمة المستخدمين للمدير فقط — أي حد تاني يشوف حسابه هو فقط */
      if (isAdmin(a.u)) return send(res, 200, { ok: true, users: visUsers(a.u) });
      const me = visUsers(a.u).filter(x => String(x.u).toLowerCase() === String(a.u.u).toLowerCase());
      return send(res, 200, { ok: true, users: me, self: true });
    }
    if (m === 'POST') {
      /* 0.36.203: في الدخول التجريبي ممنوع تعديل المستخدمين (باسورد/حذف/صلاحيات) */
      try { if (st('SELECT 1 x FROM sess_imp WHERE tok=? AND ended IS NULL').get(String(a.tok || ''))) return send(res, 403, { ok: false, error: 'أنت داخل كدخول تجريبي — تعديل المستخدمين مقفول' }); } catch (e) {}
      const b = await readBody(req);
      const incoming = Array.isArray(b.users) ? b.users : [];
      const firstRun = usersCount() === 0;
      /* 0.36.409: طلب مستخدمين فاضي أو من غير مدير بيمسح حسابات المستشفى — مرفوض قبل أي حذف */
      if (!incoming.length) return send(res, 400, { ok: false, error: 'طلب المستخدمين فاضي — مرفوض، والحسابات كما هي' });
      if (!incoming.some(x => x && String(x.role || '') === 'admin') && !incoming.some(x => x && String(x.role || '') === 'dev'))
        return send(res, 400, { ok: false, error: 'الطلب لا يحتوي حساب مدير — مرفوض، والحسابات كما هي' });
      if (!firstRun && a.u.role !== 'admin' && !isDev(a.u)) return send(res, 403, { ok: false, error: 'المستخدمين للمدير فقط' });
      /* 0.36.93: حساب المطور غير يُنفَّذ ولا يُزال من أي حد غير المطور */
      const _devCaller = isDev(a.u);
      /* 0.36.100: ممنوع يمسح آخر حساب مطور بغير الصحيحة من شاشة المستخدمين */
      if (_devCaller && devUsersCount() > 0 && !incoming.some(x => x && x.role === 'dev')) return send(res, 400, { ok: false, error: 'ليست لديك صلاحية تمسح حساب المطور من شاشة المستخدمين — الحساب هذا أساسي' });
      if (!_devCaller && incoming.some(x => x && x.role === 'dev')) return send(res, 403, { ok: false, error: 'ليست لديك صلاحية تعمل حساب مطور' });
      /* 0.36.105: حساب المطور لا يُعدَّل من أي دور تاني — لا كلمة سر ولا دور ولا تعطيل */
      if (!_devCaller) {
        const _devNames = new Set(st("SELECT u FROM users WHERE json LIKE ?").all('%\"role\":\"dev\"%').map(r => String(r.u).toLowerCase()));
        if (incoming.some(x => x && _devNames.has(String(x.u || '').toLowerCase()))) return send(res, 403, { ok: false, error: 'حساب المطور ليست لديك صلاحية تعدله' });
        /* 0.36.105: وممنوع يعمل حساب باسم المطور */
        _devNames.add('gama');
        if (incoming.some(x => x && _devNames.has(String(x.u || '').toLowerCase()))) return send(res, 403, { ok: false, error: 'اسم المستخدم هذا محجوز للمطور' });
      }
      if (firstRun && !(incoming.length === 1 && incoming[0].role === 'admin')) return send(res, 400, { ok: false, error: 'أول حساب يجب أن يكون المدير' });
      try {
        tx(() => {
          const olds = new Map(st('SELECT json FROM users').all().map(r => { const u = JSON.parse(r.json); return [String(u.u).toLowerCase(), u]; }));
          const _devRows = _devCaller ? [] : Array.from(olds.values()).filter(u => u.role === 'dev');
          st('DELETE FROM users').run();
          const put = st('INSERT INTO users(u,json) VALUES(?,?)');
          for (const u of incoming) {
            if (!u || !u.u) continue;
            const old = olds.get(String(u.u).toLowerCase());
            const rec = Object.assign({}, u);
            if (!rec.hash || !rec.salt) {            // تعديل بيانات من غير تغيير كلمة السر
              if (old && old.hash) { rec.hash = old.hash; rec.salt = old.salt; }
              else if (!firstRun) throw new Error('كلمة سر المستخدم ' + u.u + ' ناقصة');
            }
            if (!rec.perm || typeof rec.perm !== 'object') rec.perm = { pages: [], acts: [] };
            put.run(String(rec.u), JSON.stringify(rec));
          }
          for (const d of _devRows) if (!incoming.some(x => x && String(x.u || '').toLowerCase() === String(d.u).toLowerCase())) put.run(String(d.u), JSON.stringify(d));
        });
      } catch (e) { return send(res, 400, { ok: false, error: e.message }); }
      st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'users', JSON.stringify({ n: incoming.length }));
      return send(res, 200, { ok: true, users: listUsers(false) });
    }
  }

  if (p === '/api/backup' && m === 'GET') {
    /* 0.36.124: النسخة الاحتياطية للمدير والمطور فقط — أي دور تاني 403 + سطر في سجل التدقيق.
       الملف متشفر دائمًا، والمطور فقط يأخذ نسخة كاملة بالحسابات. */
    if (!(a && isAdmin(a.u))) {
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), (a && a.u && a.u.u) || 'anon', 'denyBackup', 'محاولة تنزيل نسخة احتياطية'); } catch (_) {}
      log('deny backup', (a && a.u && a.u.u) || 'anon');
      return send(res, 403, { ok: false, error: 'النسخة الاحتياطية للمدير فقط — كلم مدير المستشفى' });
    }
    const _full = isDev(a.u);
    const payload = { app: 'el-nahas-hmis', ver: APP_VER, at: nowISO(), data: fullState(),
      users: { ver: 1, users: _full ? listUsers(true).filter(u => u.role !== 'dev') : visUsers(a.u) } };
    let buf;
    try { buf = bkkey.seal(Buffer.from(JSON.stringify(payload), 'utf8')); }
    catch (e) { return send(res, 500, { ok: false, error: 'لا أعرف أشفر النسخة: ' + e.message }); }
    const _nm = 'nahhas-backup-' + ymd() + '-' + String(Date.now()).slice(-5) + '.nhbak';
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream', 'Content-Length': buf.length, 'Cache-Control': 'no-store',
      'Content-Disposition': 'attachment; filename="' + _nm + '"'
    });
    res.end(buf);
    /* 0.36.207: تنزيل النسخة يُسجَّل في التدقيق (كان يُسجَّل الرفض فقط) */
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'backup', 'تنزيل نسخة احتياطية مشفرة — ' + _nm + ' — ' + buf.length + ' بايت'); } catch (_) {}
    return;
  }

  if (p === '/api/restore' && m === 'POST') {
    if (!isDev(a.u)) return send(res, 403, { ok: false, error: 'الرجوع من نسخة للمطور فقط' });
    /* 0.36.107: ملف النسخة يصل خام (مشفر) — بنفكه بمفاتيح الخادم، ولو غير عرفنا بنطلب مفتاح الاسترجاع */
    const _ct = String(req.headers['content-type'] || '');
    if (/octet-stream|zip|binary/i.test(_ct)) {
      const _buf = await readRaw(req, 96 * 1024 * 1024);
      const _rk = String(req.headers['x-nh-reckey'] || '');
      try {
        const r = bkRestoreBuf(_buf, _rk, a.u.u);
        try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (_) { }
        st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), a.u.u, 'restoreFile', JSON.stringify({ kind: r.kind, by: _rk ? 'recovery-key' : 'server-key', size: _buf.length }));
        return send(res, 200, { ok: true, version: r.version, kind: r.kind });
      } catch (e) {
        const _need = /مشفر|مفتاح الاسترجاع|كلمة سر/.test(String(e.message));
        return send(res, _need ? 400 : 500, { ok: false, error: e.message, needKey: _need });
      }
    }
    const b = await readBody(req, 96 * 1024 * 1024);
    const p2 = b.payload || b;
    try { const r = doRestore(p2, a.u.u, 'file'); try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (_) { } return send(res, 200, { ok: true, version: r.version }); }
    catch (e) { return send(res, /غير نسخة/.test(String(e.message)) ? 400 : 500, { ok: false, error: e.message }); }
  }

  if (p === '/api/backup-done' && m === 'POST') { metaSet('backupAt', Date.now()); return send(res, 200, { ok: true }); }

  /* 0.36.302 (بند ١٨): تقرير الحالة اليومي — تشغيلات اليوم، وقوع، آخر نسخة، عدد الأجهزة التي اتصلت */
  if (p === '/api/report/daily') {
    if (!isAdmin(a.u) && !isDev(a.u)) return send(res, 403, { ok: false, error: 'تقرير الحالة للمدير والمطور فقط' });
    const day = ymd();
    let boots = [], devs = [], lastBk = null;
    try { boots = st('SELECT boot,at,ver,clean_at,reason FROM boots ORDER BY id DESC LIMIT 40').all().filter(b => String(b.at || '').slice(0, 10) === day); } catch (e) { }
    try { devs = st("SELECT fp,name,last_at FROM dev_reg WHERE substr(last_at,1,10)=? ORDER BY last_at DESC").all(day); } catch (e) { }
    try { lastBk = metaGet('lbLast') || null; } catch (e) { }
    /* القفلة النظيفة تغلب: القفلة التي سُجّلت بعد ما الخادم قام تاني غير «وقوع» */
    const crashes = boots.filter(b => b.reason === 'crash' && !b.clean_at).length;
    return send(res, 200, {
      ok: true, day: day, now: nowISO(), ver: APP_VER, upSec: Math.round(process.uptime()),
      starts: boots.length, crashes: crashes, lastStart: boots.length ? boots[0].at : null,
      boots: boots.slice(0, 10), devicesToday: devs.length, devices: devs.slice(0, 20).map(d => ({ name: d.name || '', last: d.last_at || '' })),
      lastBackup: lastBk, lastBackupErr: metaGet('lbLastErr') || null,
      dbHealth: DB_HEALTH || null
    });
  }
  /* 0.36.302 (بند ٤): عدد الأجهزة المتصلة الآن — لأي مستخدم مسجّل، بدون أسماء ولا IP */
  if (p === '/api/devcount') {
    return send(res, 200, { ok: true, n: devActive().length, limit: DEV_LIMIT, single: adminSingleOn() });
  }
  if (p === '/api/status') {
    return send(res, 200, statusFor(a.u));
  }

  if (p.indexOf('/api/cloud') === 0) {
    if (await cloud.handle(p, m, a, req, res, send, readBody)) return;
  }

  return send(res, 404, { ok: false, error: 'غير موجود' });
}

/* ---------- الرجوع من نسخة (محلي أو من السحابة) ---------- */
function doRestore(p2, who, note) {
  const d = p2 && p2.data;
  if (!d || !Array.isArray(d.patients)) throw new Error('الملف هذا غير نسخة من البرنامج');
  tx(() => {
    st('DELETE FROM rec').run();
    st('DELETE FROM meta WHERE k IN (?,?,?)').run('cfg', 'govs', '_id');
    const up = st('INSERT INTO rec(coll,id,json) VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET json=excluded.json');
    for (const coll of Object.keys(d)) {
      if (coll === 'cfg' || coll === 'govs' || coll === '_id') continue;
      if (!Array.isArray(d[coll])) continue;
      for (const r of d[coll]) if (r && r.id != null) up.run(coll, +r.id, JSON.stringify(r));
    }
    if (d.cfg) metaSet('cfg', d.cfg);
    if (d.govs) metaSet('govs', d.govs);
    if (d._id) metaSet('_id', d._id);
    if (p2.users && Array.isArray(p2.users.users) && p2.users.users.length) {
      /* 0.36.409: الاستعادة كانت بتكتب مستخدمين من غير هاش — بعدها محدش يقدر يدخل.
         القاعدة: الهاش الحالي يفضل لو النسخة ما فيهاش هاش، ولو لا يوجد ولا حساب صالح بكلمة سر
         الحسابات الحالية تفضل مثل ما هي بدل ما المستشفى يقفل. */
      const _oldRows = st('SELECT json FROM users').all().map(r => JSON.parse(r.json));
      const _olds = new Map(_oldRows.map(u => [String(u.u || '').toLowerCase(), u]));
      const _keepDev = _oldRows.filter(u => u.role === 'dev');
      const merged = [];
      for (const u of p2.users.users) {
        if (!u || !u.u) continue;
        const rec = Object.assign({}, u);
        const old = _olds.get(String(rec.u).toLowerCase());
        if ((!rec.hash || !rec.salt) && old && old.hash) { rec.hash = old.hash; rec.salt = old.salt; }
        merged.push(rec);
      }
      /* 0.36.436: نفس القاعدة في مسار الاسترجاع من JSON — بيانات المرضى فقط، والحسابات لا تُمس.
         حسابات النسخة مرجعية، واستعادتها فعل منفصل صريح من صفحة المطور. */
      log('restore(json): accounts untouched — backup holds ' + merged.filter(u => u.hash && u.salt).length + ' reference account(s)');
    }
    metaSet('backupAt', Date.now());
    bumpVer();
    st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), who, 'restore', JSON.stringify({ at: p2.at || null, from: note || 'file' }));
  });
  log('restore by', who, note || 'file');
  return { version: getVer() };
}

/* ---------- السحابة: نسخة يومية مشفّرة على مشروع Firebase بتاعه ---------- */
const cloud = makeCloud({
  APP_VER, DATA, nowISO, fullState, listUsers,
  restore: (payload, who, note) => doRestore(payload, who, note),
  delta: (since) => stateDeltaSince(since),
  curRev: () => { try { return +st('SELECT v FROM chgseq WHERE id=1').get().v || 0; } catch (e) { return 0; } },
  log, audit: (u, k, dt) => st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), u, k, dt),
  isCloudUser: (u) => { try { return !!(u && (isAdmin(u) || isDev(u))); } catch (e) { return false; } }
});

/* 0.36.93: إنشاء/تغيير حساب المطور من سطر الأوامر — محمد فقط التي قاعد على الجهاز
   الاستخدام:  اضغط دبل كليك على create-dev-account.cmd  (أسهل طريقة)
   أو:  node server.js --dev-pass "كلمة السر" [--dev-user gama]
   أو متغيرات بيئة: NH_DEV_PASS / NH_DEV_USER  */
function devBoot() {
  const i = process.argv.indexOf('--dev-pass');
  const j = process.argv.indexOf('--dev-user');
  /* 0.36.95: لو الأمر كُتب من غير باسورد — رسالة واضحة بدل ما يعلّق */
  if (i > 0) {
    const nxt = String(process.argv[i + 1] || '');
    if (!nxt || nxt.indexOf('--') === 0) {
      console.log('');
      console.log('  يجب أن تحدد باسورد بعد --dev-pass');
      console.log('  مثال:  create-dev-account.cmd   (أسهل طريقة — بيسألك عن الباسورد)');
      console.log('  أو:    node server.js --dev-pass "كلمة السر"');
      console.log('');
      process.exit(1);
    }
  }
  const pw = String((i > 0 ? process.argv[i + 1] || '' : '') || process.env.NH_DEV_PASS || '');
  if (!pw) return false;
  const un = String((j > 0 ? process.argv[j + 1] || '' : '') || process.env.NH_DEV_USER || 'gama').trim() || 'gama';
  const salt = crypto.randomBytes(16).toString('hex');
  const ex = st('SELECT json FROM users WHERE u=?').get(un);
  const rec = Object.assign(ex ? JSON.parse(ex.json) : {}, {
    u: un, name: 'GAMA SOLUTIONS', role: 'dev', salt: salt, hash: pbk(pw, salt),
    disabled: false, perm: { pages: ['devset'], acts: [] }, created: (ex ? JSON.parse(ex.json).created : nowISO())
  });
  st('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run(un, JSON.stringify(rec));
  st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), un, 'devBoot', 'dev account set');
  log('✔ حساب المطور «' + un + '» ضُبط. شغّل الخادم تاني من غير الأمر هذا.');
  return true;
}


/* 0.36.212: حسابان تلقائيان أول تشغيل — مدير المستشفى m/m وحساب المطور mm/mm.
   لا يوجد أي خطوة يدوية، وبيتعملوا مرة واحدة فقط (meta.autoAccounts). */
/* 0.36.216: data\accounts.txt يُكتب في كل تشغيل — الحسابات التلقائية + حسابات الأدوار التجريبية
   (التي بتتزرع مع بيانات التجريبي) لأن محمد يعرف يدخل بأي دور. */
const DEMO_ROLE_USERS = ['rec1', 'rec2', 'acc', 'accmgr', 'nmgr', 'nurse', 'doc', 'pharm', 'purch', 'hr'];
function writeAccountsFile() {
  try {
    const rows = st('SELECT json FROM users').all().map(r => JSON.parse(r.json));
    const by = {};
    rows.forEach(x => { by[x.u] = x; });
    const L = [];
    L.push('El-Nahas Server — accounts (auto)');
    L.push('m / m   = مدير المستشفى (admin)');
    L.push('mm / mm = حساب المطور (dev)');
    const demo = DEMO_ROLE_USERS.filter(k => by[k]);
    if (demo.length) {
      L.push('');
      L.push('--- حسابات الأدوار للتجربة (بيانات التجريبي) ---');
      demo.forEach(k => L.push(k + ' / ' + k + ' = ' + (by[k].name || k) + '  [' + (by[k].role || 'user') + ']'));
    }
    L.push('');
    L.push('Change both passwords before real use — هذا خادم فيه بيانات مرضى.');
    fs.writeFileSync(path.join(DATA, 'accounts.txt'), L.join('\n') + '\n', 'utf8');
  } catch (e) { log('accounts.txt: ' + e.message); }
}

function autoAccounts() {
  try {
    /* 0.36.216: لم يبقَ يخرج لو الفلاج موجود — بيكمّل أي حساب ناقص.
       هذا التي كان يجعل mm غير موجود على قاعدة ضُبط عليها الفلاج قبل ما الحسابين يتعملوا. */
    const _done = !!metaGet('autoAccounts');
    const mk = (un, pw, name, role) => {
      if (st('SELECT 1 x FROM users WHERE u=?').get(un)) return;
      const salt = crypto.randomBytes(16).toString('hex');
      const rec = { u: un, name: name, role: role, salt: salt, hash: pbk(pw, salt), disabled: false,
        perm: role === 'dev' ? { pages: ['devset'], acts: [] } : { pages: [], acts: [] }, created: nowISO() };
      st('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run(un, JSON.stringify(rec));
      log('auto account: ' + un + ' (' + role + ')');
    };
    mk('m', 'm', 'مدير المستشفى', 'admin');
    mk('mm', 'mm', 'GAMA SOLUTIONS', 'dev');
    metaSet('autoAccounts', 1);
    writeAccountsFile();
  } catch (e) { log('auto accounts: ' + e.message); }
}

/* 0.36.210: إعادة ضبط حساب المدير من سطر الأوامر — الحل لما محمد يقفل نفسه برّه البرنامج
   الاستخدام:  دبل كليك على reset-admin.bat   (أسهل طريقة)
   أو:  node server.js --reset-admin ["كلمة السر"]   (الافتراضي Nahas@2026) */
/* 0.36.216: مسح قائمة الأجهزة من سطر الأوامر — reset-devices.bat بيستخدمه */
function devicesResetBoot() {
  if (process.argv.indexOf('--reset-devices') < 0) return false;
  try {
    const n = st('DELETE FROM dev_reg').run().changes || 0;
    st('DELETE FROM sess_dev').run();
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'local', 'devResetAll', String(n)); } catch (_) {}
    console.log('  ✔ مُسحت قائمة الأجهزة (' + n + ' جهاز). شغّل start.bat وادخل تاني.');
  } catch (e) { console.log('  ✖ ' + e.message); }
  return true;
}

/* 0.36.216: عرض المستخدمين من سطر الأوامر — status.bat بيستخدمه */
function accountsListBoot() {
  if (process.argv.indexOf('--accounts') < 0) return false;
  try {
    const rows = st('SELECT json FROM users').all().map(r => JSON.parse(r.json));
    console.log('  المستخدمين على القاعدة: ' + rows.length);
    rows.forEach(x => console.log('   - ' + x.u + '  |  ' + (x.name || '') + '  |  ' + (x.role || 'user') + (x.disabled ? '  | موقوف' : '')));
  } catch (e) { console.log('  تعذّر قراءة المستخدمين: ' + e.message); }
  return true;
}

function adminResetBoot() {
  const i = process.argv.indexOf('--reset-admin');
  const q = process.argv.indexOf('--quick-login');
  if (i < 0 && q < 0) return false;
  const isQ = q >= 0;
  const nxt = isQ ? '' : String(process.argv[i + 1] || '');
  const pw = isQ ? 'm' : ((!nxt || nxt.indexOf('--') === 0) ? (String(process.env.NH_ADMIN_PASS || '') || 'Nahas@2026') : nxt);
  const un = isQ ? 'm' : 'admin';
  console.log('');
  console.log('  ================================================================');
  console.log('   ' + (isQ ? 'دخول سريع للاختبار (m / m)' : 'إعادة ضبط حساب المدير') + ' — El-Nahas Server ' + APP_VER);
  console.log('  ----------------------------------------------------------------');
  try {
    const before = st('SELECT COUNT(*) n FROM users').get().n;
    const ex = st('SELECT json FROM users WHERE u=?').get(un);
    const old = ex ? JSON.parse(ex.json) : null;
    const salt = crypto.randomBytes(16).toString('hex');
    const rec = Object.assign({}, old || {}, {
      u: un, name: (old && old.name) || 'مدير المستشفى',
      role: 'admin',
      salt: salt, hash: pbk(pw, salt), disabled: false,
      perm: { pages: [], acts: [] }, dev: 0, mustChange: 1,
      created: (old && old.created) || nowISO(), resetAt: nowISO()
    });
    st('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run(un, JSON.stringify(rec));
    /* 0.36.216: الدخول السريع بيظبط حساب المطور mm/mm أيضًا (ولو موجود يعيد ضبط باسورده) */
    try {
      const ex2 = st('SELECT json FROM users WHERE u=?').get('mm');
      const s2 = crypto.randomBytes(16).toString('hex');
      const r2 = Object.assign(ex2 ? JSON.parse(ex2.json) : {}, {
        u: 'mm', name: 'GAMA SOLUTIONS', role: 'dev', salt: s2, hash: pbk('mm', s2), disabled: false,
        perm: { pages: ['devset'], acts: [] }, mustChange: 1, created: (ex2 ? JSON.parse(ex2.json).created : nowISO()), resetAt: nowISO()
      });
      st('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run('mm', JSON.stringify(r2));
      console.log('   ✔ حساب المطور mm / mm ضُبط أيضًا');
    } catch (_) {}
    try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), un, 'adminReset', 'إعادة ضبط حساب المدير'); } catch (_) {}
    console.log('   ✔ حُفظ الحساب في قاعدة البيانات: ' + path.join(DATA, 'nahhas.db'));
    console.log('   المستخدمين قبل: ' + before + ' — بعد: ' + st('SELECT COUNT(*) n FROM users').get().n);
    console.log('  ----------------------------------------------------------------');
    console.log('   اسم المستخدم:  ' + un);
    console.log('   كلمة السر:     ' + pw);
    if (isQ) console.log('   الدور:         مدير المستشفى (كل الصلاحيات)');
    console.log('  ----------------------------------------------------------------');
    console.log('   1) شغّل start.bat');
    console.log('   2) افتح http://localhost:8080');
    console.log('   3) ادخل بـ ' + un + ' / ' + pw);
    console.log('   4) غيّر كلمة السر فورًا من الإعدادات ← المستخدمين');
    console.log('  ================================================================');
    console.log('');
    return true;
  } catch (e) {
    const m = String((e && e.message) || e);
    console.log('   ✖ لم أستطع أعدّل قاعدة البيانات: ' + m);
    if (/lock|busy|SQLITE_BUSY/i.test(m)) {
      console.log('   السبب: الخادم يعمل وواخد قاعدة البيانات.');
      console.log('   الحل: شغّل stop.bat الأول، ثم شغّل reset-admin.bat تاني.');
    } else {
      console.log('   اتأكد إن مجلد البرنامج كامل وإن فيه مجلد data.');
    }
    console.log('  ================================================================');
    console.log('');
    try { process.exitCode = 2; } catch (_) {}
    return 'fail';
  }
}

/* 0.36.391: حراس عامة — أي استثناء غير متوقع يتسجل والخادم يكمل بدل ما يموت ويوقف المستشفى */
process.on('uncaughtException', (e) => { try { log('uncaughtException: ' + (e && e.stack || e)); } catch (_) { } });
process.on('unhandledRejection', (e) => { try { log('unhandledRejection: ' + (e && e.stack || e)); } catch (_) { } });
/* ---------- الخادم ---------- */
/* 0.442.22: بث تعريف السيرفر على الشبكة المحلية (UDP) كل ٥ ثواني — الاسم ELNAHAS + المنفذ + الإصدار */
const DISC_PORT = 41234;
let _discSock = null;
function startDiscovery(port) {
  try {
    if (_discSock) { try { _discSock.close(); } catch (_) { } _discSock = null; }
    const dg = require('dgram');
    _discSock = dg.createSocket({ type: 'udp4', reuseAddr: true });
    _discSock.on('error', () => { });
    _discSock.bind(() => { try { _discSock.setBroadcast(true); } catch (_) { } });
    const send = () => { try { const m = Buffer.from(JSON.stringify({ name: 'ELNAHAS', port: port, ver: APP_VER, at: new Date().toISOString() })); _discSock.send(m, 0, m.length, DISC_PORT, '255.255.255.255', () => { }); } catch (_) { } };
    send(); setInterval(send, 5000).unref();
    log('LAN discovery broadcast on udp/' + DISC_PORT + ' port=' + port);
  } catch (e) { log('discovery failed: ' + e.message); }
}
const server = http.createServer((req, res) => {
  /* 0.36.391: req.url غلط (مثل //) كان يرمي TypeError: Invalid URL ويقتل الخادم.
     الطلب غير الصحيحة يرد 400 والخادم يكمل — أي سكانر على الشبكة ما يوقفش المستشفى. */
  let url;
  try { url = new URL(req.url, 'http://x'); }
  catch (e) {
    try { log('bad url: ' + String(req.url).slice(0, 120)); } catch (_) { }
    try { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('رابط غير صالح'); } catch (_) { }
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch(e => {
      const code = e.code && e.code >= 400 && e.code < 600 ? e.code : 500;
      if (!res.headersSent) send(res, code, { ok: false, error: String(e.message || e) });
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (url.pathname === '/join') {
    try {
      const port = (server.address() || {}).port || PORT0;
      const urls = lanAddresses().map(ip => 'http://' + ip + ':' + port);
      const html = fs.readFileSync(path.join(PUB, 'join.html'), 'utf8').replace('__URLS__', JSON.stringify(urls));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(html);
    } catch (e) { res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('join page missing'); }
  }
  if (url.pathname === '/site' || url.pathname === '/site/') return serveStatic(req, res, '/site/index.html');
  serveStatic(req, res, url.pathname);
});

function lanAddresses() {
  const out = [];
  const ifs = os.networkInterfaces();
  for (const k of Object.keys(ifs)) for (const a of ifs[k] || []) {
    if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return out;
}

server.on('listening', () => {
    const port = server.address().port;
    const ips = lanAddresses();
    const lines = [
      '',
      '  ============================================================',
      '   EL NAHAS SPECIALIZED HOSPITAL - SERVER IS RUNNING',
      '   Version: ' + APP_VER,
      '  ------------------------------------------------------------',
      '   This PC:        http://localhost:' + port,
      ...(ips.length ? ips.map(ip => '   Other devices:  http://' + ip + ':' + port) : ['   Other devices:  (no network address found)']),
      '  ------------------------------------------------------------',
      '   Keep this window open. Closing it stops the server.',
      '   Database: ' + DBF,
      '  ============================================================',
      ''
    ];
    /* فحص إقلاع: التحديث بيشغل النسخة الجديدة على بورت مؤقت وبيتأكد إنها قامت فعلًا */
    if (process.argv.includes('--selftest')) {
      try {
        const n = db.prepare('SELECT COUNT(*) c FROM rec').get().c;
        const u = db.prepare('SELECT COUNT(*) c FROM users').get().c;
        console.log('SELFTEST OK ver=' + APP_VER + ' rows=' + n + ' users=' + u);
        try { server.close(); } catch (_) {}
        process.exit(0);
      } catch (e) {
        console.log('SELFTEST FAIL ' + (e && e.message));
        process.exit(1);
      }
    }
    console.log(asciiOnly(lines.join('\n')));
    const urls = ips.map(ip => 'http://' + ip + ':' + port);
    try {
      fs.writeFileSync(path.join(DATA, 'addresses.txt'),
        'El Nahas Hospital - server addresses\n\n' +
        'Open from any device on the same network:\n' +
        (urls.length ? urls.join('\n') : '(no network address found)') + '\n\n' +
        'On this PC: http://localhost:' + port + '\n', 'utf8');
    } catch (_) {}
    /* 0.36.188: البورت الفعلي يُكتب في ملفات — لأن المثبّت والعميل مايفترضوش 8080 */
    try {
      const _u = 'http://localhost:' + port + '/';
      fs.writeFileSync(path.join(DATA, 'server-url.json'),
        JSON.stringify({ port: port, url: _u, lan: urls, at: nowISO() }, null, 2), 'utf8');
      try { fs.writeFileSync(path.join(ROOT, 'server-url.txt'), _u, 'utf8'); } catch (_) {}
      const _cd = path.join(ROOT, 'client');
      try { if (fs.existsSync(_cd)) fs.writeFileSync(path.join(_cd, 'server-url.txt'), _u, 'utf8'); } catch (_) {}
    } catch (_) {}
    try {
      fs.writeFileSync(path.join(DATA, 'العنوان.txt'),
        'افتح من أي جهاز في نفس الشبكة:\n' + (urls.length ? urls.join('\n') : '(لا يوجد عنوان شبكة)') +
        '\n\nعلى نفس الجهاز: http://localhost:' + port + '\n', 'utf8');
    } catch (_) {}
    if (OPEN_BROWSER && process.platform === 'win32') {
      try { require('child_process').spawn('cmd', ['/c', 'start', '', 'http://localhost:' + port], { detached: true, stdio: 'ignore' }).unref(); } catch (_) {}
    }
    const t = setInterval(() => {
      try { st('DELETE FROM sessions WHERE exp < ?').run(Date.now()); } catch (_) {}
    }, 3600 * 1000);
    t.unref();
});

/* 0.36.188: البورت التي عليه نسخة من نفس البرنامج — نستخدمه بدل ما نشغّل نسخة تانية على بورت تاني */
function sameProductOn(port, cb) {
  /* 0.36.188: الرد مرة واحدة فقط — timeout و error ممكن يضربوا الاتنين فيتادى start() مرتين (ERR_SERVER_ALREADY_LISTEN) */
  let done = false;
  const once = v => { if (done) return; done = true; try { cb(v); } catch (e) { } };
  try {
    const req = require('http').get({ host: '127.0.0.1', port: port, path: '/api/hello', timeout: 1200 }, res => {
      let b = ''; res.setEncoding('utf8');
      res.on('data', d => { b += d; if (b.length > 4000) req.destroy(); });
      res.on('end', () => { try { const j = JSON.parse(b); once(!!(j && (j.app === 'nahhas-server' || j.product === 'nahhas' || (j.ok && j.ver)))); } catch (e) { once(false); } });
    });
    req.on('timeout', () => { req.destroy(); once(false); });
    req.on('error', () => once(false));
  } catch (e) { once(false); }
}
/* 0.442.22: منفذ حر — يجرّب من الرقم المطلوب لفوق، ويكتب الناتج في port.txt */
function portFree(p) {
  return new Promise(res => {
    try { const srv = require('net').createServer(); srv.once('error', () => res(false)); srv.once('listening', () => srv.close(() => res(true))); srv.listen(p, '0.0.0.0'); } catch (e) { res(false); }
  });
}
async function pickFreePort(from) {
  for (let p = from + 1; p <= from + 40 && p <= 65535; p++) { if (await portFree(p)) return p; }
  return 0;
}
/* 0.442.22: لو العملية اللي ماسكة المنفذ نسخة قديمة من برنامجنا (ويندوز) نقتلها — غير كده لا نلمسها */
function killOwnOccupant(port) {
  if (process.platform !== 'win32') return false;
  try {
    const cp = require('child_process');
    const ns = cp.execSync('netstat -ano -p tcp', { encoding: 'utf8', timeout: 8000 });
    const pids = new Set();
    ns.split(/\r?\n/).forEach(l => { const m = l.trim().match(/^\S+\s+(\S+):(\d+)\s+\S+\s+LISTENING\s+(\d+)$/i); if (m && +m[2] === +port) pids.add(m[3]); });
    for (const pid of pids) {
      if (+pid === process.pid) continue;
      let path = '', name = '';
      try { const w = cp.execSync('wmic process where processid=' + pid + ' get ExecutablePath,Name /format:list', { encoding: 'utf8', timeout: 8000 }); const mp = w.match(/ExecutablePath=([^\r\n]+)/); const mn = w.match(/Name=([^\r\n]+)/); path = mp ? mp[1].trim() : ''; name = mn ? mn[1].trim() : ''; } catch (_) { }
      if (/el-?nahas|nahhas/i.test(path) || /el-?nahas|nahhas/i.test(name)) {
        try { cp.execSync('taskkill /PID ' + pid + ' /F /T', { timeout: 8000 }); } catch (_) { }
        return true;
      }
    }
  } catch (_) { }
  return false;
}
function start(port, tries) {
  tries = tries || 0;
  /* 0.36.392: قفل مجلد البيانات — نسختين على نفس القاعدة كانت تفتح على بورت تاني وتعمل تعارض صامت */
  try {
    const lockF = path.join(DATA, 'server.lock');
    let prev = null;
    try { prev = JSON.parse(fs.readFileSync(lockF, 'utf8')); } catch (e) { prev = null; }
    let alive = false;
    if (prev && prev.pid) {
      try { process.kill(prev.pid, 0); alive = true; } catch (e) { alive = false; }
    }
    if (alive && +prev.pid !== process.pid) {
      const msg = 'الخادم يعمل بالفعل على نفس مجلد البيانات (عملية ' + prev.pid + '، بدأت ' + (prev.at || '') + ').\n'
        + 'شغّل نسخة واحدة فقط. لو تأكدت أن النسخة القديمة متوقفة، احذف الملف: ' + lockF;
      try { console.error('!! ' + msg); } catch (_) { }
      try { log('second instance blocked: ' + JSON.stringify(prev)); } catch (_) { }
      setTimeout(() => process.exit(3), 500);
      return;
    }
    fs.writeFileSync(lockF, JSON.stringify({ pid: process.pid, at: new Date().toISOString(), ver: APP_VER }), 'utf8');
    process.on('exit', () => { try { fs.rmSync(lockF, { force: true }); } catch (_) { } });
  } catch (e) { try { log('lock file failed: ' + e.message); } catch (_) { } }
  server.once('error', e => {
    if (e.code === 'EADDRINUSE' && tries < 10) {
      return sameProductOn(port, mine => {
        if (mine) {
          log('برنامج المستشفى يعمل بالفعل على البورت', port, '— هستخدمه وغير هشغّل نسخة تانية');
          try {
            const u = 'http://localhost:' + port + '/';
            fs.writeFileSync(path.join(DATA, 'server-url.json'), JSON.stringify({ port: port, url: u, reuse: true, at: nowISO() }, null, 2), 'utf8');
            try { fs.writeFileSync(path.join(ROOT, 'server-url.txt'), u, 'utf8'); } catch (_) {}
            const _cd2 = path.join(ROOT, 'client');
            try { if (fs.existsSync(_cd2)) fs.writeFileSync(path.join(_cd2, 'server-url.txt'), u, 'utf8'); } catch (_) {}
          } catch (_) {}
          console.log('\n  البرنامج يعمل بالفعل: http://localhost:' + port + '/\n');
          process.exit(0);
        }
        /* 0.442.22: المنفذ مشغول — أولًا لو ماسكه نسخة قديمة من برنامجنا نقتلها (ويندوز)، وإلا نختار منفذ حر */
        (async () => {
          let killed = false;
          try { killed = killOwnOccupant(port); } catch (_) { }
          if (killed) {
            log('أُغلقت نسخة قديمة كانت ماسكة المنفذ ' + port);
            await new Promise(r => setTimeout(r, 1500));
            return server.listen(port, '0.0.0.0');
          }
          const alt = await pickFreePort(port);
          if (!alt) {
            const msg = 'البورت ' + port + ' مشغول ببرنامج تاني ولا يوجد منفذ حر قريب.';
            log('!! ' + msg);
            try { fs.writeFileSync(path.join(DATA, 'last-error.txt'), nowISO() + ' ' + msg + '\n', 'utf8'); } catch (_) { }
            console.log('\n  ' + msg + '\n');
            process.exit(3);
          }
          log('المنفذ ' + port + ' مشغول ببرنامج تاني — تم اختيار المنفذ الحر ' + alt);
          try { fs.writeFileSync(path.join(ROOT, 'port.txt'), String(alt), 'utf8'); } catch (_) { }
          start(alt, tries + 1);
        })();
      });
    }
    console.error('server start failed:', e.message);
    process.exit(1);
  });
  autoAccounts();
  if (accountsListBoot()) { try { process.exit(0); } catch (e) {} }
  if (devicesResetBoot()) { try { process.exit(0); } catch (e) {} }
  const _ar = adminResetBoot();
  if (_ar) { try { process.exit(_ar === 'fail' ? 2 : 0); } catch (e) {} return; }
  if (devBoot()) { try { process.exit(0); } catch (e) {} }
  /* 0.36.388: ترحيل uuid مرة واحدة قبل ما الخادم يفتح — لو فشل، الحفظ يُرفض برسالة واضحة */
  try { const _um = uuidBackfill(); if (!_um.ok) log('!! uuid migration failed: ' + _um.err); } catch (e) { log('!! uuid migration crashed: ' + e.message); }
  const _go = () => { server.listen(port, '0.0.0.0', () => { startDiscovery(port); try { metaSet('srvRestarts', (+(metaGet('srvRestarts') || 0)) + 1); metaSet('srvLastStart', nowISO()); } catch (_) { } }); };
  /* 0.36.210: حارس النسخة الواحدة — لو فيه نسخة تانية سارية على الجهاز بنقف ونقول مكانها */
  if (process.env.NH_MULTI === '1' || process.argv.indexOf('--multi') > 0) return _go();
  try {
    require('./instance.js').scanOthers(port).then(list => {
      if (!list.length) return _go();
      const x = list[0];
      const msg = 'فيه نسخة تانية سارية من البرنامج على البورت ' + x.port + (x.path ? (' من المسار: ' + x.path) : '') +
        ' — اقفلها الأول (شغّل stop.bat من مجلدها) ثم شغّل النسخة هذه.';
      log('!! ' + msg);
      try { fs.writeFileSync(path.join(DATA, 'last-error.txt'), nowISO() + ' ' + msg + '\n', 'utf8'); } catch (_) {}
      console.log('\n  ' + msg + '\n');
      console.log('  لو بحاجة تشغّل النسختين مع بعض: start.bat --multi\n');
      process.exit(4);
    }).catch(() => _go());
  } catch (e) { _go(); }
}
/* 0.36.87: حماية من فتح قاعدة فاضية بغير الصحيحة (تحديث، فولدر جديد، تشغيل من مسار مختلف)
   لو القاعدة الحالية فاضية ويوجد فيه قاعدة تانية فيها بيانات جانبنا — بنحذّر بصوت عالي ونسجّل المكان. */
function dbCountsOf(file) {
  try {
    const { DatabaseSync } = require('node:sqlite');
    const d = new DatabaseSync(file, { readOnly: true });
    const rows = d.prepare('SELECT COUNT(*) c FROM rec').get().c;
    const users = d.prepare('SELECT COUNT(*) c FROM users').get().c;
    try { d.close(); } catch (_) { }
    return { rows: rows, users: users };
  } catch (e) { return null; }
}
function findOtherDbs() {
  const out = [], seen = new Set();
  const push = f => {
    try {
      const rp = path.resolve(f);
      if (seen.has(rp) || rp === path.resolve(DBF)) return;
      seen.add(rp);
      if (!fs.existsSync(rp)) return;
      const stt = fs.statSync(rp);
      if (!stt.isFile() || stt.size < 4096) return;
      const c = dbCountsOf(rp);
      if (c && c.rows > 0) out.push({ file: rp, rows: c.rows, users: c.users, at: stt.mtime.toISOString(), size: stt.size });
    } catch (_) { }
  };
  try { for (const f of fs.readdirSync(BKD)) if (/\.db$/i.test(f)) push(path.join(BKD, f)); } catch (_) { }
  try { for (const f of fs.readdirSync(path.join(DATA, 'backups'))) { const q = path.join(DATA, 'backups', f, 'nahhas.db'); push(q); } } catch (_) { }
  const SKIPDIR = /^(windows|program files|program files \(x86\)|programdata|\$recycle\.bin|system volume information|node_modules|appdata|recovery|perflogs|msocache|config\.msi)$/i;
  let budget = 400;
  for (const base of [path.dirname(ROOT), path.dirname(path.dirname(ROOT))]) {
    if (budget <= 0) break;
    try {
      for (const e of fs.readdirSync(base, { withFileTypes: true })) {
        if (budget <= 0) break;
        if (!e.isDirectory() || SKIPDIR.test(e.name) || e.name.charAt(0) === '.') continue;
        budget--;
        push(path.join(base, e.name, 'data', 'nahhas.db'));
        try {
          for (const e2 of fs.readdirSync(path.join(base, e.name), { withFileTypes: true })) {
            if (budget <= 0) break;
            if (!e2.isDirectory() || SKIPDIR.test(e2.name) || e2.name.charAt(0) === '.') continue;
            budget--;
            push(path.join(base, e.name, e2.name, 'data', 'nahhas.db'));
          }
        } catch (_) { }
      }
    } catch (_) { }
  }
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return out;
}
let DB_WARN = null;
/* 0.36.112: فحص سلامة قاعدة البيانات عند كل إقلاع — لو فيه تلف بنرجّع آخر نسخة سليمة ونقول للمستخدم */
let DB_HEALTH = _recovered ? { at: nowISO(), db: DBF, ok: true, restoredFrom: _recovered.file, prevDetail: _recovered.why } : null;
function dbIntegrity() {
  try {
    const r = db.prepare('PRAGMA integrity_check').all();
    const txt = (r && r.length ? (r[0].integrity_check || Object.values(r[0])[0]) : '') + '';
    return { ok: txt.toLowerCase() === 'ok', detail: txt.slice(0, 200) };
  } catch (e) { return { ok: false, detail: e.message }; }
}
function bootIntegrityCheck() {
  const h = dbIntegrity();
  DB_HEALTH = Object.assign({}, DB_HEALTH || {}, { at: nowISO(), db: DBF }, h);
  try { metaSet('dbHealth', DB_HEALTH); } catch (_) { }
  if (h.ok) { log('db integrity: ok'); return; }
  log('!! DB INTEGRITY FAILED: ' + h.detail);
  try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'system', 'dbCorrupt', h.detail); } catch (_) { }
  /* بنجرّب نسترجع من آخر نسخة سليمة عندنا (محلية مشفرة) */
  try {
    const cands = fs.readdirSync(BKD).filter(f => /^nahhas-\d{4}-\d{2}-\d{2}\.db\.nhbak$/.test(f)).sort().reverse();
    for (const f of cands) {
      const p2 = bkkey.open(fs.readFileSync(path.join(BKD, f)));
      if (!p2 || p2.length < 100) continue;
      const tmp = path.join(BKD, '.restore-corrupt-' + Date.now() + '.db');
      fs.writeFileSync(tmp, p2);
      const c2 = dbCountsOf(tmp);
      if (!c2 || !c2.rows) { try { fs.rmSync(tmp, { force: true }); } catch (_) { } continue; }
      try { if (fs.existsSync(DBF)) fs.copyFileSync(DBF, DBF + '.corrupt-' + Date.now()); } catch (_) { }
      try { fs.copyFileSync(tmp, DBF); } catch (e) { log('restore corrupt failed: ' + e.message); }
      try { fs.rmSync(tmp, { force: true }); } catch (_) { }
      try { fs.rmSync(DBF + '-wal', { force: true }); } catch (_) { }
      try { fs.rmSync(DBF + '-shm', { force: true }); } catch (_) { }
      DB_HEALTH = Object.assign({ at: nowISO(), db: DBF, ok: true, restoredFrom: f, prevDetail: h.detail }, {});
      log('db restored from backup after corruption: ' + f + ' rows=' + c2.rows);
      return DB_HEALTH;
    }
  } catch (e) { log('corrupt restore failed: ' + e.message); }
  return DB_HEALTH;
}
function bootDbCheck() {
  try {
    const rows = st('SELECT COUNT(*) c FROM rec').get().c, us = st('SELECT COUNT(*) c FROM users').get().c;
    if (AUTORESTORE && rows > 0) {
      DB_WARN = null;
      log('!! AUTO-RESTORED data after update: from ' + AUTORESTORE.from + ' rows=' + rows + ' (expected ' + AUTORESTORE.expected + ')');
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'system', 'autoRestoreData', JSON.stringify(AUTORESTORE)); } catch (_) { }
      try { fs.rmSync(path.join(DATA, 'update', 'expect.json'), { force: true }); } catch (_) { }
      return;
    }
    const expF = path.join(DATA, 'update', 'expect.json');
    let exp = null; try { exp = JSON.parse(fs.readFileSync(expF, 'utf8')); } catch (_) { }
    if (rows > 0 || us > 0) {
      DB_WARN = null;
      try { fs.rmSync(expF, { force: true }); } catch (_) { }
      return;
    }
    const others = findOtherDbs().slice(0, 5);
    if (exp && +exp.rows > 0) {
      DB_WARN = { kind: 'after-update', rows: rows, users: us, db: DBF, expected: exp, others: others, at: nowISO() };
    } else if (others.length) {
      DB_WARN = { kind: 'empty-db', rows: rows, users: us, db: DBF, others: others, at: nowISO() };
    } else { DB_WARN = null; return; }
    log('!! EMPTY DB WARNING (' + DB_WARN.kind + '): ' + DBF + ' rows=' + rows + ' users=' + us
      + (exp ? ' expected rows=' + exp.rows : '') + ' | other dbs: ' + others.map(o => o.file + ' (' + o.rows + ')').join(' | '));
    try { fs.writeFileSync(path.join(DATA, 'empty-db-warning.json'), JSON.stringify(DB_WARN, null, 2), 'utf8'); } catch (_) { }
  } catch (e) { log('db check failed', e.message); }
}
/* 0.36.203: تقليم فولدر النسخ — سقف 3 جيجا. ممنوع يمسح: أحدث نسخة، آخر نسخة يومية،
   أو أي نسخة «قبل استرجاع/قبل حذف». الباقي بيتحذف من الأقدم للأحدث. */
function bkPrune() {
  try {
    const MAXB = 3 * 1024 * 1024 * 1024;
    const files = fs.readdirSync(BKD).filter(f => /\.(nhbak|db)$/i.test(f)).map(f => {
      const stt = fs.statSync(path.join(BKD, f)); return { f: f, s: stt.size, m: stt.mtimeMs };
    });
    let total = files.reduce((a, x) => a + x.s, 0);
    if (total <= MAXB) return { total: total, removed: 0 };
    const newest = files.slice().sort((a, b) => b.m - a.m)[0];
    const lastDaily = files.filter(x => /^nahhas-\d{4}-\d{2}-\d{2}\.db/i.test(x.f)).sort((a, b) => b.m - a.m)[0];
    let removed = 0;
    for (const x of files.slice().sort((a, b) => a.m - b.m)) {
      if (total <= MAXB) break;
      if (newest && x.f === newest.f) continue;
      if (lastDaily && x.f === lastDaily.f) continue;
      if (/^(pre|predelete|prerestore)/i.test(x.f)) continue;
      try { fs.unlinkSync(path.join(BKD, x.f)); total -= x.s; removed++; log('prune backup', x.f); } catch (e) { }
    }
    return { total: total, removed: removed };
  } catch (e) { log('prune failed', e.message); return null; }
}

/* 0.34.0: نسخة أمان عند كل إقلاع — لو حصل أي مسح بغير الصحيحة، آخر حالة معروفة موجودة على القرص */
/* 0.36.409: النسخة بتتنفّذ في الخلفية بعد ما الخادم يبدأ يسمع — VACUUM على قاعدة كبيرة كان يوقف الإقلاع ثواني */
function bootSnapshotJob(){ if (!process.argv.includes('--close-run')) try {
  /* 0.36.107: نسخة الإقلاع بقت مشفرة مثل كل النسخ — لا يوجد ملف قاعدة مفتوح في فولدر النسخ */
  const bootName = 'startup-' + ymd() + '-' + String(Date.now()).slice(-6) + '.db.nhbak';
  const total0 = st('SELECT COUNT(*) c FROM rec').get().c;
  /* 0.36.409: نسخة الإقلاع شرطية — مرة كل 24 ساعة أو لو لا يوجد نسخة حديثة.
     5.8 ثانية في كل قومة مقابل فايدة مش مؤكدة = إقلاع بطيء كل صباح. */
  let _snapAge = Infinity;
  try { const _lb = metaGet('lastBootSnap'); if (_lb && _lb.at) _snapAge = Date.now() - new Date(_lb.at).getTime(); } catch (e) { }
  let _snapExists = false;
  try { _snapExists = fs.readdirSync(BKD).some(f => /^startup-.*\.db(\.nhbak)?$/.test(f)); } catch (e) { }
  if (total0 > 0 && (_snapAge > 24 * 3600 * 1000 || !_snapExists)) {
    /* 0.36.409: النسخة ما تبدأش والخادم مشغول — تستنى لحظة سكون (٢٠ ثانية بلا طلبات) وتعيد المحاولة كل ٥ دقايق */
    try {
      if (Date.now() - (typeof LAST_REQ_AT === 'number' ? LAST_REQ_AT : 0) < 20000) {
        setTimeout(bootSnapshotJob, 5 * 60000);
        metaSet('lastBoot', { at: nowISO(), rows: total0 });
        return;
      }
    } catch (e) { }
    /* 0.36.409: النسخة تُبنى في عملية منفصلة — VACUUM والتشفير داخل الخادم كانوا يجمّدوا كل الطلبات ٦-٧ ثواني */
    try {
      const { spawn } = require('child_process');
      const ch = spawn(process.execPath, [path.join(__dirname, 'snapshot.js'), DATA, bootName], { stdio: 'ignore', windowsHide: true });
      ch.on('exit', (code) => {
        if (code === 0) { try { metaSet('lastBootSnap', { at: nowISO(), rows: total0, file: bootName }); } catch (e) { } log('boot snapshot', bootName, 'rows', total0, '(child)'); }
        else log('boot snapshot child failed', code);
      });
      ch.on('error', (e) => log('boot snapshot spawn failed', e.message));
    } catch (e) { log('boot snapshot spawn error', e.message); }
  }
  metaSet('lastBoot', { at: nowISO(), rows: total0 });
  try { const _pr = bkPrune(); if (_pr) metaSet('bkSize', { at: nowISO(), total: _pr.total, removed: _pr.removed }); } catch (e) { }
} catch (e) { log('boot snapshot failed', e.message); } }
try { setTimeout(bootSnapshotJob, 1200); } catch (e) { }

try { bootDbCheck(); } catch (e) { log('bootDbCheck failed', e.message); }
try { bootIntegrityCheck(); } catch (e) { log('bootIntegrityCheck failed', e.message); }

/* 0.36.188: علامة إقلاع تُكتب قبل أي شيء — لو الخادم مات فورًا بنعرف إنه بدأ أصلًا ولا لأ */
try {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, 'boot.txt'),
    'started ' + new Date().toISOString() + '\nver ' + APP_VER + '\nnode ' + process.version +
    '\nexe ' + process.execPath + '\nargv ' + JSON.stringify(process.argv.slice(1)) + '\nplatform ' + process.platform + '\n', 'utf8');
} catch (_) { }

/* 0.36.188: أي خطأ قاتل يُكتب في السجل — لأن نعرف سبب توقّف الخادم على ويندوز */
try {
  process.on('uncaughtException', e => {
    try { log('FATAL uncaught: ' + (e && (e.stack || e.message || e))); } catch (_) { }
    try { console.error('\n!! خطأ قاتل: ' + (e && (e.stack || e.message))); } catch (_) { }
    setTimeout(() => process.exit(1), 300);
  });
  process.on('unhandledRejection', e => {
    try { log('FATAL rejection: ' + (e && (e.stack || e.message || e))); } catch (_) { }
    try { console.error('\n!! خطأ غير معالج: ' + (e && (e.stack || e.message))); } catch (_) { }
  });
} catch (_) { }

if (process.argv.includes('--close-run')) {
  /* بيتشغل من start.cmd بعد ما الخادم يقفل: نسخة + ذاكرة USB + إيميل، وبعدها خروج */
  runClose('start.cmd').finally(() => { try { db.close(); } catch (e) { } process.exit(0); });
} else {
  start(PORT0);
  /* إغلاق آمن عند إشارات النظام (Ctrl+C / قفل النافذة / إيقاف من البرنامج) */
  let _closing = false;
  const _bye = (sig) => {
    if (_closing) return;
    _closing = true;
    log('shutdown signal', sig);
    try { markCleanBoot(); } catch (e) { }
    setTimeout(() => { try { db.close(); } catch (e) { } process.exit(0); }, CLOSE_MAX_MS + 5000).unref();
    try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (e) { log('checkpoint on close failed: ' + e.message); }
    runClose(sig).finally(() => { try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (e) { } try { db.close(); } catch (e) { } process.exit(0); });
  };
  ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'].forEach(sig => { try { process.on(sig, () => _bye(sig)); } catch (e) { } });
  /* 0.36.392: تفريغ الـWAL كل دقيقة — لأن الـWAL ما يفضلش فيه شغل غير مكتوب في ملف القاعدة */
  setInterval(() => { try { db.exec('PRAGMA wal_checkpoint(PASSIVE)'); } catch (e) { } }, 60 * 1000);
  setTimeout(() => { try { bkSchedTick(); } catch (e) { log('backup tick failed:', e.message); } }, BK_TEST ? 3000 : 60 * 1000);
  setInterval(() => { try { bkSchedTick(); } catch (e) { log('backup tick failed:', e.message); } }, BK_TEST ? 20 * 1000 : 60 * 1000);
  /* 0.36.409: فروق محلية كل دقيقة */
  try { MIN_LAST_REV = +st('SELECT v FROM chgseq WHERE id=1').get().v || 0; } catch (e) { MIN_LAST_REV = 0; }
  setInterval(() => { try { minuteDeltaTick(); } catch (e) { } }, 60 * 1000);
  setTimeout(() => { try { alertTick(); } catch (e) { } }, 4000);
  setInterval(() => { try { alertTick(); } catch (e) { } }, 60 * 1000);
  if (BK_TEST) log('BK TEST MODE on — local daily backup runs within seconds (NH_BK_TEST=1)');
  setTimeout(() => { cloud.tick().catch(() => {}); }, 90 * 1000);
  /* 0.36.409: كل دقيقة — والرفع نفسه ما بيحصلش لو لا يوجد تغيير (لا يوجد طلب شبكة) */
  setInterval(() => { cloud.tick().catch(() => {}); }, 60 * 1000);
  /* 0.36.112: الإيميل أصبح جزء من جدول النسخ (bkSchedTick) */
}

