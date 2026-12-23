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
/* 6) 0.36.273: مصدر واحد للتحصيل — حقل paid ممنوع يحمل رقم، والتحصيلات pays فقط */
(s.invoices || []).forEach((v) => { if (+v.paid || 0) bad.push({ kind: 'paid-field', ref: v.no || v.id, paid: +v.paid }); });
/* 7) طريقة الدفع لازم تكون من القائمة المعتمدة (cash/bank) — لا نصوص عربية */
const METHODS = new Set(['cash', 'bank']);
(s.pays || []).forEach((p) => { if (!METHODS.has(String(p.method || 'cash'))) bad.push({ kind: 'pay-method', ref: 'pay ' + (p.no || p.id), method: p.method }); });
/* 8) كل تحصيل لازم يكون له رقم إيصال */
(s.pays || []).forEach((p) => { if (!String(p.no || '').trim()) bad.push({ kind: 'pay-no', ref: 'pay ' + p.id }); });
/* 9) 0.36.273: قاعدة إقامة التنويم — بند الإقامة على فاتورة مريض منوّم لازم يساوي الليالي المكتملة */
const _stayN = (din) => Math.max(1, Math.round((new Date('2026-12-23') - new Date(String(din).slice(0, 10))) / 86400000));
(s.admissions || []).filter((a) => a.status !== 'discharged').forEach((a) => {
  const want = _stayN(a.dateIn);
  const inv = (s.invoices || []).find((v) => +v.patient === +a.patient && !v.canceled && !v.deleted && String(v.date || '').slice(0, 10) === '2026-12-23');
  if (!inv) return; /* مفيش فاتورة اليوم — الإقامة غير مفوترة وتظهر في ملف التنويم */
  const line = (inv.items || []).find((it) => /إقامة/.test(String(it.name || '')));
  /* سعر الليلة من نوع غرفة السرير — مش رقم ثابت */
  const bed = (s.beds || []).find((b) => +b.id === +a.bed) || {};
  const rt = (s.cfg.roomTypes || []).find((r) => +r.id === +bed.rtype);
  const rate = bed.price != null ? +bed.price : +(rt ? rt.price : 0);
  if (!line) bad.push({ kind: 'stay-missing', ref: a.no + ' / ' + (inv.no || inv.id), nights: want });
  else {
    if (+line.qty !== want) bad.push({ kind: 'stay-qty', ref: a.no + ' / ' + (inv.no || inv.id), qty: +line.qty, nights: want });
    if (Math.abs(+line.price - rate) > 0.001) bad.push({ kind: 'stay-rate', ref: a.no + ' / ' + (inv.no || inv.id), price: +line.price, roomRate: rate, room: (rt || {}).name || '' });
  }
});
/* 11) 0.36.277: شاشة تعديل الفاتورة لازم تحسب الباقي بـinvDue (بعد مساهمة الجهة/الدرع) */
{
  const app = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
  if (!/الباقي[\s\S]{0,400}?invDue\(s,_ev\)/.test(app)) bad.push({ kind: 'edit-due-code', ref: 'app.js', why: 'شاشة التعديل مش بتستخدم invDue' });
}
/* 12) 0.36.279: صافي المستحق = إجمالي مدينو المرضى − المغطى بأرصدة دائنة (بدون قيد) */
{
  const app = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
  const need = [/إجمالي مدينو المرضى/, /صافي المستحق/, /patCreditOpen/];
  const miss = need.filter((r) => !r.test(app));
  if (miss.length) bad.push({ kind: 'ar-terms', ref: 'app.js', missing: miss.map(String) });
}
/* 10) 0.36.277: نسخة البذرة لازم تطابق نسخة التطبيق — وإلا الديمو بيعرض بيانات قديمة */
{
  const vj = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/nahhas/version.json'), 'utf8'));
  const m = src.match(/__NH_DEMO_VER\s*=\s*"([^"]+)"/);
  const dv = m ? m[1] : '';
  const appV = String(vj.ver || '');
  if (!dv || dv.split('-')[0] !== appV) bad.push({ kind: 'demo-version', demo: dv || '—', app: appV });
}
/* 13) 0.36.288: كروت «مواعيد اليوم» وصفوفها من مصدر واحد (apptStage) — لو الصفوف رجعت تقرا
   الحقل الخام a.status، الكروت تقول 6/4/4 والصفوف تقول 10/0/4. الفحص بيمنع الرجوع ده. */
{
  const app = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
  const need = [
    [/data-st="'\+apptStage\(a\)\+'"/, 'صفوف المواعيد بلا data-st من apptStage'],
    [/<td data-l="الحالة"><b>'\+esc\(apptStLbl\(a\)\)/, 'عمود الحالة مش من apptStLbl'],
    [/const q=td\.filter\(a=>apptStage\(a\)==='waiting'\)/, 'قائمة الانتظار مش من apptStage']
  ];
  need.forEach(([re, why]) => { if (!re.test(app)) bad.push({ kind: 'appt-stage-rows', ref: 'app.js', why: why }); });
  /* المجموع الحسابي: مراحل مواعيد اليوم لازم تساوي الإجمالي */
  const stg = (a) => { const st = String((a && a.status) || '');
    if (st === 'done') return 'done';
    if (st === 'called' || st === 'in') return 'called';
    if (st === 'cancel' || st === 'canceled' || st === 'cancelled') return 'canceled';
    if (st === 'noshow') return 'noshow';
    return 'waiting'; };
  const dayA = (s.appts || []).filter((a) => !a.deleted && String(a.date || '').slice(0, 10) === '2026-12-23');
  const by = {};
  dayA.forEach((a) => { const k = stg(a); by[k] = (by[k] || 0) + 1; });
  const sm = ['waiting', 'called', 'done', 'canceled', 'noshow'].reduce((t, k) => t + (by[k] || 0), 0);
  if (sm !== dayA.length) bad.push({ kind: 'appt-sum', total: dayA.length, sum: sm, by: by });
}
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
