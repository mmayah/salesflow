/* ============================================================
   وحدة العيادة — شاشة الدور والاستقبال
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

function viewQueue() {
  const d = A.dateKey();
  const meU = A.me() || {};
  const onlyMine = !!A.db.settings.polyclinic && meU.role === 'doctor';
  const list = A.db.appts.filter(a => a.date === d && a.status !== 'cancelled' && (!onlyMine || a.doctorId === meU.id))
    .sort((a, b) => A.num(a.queueNo) - A.num(b.queueNo));
  const waiting = list.filter(a => a.status === 'waiting').length;
  const withDoc = list.filter(a => a.status === 'with_doctor').length;
  const done = list.filter(a => a.status === 'done').length;
  const cash = list.filter(a => a.paid).reduce((s, a) => s + A.num(a.fee), 0);

  let rows = list.map(a => {
    const p = A.patient(a.patientId) || {};
    const st = A.STATUS[a.status] || A.STATUS.booked;
    const isConsult = a.type === 'consult';
    const repeat = A.db.appts.filter(x => x.date === d && x.patientId === a.patientId && x.status !== 'cancelled').length > 1;
    let act = '';
    if (a.status === 'booked') act = A.can('money') ? '<button class="btn sm primary" data-act="receive" data-id="' + a.id + '">استلام ودفع</button>' : '';
    else if (a.status === 'waiting') act = (A.can('visit') ? '<button class="btn sm primary" data-act="start" data-id="' + a.id + '">بدء الكشف</button>' : '') +
      '<button class="btn sm ghost" data-act="print-ticket" data-id="' + a.id + '">تذكرة</button>';
    else if (a.status === 'with_doctor') act = A.can('visit') ? '<button class="btn sm primary" data-act="openvisit" data-id="' + a.id + '">متابعة الكشف</button>' : '';
    else if (a.status === 'done') act = A.can('patients') ? '<button class="btn sm ghost" data-act="openpatient" data-id="' + a.patientId + '">الملف</button>' : '';
    if (a.paid && A.can('money')) act += '<button class="btn sm ghost" data-act="print-receipt" data-id="' + a.id + '">إيصال</button>';
    if (A.db.settings.polyclinic && A.can('money') && a.status !== 'done') act += '<button class="btn sm ghost" data-act="reassign" data-id="' + a.id + '">تحويل لدكتور</button>';
    return '<div class="qrow ' + st.c + '">' +
      '<div class="qnum">' + A.esc(a.queueNo) + '</div>' +
      '<div class="qmain">' +
      '<div class="qname"><span class="qn" data-act="openpatient" data-id="' + a.patientId + '">' + A.esc(p.name || '—') + '</span>' + A.chip(st.t, st.c) +
      (isConsult ? '<span class="chip soft" title="متابعة بعد كشف سابق">استشارة</span>' : '') +
      (repeat ? '<span class="chip soft" title="نفس المريض له دور تاني النهاردة">زيارة تانية</span>' : '') + '</div>' +
      '<div class="qmeta">' + (p.age ? A.esc(p.age) + ' سنة · ' : '') + (p.sex === 'f' ? 'أنثى' : 'ذكر') +
      ' · ملف ' + A.esc(p.code || '—') + ' · ' + (a.type === 'phone' ? 'تليفون' : (isConsult ? 'استشارة متابعة' : 'حضور')) +
      (a.time ? ' · ' + A.esc(A.fmtTime(a.time)) : '') + (a.paid ? ' · مدفوع' : '') +
      (A.db.settings.polyclinic ? ' · ' + A.esc((A.db.users.find(u => u.id === a.doctorId) || {}).name || 'من غير دكتور') : '') + '</div>' +
      (act ? '<div class="qacts">' + act + '</div>' : '') +
      '</div>' +
      '</div>';
  }).join('');

  if (!list.length) rows = A.emptyBox('📋', 'مفيش مرضى في الدور النهاردة', 'اضغط «دور جديد» لما المريض يجي، أو احجز من تبويب «حجز».');

  /* تنبيه ازدحام الدور */
  function waitMin(a) {
    const t = Date.parse(a.updatedAt || a.createdAt || '');
    if (!t) return 0;
    return Math.max(0, Math.round((Date.now() - t) / 60000));
  }
  const wList = list.filter(a => a.status === 'waiting');
  const waits = wList.map(waitMin).sort((x, y) => y - x);
  const maxWait = waits.length ? waits[0] : 0;
  const avgWait = waits.length ? Math.round(waits.reduce((s, x) => s + x, 0) / waits.length) : 0;
  const crowded = wList.length >= A.crowdN() || maxWait >= A.crowdMin();
  const crowdCard = (A.db.settings.crowdOn !== false && wList.length > 1)
    ? '<div class="card' + (crowded ? ' crowd-alert' : '') + '" style="margin-bottom:10px">' +
      '<div class="r-row"><span>' + (crowded ? '⚠️ الدور زحم' : '⏱️ انتظار الدور') + '</span>' +
      '<b>' + wList.length + ' مستني · أطول انتظار ' + maxWait + ' د · المتوسط ' + avgWait + ' د</b></div>' +
      (crowded ? '<div class="muted" style="font-size:12.5px;padding:0 4px 4px">' +
        (wList.length >= A.crowdN() ? 'العدد وصل ' + wList.length + ' (الحد ' + A.crowdN() + '). ' : '') +
        (maxWait >= A.crowdMin() ? 'فيه مريض مستني ' + maxWait + ' دقيقة (الحد ' + A.crowdMin() + '). ' : '') +
        'ممكن تطمن اللي مستني أو توزّعهم على دكتور تاني.</div>' : '') +
      '</div>'
    : '';
  /* تنبيه الاستقبال: استشارات النهاردة والمتأخرة */
  const cToday = A.consultsToday(), cLate = A.consultsLate();
  const consultAlert = (cToday.length || cLate.length)
    ? '<div class="card" style="margin-bottom:10px">' +
      '<div class="r-row"><span>استشارات النهاردة</span><b>' + cToday.length + '</b></div>' +
      (cLate.length ? '<div class="r-row"><span style="color:#b45309">استشارات متأخرة (ماجاتش)</span><b style="color:#b45309">' + cLate.length + '</b></div>' +
        cLate.slice(0, 5).map(function (c) {
          const p = A.patient(c.patientId) || {};
          return '<div class="r-row"><span>' + A.esc(p.name || '—') + ' · ' + A.esc(A.fmtDayShort(c.date)) + '</span>' +
            '<button class="btn ghost sm" data-act="consult-done" data-id="' + c.id + '">جاهز</button></div>';
        }).join('') : '') +
      (cToday.length ? cToday.slice(0, 5).map(function (c) {
        const p = A.patient(c.patientId) || {};
        return '<div class="r-row"><span>' + A.esc(p.name || '—') + (c.time ? ' · ' + A.esc(A.fmtTime(c.time)) : '') + '</span>' +
          '<b>' + A.money(c.fee) + '</b></div>';
      }).join('') : '') +
      '</div>'
    : '';

  return '<div class="page">' + crowdCard + consultAlert +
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

