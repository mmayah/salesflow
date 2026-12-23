#!/usr/bin/env node
/* 0.36.256: مصفوفة «الدور × الحقل المالي»
   بتفتح الشاشات فعليًا بكل دور وتقيس ظهور الحقول المالية، وتقارنها بالمصفوفة المتفق عليها.
   الاستخدام: node tools/field-perm-audit.mjs [--json]   |   exit code = عدد الخلايا المسرّبة */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const JSON_OUT = process.argv.includes('--json');

/* المصفوفة المتفق عليها: 1 = مسموح · 0 = ممنوع */
const EXPECT = {
  admin:      { agg: 1, payroll: 1, roomRate: 1, docDuesAll: 1, buyPrice: 1 },
  fin:        { agg: 1, payroll: 1, roomRate: 0, docDuesAll: 1, buyPrice: 1 },
  cashier:    { agg: 1, payroll: 0, roomRate: 0, docDuesAll: 1, buyPrice: 1 },
  hr:         { agg: 0, payroll: 1, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  reception:  { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  nurse:      { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  nurse_mgr:  { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  quality:    { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  maint:      { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  claims:     { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  purch:      { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 1 },
  doctor:     { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  pharmacist: { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  lab:        { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 },
  radiology:  { agg: 0, payroll: 0, roomRate: 0, docDuesAll: 0, buyPrice: 0 }
};
const USER = { reception: 'reception1', pharmacist: 'pharmacy', fin: 'finance', lab: 'lab', radiology: 'radiology' };
const FIELDS = ['agg', 'payroll', 'roomRate', 'docDuesAll', 'buyPrice'];
const AR = { agg: 'أرقام مالية مجمّعة (الرئيسية/التقارير)', payroll: 'تقرير المرتبات', roomRate: 'سعر الغرفة في لوحة الغرف', docDuesAll: 'مستحقات كل الدكاترة', buyPrice: 'سعر الشراء في شاشة الصنف' };

const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
const seen = {};
try {
  for (const role of Object.keys(EXPECT)) {
    const u = USER[role] || role;
    await app.seed(u); await app.nav('today'); await sleep(1700);
    const r = {};
    /* أرقام مالية مجمّعة: كارت صافي النقد في الرئيسية + كارت صافي الدرج في التقارير */
    r.agg = await app.ev("(function(){return !!(document.getElementById('kv-coll')||document.getElementById('kv-drawer'))})()");
    await app.hash('reports'); await sleep(900);
    const _rep = await app.ev("(function(){const t=document.body.innerText;return {denied:/ليست من صلاحيات/.test(t),drawer:/صافي الدرج/.test(t)}})()");
    r.agg = !!(r.agg || (_rep.drawer && !_rep.denied));
    /* المرتبات */
    await app.hash('rep-pay'); await sleep(700);
    r.payroll = await app.ev("(function(){const t=document.body.innerText;return t.indexOf('ليست من صلاحيات')<0&&/مرتب|رواتب|مسير/.test(t)})()");
    /* سعر الغرفة في لوحة الغرف */
    await app.hash('board'); await sleep(900);
    r.roomRate = await app.ev("(function(){const t=document.body.innerText;return /(^|\\s)(\\d{3,4})\\s*ج/.test(t)&&!/ليست من صلاحيات/.test(t)})()");
    /* مستحقات كل الدكاترة */
    await app.ev("(function(){try{window.orTab='dues';return 1}catch(e){return 0}})()");
    await app.hash('or'); await sleep(900);
    r.docDuesAll = await app.ev("(function(){const t=document.body.innerText;return (t.match(/كشف حساب/g)||[]).length>1})()");
    /* سعر الشراء في شاشة الصنف */
    await app.ev("(function(){try{window.orTab='list'}catch(e){}return 1})()");
    await app.hash('item-new'); await sleep(800);
    r.buyPrice = await app.ev("(function(){const t=document.body.innerText;return /سعر الشراء/.test(t)&&!/ليست من صلاحيات/.test(t)})()");
    seen[role] = r;
  }
} finally { app.close(); }

const rows = [];
for (const role of Object.keys(EXPECT)) {
  for (const f of FIELDS) {
    const got = seen[role] && seen[role][f] ? 1 : 0;
    const want = EXPECT[role][f];
    rows.push({ role, field: f, label: AR[f], shown: got, expect: want, ok: got === want, leak: got === 1 && want === 0, missing: got === 0 && want === 1 });
  }
}
const bad = rows.filter((x) => !x.ok);
if (JSON_OUT) console.log(JSON.stringify({ checked: rows.length, mismatches: bad.length, leaks: bad.filter((b) => b.leak).length, rows, bad }, null, 1));
else {
  console.log('مصفوفة الدور × الحقل المالي: ' + rows.length + ' خلية · مش مطابق: ' + bad.length + ' (تسريب ' + bad.filter((b) => b.leak).length + ')');
  const cols = FIELDS.map((f) => AR[f].slice(0, 18));
  console.log('الدور'.padEnd(12) + cols.map((c) => c.padEnd(22)).join(''));
  for (const role of Object.keys(EXPECT)) {
    const line = rows.filter((x) => x.role === role).map((x) => (x.ok ? (x.shown ? 'ظاهر ✔' : 'مخفي ✔') : (x.leak ? 'تسريب ✗' : 'ناقص ✗')).padEnd(22)).join('');
    console.log(role.padEnd(12) + line);
  }
  bad.forEach((b) => console.log('  ✗ ' + b.role + ' · ' + b.label + ' — ظاهر=' + b.shown + ' المتوقع=' + b.expect));
}
process.exit(bad.length);
