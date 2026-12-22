#!/usr/bin/env node
/* فحص المسارات — يتأكد إن كل مسار في سلسلة الرسم بيعدّي routeKnown()،
   يعني مفيش شاشة موجودة في الكود وبتطلع «الصفحة غير موجودة» بالرابط المباشر.
   الاستخدام: node tools/route-audit.mjs [--json]
   exit code = عدد المسارات المكسورة (0 = سليم) */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FILE = path.join(ROOT, 'docs/nahhas/app.js');
const src = fs.readFileSync(FILE, 'utf8');
const asJson = process.argv.includes('--json');

function extractFn(name) {
  const re = new RegExp('function\\s+' + name + '\\s*\\([^)]*\\)\\s*\\{');
  const m = re.exec(src);
  if (!m) throw new Error('الدالة مش موجودة: ' + name);
  let i = m.index + m[0].length, depth = 1;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    i++;
  }
  return src.slice(m.index, i);
}
function extractObj(name) {
  const re = new RegExp('const\\s+' + name + '\\s*=\\s*\\{');
  const m = re.exec(src);
  if (!m) return {};
  let i = m.index + m[0].length, depth = 1, start = i;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    i++;
  }
  const body = src.slice(start, i - 1);
  const out = {};
  for (const mm of body.matchAll(/([A-Za-z_$][\w$]*)\s*:/g)) out[mm[1]] = 1;
  return out;
}

const TABS = extractObj('TABS');
const REGS = extractObj('REGS');
const code = extractFn('pageOf') + '\n' + extractFn('routeKnown') + '\nreturn {pageOf, routeKnown};';
const api = new Function('TABS', 'REGS', code)(TABS, REGS);

/* كل المسارات المذكورة في سلسلة الرسم */
const routes = new Set();
for (const m of src.matchAll(/route\s*===\s*'([^']+)'/g)) routes.add(m[1]);
for (const m of src.matchAll(/route\.indexOf\('([^']+)'\)\s*===\s*0/g)) routes.add(m[1] + '1');
for (const m of src.matchAll(/route\.startsWith\('([^']+)'\)/g)) routes.add(m[1] + '1');
for (const m of src.matchAll(/\/\^([a-z]+)-/g)) routes.add(m[1] + '-1');
for (const k of Object.keys(TABS)) routes.add(k);
for (const k of Object.keys(REGS)) routes.add(k);

const list = [...routes].sort();
const broken = [];
for (const r of list) {
  let ok = false;
  try { ok = api.routeKnown(r) === true; } catch (e) { ok = false; }
  if (!ok) broken.push(r);
}

if (asJson) {
  console.log(JSON.stringify({ checked: list.length, broken: broken.length, brokenRoutes: broken }, null, 1));
} else {
  console.log('المسارات المفحوصة: ' + list.length);
  console.log('مسارات مكسورة (بتطلع «الصفحة غير موجودة»): ' + broken.length);
  if (broken.length) console.log('  ' + broken.join(' · '));
}
process.exit(broken.length);
