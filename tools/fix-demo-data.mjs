/* 0.36.223: إصلاح بيانات الديمو الأونلاين — تواريخ النهاردة · عضويات · مساهمين · وصفات · عدادات · سجل نشاط
   الاستخدام: node tools/fix-demo-data.mjs [--write] */
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const FILE = path.join(ROOT, 'docs', 'nahhas', 'demo-src', 'demo-data.js');
const WRITE = process.argv.includes('--write');

global.window = {};
const src = fs.readFileSync(FILE, 'utf8');
new Function('window', src)(global.window);
const D = global.window.__NH_DEMO_DATA;
const st = D.state;
const pad = n => String(n).padStart(2, '0');
const ds = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const TODAY = new Date(); TODAY.setHours(12, 0, 0, 0);
const TODAYS = ds(TODAY);

/* 1) تواريخ: نلاقي آخر تاريخ في البيانات ونزحزح كل شيء بحيث آخر يوم = النهاردة */
function scanDates(obj, out) {
  if (!obj || typeof obj !== 'object') return;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) out.push(v.slice(0, 10));
    else if (v && typeof v === 'object') scanDates(v, out);
  }
}
const found = []; scanDates(st, found);
found.sort();
const lastDate = found[found.length - 1] || TODAYS;
const deltaDays = Math.round((TODAY - new Date(lastDate + 'T12:00:00')) / 86400000);
function shift(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const d = new Date(v + 'T12:00:00'); d.setDate(d.getDate() + deltaDays); obj[k] = ds(d);
    } else if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) {
      const d = new Date(v); d.setDate(d.getDate() + deltaDays);
      obj[k] = d.toISOString().slice(0, 10) + v.slice(10);
    } else if (v && typeof v === 'object') shift(v);
  }
}
if (deltaDays) shift(st);

/* 2) عضويات نشطة (3) — مش بنلمس درع النحاس */
const pats = (st.patients || []).filter(p => p && !p.deleted);
st.subs = st.subs || [];
if (!st.subs.filter(s => s && s.status !== 'canceled').length && pats.length >= 3) {
  const kinds = [{ name: 'عضوية فردية سنوية', price: 1200 }, { name: 'عضوية عائلية سنوية', price: 2400 }, { name: 'عضوية فردية سنوية', price: 1200 }];
  const end = new Date(TODAY); end.setFullYear(end.getFullYear() + 1);
  st.subs = pats.slice(0, 3).map((p, i) => ({
    id: i + 1, no: 'SUB-' + (1001 + i), patient: p.id, type: kinds[i].name, price: kinds[i].price,
    start: TODAYS, end: ds(end), status: 'active', paid: kinds[i].price, used: 0, discUsed: 0,
    company: 0, by: 'الاستقبال', created: Date.now()
  }));
}

/* 3) مساهمين + مساهمات 247.5 ألف */
if (!(st.shareholders || []).length) {
  const names = ['محمد مياح', 'أحمد الشريف', 'سلمى حنا'];
  const amts = [100000, 87500, 60000];
  st.shareholders = names.map((n, i) => ({ id: i + 1, name: n, phone: '010' + String(50000000 + i * 131).slice(0, 8), nid: '28' + String(900101 + i * 7).slice(0, 12), shares: Math.round(amts[i] / 100), value: 100, joined: TODAYS, active: 1 }));
  st.shareTx = names.map((n, i) => ({ id: i + 1, sh: i + 1, kind: 'cash', amt: amts[i], date: TODAYS, note: 'مساهمة تأسيس', by: 'المدير' }));
  st.capital = { shares: 2475, value: 100, paid: 247500 };
}

/* 4) وصفات صيدلية — أغلبها مصروفة وبعضها معلق النهاردة */
if (!(st.rxs || []).length) {
  const items = (st.items || []).filter(i => i && !i.deleted);
  const rxs = [];
  const docs = (st.doctors || []);
  for (let i = 0; i < 28 && items.length; i++) {
    const p = pats[(i * 7) % pats.length];
    const it = items[i % items.length];
    const isNew = i < 6;
    rxs.push({
      id: i + 1, no: 'RX-' + (1001 + i), patient: p.id,
      date: isNew ? TODAYS : (() => { const d = new Date(TODAY); d.setDate(d.getDate() - (i % 20)); return ds(d); })(),
      status: isNew ? 'new' : 'dispensed',
      doctor: (docs[i % Math.max(1, docs.length)] || {}).id || 0,
      lines: [{ item: it.id, drug: it.name, dose: 'قرص', freq: 'كل 12 ساعة', days: 5, qty: 1 }],
      by: 'الطبيب', dispBy: isNew ? '' : 'الصيدلي', created: Date.now()
    });
  }
  st.rxs = rxs;
}

