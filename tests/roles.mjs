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
const PORT = 5905;
const BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-roles-'));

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
  purch: ['today', 'chat', 'materials', 'stock', 'reports']
};
const ACTS = {
  reception: ['chatUse', 'patientEdit', 'invNew', 'collect', 'erIntake', 'orderAdd', 'chargeAdd', 'admit'],
  doctor: ['chatUse', 'patientEdit', 'admit', 'erIntake', 'orBook', 'orderAdd', 'labVerify', 'noteAdd', 'orManage', 'rxNew', 'medEdit', 'chargeAdd', 'incEdit', 'reqNew'],
  nurse: ['chatUse', 'patientEdit', 'orderAdd', 'issueDept', 'labDraw', 'vitalAdd', 'medGive', 'noteAdd', 'handover', 'custodyEdit', 'medEdit', 'incEdit', 'reqNew'],
  pharmacist: ['chatUse', 'stockEdit', 'rxNew', 'rxDispense', 'pharmReturn', 'countDo', 'custodyEdit', 'refund'],
  lab: ['chatUse', 'labDraw', 'labResult', 'orderAdd'],
  accountant: ['chatUse', 'supplierEdit', 'poNew', 'poRecv', 'issueDept', 'stockEdit', 'empEdit', 'attMark', 'payrollRun', 'payerEdit', 'expense', 'closeDay', 'invNew', 'collect', 'claimNew', 'claimSubmit', 'claimPay', 'leaveApprove', 'otApprove', 'penApprove', 'unitEdit', 'empDocEdit', 'insEdit', 'countDo', 'custodyEdit', 'refund'],
  purch: ['chatUse', 'supplierEdit', 'poNew', 'poSend', 'poRecv', 'poRecvCancel', 'reqNew', 'rfqNew', 'rfqQuote', 'issueDept', 'countDo']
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
const ID = 58000000;
await save(AT, {
  patients: [{ id: ID + 1, name: 'مريض اختبار', phone: '01000000000', no: '1', rev: 0 }],
  services: [{ id: ID + 2, name: 'كشف', price: 100, rev: 0 }],
  clinics: [{ id: ID + 3, name: 'عيادة', rev: 0 }],
  items: [{ id: ID + 4, name: 'صنف', sell: 50, buy: 30, min: 2, rev: 0 }],
  beds: [{ id: ID + 5, name: '101', rtype: 1, dept: 1, rev: 0 }],
  suppliers: [{ id: ID + 6, name: 'مورد', rev: 0 }]
});

const curAdm = ((await call('/api/state', AT)).body.state.admissions || []).find(x => +x.id === ID + 13) || {};
const cases = [
  ['reception', 'إضافة مريض', { patients: [{ id: ID + 11, name: 'مريض استقبال', phone: '01111111111', rev: 0 }] }, 'patients', ID + 11],
  ['reception', 'حجز موعد', { appts: [{ id: ID + 12, patient: ID + 1, clinic: ID + 3, date: '2026-12-15', status: 'waiting', no: '1', rev: 0 }] }, 'appts', ID + 12],
  ['reception', 'تنويم', { admissions: [{ id: ID + 13, patient: ID + 1, bed: ID + 5, doctor: 'د', dx: 'x', dateIn: '2026-12-15', status: 'active', rev: 0 }] }, 'admissions', ID + 13],
  ['reception', 'فاتورة', { invoices: [{ id: ID + 14, no: 'INV-R-1', patient: ID + 1, date: '2026-12-15', items: [{ name: 'كشف', price: 100, qty: 1 }], total: 100, rev: 0 }] }, 'invoices', ID + 14],
  ['reception', 'تحصيل', { pays: [{ id: ID + 15, invoice: ID + 14, amt: 100, date: '2026-12-15', rev: 0 }] }, 'pays', ID + 15],
  ['doctor', 'ملاحظة طبية', { medHist: [{ id: ID + 21, patient: ID + 1, text: 'ملاحظة', date: '2026-12-15', rev: 0 }] }, 'medHist', ID + 21],
  ['doctor', 'طلب معمل', { orders: [{ id: ID + 22, patient: ID + 1, kind: 'lab', date: '2026-12-15', status: 'pending', rev: 0 }] }, 'orders', ID + 22],
  ['nurse', 'علامات حيوية (جوه سجل التنويم)', { admissions: [Object.assign({}, curAdm, { vitals: [{ id: 1, temp: 37, date: '2026-12-15' }] })] }, 'admissions', ID + 13],
  ['nurse', 'صرف للمخزن بالقسم', { moves: [{ id: ID + 32, item: ID + 4, type: 'out', qty: 1, date: '2026-12-15', why: 'صرف مخزن — قسم', refKind: 'issue', rev: 0 }] }, 'moves', ID + 32],
  ['pharmacist', 'روشتة', { rxs: [{ id: ID + 41, patient: ID + 1, date: '2026-12-15', status: 'new', items: [], rev: 0 }] }, 'rxs', ID + 41],
  ['lab', 'نتيجة تحليل', { orders: [{ id: ID + 51, patient: ID + 1, kind: 'lab', date: '2026-12-15', status: 'done', result: 'طبيعي', rev: 0 }] }, 'orders', ID + 51],
  ['accountant', 'مصروف', { expenses: [{ id: ID + 61, cat: 1, amt: 250, date: '2026-12-15', src: 'manual', rev: 0 }] }, 'expenses', ID + 61],
  ['accountant', 'تقفيلة اليوم', { closings: [{ id: ID + 62, date: '2026-12-14', total: 0, rev: 0 }] }, 'closings', ID + 62],
  ['purch', 'أمر شراء', { purchases: [{ id: ID + 71, supplier: ID + 6, date: '2026-12-15', items: [{ item: ID + 4, qty: 2, price: 30 }], status: 'draft', rev: 0 }] }, 'purchases', ID + 71],
  ['purch', 'طلب شراء داخلي', { preqs: [{ id: ID + 72, date: '2026-12-15', items: [], status: 'new', rev: 0 }] }, 'preqs', ID + 72]
];

const rows = [];
for (const [role, label, ops, coll, id] of cases) {
  const r = await save(T[role], ops);
  const st = (await call('/api/state', AT)).body.state;
  const saved = (st[coll] || []).some(x => +x.id === +id);
  const ok = r.status === 200 && saved;
  rows.push({ role, label, status: r.status, saved, ok, msg: (r.body && r.body.error) || '' });
  console.log((ok ? '✔' : '✖') + ' ' + role + ' — ' + label + ' → ' + r.status + (saved ? ' · اتسجل' : ' · ما اتسجلش') + (r.body.error ? ' (' + r.body.error + ')' : ''));
}
const bad = rows.filter(x => !x.ok);
console.log('\n===== ' + (rows.length - bad.length) + '/' + rows.length + ' دور عمل حفظه الأساسي =====');
try { srv.kill('SIGKILL'); } catch (e) { }
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
process.exit(bad.length ? 1 : 0);
