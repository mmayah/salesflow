#!/usr/bin/env node
/* 0.36.247: إثبات منع الصلاحيات من السيرفر بطلبات HTTP حقيقية — مش من الشاشة.
   بيشغّل سيرفر نضيف على قاعدة فاضية، بيعمل مستخدمين بالأدوار الحقيقية،
   وبيبعت الطلبات اللي المفروض تترفض، وبيطبع جدول (الدور · الطلب · رمز الرد).

   الاستخدام:
     node tools/perm-proof.mjs                 فحص + جدول + ملف log
     node tools/perm-proof.mjs --json          نفس النتيجة JSON
     node tools/perm-proof.mjs --log FILE      مسار ملف اللوج (افتراضي: /tmp/perm-proof-<تاريخ>.log)
   exit code = عدد الطلبات اللي عدّت من غير ما تترفض (0 = كله مرفوض صح) */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'server-nahhas');
const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const LOG = (() => { const i = args.indexOf('--log'); return i > 0 ? args[i + 1] : '/tmp/perm-proof-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.log'; })();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = Number(process.env.PERMPORT || (9100 + Math.floor(Math.random() * 300)));
const BASE = 'http://127.0.0.1:' + PORT;

/* نسخة نضيفة من السيرفر على قاعدة فاضية */
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'permproof-'));
for (const f of fs.readdirSync(SRC)) {
  if (!/\.(js|json|txt)$/.test(f) && !['public', 'client'].includes(f)) continue;
  if (f === 'build.mjs') continue;
  fs.cpSync(path.join(SRC, f), path.join(DIR, f), { recursive: true });
}
fs.mkdirSync(path.join(DIR, 'data'), { recursive: true });

const lines = [];
const say = (s) => { lines.push(s); if (!AS_JSON) console.log(s); };

const srv = spawn(process.execPath, ['server.js', '--port=' + PORT, '--no-open'], { cwd: DIR, stdio: 'ignore' });
const killSrv = () => { try { srv.kill('SIGKILL'); } catch (e) { } };

const pbk = (p, s) => crypto.pbkdf2Sync(String(p), String(s), 150000, 32, 'sha256').toString('hex');
const mk = (u, name, role, pages, acts) => ({ u, name, role, salt: u + 'salt', hash: pbk('Pass1234', u + 'salt'), perm: { pages, acts }, created: new Date().toISOString() });

/* نفس تعريفات الأدوار اللي في البرنامج (ROLES) — عشان الاختبار ما يبقاش أسهل من الواقع */
const ROLES = {
  nurse: { pages: ['today', 'chat', 'patients', 'queue', 'inpatient', 'er', 'orders', 'stock'], acts: ['chatUse', 'patientEdit', 'orderAdd', 'issueDept', 'labDraw', 'vitalAdd', 'medGive', 'noteAdd', 'handover', 'custodyEdit', 'incEdit', 'reqNew'] },
  cashier: { pages: ['today', 'chat', 'patients', 'orders', 'invoices', 'accounts', 'banks', 'shiftclose', 'reports', 'petty'], acts: ['chatUse', 'collect', 'expense', 'closeDay', 'invNew', 'jrnlNew', 'cashEdit', 'refund', 'custodyEdit'] },
  fin: { pages: ['today', 'chat', 'orders', 'materials', 'stock', 'accounts', 'banks', 'shiftclose', 'reports', 'invoices', 'kpi', 'activity'], acts: ['chatUse', 'supplierEdit', 'poNew', 'expense', 'expApprove', 'closeDay', 'collect', 'jrnlNew', 'jrnlDel', 'jrnlEdit', 'cashEdit', 'countApprove', 'periodClose', 'refund', 'stockEdit'] },
  lab: { pages: ['today', 'chat', 'patients', 'orders', 'lab'], acts: ['chatUse', 'labDraw', 'labResult', 'orderAdd', 'labTest'] }
};

