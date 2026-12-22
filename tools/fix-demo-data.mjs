/* 0.36.223: إصلاح بيانات الديمو الأونلاين — تواريخ النهاردة · عضويات · مساهمين · وصفات · عدادات · سجل نشاط
   الاستخدام: node tools/fix-demo-data.mjs [--write] */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const FILE = path.join(ROOT, 'docs', 'nahhas', 'demo-src', 'demo-data.js');
const WRITE = process.argv.includes('--write');

global.window = {};
const src = fs.readFileSync(FILE, 'utf8');
new Function('window', src)(global.window);
const D = global.window.__NH_DEMO_DATA;
const st = D.state;
/* 0.36.247: البذرة المولّدة (عضويات 900+ ودفعاتها) بتتشال قبل أي حساب تواريخ —
   كانت end = اليوم+335 بتخلي أقصى تاريخ في الملف يتقدّم كل تشغيل، فالملف كان
   بيزحزح كل التواريخ 335 يوم كل مرة (أرقام الديمو كانت بتتحرك من غير سبب). */
st.subs = (st.subs || []).filter(m => +m.id < 900);
st.pays = (st.pays || []).filter(p => !(p.kind === 'contract' && +p.ct >= 900));
const pad = n => String(n).padStart(2, '0');
const ds = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const TODAY = new Date(); TODAY.setHours(12, 0, 0, 0);
const TODAYS = ds(TODAY);
const NOWT = () => new Date().toISOString();

/* 1) تواريخ: نلاقي آخر تاريخ في البيانات ونزحزح كل شيء بحيث آخر يوم = النهاردة */
function scanDates(obj, out) {
  if (!obj || typeof obj !== 'object') return;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) out.push(v.slice(0, 10));
    else if (v && typeof v === 'object') scanDates(v, out);
  }
}
/* 0.36.247: نقطة الارتكاز = آخر تاريخ **نشاط** (فاتورة/دفعة/حركة/موعد/طلب/مصروف/إقفال/سجل)
   مش أقصى تاريخ في الملف — تواريخ انتهاء العضويات والدرع في المستقبل كانت بتخلي كل تشغيل
   يزحزح الملف كله للخلف، فالأرقام والتواريخ كانت بتتحرك من غير سبب. */
const ACT_COLLS = ['invoices', 'pays', 'moves', 'appts', 'orders', 'rxs', 'expenses', 'closings', 'audit'];
const found = [];
ACT_COLLS.forEach(c => { if (Array.isArray(st[c])) scanDates(st[c], found); });
if (!found.length) scanDates(st, found);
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
  st.ctTypes = [
    { id: 1, name: 'عضوية فردية سنوية', price: 1200, months: 12, kind: 'single', disc: 10 },
    { id: 2, name: 'عضوية عائلية سنوية', price: 2400, months: 12, kind: 'family', disc: 15 },
    { id: 3, name: 'عقد شركات', price: 5000, months: 12, kind: 'company', disc: 20 }
  ];
  st.subs = pats.slice(0, 3).map((p, i) => ({
    id: i + 1, no: 'SUB-' + (1001 + i),
    cardNo: 'MB-' + String(new Date(TODAY).getFullYear()) + '-' + String(i + 1).padStart(4, '0'), name: p.name, patient: p.id,
    type: (i === 1 ? 2 : 1), price: kinds[i].price,
    start: TODAYS, end: ds(end), status: 'active', paid: kinds[i].price, used: 0, discUsed: 0,
    company: 0, by: 'الاستقبال', created: Date.now()
  }));
}

