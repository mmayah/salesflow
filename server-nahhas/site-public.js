'use strict';
/* site-public.js — الموقع العام للمستشفى + الحجز الأونلاين
   ------------------------------------------------------------------
   الموقع نفسه ملفات ثابتة في public/site (مولّدة من docs/nahhas-site).
   الملف ده بيعمل حاجتين:
     1) بيانات الموقع العامة (الأقسام/العيادات/الأطباء/الخدمات) من نفس قاعدة بيانات البرنامج.
     2) الحجز: بياخد الطلب من الزائر، بيتحقق منه على السيرفر، وبيعمل مريض + حجز
        في نفس جدول المواعيد اللي الاستقبال شايفه — بميعاد واحد بس لكل دكتور.
   مفيش أي بيانات مخترعة: اللي مش موجود في البرنامج بيطلع «قريبًا» على الموقع. */

const fs = require('fs');
const path = require('path');

const FACTORY_PHONE = '01023909945';   /* الرقم الافتراضي في البرنامج — مش رقم معلن للمرضى */
const DAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function makeSite(d) {
  const { st, tx, metaGet, metaSet, fullState, bumpVer, nowISO, log, DATA, isAdmin, send, readBody } = d;
  const CF = path.join(DATA, 'site-web.json');

  /* ---------------- إعدادات الموقع (بيحطها المدير من /site/admin) ---------------- */
  const CFG_DEF = () => ({
    on: true,                 /* الحجز الأونلاين مفتوح */
    about: '',                /* نبذة عن المستشفى (فاضية = نص افتراضي محترم) */
    whatsapp: '',             /* لو فاضي بياخد رقم cfg.phone */
    mapq: '',                 /* عنوان البحث على الخريطة (فاضي = cfg.address) */
    hours: [],                /* مواعيد العمل — فاضية لحد ما المدير يكتبها (بتختفي من الموقع) */
    daysAhead: 14,            /* الحجز كام يوم لقدام */
    leadMin: 60,              /* أقل مهلة قبل الميعاد (دقايق) */
    showFees: true,           /* إظهار سعر الكشف */
    phone: '',                /* رقم التليفون اللي يظهر على الموقع — فاضي = مفيش رقم */
    radNote: '',              /* سطر قسم الأشعة */
    erPhone: '',              /* رقم الطوارئ */
    visiting: '',             /* مواعيد الزيارة */
    insurers: [],             /* التأمينات المقبولة */
    faq: [],                  /* [{q,a}] */
    radPrep: [],              /* [{exam,prep}] تعليمات التحضير */
    deptText: {},             /* {clinicId: 'وصف القسم'} */
    siteUrl: '',              /* العنوان العام للموقع (للـsitemap/canonical) */
    draft: {},                /* {faq:1,radPrep:1,visiting:1} — قالب مبدئي لسه مااتعتمدش للنشر */
    email: '',
    updatedAt: ''
  });
  function readCfg() {
    let j = {};
    try { j = JSON.parse(fs.readFileSync(CF, 'utf8')) || {}; } catch (_) { j = {}; }
    return Object.assign(CFG_DEF(), (j && typeof j === 'object') ? j : {});
  }
  function writeCfg(patch) {
    const c = Object.assign(readCfg(), patch || {}, { updatedAt: nowISO() });
    fs.writeFileSync(CF, JSON.stringify(c, null, 1), 'utf8');
    return c;
  }

  /* ---------------- أدوات ---------------- */
  const todayStr = () => { const x = new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const addDays = (s, n) => { const p = String(s).split('-'); const x = new Date(+p[0], +p[1] - 1, +p[2]); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const digits = v => String(v == null ? '' : v).replace(/\D/g, '');
  const clean = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n || 80);
  const nzName = v => String(v == null ? '' : v).replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, '').toLowerCase();
  const r2 = n => Math.round((+n || 0) * 100) / 100;
  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const toMin = t => { const m = String(t || '0:0').split(':'); return (+m[0] || 0) * 60 + (+m[1] || 0); };
  const pad = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');

  function docSched(dd) {
    dd = dd || {};
    const days = Array.isArray(dd.days) && dd.days.length ? dd.days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
    const from = /^\d{2}:\d{2}$/.test(String(dd.from || '')) ? dd.from : '09:00';
    const to = /^\d{2}:\d{2}$/.test(String(dd.to || '')) ? dd.to : '14:00';
    const slot = Math.max(5, Math.min(120, +dd.slot || 20));
    const off = Array.isArray(dd.off) ? dd.off.map(String) : [];
    return { days, from, to, slot, off, maxDay: +dd.maxDay || 0 };
  }
  function docOnLeave(s, docId, dateStr) {
    const dd = (s.doctors || []).find(x => +x.id === +docId);
    if (!dd) return false;
    const nm = String(dd.name || '').replace(/^د\.?\s*/, '').trim();
    const emps = (s.employees || []).filter(e => String(e.name || '').replace(/^د\.?\s*/, '').trim() === nm);
    if (!emps.length) return false;
    const ids = emps.map(e => +e.id);
    return (s.leaves || []).some(l => ids.indexOf(+l.emp) >= 0 && String(l.status || '') === 'approved'
      && String(l.from || '') <= String(dateStr) && String(l.to || '') >= String(dateStr));
  }
  function docWorks(s, docId, dateStr) {
    const dd = (s.doctors || []).find(x => +x.id === +docId);
    if (!dd || dd.deleted) return false;
    if (docOnLeave(s, docId, dateStr)) return false;
    const sc = docSched(dd);
    if (sc.off.indexOf(String(dateStr)) >= 0) return false;
    const wd = new Date(String(dateStr) + 'T00:00:00').getDay();
    return sc.days.indexOf(wd) >= 0;
  }
  /* نفس منطق شرائح المواعيد في البرنامج — مصدر واحد للقواعد */
  function docSlots(s, docId, dateStr, opt) {
    opt = opt || {};
    const dd = (s.doctors || []).find(x => +x.id === +docId);
    if (!dd || dd.deleted) return [];
    const sc = docSched(dd);
    if (!docWorks(s, docId, dateStr)) return [];
    const taken = {};
    (s.appts || []).filter(a => +a.doctor === +docId && String(a.date) === String(dateStr) && a.status !== 'cancelled')
      .forEach(a => { taken[String(a.time || '').slice(0, 5)] = 1; });
    const nm = nowMin();
    const lead = Math.max(0, +opt.leadMin || 0);
    const out = [];
    for (let t = toMin(sc.from); t + sc.slot <= toMin(sc.to); t += sc.slot) {
      const hh = pad(t);
      if (taken[hh]) continue;
      if (String(dateStr) === todayStr() && t < nm + lead) continue;
      out.push(hh);
    }
    if (sc.maxDay > 0) {
      const cnt = (s.appts || []).filter(a => +a.doctor === +docId && String(a.date) === String(dateStr) && a.status !== 'cancelled').length;
      if (cnt >= sc.maxDay) return [];
    }
    return out;
  }
  function examFee(s, clinicId, doctorId) {
    const sv = (s.services || []).filter(x => !x.deleted && /كشف|استشار/.test(String(x.cat || '') + ' ' + String(x.name || '')));
    const doc = (s.doctors || []).find(x => +x.id === +doctorId);
    const byDoc = doc ? sv.filter(x => +x.doc === +doc.id)[0] : null;
    const byClinic = sv.filter(x => +x.clinic === +clinicId)[0];
    const general = sv.filter(x => !+x.clinic && !+x.doc)[0];
    const pick = byDoc || byClinic || general || sv[0] || null;
    let price = pick ? (+pick.price || 0) : 0;
    if (doc && doc.fee != null && String(doc.fee) !== '' && +doc.fee > 0) price = +doc.fee;
    return { price: r2(price), name: pick ? pick.name : 'كشف', svc: pick ? +pick.id : 0 };
  }

  /* ---------------- بيانات الموقع العامة ---------------- */
  function buildPublic() {
    const s = fullState();
    const cfg = s.cfg || {};
    const c = readCfg();
    const mods = (cfg.mods && typeof cfg.mods === 'object') ? cfg.mods : null;
    const off = k => !!(mods && (mods[k] === 0 || mods[k] === false));

    const clinics = (s.clinics || []).filter(x => !x.deleted);
    const docs = (s.doctors || []).filter(x => !x.deleted && x.web !== false);
    const docOut = docs.map(x => {
      const sc = docSched(x);
      const cl = clinics.find(y => +y.id === +x.clinic) || null;
      const f = examFee(s, +x.clinic || 0, +x.id);
      return {
        id: +x.id, name: String(x.name || ''), spec: String(x.spec || ''), title: String(x.title || ''),
        clinicId: +x.clinic || 0, clinicName: cl ? String(cl.name || '') : '',
        days: sc.days, from: sc.from, to: sc.to, slot: sc.slot,
        fee: (c.showFees ? f.price : 0), feeName: f.name,
        photo: String(x.photo || ''), about: String(x.about || '')
      };
    });
    const specs = {};
    docOut.forEach(x => { if (x.spec) specs[x.spec] = (specs[x.spec] || 0) + 1; });

    const services = (s.services || []).filter(x => !x.deleted);
    const radFromSvc = services.filter(x => /أشعة|اشعة|راديو|سكانر|سونار|إيكو/.test(String(x.cat || '') + ' ' + String(x.name || '')));
    const radFromLab = (s.labTests || []).filter(x => !x.deleted && /أشعة|اشعة|راديو/.test(String(x.cat || '') + ' ' + String(x.name || '')));

    return {
      ok: true,
      ver: d.appVer ? d.appVer() : '',
      at: nowISO(),
      online: true,
      hospital: {
        name: String(cfg.name || 'مستشفى النحاس التخصصي'),
        nameEn: 'EL NAHAS SPECIALIZED HOSPITAL',
        address: String(cfg.address || ''),
        /* نفس حقل الترويسة المطبوعة بالحرف: cfg.phone وإلا cfg.landline — مفيش رقم ثابت في الكود */
        phone: String(cfg.phone || cfg.landline || ''),
        landline: String(cfg.landline || ''),
        whatsapp: String(cfg.phone || cfg.landline || ''),
        email: String(c.email || ''),
        cr: String(cfg.cr || ''),
        tax: String(cfg.tax || ''),
        mapq: String(c.mapq || cfg.address || ''),
        about: String(c.about || ''),
        erPhone: String(c.erPhone || ''),
        visiting: (c.draft || {}).visiting ? '' : String(c.visiting || ''),
        hours: Array.isArray(c.hours) ? c.hours : CFG_DEF().hours,
        logo: 'img/logo.png'
      },
      stats: { clinics: clinics.length, doctors: docs.length, departments: (s.departments || []).filter(x => !x.deleted).length },
      departments: (s.departments || []).filter(x => !x.deleted).map(x => ({ id: +x.id, name: String(x.name || ''), note: String(x.note || '') })),
      clinics: clinics.map(x => ({ id: +x.id, name: String(x.name || ''), doctors: docOut.filter(y => +y.clinicId === +x.id).length,
        text: String((c.deptText || {})[x.id] || '') })),
      specialties: Object.keys(specs).map(k => ({ name: k, n: specs[k] })),
      doctors: docOut,
      services: services.filter(x => !/أشعة|اشعة|راديو/.test(String(x.cat || ''))).map(x => ({ id: +x.id, name: String(x.name || ''), cat: String(x.cat || ''), price: (c.showFees ? r2(x.price) : 0) })),
      radiology: {
        note: String(c.radNote || ''),
        items: radFromSvc.concat(radFromLab).map(x => ({ id: +x.id, name: String(x.name || ''), price: (c.showFees ? r2(x.price) : 0) }))
      },
      insurers: Array.isArray(c.insurers) ? c.insurers.filter(Boolean).slice(0, 40) : [],
      /* المحتوى المعلّم «قالب مبدئي» مش بينشر لحد ما المدير يعتمده */
      faq: (!(c.draft || {}).faq && Array.isArray(c.faq)) ? c.faq.filter(x => x && x.q).slice(0, 30) : [],
      radPrep: (!(c.draft || {}).radPrep && Array.isArray(c.radPrep)) ? c.radPrep.filter(x => x && x.exam).slice(0, 40) : [],
      siteUrl: String(c.siteUrl || ''),
      booking: { on: !!c.on, daysAhead: Math.max(1, Math.min(90, +c.daysAhead || 14)), leadMin: Math.max(0, +c.leadMin || 60), showFees: !!c.showFees },
      mods: { inpatient: !off('inpatient'), er: !off('er'), lab: !off('lab') }
    };
  }

  /* ---------------- منع الإساءة ---------------- */
  const HITS = new Map();
  function rate(ip, kind, max, winMs) {
    const k = kind + '|' + ip;
    const t = Date.now();
    let a = HITS.get(k) || [];
    a = a.filter(x => t - x < winMs);
    if (a.length >= max) { HITS.set(k, a); return false; }
    a.push(t); HITS.set(k, a);
    if (HITS.size > 4000) { for (const [kk, vv] of HITS) if (!vv.length || t - vv[vv.length - 1] > 3600000) HITS.delete(kk); }
    return true;
  }
  const ipOf = req => String((req.socket && req.socket.remoteAddress) || 'x');

  /* ---------------- الحجز ---------------- */
  function book(body) {
    const s0 = fullState();
    const c = readCfg();
    if (!c.on) return { code: 403, out: { ok: false, error: 'الحجز الأونلاين مقفول حاليًا — كلم المستشفى.' } };
    if (String(body.hp || '').trim()) return { code: 400, out: { ok: false, error: 'طلب غير صالح.' } };

    const name = clean(body.name, 60);
    const phone = digits(body.phone).slice(0, 15);
    const notes = clean(body.notes, 240);
    const docId = +body.doctor || 0;
    const date = String(body.date || '');
    const time = String(body.time || '').slice(0, 5);

    if (name.length < 3) return { code: 400, out: { ok: false, error: 'اكتب اسم المريض كامل (٣ حروف على الأقل).' } };
    if (!/^[0-9]{8,15}$/.test(phone)) return { code: 400, out: { ok: false, error: 'رقم التليفون مش صح — اكتب ١١ رقم زي 01xxxxxxxxx.' } };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { code: 400, out: { ok: false, error: 'اختار يوم الحجز.' } };
    if (date < todayStr()) return { code: 400, out: { ok: false, error: 'اليوم ده عدّى — اختار يوم من النهارده وجاي.' } };
    if (date > addDays(todayStr(), Math.max(1, Math.min(90, +c.daysAhead || 14)))) return { code: 400, out: { ok: false, error: 'الحجز متاح لحد ' + (+c.daysAhead || 14) + ' يوم قدام بس.' } };
    if (!/^\d{2}:\d{2}$/.test(time)) return { code: 400, out: { ok: false, error: 'اختار ميعاد من المواعيد المتاحة.' } };

    const doc = (s0.doctors || []).find(x => +x.id === docId && !x.deleted);
    if (!doc) return { code: 400, out: { ok: false, error: 'اختار الدكتور.' } };
    if (!docWorks(s0, docId, date)) return { code: 409, out: { ok: false, error: 'الدكتور مش متاح يوم ' + date + ' — اختار يوم تاني من الأيام المتاحة.' } };
    const free = docSlots(s0, docId, date, { leadMin: c.leadMin });
    if (free.indexOf(time) < 0) {
      const clash = (s0.appts || []).some(x => +x.doctor === docId && String(x.date) === date && String(x.time || '').slice(0, 5) === time && x.status !== 'cancelled');
      return { code: 409, out: { ok: false, error: clash ? 'الميعاد ده اتحجز خلاص — اختار ميعاد تاني.' : 'الميعاد ده مش متاح — اختار من المواعيد المعروضة.' } };
    }
    const cl = (s0.clinics || []).find(x => +x.id === +doc.clinic) || null;
    const fee = examFee(s0, +doc.clinic || 0, docId);

    /* كل الكتابة في معاملة واحدة — عشان ميعاد واحد مايتحجزش مرتين لو طلبين وصلوا في نفس اللحظة */
    const res = tx(() => {
      const row = st("SELECT json FROM rec WHERE coll='appts'").all();
      const appts = row.map(r => JSON.parse(r.json));
      const clash = appts.some(x => +x.doctor === docId && String(x.date) === date && String(x.time || '').slice(0, 5) === time && x.status !== 'cancelled');
      if (clash) return { code: 409, out: { ok: false, error: 'الميعاد ده اتحجز في نفس اللحظة — اختار ميعاد تاني.' } };

      const pRow = st("SELECT id,json FROM rec WHERE coll='patients'").all().map(r => ({ id: r.id, o: JSON.parse(r.json) }));
      const pats = pRow.map(x => x.o).filter(x => !x.deleted);
      let pt = pats.find(x => digits(x.phone) && digits(x.phone) === phone && nzName(x.name) === nzName(name));
      let isNew = false;
      let patId;
      if (!pt) {
        const cfgRow = metaGet('cfg') || {};
        const ids = metaGet('_id') || {};
        let maxId = 0; for (const x of pRow) if (+x.id > maxId) maxId = +x.id;
        patId = Math.max(+ids.patients || 0, maxId) + 1;
        let maxNo = 0; for (const x of pats) { const n = +String(x.no || '').replace(/\D/g, ''); if (n > maxNo) maxNo = n; }
        const no = Math.max(+cfgRow.fileno || 1, maxNo + 1);
        const np = {
          id: patId, no: String(no), name: name, phone: phone, nid: '', sex: '', birth: '', gov: '', markaz: '', addr: '',
          notes: 'تسجيل من الموقع', created: todayStr(), createdAt: Date.now(), by: 'الموقع', src: 'site'
        };
        st('INSERT INTO rec(coll,id,json) VALUES(?,?,?)').run('patients', patId, JSON.stringify(np));
        metaSet('_id', Object.assign({}, ids, { patients: patId }));
        metaSet('cfg', Object.assign({}, cfgRow, { fileno: no + 1 }));
        pt = np; isNew = true;
      } else { patId = +pt.id; }

      const dup = appts.some(x => +x.patient === patId && String(x.date) === date && +x.doctor === docId && x.status !== 'cancelled');
      if (dup) return { code: 409, out: { ok: false, error: 'فيه حجز بالفعل للمريض ده عند نفس الدكتور في نفس اليوم.' } };

      const aIds = metaGet('_id') || {};
      let maxA = 0; for (const x of appts) if (+x.id > maxA) maxA = +x.id;
      const aId = Math.max(+aIds.appts || 0, maxA) + 1;
      const qno = (s0.appts || []).filter(a => String(a.date) === date && +a.clinic === +doc.clinic).reduce((mx, a) => Math.max(mx, +a.no || 0), 0) + 1;
      const ap = {
        id: aId, no: String(qno), patient: patId, clinic: +doc.clinic || 0, doctor: docId, date: date, time: time,
        status: 'waiting', notes: ('حجز من الموقع' + (notes ? ' — ' + notes : '')).slice(0, 250),
        by: 'الموقع', src: 'site', web: 1, phone: phone,
        created: Date.now(), fee: fee.price, feeName: fee.name, feeSvc: fee.svc
      };
      st('INSERT INTO rec(coll,id,json) VALUES(?,?,?)').run('appts', aId, JSON.stringify(ap));
      metaSet('_id', Object.assign({}, aIds, { appts: aId }));
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'site', 'webBook', 'حجز أونلاين #' + aId + ' — ملف ' + pt.no + ' — ' + doc.name + ' — ' + date + ' ' + time); } catch (_) { }
      const ref = 'W' + date.slice(2).replace(/-/g, '') + '-' + aId;
      return {
        code: 200, out: {
          ok: true, ref: ref, apptId: aId, apptNo: String(qno), patientNo: String(pt.no), isNewPatient: isNew,
          doctor: String(doc.name || ''), clinic: cl ? String(cl.name || '') : '', date: date, time: time,
          fee: fee.price, feeName: fee.name, phone: phone, name: name
        }
      };
    });
    if (res.code === 200) { bumpVer(); log('web booking', res.out.ref, date, time); }
    return res;
  }

  /* ---------------- حجز المريض: رقم الحجز + آخر ٤ أرقام ---------------- */
  const REF_RE = /^W(\d{6})-(\d{1,7})$/;
  function parseRef(ref) {
    const m = REF_RE.exec(String(ref || '').toUpperCase().replace(/\s/g, ''));
    if (!m) return null;
    const d = '20' + m[1].slice(0, 2) + '-' + m[1].slice(2, 4) + '-' + m[1].slice(4, 6);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(new Date(d + 'T00:00:00').getTime())) return null;
    return { id: +m[2], date: d };
  }
  function statusText(a) {
    if (String(a.status) === 'cancelled') return 'ملغي';
    if (String(a.status) === 'done') return 'تم الكشف';
    if (String(a.status) === 'called') return 'تحت الكشف';
    return 'محجوز — في الانتظار';
  }
  /* بيرجّع الحجز لو رقم الحجز وآخر ٤ أرقام صح، وإلا null */
  function findBooking(s, ref, last4) {
    const r = parseRef(ref);
    if (!r) return { err: 'رقم الحجز مش صح — اكتبه زي ما وصلك: W + ٦ أرقام + شرطة + رقم.' };
    const a = (s.appts || []).find(x => +x.id === +r.id);
    if (!a) return { err: 'مفيش حجز بالرقم ده.' };
    const ph = digits(a.phone || '');
    const l4 = digits(last4).slice(-4);
    if (l4.length !== 4) return { err: 'اكتب آخر ٤ أرقام من تليفون الحجز.' };
    if (!ph || ph.slice(-4) !== l4) return { err: 'البيانات مش مطابقة — راجع رقم الحجز وآخر ٤ أرقام من التليفون.' };
    const doc = (s.doctors || []).find(x => +x.id === +a.doctor) || {};
    const cl = (s.clinics || []).find(x => +x.id === +a.clinic) || {};
    const pt = (s.patients || []).find(x => +x.id === +a.patient) || {};
    return { a: a, doc: doc, cl: cl, pt: pt };
  }
  function bookingOut(a, doc, cl, pt) {
    return {
      ref: 'W' + String(a.date || '').slice(2).replace(/-/g, '') + '-' + a.id,
      name: String((pt && pt.name) || a.name || ''), phone: '•••• ' + String(digits((a.phone || (pt && pt.phone) || ''))).slice(-4),
      doctor: String(doc.name || ''), doctorId: +a.doctor || 0,
      clinic: String(cl.name || ''), clinicId: +a.clinic || 0,
      date: String(a.date || ''), time: String(a.time || '').slice(0, 5),
      status: String(a.status || ''), statusText: statusText(a),
      fee: +a.fee || 0, canChange: String(a.status || '') !== 'cancelled' && String(a.status || '') !== 'done'
    };
  }
  /* أقرب ميعاد فاضي فعليًا */
  function nearest(s, c, clinicId) {
    const maxD = Math.max(1, Math.min(90, +c.daysAhead || 14));
    const docs = (s.doctors || []).filter(x => !x.deleted && x.web !== false && (!clinicId || +x.clinic === +clinicId));
    const today = todayStr();
    for (let i = 0; i < maxD; i++) {
      const day = addDays(today, i);
      let best = null;
      for (const d of docs) {
        const sl = docSlots(s, d.id, day, { leadMin: c.leadMin });
        if (!sl.length) continue;
        if (!best || sl[0] < best.time) best = { doctorId: +d.id, doctor: String(d.name || ''), time: sl[0] };
      }
      if (best) {
        const doc = docs.find(x => +x.id === best.doctorId) || {};
        const c2 = (s.clinics || []).find(x => +x.id === +doc.clinic) || {};
        return { ok: true, date: day, time: best.time, doctorId: best.doctorId, doctor: best.doctor, clinicId: +doc.clinic || 0, clinic: String(c2.name || '') };
      }
    }
    return { ok: true, date: '', time: '', none: true };
  }

  /* ---------------- الراوتر ---------------- */
  async function handle(req, res, url) {
    const p = url.pathname, m = req.method.toUpperCase();
    const ip = ipOf(req);

    if (p === '/api/public/site' && m === 'GET') {
      if (!rate(ip, 'site', 120, 60000)) return send(res, 429, { ok: false, error: 'طلبات كثيرة — استنى دقيقة.' }), true;
      return send(res, 200, buildPublic()), true;
    }
    if (p === '/api/public/slots' && m === 'GET') {
      if (!rate(ip, 'slots', 120, 60000)) return send(res, 429, { ok: false, error: 'طلبات كثيرة — استنى دقيقة.' }), true;
      const docId = +url.searchParams.get('doctor') || 0;
      const day = String(url.searchParams.get('date') || '');
      const s = fullState();
      const c = readCfg();
      const doc = (s.doctors || []).find(x => +x.id === docId && !x.deleted);
      if (!doc) return send(res, 200, { ok: true, slots: [], reason: 'no-doctor' }), true;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return send(res, 400, { ok: false, error: 'تاريخ غير صحيح' }), true;
      if (day < todayStr() || day > addDays(todayStr(), Math.max(1, Math.min(90, +c.daysAhead || 14)))) return send(res, 200, { ok: true, slots: [], reason: 'out-of-range' }), true;
      const works = docWorks(s, docId, day);
      const slots = works ? docSlots(s, docId, day, { leadMin: c.leadMin }) : [];
      return send(res, 200, { ok: true, date: day, works: works, slots: slots, reason: works ? (slots.length ? '' : 'full') : 'off' }), true;
    }
    if (p === '/api/public/book' && m === 'POST') {
      if (!rate(ip, 'book', 25, 3600000)) return send(res, 429, { ok: false, error: 'عدد محاولات الحجز كتير من الشبكة دي — كلم المستشفى على التليفون.' }), true;
      let b = {};
      try { b = await readBody(req) || {}; } catch (_) { b = {}; }
      let r;
      try { r = book(b); } catch (e) { log('web book error:', e.message); r = { code: 500, out: { ok: false, error: 'حصلت مشكلة مؤقتة — جرّب تاني أو كلم المستشفى.' } }; }
      return send(res, r.code, r.out), true;
    }
    /* ---- حجزي: بحث / تأجيل / إلغاء ---- */
    if (p === '/api/public/my/lookup' && m === 'POST') {
      if (!rate(ip, 'mylook', 30, 900000)) return send(res, 429, { ok: false, error: 'محاولات كتير — استنى شوية.' }), true;
      const b = await readBody(req) || {};
      const s = fullState();
      const r = findBooking(s, b.ref, b.last4);
      if (r.err) return send(res, 404, { ok: false, error: r.err }), true;
      return send(res, 200, Object.assign({ ok: true }, bookingOut(r.a, r.doc, r.cl, r.pt))), true;
    }
    if (p === '/api/public/my/reschedule' && m === 'POST') {
      if (!rate(ip, 'mymove', 15, 900000)) return send(res, 429, { ok: false, error: 'محاولات كتير — استنى شوية.' }), true;
      const b = await readBody(req) || {};
      const c = readCfg();
      const s = fullState();
      const f = findBooking(s, b.ref, b.last4);
      if (f.err) return send(res, 404, { ok: false, error: f.err }), true;
      if (String(f.a.status) === 'cancelled') return send(res, 409, { ok: false, error: 'الحجز ده ملغي — اعمل حجز جديد.' }), true;
      if (String(f.a.status) === 'done' || String(f.a.status) === 'called') return send(res, 409, { ok: false, error: 'الحجز اتنفذ — مينفعش يتأجل من الموقع. كلم الاستقبال.' }), true;
      const day = String(b.date || ''), time = String(b.time || '').slice(0, 5);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return send(res, 400, { ok: false, error: 'اختار اليوم والميعاد الجديد.' }), true;
      if (day < todayStr()) return send(res, 400, { ok: false, error: 'اليوم ده عدّى.' }), true;
      if (day > addDays(todayStr(), Math.max(1, Math.min(90, +c.daysAhead || 14)))) return send(res, 400, { ok: false, error: 'التأجيل متاح لحد ' + (+c.daysAhead || 14) + ' يوم قدام.' }), true;
      const free = docSlots(s, +f.a.doctor, day, { leadMin: c.leadMin });
      if (free.indexOf(time) < 0) return send(res, 409, { ok: false, error: 'الميعاد ده مش متاح — اختار ميعاد تاني.' }), true;
      const out = tx(() => {
        const cur = st("SELECT json FROM rec WHERE coll='appts' AND id=?").get(+f.a.id);
        if (!cur) return { code: 404, out: { ok: false, error: 'الحجز مش موجود.' } };
        const a = JSON.parse(cur.json);
        if (String(a.status) === 'cancelled') return { code: 409, out: { ok: false, error: 'الحجز ملغي.' } };
        const clash = st("SELECT json FROM rec WHERE coll='appts'").all().map(r2 => JSON.parse(r2.json))
          .some(x => +x.id !== +a.id && +x.doctor === +a.doctor && String(x.date) === day && String(x.time || '').slice(0, 5) === time && x.status !== 'cancelled');
        if (clash) return { code: 409, out: { ok: false, error: 'الميعاد ده اتحجز في نفس اللحظة — اختار ميعاد تاني.' } };
        const oldTxt = a.date + ' ' + String(a.time || '');
        a.prevSlots = (Array.isArray(a.prevSlots) ? a.prevSlots : []).concat([oldTxt]).slice(-5);
        a.date = day; a.time = time; a.movedAt = nowISO(); a.movedBy = 'patient';
        st("UPDATE rec SET json=? WHERE coll='appts' AND id=?").run(JSON.stringify(a), +a.id);
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'site', 'webMove', 'تأجيل حجز #' + a.id + ' من ' + oldTxt + ' إلى ' + day + ' ' + time); } catch (_) { }
        return { code: 200, out: { ok: true, ref: 'W' + String(day).slice(2).replace(/-/g, '') + '-' + a.id, from: oldTxt, to: day + ' ' + time } };
      });
      if (out.code === 200) bumpVer();
      return send(res, out.code, out.out), true;
    }
    if (p === '/api/public/my/cancel' && m === 'POST') {
      if (!rate(ip, 'mycancel', 15, 900000)) return send(res, 429, { ok: false, error: 'محاولات كتير — استنى شوية.' }), true;
      const b = await readBody(req) || {};
      const s = fullState();
      const f = findBooking(s, b.ref, b.last4);
      if (f.err) return send(res, 404, { ok: false, error: f.err }), true;
      if (String(f.a.status) === 'cancelled') return send(res, 409, { ok: false, error: 'الحجز ملغي بالفعل.' }), true;
      if (String(f.a.status) === 'done' || String(f.a.status) === 'called') return send(res, 409, { ok: false, error: 'الحجز اتنفذ — كلم الاستقبال.' }), true;
      const out = tx(() => {
        const cur = st("SELECT json FROM rec WHERE coll='appts' AND id=?").get(+f.a.id);
        if (!cur) return { code: 404, out: { ok: false, error: 'الحجز مش موجود.' } };
        const a = JSON.parse(cur.json);
        a.status = 'cancelled';
        a.cancelReason = 'المريض — من الموقع';
        a.cancelledAt = nowISO();
        a.notes = (String(a.notes || '') + ' — إلغاء من الموقع').slice(0, 250);
        st("UPDATE rec SET json=? WHERE coll='appts' AND id=?").run(JSON.stringify(a), +a.id);
        try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), 'site', 'webCancel', 'إلغاء حجز #' + a.id + ' بواسطة المريض'); } catch (_) { }
        return { code: 200, out: { ok: true, status: 'cancelled', statusText: 'ملغي' } };
      });
      if (out.code === 200) bumpVer();
      return send(res, out.code, out.out), true;
    }
    if (p === '/api/public/nearest' && m === 'GET') {
      if (!rate(ip, 'near', 60, 60000)) return send(res, 429, { ok: false, error: 'طلبات كتير — استنى دقيقة.' }), true;
      const s = fullState();
      const c = readCfg();
      if (!c.on) return send(res, 403, { ok: false, error: 'الحجز مقفول حاليًا.' }), true;
      return send(res, 200, nearest(s, c, +url.searchParams.get('clinic') || 0)), true;
    }

    /* إعدادات الموقع — للمدير بس */
    if (p === '/api/site/cfg' && m === 'GET') {
      if (!isAdmin(d.me(req))) return send(res, 403, { ok: false, error: 'الإعدادات دي للمدير بس' }), true;
      const s = fullState();
      return send(res, 200, {
        ok: true, cfg: readCfg(),
        counts: { clinics: (s.clinics || []).filter(x => !x.deleted).length, doctors: (s.doctors || []).filter(x => !x.deleted).length, services: (s.services || []).filter(x => !x.deleted).length },
        base: { name: String((s.cfg || {}).name || ''), phone: String((s.cfg || {}).phone || ''), address: String((s.cfg || {}).address || '') }
      }), true;
    }
    if (p === '/api/site/cfg' && m === 'POST') {
      if (!isAdmin(d.me(req))) return send(res, 403, { ok: false, error: 'الإعدادات دي للمدير بس' }), true;
      const b = await readBody(req) || {};
      const patch = {};
      if ('on' in b) patch.on = !!b.on;
      if ('about' in b) patch.about = clean(b.about, 1200);
      if ('whatsapp' in b) patch.whatsapp = digits(b.whatsapp).slice(0, 15);
      if ('phone' in b) patch.phone = digits(b.phone).slice(0, 15);
      if ('email' in b) patch.email = clean(b.email, 80);
      if ('mapq' in b) patch.mapq = clean(b.mapq, 200);
      if ('radNote' in b) patch.radNote = clean(b.radNote, 600);
      if ('showFees' in b) patch.showFees = !!b.showFees;
      if ('daysAhead' in b) patch.daysAhead = Math.max(1, Math.min(90, +b.daysAhead || 14));
      if ('leadMin' in b) patch.leadMin = Math.max(0, Math.min(1440, +b.leadMin || 0));
      if ('erPhone' in b) patch.erPhone = digits(b.erPhone).slice(0, 15);
      if ('visiting' in b) patch.visiting = clean(b.visiting, 300);
      if ('draft' in b && b.draft && typeof b.draft === 'object') {
        const dr = {}; for (const k of ['faq', 'radPrep', 'visiting']) if (b.draft[k]) dr[k] = 1;
        patch.draft = dr;
      }
      if ('siteUrl' in b) patch.siteUrl = String(b.siteUrl || '').trim().slice(0, 200);
      if ('insurers' in b && Array.isArray(b.insurers)) patch.insurers = b.insurers.map(x => clean(x, 60)).filter(Boolean).slice(0, 40);
      if ('faq' in b && Array.isArray(b.faq)) patch.faq = b.faq.slice(0, 30).map(x => ({ q: clean(x.q, 200), a: clean(x.a, 900) })).filter(x => x.q);
      if ('radPrep' in b && Array.isArray(b.radPrep)) patch.radPrep = b.radPrep.slice(0, 40).map(x => ({ exam: clean(x.exam, 80), prep: clean(x.prep, 500) })).filter(x => x.exam);
      if ('deptText' in b && b.deptText && typeof b.deptText === 'object') {
        const dt = {}; for (const k in b.deptText) dt[String(+k || k)] = clean(b.deptText[k], 900); patch.deptText = dt;
      }
      if ('hours' in b && Array.isArray(b.hours)) patch.hours = b.hours.slice(0, 7).map(x => ({ d: clean(x.d, 40), from: clean(x.from, 5), to: clean(x.to, 5) }));
      const c = writeCfg(patch);
      try { st('INSERT INTO audit(at,u,kind,detail) VALUES(?,?,?,?)').run(nowISO(), (d.me(req) || {}).u || '', 'siteCfg', JSON.stringify(patch).slice(0, 400)); } catch (_) { }
      return send(res, 200, { ok: true, cfg: c }), true;
    }
    return false;
  }

  return { handle: handle, buildPublic: buildPublic, readCfg: readCfg };
}

module.exports = { makeSite, DAY_AR };
