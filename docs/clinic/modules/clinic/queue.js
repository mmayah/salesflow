/* ============================================================
   وحدة العيادة — شاشة الدور والاستقبال
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

function viewQueue() {
  const d = A.dateKey();
  const list = A.db.appts.filter(a => a.date === d && a.status !== 'cancelled').sort((a, b) => A.num(a.queueNo) - A.num(b.queueNo));
  const waiting = list.filter(a => a.status === 'waiting').length;
  const withDoc = list.filter(a => a.status === 'with_doctor').length;
  const done = list.filter(a => a.status === 'done').length;
  const cash = list.filter(a => a.paid).reduce((s, a) => s + A.num(a.fee), 0);

  let rows = list.map(a => {
    const p = A.patient(a.patientId) || {};
    const st = A.STATUS[a.status] || A.STATUS.booked;
    const repeat = A.db.appts.filter(x => x.date === d && x.patientId === a.patientId && x.status !== 'cancelled').length > 1;
    let act = '';
    if (a.status === 'booked') act = A.can('money') ? '<button class="btn sm primary" data-act="receive" data-id="' + a.id + '">استلام ودفع</button>' : '';
    else if (a.status === 'waiting') act = (A.can('visit') ? '<button class="btn sm primary" data-act="start" data-id="' + a.id + '">بدء الكشف</button>' : '') +
      '<button class="btn sm ghost" data-act="print-ticket" data-id="' + a.id + '">تذكرة</button>';
    else if (a.status === 'with_doctor') act = A.can('visit') ? '<button class="btn sm primary" data-act="openvisit" data-id="' + a.id + '">متابعة الكشف</button>' : '';
    else if (a.status === 'done') act = A.can('patients') ? '<button class="btn sm ghost" data-act="openpatient" data-id="' + a.patientId + '">الملف</button>' : '';
    if (a.paid && A.can('money')) act += '<button class="btn sm ghost" data-act="print-receipt" data-id="' + a.id + '">إيصال</button>';
    return '<div class="qrow ' + st.c + '">' +
      '<div class="qnum">' + A.esc(a.queueNo) + '</div>' +
      '<div class="qmain">' +
      '<div class="qname"><span class="qn" data-act="openpatient" data-id="' + a.patientId + '">' + A.esc(p.name || '—') + '</span>' + A.chip(st.t, st.c) +
      (repeat ? '<span class="chip soft" title="نفس المريض له دور تاني النهاردة">زيارة تانية</span>' : '') + '</div>' +
      '<div class="qmeta">' + (p.age ? A.esc(p.age) + ' سنة · ' : '') + (p.sex === 'f' ? 'أنثى' : 'ذكر') +
      ' · ملف ' + A.esc(p.code || '—') + ' · ' + (a.type === 'phone' ? 'تليفون' : 'حضور') +
      (a.time ? ' · ' + A.esc(A.fmtTime(a.time)) : '') + (a.paid ? ' · مدفوع' : '') + '</div>' +
      (act ? '<div class="qacts">' + act + '</div>' : '') +
      '</div>' +
      '</div>';
  }).join('');

  if (!list.length) rows = A.emptyBox('📋', 'مفيش مرضى في الدور النهاردة', 'اضغط «دور جديد» لما المريض يجي، أو احجز من تبويب «حجز».');

  return '<div class="page">' +
    '<div class="hero">' +
    '<div class="hero-top"><div class="hero-id">' + A.logoHTML('hero-logo') +
    '<div class="hero-meta"><div class="hero-hi" title="' + A.esc(A.db.clinic.name || 'العيادة') + '">' + A.esc(A.db.clinic.name || 'العيادة') + '</div>' +
    '<div class="hero-date">' + A.esc(A.fmtDay(d)) + '</div>' +
    '</div></div>' +
    (A.can('money') ? '<button class="btn white sm hero-cta" data-act="new-walkin">＋ دور جديد</button>' : '') + '</div>' +
    '<div class="stats">' +
    '<div class="stat"><b>' + waiting + '</b><span>في الانتظار</span></div>' +
    '<div class="stat"><b>' + withDoc + '</b><span>مع الدكتور</span></div>' +
    '<div class="stat"><b>' + done + '</b><span>خلصوا</span></div>' +
    (A.can('money') ? '<div class="stat"><b>' + A.money(cash) + '</b><span>المحصل</span></div>'
      : '<div class="stat"><b>' + list.length + '</b><span>إجمالي اليوم</span></div>') +
    '</div></div>' +
    '<div class="list">' + rows + '</div>' +
    '<div class="acct-strip"><span>' + A.esc((A.me() || {}).name || '') + ' — ' + (A.ROLE_LABEL[(A.me() || {}).role] || '') + '</span>' +
    '<span style="display:flex;gap:6px">' +
    (A.can('settings') ? '<button class="btn ghost sm" data-act="go-users">المستخدمين</button>' : '') +
    '<button class="btn ghost sm" data-act="logout">خروج</button></span></div>' +
    '</div>';
}

function receptionSheet(apptId) {
  const a = apptId ? A.apptOf(apptId) : null;
  const p = a ? (A.patient(a.patientId) || {}) : {};
  const fee = a ? a.fee : A.db.settings.fee;
  const body =
    '<div class="grid2">' +
    A.field('الاسم بالكامل *', A.input('name', p.name, 'required placeholder="اسم المريض"')) +
    A.field('التليفون *', A.input('phone', p.phone, 'required inputmode="tel" placeholder="01xxxxxxxxx"')) +
    A.field('السن', A.input('age', p.age, 'inputmode="numeric" placeholder="سنة"')) +
    A.field('النوع', A.select('sex', [{ v: 'm', t: 'ذكر' }, { v: 'f', t: 'أنثى' }], p.sex || 'm')) +
    '</div>' +
    A.field('العنوان', A.input('address', p.address, 'placeholder="اختياري"')) +
    A.field('الشكوى / سبب الزيارة', A.textarea('complaint', a ? A.complaintOf(a) : '', 'placeholder="اختياري — الدكتور يقدر يزودها بعدين"')) +
    '<div class="pay-box">' +
    '<div class="grid2">' +
    A.field('قيمة الكشف', A.input('fee', fee, 'inputmode="decimal"')) +
    A.field('طريقة الدفع', A.select('pay', [{ v: 'cash', t: 'كاش' }, { v: 'card', t: 'فيزا' }, { v: 'ins', t: 'تأمين' }, { v: 'free', t: 'مجاني' }], a ? (a.pay || 'cash') : 'cash')) +
    '</div>' +
    '<label class="check"><input type="checkbox" data-f="paid"' + (a ? (a.paid ? ' checked' : '') : ' checked') + '> تم تحصيل الفلوس</label>' +
    '</div>' +
    (a ? '' : '<label class="check"><input type="checkbox" data-f="urgent"> حالة مستعجلة (تتقدم في الدور)</label>');

  A.sheet(a ? 'استلام المريض' : 'دور جديد', body, {
    saveAct: a ? 'save-receive' : 'save-walkin',
    saveLabel: a ? 'تأكيد الاستلام' : 'تسجيل في الدور'
  });
  A.q('#sheetHost').dataset.appt = apptId || '';
}

function saveReception(apptId) {
  const s = A.q('#sheetHost');
  const f = A.collect(s);
  if (!f.name) { A.uiAlert('error', 'اسم المريض مطلوب', 'اكتب اسم المريض الأول.'); return; }
  if (!f.phone) { A.uiAlert('error', 'رقم التليفون مطلوب', 'رقم التليفون إجباري لكل مريض — بيه بنبحث وبنتواصل.'); return; }
  let p = apptId ? A.patient((A.apptOf(apptId) || {}).patientId) : null;
  if (!p) {
    // try match by phone
    p = A.db.patients.find(x => x.phone === f.phone) || null;
  }
  if (!p) {
    p = { id: A.uid('p'), code: A.nextFileNo(), name: f.name, phone: f.phone, age: f.age, sex: f.sex, address: f.address, chronic: '', allergy: '', notes: '', createdAt: A.nowISO(), updatedAt: A.nowISO() };
    A.db.patients.push(p);
  } else {
    p.name = f.name || p.name; p.phone = f.phone; p.age = f.age || p.age; p.sex = f.sex || p.sex;
    if (f.address) p.address = f.address;
    p.updatedAt = A.nowISO();
  }
  let a;
  if (apptId) { a = A.apptOf(apptId); }
  else {
    a = {
      id: A.uid('a'), patientId: p.id, date: A.dateKey(), time: '', queueNo: A.nextQueue(A.dateKey()),
      type: 'walkin', status: 'waiting', fee: A.num(f.fee), paid: !!f.paid, pay: f.pay,
      urgent: !!f.urgent, createdAt: A.nowISO(), updatedAt: A.nowISO()
    };
    if (f.urgent) a.queueNo = 0.5;
    A.db.appts.push(a);
  }
  a.status = 'waiting';
  a.fee = A.num(f.fee); a.paid = !!f.paid; a.pay = f.pay;
  A.setComplaint(a.id, f.complaint || '');
  a.updatedAt = A.nowISO();
  A.save(); A.closeSheet(); A.render();
  A.audit('استلام ودفع', p.name + ' — ' + A.money(a.fee || 0) + ' — دور ' + a.queueNo);
  A.uiAlert('success', 'تم تسجيل الدور', 'دور رقم ' + a.queueNo + ' لـ ' + p.name + ' — ' + A.money(a.fee || 0));
}

function startVisit(apptId) {
  const a = A.apptOf(apptId); if (!a) return;
  if (a.status === 'booked') a.status = 'waiting';
  a.status = 'with_doctor';
  if (!a.paid) { /* doctor can still see; reception handles money */ }
  a.updatedAt = A.nowISO();
  A.save();
  A.draft = C.api.draftFor(apptId);
  A.go('/visit/' + apptId);
}

function quickVisit(patientId) {
  const p = A.patient(patientId); if (!p) return;
  const a = {
    id: A.uid('a'), patientId: p.id, date: A.dateKey(), time: '', queueNo: A.nextQueue(A.dateKey()),
    type: 'walkin', status: 'with_doctor', fee: A.num(A.db.settings.fee), paid: false, pay: 'cash',
    complaint: '', createdAt: A.nowISO(), updatedAt: A.nowISO()
  };
  A.db.appts.push(a); A.save();
  A.draft = C.api.newDraft(a, p);
  A.go('/visit/' + a.id);
}

  C.addScreen('queue', viewQueue, 'clinic');

  C.addActions({
    "new-walkin": async function (el, id) { receptionSheet(''); },
    "receive": async function (el, id) { receptionSheet(id); },
    "save-walkin": async function (el, id) { saveReception(''); },
    "save-receive": async function (el, id) { saveReception(A.q('#sheetHost').dataset.appt || ''); },
    "start": async function (el, id) { startVisit(id); },
    "quick-visit": async function (el, id) { quickVisit(id); },
  });
})(window.ClinicCore);