function doctorList() {
  return A.db.users.filter(u => u.role === 'doctor' && u.active !== false);
}
function doctorOptions(sel) {
  const list = doctorList();
  return [{ v: '', t: list.length ? '— اختر الدكتور —' : 'مفيش دكاترة مسجلين' }]
    .concat(list.map(u => ({ v: u.id, t: u.name })))
    .map(o => o);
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
    (A.db.settings.polyclinic ? A.field('الدكتور المسؤول', A.select('doctorId', doctorOptions(), a ? (a.doctorId || '') : '')) : '') +
    (A.activeInsurers().length ? A.field('شركة التأمين',
      A.select('insurerId', [{ v: '', t: 'بدون تأمين (كاش)' }].concat(A.activeInsurers().map(x => ({ v: x.id, t: x.name + ' — تغطية ' + A.num(x.coverage) + '%' }))),
        a ? (a.insurerId || '') : '')) + '<div id="insHint" class="hint" style="margin:-4px 0 8px"></div>' : '') +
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
  /* البولي كلينك: لما الاستقبال يختار دكتور، قيمة الكشف تاخد سعر الدكتور لو محدد */
  const insSel = A.q('#sheetHost select[data-f="insurerId"]');
  if (insSel) {
    const upd = function () {
      const feeIn = A.q('#sheetHost [data-f="fee"]');
      const hint = A.q('#insHint');
      const ins = A.insurerOf(insSel.value);
      if (ins && ins.fee && feeIn) feeIn.value = ins.fee;
      if (hint) {
        if (!ins) { hint.textContent = ''; return; }
        const sp = A.splitBill(feeIn ? feeIn.value : 0, ins.id);
        hint.textContent = 'حصة الشركة ' + A.money(sp.company) + ' · المريض بيدفع ' + A.money(sp.patient);
      }
    };
    insSel.addEventListener('change', upd);
    const feeIn2 = A.q('#sheetHost [data-f="fee"]');
    if (feeIn2) feeIn2.addEventListener('input', upd);
    upd();
  }
  const ds = A.q('#sheetHost select[data-f="doctorId"]');
  if (ds) ds.addEventListener('change', function () {
    const u = A.db.users.find(x => x.id === ds.value);
    const feeIn = A.q('#sheetHost [data-f="fee"]');
    if (u && u.fee && feeIn) feeIn.value = u.fee;
  });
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
      urgent: !!f.urgent, doctorId: A.db.settings.polyclinic ? (f.doctorId || '') : '',
      createdAt: A.nowISO(), updatedAt: A.nowISO()
    };
    if (f.urgent) a.queueNo = 0.5;
    A.db.appts.push(a);
  }
  a.status = 'waiting';
  a.fee = A.num(f.fee); a.paid = !!f.paid; a.pay = f.pay;
  if (A.db.settings.polyclinic && f.doctorId) a.doctorId = f.doctorId;
  if (A.q('#sheetHost select[data-f="insurerId"]')) {
    const ins = A.insurerOf(f.insurerId);
    const sp = A.splitBill(a.fee, f.insurerId);
    a.insurerId = ins ? ins.id : '';
    a.insurerName = ins ? ins.name : '';
    a.coverage = ins ? sp.coverage : 0;
    a.companyShare = sp.company;
    a.patientShare = sp.patient;
  }
  A.setComplaint(a.id, f.complaint || '');
  a.updatedAt = A.nowISO();
  A.save(); A.closeSheet(); A.render();
  A.audit('استلام ودفع', p.name + ' — ' + A.money(a.fee || 0) + ' — دور ' + a.queueNo);
  A.uiAlert('success', 'تم تسجيل الدور', 'دور رقم ' + a.queueNo + ' لـ ' + p.name + ' — ' + A.money(a.fee || 0));
}

