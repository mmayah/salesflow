#!/usr/bin/env node
/* 0.36.288: بوابة «الكروت = الصفوف» على شاشة الاستقبال — نفس مصدر الحالة (apptStage).
   بتقيس من الشاشة نفسها: كل كارت في «مواعيد اليوم» لازم يساوي عدد صفوفه،
   وكل صف لازم يعرض اسم حالته الحقيقية (في الانتظار · تحت الكشف · تم الكشف).
   الاستخدام: node tools/appt-stage-audit.mjs [--json]
   exit code = عدد المخالفات (0 = سليم) */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const JSON_OUT = process.argv.includes('--json');
const LBL = { waiting: 'في الانتظار', called: 'تحت الكشف', done: 'تم الكشف', canceled: 'ملغي', noshow: 'لم يحضر' };

const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
let out = { cards: [], rows: [], bad: [] };
try {
  await app.seed('admin');
  await app.nav('reception');
  await sleep(2200);
  out = await app.ev(`(function(){
    const num=t=>+String(t||'').replace(/[^\\d.-]/g,'')||0;
    const cards=[...document.querySelectorAll('#app [data-k]')].map(c=>({
      k:c.getAttribute('data-k'),
      lbl:((c.querySelector('small')||{}).textContent||'').trim(),
      val:num(((c.querySelector('b')||{}).textContent||''))}));
    const rows=[...document.querySelectorAll('#app tr[data-st]')].map(tr=>({
      st:tr.getAttribute('data-st'),
      lbl:((tr.querySelector('[data-l="الحالة"]')||{}).textContent||'').trim()}));
    return {cards,rows}})()`);
} finally { app.close(); }

const bad = [];
const card = (k) => { const c = out.cards.find((x) => x.k === k); return c ? c.val : null; };
const cnt = (st) => out.rows.filter((r) => r.st === st).length;
/* 1) كل كارت مرحلة = عدد صفوفه */
for (const st of ['waiting', 'called', 'done']) {
  const c = card(st);
  if (c == null) { bad.push({ kind: 'missing-card', stage: st }); continue; }
  if (c !== cnt(st)) bad.push({ kind: 'card≠rows', stage: st, card: c, rows: cnt(st) });
}
/* 2) مجموع المراحل = إجمالي المواعيد */
const tot = card('all');
const sum = cnt('waiting') + cnt('called') + cnt('done') + cnt('canceled') + cnt('noshow');
if (tot != null && tot !== sum) bad.push({ kind: 'total≠sum', total: tot, sum });
/* 3) كل صف يعرض اسم حالته الحقيقية */
out.rows.forEach((r, i) => { if (LBL[r.st] && r.lbl !== LBL[r.st]) bad.push({ kind: 'row-label', i, stage: r.st, shown: r.lbl, want: LBL[r.st] }); });
/* 4) عدد الصفوف اللي بتقول «في الانتظار» = كارت «في الانتظار» */
const byLabel = {};
out.rows.forEach((r) => { byLabel[r.lbl] = (byLabel[r.lbl] || 0) + 1; });
for (const st of ['waiting', 'called', 'done']) {
  const shown = byLabel[LBL[st]] || 0;
  if (card(st) != null && shown !== card(st)) bad.push({ kind: 'label-count', label: LBL[st], shown, card: card(st) });
}

if (JSON_OUT) console.log(JSON.stringify({ cards: out.cards, rows: out.rows.length, byLabel, bad }, null, 1));
else {
  console.log('فحص حالة المواعيد: ' + out.rows.length + ' صف · كروت ' + out.cards.length + ' · مخالفات: ' + bad.length);
  out.cards.forEach((c) => console.log('  كارت ' + c.k + ' — ' + c.lbl + ' = ' + c.val));
  Object.keys(byLabel).forEach((k) => console.log('  صفوف «' + k + '» = ' + byLabel[k]));
  bad.forEach((b) => console.log('  ✗ ' + JSON.stringify(b)));
}
process.exit(bad.length);