const users = [mk('admin', 'مدير النظام', 'admin', [], []),
  mk('nurse1', 'تمريض', 'nurse', ROLES.nurse.pages, ROLES.nurse.acts),
  mk('cash1', 'كاشير', 'cashier', ROLES.cashier.pages, ROLES.cashier.acts),
  mk('fin1', 'محاسب', 'fin', ROLES.fin.pages, ROLES.fin.acts),
  mk('lab1', 'فني معمل', 'lab', ROLES.lab.pages, ROLES.lab.acts)];

const uid = () => crypto.randomBytes(8).toString('hex');
async function api(p, body, tok) {
  const h = {};
  if (tok) h.Authorization = 'Bearer ' + tok;
  if (body) h['Content-Type'] = 'application/json';
  const r = await fetch(BASE + p, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch (e) { }
  return { status: r.status, body: j || {} };
}
const save = (tok, ops, extra) => api('/api/save', Object.assign({ saveId: uid(), ops, del: {}, newIds: {}, meta: {}, baseVersion: 0 }, extra || {}), tok);

const rows = [];
const add = (role, request, expect, res, note) => {
  const pass = res.status === expect;
  rows.push({ role, request, expect, status: res.status, pass, acts: res.body.acts || [], msg: String(res.body.error || res.body.msg || '').slice(0, 90), note: note || '' });
  return pass;
};

async function main() {
  for (let i = 0; i < 100; i++) { try { const r = await fetch(BASE + '/api/hello'); if (r.ok) break; } catch (e) { } await sleep(200); }

  /* السيرفر النضيف بيعمل حساب المدير الافتراضي m/m — بندخل بيه، بنأكد القاعدة، وبعدين بنعمل المستخدمين */
  let adm = '';
  for (const cand of [{ u: 'm', p: 'm' }, { u: 'admin', p: 'Pass1234' }]) {
    const r = await api('/api/login', { u: cand.u, p: cand.p });
    if (r.body.token) { adm = r.body.token; break; }
  }
  if (!adm) throw new Error('مفيش حساب مدير على السيرفر النضيف');
  const ack = await api('/api/db/accept', { word: 'متأكد' }, adm);
  /* POST /api/users بيستبدل القايمة كلها — لازم حساب المدير m يفضل فيها (السيرفر بيرجّع كلمة سره القديمة) */
  const keepM = { u: 'm', name: 'مدير المستشفى', role: 'admin', perm: { pages: [], acts: [] } };
  const addU = await api('/api/users', { users: [keepM].concat(users.slice(1)) }, adm);
  if (addU.status !== 200) throw new Error('إنشاء المستخدمين فشل: ' + addU.status + ' ' + JSON.stringify(addU.body).slice(0, 140));
  /* إنشاء المستخدمين بيصفّر الجلسات — بنسجّل دخول المدير تاني */
  const admRe = (await api('/api/login', { u: 'm', p: 'm' })).body.token;
  if (admRe) adm = admRe;
  const tok = { admin: adm };
  for (const u of users.slice(1)) {
    const r = await api('/api/login', { u: u.u, p: 'Pass1234' });
    if (!r.body.token) throw new Error('دخول ' + u.u + ' فشل: ' + r.status);
    tok[u.u] = r.body.token;
  }
  if (!AS_JSON) console.log('تهيئة: دخول المدير ✔ · تأكيد القاعدة ' + ack.status + ' · إنشاء المستخدمين ' + addU.status + ' (' + (users.length - 1) + ' دور)');

  /* بذر بيانات: صنف بسعر شراء وبيع، خدمة، طلب أشعة، فاتورة */
  const seedRes = await save(adm, {
    items: [{ id: 1, name: 'باراسيتامول 500', sell: 10, buy: 5, cost: 5, qty: 0, min: 5, rev: 1 }],
    services: [{ id: 1, name: 'كشف باطنة', cat: 'كشف', price: 150, rev: 1 }],
    moves: [{ id: 1, item: 1, type: 'in', qty: 100, date: '2026-12-20', why: 'رصيد افتتاحي', rev: 1 }],
    orders: [{ id: 1, no: 'ORD-1', kind: 'rad', patient: 0, date: '2026-12-20', status: 'requested', prio: 'normal', items: [{ name: 'أشعة صدر', price: 250, done: false, result: '' }], rev: 1 }],
    invoices: [{ id: 1, no: 'INV-1', patient: 0, date: '2026-12-20', items: [{ name: 'كشف', price: 150, qty: 1 }], paid: 0, rev: 1 }]
  });
  if (seedRes.status !== 200) throw new Error('بذر البيانات فشل: ' + seedRes.status + ' ' + JSON.stringify(seedRes.body).slice(0, 160));

  /* ١) التمريض يعدّل سعر خدمة */
  add('تمريض', 'تعديل سعر خدمة (services.price) عبر /api/save', 403,
    await save(tok.nurse1, { services: [{ id: 1, name: 'كشف باطنة', cat: 'كشف', price: 1, rev: 2 }] }));

  /* ٢) التمريض يضيف كمية مخزون (حركة إدخال) */
  add('تمريض', 'إضافة كمية مخزون (moves: إدخال +50) عبر /api/save', 403,
    await save(tok.nurse1, { moves: [{ id: 501, item: 1, type: 'in', qty: 50, date: '2026-12-20', why: 'تعديل مخزون يدوي', rev: 1 }] }));

  /* ٣) المحاسب يدخل نتيجة طلب */
  add('محاسب', 'إدخال نتيجة طلب (orders.items[].result) عبر /api/save', 403,
    await save(tok.fin1, { orders: [{ id: 1, no: 'ORD-1', kind: 'rad', patient: 0, date: '2026-12-20', status: 'requested', prio: 'normal', items: [{ name: 'أشعة صدر', price: 250, done: true, result: 'سليم' }], rev: 2 }] }));

  /* ٤) المحاسب يحوّل الطلب لـ«معتمد» */
  add('محاسب', 'تحويل حالة الطلب إلى «معتمد» عبر /api/save', 403,
    await save(tok.fin1, { orders: [{ id: 1, no: 'ORD-1', kind: 'rad', patient: 0, date: '2026-12-20', status: 'verified', prio: 'normal', items: [{ name: 'أشعة صدر', price: 250, done: false, result: '' }], rev: 2 }] }));

  /* ٥) الكاشير يحاول يعدّل سعر صنف (تكلفة/بيع) */
  add('كاشير', 'تعديل سعر صنف (items.buy/sell) عبر /api/save', 403,
    await save(tok.cash1, { items: [{ id: 1, name: 'باراسيتامول 500', sell: 1, buy: 1, rev: 2 }] }));

  /* ٦) الكاشير يقرأ /api/state: ممنوع تنزل تكلفة المخزون على جهازه */
  const stCash = await api('/api/state', null, tok.cash1);
  const cashItems = (stCash.body.state || {}).items || [];
  const withCost = cashItems.filter((i) => ['buy', 'cost', 'avgCost', 'lastBuy'].some((f) => f in i));
  const costRow = { role: 'كاشير', request: 'قراءة تكلفة المخزون من /api/state', expect: 'بدون تكلفة', status: stCash.status, pass: withCost.length === 0, acts: [], msg: withCost.length + ' صنف فيه تكلفة من ' + cashItems.length, note: 'القراءة بتتفلتر على السيرفر (مش 403) عشان نفس النداء بيخدم باقي شاشات الكاشير' };
  rows.push(costRow);

  /* ٧) المدير يقرأ نفس النداء: التكلفة موجودة (يعني الفلتر مش بيشيل حاجة عن الكل) */
  const adm2 = (await api('/api/login', { u: 'm', p: 'm' })).body.token || adm;
  const stAdm = await api('/api/state', null, adm2);
  const admItems = (stAdm.body.state || {}).items || [];
  const admCost = admItems.filter((i) => ['buy', 'cost'].some((f) => f in i));
  rows.push({ role: 'مدير', request: 'قراءة تكلفة المخزون من /api/state', expect: 'التكلفة موجودة', status: stAdm.status, pass: admCost.length > 0, acts: [], msg: admCost.length + ' صنف فيه تكلفة من ' + admItems.length, note: 'مرجع: الفلتر مش بيمسح التكلفة عن الأدوار المالية' });

  /* ٨) فني المعمل يدخل نتيجة: مسموح (نتأكد إن المنع مش على الكل) */
  const labOk = await save(tok.lab1, { orders: [{ id: 1, no: 'ORD-1', kind: 'rad', patient: 0, date: '2026-12-20', status: 'resulted', prio: 'normal', items: [{ name: 'أشعة صدر', price: 250, done: true, result: 'سليم' }], rev: 3 }] });
  rows.push({ role: 'فني أشعة/معمل', request: 'إدخال نتيجة طلب (نفس الطلب)', expect: 200, status: labOk.status, pass: labOk.status === 200, acts: labOk.body.acts || [], msg: String(labOk.body.error || '').slice(0, 90), note: 'مرجع: صاحب الصلاحية بيكتب النتيجة فعلًا' });

  /* ٩) الكاشير يعمل خصم على فاتورة */
  add('كاشير', 'خصم على فاتورة (invoices.disc) عبر /api/save', 403,
    await save(tok.cash1, { invoices: [{ id: 1, no: 'INV-1', patient: 0, date: '2026-12-20', items: [{ name: 'كشف', price: 150, qty: 1 }], paid: 0, disc: 50, rev: 2 }] }));

  /* ١٠) التمريض يعتمد صرف قسم (مسموح — مش كل حاجة مرفوضة) */
  const issueOk = await save(tok.nurse1, { moves: [{ id: 502, item: 1, type: 'out', qty: 2, date: '2026-12-20', why: 'صرف قسم التمريض', refKind: 'issue', rev: 1 }] });
  rows.push({ role: 'تمريض', request: 'صرف مخزون لقسمه (refKind=issue)', expect: 200, status: issueOk.status, pass: issueOk.status === 200, acts: issueOk.body.acts || [], msg: String(issueOk.body.error || '').slice(0, 90), note: 'مرجع: الصرف المسموح للتمريض شغال' });

  const bad = rows.filter((r) => !r.pass);
  say('===== إثبات منع الصلاحيات من السيرفر — ' + new Date().toISOString().slice(0, 19).replace('T', ' ') + ' =====');
  say('سيرفر نضيف على قاعدة فاضية · بورت ' + PORT + ' · مستخدمين: ' + users.map((u) => u.u + '(' + u.role + ')').join(' · '));
  say('');
  say('الدور'.padEnd(16) + 'الطلب'.padEnd(56) + 'المتوقع'.padEnd(12) + 'الرد'.padEnd(8) + 'النتيجة');
  say('-'.repeat(110));
  for (const r of rows) {
    say(String(r.role).padEnd(16) + String(r.request).slice(0, 54).padEnd(56) + String(r.expect).padEnd(12) + String(r.status).padEnd(8) + (r.pass ? 'مرفوض صح' : 'عدّى!'));
    if (r.acts && r.acts.length) say(''.padEnd(16) + '↳ رمز الرد (acts): ' + r.acts.join(',') + (r.msg ? ' — ' + r.msg : ''));
    else if (r.msg) say(''.padEnd(16) + '↳ ' + r.msg);
    if (r.note) say(''.padEnd(16) + '· ' + r.note);
  }
  say('');
  say('الطلبات المفحوصة: ' + rows.length + ' · مرفوضة صح: ' + (rows.length - bad.length) + ' · عدّت غلط: ' + bad.length);
  if (bad.length) bad.forEach((r) => say('  ✗ ' + r.role + ' — ' + r.request + ' → ' + r.status));

  fs.writeFileSync(LOG, lines.join('\n') + '\n');
  if (!AS_JSON) console.log('\nاللوج: ' + LOG);
  else console.log(JSON.stringify({ log: LOG, checked: rows.length, failed: bad.length, rows }, null, 1));
  killSrv();
  process.exit(bad.length);
}

main().catch((e) => { killSrv(); console.error('FAIL: ' + e.message); process.exit(99); });
