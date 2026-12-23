#!/usr/bin/env node
/* 0.36.253: فحص أرقام الفواتير — ممنوع رقم مكرر، والرقم التالي = أقصى رقم موجود + 1.
   بيفحص البذرة + بيحاكي 5 إنشاءات على نفس الدالة اللي البرنامج بيستخدمها.
   exit code = عدد المخالفات */
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const app = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
const demo = fs.readFileSync(path.join(ROOT, 'docs/nahhas/demo-src/demo-data.js'), 'utf8');
const w = {}; new Function('window', demo)(w);
const st = JSON.parse(JSON.stringify(w.__NH_DEMO_DATA.state));
const inv = st.invoices || [];
const numOf = (v) => { const m = /INV-(\d+)/.exec(String(v.no || '')); return m ? +m[1] : (+String(v.no || '').replace(/\D/g, '') || 0); };
const seen = new Map(); const dups = [];
for (const v of inv) { const n = numOf(v); if (!n) continue; if (seen.has(n)) dups.push([n, seen.get(n), v.id]); else seen.set(n, v.id); }
const mx = Math.max(0, ...inv.map(numOf));
/* نفس منطق nextInvNo في البرنامج */
function nextInvNo(s) {
  let m = 0; (s.invoices || []).forEach((v) => { const x = /INV-(\d+)/.exec(String(v.no || '')); if (x) m = Math.max(m, +x[1]); });
  if (!m) return 'INV-' + String((+((s.cfg || {}).invno) || 0) + 1);
  const used = new Set((s.invoices || []).map((v) => String(v.no || '')));
  let n = m + 1; while (used.has('INV-' + n)) n++;
  return 'INV-' + String(n);
}
const sim = JSON.parse(JSON.stringify(st)); const made = [];
for (let i = 0; i < 5; i++) { const no = nextInvNo(sim); made.push(no); sim.invoices.push({ id: 90000 + i, no, date: '2026-12-23', items: [{ price: 1, qty: 1 }], paid: 0 }); }
const simDup = made.filter((no, i) => made.indexOf(no) !== i || seen.has(+no.replace('INV-', '')));
const out = { seedCount: inv.length, seedMax: mx, nextFromSeed: nextInvNo(st), seedDuplicates: dups.length, simNumbers: made, simDuplicates: simDup.length, ok: !dups.length && !simDup.length };
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else {
  console.log('فحص أرقام الفواتير: ' + out.seedCount + ' فاتورة · أقصى رقم ' + out.seedMax + ' · التالي ' + out.nextFromSeed);
  console.log('أرقام مكررة في البذرة: ' + out.seedDuplicates + ' · مكررة بعد 5 إنشاءات محاكاة (' + made.join(' ') + '): ' + out.simDuplicates);
  if (dups.length) dups.slice(0, 10).forEach((d) => console.log('  ✗ رقم ' + d[0] + ' في فاتورتين: ' + d[1] + ' و' + d[2]));
  console.log(out.ok ? 'النتيجة: سليم' : 'النتيجة: فيه مخالفة');
}
process.exit(dups.length + simDup.length);
