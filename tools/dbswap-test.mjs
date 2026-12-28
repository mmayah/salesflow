/* اختبار «تبديل القاعدة» — أرقام التقارير لازم تتبع القاعدة الحالية بالظبط.
   يشتغل بسيرفر حقيقي على مجلدات بيانات منفصلة، ومحتاج better-sqlite3 متاح (NODE_PATH). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const APP = process.env.NH_APP || '/tmp/srvtest/app';
const ROOT = '/tmp/nh-dbswap';
const PORT = 8091;

const req = (p, opt = {}) => new Promise((res, rej) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method: opt.method || 'GET', headers: opt.headers || {} }, x => {
    let b = ''; x.on('data', d => b += d); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (e) { } res({ code: x.statusCode, body: j, raw: b }); });
  });
  r.on('error', rej); if (opt.body) r.write(JSON.stringify(opt.body)); r.end();
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function start() {
  const p = spawn(process.execPath, ['server.js'], { cwd: APP, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { await sleep(400); try { const r = await req('/api/ping'); if (r.code === 200) return p; } catch (e) { } }
  throw new Error('السيرفر لم يبدأ');
}
async function stop(p) { try { p.kill('SIGKILL'); } catch (e) { } await sleep(600); }
async function totals() {
  const l = await req('/api/login', { method: 'POST', body: { u: 'm', p: 'm' } });
  const tok = l.body && l.body.token;
  const st = await req('/api/state', { headers: { Authorization: 'Bearer ' + tok } });
  const s = (st.body && st.body.state) || {};
  const inv = s.invoices || [], pays = s.pays || [], exp = s.expenses || [], pat = s.patients || [];
  const sum = a => Math.round(a.reduce((t, x) => t + (+x || 0), 0) * 100) / 100;
  return {
    patients: pat.length, invoices: inv.length,
    invTotal: Math.round(inv.reduce((t, v) => t + (v.items || []).reduce((x, i) => x + (+i.price || 0) * (+i.qty || 0), 0), 0) * 100) / 100,
    pays: sum(pays.map(p => p.amt)), expenses: sum(exp.map(e => e.amt)), version: st.body && st.body.version
  };
}
async function saveRows(rows) {
  const l = await req('/api/login', { method: 'POST', body: { u: 'm', p: 'm' } });
  const tok = l.body.token;
  const ops = {}, newIds = {};
  for (const [coll, arr] of Object.entries(rows)) { ops[coll] = arr; newIds[coll] = arr.map(r => r.id); }
  const r = await req('/api/save', { method: 'POST', headers: { Authorization: 'Bearer ' + tok }, body: { saveId: 'swap-' + Date.now(), ops, newIds } });
  return r;
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

fs.rmSync(ROOT, { recursive: true, force: true });
fs.mkdirSync(ROOT, { recursive: true });
const backup = path.join(APP, 'data');
const keep = path.join(ROOT, 'orig');
if (fs.existsSync(backup)) fs.renameSync(backup, keep);

const out = [];
try {
  /* 1) قاعدة A — ٤ مرضى وفاتورتين بمبلغ معروف */
  fs.mkdirSync(backup, { recursive: true });
  let p = await start();
  await saveRows({
    patients: [1, 2, 3, 4].map(i => ({ id: i, name: 'مريض أ ' + i, no: String(i), phone: '0100000000' + i, uuid: 'a-' + i })),
    invoices: [
      { id: 1, no: 'INV-A1', date: '2026-12-01', items: [{ name: 'كشف', price: 200, qty: 1 }], uuid: 'ai-1' },
      { id: 2, no: 'INV-A2', date: '2026-12-02', items: [{ name: 'تحليل', price: 300, qty: 2 }], uuid: 'ai-2' }
    ]
  });
  const A = await totals();
  await stop(p);
  out.push({ step: 'A', A });

  /* 2) قاعدة B مختلفة تمامًا */
  fs.renameSync(backup, path.join(ROOT, 'A'));
  fs.mkdirSync(backup, { recursive: true });
  p = await start();
  await saveRows({
    patients: [1, 2, 3, 4, 5].map(i => ({ id: i, name: 'مريض ب ' + i, no: String(i), phone: '0110000000' + i, uuid: 'b-' + i })),
    invoices: [{ id: 1, no: 'INV-B1', date: '2026-12-03', items: [{ name: 'خدمة', price: 900, qty: 1 }], uuid: 'bi-1' }]
  });
  const B = await totals();
  await stop(p);
  out.push({ step: 'B', B });

  /* 3) قاعدة فاضية */
  fs.renameSync(backup, path.join(ROOT, 'B'));
  fs.mkdirSync(backup, { recursive: true });
  p = await start();
  const E = await totals();
  await stop(p);
  out.push({ step: 'empty', E });

  const bad = [];
  if (A.patients !== 4 || A.invoices !== 2 || A.invTotal !== 800) bad.push('قاعدة A: أرقام غير متوقعة ' + JSON.stringify(A));
  if (B.patients !== 5 || B.invoices !== 1 || B.invTotal !== 900) bad.push('قاعدة B: أرقام غير متوقعة ' + JSON.stringify(B));
  if (B.invTotal === A.invTotal) bad.push('نفس إجمالي الفواتير في A وB — الأرقام لا تتبع القاعدة');
  if (E.patients !== 0 || E.invoices !== 0 || E.invTotal !== 0) bad.push('القاعدة الفاضية رجّعت أرقامًا: ' + JSON.stringify(E));
  console.log(JSON.stringify({ ok: !bad.length, bad, out }, null, 1));
  process.exit(bad.length ? 1 : 0);
} finally {
  try { fs.rmSync(backup, { recursive: true, force: true }); } catch (e) { }
  if (fs.existsSync(keep)) fs.renameSync(keep, backup);
}
