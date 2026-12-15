/* اختبارات آلية لمستشفى النحاس — أمر واحد: node tests/run.mjs
   بتشغّل نسخة سيرفر على قاعدة فاضية في فولدر مؤقت، وبتختبر قواعد الصلاحيات
   والحفظ على السيرفر بنداءات مباشرة (مش من الشاشة).
   كل حالة: اسم · المتوقع · الناتج · نجح/فشل. آخر السطور: الإجمالي. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'server-nahhas');
const PORT = 5901;
const BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const results = [];
function check(name, expected, got, extra) {
  const ok = String(expected) === String(got);
  results.push({ name, expected, got, ok, extra: extra || '' });
  console.log((ok ? '✔' : '✖') + ' ' + name + (ok ? '' : '   متوقع: ' + expected + '   الناتج: ' + got + (extra ? '   ' + extra : '')));
}

/* ---------- سيرفر مؤقت ---------- */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-tests-'));
function prep() {
  for (const f of fs.readdirSync(SRC)) {
    if (['data', 'dist', 'node_modules', 'public'].includes(f)) continue;
    const s = path.join(SRC, f), d = path.join(TMP, f);
    if (fs.statSync(s).isDirectory()) fs.cpSync(s, d, { recursive: true });
    else fs.copyFileSync(s, d);
  }
  fs.cpSync(path.join(SRC, 'public'), path.join(TMP, 'public'), { recursive: true });
  fs.mkdirSync(path.join(TMP, 'data'), { recursive: true });
}
let srv = null;
async function start() {
  prep();
  srv = spawn('node', ['server.js', '--port=' + PORT, '--no-open'], { cwd: TMP, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + '/api/hello'); if (r.ok) return await r.json(); } catch (e) { }
    await sleep(400);
  }
  throw new Error('السيرفر ما قامش');
}
function stop() { try { srv.kill('SIGKILL'); } catch (e) { } }

