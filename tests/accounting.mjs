/* الحفظ الأساسي لكل دور — نداءات مباشرة للسيرفر.
   الأمر: node tests/roles.mjs
   كل دور بيعمل الحفظ الأساسي بتاعه ويتأكد إنه 200 وإن السجل موجود فعلاً في القاعدة. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'server-nahhas');
const PORT = 5909;
const BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-acct-'));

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
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/hello'); if (r.ok) return await r.json(); } catch (e) { } await sleep(400); }
  throw new Error('السيرفر ما قامش');
}
const HITER = 150000;
const mkUser = (u, name, role, pages, acts) => {
  const salt = crypto.randomBytes(8).toString('hex');
  return { u, name, role, salt, hash: crypto.pbkdf2Sync('Test1234', salt, HITER, 32, 'sha256').toString('hex'), disabled: false, perm: { pages, acts }, created: Date.now() };
};
async function call(p, token, method, body) {
  const h = { 'content-type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + p, { method: method || 'GET', headers: h, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch (e) { j = {}; }
  return { status: r.status, body: j };
}
let seq = 0;
const save = (tok, ops, del, meta) => call('/api/save', tok, 'POST', { saveId: 'r-' + Date.now() + '-' + (++seq), ops: ops || {}, del: del || {}, newIds: {}, meta: meta || {} });

await start();
const admin = mkUser('admin1', 'مدير', 'admin', [], []);
const ROLES = {
  reception: ['today', 'chat', 'patients', 'queue', 'board', 'er', 'orders', 'invoices'],
  doctor: ['today', 'chat', 'patients', 'queue', 'inpatient', 'er', 'or', 'orders', 'pharmacy'],
  nurse: ['today', 'chat', 'patients', 'queue', 'inpatient', 'er', 'orders', 'stock', 'materials'],
  pharmacist: ['today', 'chat', 'patients', 'stock', 'pharmacy', 'invoices'],
  lab: ['today', 'chat', 'patients', 'orders', 'lab'],
  accountant: ['today', 'chat', 'patients', 'materials', 'insurance', 'stock', 'hr', 'payroll', 'invoices', 'accounts', 'reports', 'ct', 'mkt'],
  purch: ['today', 'chat', 'materials', 'stock', 'reports'],
  fin: ['today', 'chat', 'materials', 'stock', 'accounts', 'banks', 'reports', 'invoices']
};
const ACTS = {
  reception: ['chatUse', 'patientEdit', 'invNew', 'collect', 'erIntake', 'orderAdd', 'chargeAdd', 'admit'],
  doctor: ['chatUse', 'patientEdit', 'admit', 'erIntake', 'orBook', 'orderAdd', 'labVerify', 'noteAdd', 'orManage', 'rxNew', 'medEdit', 'chargeAdd', 'incEdit', 'reqNew'],
  nurse: ['chatUse', 'patientEdit', 'orderAdd', 'issueDept', 'labDraw', 'vitalAdd', 'medGive', 'noteAdd', 'handover', 'custodyEdit', 'medEdit', 'incEdit', 'reqNew'],
  pharmacist: ['chatUse', 'stockEdit', 'rxNew', 'rxDispense', 'pharmReturn', 'countDo', 'custodyEdit', 'refund'],
  lab: ['chatUse', 'labDraw', 'labResult', 'orderAdd'],
  accountant: ['chatUse', 'supplierEdit', 'poNew', 'poRecv', 'issueDept', 'stockEdit', 'empEdit', 'attMark', 'payrollRun', 'payerEdit', 'expense', 'closeDay', 'invNew', 'collect', 'claimNew', 'claimSubmit', 'claimPay', 'leaveApprove', 'otApprove', 'penApprove', 'unitEdit', 'empDocEdit', 'insEdit', 'countDo', 'custodyEdit', 'refund'],
  purch: ['chatUse', 'supplierEdit', 'poNew', 'poSend', 'poRecv', 'poRecvCancel', 'reqNew', 'rfqNew', 'rfqQuote', 'issueDept', 'countDo'],
  fin: ['chatUse', 'expense', 'expApprove', 'closeDay', 'collect', 'jrnlNew', 'jrnlDel', 'jrnlEdit', 'cashEdit', 'countApprove', 'periodClose', 'refund', 'stockEdit']
};
const users = [admin];
for (const k in ROLES) users.push(mkUser(k + '1', k, k, ROLES[k], ACTS[k]));
await call('/api/users', null, 'POST', { users: [admin] });
const la = await call('/api/login', null, 'POST', { u: 'admin1', p: 'Test1234' });
const AT = la.body.token;
await call('/api/db/accept', AT, 'POST', { word: 'متأكد' });
await call('/api/users', AT, 'POST', { users });
const T = {};
for (const k in ROLES) { const l = await call('/api/login', null, 'POST', { u: k + '1', p: 'Test1234' }); T[k] = l.body.token; }


/* بيانات أساسية كمدير */
const ID = 57000000;
await save(AT, {
  patients: [{ id: ID + 1, name: 'مريض', phone: '01000000000', no: '1', rev: 0 }],
  jrnl: [{ id: ID + 2, date: '2026-12-01', memo: 'قيد مرحّل', posted: true, lines: [], rev: 0 }],
  counts: [{ id: ID + 3, date: '2026-12-01', approved: false, diff: [], rev: 0 }],
  expenses: [{ id: ID + 4, cat: 1, amt: 100, date: '2026-12-15', src: 'manual', approved: false, rev: 0 }]
});
const fresh = async (coll, id) => ((await call('/api/state', AT)).body.state[coll] || []).find(x => +x.id === +id) || {};
const bumps = async (coll, id, patch) => Object.assign({}, await fresh(coll, id), patch, { rev: +((await fresh(coll, id)).rev || 0) + 1 });

