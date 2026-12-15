/* مراجعة صلاحيات دور الاستقبال — نداءات مباشرة للسيرفر (مش من الشاشة).
   الأمر: node tests/audit-reception.mjs
   بيطبع جدول: كل إجراء · مسموح/مرفوض · كود الرد · الرسالة. وأي انحراف عن المتوقع بيطلع ✖. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'server-nahhas');
const PORT = 5903;
const BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-audit-'));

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
const HITER = 150000;
const mkUser = (u, name, role, pages, acts, pass) => {
  const salt = crypto.randomBytes(8).toString('hex');
  return { u, name, role, salt, hash: crypto.pbkdf2Sync(String(pass), salt, HITER, 32, 'sha256').toString('hex'), disabled: false, perm: { pages, acts }, created: Date.now() };
};
async function call(p, token, method, body) {
  const h = { 'content-type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + p, { method: method || 'GET', headers: h, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch (e) { j = {}; }
  return { status: r.status, body: j };
}
let seq = 0;
const save = (tok, ops, del, meta) => call('/api/save', tok, 'POST', { saveId: 'a-' + Date.now() + '-' + (++seq), ops: ops || {}, del: del || {}, newIds: {}, meta: meta || {} });

await start();
const admin = mkUser('admin1', 'مدير', 'admin', [], [], 'Test1234');
// صلاحيات دور الاستقبال زي ما هي في البرنامج
const REC = { pages: ['today', 'chat', 'patients', 'queue', 'board', 'er', 'orders', 'invoices'], acts: ['chatUse', 'patientEdit', 'invNew', 'collect', 'erIntake', 'orderAdd', 'chargeAdd', 'admit'] };
const rec = mkUser('rec1', 'استقبال', 'reception', REC.pages, REC.acts, 'Test1234');
let r = await call('/api/users', null, 'POST', { users: [admin] });
const la = await call('/api/login', null, 'POST', { u: 'admin1', p: 'Test1234' });
const AT = la.body.token;
await call('/api/db/accept', AT, 'POST', { word: 'متأكد' });
await call('/api/users', AT, 'POST', { users: [admin, rec] });
const lr = await call('/api/login', null, 'POST', { u: 'rec1', p: 'Test1234' });
const RT = lr.body.token;

/* بيانات أساسية كمدير */
const st0 = (await call('/api/state', AT)).body.state;
const ID = 59000000;
const patient = { id: ID + 1, name: 'مريض استقبال', phone: '01000000000', no: '1', rev: 0 };
const service = { id: ID + 2, name: 'كشف', price: 100, rev: 0 };
const doctor = { id: ID + 3, name: 'د. اختبار', rev: 0 };
const clinic = { id: ID + 4, name: 'عيادة اختبار', rev: 0 };
const bed = { id: ID + 5, name: '101', rtype: 1, dept: 1, rev: 0 };
const item = { id: ID + 6, name: 'صنف اختبار', sell: 50, buy: 30, min: 2, rev: 0 };
const invoice = { id: ID + 7, no: 'INV-A-1', patient: patient.id, date: '2026-12-15', items: [{ name: 'كشف', price: 100, qty: 1 }], disc: 0, total: 100, rev: 0 };
await call('/api/db/accept', AT, 'POST', { word: 'متأكد' });
r = await save(AT, { patients: [patient], services: [service], doctors: [doctor], clinics: [clinic], beds: [bed], items: [item], invoices: [invoice] });
if (r.status !== 200) { console.log('تعذر تجهيز البيانات:', r.status, r.body); }

const cur = (await call('/api/state', AT)).body.state;
const curInv = (cur.invoices || []).find(x => +x.id === invoice.id) || invoice;

const rows = [];
async function expect(label, allowed, req) {
  const res = await req();
  const ok = allowed ? res.status === 200 : res.status === 403;
  rows.push({ label, allowed, status: res.status, msg: (res.body && (res.body.error || res.body.msg)) || '', ok });
}
const fresh = async (coll, id) => ((await call('/api/state', AT)).body.state[coll] || []).find(x => +x.id === +id) || {};
const bumps = async (coll, id, patch) => Object.assign({}, await fresh(coll, id), patch, { rev: +((await fresh(coll, id)).rev || 0) + 1 });