/* 2ب) توحيد حقول العضويات الموجودة: الاسم والكارنيه والنوع من جدول الأنواع */
(function () {
  st.ctTypes = st.ctTypes && st.ctTypes.length ? st.ctTypes : [
    { id: 1, name: 'عضوية فردية سنوية', price: 1200, months: 12, kind: 'single', disc: 10 },
    { id: 2, name: 'عضوية عائلية سنوية', price: 2400, months: 12, kind: 'family', disc: 15 },
    { id: 3, name: 'عقد شركات', price: 5000, months: 12, kind: 'company', disc: 20 }
  ];
  (st.subs || []).forEach((m, i) => {
    const p = (st.patients || []).find(x => +x.id === +m.patient) || {};
    if (!m.name) m.name = p.name || ('مشترك ' + (i + 1));
    /* 0.36.248: أرقام الكارنيهات MB من البذرة نفسها — مفيش ترحيل يكتب في البيانات أول فتح */
    if (!m.cardNo || !/^MB-\d{4}-\d{4,}$/.test(String(m.cardNo)))
      m.cardNo = 'MB-' + String(new Date(TODAY).getFullYear()) + '-' + String(i + 1).padStart(4, '0');
    if (typeof m.type === 'string' || m.type === undefined || m.type === null) m.type = (i === 1 ? 2 : 1);
    if (!m.price) m.price = ((st.ctTypes.find(t => +t.id === +m.type) || {}).price) || 1200;
    if (!m.start) m.start = TODAYS;
    if (!m.end || String(m.end) <= TODAYS) { const e = new Date(TODAY); e.setFullYear(e.getFullYear() + 1); m.end = ds(e); }
    m.status = m.status || 'active';
    if (!Array.isArray(m.uses)) m.uses = i === 0 ? [{ date: TODAYS, note: 'كشف' }] : [];
    if (!m.discUsed) m.discUsed = i === 0 ? 120 : 0;
    if (!m.lastRenew) m.lastRenew = TODAYS;
    if (!m.renewCount) m.renewCount = 0;
  });
  /* دفعات العضويات: 1 مدفوعة بالكامل · 1 مدفوعة جزئيًا · 1 بدون سداد */
  if (!(st.pays || []).some(p => p.kind === 'contract')) {
    st.pays = st.pays || [];
    const seq = st.seq || (st.seq = {});
    seq.pay = +seq.pay || 4000;
    const mk = (ct, amt, note) => st.pays.push({ id: ++seq.pay, date: TODAYS, kind: 'contract', ct: ct, amt: amt, method: 'نقدي', note: note, user: 'المدير' });
    const s1 = st.subs[0], s2 = st.subs[1];
    if (s1) mk(s1.id, 1200, 'سداد عضوية كامل');
    if (s2) mk(s2.id, 1400, 'دفعة أولى عضوية');
  }
  (function () {
  })();
})();

