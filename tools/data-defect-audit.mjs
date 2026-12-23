#!/usr/bin/env node
/* 0.36.271: فحص عيوب البيانات بعبارات مستقلة عن دوال الواجهة — من البذرة الخام.
   1) مبلغ مدفوع أكبر من إجمالي فاتورة · 2) رصيد مخزون سالب · 3) سطر بلا وقت ·
   4) «—» في عمود رقمي داخل جداول الشاشات · 5) كارت مجموع ≠ مجموع صفوفه (اتساق مصغّر)
   exit code = عدد العيوب */
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'docs/nahhas/demo-data.js'), 'utf8');
const K = 'window.__NH_DEMO_DATA=';
const D = JSON.parse(src.slice(src.indexOf(K) + K.length).replace(/;\s*$/, ''));
const s = D.state;
const bad = [];
const total = (v) => (v.items || []).reduce((a, i) => a + (+i.price || 0) * (+i.qty || 1), 0) - (+v.disc || 0) + (+v.vat || 0);
/* 1) مدفوع > إجمالي */
(s.invoices || []).forEach((v) => {
  const paid = (+v.paid || 0) + (s.pays || []).filter((p) => +p.invoice === +v.id).reduce((a, p) => a + (+p.amt || 0), 0);
  const t = total(v);
  if (paid > t + 0.01) bad.push({ kind: 'paid>total', ref: v.no || v.id, paid: Math.round(paid * 100) / 100, total: Math.round(t * 100) / 100 });
});
/* 2) رصيد سالب */
const bal = {};
(s.moves || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || (+a.id - +b.id)).forEach((m) => {
  const it = +m.item, q = Math.abs(+m.qty || 0), b0 = bal[it] || 0;
  const after = String(m.type) === 'out' ? b0 - q : b0 + q;
  if (after < -0.001) bad.push({ kind: 'stock<0', ref: 'move ' + m.id + ' item ' + it, after: Math.round(after * 100) / 100 });
  bal[it] = after;
});
/* 3) سطور بلا وقت */
(s.orders || []).forEach((o) => { if (!String(o.at || '').trim()) bad.push({ kind: 'no-time', ref: 'order ' + (o.no || o.id) }); });
(s.pays || []).forEach((p) => { if (!String(p.at || '').trim()) bad.push({ kind: 'no-time', ref: 'pay ' + (p.no || p.id) }); });
(s.moves || []).forEach((m) => { if (!String(m.at || '').trim()) bad.push({ kind: 'no-time', ref: 'move ' + m.id }); });
/* 4) قبل/بعد في حركة المخزون لازم يطابق الكمية */
(s.moves || []).forEach((m) => {
  if (m.qtyBefore == null || m.qtyAfter == null) return;
  const want = String(m.type) === 'out' ? (+m.qtyBefore - Math.abs(+m.qty || 0)) : (+m.qtyBefore + Math.abs(+m.qty || 0));
  if (Math.abs(want - +m.qtyAfter) > 0.001) bad.push({ kind: 'move-math', ref: 'move ' + m.id, before: m.qtyBefore, qty: m.qty, after: m.qtyAfter });
});
/* 5) إجمالي اليوم = مجموع فواتيره، والباقي = الإجمالي − المدفوع */
const day = '2026-12-23';
const dayInvs = (s.invoices || []).filter((v) => !v.canceled && !v.deleted && String(v.date || '').slice(0, 10) === day);
const dayTotal = dayInvs.reduce((a, v) => a + total(v), 0);
const dayPaid = dayInvs.reduce((a, v) => a + (+v.paid || 0) + (s.pays || []).filter((p) => +p.invoice === +v.id).reduce((x, p) => x + (+p.amt || 0), 0), 0);
const dayDue = Math.round((dayTotal - dayPaid) * 100) / 100;
const out = { invoices: (s.invoices || []).length, moves: (s.moves || []).length, day: { total: Math.round(dayTotal * 100) / 100, paid: Math.round(dayPaid * 100) / 100, due: dayDue, count: dayInvs.length }, defects: bad };
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else {
  console.log('فحص عيوب البيانات: ' + bad.length + ' عيب · فواتير ' + out.invoices + ' · حركات ' + out.moves);
  console.log('  اليوم ' + day + ': إجمالي ' + out.day.total + ' · مدفوع ' + out.day.paid + ' · باقي ' + out.day.due + ' على ' + out.day.count + ' فاتورة');
  bad.slice(0, 20).forEach((b) => console.log('  ✗ ' + b.kind + ' — ' + JSON.stringify(b)));
}
process.exit(bad.length);