/* ===== المفروض يعملها ===== */
await expect('إضافة مريض جديد', true, () => save(RT, { patients: [{ id: ID + 11, name: 'مريض جديد', phone: '01111111111', rev: 0 }] }));
await expect('تعديل بيانات مريض (عنوان)', true, async () => save(RT, { patients: [await bumps('patients', patient.id, { addr: 'شارع ١' })] }));
await expect('حجز موعد في عيادة', true, () => save(RT, { appts: [{ id: ID + 12, patient: patient.id, clinic: clinic.id, doctor: doctor.id, date: '2026-12-15', time: '10:00', status: 'waiting', no: '1', rev: 0 }] }));
await expect('تعديل موعد (وقت)', true, async () => save(RT, { appts: [await bumps('appts', ID + 12, { time: '11:00' })] }));
await expect('إلغاء موعد', true, async () => save(RT, { appts: [await bumps('appts', ID + 12, { status: 'cancelled' })] }));
await expect('تنويم مريض (إنشاء إقامة)', true, () => save(RT, { admissions: [{ id: ID + 13, patient: patient.id, bed: bed.id, doctor: 'د. اختبار', dx: 'التهاب', dateIn: '2026-12-15', status: 'active', nightRate: 600, rev: 0 }] }));
await expect('نقل غرفة (تعديل إقامة)', true, async () => save(RT, { admissions: [await bumps('admissions', ID + 13, { bed: bed.id, transferTo: bed.id })] }));
await expect('خروج مريض (إخلاء)', true, async () => save(RT, { admissions: [await bumps('admissions', ID + 13, { dateOut: '2026-12-16', status: 'closed' })] }));
await expect('تغيير حالة سرير من لوحة الغرف (تنظيف/صيانة)', true, async () => save(RT, { beds: [await bumps('beds', bed.id, { flag: 'clean' })] }));
await expect('تحميل خدمة على حساب المريض', true, () => save(RT, { charges: [{ id: ID + 14, patient: patient.id, name: 'كشف', amt: 100, date: '2026-12-15', rev: 0 }] }));
await expect('إصدار فاتورة', true, () => save(RT, { invoices: [{ id: ID + 15, no: 'INV-A-2', patient: patient.id, date: '2026-12-15', items: [{ name: 'كشف', price: 100, qty: 1 }], disc: 0, total: 100, rev: 0 }] }));
await expect('تحصيل على فاتورة', true, () => save(RT, { pays: [{ id: ID + 16, invoice: invoice.id, amt: 100, date: '2026-12-15', rev: 0 }] }));
await expect('دفعة مقدمة', true, () => save(RT, { prepays: [{ id: ID + 17, patient: patient.id, amt: 200, date: '2026-12-15', rev: 0 }] }));

/* ===== المفروض يترفض ===== */
await expect('تعديل سعر خدمة', false, async () => save(RT, { services: [await bumps('services', service.id, { price: 999 })] }));
await expect('تعديل سعر صنف', false, async () => save(RT, { items: [await bumps('items', item.id, { sell: 99 })] }));
await expect('حذف فاتورة', false, () => save(RT, {}, { invoices: [invoice.id] }));
await expect('عمل خصم على فاتورة', false, async () => save(RT, { invoices: [await bumps('invoices', invoice.id, { disc: 20 })] }));
await expect('تقفيلة اليوم', false, () => save(RT, { closings: [{ id: ID + 18, date: '2026-12-15', total: 0, rev: 0 }] }));
await expect('رد نقدي', false, () => save(RT, { refunds: [{ id: ID + 19, patient: patient.id, amt: 50, rev: 0 }] }));
await expect('تسجيل مصروف يدوي', false, () => save(RT, { expenses: [{ id: ID + 20, cat: 1, amt: 100, date: '2026-12-15', rev: 0 }] }));
await expect('تعريف أصل/جهاز', false, () => save(RT, { assets: [{ id: ID + 21, name: 'جهاز', cost: 1000, life: 5, rev: 0 }] }));
/* تعديل الإعدادات: السيرفر بيتخطاه بصمت (الشاشة أصلاً للمدير) — المهم إنه مايتطبقش */
{ const _b = (await call('/api/state', AT)).body.state.cfg || {};
  const rr = await save(RT, {}, {}, { cfg: Object.assign({}, _b, { name: 'تغيير من الاستقبال' }) });
  const _a = (await call('/api/state', AT)).body.state.cfg || {};
  rows.push({ label: 'تعديل الإعدادات (cfg)', allowed: false, status: rr.status, msg: '', ok: _a.name !== 'تغيير من الاستقبال' }); }
await expect('نسخة احتياطية', false, () => call('/api/backup', RT));
await expect('قايمة المستخدمين كاملة', false, () => call('/api/users', RT).then(res => ({ status: (res.body.users || []).length > 1 ? 200 : 403, body: res.body })));
await expect('حذف مريض', false, () => save(RT, {}, { patients: [patient.id] }));
await expect('حذف حركة مخزون', false, () => save(RT, {}, { moves: [1] }));

/* ===== الطباعة ===== */
const out = rows.map(x => (x.ok ? '✔' : '✖') + ' ' + (x.allowed ? 'مسموح ' : 'مرفوض ') + x.label + ' → ' + x.status + (x.msg ? '  (' + String(x.msg).slice(0, 90) + ')' : ''));
console.log(out.join('\n'));
const bad = rows.filter(x => !x.ok);
console.log('\n===== ' + (rows.length - bad.length) + '/' + rows.length + ' مطابق للمتوقع · ' + bad.length + ' انحراف =====');
if (bad.length) console.log('الانحرافات: ' + bad.map(b => b.label + ' (' + b.status + ')').join(' · '));
try { srv.kill('SIGKILL'); } catch (e) { }
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
process.exit(bad.length ? 1 : 0);
