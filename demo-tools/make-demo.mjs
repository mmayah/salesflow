/* مولّد بيانات النسخة التجريبية → docs/nahhas/demo-data.js */
import fs from 'node:fs';
import crypto from 'node:crypto';
const HITER = 150000, PASS = 'demo1234';
const mk = (u, name, role, pages, acts) => {
  const salt = crypto.createHash('sha256').update('nh-demo-' + u).digest('hex').slice(0, 16);
  return { u, name, role, salt, hash: crypto.pbkdf2Sync(PASS, salt, HITER, 32, 'sha256').toString('hex'), disabled: false, perm: { pages, acts }, created: 1734300000000 };
};
const day = (o) => { const d = new Date(); d.setDate(d.getDate() + o); return d.toISOString().slice(0, 10); };
const T = day(0);
const users = [
  mk('demo', 'م. محمد النحاس', 'admin', [], []),
  mk('reception', 'أ. هدى مصطفى — استقبال', 'reception', ['today', 'patients', 'invoices', 'queue', 'accounts'], ['patientEdit', 'collect', 'chargeAdd', 'invNew', 'refund']),
  mk('nurse', 'أ. سارة عبد الله — تمريض', 'nurse', ['today', 'inpatient', 'nursing', 'board', 'er', 'patients'], ['vitalAdd', 'medGive', 'noteAdd', 'handover', 'admit']),
  mk('pharmacy', 'د. كريم فؤاد — صيدلي', 'pharmacist', ['today', 'pharmacy', 'stock', 'invoices', 'patients'], ['rxDispense', 'pharmReturn', 'stockEdit']),
  mk('cashier', 'أ. محمود سعيد — محاسب', 'cashier', ['today', 'invoices', 'accounts', 'banks', 'reports', 'patients'], ['collect', 'expense', 'closeDay', 'invNew', 'refund']),
  mk('doctor', 'د. أحمد سامي — باطنة', 'doctor', ['today', 'patients', 'queue', 'orders', 'inpatient'], ['rxNew', 'orderAdd', 'medEdit', 'labResult'])
];
const clinics = [['الباطنة', 9601], ['الأطفال', 9602], ['الجراحة العامة', 9603], ['النساء والتوليد', 9604], ['العظام', 9605], ['الأنف والأذن', 9606], ['الأسنان', 9607], ['القلب', 9608]]
  .map(([n, id]) => ({ id, name: 'عيادة ' + n, deleted: false }));
const fee = { 9601: 250, 9602: 200, 9603: 300, 9604: 300, 9605: 250, 9606: 200, 9607: 150, 9608: 350 };
const doctors = [
  { id: 9611, name: 'د. أحمد سامي', clinic: 9601, fee: 250, from: '09:00', to: '23:00', slot: 20, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 }, { id: 9612, name: 'د. هدى فتحي', clinic: 9602, fee: 200, from: '09:00', to: '21:00', slot: 15, days: [0,1,2,3,4,6], off: [], maxDay: 0 },
  { id: 9613, name: 'د. طارق عبد العال', clinic: 9603, fee: 300, from: '10:00', to: '18:00', slot: 30, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 }, { id: 9614, name: 'د. منى الشريف', clinic: 9604, fee: 300, from: '09:00', to: '22:00', slot: 20, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 },
  { id: 9615, name: 'د. خالد رمضان', clinic: 9605, fee: 250, from: '09:00', to: '23:00', slot: 20, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 }, { id: 9616, name: 'د. ياسمين كامل', clinic: 9608, fee: 350, from: '09:00', to: '20:00', slot: 25, days: [0,1,2,3,4,5], off: [], maxDay: 0 }
].map(d => Object.assign({ deleted: false, from: '09:00', to: '23:00', slot: 20, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 }, d))
 .map(d => Object.assign(d, { spec: ({9611:'باطنة',9612:'أطفال',9613:'جراحة',9614:'نساء وتوليد',9615:'عظام',9616:'قلب'})[d.id] || '' }));