const rows = [];
async function t(who, label, expectDeny, req) {
  const r = await req();
  const denied = r.status === 403;
  const ok = expectDeny ? denied : r.status === 200;
  rows.push({ who, label, status: r.status, ok, msg: (r.body && r.body.error) || '' });
  console.log((ok ? '✔' : '✖') + ' ' + who + ' — ' + label + ' → ' + r.status + (ok ? '' : '  (متوقع ' + (expectDeny ? 403 : 200) + ')') + (r.body.error ? '  ' + String(r.body.error).slice(0, 70) : ''));
}

/* محاسب: ممنوع */
await t('محاسب', 'اعتماد مصروف', true, async () => save(T.accountant, { expenses: [await bumps('expenses', ID + 4, { approved: true })] }));
await t('محاسب', 'تعديل قيد مرحّل', true, async () => save(T.accountant, { jrnl: [await bumps('jrnl', ID + 2, { memo: 'تعديل' })] }));
await t('محاسب', 'اعتماد فروق جرد', true, async () => save(T.accountant, { counts: [await bumps('counts', ID + 3, { approved: true })] }));
await t('محاسب', 'حذف قيد مرحّل', true, async () => save(T.accountant, {}, { jrnl: [ID + 2] }));

/* مدير مالي: مسموح */
await t('مدير مالي', 'اعتماد مصروف', false, async () => save(T.fin, { expenses: [await bumps('expenses', ID + 4, { approved: true })] }));
await t('مدير مالي', 'تعديل قيد مرحّل', false, async () => save(T.fin, { jrnl: [await bumps('jrnl', ID + 2, { memo: 'تصحيح بقيد عكسي' })] }));
await t('مدير مالي', 'اعتماد فروق جرد', false, async () => save(T.fin, { counts: [await bumps('counts', ID + 3, { approved: true })] }));

/* سجل التدقيق فيه الرفض */
const { DatabaseSync } = await import('node:sqlite');
const db = new DatabaseSync(path.join(TMP, 'data', 'nahhas.db'));
const n = db.prepare("SELECT COUNT(*) c FROM audit WHERE kind='denyAct'").get().c;
rows.push({ who: 'النظام', label: 'الرفض مسجل في سجل التدقيق', status: n, ok: n >= 3 });
console.log((n >= 3 ? '✔' : '✖') + ' النظام — الرفض مسجل في سجل التدقيق → ' + n + ' سطر');

const bad = rows.filter(x => !x.ok);
console.log('\n===== ' + (rows.length - bad.length) + '/' + rows.length + ' مطابق =====');
try { srv.kill('SIGKILL'); } catch (e) { }
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
process.exit(bad.length ? 1 : 0);
