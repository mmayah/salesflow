#!/usr/bin/env node
/* 0.36.259: كل إقفال وردية فيه فرق لازم يكون له قيد مقابل على حساب عجز/زيادة وردية (5950).
   exit code = عدد الإقفالات بفرق بدون قيد */
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'docs/nahhas/demo-src/demo-data.js'), 'utf8');
const w = {}; new Function('window', src)(w);
const st = w.__NH_DEMO_DATA.state;
const accs = st.accounts || [];
const shortAcc = accs.find((a) => String(a.code) === '5950');
const jrnl = st.jrnl || [];
const closings = st.closings || [];
const bad = [];
for (const c of closings) {
  const diff = +c.cashDiff || 0;
  if (Math.abs(diff) < 0.01) continue;
  const has = jrnl.some((j) => (j.closing && +j.closing === +c.id) || (String(j.date || '').slice(0, 10) === String(c.date || '').slice(0, 10)
    && (j.lines || []).some((l) => shortAcc && +l.acc === +shortAcc.id && Math.abs((+l.dr || 0) + (+l.cr || 0) - Math.abs(diff)) < 0.01)));
  if (!has) bad.push({ closing: c.id, date: c.date, diff });
}
const posted = jrnl.filter((j) => (j.lines || []).some((l) => shortAcc && +l.acc === +shortAcc.id));
const out = { shortageAccount: shortAcc ? shortAcc.code + ' ' + shortAcc.name : '(مفقود)', closings: closings.length, closingsWithDiff: closings.filter((c) => Math.abs(+c.cashDiff || 0) >= 0.01).length, posted: posted.length, violations: bad.length, bad };
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else {
  console.log('فحص قيود عجز/زيادة الوردية: حساب ' + out.shortageAccount + ' · إقفالات ' + out.closings + ' · فيها فرق ' + out.closingsWithDiff + ' · قيود مرحّلة ' + out.posted + ' · مخالفات ' + out.violations);
  bad.forEach((b) => console.log('  ✗ إقفال ' + b.closing + ' بتاريخ ' + b.date + ' بفرق ' + b.diff + ' بدون قيد'));
}
process.exit(bad.length);
