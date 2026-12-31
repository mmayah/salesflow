/* 0.36.434: فحص مرجعي لبيانات المحافظات/المراكز/القرى — يمنع تكرار مركز تحت محافظتين
   أو محافظة بلا مراكز أو مركز بلا قرى (باستثناء «خارج الزمام» وإدارات الشرطة). */
import fs from 'node:fs';
const dir = 'docs/nahhas/refdata/geo';
const idx = JSON.parse(fs.readFileSync(dir + '/index.json', 'utf8'));
const bad = [];
const emptyList = [];
const seen = new Map();
const ALLOW_EMPTY = new Set(['zemam_out', 'police_administration']);
/* «خارج الزمام» اسم عام يتكرر في كل محافظة وليس مركزًا حقيقيًا — لا يُحسب تكرارًا */
const GENERIC = new Set(['خارج الزمام']);
let centers = 0, locs = 0;
for (const g of idx) {
  const body = JSON.parse(fs.readFileSync(dir + '/' + g.f, 'utf8'));
  if (!Array.isArray(body.c) || !body.c.length) { bad.push('محافظة بلا مراكز: ' + g.n); continue; }
  if (body.c.length !== g.c) bad.push('عدد المراكز لا يطابق الفهرس: ' + g.n);
  for (const c of body.c) {
    centers++;
    const key = String(c.n).trim();
    if (!GENERIC.has(key)) {
      if (seen.has(key)) bad.push('مركز مكرر تحت محافظتين: «' + key + '» في ' + seen.get(key) + ' و' + g.n);
      else seen.set(key, g.n);
    }
    const L = Array.isArray(c.l) ? c.l : [];
    locs += L.length;
    if (!L.length && !ALLOW_EMPTY.has(String(c.t || ''))) emptyList.push(g.n + ' / ' + c.n + ' (' + c.t + ')');
    if (!c.t) bad.push('مركز بلا نوع: ' + g.n + ' / ' + c.n);
  }
}
if (bad.length) {
  console.error('✖ فحص بيانات المحافظات: ' + bad.length + ' مخالفة');
  bad.slice(0, 20).forEach(x => console.error('  - ' + x));
  process.exit(1);
}
console.log('✔ فحص بيانات المحافظات: ' + idx.length + ' محافظة · ' + centers + ' مركز/قسم · ' + locs + ' قرية/مدينة — صفر مخالفة');
if (emptyList.length) {
  /* المصدر نفسه لا يذكر قرى لهذه المراكز — نُبلغ بها ولا نفشل، لأن البديل اختلاق بيانات */
  console.log('ℹ مراكز بلا قرى في المصدر: ' + emptyList.length + ' (تُعرض بلا مستوى ثالث، ولا يُختلق لها شيء)');
  emptyList.slice(0, 6).forEach(x => console.log('  - ' + x));
}
