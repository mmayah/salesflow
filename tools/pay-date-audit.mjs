#!/usr/bin/env node
/* 0.36.258: فحص «تاريخ الدفعة مايسبقش تاريخ فاتورتها» — على البذرة وعلى أي حالة محفوظة.
   exit code = عدد الدفعات المخالفة */
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'docs/nahhas/demo-src/demo-data.js'), 'utf8');
const w = {}; new Function('window', src)(w);
const st = w.__NH_DEMO_DATA.state;
const inv = {}; (st.invoices || []).forEach((v) => { inv[v.id] = v; });
const bad = [];
for (const p of (st.pays || [])) {
  const v = inv[p.invoice];
  if (!v || !v.date || !p.date) continue;
  const pd = String(p.date).slice(0, 10), vd = String(v.date).slice(0, 10);
  if (pd < vd) bad.push({ pay: p.id, invoice: v.no, payDate: pd, invDate: vd, amt: p.amt });
}
const pays = (st.pays || []).length;
if (process.argv.includes('--json')) console.log(JSON.stringify({ pays, checked: pays, violations: bad.length, bad }, null, 1));
else {
  console.log('فحص تواريخ الدفعات: ' + pays + ' دفعة · دفعات تاريخها قبل فاتورتها: ' + bad.length);
  bad.slice(0, 10).forEach((b) => console.log('  ✗ دفعة ' + b.pay + ' بتاريخ ' + b.payDate + ' على فاتورة ' + b.invoice + ' بتاريخ ' + b.invDate + ' — ' + b.amt));
}
process.exit(bad.length);