/* 0.36.173: دكاترة تخدير للتجربة (قايمة التخدير بتختار منهم بس) */
doctors.push({ id: 9617, name: 'د. هالة منصور', clinic: 0, fee: 0, spec: 'تخدير', deleted: false, from: '08:00', to: '20:00', slot: 30, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 });
doctors.push({ id: 9618, name: 'د. عمرو شاكر', clinic: 0, fee: 0, spec: 'تخدير', deleted: false, from: '08:00', to: '20:00', slot: 30, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 });
doctors.push({ id: 9619, name: 'د. ماجد عبد الله', clinic: 9603, fee: 350, spec: 'جراحة', deleted: false, from: '10:00', to: '18:00', slot: 30, days: [0,1,2,3,4,5,6], off: [], maxDay: 0 });
const services = [
  [9601, 'كشف باطنة', 'كشف', 250], [9602, 'كشف أطفال', 'كشف', 200], [9603, 'كشف جراحة', 'كشف', 300],
  [9604, 'كشف نساء وتوليد', 'كشف', 300], [9605, 'كشف عظام', 'كشف', 250], [9606, 'كشف أنف وأذن', 'كشف', 200],
  [9607, 'كشف أسنان', 'كشف', 150], [9608, 'كشف قلب', 'كشف', 350],
  [9606, 'استشارة أنف وأذن', 'استشارة', 0],
  [0, 'رسم قلب ECG', 'أشعة', 180], [0, 'أشعة سينية عادية', 'أشعة', 220], [0, 'سونار بطن وحوض', 'أشعة', 400],
  [0, 'صورة دم كاملة CBC', 'تحاليل', 90], [0, 'وظائف كبد وكلى', 'تحاليل', 180], [0, 'سكر صائم', 'تحاليل', 40],
  [0, 'استخراج زائدة دودية', 'عمليات', 9000], [0, 'استئصال مرارة بالمنظار', 'عمليات', 14000],
  [0, 'جلسة تنفس بخار', 'إجراءات', 75], [0, 'تضميد جرح', 'إجراءات', 60],
  [0, 'يوم إقامة — غرفة فردية', 'إقامة', 800], [0, 'يوم إقامة — عناية مركزة', 'إقامة', 1800]
].map(([clinic, name, cat, price], i) => ({ id: 9651 + i, name, cat, price, clinic, cc: 0, deleted: false }));
const departments = [{ id: 9621, name: 'الداخلي' }, { id: 9622, name: 'العناية المركزة' }];
const roomTypes = [{ id: 9635, name: 'فردية', price: 800, active: 1 }, { id: 9636, name: 'عناية مركزة', price: 1800, active: 1 }];
const beds = [{ id: 9631, name: 'A-101', dept: 9621, type: 9635 }, { id: 9632, name: 'A-102', dept: 9621, type: 9635 }, { id: 9633, name: 'A-103', dept: 9621, type: 9635 }, { id: 9634, name: 'ICU-1', dept: 9622, type: 9636 }, { id: 9637, name: 'ICU-2', dept: 9622, type: 9636 }];
const ors = [{ id: 9641, name: 'غرفة عمليات 1' }, { id: 9642, name: 'غرفة عمليات 2' }];
const NAMES = ['محمد أحمد عبد الرحمن', 'سلمى إبراهيم حسن', 'عبد الرحمن فتحي السيد', 'هدى مصطفى كامل', 'أحمد جمال الدين', 'فاطمة علي محمد', 'محمود سعيد إبراهيم', 'نورا عبد الحميد', 'كريم أشرف توفيق', 'إيمان صلاح الدين', 'يوسف رمضان محمد', 'منى إبراهيم عوض', 'خالد عبد العزيز', 'سارة مجدي فؤاد', 'حسين علي زكي', 'أمينة محمد الشريف', 'عمرو حسن الطنطاوي', 'دينا ياسر عبد الله', 'طارق سمير فهمي', 'ريهام عادل نصر', 'أيمن صبري محمود', 'شيماء أحمد راغب', 'وليد إبراهيم منصور', 'بسمة كمال الدين', 'مصطفى عبد الفتاح', 'هبة الله سامي', 'سيد عبد الهادي', 'مريم يوسف حنا', 'علاء الدين مصطفى', 'نادية فتحي عبد ربه', 'إسلام جابر عثمان', 'صفاء رجب محمد', 'رامي ناصر الدين', 'آية خالد سليم', 'زياد مختار عطية', 'غادة شعبان مرسي', 'عصام الدين حسن', 'لمياء فؤاد بطرس', 'شريف مدحت أنيس', 'مروة صابر عبد الغني'];
const GOVS = ['المنوفية', 'الغربية', 'القليوبية', 'الدقهلية', 'كفر الشيخ', 'البحيرة'];
const MARKAZ = ['الشهداء', 'شبين الكوم', 'منوف', 'أشمون', 'قويسنا', 'الباجور'];
const BLOOD = ['A+', 'O+', 'B+', 'AB+', 'O-', 'A-'];
const CLS = [9601, 9602, 9603, 9604, 9605, 9606, 9607, 9608];
const SVC = { 9601: 'كشف باطنة', 9602: 'كشف أطفال', 9603: 'كشف جراحة', 9604: 'كشف نساء وتوليد', 9605: 'كشف عظام', 9606: 'كشف أنف وأذن', 9607: 'كشف أسنان', 9608: 'كشف قلب' };
const DOC = { 9601: 9611, 9602: 9612, 9603: 9613, 9604: 9614, 9605: 9615, 9608: 9616 };
const patients = NAMES.map((nm, i) => ({
  id: 940001 + i, no: String(5001 + i), name: nm, phone: '010' + String(10000000 + i * 137).slice(0, 8),
  nid: '2' + String(880101 + i) + String(12345 + i), sex: i % 3 === 0 ? 'أنثى' : 'ذكر',
  birth: (1965 + (i % 35)) + '-0' + (1 + (i % 9)) + '-1' + (i % 9),
  gov: GOVS[i % GOVS.length], markaz: MARKAZ[i % MARKAZ.length], blood: BLOOD[i % BLOOD.length],
  marital: i % 4 === 0 ? 'أعزب' : 'متزوج', nation: 'مصري', docs: [], notes: '', created: T
}));
const appts = [], invoices = [], pays = [], prepays = [], charges = [], admissions = [], surgeries = [], rxs = [], returns = [], expenses = [];
let aid = 950001, vid = 970001, payId = 990001, ppId = 992001, chgId = 975001, admId = 973001, surId = 977001, rxId = 974001, expId = 978001;
patients.forEach((p, i) => {
  const cl = CLS[i % CLS.length];
  appts.push({ id: aid++, patient: p.id, clinic: cl, doctor: DOC[cl] || 0, date: day(-(1 + (i % 7))), time: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00'][i % 7], no: i + 1, fee: fee[cl], status: i % 5 === 0 ? 'cancelled' : 'done', doneAt: '10:15' });
});
patients.slice(0, 10).forEach((p, i) => {
  const cl = CLS[i % 3];
  appts.push({ id: aid++, patient: p.id, clinic: cl, doctor: DOC[cl] || 0, date: T, time: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30'][i], no: i + 1, fee: fee[cl], status: i < 3 ? 'done' : (i < 6 ? 'called' : 'waiting'), doneAt: i < 3 ? '09:40' : '' });
});
patients.forEach((p, i) => {
  const cl = CLS[i % CLS.length], f = fee[cl];
  const items = [{ name: SVC[cl], price: f, qty: 1, charge: 0 }];
  if (i % 4 === 0) items.push({ name: 'صورة دم كاملة CBC', price: 90, qty: 1, charge: 0 });
  const total = items.reduce((t, x) => t + x.price * x.qty, 0), mode = i % 3;
  const paid = mode === 0 ? total : (mode === 1 ? Math.round(total / 2) : 0);
  const v = { id: vid++, no: String(vid - 970001), patient: p.id, date: day(-(1 + (i % 7))), clinic: cl, items, disc: 0, paid: 0, payer: 'cash', payerName: '', notes: '', by: 'أ. هدى مصطفى — استقبال', created: Date.now() - i * 3600e3 };
  invoices.push(v);
  if (paid > 0) pays.push({ id: payId++, no: 'RCP-' + (payId - 990000), invoice: v.id, amt: paid, date: v.date, at: '10:20', method: i % 5 === 0 ? 'bank' : 'cash', by: 'أ. هدى مصطفى — استقبال' });
});
/* فواتير وتحصيلات النهارده — عشان داشبورد اليوم يبقى فيه حركة */
patients.slice(10, 17).forEach((p, i) => {
  const cl = CLS[i % 3], f = fee[cl];
  const items = [{ name: SVC[cl], price: f, qty: 1, charge: 0 }];
  if (i % 2 === 0) items.push({ name: 'صورة دم كاملة CBC', price: 90, qty: 1, charge: 0 });
  const total = items.reduce((t, x) => t + x.price * x.qty, 0);
  const paid = i < 4 ? total : (i < 6 ? Math.round(total / 2) : 0);
  const v = { id: vid++, no: String(vid - 970001), patient: p.id, date: T, clinic: cl, items, disc: 0, paid: 0, payer: 'cash', payerName: '', notes: '', by: 'أ. هدى مصطفى — استقبال', created: Date.now() - i * 600e3 };
  invoices.push(v);
  if (paid > 0) pays.push({ id: payId++, no: 'RCP-' + (payId - 990000), invoice: v.id, amt: paid, date: T, at: ['09:20', '09:45', '10:10', '10:40', '11:05', '11:30'][i] || '11:30', method: i % 3 === 0 ? 'bank' : 'cash', by: 'أ. هدى مصطفى — استقبال' });
});
/* الدفعة المقدمة بتتخصص على فاتورة غير مدفوعة (FIFO) */
const unpaidInv = invoices[2];
prepays.push({ id: ppId++, no: 'PP-' + ppId, patient: unpaidInv.patient, amt: 2000, date: day(-6), method: 'cash', note: 'مقدم حجز عملية', by: 'أ. هدى مصطفى — استقبال', at: '11:05', uses: [{ date: day(-5), at: '11:20', amt: 300, ref: 'فاتورة ' + unpaidInv.no }] });
unpaidInv.ppUse = 300;
prepays.push({ id: ppId++, no: 'PP-' + ppId, patient: patients[7].id, amt: 1000, date: day(-2), method: 'bank', note: 'دفعة مقدمة — متابعة حمل', by: 'أ. هدى مصطفى — استقبال', at: '12:30', uses: [] });
/* الخدمات اللي اتحمّلت على فواتير موجودة بتتربط بالفاتورة (مش تتحسب مرتين كـ«غير مفوترة») */
const _invOf = (pid) => (invoices.find(v => +v.patient === +pid) || {}).id || 0;
charges.push({ id: chgId++, patient: patients[0].id, date: T, kind: 'كشف', desc: 'كشف باطنة', qty: 1, price: 250, net: 250, invId: _invOf(patients[0].id), notes: '', by: 'أ. هدى مصطفى — استقبال' });
charges.push({ id: chgId++, patient: patients[1].id, date: T, kind: 'خدمة', desc: 'استشارة باطنة', qty: 1, price: 180, net: 180, invId: _invOf(patients[1].id), notes: 'اتفاق خاص', by: 'أ. هدى مصطفى — استقبال', priceEdit: { from: 200, to: 180, by: 'أ. هدى مصطفى — استقبال', at: '10:20', date: T, why: 'اتفاق مع المريض', svc: 9651 } });
/* خدمة واحدة بس تفضل «غير مفوترة» كنموذج للفوترة اليدوية */
charges.push({ id: chgId++, patient: patients[2].id, date: T, kind: 'خدمة', desc: 'جلسة تنفس بخار', qty: 2, price: 75, net: 150, invId: 0, notes: '', by: 'أ. هدى مصطفى — استقبال' });
admissions.push({ id: admId++, patient: patients[4].id, bed: 9631, dept: 9621, doctor: 'د. أحمد سامي', dateIn: day(-2), status: 'active', dx: 'التهاب رئوي حاد', outNote: '' });
admissions.push({ id: admId++, patient: patients[5].id, bed: 9634, dept: 9622, doctor: 'د. أحمد سامي', dateIn: day(-1), status: 'active', dx: 'متابعة بعد عملية', outNote: '' });
admissions.push({ id: admId++, patient: patients[6].id, bed: 9632, dept: 9621, doctor: 'د. طارق عبد العال', dateIn: day(-9), dateOut: day(-4), status: 'discharged', dx: 'استئصال زائدة دودية', outNote: 'مضاد حيوي ٥ أيام + متابعة بعد أسبوع', nights: 5 });
const admInv = { id: vid++, no: String(vid - 970001), patient: patients[6].id, date: day(-4), clinic: 0, items: [{ name: 'استخراج زائدة دودية', price: 9000, qty: 1, charge: 0 }, { name: 'يوم إقامة — غرفة فردية', price: 800, qty: 5, charge: 0 }], disc: 500, paid: 0, payer: 'cash', payerName: '', notes: 'تنويم', by: 'أ. محمود سعيد — محاسب', created: Date.now() - 4 * 86400e3 };
invoices.push(admInv);
pays.push({ id: payId++, no: 'RCP-' + (payId - 990000), invoice: admInv.id, amt: 8000, date: day(-4), at: '16:40', method: 'cash', by: 'أ. محمود سعيد — محاسب' });
surgeries.push({ id: surId++, patient: patients[8].id, date: T, time: '14:00', procedure: 'استئصال مرارة بالمنظار', surgeon: 'د. طارق عبد العال', anesth: 'د. سمير جرجس', or: 9641, price: 14000, status: 'scheduled', notes: 'صائم من ٦ صباحًا' });
rxs.push({ id: rxId++, no: 'RX-1001', patient: patients[4].id, date: day(-1), status: 'dispensed', dx: 'التهاب رئوي حاد', doctor: 'د. أحمد سامي', items: [{ name: 'أوجمنتين ١ جم', qty: 14, dose: 'قرص كل ١٢ ساعة', price: 120 }, { name: 'بانادول ٥٠٠', qty: 20, dose: 'قرص عند اللزوم', price: 40 }], lines: [{ drug: 'أوجمنتين ١ جم ١٤ قرص', qty: 14, dose: 'قرص كل ١٢ ساعة', freq: 'مرتين يوميًا', item: 9804, price: 120 }, { drug: 'بانادول ٥٠٠ مجم', qty: 20, dose: 'قرص عند اللزوم', freq: 'حسب الحاجة', item: 9805, price: 40 }], dispensed: true });
rxs.push({ id: rxId++, no: 'RX-1002', patient: patients[9].id, date: T, status: 'new', dx: 'التهاب شعبي', doctor: 'د. أحمد سامي', items: [{ name: 'زيثروماكس ٥٠٠', qty: 3, dose: 'قرص يوميًا', price: 95 }], lines: [{ drug: 'زيثروماكس ٥٠٠ مجم', qty: 3, dose: 'قرص يوميًا', freq: 'مرة يوميًا', item: 9806, price: 95 }, { drug: 'بانادول ٥٠٠ مجم', qty: 10, dose: 'قرص', freq: '٣ مرات', item: 9805, price: 40 }] });
rxs.push({ id: rxId++, no: 'RX-1003', patient: patients[1].id, date: T, status: 'new', dx: 'نزلة معوية', doctor: 'د. هدى فتحي', items: [{ name: 'فلاجيل ٥٠٠', qty: 10, dose: 'قرص كل ٨ ساعات', price: 55 }], lines: [{ drug: 'كانيولا ٢٢', qty: 2, dose: '—', freq: 'مرة', item: 9808, price: 130 }] });
returns.push({ id: 979001, patient: patients[11].id, date: day(-3), amt: 150, reason: 'إرجاع أمبولات غير مستخدمة', items: [{ name: 'أمبولات محلول ملح', qty: 2 }], by: 'د. كريم فؤاد — صيدلي' });
[['مستلزمات طبية — قفازات وشاش', 4200, 'مستلزمات'], ['فاتورة كهرباء نوفمبر', 8600, 'مرافق'], ['صيانة جهاز أشعة', 3500, 'صيانة'], ['أدوية من مخزن الجملة', 12500, 'أدوية'], ['مياه معدنية وشاي للاستراحة', 950, 'نثريات'], ['ديزل مولد الكهرباء', 2400, 'مرافق'], ['نظافة وتعقيم — شركة', 3100, 'خدمات'], ['أحبار وورق طباعة', 1750, 'إدارية'], ['بدل مواصلات تمريض', 2200, 'موظفين'], ['إصلاح تكييف العيادات', 1900, 'صيانة'], ['مستلزمات معمل', 5300, 'مستلزمات'], ['دعاية وافتتاح', 4000, 'تسويق']]
  .forEach(([t, amt, cat], i) => expenses.push({ id: expId++, t, amt, cat, date: day(i === 4 ? 0 : -(1 + (i % 8))), by: 'أ. محمود سعيد — محاسب', payWay: i % 3 === 0 ? 'bank' : 'cash', approved: true, note: '' }));
const items = [
  [9801, 'أمبولات محلول ملح ٠٫٩٪ ٥٠٠ مل', 'علبة', 100, 150, 40, 10, '6221031400011'], [9802, 'شاش طبي معقم ١٠ سم', 'لفة', 30, 45, 120, 20, '6221031400028'],
  [9803, 'قفازات لاتكس مقاس M', 'علبة', 120, 170, 25, 8, '6221031400035'], [9804, 'أوجمنتين ١ جم ١٤ قرص', 'علبة', 95, 120, 60, 15, '6221031400042'],
  [9805, 'بانادول ٥٠٠ مجم', 'شريط', 25, 40, 200, 40, '6221031400059'], [9806, 'زيثروماكس ٥٠٠ مجم', 'علبة', 70, 95, 30, 10, '6221031400066'],
  [9807, 'سرنجة ٥ مل', 'علبة', 60, 90, 45, 10, '6221031400073'], [9808, 'كانيولا ٢٢', 'علبة', 80, 130, 18, 5, '6221031400080'],
  [9809, 'كحول إيثيلي ٧٠٪', 'زجاجة', 35, 55, 6, 12, '6221031400097'], [9810, 'مطهر كلورهيكسيدين', 'زجاجة', 55, 85, 22, 6, '6221031400103']
].map(([id, name, unit, buy, sell, qty, min, bar]) => ({ id, name, unit, buy, sell, qty, min, pack: unit, bar }));
const moves = items.slice(0, 8).map((it, i) => ({ id: 981101 + i, item: it.id, type: 'in', qty: it.qty, cost: it.buy, date: day(-(10 - i)), exp: day(120 + i), why: 'استلام من المورد', qtyAfter: it.qty }));
moves.push({ id: 981109, item: 9805, type: 'out', qty: 12, cost: 25, date: day(-1), why: 'صرف روشتة RX-1001', qtyAfter: 200 });
/* 0.36.158: موظفين للديمو — المرتبات/الحضور/الورديات/لوحة الشرف/الشات تشتغل */
departments.push({ id: 9623, name: 'الإدارة' }, { id: 9624, name: 'التمريض' }, { id: 9625, name: 'الصيدلية' },
  { id: 9626, name: 'المختبر والأشعة' }, { id: 9627, name: 'الحسابات' }, { id: 9628, name: 'الاستقبال' });
const EMP_DEF = [
  ['د. أحمد سامي', 'طبيب باطنة', 9621, 18000, 2000], ['د. هدى فتحي', 'طبيب أطفال', 9621, 17000, 1500],
  ['أ. سارة عبد الله', 'ممرض أول', 9624, 6500, 750], ['أ. منى صابر', 'ممرضة', 9624, 5200, 500],
  ['أ. هدى مصطفى', 'موظف استقبال', 9628, 5500, 500], ['أ. محمود سعيد', 'محاسب', 9627, 8000, 800],
  ['د. كريم فؤاد', 'صيدلي', 9625, 9000, 900], ['أ. رامي ناصر', 'فني أشعة', 9626, 6000, 600],
  ['أ. سيد عبد الهادي', 'سائق إسعاف', 9623, 4800, 400], ['م. محمد النحاس', 'مدير النظام', 9623, 25000, 3000]
];
const employees = EMP_DEF.map(([name, job, dept, salary, allow], i) => ({
  id: 9871 + i, active: true, name, job, dept, salary, allow, unit: 0, mgr: 0, leaveBal: 21,
  phone: '011' + String(20000000 + i * 137).slice(0, 8), hired: day(-(400 + i * 30)), notes: '',
  code: 'EMP-' + String(101 + i), attPin: String(7001 + i), by: 'م. محمد النحاس'
}));
const att = [], shiftAssign = [];
let attId = 995001, saId = 996001;
for (let d = 1; d <= 15; d++) {
  employees.forEach((e, i) => {
    const dt = day(-d);
    const late = (i + d) % 7 === 0 ? 12 : 0;
    att.push({ id: attId++, emp: e.id, date: dt, in: late ? '08:' + String(12).padStart(2, '0') : '08:0' + (i % 5),
      out: '16:0' + (i % 6), late, ot: (i % 4 === 0) ? 2 : 0, early: 0, punches: [], status: 'present', src: 'device', by: 'جهاز البصمة' });
  });
}
employees.forEach((e, i) => { for (let d = 0; d < 5; d++) shiftAssign.push({ id: saId++, emp: e.id, date: day(d), shift: 9861 + (i % 3), dept: e.dept, by: 'م. محمد النحاس' }); });

/* 0.36.178: ديمو الموردين — بيانات كاملة + أصناف + فواتير + مدفوعات + مستحق غير صفري */
const suppliers = [
  { id: 9841, name: 'شركة النيل للمستلزمات الطبية', kind: 'مستلزمات طبية', phone: '01001234567', address: 'القاهرة — العتبة — شارع الأزهر', addr: 'القاهرة — العتبة',
    taxNo: '214-587-963', crNo: '15432', termsDays: 30, termsType: 'days', currency: 'EGP', creditLimit: 50000, openBal: 0, deleted: false },
  { id: 9842, name: 'مخازن الشفاء للأدوية', kind: 'أدوية', phone: '01109876543', address: 'طنطا — شارع البحر — أمام المستشفى العام', addr: 'طنطا — شارع البحر',
    taxNo: '301-774-215', crNo: '27891', termsDays: 45, termsType: 'days', currency: 'EGP', creditLimit: 80000, openBal: 0, deleted: false },
  { id: 9843, name: 'المصرية لأجهزة الأشعة', kind: 'أجهزة', phone: '01223456789', address: 'الجيزة — الدقي — شارع التحرير', addr: 'الجيزة — الدقي',
    taxNo: '188-632-447', crNo: '9021', termsDays: 60, termsType: 'days', currency: 'EGP', creditLimit: 200000, openBal: 0, deleted: false },
  { id: 9844, name: 'أبو السعود للأدوية', kind: 'أدوية', phone: '01098765432', address: 'شبين الكوم — شارع جمال عبد الناصر', addr: 'شبين الكوم',
    taxNo: '255-410-886', crNo: '33445', termsDays: 30, termsType: 'days', currency: 'EGP', creditLimit: 60000, openBal: 0, deleted: false },
  { id: 9845, name: 'شركة النظافة والتعقيم', kind: 'خدمات', phone: '01555667788', address: 'الشهداء — المنوفية — شارع المركز الصحي', addr: 'الشهداء — المنوفية',
    taxNo: '412-908-337', crNo: '41200', termsDays: 15, termsType: 'days', currency: 'EGP', creditLimit: 20000, openBal: 0, deleted: false },
  { id: 9846, name: 'مؤسسة الدلتا للمستلزمات', kind: 'مستلزمات طبية', phone: '01066554433', address: 'المنصورة — شارع الجيش', addr: 'المنصورة',
    taxNo: '377-125-604', crNo: '55112', termsDays: 30, termsType: 'days', currency: 'EGP', creditLimit: 45000, openBal: 0, deleted: false }
];
/* أصناف المستلزمات — نفس الصنف عند أكتر من مورد بأسعار مختلفة (للمقارنة وتنبيه فرق السعر) */
const supItems = [
  { id: 9871, name: 'سرنجات 5 سم — علبة 100', unit: 'علبة', buy: 85, sell: 120, min: 10, cat: 'مستلزمات' },
  { id: 9872, name: 'قفازات طبية لاتكس — علبة 100', unit: 'علبة', buy: 145, sell: 200, min: 12, cat: 'مستلزمات' },
  { id: 9873, name: 'شاش طبي 10×10 — باكو 50', unit: 'باكو', buy: 60, sell: 90, min: 15, cat: 'مستلزمات' },
  { id: 9874, name: 'محلول ملح 0.9% 500 مل', unit: 'زجاجة', buy: 18, sell: 28, min: 40, cat: 'مستلزمات' },
  { id: 9875, name: 'كحول إيثيلي 70% لتر', unit: 'لتر', buy: 55, sell: 80, min: 20, cat: 'مستلزمات' },
  { id: 9876, name: 'باراسيتامول 500 مجم — شريط', unit: 'شريط', buy: 6, sell: 10, min: 100, cat: 'أدوية' },
  { id: 9877, name: 'أموكسيسيلين 500 مجم — كبسولة', unit: 'شريط', buy: 22, sell: 35, min: 60, cat: 'أدوية' },
  { id: 9878, name: 'محلول تعقيم أسطح 5 لتر', unit: 'جالون', buy: 175, sell: 240, min: 8, cat: 'خدمات' }
];
supItems.forEach(it => { it.qty = 0; it.deleted = false; it.barcode = ''; it.code = String(it.id); it.sellDisc = 0; });
/* فواتير شراء: ٢–٣ لكل مورد + مدفوعات جزئية عشان يفضل مستحق */
const demoPurInv = [], demoExpenses = [];
let pvId = 9881, pvExpId = 9891;
const PUR = [
  { sup: 9841, date: -32, invNo: 'NIL-4471', lines: [[9871, 40, 85], [9872, 30, 145], [9873, 50, 60]], pay: 5000 },
  { sup: 9841, date: -12, invNo: 'NIL-4519', lines: [[9874, 120, 18], [9875, 40, 55]], pay: 1500 },
  { sup: 9842, date: -26, invNo: 'SHF-2210', lines: [[9876, 400, 6], [9877, 150, 22]], pay: 3000 },
  { sup: 9842, date: -9, invNo: 'SHF-2288', lines: [[9876, 600, 5.75], [9874, 80, 19]], pay: 2000 },
  { sup: 9843, date: -20, invNo: 'EGY-7781', lines: [[9878, 12, 175]], pay: 1000 },
  { sup: 9844, date: -15, invNo: 'ABS-3390', lines: [[9877, 200, 20.5], [9876, 300, 5.9]], pay: 2500 },
  { sup: 9845, date: -6, invNo: 'NZD-1180', lines: [[9875, 60, 58], [9878, 10, 180]], pay: 1200 },
  { sup: 9846, date: -4, invNo: 'DLT-6620', lines: [[9872, 25, 132], [9873, 40, 55], [9871, 30, 79]], pay: 2000 }
];
PUR.forEach((p, i) => {
  const lines = p.lines.map(([item, qty, buy]) => {
    const it = supItems.find(x => x.id === item) || {};
    return { item, name: it.name || '', qty, buy, sell: it.sell || 0, sellDisc: 0, sellNet: it.sell || 0, net: qty * buy, exp: '', batch: '' };
  });
  const total = lines.reduce((t, l) => t + l.net, 0);
  demoPurInv.push({ id: pvId, no: String(pvId), supplier: p.sup, invNo: p.invNo,
    date: day(p.date), recvDate: day(p.date), poId: 0, discPct: 0, notes: '', lines, total: Math.round(total * 100) / 100,
    by: 'أ. هدى مصطفى — استقبال', created: Date.now() - i * 86400e3, canceled: false });
  lines.forEach(l => { const it = supItems.find(x => x.id === l.item); if (it) { it.qty += l.qty; it.buy = l.buy; it.lastBuy = l.buy; } });
  if (p.pay > 0) {
    demoExpenses.push({ id: pvExpId, date: day(p.date + 2), at: '11:30', t: 'سداد لمورد — ' + (suppliers.find(s => s.id === p.sup) || {}).name,
      amt: p.pay, src: 'supplierPay', ref: p.sup, adv: 0, cat: 'مشتريات', cc: 0, by: 'أ. هدى مصطفى — استقبال' });
    pvExpId++;
  }
  pvId++;
});
const shifts = [{ id: 9861, name: 'صباحي', from: '08:00', to: '16:00' }, { id: 9862, name: 'مسائي', from: '16:00', to: '00:00' }, { id: 9863, name: 'ليلي', from: '00:00', to: '08:00' }];
const payers = [
  { id: 9851, name: 'شركة الدلتا للأدوية', code: 'DLT', kind: 'شركة', phone: '01000112233', disc: 10, cover: 10, tariff: [], deleted: false },
  { id: 9852, name: 'نقابة المهندسين — تعاقد', code: 'ENG', kind: 'نقابة', phone: '01000223344', disc: 15, cover: 15, tariff: [], deleted: false }
];
/* 0.36.163: مرضى تابعين لجهات دفع — عشان فواتير الشركات/التأمين تتجرب */
[0, 4, 9].forEach(i => { if (patients[i]) patients[i].payerId = 9851 });
[2, 6].forEach(i => { if (patients[i]) patients[i].payerId = 9852 });
const banks = [
  { id: 1, name: 'الخزينة الرئيسية', kind: 'cash', opening: 150000, active: 1 },
  { id: 2, name: 'بنك مصر — حساب المستشفى', kind: 'bank', opening: 300000, active: 1 }
];
/* 0.36.179: أصول بأنواع وكميات + حصر أصول */
const demoAssets = [
  { id: 9911, code: 'AST-001', name: 'جهاز أشعة سينية ديجيتال', type: 'أجهزة طبية', qty: 1, cost: 850000, date: day(-420), life: 10, dept: 'الأشعة' },
  { id: 9912, code: 'AST-002', name: 'جهاز سونار 4D', type: 'أجهزة طبية', qty: 2, cost: 320000, date: day(-360), life: 8, dept: 'النساء والتوليد' },
  { id: 9913, code: 'AST-003', name: 'سرير مستشفى كهربائي', type: 'سراير', qty: 24, cost: 18500, date: day(-300), life: 12, dept: 'الداخلي' },
  { id: 9914, code: 'AST-004', name: 'كرسي أسنان + وحدة', type: 'أجهزة طبية', qty: 2, cost: 145000, date: day(-280), life: 10, dept: 'الأسنان' },
  { id: 9915, code: 'AST-005', name: 'مكتب استقبال + كراسي انتظار', type: 'أثاث', qty: 6, cost: 9500, date: day(-260), life: 15, dept: 'الاستقبال' },
  { id: 9916, code: 'AST-006', name: 'جهاز تعقيم أوتوكليف', type: 'أجهزة طبية', qty: 2, cost: 95000, date: day(-240), life: 8, dept: 'التعقيم' },
  { id: 9917, code: 'AST-007', name: 'مولد كهرباء احتياطي 100 ك.ف.أ', type: 'تجهيزات', qty: 1, cost: 420000, date: day(-400), life: 15, dept: 'الصيانة' },
  { id: 9918, code: 'AST-008', name: 'سيارة إسعاف مجهزة', type: 'سيارات', qty: 1, cost: 950000, date: day(-330), life: 10, dept: 'الإسعاف' },
  { id: 9919, code: 'AST-009', name: 'تكييف مركزي — وحدات', type: 'أجهزة غير طبية', qty: 12, cost: 22000, date: day(-350), life: 12, dept: 'الصيانة' },
  { id: 9920, code: 'AST-010', name: 'أجهزة معمل (عدّاد دم + كيمياء)', type: 'أجهزة طبية', qty: 3, cost: 210000, date: day(-310), life: 8, dept: 'المعمل' }
];
const demoAssetCounts = [{ id: 9921, date: day(-5), at: '12:30', by: 'م. محمد النحاس',
  rows: demoAssets.map(a => ({ asset: a.id, name: a.name, type: a.type, booked: a.qty, found: a.id === 9913 ? a.qty - 1 : (a.id === 9915 ? a.qty + 1 : a.qty),
    diff: a.id === 9913 ? -1 : (a.id === 9915 ? 1 : 0) })), up: 1, dn: 1 }];
const state = {
  patients, clinics, doctors, services, departments, roomTypes, beds, ors, appts, invoices, pays, prepays,
  charges, admissions, surgeries, rxs, returns, refunds: [], expenses: expenses.concat(demoExpenses),
  items: items.concat(supItems), moves, suppliers, shifts, payers, banks, purInv: demoPurInv, supPays: [],
  employees, att, shiftAssign, assets: demoAssets, assetCounts: demoAssetCounts,
  cfg: { name: 'مستشفى النحاس التخصصي', address: 'الشهداء — المنوفية — شارع المركز الصحي، بجوار الإدارة الصحية', phone: '01023909945', landline: '048-2345678', cr: '12345', tax: '300-123-456', footer: 'نسخة تجريبية — بيانات وهمية للتدريب فقط', invno: vid - 970001 + 1 }
};
const out = { pass: PASS, state, users, session: 'demo' };
const _ver = JSON.parse(fs.readFileSync('/tmp/repo/docs/nahhas/version.json', 'utf8')).ver;
fs.writeFileSync('/tmp/repo/docs/nahhas/demo-data.js', '/* بيانات النسخة التجريبية — مولدة آليًا (لا تُعدّل يدويًا) */\nwindow.__NH_DEMO_VER=' + JSON.stringify(_ver) + ';\nwindow.__NH_DEMO_DATA=' + JSON.stringify(out) + ';\n');
console.log('OK', (JSON.stringify(out).length / 1024).toFixed(0) + 'KB', 'patients', patients.length, 'appts', appts.length, 'invoices', invoices.length, 'pays', pays.length, 'exp', expenses.length);