/* 5) طلبات/تحاليل النهاردة — عشان المعمل والأشعة يبقوا مليانين */
function todaySome(arr, n) {
  (arr || []).slice(0, n).forEach(x => { if (x) x.date = TODAYS; });
}
todaySome(st.orders, 6);
todaySome(st.labTests, 8);
(st.orders || []).slice(0, 6).forEach((o, i) => { if (o) o.status = i < 3 ? 'requested' : (i < 5 ? 'done' : 'ready'); });
(st.labTests || []).slice(0, 8).forEach((t, i) => { if (t) t.status = i < 3 ? 'requested' : (i < 6 ? 'result' : 'verified'); });

/* 6) مواعيد النهاردة */
(st.appts || []).slice(0, 14).forEach((a, i) => { if (a) { a.date = TODAYS; a.status = i < 6 ? 'waiting' : (i < 10 ? 'called' : 'done'); } });

/* 7) عدادات المستندات = آخر رقم + 1 */
function maxNum(list, pick) {
  let m = 0;
  (list || []).forEach(x => { const n = +String(pick(x) || '').replace(/\D/g, ''); if (n > m) m = n; });
  return m;
}
st.cfg = st.cfg || {};
st.cfg.invno = Math.max(1, maxNum(st.invoices, x => x.no || x.id)) + 1;
st.cfg.fileno = Math.max(1, maxNum(st.patients, x => x.no || x.id)) + 1;

/* 8) سجل النشاط: حركات النهاردة */
st.audit = (st.audit || []);
const todayAudit = [
  ['add', 'فاتورة', 'تحصيل فاتورة INV-' + (st.cfg.invno - 1)],
  ['add', 'مريض', 'تسجيل مريض جديد'],
  ['edit', 'إعدادات', 'حفظ الإعدادات'],
  ['pay', 'خزينة', 'تحصيل نقدي'],
  ['add', 'طلب معمل', 'طلب تحاليل جديد']
];
todayAudit.forEach((a, i) => st.audit.push({ id: (st.audit.reduce((m, x) => Math.max(m, +x.id || 0), 0)) + i + 1, at: TODAYS, action: a[0], entity: a[1], ref: 0, detail: a[2], by: 'الاستقبال' }));

/* 9) حركات النهاردة: آخر فواتير/تحصيلات/مصروفات تبقى بتاريخ اليوم عشان مؤشرات اليوم تقرا أرقام */
function lastN(arr, n, fn) {
  (arr || []).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))).slice(-n).forEach(fn);
}
lastN(st.invoices, 9, v => { v.date = TODAYS; });
lastN(st.pays, 8, p => { p.date = TODAYS; });
lastN(st.expenses, 3, e => { e.date = TODAYS; });
lastN(st.moves, 4, m => { m.date = TODAYS; });
lastN(st.surgeries, 2, x => { x.date = TODAYS; });
/* 10) خمسة مرضى جدد النهاردة */
pats.slice(0, 5).forEach(p => { p.created = TODAYS; });

const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'server-nahhas', 'package.json'), 'utf8'));
D.ver = String(PKG.version || '0').replace(/-demo$/, '') + '-demo';
const out = 'window.__NH_DEMO_VER="' + D.ver + '";\nwindow.__NH_DEMO_DATA=' + JSON.stringify(D) + ';\n';
console.log(JSON.stringify({
  deltaDays, today: TODAYS, subs: (st.subs || []).length, shareholders: (st.shareholders || []).length,
  shareTotal: (st.shareTx || []).reduce((a, x) => a + (+x.amt || 0), 0), rxs: (st.rxs || []).length,
  orders: (st.orders || []).length, labTests: (st.labTests || []).length, appts: (st.appts || []).length,
  invno: st.cfg.invno, fileno: st.cfg.fileno, audit: st.audit.length, sizeKB: Math.round(out.length / 1024)
}, null, 1));
if (WRITE) { fs.writeFileSync(FILE, out); console.log('written', FILE); }
