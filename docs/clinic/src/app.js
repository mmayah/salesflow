/* ============================================================
   نظام إدارة العيادة — Clinic Management (offline-first, Arabic RTL)
   ============================================================ */
(function () {
'use strict';

/* ---------------- helpers ---------------- */
const q = (s, r = document) => r.querySelector(s);
const qa = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => (p || 'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad2 = n => String(n).padStart(2, '0');
const dateKey = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const nowISO = () => new Date().toISOString();
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function fmtDay(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return iso;
  return AR_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}
function fmtDayShort(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return iso;
  return d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}
function fmtTime(t) {
  if (!t) return '';
  const p = String(t).split(':').map(Number);
  const ap = p[0] < 12 ? 'ص' : 'م';
  const h = p[0] % 12 || 12;
  return h + ':' + pad2(p[1] || 0) + ' ' + ap;
}
const num = v => Number(v || 0);
const money = n => num(n).toLocaleString('en-US') + ' ' + db.settings.currency;
const ageFrom = y => (y ? (new Date().getFullYear() - Number(y)) : '');

/* ---------------- reference data ---------------- */
const SPECIALTIES = (typeof DRUGS_DB !== 'undefined' && Array.isArray(DRUGS_DB))
  ? Array.from(new Set(DRUGS_DB.map(d => d[2])))
  : ['عام', 'عظام', 'باطنة', 'أطفال', 'قلب', 'جلدية', 'أنف وأذن', 'عيون', 'أسنان', 'نساء وتوليد', 'مسالك', 'جهاز هضمي', 'صدر', 'نفسية', 'مخ وأعصاب'];
const FORMS = ['قرص', 'كبسولة', 'شراب', 'قطرة', 'مرهم', 'كريم', 'أمبولة', 'فيال', 'لبوس', 'بخاخ', 'فوار', 'غسول'];
const DOSES = {
  'قرص': ['نصف قرص', 'قرص', 'قرصين', '3 أقراص'],
  'كبسولة': ['كبسولة', 'كبسولتين', '3 كبسولات'],
  'شراب': ['2.5 مل', '5 مل', '7.5 مل', '10 مل', '15 مل'],
  'قطرة': ['قطرة', 'قطرتين', '3 قطرات'],
  'مرهم': ['طبقة رقيقة', 'دهان موضعي'],
  'كريم': ['طبقة رقيقة', 'دهان موضعي'],
  'أمبولة': ['أمبولة', '2 أمبولة', 'أمبولة ونصف'],
  'فيال': ['فيال', 'نصف فيال', '2 فيال'],
  'لبوس': ['لبوسة', 'لبوستين'],
  'بخاخ': ['بخة', 'بختين'],
  'فوار': ['كيس', 'نصف كيس'],
  'غسول': ['مرة', 'مرتين']
};
const FREQS = ['مرة يوميًا', 'مرتين يوميًا', '3 مرات يوميًا', '4 مرات يوميًا', 'كل 6 ساعات', 'كل 8 ساعات', 'كل 12 ساعة', 'قبل النوم', 'عند اللزوم', 'كل أسبوع'];
const DURS = ['3 أيام', '5 أيام', '7 أيام', '10 أيام', '14 يوم', '21 يوم', 'شهر', '3 شهور', 'مستمر'];
const ROUTES = ['عن طريق الفم', 'عضل', 'وريد', 'تحت الجلد', 'موضعي', 'قطرة عين', 'قطرة أنف', 'قطرة أذن', 'لبوس شرجي', 'استنشاق', 'فم بالفم'];

const SEED_DRUGS = [
  ['باراسيتامول 500 مجم', 'قرص', 'عام', 'قرص', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['باراسيتامول شراب 120 مجم/5 مل', 'شراب', 'أطفال', '5 مل', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['بروفين 400 مجم', 'قرص', 'عام', 'قرص', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['بروفين شراب 100 مجم/5 مل', 'شراب', 'أطفال', '5 مل', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['ديكلوفيناك 50 مجم', 'قرص', 'عظام', 'قرص', 'مرتين يوميًا', '7 أيام', 'عن طريق الفم'],
  ['ديكلوفيناك أمبول 75 مجم', 'أمبولة', 'عظام', 'أمبولة', 'مرة يوميًا', '3 أيام', 'عضل'],
  ['فولتارين جل', 'كريم', 'عظام', 'دهان موضعي', '3 مرات يوميًا', '10 أيام', 'موضعي'],
  ['أموكسيسيلين 500 مجم', 'كبسولة', 'عام', 'كبسولة', '3 مرات يوميًا', '7 أيام', 'عن طريق الفم'],
  ['أوجمنتين 1 جم', 'قرص', 'عام', 'قرص', 'مرتين يوميًا', '7 أيام', 'عن طريق الفم'],
  ['أزيثرومايسين 500 مجم', 'قرص', 'عام', 'قرص', 'مرة يوميًا', '5 أيام', 'عن طريق الفم'],
  ['سيفيكسيم 400 مجم', 'كبسولة', 'عام', 'كبسولة', 'مرة يوميًا', '7 أيام', 'عن طريق الفم'],
  ['سيبروفلوكساسين 500 مجم', 'قرص', 'مسالك', 'قرص', 'مرتين يوميًا', '7 أيام', 'عن طريق الفم'],
  ['فلاجيل 500 مجم', 'قرص', 'جهاز هضمي', 'قرص', '3 مرات يوميًا', '7 أيام', 'عن طريق الفم'],
  ['أوميبرازول 20 مجم', 'كبسولة', 'جهاز هضمي', 'كبسولة', 'مرة يوميًا', '14 يوم', 'عن طريق الفم'],
  ['نيكسيوم 40 مجم', 'قرص', 'جهاز هضمي', 'قرص', 'مرة يوميًا', '14 يوم', 'عن طريق الفم'],
  ['موتيليوم 10 مجم', 'قرص', 'جهاز هضمي', 'قرص', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['سبازموديجستين', 'قرص', 'جهاز هضمي', 'قرص', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['ميتفورمين 500 مجم', 'قرص', 'باطنة', 'قرص', 'مرتين يوميًا', 'مستمر', 'عن طريق الفم'],
  ['أملوديبين 5 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['لوسارتان 50 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['كونكور 5 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['أسبرين 75 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['أتورفاستاتين 20 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['لانتوس 100 وحدة/مل', 'فيال', 'باطنة', '10 مل', 'مرة يوميًا', 'مستمر', 'تحت الجلد'],
  ['فيتامين د 50000 وحدة', 'كبسولة', 'عام', 'كبسولة', 'كل أسبوع', '3 شهور', 'عن طريق الفم'],
  ['فيتامين ب مركب', 'قرص', 'عام', 'قرص', 'مرة يوميًا', 'شهر', 'عن طريق الفم'],
  ['حديد فيروجلوبين', 'كبسولة', 'باطنة', 'كبسولة', 'مرة يوميًا', '3 شهور', 'عن طريق الفم'],
  ['كالسيوم دي 3', 'قرص', 'عظام', 'قرص', 'مرة يوميًا', '3 شهور', 'عن طريق الفم'],
  ['ألفاكالسيدول 0.25 ميكروجرام', 'كبسولة', 'عظام', 'كبسولة', 'مرة يوميًا', 'شهر', 'عن طريق الفم'],
  ['ميثوكاربامول 500 مجم', 'قرص', 'عظام', 'قرص', '3 مرات يوميًا', '7 أيام', 'عن طريق الفم'],
  ['بريدنيزولون 5 مجم', 'قرص', 'عام', 'قرص', 'مرة يوميًا', '5 أيام', 'عن طريق الفم'],
  ['كلاريتين 10 مجم', 'قرص', 'أنف وأذن', 'قرص', 'مرة يوميًا', '10 أيام', 'عن طريق الفم'],
  ['أوتريفين بخاخ أنف', 'بخاخ', 'أنف وأذن', 'بختين', '3 مرات يوميًا', '5 أيام', 'قطرة أنف'],
  ['توبرين قطرة عين', 'قطرة', 'عيون', 'قطرة', '4 مرات يوميًا', '7 أيام', 'قطرة عين'],
  ['فنتولين بخاخ', 'بخاخ', 'صدر', 'بختين', 'عند اللزوم', 'مستمر', 'استنشاق'],
  ['لوراتادين شراب', 'شراب', 'أطفال', '5 مل', 'مرة يوميًا', '7 أيام', 'عن طريق الفم'],
  ['زينك شراب', 'شراب', 'أطفال', '5 مل', 'مرة يوميًا', 'شهر', 'عن طريق الفم'],
  ['نيستاتين نقط فم', 'قطرة', 'أطفال', 'قطرة', '4 مرات يوميًا', '10 أيام', 'عن طريق الفم'],
  ['بيتاديرم كريم', 'كريم', 'جلدية', 'دهان موضعي', 'مرتين يوميًا', '10 أيام', 'موضعي'],
  ['نيوهيالورونيك أسيد', 'أمبولة', 'عظام', 'أمبولة', 'كل أسبوع', '5 أسابيع', 'عضل'],
  ['بانادول إكسترا', 'قرص', 'عام', 'قرص', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['كاتافلام 50 مجم', 'قرص', 'عظام', 'قرص', 'مرتين يوميًا', '7 أيام', 'عن طريق الفم'],
  ['فولتارين 100 مجم', 'قرص', 'عظام', 'قرص', 'مرة يوميًا', '7 أيام', 'عن طريق الفم'],
  ['ميدوكالم 150 مجم', 'قرص', 'عظام', 'قرص', '3 مرات يوميًا', '7 أيام', 'عن طريق الفم'],
  ['نيوروبيون', 'قرص', 'عام', 'قرص', '3 مرات يوميًا', 'شهر', 'عن طريق الفم'],
  ['أوستيوكير', 'قرص', 'عظام', 'قرص', 'مرة يوميًا', '3 شهور', 'عن طريق الفم'],
  ['كالترات دي', 'قرص', 'عظام', 'قرص', 'مرة يوميًا', '3 شهور', 'عن طريق الفم'],
  ['جلوكوفاج 850 مجم', 'قرص', 'باطنة', 'قرص', 'مرتين يوميًا', 'مستمر', 'عن طريق الفم'],
  ['دياميكرون 60 مجم', 'قرص', 'باطنة', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['أماريل 2 مجم', 'قرص', 'باطنة', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['جانوفيا 100 مجم', 'قرص', 'باطنة', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['لانتوس سولوستار', 'فيال', 'باطنة', '10 مل', 'مرة يوميًا', 'مستمر', 'تحت الجلد'],
  ['ميكستارد 30/70', 'فيال', 'باطنة', '10 مل', 'مرتين يوميًا', 'مستمر', 'تحت الجلد'],
  ['كونكور 2.5 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['كابوتين 25 مجم', 'قرص', 'قلب', 'قرص', 'مرتين يوميًا', 'مستمر', 'عن طريق الفم'],
  ['الدوميت 250 مجم', 'قرص', 'قلب', 'قرص', 'مرتين يوميًا', 'مستمر', 'عن طريق الفم'],
  ['لازيكس 40 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['بلافيكس 75 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['أسبرو 75 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['كريستور 10 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['إليكويس 2.5 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['نيبيكس 20 مجم', 'قرص', 'قلب', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['أنتينال 200 مجم', 'كبسولة', 'جهاز هضمي', 'كبسولة', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['سبازموديجستين فورت', 'قرص', 'جهاز هضمي', 'قرص', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['موتيليوم شراب', 'شراب', 'أطفال', '5 مل', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['كونجستال', 'قرص', 'أنف وأذن', 'قرص', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['رينوبرونت', 'كبسولة', 'أنف وأذن', 'كبسولة', '3 مرات يوميًا', '5 أيام', 'عن طريق الفم'],
  ['تلفاست 180 مجم', 'قرص', 'أنف وأذن', 'قرص', 'مرة يوميًا', '10 أيام', 'عن طريق الفم'],
  ['زيرتك 10 مجم', 'قرص', 'أنف وأذن', 'قرص', 'مرة يوميًا', '10 أيام', 'عن طريق الفم'],
  ['كلاسيد 500 مجم', 'قرص', 'عام', 'قرص', 'مرتين يوميًا', '7 أيام', 'عن طريق الفم'],
  ['زينات 500 مجم', 'قرص', 'عام', 'قرص', 'مرتين يوميًا', '7 أيام', 'عن طريق الفم'],
  ['سوبراكس 400 مجم', 'كبسولة', 'عام', 'كبسولة', 'مرة يوميًا', '7 أيام', 'عن طريق الفم'],
  ['تافانيك 500 مجم', 'قرص', 'مسالك', 'قرص', 'مرة يوميًا', '7 أيام', 'عن طريق الفم'],
  ['يوريك 40 مجم', 'قرص', 'مسالك', 'قرص', 'مرة يوميًا', 'شهر', 'عن طريق الفم'],
  ['سيمبيكورت توربوهالر', 'بخاخ', 'صدر', 'بختين', 'مرتين يوميًا', 'مستمر', 'استنشاق'],
  ['سيريتايد 250', 'بخاخ', 'صدر', 'بختين', 'مرتين يوميًا', 'مستمر', 'استنشاق'],
  ['إيثيروكس 50 ميكروجرام', 'قرص', 'باطنة', 'قرص', 'مرة يوميًا', 'مستمر', 'عن طريق الفم'],
  ['فيروفول', 'كبسولة', 'باطنة', 'كبسولة', 'مرة يوميًا', '3 شهور', 'عن طريق الفم'],
  ['أوميجا 3', 'كبسولة', 'عام', 'كبسولة', 'مرة يوميًا', '3 شهور', 'عن طريق الفم'],
  ['بيتادين غرغرة', 'غسول', 'أنف وأذن', 'مرتين', '3 مرات يوميًا', '5 أيام', 'موضعي'],
  ['ريفو جل', 'كريم', 'جلدية', 'دهان موضعي', 'مرتين يوميًا', '10 أيام', 'موضعي'],
  ['ديرموفيت كريم', 'كريم', 'جلدية', 'دهان موضعي', 'مرتين يوميًا', '7 أيام', 'موضعي'],
  ['فوسيدين كريم', 'كريم', 'جلدية', 'دهان موضعي', '3 مرات يوميًا', '7 أيام', 'موضعي'],
  ['ميوكومايسين قطرة', 'قطرة', 'عيون', 'قطرة', '4 مرات يوميًا', '7 أيام', 'قطرة عين'],
  ['توبرين-دي قطرة', 'قطرة', 'عيون', 'قطرة', '3 مرات يوميًا', '7 أيام', 'قطرة عين'],
  ['أوتوفين قطرة أذن', 'قطرة', 'أنف وأذن', '3 قطرات', '3 مرات يوميًا', '7 أيام', 'قطرة أذن'],
  ['فلاجيل شراب', 'شراب', 'أطفال', '5 مل', '3 مرات يوميًا', '7 أيام', 'عن طريق الفم'],
  ['أوجمنتين 156 شراب', 'شراب', 'أطفال', '5 مل', 'مرتين يوميًا', '7 أيام', 'عن طريق الفم'],
  ['زيثروماكس شراب', 'شراب', 'أطفال', '5 مل', 'مرة يوميًا', '3 أيام', 'عن طريق الفم'],
  ['بروفين لبوس 150', 'لبوس', 'أطفال', 'لبوسة', '3 مرات يوميًا', '3 أيام', 'لبوس شرجي']
];

/* ---------------- storage ---------------- */
const KEY = 'clinic_db_v1';
const APPVER = '1.0.20';
let db = null;


/* ---------------- drug database (وحدة بيانات مستقلة) ---------------- */
function drugRowsFromDB() {
  const src = (typeof DRUGS_DB !== 'undefined' && Array.isArray(DRUGS_DB)) ? DRUGS_DB : SEED_DRUGS;
  return src.map(d => ({
    id: uid('d'), name: d[0], form: d[1], spec: d[2], dose: d[3], freq: d[4], dur: d[5], route: d[6],
    active: true, custom: false, ingredient: d[7] || ''
  }));
}
function drugSeed() { return drugRowsFromDB(); }
function migrateDrugs() {
  if (typeof DRUGS_DB === 'undefined' || !Array.isArray(DRUGS_DB)) return;
  const have = new Set(db.drugs.map(d => (d.name || '').trim()));
  let added = 0;
  DRUGS_DB.forEach(d => {
    if (have.has(d[0])) return;
    db.drugs.push({
      id: uid('d'), name: d[0], form: d[1], spec: d[2], dose: d[3], freq: d[4], dur: d[5], route: d[6],
      active: true, custom: false, ingredient: d[7] || ''
    });
    added++;
  });
  if (added) save();
  return added;
}

function seedTemplates() {
  const src = (typeof CLINICAL_TEMPLATES !== 'undefined') ? CLINICAL_TEMPLATES : {};
  const out = { complaints: {}, diagnoses: {} };
  Object.keys(src).forEach(function (k) {
    out.complaints[k] = (src[k].complaints || []).slice();
    out.diagnoses[k] = (src[k].diagnoses || []).slice();
  });
  return out;
}
function insurerOf(id) { return (db.insurers || []).find(x => x.id === id) || null; }
function activeInsurers() { return (db.insurers || []).filter(x => x.active !== false); }
/* تقسيم الفاتورة بين الشركة والمريض: السعر التعاقدي للشركة بيكسب، وبعده نسبة التغطية */
function splitBill(fee, insId, coverageOverride) {
  const total = num(fee);
  const ins = insurerOf(insId);
  if (!ins) return { total: total, company: 0, patient: total, coverage: 0, insurer: null };
  const cov = Math.max(0, Math.min(100, coverageOverride != null && coverageOverride !== '' ? num(coverageOverride) : num(ins.coverage)));
  const company = Math.round(total * cov) / 100;
  return { total: total, company: company, patient: Math.round((total - company) * 100) / 100, coverage: cov, insurer: ins };
}
function activeSpec() {
  const u = me();
  if (u && u.role === 'doctor' && u.spec) return u.spec;
  return db.settings.drugSpec || '';
}
function tplSpec() {
  const s = activeSpec();
  if (s) return s;
  const c = (db.clinic.spec || '').trim();
  return (c && CLINICAL_TEMPLATES && CLINICAL_TEMPLATES[c]) ? c : 'عام';
}
function tplOf(kind, spec) {
  const t = db.templates || seedTemplates();
  const m = t[kind] || {};
  return (m[spec] || m['عام'] || []).slice();
}
function blankDB() {
  return {
    v: 1,
    clinic: { name: 'العيادة', doctor: 'د. ', spec: '', address: '', phone: '', footer: '', logo: '' },
    settings: { fee: 100, consultFee: 0, consultDays: 7, crowdN: 8, crowdMin: 45, crowdOn: true, waOn: true, polyclinic: false, drugSpec: '', placeType: 'clinic', currency: 'ج.م', followup: 7, fileStart: 1001, theme: 'light', fontScale: 1, fontFamily: 'system', accent: 'royal', paper: 'a4', modules: { clinic: true }, devName: 'GAMA SOLUTIONS', devPhone: '01023909945' },
    users: [], audit: [],
    patients: [], appts: [], visits: [],
    drugs: drugSeed(),
    templates: seedTemplates(),
    insurers: [],
    createdAt: nowISO()
  };
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { }
  if (!raw) { db = blankDB(); save(); return; }
  try { db = JSON.parse(raw); } catch (e) { db = blankDB(); }
  db.clinic = db.clinic || blankDB().clinic;
  db.settings = Object.assign(blankDB().settings, db.settings || {});
  ['patients', 'appts', 'visits', 'drugs', 'users', 'audit', 'insurers'].forEach(k => { if (!Array.isArray(db[k])) db[k] = []; });
  if (!THEMES[db.settings.accent]) db.settings.accent = 'royal';
  if (!db.drugs.length) db.drugs = blankDB().drugs;
  if (!db.templates || typeof db.templates !== 'object' || !db.templates.complaints) {
    const seed = seedTemplates();
    db.templates = Object.assign(seed, db.templates || {});
  }
  if (!db.drugsMigrated2) { migrateDrugs(); db.drugsMigrated2 = true; save(); }
  db.legacyVisits = db.visits || [];
  db.visits = [];
}
function plainDB() {
  const copy = Object.assign({}, db);
  copy.visits = [];
  delete copy.legacyVisits;
  copy.appts = db.appts.map(function (a) {
    const c = Object.assign({}, a);
    delete c.complaint; delete c.diagnosis; delete c.vitals; delete c.lines;
    return c;
  });
  copy.patients = db.patients.map(function (p) {
    const c = Object.assign({}, p);
    delete c.chronic; delete c.allergy; delete c.notes;
    return c;
  });
  return copy;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(plainDB())); }
  catch (e) { toast('تعذر حفظ البيانات — مساحة الجهاز ممتلئة'); }
  saveMed();
  srvPushSoon();
}

/* ---------------- medical vault (AES-GCM) ---------------- */
const MED_STORE = 'clinic_med_v1';
const MED_SALT = 'clinic_med_salt_v1';
let MEDKEY = null;
let MEDEXTRA = { complaints: {} };
const te = new TextEncoder(), td = new TextDecoder();
const b64 = b => btoa(String.fromCharCode.apply(null, new Uint8Array(b)));
const ub64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
function rnd(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
function medSalt() {
  let s = db.settings.medSalt || localStorage.getItem(MED_SALT);
  if (!s) { s = b64(rnd(16)); }
  if (db.settings.medSalt !== s) { db.settings.medSalt = s; save(); }
  return ub64(s);
}
async function deriveKEK(pin) {
  const km = await crypto.subtle.importKey('raw', te.encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: medSalt(), iterations: 120000, hash: 'SHA-256' }, km,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function makeMedicalKey() { return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']); }
async function wrapForPin(mk, pin) {
  const raw = await crypto.subtle.exportKey('raw', mk);
  const iv = rnd(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKEK(pin), raw);
  return { iv: b64(iv), k: b64(ct) };
}
async function unwrapWithPin(wrapped, pin) {
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(wrapped.iv) }, await deriveKEK(pin), ub64(wrapped.k));
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
function medPayload() {
  const med = db.patients.map(p => ({ id: p.id, chronic: p.chronic || '', allergy: p.allergy || '', notes: p.notes || '' }))
    .filter(x => x.chronic || x.allergy || x.notes);
  return JSON.stringify({ v: 1, visits: db.visits, med: med, cx: MEDEXTRA.complaints });
}
let medTimer = null;
function saveMed() {
  if (!MEDKEY) return;
  clearTimeout(medTimer);
  medTimer = setTimeout(function () {
    const iv = rnd(12);
    crypto.subtle.encrypt({ name: 'AES-GCM', iv }, MEDKEY, te.encode(medPayload())).then(function (ct) {
      try { localStorage.setItem(MED_STORE, JSON.stringify({ iv: b64(iv), ct: b64(ct) })); } catch (e) { }
    }).catch(function () { });
  }, 120);
}
async function loadMed() {
  if (!MEDKEY) return false;
  const raw = localStorage.getItem(MED_STORE);
  if (!raw) { db.visits = db.visits || []; return true; }
  try {
    const o = JSON.parse(raw);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(o.iv) }, MEDKEY, ub64(o.ct));
    const data = JSON.parse(td.decode(pt));
    db.visits = data.visits || [];
    MEDEXTRA = { complaints: data.cx || {} };
    (data.med || []).forEach(function (m) {
      const p = db.patients.find(x => x.id === m.id);
      if (p) { p.chronic = m.chronic || ''; p.allergy = m.allergy || ''; p.notes = m.notes || ''; }
    });
    return true;
  } catch (e) { toast('تعذر فتح البيانات الطبية'); return false; }
}
function setComplaint(apptId, text) { if (!apptId) return; if (text) MEDEXTRA.complaints[apptId] = text; else delete MEDEXTRA.complaints[apptId]; }
function complaintOf(a) { return (a && (MEDEXTRA.complaints[a.id] || '')) || ''; }
function lockMedical() { MEDKEY = null; MEDEXTRA = { complaints: {} }; db.visits = []; db.patients.forEach(p => { p.chronic = ''; p.allergy = ''; p.notes = ''; }); }

/* ---------------- lookups ---------------- */
const patient = id => db.patients.find(p => p.id === id) || null;
const apptOf = id => db.appts.find(a => a.id === id) || null;
const visitOf = id => db.visits.find(v => v.id === id) || null;
const drugOf = id => db.drugs.find(d => d.id === id) || null;
const visitsOf = pid => db.visits.filter(v => v.patientId === pid).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
const apptsOf = pid => db.appts.filter(a => a.patientId === pid).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
function nextFileNo() {
  const max = db.patients.reduce((m, p) => Math.max(m, num(p.code)), num(db.settings.fileStart) - 1);
  return String(max + 1);
}
function nextQueue(date) {
  const max = db.appts.filter(a => a.date === date).reduce((m, a) => Math.max(m, num(a.queueNo)), 0);
  return max + 1;
}
const STATUS = {
  booked: { t: 'محجوز', c: 'b-booked' },
  waiting: { t: 'في الانتظار', c: 'b-wait' },
  with_doctor: { t: 'مع الدكتور', c: 'b-doc' },
  done: { t: 'خلص', c: 'b-done' },
  cancelled: { t: 'ملغي', c: 'b-cancel' }
};

/* ---------------- ui bits ---------------- */
let toastTimer = null;

/* ---------------- modal (SweetAlert-style) ---------------- */
function uiModal(o) {
  return new Promise(function (resolve) {
    const host = document.createElement('div');
    host.className = 'swal-bg';
    const type = o.type || 'confirm';
    const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'danger' ? '!' : '؟';
    host.innerHTML = '<div class="swal ' + type + '">' +
      '<div class="swal-ic">' + icon + '</div>' +
      '<div class="swal-title">' + esc(o.title || '') + '</div>' +
      (o.text ? '<div class="swal-text">' + esc(o.text) + '</div>' : '') +
      '<div class="swal-btns">' +
      (o.cancel === false ? '' : '<button type="button" class="swal-btn cancel" data-r="0">' + esc(o.cancelText || 'إلغاء') + '</button>') +
      '<button type="button" class="swal-btn ok' + (o.danger ? ' danger' : '') + '" data-r="1">' + esc(o.okText || 'تأكيد') + '</button>' +
      '</div></div>';
    document.body.appendChild(host);
    requestAnimationFrame(function () { host.classList.add('on'); });
    function done(v) { host.classList.remove('on'); setTimeout(function () { host.remove(); }, 170); resolve(v); }
    host.addEventListener('click', function (e) {
      const b = e.target.closest('[data-r]');
      if (b) { done(b.dataset.r === '1'); return; }
      if (e.target === host && o.cancel !== false) done(false);
    });
  });
}
function uiConfirm(title, text, opts) {
  return uiModal(Object.assign({ type: 'confirm', title: title, text: text, okText: 'تأكيد', cancelText: 'إلغاء' }, opts || {}));
}
function uiAlert(type, title, text) {
  return uiModal({ type: type, title: title, text: text, cancel: false, okText: 'تمام' });
}

function toast(msg) {
  let el = q('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}
function sheet(title, body, opts) {
  opts = opts || {};
  const host = q('#sheetHost');
  host.innerHTML = '<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-modal="true">' +
    '<div class="sheet-head"><b>' + esc(title) + '</b><button class="x" data-act="close-sheet" aria-label="إغلاق">✕</button></div>' +
    '<div class="sheet-body">' + body + '</div>' +
    (opts.footer === false ? '' : '<div class="sheet-foot">' +
      '<button class="btn ghost" data-act="close-sheet">إلغاء</button>' +
      '<button class="btn primary" data-act="' + (opts.saveAct || 'noop') + '">' + esc(opts.saveLabel || 'حفظ') + '</button></div>') +
    '</div>';
  host.classList.add('on');
  document.body.classList.add('locked');
  const first = q('.sheet-body input, .sheet-body select, .sheet-body textarea');
  if (first && window.innerWidth > 700) setTimeout(() => first.focus(), 60);
}
function closeSheet() {
  q('#sheetHost').innerHTML = '';
  q('#sheetHost').classList.remove('on');
  document.body.classList.remove('locked');
}
function collect(scope) {
  const out = {};
  qa('[data-f]', scope).forEach(el => {
    const k = el.dataset.f;
    if (el.type === 'checkbox') out[k] = el.checked;
    else out[k] = el.value.trim ? el.value.trim() : el.value;
  });
  return out;
}
function field(label, inner, hint) {
  return '<label class="field"><span>' + esc(label) + (hint ? ' <i>' + esc(hint) + '</i>' : '') + '</span>' + inner + '</label>';
}
function input(name, val, attrs) {
  return '<input data-f="' + name + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>';
}
function select(name, options, val, attrs) {
  return '<select data-f="' + name + '" ' + (attrs || '') + '>' +
    options.map(o => {
      const v = typeof o === 'string' ? o : o.v, t = typeof o === 'string' ? o : o.t;
      return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(t) + '</option>';
    }).join('') + '</select>';
}
function textarea(name, val, attrs) {
  return '<textarea data-f="' + name + '" rows="2" ' + (attrs || '') + '>' + esc(val || '') + '</textarea>';
}
function chip(txt, cls) { return '<span class="chip ' + (cls || '') + '">' + esc(txt) + '</span>'; }
function emptyBox(icon, title, sub) {
  return '<div class="empty"><div class="eicon">' + icon + '</div><b>' + esc(title) + '</b><p>' + esc(sub || '') + '</p></div>';
}



/* ---------------- GAMA brand mark (fixed, not the clinic logo) ---------------- */
const GAMA_SVG = id => '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f766e"/><stop offset="1" stop-color="#0891b2"/></linearGradient></defs><rect width="120" height="120" rx="28" fill="url(#' + id + ')"/><path d="M86 44.5 A31 31 0 1 0 86 75.5" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/><path d="M61 60 H82" stroke="#fff" stroke-width="11" stroke-linecap="round"/><circle cx="89" cy="60" r="6" fill="#7dd3fc"/></svg>';
let gmSeq = 0;
function gamaMark(cls) { return '<span class="gama-mark ' + (cls || 'gama-xs') + '">' + GAMA_SVG('gm' + (++gmSeq)) + '</span>'; }


/* ---------------- users, roles, session, audit ---------------- */
const SKEY = 'clinic_session_v1';
let SESSION = null;
const REG = window.ClinicCore;
const ROLE_LABEL = {};
const PERMS = {};
(function registerClinicRoles() {
  REG.registerRole('manager', { label: 'مدير', perms: ['queue', 'booking', 'patients', 'drugs', 'reports', 'settings', 'visit', 'money', 'audit', 'users'] });
  REG.registerRole('reception', { label: 'استقبال', perms: ['queue', 'booking', 'patients', 'money', 'reports', 'ticket', 'receipt', 'print-file'] });
  REG.registerRole('doctor', { label: 'دكتور', perms: ['queue', 'patients', 'drugs', 'visit', 'rx', 'print-visit', 'print-file'] });
  Object.keys(REG.roles).forEach(function (k) {
    ROLE_LABEL[k] = REG.roles[k].label;
    PERMS[k] = Array.from(REG.roles[k].perms);
  });
})();
function moduleFlags() { return (db.settings && db.settings.modules) || {}; }
function syncRoleMaps() {
  Object.keys(REG.roles).forEach(function (k) {
    ROLE_LABEL[k] = REG.roles[k].label;
    PERMS[k] = Array.from(REG.roles[k].perms);
  });
}
function loadSession() { try { SESSION = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { SESSION = null; } }
function saveSession() { try { localStorage.setItem(SKEY, JSON.stringify(SESSION)); } catch (e) { } }
function me() {
  if (!SESSION) return null;
  const u = db.users.find(x => x.id === SESSION.userId);
  return (u && u.active !== false) ? u : null;
}
function can(p) {
  const u = me();
  if (!u) return false;
  if (Array.isArray(u.perms)) return u.perms.indexOf(p) >= 0;
  return REG.can(u.role, p);
}
function audit(action, detail) {
  const u = me();
  db.audit.unshift({
    id: uid('a'), ts: new Date().toISOString(),
    userId: u ? u.id : '', userName: u ? u.name : '—', role: u ? u.role : '',
    action: action, detail: detail || ''
  });
  if (db.audit.length > 3000) db.audit.length = 3000;
  save();
}
async function doLogin(userId, pin) {
  const u = db.users.find(x => x.id === userId);
  if (!u || u.active === false) { toast('المستخدم مش موجود'); return; }
  if (String(u.pin) !== String(pin)) { toast('الرقم السري غلط'); return; }
  SESSION = { userId: u.id, ts: Date.now() }; saveSession();
  if (u.mkey) {
    try { MEDKEY = await unwrapWithPin(u.mkey, pin); }
    catch (e) { SESSION = null; saveSession(); toast('الرقم السري غلط'); return; }
  }
  if (MEDKEY) {
    if (!localStorage.getItem(MED_STORE) && Array.isArray(db.legacyVisits) && db.legacyVisits.length) db.visits = db.legacyVisits;
    await loadMed();
    db.legacyVisits = [];
    save();
  }
  audit('تسجيل دخول', u.name + ' — ' + (ROLE_LABEL[u.role] || ''));
  if (SRV.on) { await srvPull(true); await srvPush(); }
  go('/queue'); render(); toast('أهلاً ' + u.name);
}
function logout() { audit('خروج من البرنامج', ''); lockMedical(); SESSION = null; saveSession(); location.hash = '#/queue'; render(); }
async function saveSetup() {
  const f = collect(q('#app'));
  if (!f.name) { toast('اكتب اسمك'); return; }
  if (!/^\d{4,6}$/.test(f.pin || '')) { toast('الرقم السري 4-6 أرقام'); return; }
  if (f.pin !== f.pin2) { toast('الرقمين مش متطابقين'); return; }
  const u = { id: uid('u'), name: f.name.trim(), role: 'manager', pin: f.pin, active: true, createdAt: nowISO() };
  MEDKEY = await makeMedicalKey();
  u.mkey = await wrapForPin(MEDKEY, f.pin);
  db.users.push(u);
  SESSION = { userId: u.id, ts: Date.now() }; saveSession();
  if (Array.isArray(db.legacyVisits) && db.legacyVisits.length) db.visits = db.legacyVisits;
  db.legacyVisits = [];
  save();
  audit('إنشاء حساب المدير', u.name);
  go('/queue'); render(); toast('تم إنشاء الحساب');
}
function wizSaveStep() {
  const w = wizState();
  const steps = wizSteps();
  const step = steps[wizStep - 1];
  const g = function (k) { const el = q('#app [data-f="' + k + '"]'); return el ? el.value : undefined; };
  if (step === 'اسم المنشأة') {
    if (g('facName') !== undefined) w.facName = (g('facName') || '').trim();
    if (g('docName') !== undefined) w.docName = (g('docName') || '').trim();
    if (g('docSpec') !== undefined) w.docSpec = g('docSpec') || '';
    if (!w.facName) { toast('اكتب اسم المكان'); return false; }
    if (w.placeType === 'clinic' && !w.docName) { toast('اكتب اسم الطبيب'); return false; }
    if (w.placeType === 'clinic' && !w.docSpec) { toast('اختار تخصص الطبيب'); return false; }
  }
  if (step === 'الدكاترة') {
    qa('#app [data-wdoc="name"]').forEach(function (el) { w.doctors[Number(el.dataset.i)].name = el.value.trim(); });
    qa('#app [data-wdoc="spec"]').forEach(function (el) { w.doctors[Number(el.dataset.i)].spec = el.value; });
    w.doctors = w.doctors.filter(function (d) { return d.name; });
    if (!w.doctors.length) { toast('ضيف دكتور واحد على الأقل'); return false; }
    const bad = w.doctors.filter(function (d) { return !d.spec; });
    if (bad.length) { toast('اختار تخصص لكل دكتور'); return false; }
  }
  if (step === 'الأسعار والمواعيد') {
    if (g('fee') !== undefined) w.fee = num(g('fee')) || 0;
    if (g('hours') !== undefined) w.hours = (g('hours') || '').trim();
    if (g('insName') !== undefined) w.insName = (g('insName') || '').trim();
    if (g('insCov') !== undefined) w.insCov = num(g('insCov'));
    if (g('insFee') !== undefined) w.insFee = g('insFee');
  }
  return true;
}
async function wizFinish() {
  const w = wizState();
  if (!wizEdit) {
    const name = (q('#app [data-f="adminName"]') || {}).value || '';
    const pin = (q('#app [data-f="pin"]') || {}).value || '';
    const pin2 = (q('#app [data-f="pin2"]') || {}).value || '';
    if (!name.trim()) { toast('اكتب اسم المدير'); return; }
    if (!/^\d{4,6}$/.test(pin)) { toast('الرقم السري 4-6 أرقام'); return; }
    if (pin !== pin2) { toast('الرقمين مش متطابقين'); return; }
    const u = { id: uid('u'), name: name.trim(), role: 'manager', pin: pin, active: true, createdAt: nowISO() };
    MEDKEY = await makeMedicalKey();
    u.mkey = await wrapForPin(MEDKEY, pin);
    db.users.push(u);
    SESSION = { userId: u.id, ts: Date.now() }; saveSession();
    w.adminName = name.trim();
  }
  db.settings.placeType = w.placeType;
  db.settings.polyclinic = w.placeType === 'polyclinic';
  db.settings.fee = num(w.fee) || db.settings.fee;
  db.settings.drugSpec = w.placeType === 'clinic' ? (w.docSpec || db.settings.drugSpec) : db.settings.drugSpec;
  db.clinic.name = w.facName || db.clinic.name;
  if (w.placeType === 'clinic') db.clinic.doctor = w.docName || db.clinic.doctor;
  if (w.hours) db.clinic.footer = w.hours;
  /* الدكاترة */
  if (w.placeType === 'polyclinic') {
    w.doctors.forEach(function (d) {
      const ex = db.users.find(function (x) { return x.role === 'doctor' && x.name === d.name; });
      if (ex) { ex.spec = d.spec; return; }
      db.users.push({ id: uid('u'), name: d.name, role: 'doctor', spec: d.spec, pin: '', active: false,
        perms: PERMS.doctor.slice(), createdAt: nowISO(), note: 'اتضاف من معالج الإعداد — حدد له رقم سري من الإعدادات' });
    });
  } else if (w.placeType === 'clinic' && w.docName) {
    db.clinic.doctor = w.docName;
  }
  /* تأمين */
  if (w.insName) {
    const ex = (db.insurers || []).find(function (x) { return x.name === w.insName; });
    if (ex) { ex.coverage = num(w.insCov); ex.fee = num(w.insFee) || ex.fee; }
    else db.insurers.push({ id: uid('ins'), name: w.insName, coverage: num(w.insCov), fee: num(w.insFee) || 0, active: true, createdAt: nowISO() });
  }
  if (Array.isArray(db.legacyVisits) && db.legacyVisits.length) db.visits = db.legacyVisits;
  db.legacyVisits = [];
  save();
  audit(wizEdit ? 'تعديل إعداد المكان' : 'إعداد أول تشغيل', placeLabel() + ' — ' + (db.clinic.name || ''));
  wiz = null; wizStep = 1; wizEdit = false;
  applyLook(); go('/queue'); render();
  toast(wizEdit ? 'تم حفظ إعداد المكان' : 'تم الإعداد — أهلاً بيك');
}

async function saveUser(userId) {
  const f = collect(q('#sheetHost'));
  if (!f.name) { toast('اكتب الاسم'); return; }
  if ((f.role || 'reception') === 'doctor' && !f.spec) { toast('اختار تخصص الدكتور الأول'); return; }
  let u = userId ? db.users.find(x => x.id === userId) : null;
  if (!u) { u = { id: uid('u'), createdAt: nowISO(), active: true }; db.users.push(u); }
  u.name = f.name.trim();
  u.role = f.role || 'reception';
  if (f.pin) {
    if (!/^\d{4,6}$/.test(f.pin)) { toast('الرقم السري 4-6 أرقام'); return; }
    u.pin = f.pin;
  } else if (!u.pin) { toast('لازم رقم سري للمستخدم الجديد'); return; }
  u.active = f.active !== false;
  u.fee = f.fee ? (Number(f.fee) || 0) : 0;
  if (u.role === 'doctor') {
    if (!f.spec) { toast('اختار تخصص الدكتور'); return; }
    u.spec = f.spec;
  } else { u.spec = f.spec || ''; }
  const grid = q('#permGrid');
  if (grid) {
    const on = [];
    grid.querySelectorAll('input[data-perm]').forEach(function (el) { if (el.checked) on.push(el.dataset.perm); });
    u.perms = on;
  }
  if ((u.role === 'manager' || u.role === 'doctor') && u.active !== false) {
    if (!MEDKEY) { toast('افتح البرنامج بحساب المدير الأول عشان الصلاحية الطبية'); return; }
    u.mkey = await wrapForPin(MEDKEY, u.pin);
  } else {
    delete u.mkey;
  }
  save(); closeSheet(); render();
  audit(userId ? 'تعديل مستخدم' : 'إضافة مستخدم', u.name + ' — ' + (ROLE_LABEL[u.role] || ''));
  toast('تم حفظ المستخدم');
}
let wiz = null;          /* مسودة معالج الإعداد */
let wizStep = 1;
let wizEdit = false;

function wizState() {
  if (!wiz) {
    const c = db.clinic || {}, st = db.settings || {};
    wiz = {
      placeType: st.placeType || 'clinic',
      facName: c.name || '',
      docName: c.doctor || '',
      docSpec: st.drugSpec || '',
      hours: c.footer || '',
      fee: st.fee || 100,
      insName: (db.insurers && db.insurers[0] && db.insurers[0].name) || '',
      insCov: (db.insurers && db.insurers[0] && db.insurers[0].coverage) || 80,
      insFee: (db.insurers && db.insurers[0] && db.insurers[0].fee) || '',
      doctors: (db.users || []).filter(u => u.role === 'doctor').map(u => ({ name: u.name, spec: u.spec || '' })),
      adminName: '', pin: '', pin2: ''
    };
    if (!wiz.doctors.length && wiz.placeType === 'polyclinic') wiz.doctors = [{ name: '', spec: '' }];
  }
  return wiz;
}
function wizSteps() {
  return wizState().placeType === 'polyclinic'
    ? ['نوع المكان', 'اسم المنشأة', 'الدكاترة', 'الأسعار والمواعيد', 'حساب المدير']
    : ['نوع المكان', 'اسم المنشأة', 'الأسعار والمواعيد', 'حساب المدير'];
}
function wizBar() {
  const steps = wizSteps();
  return '<div class="wiz-bar">' + steps.map(function (t, i) {
    const n = i + 1;
    return '<div class="wiz-dot' + (n === wizStep ? ' on' : (n < wizStep ? ' done' : '')) + '">' +
      '<b>' + n + '</b><span>' + esc(t) + '</span></div>';
  }).join('') + '</div>';
}
function wizBody() {
  const w = wizState();
  const steps = wizSteps();
  const step = steps[wizStep - 1];
  if (step === 'نوع المكان') {
    return '<p class="hint" style="margin-top:0">اختار نوع المكان عشان البرنامج يظبط نفسه عليه — تقدر تغيّره بعدين من الإعدادات.</p>' +
      '<div class="wiz-cards">' +
      '<button class="wiz-card' + (w.placeType === 'clinic' ? ' on' : '') + '" data-act="wiz-place" data-v="clinic">' +
      '<b>عيادة خاصة بدكتور واحد</b><span>دور واحد، روشتة باسم الدكتور، مفيش اختيار دكتور ولا حسابات منفصلة.</span></button>' +
      '<button class="wiz-card' + (w.placeType === 'polyclinic' ? ' on' : '') + '" data-act="wiz-place" data-v="polyclinic">' +
      '<b>بولي كلينك (أكتر من دكتور)</b><span>صالة انتظار واحدة، دور لكل دكتور، حساب وتخصص وصلاحيات لكل دكتور، وتقارير منفصلة.</span></button>' +
      '<button class="wiz-card' + (w.placeType === 'dispensary' ? ' on' : '') + '" data-act="wiz-place" data-v="dispensary">' +
      '<b>مستوصف خيري</b><span>اسم المستوصف على الروشتة والتقرير، والكشف ممكن يكون مجاني أو رمزي.</span></button>' +
      '</div>';
  }
  if (step === 'اسم المنشأة') {
    return field('اسم المكان (زي ما يظهر على الروشتة والتقرير)', input('facName', w.facName, 'placeholder="مثال: مركز النيل الطبي"')) +
      (w.placeType === 'clinic' ? field('اسم الطبيب', input('docName', w.docName, 'placeholder="د. محمد النحاس"')) +
        field('تخصص الطبيب', '<select data-f="docSpec"><option value="">— اختر التخصص —</option>' +
          SPECIALTIES.map(function (x) { return '<option value="' + esc(x) + '"' + (w.docSpec === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>') : '') +
      (w.placeType === 'polyclinic' ? '<p class="hint">اسم البولي كلينك هو اللي هيظهر فوق في الروشتة، وتحته اسم كل دكتور.</p>' : '');
  }
  if (step === 'الدكاترة') {
    return '<p class="hint" style="margin-top:0">ضيف الدكاترة وتخصص كل واحد. كل دكتور هيشوف أدوية وأمراض تخصصه.</p>' +
      w.doctors.map(function (d, i) {
        return '<div class="grid2" style="align-items:end">' +
          field('اسم الدكتور ' + (i + 1), '<input data-wdoc="name" data-i="' + i + '" value="' + esc(d.name) + '" placeholder="د. ...">') +
          field('التخصص', '<select data-wdoc="spec" data-i="' + i + '"><option value="">— اختر —</option>' +
            SPECIALTIES.map(function (x) { return '<option value="' + esc(x) + '"' + (d.spec === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>') +
          '</div>';
      }).join('') +
      '<button class="btn ghost sm" data-act="wiz-add-doc">＋ دكتور تاني</button>';
  }
  if (step === 'الأسعار والمواعيد') {
    return '<div class="grid2">' +
      field('سعر الكشف', input('fee', w.fee, 'inputmode="decimal"')) +
      field('مواعيد العمل', input('hours', w.hours, 'placeholder="السبت والثلاثاء ٥–٩ م"')) +
      '</div>' +
      '<div class="card" style="margin-top:8px"><h3>تأمين (اختياري)</h3>' +
      field('اسم شركة التأمين', input('insName', w.insName, 'placeholder="سيبه فاضي لو مفيش"')) +
      '<div class="grid2">' +
      field('نسبة التغطية %', input('insCov', w.insCov, 'inputmode="numeric"')) +
      field('سعر الكشف التعاقدي', input('insFee', w.insFee, 'inputmode="decimal"')) +
      '</div></div>';
  }
  if (step === 'حساب المدير') {
    return (wizEdit ? '<p class="hint" style="margin-top:0">إنت في وضع التعديل — الحساب الحالي زي ما هو.</p>' :
      field('اسم المدير', input('adminName', w.adminName, 'placeholder="اسم اللي هيدير البرنامج"')) +
      field('الرقم السري (4-6 أرقام)', '<input type="password" inputmode="numeric" maxlength="6" data-f="pin">') +
      field('تأكيد الرقم السري', '<input type="password" inputmode="numeric" maxlength="6" data-f="pin2">')) +
      '<p class="hint">بعد كده تقدر تضيف حسابات الاستقبال والدكاترة وتظبط صلاحياتهم من الإعدادات.</p>';
  }
  return '';
}
function viewSetup() {
  const steps = wizSteps();
  const last = wizStep >= steps.length;
  return '<div class="page auth">' +
    '<div class="auth-brand">' + gamaMark('gama-lg') + '<h1>' + (wizEdit ? 'إعداد المكان' : 'أهلاً بيك') + '</h1>' +
    '<p class="muted">خطوة ' + wizStep + ' من ' + steps.length + ' — ' + esc(steps[wizStep - 1]) + '</p></div>' +
    wizBar() +
    '<div class="card">' + wizBody() +
    '<div class="wiz-actions">' +
    (wizStep > 1 ? '<button class="btn ghost" data-act="wiz-back">‹ رجوع</button>' : '<span></span>') +
    (last ? '<button class="btn primary" data-act="wiz-finish">' + (wizEdit ? 'حفظ الإعدادات' : 'خلّص الإعداد وابدأ') + '</button>'
      : '<button class="btn primary" data-act="wiz-next">التالي ›</button>') +
    '</div></div></div>';
}
function viewLogin() {
  const us = db.users.filter(u => u.active !== false);
  return '<div class="page auth">' +
    '<div class="auth-brand">' + gamaMark('gama-lg') + '<h1>' + esc(db.clinic.name || 'العيادة') + '</h1>' +
    '<p class="muted">ادخل بالرقم السري</p></div>' +
    '<div class="card">' +
    '<label class="field"><span>المستخدم</span><select data-f="userId">' +
    us.map(u => '<option value="' + u.id + '">' + esc(u.name) + ' — ' + (ROLE_LABEL[u.role] || '') + '</option>').join('') +
    '</select></label>' +
    '<label class="field"><span>الرقم السري</span><input type="password" inputmode="numeric" maxlength="6" data-f="pin"></label>' +
    '<button class="btn primary block" data-act="login">دخول</button>' +
    '</div></div>';
}
function viewAudit() {
  if (!can('audit')) return noPerm();
  const rows = db.audit.slice(0, 300).map(a =>
    '<div class="r-row"><span>' + esc(a.action) + (a.detail ? ' — ' + esc(a.detail) : '') +
    '<div class="muted" style="font-size:11.5px">' + esc(a.userName) + (a.role ? ' · ' + (ROLE_LABEL[a.role] || '') : '') + '</div></span>' +
    '<b style="font-size:11.5px;font-weight:600">' + esc(new Date(a.ts).toLocaleString('ar-EG')) + '</b></div>').join('');
  return '<div class="page">' +
    '<div class="page-head"><button class="btn ghost sm" data-act="back">‹ رجوع</button><h1>سجل التدقيق</h1></div>' +
    '<div class="card">' + (db.audit.length ? rows : '<p class="muted">مفيش عمليات مسجلة لسه.</p>') + '</div></div>';
}
function noPerm() {
  return '<div class="page"><div class="card"><h3>مش مسموح</h3><p class="hint">الحساب الحالي (' +
    esc((me() || {}).name || '') + ' — ' + (ROLE_LABEL[(me() || {}).role] || '') + ') مش عنده صلاحية للشاشة دي.</p>' +
    '<button class="btn ghost" data-act="back">رجوع</button></div></div>';
}
const PERM_LABELS = [
  { k: 'queue', t: 'الدور' }, { k: 'booking', t: 'الحجز' }, { k: 'patients', t: 'المرضى' },
  { k: 'drugs', t: 'الأدوية' }, { k: 'visit', t: 'الكشف' }, { k: 'rx', t: 'الروشتة' },
  { k: 'money', t: 'التحصيل' }, { k: 'reports', t: 'التقارير' }, { k: 'ticket', t: 'تذكرة الدور' },
  { k: 'receipt', t: 'الإيصال' }, { k: 'print-visit', t: 'طباعة الروشتة' }, { k: 'print-file', t: 'طباعة الملف' },
  { k: 'settings', t: 'الإعدادات' }, { k: 'users', t: 'المستخدمين' }, { k: 'audit', t: 'سجل التدقيق' }
];
function userSheet(id) {
  const u = id ? db.users.find(x => x.id === id) : null;
  sheet(u ? 'تعديل مستخدم' : 'مستخدم جديد',
    field('الاسم', input('name', u ? u.name : '')) +
    '<label class="field"><span>الصلاحية</span><select data-f="role">' +
    Object.keys(ROLE_LABEL).map(k => '<option value="' + k + '"' + ((u ? u.role : 'reception') === k ? ' selected' : '') + '>' + ROLE_LABEL[k] + '</option>').join('') +
    '</select></label>' +
    field(u ? 'رقم سري جديد (اختياري)' : 'الرقم السري (4-6 أرقام)', '<input type="password" inputmode="numeric" maxlength="6" data-f="pin">') +
    field('قيمة الكشف بتاعته (اختياري)', input('fee', u && u.fee ? u.fee : '', 'inputmode="decimal" placeholder="للدكاترة في البولي كلينك"')) +
    field('تخصص الدكتور', '<select data-f="spec"><option value="">— اختر التخصص —</option>' +
      SPECIALTIES.map(function (s) { return '<option value="' + esc(s) + '"' + ((u && u.spec) === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>', 'إجباري للدكتور — بيحدد الأدوية والأمراض اللي تظهر له') +
    '<div class="field"><span>الصلاحيات</span><div class="perm-grid" id="permGrid">' +
      PERM_LABELS.map(function (p) {
        const on = u && Array.isArray(u.perms) ? u.perms.indexOf(p.k) >= 0 : (PERMS[u ? u.role : 'reception'] || []).indexOf(p.k) >= 0;
        return '<label class="perm-item"><input type="checkbox" data-perm="' + p.k + '"' + (on ? ' checked' : '') + '><span>' + esc(p.t) + '</span></label>';
      }).join('') + '</div><p class="hint">دي صلاحيات الحساب ده. لو سبتها زي ما هي بتاخد صلاحيات الدور الافتراضية.</p></div>' +
    (u ? '<label class="field"><span>الحساب شغال</span><input type="checkbox" data-f="active"' + (u.active === false ? '' : ' checked') + '></label>' : '') +
    '<p class="hint">المدير: كل حاجة. الاستقبال: الدور والحجز والمرضى والتحصيل والتقارير. الدكتور: الدور والمرضى والأدوية وكتابة الروشتة.</p>',
    { saveAct: 'save-user', saveLabel: 'حفظ', footer: true });
  q('#sheetHost').dataset.user = id || '';
  const roleSel = q('#sheetHost [data-f="role"]');
  const grid = q('#permGrid');
  if (roleSel && grid) roleSel.addEventListener('change', function () {
    const defs = PERMS[roleSel.value] || [];
    grid.querySelectorAll('input[data-perm]').forEach(function (el) { el.checked = defs.indexOf(el.dataset.perm) >= 0; });
  });
}

/* ---------------- look & feel ---------------- */
function applyLook() {
  const t = db.settings.theme || 'light';
  document.documentElement.classList.toggle('dark', t === 'dark');
  const z = Number(db.settings.fontScale || 1);
  document.documentElement.style.setProperty('--zoom', z);
  const ff = FONTS[db.settings.fontFamily] || FONTS.system;
  document.documentElement.style.setProperty('--font', ff.stack);
  document.documentElement.style.setProperty('--font-w', ff.weight);
  const th = THEMES[db.settings.accent];
  const st = document.documentElement.style;
  const VARS = ['--primary', '--primary-d', '--primary-l', '--accent', '--g1', '--g2', '--g3', '--bg', '--card', '--ink', '--muted', '--line'];
  if (th) {
    const pal = t === 'dark' ? th.D : th.L;
    st.setProperty('--primary', pal.p); st.setProperty('--primary-d', pal.pd); st.setProperty('--primary-l', pal.pl);
    st.setProperty('--accent', pal.sec);
    st.setProperty('--g1', pal.g1); st.setProperty('--g2', pal.g2); st.setProperty('--g3', pal.g3);
    st.setProperty('--bg', pal.bg); st.setProperty('--card', pal.card); st.setProperty('--ink', pal.ink);
    st.setProperty('--muted', pal.muted); st.setProperty('--line', pal.line);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', pal.pd);
  } else {
    VARS.forEach(v => st.removeProperty(v));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0b1220' : '#0f766e');
  }
  applyPaper();
}
function setTheme(t) { db.settings.theme = t; save(); applyLook(); render(); audit('تغيير الوضع', t === 'dark' ? 'ليلي' : 'نهاري'); }
function setFont(z) { db.settings.fontScale = Number(z); save(); applyLook(); render(); }
/* ثيمات كاملة: أساسي + ثانوي + خلفية + كارت + نص + حدود (فاتح/غامق) */
const THEMES = {
  teal: {
    label: 'تركواز طبي', desc: 'تركواز/أخضر طبي — أنضف وأهدى',
    L: { p: '#0d9488', pd: '#0f766e', pl: '#d5f2ec', sec: '#0e7490', g1: '#0b6b63', g2: '#0d9488', g3: '#0e7490', bg: '#f1f6f5', card: '#ffffff', ink: '#0f1c1a', muted: '#5f7580', line: '#e0eae8' },
    D: { p: '#2dd4bf', pd: '#14b8a6', pl: '#0d3b36', sec: '#38bdf8', g1: '#0a3a34', g2: '#0f766e', g3: '#0d9488', bg: '#08120f', card: '#121d1b', ink: '#e8f4f1', muted: '#8fa8a2', line: '#21322e' }
  },
  royal: {
    label: 'أزرق ملكي', desc: 'أزرق ملكي مع رمادي فاتح',
    L: { p: '#1d4ed8', pd: '#1e3a8a', pl: '#dbe6ff', sec: '#0e7490', g1: '#1e3a8a', g2: '#1d4ed8', g3: '#2563eb', bg: '#f3f5f9', card: '#ffffff', ink: '#0f172a', muted: '#64748b', line: '#e3e8f0' },
    D: { p: '#60a5fa', pd: '#3b82f6', pl: '#16244a', sec: '#38bdf8', g1: '#10214a', g2: '#1d4ed8', g3: '#1e40af', bg: '#0a0f1d', card: '#141c30', ink: '#e8eef9', muted: '#93a3b8', line: '#26324a' }
  },
  violet: {
    label: 'بنفسجي هادي', desc: 'بنفسجي هادي مع أبيض دافئ',
    L: { p: '#7c3aed', pd: '#6d28d9', pl: '#ede9fe', sec: '#a16207', g1: '#5b21b6', g2: '#7c3aed', g3: '#9333ea', bg: '#faf8f4', card: '#ffffff', ink: '#1c1917', muted: '#6b6560', line: '#ece7df' },
    D: { p: '#a78bfa', pd: '#8b5cf6', pl: '#241a3d', sec: '#fbbf24', g1: '#2a1b4d', g2: '#6d28d9', g3: '#7c3aed', bg: '#100e18', card: '#1a1725', ink: '#f0ecf9', muted: '#a29ab8', line: '#2c2740' }
  },
  olive: {
    label: 'زيتوني وذهبي', desc: 'أخضر زيتوني مع ذهبي',
    L: { p: '#4d7c0f', pd: '#3f6212', pl: '#ecf7d4', sec: '#b45309', g1: '#3f6212', g2: '#65a30d', g3: '#a16207', bg: '#f7f7f0', card: '#ffffff', ink: '#1a1c14', muted: '#6b6f5f', line: '#e6e7d8' },
    D: { p: '#a3e635', pd: '#84cc16', pl: '#1f2a10', sec: '#fbbf24', g1: '#23300f', g2: '#4d7c0f', g3: '#3f6212', bg: '#0d100c', card: '#171c15', ink: '#eef3e4', muted: '#a0a894', line: '#28301f' }
  }
};
function setAppTheme(k) {
  db.settings.accent = THEMES[k] ? k : 'teal';
  save(); applyLook(); render(); audit('تغيير ثيم البرنامج', THEMES[db.settings.accent].label); toast('اتغير شكل البرنامج');
}
const FONTS = {
  system: { label: 'خط الجهاز', stack: '"Segoe UI",Tahoma,"Noto Kufi Arabic",system-ui,-apple-system,sans-serif', weight: 400 },
  cairo: { label: 'Cairo', stack: '"CairoApp","Segoe UI",Tahoma,sans-serif', weight: 400 },
  'cairo-bold': { label: 'Cairo عريض', stack: '"CairoApp","Segoe UI",Tahoma,sans-serif', weight: 700 },
  naskh: { label: 'نسخ', stack: '"Noto Naskh Arabic","Traditional Arabic","Times New Roman",serif', weight: 400 }
};
function setFontFamily(k) { db.settings.fontFamily = FONTS[k] ? k : 'system'; save(); applyLook(); render(); audit('تغيير نوع الخط', FONTS[db.settings.fontFamily].label); toast('اتغير نوع الخط'); }

function logoHTML(cls) {
  const src = db.clinic.logo;
  return src ? '<img class="' + (cls || 'rx-logo') + '" src="' + src + '" alt="لوجو">' : '';
}
function placeType() { return db.settings.placeType || 'clinic'; }
function placeLabel() {
  return { clinic: 'عيادة فردية', polyclinic: 'بولي كلينك', dispensary: 'مستوصف خيري' }[placeType()] || 'عيادة فردية';
}
/* هيدر المستند: بيتغير حسب نوع المكان */
function rxHeaderHTML(visit) {
  const c = db.clinic || {};
  const d = doctorOf(visit || {});
  const t = placeType();
  const fac = c.name || 'العيادة';
  let h = '';
  if (t === 'clinic') {
    h += '<div class="rx-cname">' + esc(d.name || fac) + '</div>' + doctorCardHTML(Object.assign({}, d, { name: '' }));
  } else if (t === 'polyclinic') {
    h += '<div class="rx-cname">' + esc(fac) + '</div>' +
      '<div class="rx-fac-sub">' + esc(placeLabel()) + '</div>' +
      '<div class="rx-cdoc rx-doc-line">' + esc((d.title ? d.title + ' ' : '') + (d.name || '')) + '</div>' +
      doctorCardHTML(Object.assign({}, d, { name: '' }));
  } else {
    h += '<div class="rx-cname">' + esc(fac) + '</div>' +
      '<div class="rx-fac-sub">' + esc(placeLabel()) + '</div>' +
      (d.name ? '<div class="rx-cdoc">' + esc((d.title ? d.title + ' ' : '') + d.name) + '</div>' : '') +
      doctorCardHTML(Object.assign({}, d, { name: '' }));
  }
  return h;
}
function stampHTML(cls) {
  const src = db.clinic.stamp;
  return src ? '<img class="' + (cls || 'rx-stamp') + '" src="' + src + '" alt="ختم">' : '';
}
function handleStamp(file) {
  const rd = new FileReader();
  rd.onload = function () {
    const img = new Image();
    img.onload = function () {
      const max = 300;
      let w = img.width, h = img.height;
      const s = Math.min(1, max / Math.max(w, h));
      w = Math.round(w * s); h = Math.round(h * s);
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      db.clinic.stamp = cv.toDataURL('image/png');
      save(); render(); audit('تغيير ختم العيادة', ''); toast('تم حفظ الختم');
    };
    img.onerror = function () { toast('الملف مش صورة صالحة'); };
    img.src = rd.result;
  };
  rd.readAsDataURL(file);
}
function devLine() {
  const n = db.settings.devName || 'GAMA SOLUTIONS';
  const p = db.settings.devPhone || '01023909945';
  return '<div class="dev-line">' + esc(n) + ' — ' + esc(p) + '</div>';
}

function handleLogo(file) {
  const rd = new FileReader();
  rd.onload = function () {
    const img = new Image();
    img.onload = function () {
      const max = 360;
      let w = img.width, h = img.height;
      const s = Math.min(1, max / Math.max(w, h));
      w = Math.round(w * s); h = Math.round(h * s);
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      db.clinic.logo = cv.toDataURL('image/png');
      save(); render(); audit('تغيير لوجو العيادة', ''); toast('تم حفظ لوجو العيادة');
    };
    img.onerror = function () { toast('الملف مش صورة صالحة'); };
    img.src = rd.result;
  };
  rd.readAsDataURL(file);
}


/* ---------------- بحث فوري (كل الشاشات) ---------------- */
let gqTimer = 0;
function quickBar() {
  return '<div class="gq-wrap"><input id="gq" class="gq" type="search" autocomplete="off" ' +
    'placeholder="ابحث باسم المريض أو التليفون أو رقم الملف…" aria-label="بحث فوري">' +
    '<div id="gqRes" class="gq-res"></div></div>';
}
function gqHit(p, q) {
  const vs = visitsOf(p.id);
  const last = vs.length ? (vs[0].date || '').slice(0, 10) : '';
  return '<div class="gq-row" data-pid="' + esc(p.id) + '">' +
    '<span class="gq-av">' + esc((p.name || '؟').trim().charAt(0)) + '</span>' +
    '<span class="gq-t"><b>' + esc(p.name) + '</b>' +
    '<small>ملف #' + esc(p.code) + (p.phone ? ' · ' + esc(p.phone) : '') + (p.age ? ' · ' + esc(p.age) + ' سنة' : '') +
    (last ? ' · آخر زيارة ' + esc(fmtDayShort(last)) : '') + '</small></span>' +
    '<span class="gq-go">‹</span></div>';
}
function gqRun(v) {
  const box = q('#gqRes'); if (!box) return;
  const term = String(v || '').trim();
  if (term.length < 1) { box.innerHTML = ''; box.classList.remove('on'); return; }
  const t = term.toLowerCase();
  const digits = term.replace(/[^0-9]/g, '');
  const hits = db.patients.filter(p => {
    const n = (p.name || '').toLowerCase(), ph = String(p.phone || '').replace(/[^0-9]/g, '');
    return n.indexOf(t) >= 0 || String(p.code || '').indexOf(term) >= 0 || (digits.length >= 3 && ph.indexOf(digits) >= 0);
  }).slice(0, 8);
  box.innerHTML = hits.length ? hits.map(p => gqHit(p, term)).join('')
    : '<div class="gq-empty">مفيش مريض بالاسم ده — جرّب رقم التليفون أو رقم الملف</div>';
  box.classList.add('on');
}
function gqClear() { const g = q('#gq'), b = q('#gqRes'); if (g) g.value = ''; if (b) { b.innerHTML = ''; b.classList.remove('on'); } }
function bindQuickKeys() {
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'gq') { clearTimeout(gqTimer); gqTimer = setTimeout(() => gqRun(e.target.value), 90); }
  });
  document.addEventListener('click', function (e) {
    const row = e.target.closest ? e.target.closest('#gqRes .gq-row') : null;
    if (row) { const pid = row.dataset.pid; gqClear(); go('/patient/' + pid); }
  });
  document.addEventListener('keydown', function (e) {
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (e.key === 'Escape') {
      const box = q('#gqRes');
      if (box && box.classList.contains('on')) { gqClear(); return; }
      const host = q('#sheetHost');
      if (host && host.classList.contains('on')) { closeSheet(); return; }
    }
    if (typing) {
      if (e.key === 'Enter' && e.ctrlKey) {
        const b = q('[data-act="save-visit"]'); if (b) { e.preventDefault(); b.click(); }
      }
      return;
    }
    if (e.key === '/') { const g = q('#gq'); if (g) { e.preventDefault(); g.focus(); } }
    else if (e.altKey && (e.key === 'n' || e.key === 'N' || e.code === 'KeyN')) {
      const b = q('[data-act="new-walkin"]'); if (b) { e.preventDefault(); b.click(); }
    }
  });
}

/* ---------------- router ---------------- */
function go(hash) { if (location.hash === '#' + hash) render(); else location.hash = hash; }
function route() {
  const h = (location.hash || '').replace(/^#\/?/, '');
  const parts = h.split('/');
  return { name: parts[0] || 'queue', arg: parts[1] || '' };
}
/* ---------------- أيقونات SVG ---------------- */
const ICONS = {
  queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2.2"/></svg>',
  booking: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
  patients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M17 8.5a2.6 2.6 0 1 1 0 5"/><path d="M18 20c0-2.2-.8-3.8-2-4.8"/></svg>',
  drugs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.2" y="9.2" width="17.6" height="5.6" rx="2.8" transform="rotate(-35 12 12)"/><path d="M9.4 6.8l5.2 10.4"/></svg>',
  reports: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M4.5 4.5l1.8 1.8M17.7 17.7l1.8 1.8M2.8 12h2.6M18.6 12h2.6M4.5 19.5l1.8-1.8M17.7 6.3l1.8-1.8"/></svg>',
  id: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M14 10h4M14 14h4M6 16.5c.6-1.4 1.7-2 3-2s2.4.6 3 2"/></svg>',
  money: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2.5" y="6.5" width="19" height="11" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3l7 3v5.5c0 4.3-3 7.6-7 9.5-4-1.9-7-5.2-7-9.5V6l7-3z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 9V4h10v5"/><rect x="3.5" y="9" width="17" height="7" rx="2"/><path d="M7 16h10v4H7z"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 18h10a4 4 0 0 0 .5-8A5.5 5.5 0 0 0 7 9.5 4.3 4.3 0 0 0 7 18z"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/></svg>'
};
function ico(name, cls) { return '<span class="ico-svg ' + (cls || '') + '">' + (ICONS[name] || ICONS.spark) + '</span>'; }

const TABS = [
  ['queue', 'queue', 'الدور'],
  ['booking', 'booking', 'حجز'],
  ['patients', 'patients', 'المرضى'],
  ['drugs', 'drugs', 'الأدوية'],
  ['reports', 'reports', 'تقارير'],
  ['settings', 'settings', 'الإعدادات']
];

/* ---------------- module registry glue ---------------- */
function renderTabs(activeName) {
  const bar = q('#tabbar');
  if (!bar) return;
  const role = (me() || {}).role;
  const tabs = REG.tabsFor(role, moduleFlags());
  const active = (activeName === 'visit' || activeName === 'patient') ? '' : activeName;
  bar.innerHTML = tabs.map(function (t) {
    return '<a class="tab' + (t.id === active ? ' on' : '') + '" data-tab="' + t.id + '" href="#/' + t.id + '">' +
      '<span class="ic">' + (ICONS[t.icon] || t.icon || '') + '</span><b>' + esc(t.label) + '</b></a>';
  }).join('');
}
let screensRegistered = false;

function render() {
  const r = route();
  const foot = q('#appFoot');
  if (foot) foot.innerHTML = gamaMark('gama-xs') + '<span>' + esc(db.settings.devName || 'GAMA SOLUTIONS') + ' — ' + esc(db.settings.devPhone || '01023909945') + '</span>';
  if (r.name === 'setup') {
    document.body.classList.add('no-auth');
    q('#app').innerHTML = viewSetup();
    window.scrollTo(0, 0);
    return;
  }
  if (!db.users.length) {
    document.body.classList.add('no-auth');
    q('#app').innerHTML = viewSetup();
    window.scrollTo(0, 0);
    return;
  }
  if (!me()) {
    document.body.classList.add('no-auth');
    q('#app').innerHTML = viewLogin();
    window.scrollTo(0, 0);
    return;
  }
  document.body.classList.remove('no-auth');
  let html = '';
  /* شريط حالة: أوفلاين ولا متصل */
  const strip = !SRV.on
    ? '<div style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;border-radius:12px;padding:8px 12px;margin:0 0 10px;font-size:12.5px;display:flex;gap:8px;align-items:center;justify-content:space-between">' +
      '<span>⚡ أوفلاين — كل حاجة بتتحفظ على الجهاز ده' + (srvBase() ? '' : ' · مفيش سيرفر مربوط') + '</span>' +
      '<button class="btn ghost sm" data-act="srv-link" style="padding:4px 10px;font-size:12px">' + (srvBase() ? 'ربط تاني' : 'ربط سيرفر') + '</button></div>'
    : '';
  const scr = REG.screen(r.name);
  if (r.name === 'settings' && !can('settings')) html = noPerm();
  else if (scr) html = scr(r.arg);
  else if (r.name === 'audit') html = viewAudit();
  else html = REG.screen('queue') ? REG.screen('queue')() : noPerm();
  q('#app').innerHTML = strip + (can('patients') && r.name !== 'settings' ? quickBar() : '') + html;
  renderTabs(r.name);
  const hook = REG.screenHook(r.name);
  if (hook && hook.after) hook.after(r.arg);
  window.scrollTo(0, 0);
}

/* ---------------- queue ---------------- */

/* ---------------- reception (walk-in / booked) ---------------- */

/* ---------------- booking ---------------- */

/* ---------------- patients ---------------- */
let pSearch = '';

/* ---------------- patient file ---------------- */


/* ---------------- doctor visit ---------------- */
let draft = null;


function drugOptions(selected, spec) {
  const groups = {};
  db.drugs.filter(d => d.active !== false).forEach(d => {
    const g = d.spec || 'عام';
    (groups[g] = groups[g] || []).push(d);
  });
  let keys = Object.keys(groups);
  if (spec && groups[spec]) keys = [spec].concat(keys.filter(k => k !== spec));
  let html = '<option value="">— اختر الدواء —</option>';
  keys.forEach(k => {
    html += '<optgroup label="' + esc(k) + '">';
    groups[k].sort((a, b) => a.name.localeCompare(b.name)).forEach(d => {
      html += '<option value="' + d.id + '"' + (d.id === selected ? ' selected' : '') + '>' + esc(d.name) + '</option>';
    });
    html += '</optgroup>';
  });
  return html;
}

/* ---------------- printing ---------------- */
function setPageSize(css) { const el = q('#pageSize'); if (el) el.textContent = css; }
function paperMode() { return db.settings.paper === '80mm' ? '80mm' : 'a4'; }   /* مقاس الإيصال فقط */
function pageCSS(m) { return (m || 'a4') === '80mm' ? '@page{size:80mm auto;margin:0}' : '@page{size:A4;margin:0}'; }
function applyPaper(m) {
  const mode = m || 'a4';
  document.documentElement.classList.toggle('paper-a4', mode === 'a4');
  document.documentElement.classList.toggle('paper-80', mode === '80mm');
  setPageSize(pageCSS(mode));
}
function printFoot() {
  const n = db.settings.devName || 'GAMA SOLUTIONS';
  const p = db.settings.devPhone || '01023909945';
  return '<div class="print-foot">' + gamaMark('gama-xs') + '<span>' + esc(n) + ' — ' + esc(p) + '</span></div>';
}
function closeOverlays() {
  try { document.querySelectorAll('.swal-bg,.swal,.toast-box').forEach(function (el) { el.remove(); }); } catch (e) { }
  try {
    const host = q('#sheetHost');
    if (host) { host.innerHTML = ''; host.classList.remove('on'); }
    const t = q('#toast'); if (t) { t.innerHTML = ''; t.classList.remove('on'); }
    document.body.classList.remove('locked');
  } catch (e) { }
}
function beginPrint(html, mode) {
  closeOverlays();
  applyPaper(mode || 'a4');
  q('#print').innerHTML = '<div class="print-body">' + html + '</div>' + printFoot();
  document.documentElement.classList.add('printing');
  setTimeout(function () {
    try {
      if (window.AndroidApp && AndroidApp.printPage) { AndroidApp.printPage(); return; }
    } catch (e) { }
    window.print();
  }, 120);
}
function setPaper(v) {
  db.settings.paper = (v === '80mm' ? '80mm' : 'a4');
  save(); applyPaper(); render();
  toast(db.settings.paper === '80mm' ? 'الإيصال بقى ٨٠ مم حراري' : 'الإيصال بقى A4');
}


window.addEventListener('afterprint', () => {
  document.documentElement.classList.remove('printing');
  setPageSize(pageCSS());
});



/* ---------------- server sync (clinic LAN server) ---------------- */
let SRV = { on: false, version: 0, last: null, busy: false, pulled: false };
let applyingRemote = false;
const DEVICE_PREFS = ['theme', 'fontScale', 'fontFamily', 'paper'];
const tsOf = r => Date.parse((r && (r.updatedAt || r.createdAt || r.ts)) || 0) || 0;
function mergeById(a, b) {
  const m = new Map();
  (a || []).forEach(r => { if (r && r.id) m.set(r.id, r); });
  (b || []).forEach(r => {
    if (!r || !r.id) return;
    const cur = m.get(r.id);
    if (!cur || tsOf(r) >= tsOf(cur)) m.set(r.id, r);
  });
  return Array.from(m.values());
}
function mergePatientsLocal(oldList, newList) {
  const m = new Map();
  (oldList || []).forEach(p => { if (p && p.id) m.set(p.id, p); });
  (newList || []).forEach(p => {
    if (!p || !p.id) return;
    const cur = m.get(p.id) || {};
    const merged = Object.assign({}, cur, p);
    ['chronic', 'allergy', 'notes'].forEach(k => { if (!(k in p) && (k in cur)) merged[k] = cur[k]; });
    m.set(p.id, merged);
  });
  return Array.from(m.values());
}
/* ---------------- عنوان السيرفر (مهم في نسخة الأندرويد) ----------------
   لما البرنامج بيتفتح من السيرفر نفسه، العناوين النسبية (api/…) بتشتغل.
   في تطبيق الأندرويد البرنامج بيتحمّل من أصل داخلي (appassets)، فمحتاج عنوان
   السيرفر كامل. بيتحفظ في localStorage وبيتظبط من كارت «سيرفر العيادة». */
const SRVBASE_KEY = 'clinic_srv_base';
function srvBase() { try { return (localStorage.getItem(SRVBASE_KEY) || '').trim().replace(/\/+$/, ''); } catch (e) { return ''; } }
function srvSetBase(u) {
  const v = String(u || '').trim().replace(/\/+$/, '');
  try { if (v) localStorage.setItem(SRVBASE_KEY, v); else localStorage.removeItem(SRVBASE_KEY); } catch (e) { }
  SRV.on = false; SRV.pulled = false; SRVINFO = null;
  return v;
}
function apiUrl(p) { const b = srvBase(); return b ? b + '/' + p : p; }
function joinUrl() { return apiUrl('join'); }

async function srvProbe() {
  try {
    const r = await fetch(apiUrl('api/health'), { cache: 'no-store' });
    if (!r.ok) return false;
    const j = await r.json();
    if (!j || !j.ok) return false;
    SRV.on = true; SRV.version = j.version || 0;
    return true;
  } catch (e) { SRV.on = false; return false; }
}
function applyRemote(remote, withMed) {
  if (!remote) return;
  applyingRemote = true;
  try {
    if (remote.clinic) db.clinic = Object.assign({}, db.clinic, remote.clinic);
    if (remote.settings) {
      const keep = {};
      DEVICE_PREFS.forEach(k => { if (k in db.settings) keep[k] = db.settings[k]; });
      db.settings = Object.assign({}, db.settings, remote.settings, keep);
    }
    db.patients = mergePatientsLocal(db.patients, remote.patients || []);
    db.appts = mergeById(db.appts, remote.appts || []);
    db.drugs = mergeById(db.drugs, remote.drugs || []);
    db.users = mergeById(db.users, remote.users || []);
    db.audit = mergeById(db.audit, remote.audit || []).sort((a, b) => tsOf(b) - tsOf(a)).slice(0, 3000);
    if (withMed && MEDKEY) {
      db.visits = mergeById(db.visits, remote.visits || []);
      MEDEXTRA.complaints = Object.assign({}, MEDEXTRA.complaints, remote.cx || {});
    }
    const dupes = fixQueueDupes();
    save();
    if (dupes.length) {
      try {
        toast('اتظبط ' + dupes.length + ' دور مكرر — اللي حجز الأول أخد الرقم، والتاني أخد أول رقم فاضي');
        audit('ترقيم أدوار مكررة', dupes.map(d => d.name + ': ' + d.from + ' ← ' + d.to).join(' | '));
      } catch (e) { }
    }
  } finally { applyingRemote = false; }
}
async function srvPull(force) {
  if (!SRV.on) return false;
  try {
    const r = await fetch(apiUrl('api/state?med=' + (MEDKEY ? 1 : 0)), { cache: 'no-store' });
    if (!r.ok) return false;
    const j = await r.json();
    if (!j || typeof j.version !== 'number') return false;
    if (!force && j.version === SRV.version && SRV.last) return false;
    applyRemote(j.state, !!MEDKEY);
    SRV.version = j.version; SRV.last = new Date(); SRV.pulled = true;
    return true;
  } catch (e) { return false; }
}
let pushTimer = null;
function srvPushSoon() {
  if (!SRV.on || applyingRemote) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(srvPush, 400);
}
async function srvPush(retry) {
  if (!SRV.on || SRV.busy) return;
  /* مفيش كتابة على السيرفر قبل أول سحب ناجح: جهاز لسه مفتوح وماسحبش
     ماينفعش يبعت نسخة ناقصة تكتب فوق بيانات العيادة. */
  if (!SRV.pulled) return;
  /* جهاز فاضي تمامًا (مفيش مستخدمين ولا مرضى) مش بيبعت — حماية من المسح بالغلط */
  if (!db.users.length && !db.patients.length && !db.appts.length) return;
  SRV.busy = true;
  try {
    const settings = Object.assign({}, db.settings);
    DEVICE_PREFS.forEach(k => { delete settings[k]; });
    const body = {
      med: !!MEDKEY,
      base: SRV.version,
      state: {
        clinic: db.clinic, settings: settings, patients: db.patients, appts: db.appts,
        drugs: db.drugs, users: db.users, audit: db.audit.slice(0, 1000),
        visits: MEDKEY ? db.visits : [], cx: MEDKEY ? MEDEXTRA.complaints : {}
      }
    };
    const r = await fetch(apiUrl('api/state'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 409) {
      /* في تعديل تاني على السيرفر بعد آخر سحب: نسحب ونندمج وبعدين نبعت مرة واحدة بس */
      SRV.busy = false;
      await srvPull(true);
      if (!retry) return srvPush(true);
      return;
    }
    if (r.ok) { const j = await r.json(); if (j && j.version) { SRV.version = j.version; SRV.last = new Date(); markSynced(); } }
  } catch (e) { } finally { SRV.busy = false; }
}
let SRVINFO = null, srvInfoBusy = false, srvInfoFailed = false;
function srvInfoLoad(force) {
  if (!SRV.on || srvInfoBusy) return Promise.resolve(SRVINFO);
  if (SRVINFO && !force) return Promise.resolve(SRVINFO);
  if (srvInfoFailed && !force) return Promise.resolve(SRVINFO);
  srvInfoBusy = true;
  return fetch(apiUrl('api/info'), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j) { SRVINFO = j; srvInfoFailed = false; } else { srvInfoFailed = true; } })
    .catch(function () { srvInfoFailed = true; })
    .then(function () { srvInfoBusy = false; return SRVINFO; });
}
const arDate = iso => { try { return new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso || '—'; } };

/* ---------------- بيانات الطبيب (بتظهر في هيدر الروشتة) ----------------
   بتتخزن على حساب المستخدم نفسه (u.profile) عشان لو فيه أكتر من دكتور
   كل واحد ببياناته وروشته. أي حقل فاضي بيرجع للبيانات العامة في الإعدادات. */
function doctorOf(visit) {
  const u = (visit && visit.doctorId) ? db.users.find(x => x.id === visit.doctorId)
    : (visit && visit.doctor ? db.users.find(x => x.role === 'doctor' && x.name === visit.doctor) : null);
  const p = (u && u.profile) || {};
  const c = db.clinic || {};
  return {
    name: (u && u.name) || (visit && visit.doctor) || c.doctor || '',
    title: p.title || '',
    spec: p.spec || c.spec || '',
    creds: p.creds || '',
    hours: p.hours || '',
    address: p.address || c.address || '',
    phone: p.phone || c.phone || '',
    license: p.license || '',
    logo: p.logo || c.logo || ''
  };
}
function doctorCardHTML(d, cls) {
  const nm = String(d.name || '').replace(/^\s*(أ\.?د\.?|د\.?|أستاذ|prof\.?|dr\.?)\s*/i, '').trim();
  if (!nm) return (d.spec || d.creds || d.hours || d.address || d.phone) ?
    (d.spec ? '<div class="rx-cmeta">' + A_esc(d.spec) + '</div>' : '') +
    (d.creds ? '<div class="rx-cmeta rx-creds">' + A_esc(d.creds) + '</div>' : '') +
    (d.hours ? '<div class="rx-cmeta">مواعيد العيادة: ' + A_esc(d.hours) + '</div>' : '') +
    ((d.address || d.phone) ? '<div class="rx-cmeta">' + A_esc(d.address || '') + (d.phone ? (d.address ? ' · ' : '') + 'ت: ' + A_esc(d.phone) : '') + '</div>' : '') : '';
  return '<div class="' + (cls || 'rx-cdoc') + '">' +
    (d.title ? A_esc(d.title) + ' ' : '') + A_esc(d.name) + '</div>' +
    (d.spec ? '<div class="rx-cmeta">' + A_esc(d.spec) + '</div>' : '') +
    (d.creds ? '<div class="rx-cmeta rx-creds">' + A_esc(d.creds) + '</div>' : '') +
    (d.hours ? '<div class="rx-cmeta">مواعيد العيادة: ' + A_esc(d.hours) + '</div>' : '') +
    ((d.address || d.phone) ? '<div class="rx-cmeta">' + A_esc(d.address || '') + (d.phone ? (d.address ? ' · ' : '') + 'ت: ' + A_esc(d.phone) : '') + '</div>' : '') +
    (d.license ? '<div class="rx-cmeta">ترخيص: ' + A_esc(d.license) + '</div>' : '');
}
const A_esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function doctorSheet(id) {
  const u = db.users.find(x => x.id === id) || {};
  const pr = u.profile || {};
  sheet('بيانات الطبيب — ' + (u.name || ''),
    field('اللقب / الدرجة', input('title', pr.title, 'placeholder="أ.د / د. / أستاذ"')) +
    field('التخصص', input('spec', pr.spec, 'placeholder="مثال: باطنة وأمراض القلب"')) +
    field('الشهادات / الجامعة', textarea('creds', pr.creds, 'rows="2" placeholder="مثال: بكالوريوس طب القصر العيني — دكتوراه القلب، جامعة عين شمس"')) +
    field('مواعيد العيادة', input('hours', pr.hours, 'placeholder="السبت والثلاثاء ٥–٩ م"')) +
    '<div class="grid2">' + field('تليفون العيادة', input('phone', pr.phone)) + field('رقم الترخيص (اختياري)', input('license', pr.license)) + '</div>' +
    field('عنوان العيادة', input('address', pr.address)) +
    '<p class="hint">البيانات دي بتظهر تحت اسم الطبيب في الروشتة المطبوعة والتذكرة والإيصال. أي خانة تسيبها فاضية بتاخد القيمة العامة من إعدادات العيادة.</p>',
    { saveAct: 'save-doctor', saveLabel: 'حفظ' });
  q('#sheetHost').dataset.doc = id || '';
}
function saveDoctor() {
  const f = collect(q('#sheetHost'));
  const id = q('#sheetHost').dataset.doc;
  const u = db.users.find(x => x.id === id); if (!u) return;
  u.profile = {
    title: f.title || '', spec: f.spec || '', creds: f.creds || '', hours: f.hours || '',
    phone: f.phone || '', license: f.license || '', address: f.address || '', logo: (u.profile || {}).logo || ''
  };
  u.updatedAt = nowISO();
  save(); closeSheet(); render(); audit('تعديل بيانات طبيب', u.name);
  toast('اتحفظت بيانات الطبيب');
}
function doctorsCard() {
  const docs = db.users.filter(u => u.role === 'doctor' || (u.profile && (u.profile.spec || u.profile.creds)));
  if (!docs.length) return '<p class="muted" style="font-size:12.5px">مفيش دكاترة مسجلين. ضيف دكتور من «المستخدمين والصلاحيات» الأول، وبعدين تكتب بياناته هنا.</p>';
  return docs.map(function (u) {
    const d = doctorOf({ doctorId: u.id });
    return '<div class="r-row"><span>' + esc((d.title ? d.title + ' ' : '') + d.name) +
      '<div class="muted" style="font-size:11.5px">' + esc(d.spec || 'من غير تخصص') + (d.creds ? ' · ' + esc(d.creds.slice(0, 40)) : '') + '</div></span>' +
      '<button class="btn ghost sm" data-act="edit-doctor" data-id="' + u.id + '">تعديل</button></div>';
  }).join('');
}

/* ---------------- الاستشارة (متابعة بعد الكشف) ----------------
   الاستشارة بتتخزن كموعد في نفس جدول المواعيد بنوع 'consult' ومربوطة
   بالكشف الأصلي (srcApptId)، فبتظهر في الدور وبتتزامن مع السيرفر
   من غير أي تغيير في صيغة البيانات. */
function openUrl(u) { try { if (window.AndroidApp && AndroidApp.openUrl) { AndroidApp.openUrl(u); return; } } catch (e) { } window.open(u, '_blank'); }
function crowdN() { const v = num(db.settings.crowdN); return v > 0 ? v : 8; }
function crowdMin() { const v = num(db.settings.crowdMin); return v > 0 ? v : 45; }
function consultFee() { const v = num(db.settings.consultFee); return v > 0 ? v : num(db.settings.fee); }
function consultDays() { const v = num(db.settings.consultDays); return v > 0 ? v : 7; }
function consultOfVisit(visitId) { return db.appts.find(a => a.type === 'consult' && a.srcVisitId === visitId && a.status !== 'cancelled') || null; }
function consultsToday() { const d = dateKey(); return db.appts.filter(a => a.type === 'consult' && a.status !== 'cancelled' && a.date === d); }
function consultsLate() { const d = dateKey(); return db.appts.filter(a => a.type === 'consult' && a.status === 'booked' && a.date && a.date < d); }
function makeConsult(fromAppt, visit, o) {
  o = o || {};
  const date = o.date || dateKey();
  const c = {
    id: uid('a'), patientId: (visit && visit.patientId) || (fromAppt && fromAppt.patientId),
    date: date, time: o.time || '', queueNo: nextQueue(date),
    type: 'consult', status: 'booked',
    fee: o.fee != null ? num(o.fee) : consultFee(), paid: false, pay: 'cash',
    srcApptId: (fromAppt && fromAppt.id) || '', srcVisitId: (visit && visit.id) || '',
    note: o.note || '', createdAt: nowISO(), updatedAt: nowISO(), by: (me() || {}).name || ''
  };
  db.appts.push(c);
  audit('حجز استشارة متابعة', ((patient(c.patientId) || {}).name || '') + ' — ' + date + (c.time ? ' ' + c.time : ''));
  return c;
}

/* ---------------- حالة المزامنة + نسخ محلية على الموبايل ---------------- */
const LSYNC_KEY = 'clinic_last_sync';
const LBK_KEY = 'clinic_local_bk';
function lastSyncAt() { try { return Number(localStorage.getItem(LSYNC_KEY) || 0); } catch (e) { return 0; } }
function markSynced() { try { localStorage.setItem(LSYNC_KEY, String(Date.now())); } catch (e) { } }
function pendingCount() {
  const t = lastSyncAt();
  const chk = r => tsOf(r) > t;
  return db.patients.filter(chk).length + db.appts.filter(chk).length + db.visits.filter(chk).length +
    db.drugs.filter(chk).length + db.users.filter(chk).length;
}
function localSnapshots() { try { const l = JSON.parse(localStorage.getItem(LBK_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function localBackup() {
  try {
    const snap = { at: nowISO(), by: (me() || {}).name || '', db: plainDB(), visits: MEDKEY ? db.visits : [], cx: MEDEXTRA.complaints || {} };
    const list = localSnapshots();
    list.unshift(snap);
    while (list.length > 5) list.pop();
    localStorage.setItem(LBK_KEY, JSON.stringify(list));
    audit('نسخة احتياطية على الموبايل', '');
    return true;
  } catch (e) { return false; }
}
function localRestore(i) {
  const list = localSnapshots();
  const s = list[Number(i)];
  if (!s || !s.db) return false;
  const keep = {};
  DEVICE_PREFS.forEach(k => { if (k in db.settings) keep[k] = db.settings[k]; });
  db.patients = s.db.patients || []; db.appts = s.db.appts || []; db.drugs = s.db.drugs || [];
  db.users = s.db.users || []; db.audit = s.db.audit || []; db.clinic = s.db.clinic || db.clinic;
  db.settings = Object.assign({}, db.settings, s.db.settings || {}, keep);
  if (s.visits && MEDKEY) { db.visits = s.visits; MEDEXTRA.complaints = s.cx || {}; }
  save(); render();
  audit('استرجاع نسخة محلية', s.at || '');
  return true;
}

/* ---------------- قاعدة تعارض الأدوار (حجزين بنفس الرقم) ----------------
   القاعدة المعلنة: اللي حجز الأول (createdAt الأقدم) بياخد الرقم،
   والتاني بياخد أول رقم فاضي بعده في نفس اليوم. مفيش حجز بيضيع. */
function fixQueueDupes() {
  const fixed = [];
  const byDate = {};
  const list = db.appts.filter(a => a && a.status !== 'cancelled')
    .sort((a, b) => String(a.createdAt || a.updatedAt || '').localeCompare(String(b.createdAt || b.updatedAt || '')));
  list.forEach(a => {
    const k = a.date || '';
    byDate[k] = byDate[k] || {};
    const no = Number(a.queueNo) || 0;
    if (no && !byDate[k][no]) { byDate[k][no] = a.id; return; }
    let n = 1; while (byDate[k][n]) n++;
    fixed.push({ id: a.id, name: (patient(a.patientId) || {}).name || '', from: no, to: n });
    a.queueNo = n; a.updatedAt = nowISO();
    byDate[k][n] = a.id;
  });
  return fixed;
}

function srvStatusLine() {
  const online = (typeof navigator === 'undefined' || navigator.onLine !== false) && SRV.on;
  return online ? 'متصل بالسيرفر ✓' : 'أوفلاين — البيانات بتتحفظ على الجهاز';
}

function srvLinkSheet() {
  const cur = srvBase();
  const body = field('عنوان سيرفر العيادة',
    input('base', cur, 'placeholder="http://192.168.1.5:8080" dir="ltr" style="direction:ltr"'),
    'العنوان اللي ظاهر في الشاشة السودة على جهاز السيرفر (زي http://192.168.1.5:8080). سيبها فاضية لو البرنامج مفتوح من السيرفر نفسه.');
  sheet('ربط سيرفر العيادة', body, {
    saveAct: 'srv-save-base', saveLabel: 'ربط'
  });
}
async function srvSaveBase() {
  const f = collect(q('#sheetHost'));
  const v = srvSetBase(f.base || '');
  closeSheet();
  toast(v ? 'اتربط بالسيرفر — بجرب الاتصال…' : 'البرنامج بقى أوفلاين على الجهاز ده');
  const ok = await srvProbe();
  if (ok) { await srvPull(true); markSynced(); toast('متصل ✓ والمزامنة شغالة'); }
  else if (v) toast('مش قادر أوصل للعنوان ده — اتأكد إن السيرفر شغال ونفس الشبكة');
  SRVINFO = null; render();
}

function srvSyncNow() {
  if (!SRV.on) { srvProbe().then(function (ok) { if (!ok) { toast('مفيش اتصال بالسيرفر — البيانات محفوظة على الجهاز'); return; } srvPull(true).then(function () { return srvPush(); }).then(function () { markSynced(); SRVINFO = null; render(); toast('اتزامنت'); }); }); return; }
  srvPull(true).then(function () { return srvPush(); }).then(function () { markSynced(); SRVINFO = null; render(); toast('اتزامنت ✓'); });
}

function localBackupList() {
  const l = localSnapshots();
  if (!l.length) return '<p class="muted" style="font-size:12.5px">مفيش نسخ محلية لسه. اضغط «نسخة احتياطية على الموبايل».</p>';
  return l.map((s, i) => '<div class="r-row"><span>' + esc(arDate(s.at)) + ' · ' + esc(s.by || '') + '</span>' +
    '<button class="btn ghost sm" data-act="local-restore" data-id="' + i + '">استرجاع</button></div>').join('');
}

function srvCard() {
  const online = SRV.on;
  const pend = pendingCount();
  const ls = lastSyncAt();
  let head = '<div class="r-row"><span>الحالة</span><b>' + esc(srvStatusLine()) + '</b></div>' +
    '<div class="r-row"><span>عنوان السيرفر</span><b style="direction:ltr;font-size:11.5px">' + esc(srvBase() || 'الجهاز ده (نفس السيرفر)') + '</b></div>' +
    '<div class="r-row"><span>عمليات مستنية الرفع</span><b>' + pend + '</b></div>' +
    '<div class="r-row"><span>آخر مزامنة ناجحة</span><b>' + (ls ? esc(arDate(new Date(ls).toISOString())) : '—') + '</b></div>';
  if (!online) {
    return head +
      '<div class="btns" style="margin-top:10px">' +
      '<button class="btn primary sm" data-act="srv-link">ربط سيرفر العيادة</button>' +
      '<button class="btn ghost sm" data-act="srv-sync">مزامنة الآن</button>' +
      '<button class="btn ghost sm" data-act="local-backup">نسخة احتياطية على الموبايل</button>' +
      '</div>' +
      '<p class="hint">البرنامج شغال أوفلاين: كل حاجة بتتحفظ على الجهاز ده، وأول ما يتوصل بسيرفر العيادة بيتبعت اللي ناقص ويتنزّل اللي جديد — من غير ما يتلغي أي شغل.</p>' +
      '<h4 style="margin:12px 0 4px;font-size:13px">النسخ المحلية على الجهاز</h4>' + localBackupList();
  }
  if (!SRVINFO && !srvInfoFailed) { srvInfoLoad(false).then(function () { render(); }); }
  const I = SRVINFO || {};
  const lb = I.lastBackup || {};
  return head +
    '<div class="r-row"><span>إصدار البرنامج على السيرفر</span><b>' + esc(I.ver || '—') + '</b></div>' +
    '<div class="r-row"><span>نسخة البيانات</span><b>' + SRV.version + '</b></div>' +
    '<div class="r-row"><span>آخر نسخة احتياطية على السيرفر</span><b>' + (lb.at ? esc(arDate(lb.at)) + ' · ' + esc(lb.tag || '') : '—') + '</b></div>' +
    '<div class="r-row"><span>النسخ الاحتياطية</span><b>' + num(I.backups) + ' + ' + num(I.dbSnapshots) + ' نسخة قاعدة بيانات</b></div>' +
    '<div class="btns" style="margin-top:10px">' +
    '<button class="btn primary sm" data-act="srv-sync">مزامنة الآن</button>' +
    '<button class="btn ghost sm" data-act="srv-link">تغيير السيرفر</button>' +
    '<button class="btn ghost sm" data-act="local-backup">نسخة احتياطية على الموبايل</button>' +
    '<button class="btn ghost sm" data-act="srv-backup">نسخة احتياطية على السيرفر</button>' +
    '<button class="btn ghost sm" data-act="srv-update">تحديث البرنامج</button>' +
    '<button class="btn ghost sm" data-act="srv-update-file">تحديث من ملف</button>' +
    '<button class="btn ghost sm" data-act="srv-rollback">رجوع للنسخة السابقة</button>' +
    '<button class="btn ghost sm" data-act="srv-join">صفحة الانضمام (QR)</button>' +
    '</div>' +
    '<input type="file" id="updFile" accept=".zip" style="display:none">' +
    '<h4 style="margin:12px 0 4px;font-size:13px">النسخ المحلية على الجهاز</h4>' + localBackupList() +
    '<p class="hint">التحديث بياخد نسخة احتياطية الأول وبيستبدل ملفات البرنامج بس — البيانات مش بتتلمس.</p>';
}

/* ---------------- البريد اليومي (ملخص + نسخة احتياطية) ---------------- */
const EMAIL_Q = 'clinic_email_queue_v1';
let EMAIL_INFO = null;

function emailQueue() { try { return JSON.parse(localStorage.getItem(EMAIL_Q) || '[]'); } catch (e) { return []; } }
function emailQueueAdd(item) {
  const q = emailQueue(); q.push(item); try { localStorage.setItem(EMAIL_Q, JSON.stringify(q.slice(-20))); } catch (e) { }
}
function emailQueueClear() { try { localStorage.removeItem(EMAIL_Q); } catch (e) { } }

function daySummaryForEmail() {
  const d = dateKey();
  const appts = db.appts.filter(a => a.date === d && a.status !== 'cancelled');
  const paid = appts.filter(a => a.paid);
  const total = paid.reduce((s, a) => s + num(a.fee), 0);
  const consults = appts.filter(a => a.type === 'consult').length;
  const ins = appts.filter(a => a.insurerId);
  const insShare = ins.reduce((s, a) => s + num(a.companyShare), 0);
  const NL = String.fromCharCode(10);
  return ['ملخص يوم ' + d,
    '• عدد المرضى: ' + appts.length + ' (كشوف ' + (appts.length - consults) + ' · استشارات ' + consults + ')',
    '• المحصل: ' + money(total),
    (ins.length ? '• تأمين: ' + ins.length + ' حالة · حصة الشركات ' + money(insShare) : ''),
    '• المرضى المسجلين: ' + db.patients.length + ' · الزيارات: ' + db.visits.length,
    '', 'النسخة الاحتياطية الكاملة في المرفق.', '— برنامج العيادة'].filter(Boolean).join(NL);
}

function backupPayloadB64() {
  const json = JSON.stringify({ app: 'clinic', ver: APPVER, savedAt: nowISO(), state: plainDB() }, null, 0);
  return btoa(unescape(encodeURIComponent(json)));
}

function emailCardHTML() {
  const e = EMAIL_INFO || { enabled: false, time: '21:00', from: '', to: '', hasPass: false, host: 'smtp.gmail.com', port: 465 };
  const q = emailQueue().length;
  const srv = SRV.on && srvBase();
  return '<div class="card" data-sec="backup">' +
    '<h3>' + ico('cloud') + 'البريد اليومي (ملخص + نسخة احتياطية)</h3>' +
    (srv ? '' : '<p class="hint" style="margin-top:0">الإرسال بيتم من سيرفر العيادة، فلازم تربط السيرفر الأول (كارت «سيرفر العيادة» تحت). لحد ما تربطه، الطلبات بتتحفظ في طابور وتتبعت أول ما يتوصل.</p>') +
    field('بريد المرسل (Gmail)', input('emFrom', e.from, 'dir="ltr" inputmode="email" placeholder="name@gmail.com"')) +
    field('بريد المستلم', input('emTo', e.to || e.from, 'dir="ltr" inputmode="email" placeholder="نفس المرسل لو فاضي"')) +
    '<div class="grid2">' +
    field('كلمة سر التطبيق', '<input type="password" data-f="emPass" dir="ltr" placeholder="' + (e.hasPass ? '•••••• محفوظة' : '16 حرف من جوجل') + '">') +
    field('وقت الإرسال اليومي', '<input type="time" data-f="emTime" value="' + esc(e.time || '21:00') + '">') +
    '</div>' +
    field('مفتاح الإرسال اليومي', '<label class="sw-row"><input type="checkbox" data-f="emOn"' + (e.enabled ? ' checked' : '') + '><span>مفعّل — يبعت كل يوم في الوقت المحدد</span></label>') +
    '<div class="quick" style="margin-top:6px">' +
    '<button class="btn ghost" data-act="email-save">حفظ إعدادات البريد</button>' +
    '<button class="btn primary" data-act="email-send">ابعت نسخة دلوقتي</button>' +
    '</div>' +
    (q ? '<div class="muted" style="font-size:12px;margin-top:6px">في ' + q + ' طلب في الطابور مستني اتصال بالسيرفر.</div>' : '') +
    '<div id="emLog" class="em-log">' + emailLogHTML() + '</div>' +
    '</div>';
}

function emailErrAr(t) {
  const s = String(t || '');
  if (/535|BadCredentials|Username and Password not accepted|AUTH/i.test(s)) return 'بيانات الدخول غلط — اتأكد من بريد المرسل وكلمة سر التطبيق (App Password)';
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(s)) return 'مش لاقي سيرفر البريد — اتأكد من اتصال النت';
  if (/ETIMEDOUT|timeout/i.test(s)) return 'السيرفر مش بيرد — جرب تاني بعد شوية';
  if (/ECONNREFUSED/i.test(s)) return 'السيرفر رافض الاتصال — اتأكد من المنفذ (465 أو 587)';
  if (/certificate|self.signed|SSL|TLS/i.test(s)) return 'مشكلة في شهادة الأمان';
  if (/550|551|553|RCPT/i.test(s)) return 'بريد المستلم مرفوض — اتأكد من العنوان';
  return shortErr(s);
}

function shortErr(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  if (t.length <= 110) return t;
  return t.slice(0, 107) + '…';
}

function emailLogHTML() {
  const e = EMAIL_INFO;
  if (!e) return '<div class="muted" style="font-size:12px;padding:8px 0">بتحميل سجل الإرسال…</div>';
  const log = e.log || [];
  if (!log.length) return '<div class="muted" style="font-size:12px;padding:8px 0">مفيش محاولات إرسال لسه.</div>';
  return log.slice(0, 6).map(function (x) {
    return '<div class="em-row ' + (x.ok ? 'ok' : 'bad') + '">' +
      '<b>' + (x.ok ? '✓ اتبعت' : '✕ فشل') + '</b>' +
      '<span>' + esc((x.at || '').replace('T', ' ').slice(0, 16)) + ' · ' + esc(x.reason === 'daily' ? 'تلقائي' : 'يدوي') + '</span>' +
      (x.error ? '<em title="' + esc(shortErr(x.error)) + '">' + esc(emailErrAr(x.error)) + '</em>' : '') + '</div>';
  }).join('');
}

function emailLoad() {
  if (!SRV.on || !srvBase()) { EMAIL_INFO = null; return Promise.resolve(null); }
  return Promise.all([
    fetch(apiUrl('api/email/config'), { cache: 'no-store' }).then(r => r.ok ? r.json() : null),
    fetch(apiUrl('api/email/log'), { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
  ]).then(function (a) {
    const cfg = (a[0] && a[0].config) || null;
    const lg = (a[1] && a[1].log) || [];
    EMAIL_INFO = cfg ? Object.assign({}, cfg, { log: lg }) : null;
    const box = q('#emLog'); if (box) box.innerHTML = emailLogHTML();
    return EMAIL_INFO;
  }).catch(function () { EMAIL_INFO = null; return null; });
}

async function emailSave() {
  const g = k => { const el = q('#app [data-f="' + k + '"]'); return el ? el.value : undefined; };
  const body = {
    enabled: !!(q('#app [data-f="emOn"]') || {}).checked,
    from: (g('emFrom') || '').trim(),
    to: (g('emTo') || '').trim(),
    time: g('emTime') || '21:00'
  };
  const pass = g('emPass');
  if (pass) body.pass = pass;
  if (!body.from) { toast('اكتب بريد المرسل'); return; }
  if (!SRV.on || !srvBase()) { toast('اربط سيرفر العيادة الأول'); return; }
  try {
    const r = await fetch(apiUrl('api/email/config'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (j && j.ok) { EMAIL_INFO = Object.assign({}, j.config, { log: (EMAIL_INFO || {}).log || [] }); audit('حفظ إعدادات البريد', body.from); toast('اتحفظت إعدادات البريد'); render(); }
    else toast('الحفظ فشل');
  } catch (e) { toast('مش قادر أوصل للسيرفر'); }
}

async function emailSendNow() {
  const item = { at: nowISO(), text: daySummaryForEmail() };
  if (!SRV.on || !srvBase()) { emailQueueAdd(item); toast('مفيش سيرفر — الطلب اتحفظ في الطابور'); render(); return; }
  try { await srvPush(); } catch (e) { }
  try {
    const r = await fetch(apiUrl('api/email/send'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: 'نسخة العيادة اليومية' }) });
    const j = await r.json();
    if (j && j.ok) { toast('اتبعت على البريد'); audit('إرسال نسخة بالبريد', ''); }
    else { emailQueueAdd(item); toast('الإرسال فشل — اتحفظ في الطابور: ' + ((j && j.error) || '')); }
  } catch (e) { emailQueueAdd(item); toast('مش قادر أوصل للسيرفر — الطلب في الطابور'); }
  emailLoad();
}

async function emailFlushQueue() {
  const qq = emailQueue(); if (!qq.length || !SRV.on || !srvBase()) return;
  try {
    const r = await fetch(apiUrl('api/email/send'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: 'نسخة العيادة اليومية (من الطابور)' }) });
    const j = await r.json();
    if (j && j.ok) { emailQueueClear(); toast('اتبعتت النسخ اللي في الطابور'); }
  } catch (e) { }
}

async function srvBackupNow() {
  try {
    const r = await fetch(apiUrl('api/backup'), { method: 'POST' });
    const j = await r.json();
    if (j && j.ok) { toast('اتعملت نسخة احتياطية'); audit('نسخة احتياطية', j.file || ''); }
    else toast('النسخة الاحتياطية فشلت');
  } catch (e) { toast('مش قادر أوصل للسيرفر'); }
  await srvInfoLoad(true); render();
}

async function srvUpdateCheck() {
  let j = null;
  try {
    const r = await fetch(apiUrl('api/update/check'), { method: 'POST' });
    j = await r.json();
  } catch (e) { return uiAlert('error', 'مش قادر يتحقق من التحديث', 'اتأكد إن السيرفر شغال والإنترنت متاح على الجهاز اللي عليه السيرفر.'); }
  if (!j || !j.ok) return uiAlert('error', 'التحديث مش متاح', (j && j.error) || 'حاول تاني بعد شوية.');
  if (!j.newer) return uiAlert('success', 'أنت على آخر إصدار', 'الإصدار اللي عندك (' + (j.current || (SRVINFO && SRVINFO.ver) || '') + ') هو آخر إصدار معتمد.');
  const okGo = await uiConfirm('فيه إصدار جديد ' + j.latest, 'البرنامج هينزّل التحديث، ياخد نسخة احتياطية من البيانات الأول، يقفل، يستبدل ملفات البرنامج بس، ويفتح تاني. البيانات مش بتتلمس. تحب نكمل؟', { okText: 'حدّث' });
  if (!okGo) return;
  toast('بنزّل التحديث… ممكن ياخد دقيقة');
  try {
    const r2 = await fetch(apiUrl('api/update/apply'), { method: 'POST' });
    const j2 = await r2.json();
    if (j2 && j2.ok) { audit('تحديث البرنامج', (j2.from || '') + ' ← ' + (j2.to || '')); return uiAlert('success', 'التحديث اتطبق', 'البرنامج هيفتح تاني لوحده بعد لحظات. لو مافتحش، دبل كليك على start.cmd.'); }
    return uiAlert('error', 'التحديث فشل', (j2 && j2.error) || 'البيانات زي ما هي. حاول تاني أو استخدم «تحديث من ملف».');
  } catch (e) { return uiAlert('error', 'التحديث فشل', 'الاتصال بالسيرفر اتقطع أثناء التحديث. البيانات زي ما هي — افتح البرنامج تاني وشوف.'); }
}

async function srvUpdateFromFile(file) {
  if (!file) return;
  const okGo = await uiConfirm('تحديث من ملف', 'هيتم التحقق من الملف، وأخذ نسخة احتياطية، واستبدال ملفات البرنامج بس. البيانات مش بتتلمس. نكمل؟', { okText: 'حدّث' });
  if (!okGo) return;
  toast('بنرفع الملف…');
  try {
    const r = await fetch(apiUrl('api/update/file'), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
    const j = await r.json();
    if (j && j.ok) return uiAlert('success', 'التحديث اتطبق', 'البرنامج هيفتح تاني لوحده بعد لحظات.');
    return uiAlert('error', 'التحديث فشل', (j && j.error) || 'الملف مش صالح.');
  } catch (e) { return uiAlert('error', 'التحديث فشل', 'الاتصال اتقطع أثناء رفع الملف.'); }
}

async function srvRollback() {
  const okGo = await uiConfirm('رجوع للنسخة السابقة', 'هيرجع ملفات البرنامج اللي كانت قبل آخر تحديث. البيانات الحالية بتتنسخ الأول وبعدين ترجع قاعدة البيانات اللي قبل التحديث. متأكد؟', { danger: true, okText: 'ارجع' });
  if (!okGo) return;
  try {
    const r = await fetch(apiUrl('api/update/rollback'), { method: 'POST' });
    const j = await r.json();
    if (j && j.ok) { audit('رجوع للنسخة السابقة', String(j.to || '')); return uiAlert('success', 'رجعت للنسخة السابقة', 'البرنامج هيفتح تاني لوحده بعد لحظات.'); }
    return uiAlert('error', 'الرجوع فشل', (j && j.error) || 'مفيش نسخة سابقة محفوظة.');
  } catch (e) { return uiAlert('error', 'الرجوع فشل', 'الاتصال بالسيرفر اتقطع.'); }
}

/* ---------------- medical attachments (IndexedDB) ---------------- */
const ATT_KIND = { ray: 'أشعة', lab: 'تحليل', report: 'تقرير' };
let idbP = null;
function openIDB() {
  if (idbP) return idbP;
  idbP = new Promise(function (res, rej) {
    const r = indexedDB.open('clinic_files_v1', 1);
    r.onupgradeneeded = function (e) {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('files')) {
        const st = d.createObjectStore('files', { keyPath: 'id' });
        st.createIndex('patientId', 'patientId');
      }
    };
    r.onsuccess = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
  });
  return idbP;
}
async function idbPut(rec) {
  const d = await openIDB();
  return new Promise(function (res, rej) {
    const tx = d.transaction('files', 'readwrite');
    tx.objectStore('files').put(rec);
    tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
  });
}
async function idbByPatient(pid) {
  const d = await openIDB();
  return new Promise(function (res, rej) {
    const out = [];
    const req = d.transaction('files').objectStore('files').index('patientId').openCursor(IDBKeyRange.only(pid));
    req.onsuccess = function (e) {
      const c = e.target.result;
      if (c) { out.push(c.value); c.continue(); } else res(out.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    };
    req.onerror = function () { rej(req.error); };
  });
}
async function idbGet(id) {
  const d = await openIDB();
  return new Promise(function (res, rej) {
    const req = d.transaction('files').objectStore('files').get(id);
    req.onsuccess = function () { res(req.result); };
    req.onerror = function () { rej(req.error); };
  });
}
async function idbDel(id) {
  const d = await openIDB();
  return new Promise(function (res, rej) {
    const tx = d.transaction('files', 'readwrite');
    tx.objectStore('files').delete(id);
    tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
  });
}
function resizeImage(file, maxW, q) {
  return new Promise(function (res, rej) {
    const rd = new FileReader();
    rd.onload = function () {
      const img = new Image();
      img.onload = function () {
        const sc = Math.min(1, maxW / img.width);
        const w = Math.round(img.width * sc), h = Math.round(img.height * sc);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        c.toBlob(function (b) { b ? res({ blob: b, mime: 'image/jpeg' }) : rej(new Error('resize')); }, 'image/jpeg', q);
      };
      img.onerror = rej;
      img.src = rd.result;
    };
    rd.onerror = rej;
    rd.readAsDataURL(file);
  });
}


/* ---------------- follow-up booking ---------------- */

/* ---------------- reports ---------------- */

/* ---------------- drugs ---------------- */
let dSearch = '', dSpec = '';

/* ---------------- settings ---------------- */

function exportData() {
  const json = JSON.stringify(db, null, 2);
  /* في تطبيق الأندرويد بنحفظ الملف عن طريق أندرويد نفسه (مفيش تنزيل في الـWebView) */
  try {
    if (window.AndroidApp && AndroidApp.saveFile) {
      AndroidApp.saveFile('clinic-backup-' + dateKey() + '.json', btoa(unescape(encodeURIComponent(json))));
      audit('تنزيل نسخة احتياطية', '');
      toast('اتحفظت في التنزيلات');
      return;
    }
  } catch (e) { }
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'clinic-backup-' + dateKey() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  audit('تنزيل نسخة احتياطية', '');
  toast('تم تنزيل النسخة الاحتياطية');
}

function importData(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const obj = JSON.parse(rd.result);
      /* الملف ممكن يكون: تصدير البرنامج مباشرة، أو نسخة السيرفر، أو مرفق الإيميل —
         كله نفس البيانات بس متغلفة بشكل مختلف. */
      const data = (obj && obj.state && Array.isArray(obj.state.patients)) ? obj.state
        : (obj && Array.isArray(obj.patients) ? obj : null);
      if (!data) throw new Error('bad');
      const fromMail = !!(obj && obj.app === 'clinic');
      uiConfirm('استرجاع من نسخة', 'هيتم استبدال بيانات الجهاز بالنسخة المستوردة (' + data.patients.length + ' مريض). البيانات الحالية بتتحفظ في نسخة محلية الأول.', { danger: true, okText: 'استرجع' }).then(function (ok) {
        if (!ok) return;
        localBackup();
        const prev = db;
        db = Object.assign(blankDB(), data);
        /* حماية: نسخة مفيهاش مستخدمين ما تقفلش البرنامج على الكل */
        if (!(db.users || []).length && (prev.users || []).length) db.users = prev.users;
        if (!(db.drugs || []).length && (prev.drugs || []).length) db.drugs = prev.drugs;
        if (fromMail && !(data.visits || []).length) toast('اتسترجع — ملحوظة: النسخة دي مفيهاش سجلات طبية');
        save(); render(); audit('استرجاع من نسخة', fromMail ? 'من الإيميل' : ''); toast('تم الاسترجاع');
      });
    } catch (e) { toast('الملف مش نسخة صحيحة'); }
  };
  rd.readAsText(file);
}


/* ---------------- demo data ---------------- */
function loadDemo() {
  const d = dateKey();
  const mk = (name, phone, age, sex, chronic, allergy) => {
    const found = db.patients.find(x => x.phone === phone);
    if (found) return found;
    const p = { id: uid('p'), code: nextFileNo(), name, phone, age, sex, chronic: chronic || '', allergy: allergy || '', address: 'الجيزة', notes: '', createdAt: nowISO(), updatedAt: nowISO() };
    db.patients.push(p); return p;
  };
  if (db.appts.some(x => x.date === d && (x.note || '') === 'demo')) { toast('البيانات التجريبية متضافة بالفعل'); return; }
  const p1 = mk('أحمد محمود السيد', '01001234567', '42', 'm', 'ضغط مرتفع', '');
  const p2 = mk('منى عبد الرحمن', '01198765432', '31', 'f', '', '');
  const p3 = mk('سيد إبراهيم حسن', '01234567890', '58', 'm', 'سكر نوع 2', 'بنسلين');
  const drug = n => (db.drugs.find(x => x.name.includes(n)) || {}).id || '';

  const a1 = { id: uid('a'), patientId: p1.id, date: d, time: '', queueNo: nextQueue(d), type: 'walkin', status: 'done', fee: 150, paid: true, pay: 'cash', complaint: 'ألم في الركبة اليمين من أسبوع', note: 'demo', createdAt: nowISO(), updatedAt: nowISO() };
  db.appts.push(a1);
  db.visits.push({
    id: uid('v'), patientId: p1.id, apptId: a1.id, date: d, complaint: 'ألم في الركبة اليمين من أسبوع',
    diagnosis: 'خشونة الركبة اليمين', vitals: { bp: '130/85', temp: '37', pulse: '82', weight: '88', rbs: '112' },
    lines: [
      { drugId: drug('ديكلوفيناك 50'), drugName: 'ديكلوفيناك 50 مجم', dose: 'قرص', freq: 'مرتين يوميًا', dur: '7 أيام', route: 'عن طريق الفم', note: 'بعد الأكل' },
      { drugId: drug('أوميبرازول'), drugName: 'أوميبرازول 20 مجم', dose: 'كبسولة', freq: 'مرة يوميًا', dur: '14 يوم', route: 'عن طريق الفم', note: '' }
    ],
    advice: 'راحة وتقليل الوقوف والسلم', next: 'بعد أسبوعين', fee: 150, paid: true, pay: 'cash', doctor: db.clinic.doctor || '', createdAt: nowISO(), updatedAt: nowISO()
  });
  const a2 = { id: uid('a'), patientId: p2.id, date: d, time: '', queueNo: nextQueue(d), type: 'walkin', status: 'waiting', fee: 150, paid: true, pay: 'cash', complaint: 'صداع متكرر', note: 'demo', createdAt: nowISO(), updatedAt: nowISO() };
  db.appts.push(a2);
  const a3 = { id: uid('a'), patientId: p3.id, date: d, time: '18:30', queueNo: nextQueue(d), type: 'phone', status: 'booked', fee: 150, paid: false, pay: 'cash', complaint: '', note: 'demo', createdAt: nowISO(), updatedAt: nowISO() };
  db.appts.push(a3);
  db.visits.push({
    id: uid('v'), patientId: p3.id, apptId: '', date: '2026-11-20', complaint: 'متابعة سكر', diagnosis: 'سكر نوع 2 غير منتظم',
    vitals: { bp: '140/90', temp: '', pulse: '', weight: '95', rbs: '210' },
    lines: [{ drugId: drug('ميتفورمين'), drugName: 'ميتفورمين 500 مجم', dose: 'قرص', freq: 'مرتين يوميًا', dur: 'مستمر', route: 'عن طريق الفم', note: 'بعد الأكل' }],
    advice: 'تقليل السكريات والمشي يوميًا', next: 'بعد شهر', fee: 150, paid: true, pay: 'cash', doctor: db.clinic.doctor || '', createdAt: nowISO(), updatedAt: nowISO()
  });
  save();
}

/* ---------------- actions ---------------- */

document.addEventListener('click', async function (ev) {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  const modAct = REG.action(act);
  if (modAct) { await modAct(el, id); return; }
  switch (act) {
    case 'close-sheet': closeSheet(); break;
    case 'back': history.length > 1 ? history.back() : go('/queue'); break;
    case 'save-setup': saveSetup(); break;
    case 'login': { const f = collect(q('#app')); doLogin(f.userId, f.pin); break; }
    case 'logout': logout(); break;
    case 'new-user': userSheet(''); break;
    case 'edit-user': userSheet(id); break;
    case 'save-user': saveUser(q('#sheetHost').dataset.user || ''); break;
    case 'open-audit': go('/audit'); break;
    case 'go-users': go('/settings'); setTimeout(function () { const el = q('[data-act="new-user"]'); if (el) el.scrollIntoView({ block: 'center' }); }, 250); break;
    case 'set-theme2': setAppTheme(el.dataset.theme); break;
    case 'toggle-module': {
      const id = el.dataset.id;
      if (!can('settings') || !REG.modules[id]) break;
      db.settings.modules = db.settings.modules || {};
      const isOn = REG.isEnabled(id, db.settings.modules);
      if (isOn) {
        const enabled = REG.enabledModules(db.settings.modules);
        if (enabled.length <= 1) {
          await uiAlert('error', 'مينفعش تقفل «' + REG.modules[id].label + '»', 'دي الوحدة الوحيدة الشغالة — البرنامج هيبقى فاضي. فعّل وحدة تانية الأول لو عايز تقفلها.');
          break;
        }
        if (!(await uiConfirm('تقفل وحدة «' + REG.modules[id].label + '»؟', 'مفيش أي بيانات هتتمسح. التابات والشاشات بتاعتها هتختفي بس، وأول ما ترجّعها كل حاجة بترجع زي ما هي.', { okText: 'اقفل' }))) break;
      }
      db.settings.modules[id] = !isOn;
      save(); render();
      audit('تشغيل/إيقاف وحدة', id + ' → ' + (!isOn ? 'مفعّلة' : 'مقفولة'));
      toast(!isOn ? 'الوحدة اشتغلت' : 'الوحدة اتقفلت — البيانات زي ما هي');
      break;
    }
    case 'set-theme': setTheme(el.dataset.theme); break;
    case 'set-font': setFont(el.dataset.scale); break;
    case 'set-font-family': setFontFamily(el.dataset.font); break;
    case 'set-paper': setPaper(el.dataset.paper); break;
    case 'edit-doctor': doctorSheet(id); break;
    case 'save-doctor': saveDoctor(); break;
    case 'srv-link': srvLinkSheet(); break;
    case 'diag-refresh': render(); break;
    case 'diag-copy': {
      const txt = diagInfo().map(r => r[0] + ': ' + r[1]).join('\n');
      try { await navigator.clipboard.writeText(txt); toast('اتنسخ التشخيص'); } catch (e) { uiAlert('error', 'التشخيص', txt); }
      break;
    }
    case 'srv-save-base': srvSaveBase(); break;
    case 'srv-sync': srvSyncNow(); break;
    case 'local-backup': { const ok = localBackup(); toast(ok ? 'اتعملت نسخة على الموبايل' : 'مساحة الجهاز مش كفاية للنسخة'); render(); break; }
    case 'local-restore': {
      if (!(await uiConfirm('استرجاع نسخة محلية؟', 'هيرجع المرضى والمواعيد والأدوية لحالة النسخة دي. البيانات الحالية بتتحفظ في نسخة قبل الاسترجاع.', { danger: true, okText: 'استرجع' }))) break;
      localBackup();
      if (localRestore(id)) { toast('تم الاسترجاع'); } else { toast('مش قادر أسترجع النسخة دي'); }
      break;
    }
    case 'srv-backup': srvBackupNow(); break;
    case 'srv-update': srvUpdateCheck(); break;
    case 'srv-update-file': { const i = q('#updFile'); if (i) i.click(); break; }
    case 'srv-rollback': srvRollback(); break;
    case 'srv-join': { try { if (window.AndroidApp && AndroidApp.openUrl) { AndroidApp.openUrl(joinUrl()); break; } } catch (e) { } window.open(joinUrl(), '_blank'); break; }
    case 'srv-refresh': await srvInfoLoad(true); render(); toast('اتحدث'); break;
    case 'pick-logo': { const i = q('#logoFile'); if (i) i.click(); break; }
    case 'wiz-next': { if (wizSaveStep()) { wizStep++; render(); } break; }
    case 'wiz-back': { if (wizStep > 1) { wizStep--; render(); } break; }
    case 'wiz-place': { wizState().placeType = el.dataset.v; if (el.dataset.v === 'polyclinic' && !wiz.doctors.length) wiz.doctors = [{ name: '', spec: '' }]; render(); break; }
    case 'wiz-add-doc': { wizSaveStep(); wizState().doctors.push({ name: '', spec: '' }); render(); break; }
    case 'wiz-finish': { await wizFinish(); break; }
    case 'open-wizard': { wiz = null; wizStep = 1; wizEdit = true; go('/setup'); break; }
    case 'pick-stamp': { const i = q('#stampFile'); if (i) i.click(); break; }
    case 'pick-import': { const i = q('#importFile'); if (i) i.click(); break; }
    case 'email-save': { await emailSave(); break; }
    case 'email-send': { await emailSendNow(); break; }
    case 'hard-reload': {
      (async function () {
        try {
          if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); }
          if ('serviceWorker' in navigator) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); }
        } catch (e) { }
        location.reload(true);
      })();
      break;
    }
    case 'del-stamp': {
      if (!db.clinic.stamp) break;
      db.clinic.stamp = ''; save(); render(); audit('حذف ختم العيادة', ''); toast('اتشال الختم'); break;
    }
    case 'del-logo': { db.clinic.logo = ''; save(); render(); toast('تم مسح اللوجو'); break; }
    case 'demo': {
      if (db.patients.length && !(await uiConfirm('تحميل بيانات تجريبية؟', 'هيضيف 3 مرضى وزيارتين على البيانات الموجودة.', { okText: 'حمّل' }))) return;
      loadDemo(); render(); audit('تحميل بيانات تجريبية', ''); toast('تم تحميل بيانات تجريبية'); break;
    }
    case 'export': exportData(); break;
    case 'import': { const inp = q('#importFile'); if (inp) inp.click(); break; }
    case 'reset': {
      if (!(await uiConfirm('مسح كل البيانات؟', 'مفيش رجوع بعد كده. الأفضل تنزّل نسخة احتياطية الأول.', { danger: true, okText: 'امسح' }))) return;
      if (!(await uiConfirm('متأكد ١٠٠٪؟', 'كل المرضى والمواعيد والزيارات هتتمسح من الجهاز ده.', { danger: true, okText: 'أيوه امسح' }))) return;
      try { localStorage.removeItem(KEY); } catch (e) { }
      db = blankDB(); SESSION = null; saveSession(); save(); go('/queue'); render(); toast('تم المسح'); break;
    }
  }
});


document.addEventListener('input', function (ev) {
  const modInput = REG.input(ev.target.id);
  if (modInput) { modInput(ev); return; }
});
document.addEventListener('change', function (ev) {
  if (ev.target.id === 'importFile' && ev.target.files && ev.target.files[0]) importData(ev.target.files[0]);
  if (ev.target.id === 'logoFile' && ev.target.files && ev.target.files[0]) handleLogo(ev.target.files[0]);
  if (ev.target.id === 'stampFile' && ev.target.files && ev.target.files[0]) handleStamp(ev.target.files[0]);
  if (ev.target.id === 'updFile' && ev.target.files && ev.target.files[0]) srvUpdateFromFile(ev.target.files[0]);
});

/* ---------------- تشخيص + عرض أي خطأ على الشاشة ---------------- */
function errBox(msg) {
  try {
    let b = document.getElementById('errBox');
    if (!b) {
      b = document.createElement('div');
      b.id = 'errBox';
      b.style.cssText = 'position:fixed;inset-inline:8px;bottom:64px;z-index:99999;background:#fef2f2;border:1px solid #fca5a5;color:#7f1d1d;border-radius:12px;padding:10px 12px;font-size:12px;box-shadow:0 6px 20px rgba(0,0,0,.15);max-height:40vh;overflow:auto;direction:rtl';
      document.body.appendChild(b);
    }
    b.innerHTML = '<b style="display:block;margin-bottom:4px">حصل خطأ في البرنامج — صوّر الشاشة دي وابعتها</b>' +
      '<div style="direction:ltr;text-align:left;font-family:monospace;font-size:11px;white-space:pre-wrap">' + esc(String(msg).slice(0, 600)) + '</div>' +
      '<button class="btn ghost sm" style="margin-top:6px" onclick="this.parentNode.remove()">قفل</button>';
  } catch (e) { }
}
function diagInfo() {
  const out = [];
  out.push(['العنوان', location.origin + location.pathname]);
  out.push(['نوع التشغيل', (window.AndroidApp ? 'تطبيق أندرويد' : (location.protocol === 'file:' ? 'ملف محلي' : 'متصفح'))]);
  if (window.AndroidApp && AndroidApp.info) { try { out.push(['الجهاز', AndroidApp.info()]); } catch (e) { } }
  out.push(['المتصفح/WebView', navigator.userAgent.slice(0, 90)]);
  out.push(['التخزين المحلي', (function () { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return 'شغال'; } catch (e) { return 'مقفول!'; } })()]);
  out.push(['التشفير (crypto)', (window.crypto && crypto.subtle ? 'متاح' : 'مش متاح!')]);
  out.push(['حجم البيانات المحفوظة', (function () { try { return (JSON.stringify(localStorage).length / 1024).toFixed(0) + ' ك.ب'; } catch (e) { return '—'; } })()]);
  out.push(['المرضى/المواعيد/الزيارات', db.patients.length + ' / ' + db.appts.length + ' / ' + db.visits.length]);
  out.push(['عنوان السيرفر', srvBase() || '(نفس الجهاز)']);
  out.push(['متصل بالسيرفر', SRV.on ? 'أيوه' : 'لأ']);
  out.push(['عمليات مستنية الرفع', String(pendingCount())]);
  out.push(['آخر مزامنة', lastSyncAt() ? arDate(new Date(lastSyncAt()).toISOString()) : '—']);
  out.push(['النسخ المحلية', String(localSnapshots().length)]);
  out.push(['إصدار البرنامج', (SRVINFO && SRVINFO.ver) || '—']);
  return out;
}
function diagCard() {
  return '<div class="card" data-sec="dev"><h3>تشخيص</h3>' +
    diagInfo().map(r => '<div class="r-row"><span>' + esc(r[0]) + '</span><b style="direction:ltr;font-size:11px;max-width:60%;text-align:left">' + esc(r[1]) + '</b></div>').join('') +
    '<div class="btns" style="margin-top:8px"><button class="btn ghost sm" data-act="diag-copy">نسخ التشخيص</button><button class="btn ghost sm" data-act="diag-refresh">تحديث</button></div>' +
    '</div>';
}

/* ---------------- boot ---------------- */
function boot() {
  load();
  loadSession();
  if (window.ClinicCore && ClinicCore.store) {
    ClinicCore.store.attach(db); ClinicCore.store.bindSave(save);
    ClinicCore.ui = { esc: esc, money: money, num: num, q: q, qa: qa, can: can, chip: chip, emptyBox: emptyBox,
      field: field, input: input, sheet: sheet, closeSheet: closeSheet, collect: collect, toast: toast,
      dateKey: dateKey, fmtDay: fmtDay, fmtDayShort: fmtDayShort, fmtTime: fmtTime, nowISO: nowISO, uid: uid,
      gamaMark: gamaMark, logoHTML: logoHTML, beginPrint: beginPrint, audit: audit, me: me };
  }
  /* ---- جسر الوحدات (module bridge): كل حاجة هنا متاحة للوحدات من خلال ClinicCore.app ---- */
  REG.app = {
    q: q,
    qa: qa,
    esc: esc,
    uid: uid,
    pad2: pad2,
    dateKey: dateKey,
    nowISO: nowISO,
    AR_DAYS: AR_DAYS,
    AR_MONTHS: AR_MONTHS,
    fmtDay: fmtDay,
    fmtDayShort: fmtDayShort,
    fmtTime: fmtTime,
    num: num,
    money: money,
    ageFrom: ageFrom,
    SPECIALTIES: SPECIALTIES,
    ICONS: ICONS,
    ico: ico,
    FORMS: FORMS,
    DOSES: DOSES,
    FREQS: FREQS,
    DURS: DURS,
    ROUTES: ROUTES,
    SEED_DRUGS: SEED_DRUGS,
    KEY: KEY,
    APPVER: APPVER,
    get db() { return db; },
    set db(v) { db = v; },
    drugRowsFromDB: drugRowsFromDB,
    drugSeed: drugSeed,
    migrateDrugs: migrateDrugs,
    blankDB: blankDB,
    load: load,
    plainDB: plainDB,
    save: save,
    MED_STORE: MED_STORE,
    MED_SALT: MED_SALT,
    get MEDKEY() { return MEDKEY; },
    set MEDKEY(v) { MEDKEY = v; },
    get MEDEXTRA() { return MEDEXTRA; },
    set MEDEXTRA(v) { MEDEXTRA = v; },
    te: te,
    td: td,
    b64: b64,
    ub64: ub64,
    rnd: rnd,
    medSalt: medSalt,
    deriveKEK: deriveKEK,
    makeMedicalKey: makeMedicalKey,
    wrapForPin: wrapForPin,
    unwrapWithPin: unwrapWithPin,
    medPayload: medPayload,
    get medTimer() { return medTimer; },
    set medTimer(v) { medTimer = v; },
    saveMed: saveMed,
    loadMed: loadMed,
    setComplaint: setComplaint,
    complaintOf: complaintOf,
    lockMedical: lockMedical,
    patient: patient,
    apptOf: apptOf,
    visitOf: visitOf,
    drugOf: drugOf,
    visitsOf: visitsOf,
    apptsOf: apptsOf,
    nextFileNo: nextFileNo,
    nextQueue: nextQueue,
    STATUS: STATUS,
    get toastTimer() { return toastTimer; },
    set toastTimer(v) { toastTimer = v; },
    uiModal: uiModal,
    uiConfirm: uiConfirm,
    uiAlert: uiAlert,
    toast: toast,
    sheet: sheet,
    closeSheet: closeSheet,
    collect: collect,
    field: field,
    input: input,
    select: select,
    textarea: textarea,
    chip: chip,
    emptyBox: emptyBox,
    GAMA_SVG: GAMA_SVG,
    get gmSeq() { return gmSeq; },
    set gmSeq(v) { gmSeq = v; },
    gamaMark: gamaMark,
    SKEY: SKEY,
    get SESSION() { return SESSION; },
    set SESSION(v) { SESSION = v; },
    REG: REG,
    ROLE_LABEL: ROLE_LABEL,
    PERMS: PERMS,
    moduleFlags: moduleFlags,
    syncRoleMaps: syncRoleMaps,
    loadSession: loadSession,
    saveSession: saveSession,
    me: me,
    can: can,
    audit: audit,
    doLogin: doLogin,
    logout: logout,
    saveSetup: saveSetup,
    saveUser: saveUser,
    viewSetup: viewSetup,
    viewLogin: viewLogin,
    viewAudit: viewAudit,
    noPerm: noPerm,
    userSheet: userSheet,
    applyLook: applyLook,
    setTheme: setTheme,
    setFont: setFont,
    THEMES: THEMES,
    setAppTheme: setAppTheme,
    FONTS: FONTS,
    setFontFamily: setFontFamily,
    logoHTML: logoHTML,
    stampHTML: stampHTML,
    emailCardHTML: emailCardHTML,
    emailLoad: emailLoad,
    placeType: placeType,
    placeLabel: placeLabel,
    rxHeaderHTML: rxHeaderHTML,
    activeSpec: activeSpec,
    devLine: devLine,
    handleLogo: handleLogo,
    go: go,
    route: route,
    TABS: TABS,
    renderTabs: renderTabs,
    get screensRegistered() { return screensRegistered; },
    set screensRegistered(v) { screensRegistered = v; },
    render: render,
    get pSearch() { return pSearch; },
    set pSearch(v) { pSearch = v; },
    get draft() { return draft; },
    set draft(v) { draft = v; },
    drugOptions: drugOptions,
    setPageSize: setPageSize,
    paperMode: paperMode,
    pageCSS: pageCSS,
    applyPaper: applyPaper,
    printFoot: printFoot,
    beginPrint: beginPrint,
    setPaper: setPaper,
    get SRV() { return SRV; },
    set SRV(v) { SRV = v; },
    get applyingRemote() { return applyingRemote; },
    set applyingRemote(v) { applyingRemote = v; },
    DEVICE_PREFS: DEVICE_PREFS,
    tsOf: tsOf,
    mergeById: mergeById,
    mergePatientsLocal: mergePatientsLocal,
    srvProbe: srvProbe,
    applyRemote: applyRemote,
    srvPull: srvPull,
    get pushTimer() { return pushTimer; },
    set pushTimer(v) { pushTimer = v; },
    srvPushSoon: srvPushSoon,
    srvPush: srvPush,
    srvCard: srvCard,
    diagCard: diagCard,
    doctorOf: doctorOf,
    doctorCardHTML: doctorCardHTML,
    doctorSheet: doctorSheet,
    doctorsCard: doctorsCard,
    consultFee: consultFee,
    consultDays: consultDays,
    openUrl: openUrl,
    crowdN: crowdN,
    crowdMin: crowdMin,
    insurerOf: insurerOf,
    activeInsurers: activeInsurers,
    splitBill: splitBill,
    tplSpec: tplSpec,
    tplOf: tplOf,
    consultOfVisit: consultOfVisit,
    consultsToday: consultsToday,
    consultsLate: consultsLate,
    makeConsult: makeConsult,
    diagInfo: diagInfo,
    errBox: errBox,
    srvInfoLoad: srvInfoLoad,
    srvBase: srvBase,
    srvSetBase: srvSetBase,
    srvSyncNow: srvSyncNow,
    srvLinkSheet: srvLinkSheet,
    localBackup: localBackup,
    localRestore: localRestore,
    pendingCount: pendingCount,
    fixQueueDupes: fixQueueDupes,
    srvBackupNow: srvBackupNow,
    srvUpdateCheck: srvUpdateCheck,
    srvRollback: srvRollback,
    ATT_KIND: ATT_KIND,
    get idbP() { return idbP; },
    set idbP(v) { idbP = v; },
    openIDB: openIDB,
    idbPut: idbPut,
    idbByPatient: idbByPatient,
    idbGet: idbGet,
    idbDel: idbDel,
    resizeImage: resizeImage,
    get dSearch() { return dSearch; },
    set dSearch(v) { dSearch = v; },
    dSpec: dSpec,
    exportData: exportData,
    importData: importData,
    loadDemo: loadDemo,
    boot: boot,
    get booted() { return booted; },
    set booted(v) { booted = v; },
    bootOnce: bootOnce,
  };
  srvProbe().then(async function (on) {
    if (on) {
      if (SESSION) {
        const u = db.users.find(x => x.id === SESSION.userId);
        if (u && u.mkey) { /* المفتاح الطبي بيفتح عند الدخول */ }
      }
      await srvPull(true);
      applyLook();
      render();
    }
  });
  applyLook();
  const hash = location.hash || '#/queue';
  if (!location.hash) location.hash = hash;
  window.addEventListener('hashchange', render);
  applyLook();
  render();
  setInterval(async function () {
    if (!SRV.on) return;
    const host = q('#sheetHost');
    if (host && host.classList.contains('on')) return;
    const ae = document.activeElement;
    if (ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return;
    const changed = await srvPull();
    if (changed) { applyLook(); render(); }
  }, 5000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
}
window.addEventListener('error', function (e) { errBox((e.message || 'خطأ') + (e.filename ? '\n' + e.filename.split('/').pop() + ':' + e.lineno : '')); });
window.addEventListener('unhandledrejection', function (e) { errBox('Promise: ' + ((e.reason && (e.reason.message || e.reason)) || 'خطأ')); });

let booted = false;
function bootOnce() { if (booted) return; booted = true; try { boot(); } catch (e) { errBox(e && (e.stack || e.message) || e); } }
bindQuickKeys();
document.addEventListener('DOMContentLoaded', bootOnce);
if (document.readyState !== 'loading') bootOnce();

})();
