#!/usr/bin/env node
/* 0.36.266: أي دالة معرّفة أكتر من مرة في الباندل = فشل.
   السبب: patTimeline اتعرّفت مرتين، والتانية غلبت على الأولى فوقعت شاشة «حركة الملف».
   الاستخدام: node tools/dup-fn-audit.mjs [--json] — exit code = عدد التكرارات */
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
const seen = new Map(), dups = [];
/* تعريفات المستوى الأعلى فقط: بداية السطر */
for (const m of src.matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) {
  const n = m[1];
  if (seen.has(n)) dups.push({ fn: n, first: seen.get(n), again: src.slice(0, m.index).split('\n').length });
  else seen.set(n, src.slice(0, m.index).split('\n').length);
}
/* const NAME = (…) => أو const NAME = function */
for (const m of src.matchAll(/^const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/gm)) {
  const n = m[1];
  if (seen.has(n)) dups.push({ fn: n, first: seen.get(n), again: src.slice(0, m.index).split('\n').length });
  else seen.set(n, src.slice(0, m.index).split('\n').length);
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ functions: seen.size, duplicates: dups }, null, 1));
else {
  console.log('فحص تكرار الدوال: ' + seen.size + ' دالة · مكرر: ' + dups.length);
  dups.forEach((d) => console.log('  ✗ ' + d.fn + ' — سطر ' + d.first + ' و' + d.again));
}
process.exit(dups.length);
