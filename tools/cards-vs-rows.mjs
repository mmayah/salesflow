#!/usr/bin/env node
/* 0.36.255: فحص «الكارت = صفوفه» — لكل كارت عليه data-k، عدد الصفوف اللي data-rk بتاعها فيه نفس المفتاح لازم يساوي رقم الكارت.
   الاستخدام: node tools/cards-vs-rows.mjs [--routes=lab,rad,reception] [--role=admin] [--json]
   exit code = عدد الكروت اللي رقمها ≠ صفوفها */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const ROUTES = arg('routes', 'lab,rad,reception,orders,invoices').split(',');
const ROLE = arg('role', 'admin');
const JSON_OUT = process.argv.includes('--json');
const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
const rows = [];
try {
  await app.seed(ROLE); await app.nav(ROUTES[0]); await sleep(2200);
  for (const r of ROUTES) {
    await app.hash(r); await sleep(900);
    const d = await app.ev("(function(){"
      + "const cards=[...document.querySelectorAll('[data-k]')].map(c=>({k:c.getAttribute('data-k'),lbl:((c.querySelector('small')||{}).textContent||'').trim(),val:((c.querySelector('b')||{}).textContent||'').trim()}));"
      + "const rk=[...document.querySelectorAll('[data-rk]')].map(x=>(x.getAttribute('data-rk')||'').split(/\\s+/));"
      + "return {cards,rk}})()");
    for (const c of d.cards) {
      /* 0.36.288: مفتاح الكارت ممكن يكون "أ|ب" (مرحلتين) — يتقارن بكل بديل */
      const alts = String(c.k).split('|');
      const n = d.rk.filter((keys) => alts.some((a) => keys.includes(a))).length;
      const v = +String(c.val).replace(/[^\d.-]/g, '');
      rows.push({ route: r, card: c.lbl, key: c.k, shown: v, rows: n, ok: v === n });
    }
  }
} finally { app.close(); }
const bad = rows.filter((x) => !x.ok);
if (JSON_OUT) console.log(JSON.stringify({ checked: rows.length, mismatches: bad.length, bad, rows }, null, 1));
else {
  console.log('فحص الكارت = صفوفه: ' + rows.length + ' كارت · مش مطابق: ' + bad.length);
  rows.forEach((x) => console.log('  ' + (x.ok ? '✔' : '✗') + ' #' + x.route + ' · ' + x.card + ' = ' + x.shown + ' · صفوف ' + x.rows));
}
process.exit(bad.length);