function startVisit(apptId) {
  const a = A.apptOf(apptId); if (!a) return;
  const meU = A.me() || {};
  if (A.db.settings.polyclinic && !a.doctorId && meU.role === 'doctor') a.doctorId = meU.id;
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
    complaint: '', doctorId: (A.db.settings.polyclinic && (A.me() || {}).role === 'doctor') ? (A.me() || {}).id : '',
    createdAt: A.nowISO(), updatedAt: A.nowISO()
  };
  A.db.appts.push(a); A.save();
  A.draft = C.api.newDraft(a, p);
  A.go('/visit/' + a.id);
}

  C.addScreen('queue', viewQueue, 'clinic');

  C.addActions({
    'consult-done': async function (el, id) {
      const c = A.apptOf(id); if (!c) return;
      const today = A.dateKey();
      c.date = today; c.queueNo = A.nextQueue(today); c.status = 'waiting'; c.updatedAt = A.nowISO();
      A.save(); A.render(); A.audit('استشارة وصلت', (A.patient(c.patientId) || {}).name || '');
      A.toast('الاستشارة دخلت الدور');
    },
    "new-walkin": async function (el, id) { receptionSheet(''); },
    "receive": async function (el, id) { receptionSheet(id); },
    "save-walkin": async function (el, id) { saveReception(''); },
    "save-receive": async function (el, id) { saveReception(A.q('#sheetHost').dataset.appt || ''); },
    "start": async function (el, id) { startVisit(id); },
    "quick-visit": async function (el, id) { quickVisit(id); },
    "reassign": async function (el, id) {
      const a = A.apptOf(id); if (!a) return;
      A.sheet('تحويل المريض لدكتور',
        A.field('الدكتور', A.select('doctorId', doctorOptions(), a.doctorId || '')),
        { saveAct: 'save-reassign', saveLabel: 'حوّل' });
      A.q('#sheetHost').dataset.appt = id;
    },
    "save-reassign": async function (el, id) {
      const host = A.q('#sheetHost');
      const a = A.apptOf(host.dataset.appt); if (!a) return;
      const f = A.collect(host);
      a.doctorId = f.doctorId || '';
      a.updatedAt = A.nowISO();
      A.save(); A.closeSheet(); A.render();
      const u = A.db.users.find(x => x.id === a.doctorId);
      A.audit('تحويل مريض لدكتور', (A.patient(a.patientId) || {}).name + ' → ' + ((u && u.name) || 'من غير دكتور'));
      A.toast('اتحوّل لـ ' + ((u && u.name) || 'من غير دكتور'));
    },
  });
})(window.ClinicCore);
