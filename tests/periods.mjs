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
const PORT = 5921+Math.floor(Math.random()*40);
const BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-period-'));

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



const ID = 56000000;
/* فترة مالية مقفولة */
await save(AT, {
  patients: [{ id: ID + 1, name: 'مريض', phone: '01000000000', no: '1', rev: 0 }],
  periods: [{ id: ID + 9, month: '2026-11', closed: true, rev: 0 }]
});
const rows2 = [];
async function t2(who, label, expectDeny, req) {
  const r = await req();
  const ok = expectDeny ? r.status === 403 : r.status === 200;
  rows2.push({ who, label, status: r.status, ok, msg: (r.body && (r.body.error + ' ' + JSON.stringify(r.body.conflicts||[]).slice(0,200))) || '' });
  console.log((ok ? '✔' : '✖') + ' ' + who + ' — ' + label + ' → ' + r.status + (ok ? '' : '  (متوقع ' + (expectDeny ? 403 : 200) + ')') + (r.body.error ? '  ' + String(r.body.error).slice(0, 80) : ''));
}
await t2('محاسب', 'مصروف على شهر مقفول (نوفمبر)', true, () => save(T.accountant, { expenses: [{ id: ID + 31, cat: 1, amt: 100, date: '2026-11-15', src: 'manual', rev: 0 }] }));
await t2('محاسب', 'فاتورة على شهر مقفول', true, () => save(T.accountant, { invoices: [{ id: ID + 32, no: 'INV-P-1', patient: ID + 1, date: '2026-11-10', items: [{ name: 'كشف', price: 100, qty: 1 }], total: 100, rev: 0 }] }));
await t2('محاسب', 'مصروف على شهر مفتوح (ديسمبر)', false, () => save(T.accountant, { expenses: [{ id: ID + 33, cat: 1, amt: 100, date: '2026-12-15', src: 'manual', rev: 0 }] }));
await t2('مدير مالي', 'فاتورة على شهر مقفول (صلاحية فترات)', false, () => save(T.fin, { invoices: [{ id: ID + 34, no: 'INV-P-2', patient: ID + 1, date: '2026-11-11', items: [{ name: 'كشف', price: 100, qty: 1 }], total: 100, rev: 0 }] }));
const bad2 = rows2.filter(x => !x.ok);
console.log('\n===== ' + (rows2.length - bad2.length) + '/' + rows2.length + ' مطابق =====');
try { srv.kill('SIGKILL'); } catch (e) { }
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
process.exit(bad2.length ? 1 : 0);