/* ---------- مستخدمين ---------- */
const HITER = 150000;
const mkUser = (u, name, role, pages, acts, pass) => {
  const salt = crypto.randomBytes(8).toString('hex');
  return { u, name, role, salt, hash: crypto.pbkdf2Sync(String(pass), salt, HITER, 32, 'sha256').toString('hex'), disabled: false, perm: { pages, acts }, created: Date.now() };
};
async function call(pathname, token, method, body) {
  const h = { 'content-type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + pathname, { method: method || 'GET', headers: h, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch (e) { j = {}; }
  return { status: r.status, body: j };
}
let saveSeq = 0;
const save = (token, ops, del, meta) => call('/api/save', token, 'POST', {
  saveId: 'test-' + Date.now() + '-' + (++saveSeq), ops: ops || {}, del: del || {}, newIds: {}, meta: meta || {}
});

/* ---------- التشغيل ---------- */
const t0 = Date.now();
const hello = await start();
console.log('سيرفر الاختبار: ' + hello.ver + '  (فولدر ' + TMP + ')');

const admin = mkUser('admin1', 'مدير', 'admin', [], [], 'Test1234');
const emp = mkUser('emp1', 'موظف استقبال', 'user', ['invoices', 'patients'], ['invNew'], 'Test1234');
let r = await call('/api/users', null, 'POST', { users: [admin] });
check('إنشاء أول حساب مدير', 200, r.status);
const la = await call('/api/login', null, 'POST', { u: 'admin1', p: 'Test1234' });
const AT = la.body.token;
check('دخول المدير', 200, la.status);
/* قاعدة الاختبار فاضية وفي /tmp قواعد قديمة — بنأكد تحذير القاعدة الفاضية عشان الحفظ يشتغل */
r = await call('/api/db/accept', AT, 'POST', { word: 'متأكد' });
check('تأكيد تحذير القاعدة الفاضية', 200, r.status, (r.body.error || ''));
r = await call('/api/users', AT, 'POST', { users: [admin, emp] });
check('إضافة موظف', 200, r.status, (r.body.error || ''));
const le = await call('/api/login', null, 'POST', { u: 'emp1', p: 'Test1234' });
const ET = le.body.token;
check('دخول الموظف', 200, le.status);

/* بيانات أساسية: مريض + فاتورة + خدمة */
const st0 = (await call('/api/state', AT)).body.state;
const pid = 59000001, iid = 59000001, sid = 59000001;
const patient = { id: pid, name: 'مريض اختبار', phone: '01234567890', rev: 0 };
const invoice = { id: iid, no: 'INV-T-1', patient: pid, date: '2026-12-15', items: [{ name: 'كشف', price: 100, qty: 1 }], disc: 0, total: 100, rev: 0 };
const service = { id: sid, name: 'كشف اختبار', price: 100, rev: 0 };
r = await save(AT, { patients: [patient], invoices: [invoice], services: [service] });
check('المدير يقدر يعمل بيانات أساسية', 200, r.status);

/* ===== الصلاحيات: الموظف ممنوع ===== */
r = await save(ET, { invoices: [Object.assign({}, invoice, { disc: 20, rev: 1 })] });
check('منع الخصم على فاتورة (discount)', 403, r.status, (r.body.error || ''));
r = await save(ET, {}, { invoices: [iid] });
check('منع حذف فاتورة (delInv)', 403, r.status, (r.body.error || ''));
r = await save(ET, { closings: [{ id: 59000001, date: '2026-12-15', total: 0, rev: 0 }] });
check('منع تقفيلة اليوم (closeDay)', 403, r.status, (r.body.error || ''));
r = await save(ET, { refunds: [{ id: 59000001, patient: pid, amt: 50, rev: 0 }] });
check('منع رد نقدي (refund)', 403, r.status, (r.body.error || ''));
r = await save(ET, { services: [Object.assign({}, service, { price: 999, rev: 1 })] });
check('منع تعديل سعر خدمة (priceEdit)', 403, r.status, (r.body.error || ''));
r = await save(ET, { moves: [{ id: 59000001, item: 59000001, type: 'in', qty: 5, why: 'إضافة', rev: 0 }] });
check('منع حركة مخزون (stockEdit)', 403, r.status, (r.body.error || ''));
r = await save(ET, { expenses: [{ id: 59000001, cat: 1, amt: 100, date: '2026-12-15', rev: 0 }] });
check('منع تسجيل مصروف (expense)', 403, r.status, (r.body.error || ''));
r = await call('/api/backup', ET);
check('منع تنزيل نسخة احتياطية', 403, r.status, (r.body.error || ''));
r = await call('/api/users', ET);
check('قايمة المستخدمين للموظف = نفسه بس', '1', (r.body.users || []).length);
r = await call('/api/db/info', ET);
check('تفاصيل القاعدة مخفية عن الموظف', 'undefined', typeof (r.body.warn && r.body.warn.expected));

/* ===== الموظف مسموح ===== */
r = await save(ET, { invoices: [{ id: 59000002, no: 'INV-T-2', patient: pid, date: '2026-12-15', items: [{ name: 'كشف', price: 100, qty: 1 }], disc: 0, total: 100, rev: 0 }] });
check('الموظف يقدر يعمل فاتورة من غير خصم', 200, r.status, (r.body.error || ''));

/* ===== المدير مسموح لكل حاجة ===== */
const cur = (await call('/api/state', AT)).body.state;
const curInv = (cur.invoices || []).find(x => +x.id === iid) || invoice;
const curSrv = (cur.services || []).find(x => +x.id === sid) || service;
r = await save(AT, { invoices: [Object.assign({}, curInv, { disc: 20, rev: (+curInv.rev || 0) + 1 })] });
check('المدير يقدر يعمل خصم', 200, r.status, (r.body.error || ''));
r = await save(AT, { services: [Object.assign({}, curSrv, { price: 150, rev: (+curSrv.rev || 0) + 1 })] });
check('المدير يقدر يعدّل سعر خدمة', 200, r.status, (r.body.error || ''));
r = await save(AT, { refunds: [{ id: 59000001, patient: pid, amt: 50, rev: 0 }] });
check('المدير يقدر يعمل رد نقدي', 200, r.status, (r.body.error || ''));
r = await call('/api/backup', AT);
check('المدير ينزّل نسخة احتياطية', 200, r.status);
r = await call('/api/users', AT);
check('المدير يشوف كل المستخدمين', '2', (r.body.users || []).length);

/* ===== سجل التدقيق ===== */
const { DatabaseSync } = await import('node:sqlite');
const db = new DatabaseSync(path.join(TMP, 'data', 'nahhas.db'));
const denies = db.prepare("SELECT kind,COUNT(*) c FROM audit WHERE kind IN ('denyAct','denyBackup','denyWrite') GROUP BY kind").all();
const dmap = {}; for (const x of denies) dmap[x.kind] = x.c;
check('سجل التدقيق سجّل منع الفعل', true, (dmap.denyAct || 0) >= 4 && (dmap.denyWrite || 0) >= 2, JSON.stringify(dmap));
check('سجل التدقيق سجّل منع النسخة الاحتياطية', true, (dmap.denyBackup || 0) >= 1);

stop();
const pass = results.filter(x => x.ok).length;
console.log('\n===== النتيجة: ' + pass + '/' + results.length + ' نجح · ' + (results.length - pass) + ' فشل · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' ثانية =====');
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
process.exit(pass === results.length ? 0 : 1);