/* 2ج) إقفال الورديات: يتنفذ في آخر السكربت بعد ما حركة النهارده تتزرع */
function seedShiftCloses() {
  const HODA = 'أ. هدى مصطفى كامل — استقبال';
  const MAHMOUD = 'أ. محمود سعيد إبراهيم — محاسب';
  const DINA = 'أ. دينا ياسر عبد الله — استقبال';
  const isToday = o => String(o.date || '').slice(0, 10) === TODAYS;
  (st.pays || []).forEach(p => {
    if (!isToday(p)) return;
    if (p.kind === 'contract') p.by = MAHMOUD;
    else if (!p.by || p.by === 'الاستقبال' || p.by === 'undefined') p.by = HODA;
  });
  (st.invoices || []).forEach(v => {
    if (!isToday(v)) return;
    if (!v.by || v.by === 'الاستقبال' || v.by === 'undefined') v.by = HODA;
  });
  (st.expenses || []).forEach(e => {
    if (!isToday(e)) return;
    /* 0.36.227: مصروفات النهارده على صاحبة الوردية نفسها عشان الدرج يطابق الورديات */
    e.by = HODA;
  });
  const r2 = n => Math.round((+n || 0) * 100) / 100;
  const per = u => {
    const pays = (st.pays || []).filter(p => isToday(p) && p.by === u);
    const invs = (st.invoices || []).filter(v => isToday(v) && v.by === u);
    const comps = (st.compPays || []).filter(c => isToday(c) && c.by === u);
    const exps = (st.expenses || []).filter(e => isToday(e) && e.by === u && String(e.kind || '') !== 'shield');
    const refs = (st.refunds || []).filter(r => isToday(r) && r.by === u);
    const cashPays = r2(pays.filter(p => String(p.method || 'cash') !== 'bank').reduce((a, p) => a + (+p.amt || 0), 0));
    const invPaid = r2(invs.reduce((a, v) => a + (+v.paid || 0), 0));
    const comp = r2(comps.reduce((a, c) => a + (+c.amt || 0), 0));
    const refd = r2(refs.reduce((a, r) => a + (+r.amt || 0), 0));
    const exp = r2(exps.reduce((a, e) => a + (+e.amt || 0), 0));
    const at = [].concat(pays, exps, invs).map(o => String(o.at || '')).filter(Boolean).sort()[0] || (TODAYS + 'T09:00');
    return { cashPays, invPaid, comp, refd, exp, expected: r2(cashPays + invPaid + comp - refd - exp), at, invCount: invs.length,
      sales: r2(invs.reduce((a, v) => a + (+v.total || 0), 0)), coll: r2(cashPays + invPaid + comp) };
  };
  /* شيل أي حركة تجريبية قديمة اتزرعت باسم دينا */
  st.pays = (st.pays || []).filter(p => !(p.by === DINA && +p.amt === 350 && String(p.note || '') === 'تحصيل نقدي'));
  st.closings = [];   /* الديمو مابيعرضش إقفالات قديمة — بس ورديات النهارده */
  const seq2 = st.seq || (st.seq = {}); seq2.closing = +seq2.closing || 100;
  const mkClose = (u, diff, why, approved) => {
    const q = per(u);
    const actual = r2(q.expected + diff);
    st.closings.push({ id: ++seq2.closing, date: TODAYS, at: NOWT(), scope: 'own', scopeUser: u, by: u,
      shiftFrom: q.at, invCount: q.invCount, sales: q.sales, coll: q.coll, exp: q.exp, net: r2(q.coll - q.exp),
      cashExpected: q.expected, cashActual: actual, cashDiff: r2(actual - q.expected), diffReason: why || '',
      cashInv: q.invPaid, cashPays: q.cashPays, cashComp: q.comp, prepay: 0, refund: q.refd, credit: 0,
      byClinic: {}, services: [], expList: [], byUser: { [u]: q.cashPays },
      approved: !!approved, approvedBy: approved ? 'م. محمد النحاس — مدير المستشفى' : '', approvedAt: approved ? NOWT() : '' });
  };
  /* وردية مقفولة واحدة (فيها فرق 50 ج بسببه واعتماد المدير) — ووردية المحاسب بتفضل مفتوحة عشان الشاشة توضح الحالتين */
  mkClose(HODA, -50, 'فرق عدّ نقدي 50 ج عجز — اتحصّل من أمين الخزنة', true);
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
/* 9ب) توازن الكاش: المصروفات النقدية ماتسبقش التحصيل (الديمو كان بيطلع صافي سالب -395,818) */
(function () {
  const coll = (st.pays || []).reduce((a, p) => a + (+p.amt || 0), 0);
  const isPayroll = e => /مرتبات|رواتب/.test(String(e.t || ''));
  const vars = (st.expenses || []).filter(e => !isPayroll(e));
  const fixedSum = (st.expenses || []).filter(isPayroll).reduce((a, e) => a + (+e.amt || 0), 0);
  const varSum = vars.reduce((a, e) => a + (+e.amt || 0), 0);
  const target = Math.max(0, coll * 0.55 - fixedSum);
  if (varSum > target && target >= 0) {
    const f = varSum ? target / varSum : 0;
    vars.forEach(e => { e.amt = Math.max(50, Math.round((+e.amt || 0) * f)); });
  }
})();

/* 9ج) سجل النشاط: وقت ومستخدم وجهاز وقسم على كل قيد (الشاشة بتقرأ u/name/t/dev/section) */
(st.audit || []).forEach((a, i) => {
  if (String(a.at || '').length <= 10) a.at = TODAYS + 'T' + String(8 + (i % 10)).padStart(2, '0') + ':' + String((i * 7) % 60).padStart(2, '0');
  const by = String(a.by || a.name || '');
  if (!a.u) a.u = /مدير|admin/i.test(by) ? 'admin' : (/استقبال|reception/i.test(by) ? 'reception1' : (/محاسب|cashier/i.test(by) ? 'cashier' : 'reception1'));
  if (!a.name) a.name = by || (a.u === 'admin' ? 'م. محمد النحاس — مدير المستشفى' : 'أ. هدى مصطفى كامل — استقبال');
  if (!a.d) a.d = String(a.at || '').slice(0, 10);
  if (!a.t) a.t = String(a.at || '').slice(11, 16) || '09:00';
  if (!a.dev) a.dev = 'سيرفر المستشفى';
  if (!a.section) a.section = /فاتور/.test(String(a.entity || '')) ? 'الفواتير' : (/مريض/.test(String(a.entity || '')) ? 'المرضى' : 'الرئيسية');
});

/* 9د) ترتيب سجل النشاط زمنيًا وتقريب القيود القديمة لآخر 30 يوم (عشان السجل يبان حقيقي) */
(function () {
  const rows = (st.audit || []).slice().sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  const n = rows.length;
  rows.forEach((a, i) => {
    const daysAgo = Math.min(29, Math.round((n - 1 - i) / Math.max(1, n / 30)));
    const d = new Date(TODAY); d.setDate(d.getDate() - daysAgo);
    const t = String(a.t || '09:00');
    let tt = t;
    if (ds(d) === TODAYS) { const now = new Date(); const max = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'); if (tt > max) tt = max; }
    a.d = ds(d); a.at = a.d + 'T' + tt; a.t = tt;
  });
  st.audit = rows;
})();

/* 10) خمسة مرضى جدد النهاردة */
pats.slice(0, 5).forEach(p => { p.created = TODAYS; });

/* 11) العمليات: شيل أي قيد ناقص البيانات (تاريخ/جراح/مريض) أو قديم جدًا */
(function () {
  const keep = (st.surgeries || []).filter(x => String(x.date || '').trim() && String(x.surgeon || '').trim() && +x.patient);
  let k = 0;
  keep.forEach(x => {
    if (String(x.date) < TODAYS) {
      const d = new Date(TODAY); d.setDate(d.getDate() - (3 + (k++) * 4));
      x.date = ds(d);
    }
  });
  st.surgeries = keep;
})();

/* 12) العضويات: مدة متسقة (سنة من تاريخ البداية) + استخدام حقيقي مسجل */
(function () {
  (st.subs || []).forEach((m, i) => {
    const d0 = new Date(TODAY); d0.setMonth(d0.getMonth() - (3 + i));
    m.start = ds(d0);
    const d1 = new Date(d0); d1.setFullYear(d1.getFullYear() + 1);
    m.end = ds(d1);
    m.status = 'active';
    const n = 2 + i;
    m.uses = [];
    for (let k = 0; k < n; k++) {
      const du = new Date(d0); du.setDate(du.getDate() + 10 + k * 21);
      m.uses.push({ date: ds(du), note: k === 0 ? 'كشف عيادة' : (k === 1 ? 'تحاليل' : 'أشعة') });
    }
    m.discUsed = 60 * n;
    m.lastRenew = m.start;
    m.renewCount = m.renewCount || 0;
  });
})();

/* 12ب) صلاحيات مستخدمي الديمو = نفس تعريفات الأدوار في البرنامج (منع تسريب من القائمة والمسار) */
(function () {
  const P = {
    admin: { pages: [], acts: [] },
    cashier: { pages: ['today','chat','patients','orders','invoices','accounts','banks','shiftclose','reports','petty'], acts: ['chatUse','collect','expense','closeDay','invNew','jrnlNew','cashEdit','refund','custodyEdit'] },
    reception: { pages: ['today','chat','patients','queue','invoices','reception','orders','ct','reports'], acts: ['chatUse','patientEdit','invNew','collect','discount','refund','apptBook','orderAdd'] },
    doctor: { pages: ['today','chat','patients','queue','orders','inpatient','lab','pharmacy'], acts: ['chatUse','rxNew','orderAdd','labResult','medEdit','patientEdit','vitalAdd','noteAdd'] },
    nurse: { pages: ['today','chat','patients','queue','inpatient','er','orders','stock'], acts: ['chatUse','patientEdit','orderAdd','issueDept','labDraw','vitalAdd','medGive','noteAdd','handover','custodyEdit','incEdit','reqNew'] },
    pharmacist: { pages: ['today','chat','patients','stock','pharmacy'], acts: ['chatUse','stockEdit','rxNew','rxDispense','pharmReturn','countDo','custodyEdit','refund'] },
    lab: { pages: ['today','chat','patients','orders','lab'], acts: ['chatUse','labDraw','labResult','orderAdd','labTest'] },
    radiology: { pages: ['today','chat','patients','orders','rad'], acts: ['chatUse','labDraw','labResult'] },
    fin: { pages: ['today','chat','orders','materials','stock','accounts','banks','shiftclose','reports','invoices','kpi','activity'], acts: ['chatUse','supplierEdit','poNew','expense','expApprove','closeDay','collect','jrnlNew','jrnlDel','jrnlEdit','cashEdit','countApprove','periodClose','refund','stockEdit'] }
  };
  (D.users || []).forEach(u => { const d = P[u.role]; if (d) u.perm = { pages: d.pages.slice(), acts: d.acts.slice() }; });
  /* 0.36.238: مستخدم مدير مالي في الديمو — المحاسب بيفتح تفاصيل الطلب بسعرها للقراءة */
  if (!(D.users || []).some(u => u.role === 'fin')) {
    const base = (D.users || []).find(u => u.role === 'cashier') || (D.users || [])[0];
    if (base) {
      const fu = JSON.parse(JSON.stringify(base));
      fu.u = 'finance'; fu.name = 'أ. مروة صابر — مدير مالي'; fu.role = 'fin'; fu.docId = 0;
      fu.perm = { pages: P.fin.pages.slice(), acts: P.fin.acts.slice() };
      D.users.push(fu);
    }
  }
})();

/* 13) حساب الطبيب مربوط بسجل طبيب حقيقي (وإلا شاف كل المرضى) */
(function () {
  const du = (D.users || []).find(u => u.role === 'doctor');
  const d1 = (st.doctors || [])[0];
  if (du && d1) { du.docId = d1.id; du.name = String(d1.name || du.name) + ' — باطنة'; }
})();

/* 14) تواريخ حديثة للوصفات والطلبات (كانت 2011 وسط بيانات 2026) */
(function () {
  const recent = (obj, key, i) => {
    if (!obj[key]) return;
    if (String(obj[key]) >= '2026-01-01') return;
    const d = new Date(TODAY); d.setDate(d.getDate() - (2 + (i % 40)));
    obj[key] = ds(d);
  };
  (st.rxs || []).forEach((x, i) => recent(x, 'date', i));
  (st.orders || []).forEach((x, i) => recent(x, 'date', i));
  (st.labTests || []).forEach((x, i) => { if (String(x.date || '') < '2026-01-01') recent(x, 'date', i); });
  (st.claims || []).forEach((x, i) => { if (String(x.date || '') < '2026-01-01') recent(x, 'date', i); });
})();

/* 14أ) 0.36.239: كتالوج المعمل بيتبني من خدمات تصنيفها تحاليل/أشعة — الديمو كان فيه ٢ بس.
   بنضيف تحاليل قياسية بأسماء وأسعار حقيقية عشان قائمة الأسعار تبقى كاملة ومفهومة. */
(function () {
  const LABS = [
    ['صورة دم كاملة (CBC)', 180], ['سكر صائم', 60], ['سكر عشوائي', 50],
    ['وظائف كبد (ALT/AST)', 220], ['وظائف كلى (كرياتينين/يوريا)', 200],
    ['دهون الدم (كوليسترول)', 150], ['هرمون الغدة الدرقية TSH', 250], ['تحليل بول كامل', 70]
  ];
  st.services = st.services || [];
  LABS.forEach(([nm, pr]) => {
    const ex = st.services.find(x => !x.deleted && String(x.name || '').trim() === nm);
    if (ex) { if (!+ex.price) ex.price = pr; return; }
    st.services.push({ id: 900 + st.services.length + 1, name: nm, cat: 'تحاليل', price: pr, active: 1 });
  });
})();

/* 14ب) 0.36.239: labTests القديمة كانت سجلات طلبات مش كتالوج — بتعمل صفوف بأسعار بلا اسم تحليل.
   بنشيلها، والكتالوج بيتبني من الخدمات (تحاليل/أشعة) بأسمائها وأسعارها. */
(function () { if (Array.isArray(st.labTests)) st.labTests = []; })();

/* 14ج) 0.36.241: جمعيات العضويات + ربط كل عضوية بجمعية (كارنيهات فيها تنويع) */
(function () {
  /* 0.36.242: الجمعيات الخيرية بس — مفيش نقابات */
  st.assocs = [{ id: 1, name: 'جمعية الشهداء الخيرية' }];
  const names = ['جمعية الشهداء الخيرية', ''];
  (st.subs || []).forEach((m, i) => { if (!m.deleted) m.assoc = names[i % names.length]; });
})();

/* 14د) 0.36.247: ٨ عضويات ثابتة — صفحة كارنيهات A4 كاملة، ونفس الأرقام كل مرة.
   السبب اللي كان بيخلّي العدد 8/7: البلوك ده كان بيضيف 5 عضويات عشان يكمل 8 (صفحة طباعة كاملة)،
   وكان بيكتب paid في السجل من غير دفعة مسجلة — وctDue بيقرأ الدفعات (pays) مش الحقل،
   فالعضويات الخمسة دي كانت كلها بتتحسب «عليها متبقي»: 2 + 5 = 7.
   من هنا ورايح: العضويات المولّدة بتتمسح وتتعاد من جدول ثابت، وكل واحدة ليها دفعة مسجلة،
   فالنتيجة المقفولة: 8 سارية · 6 مسددة · 2 عليها متبقي · 0 منتهية · إجمالي مستحق 2,200 ج.
   الأرقام دي مكتوبة في REVIEW-NOTES (قسم «بذرة الديمو المقفولة»). */
(function () {
  const types = (st.ctTypes || []).filter(t => !t.deleted);
  if (!types.length) return;
  const pats = (st.patients || []).filter(p => !p.deleted);
  if (pats.length < 8) return;
  const assocNames = ['جمعية الشهداء الخيرية', 'جمعية الرحمة', 'جمعية النور الخيرية', 'جمعية تنمية المجتمع المحلي بالشهداء', ''];
  const start = ds(new Date(new Date(TODAY).getTime() - 30 * 864e5));
  const end = ds(new Date(new Date(TODAY).getTime() + 335 * 864e5));
  /* العضويات المولّدة (id >= 900) ودفعاتها بتتمسح الأول — التكرار يدّي نفس الملف بالظبط */
  st.subs = (st.subs || []).filter(m => +m.id < 900);
  st.pays = (st.pays || []).filter(p => !(p.kind === 'contract' && +p.ct >= 900));
  const base = st.subs.filter(m => !m.deleted).length;
  let payId = Math.max(0, ...(st.pays || []).map(p => +p.id || 0));
  for (let i = base; i < 8; i++) {
    const p = pats[i], t = types[i % types.length], id = 900 + i, price = +t.price || 0;
    st.subs.push({
      id, no: 'MB-' + id, name: p.name, type: +t.id, phone: String(p.phone || ''),
      count: 1, start: start, end: end, status: 'active', paid: price, discUsed: 0, used: [],
      company: 0, patient: +p.id, assoc: assocNames[i % assocNames.length] || '',
      cardNo: 'MB-' + String(new Date(TODAY).getFullYear()) + '-' + String(i + 1).padStart(4, '0'),
      by: 'الإدارة', created: TODAYS
    });
    payId++;
    /* 0.36.251: التاريخ نص يوم (YYYY-MM-DD) مش كائن Date — الكائن كان بيتخزن ISO كامل
       فتقسيم «دفعات اليوم» ماكانش بيشوفه (سبب فرق الـ12,200). */
    st.pays.push({ id: payId, no: 'RCP-' + payId, date: TODAYS, kind: 'contract', ct: id, amt: price,
      method: 'نقدي', note: 'سداد عضوية كامل', user: 'المدير', by: 'أ. محمود سعيد إبراهيم — محاسب' });
  }
  const c = st.cfg || (st.cfg = {});
  if (!c.landline) c.landline = '0237491919';
  if (!c.helpLine) c.helpLine = '16555';
})();

/* 14هـ) 0.36.245: ٨ مستفيدين لدرع النحاس — كارنيهات كاملة للاختبار */
(function () {
  const pats = (st.patients || []).filter(p => !p.deleted).slice(8, 16);
  const assocs = ['جمعية الشهداء الخيرية', 'جمعية الرحمة', 'جمعية النور الخيرية', 'جمعية تنمية المجتمع المحلي بالشهداء', ''];
  st.shieldBen = st.shieldBen || [];
  st.shieldBen = st.shieldBen.filter(b => b.deleted).slice(0, 0);
  pats.forEach((p, i) => {
    st.shieldBen.push({
      id: 800 + i, no: 'DR-' + String(i + 1).padStart(4, '0'),
      /* 0.36.248: رقم الكارنيه بصيغة MB من البذرة — عشان مفيش ترحيل يكتب في البيانات أول فتح */
      cardNo: 'MB-' + String(new Date(TODAY).getFullYear()) + '-' + String(12 + i).padStart(4, '0'),
      patient: +p.id, name: p.name,
      org: assocs[i % assocs.length], level: (i % 3) + 1, joined: TODAY,
      pool: 5000, state: 'active', paid: 0, by: 'الإدارة'
    });
  });
})();

/* 15) كل موعد على دكتور عيادته: مفيش موعد نساء وتوليد على دكتور باطنة */
(function () {
  const byClinic = {};
  (st.doctors || []).forEach(d => { if (d.clinic && !byClinic[d.clinic]) byClinic[d.clinic] = d.id; });
  (st.appts || []).forEach(a => {
    const want = byClinic[a.clinic];
    if (want && +a.doctor !== +want) a.doctor = want;
  });
})();

seedShiftCloses();

const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'server-nahhas', 'package.json'), 'utf8'));
D.ver = String(PKG.version || '0').replace(/-demo$/, '') + '-demo';
const out = 'window.__NH_DEMO_VER="' + D.ver + '";\nwindow.__NH_DEMO_DATA=' + JSON.stringify(D) + ';\n';
/* 0.36.247: أرقام البذرة المقفولة — أي تغيير فيها يبان في الفحص */
const _subsLive = (st.subs || []).filter(m => !m.deleted);
const _ctPrice = m => { const t = (st.ctTypes || []).find(x => +x.id === +m.type); return t ? (+t.price || 0) : 0 };
const _ctPaid = m => (st.pays || []).filter(p => p.kind === 'contract' && +p.ct === +m.id).reduce((a, p) => a + (+p.amt || 0), 0);
const _ctDue = m => Math.max(0, _ctPrice(m) - _ctPaid(m));
const memberships = {
  total: _subsLive.length,
  active: _subsLive.filter(m => m.status !== 'canceled' && String(m.end || '') >= TODAYS).length,
  paid: _subsLive.filter(m => _ctDue(m) <= 0.01).length,
  due: _subsLive.filter(m => _ctDue(m) > 0.01).length,
  expired: _subsLive.filter(m => String(m.end || '') < TODAYS).length,
  totalDue: Math.round(_subsLive.reduce((a, m) => a + _ctDue(m), 0) * 100) / 100
};
/* 0.36.247: بصمة أرقام البذرة — لو اتغيرت من تشغيل لتشغيل يبقى البذرة مش مقفولة */
const _fpNums = {
  memberships, subs: (st.subs || []).length, shareholders: (st.shareholders || []).length,
  rxs: (st.rxs || []).length, orders: (st.orders || []).length, appts: (st.appts || []).length,
  invoices: (st.invoices || []).length, pays: (st.pays || []).length, moves: (st.moves || []).length,
  patients: (st.patients || []).length, items: (st.items || []).length, employees: (st.employees || []).length
};
const fingerprint = crypto.createHash('sha1').update(JSON.stringify(_fpNums)).digest('hex').slice(0, 12);
console.log(JSON.stringify({
  deltaDays, today: TODAYS, fingerprint, memberships, subs: (st.subs || []).length, shareholders: (st.shareholders || []).length,
  shareTotal: (st.shareTx || []).reduce((a, x) => a + (+x.amt || 0), 0), rxs: (st.rxs || []).length,
  orders: (st.orders || []).length, labTests: (st.labTests || []).length, appts: (st.appts || []).length,
  invno: st.cfg.invno, fileno: st.cfg.fileno, audit: st.audit.length, sizeKB: Math.round(out.length / 1024)
}, null, 1));
if (WRITE) { fs.writeFileSync(FILE, out); console.log('written', FILE); }

