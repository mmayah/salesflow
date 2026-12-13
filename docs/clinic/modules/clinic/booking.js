/* ============================================================
   وحدة العيادة — شاشة الحجز
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

function viewBooking() {
  const d = A.dateKey();
  const upcoming = A.db.appts.filter(a => a.date >= d && a.status === 'booked')
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const rows = upcoming.map(a => {
    const p = A.patient(a.patientId) || {};
    return '<div class="row">' +
      '<div class="rmain"><b>' + A.esc(p.name || '—') + '</b>' +
      '<span>' + A.esc(A.fmtDayShort(a.date)) + (a.time ? ' · ' + A.esc(A.fmtTime(a.time)) : '') + ' · ملف ' + A.esc(p.code || '') + '</span></div>' +
      '<div class="racts">' +
      '<button class="btn sm primary" data-act="receive" data-id="' + a.id + '">استلام</button>' +
      (p.phone ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="' + waLink(p, a) + '">واتساب</a>' : '') +
      '<button class="btn sm ghost" data-act="del-appt" data-id="' + a.id + '">حذف</button>' +
      '</div></div>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><h1>الحجز</h1><button class="btn primary" data-act="new-booking">＋ حجز جديد</button></div>' +
    '<p class="hint">الحجز بيدي المريض دور في يوم معين. لما يجي، الاستقبال بيستلمه ويحصّل الكشف.</p>' +
    (upcoming.length ? '<div class="list">' + rows + '</div>' : A.emptyBox('🗓️', 'مفيش حجوزات جاية', 'اضغط «حجز جديد» وتحجز لمريض بالتليفون أو من العيادة.')) +
    '</div>';
}

function bookingSheet() {
  const pats = A.db.patients.slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const opts = '<option value="">— مريض جديد —</option>' + pats.map(p => '<option value="' + p.id + '">' + A.esc(p.name + ' — ' + (p.phone || '') + ' — ملف ' + (p.code || '')) + '</option>').join('');
  const body =
    A.field('المريض', '<select data-f="patientId" id="bkPatient">' + opts + '</select>') +
    '<div id="bkNew" class="grid2">' +
    A.field('اسم المريض *', A.input('name', '', 'placeholder="اسم المريض"')) +
    A.field('التليفون *', A.input('phone', '', 'inputmode="tel" placeholder="01xxxxxxxxx"')) +
    A.field('السن', A.input('age', '', 'inputmode="numeric"')) +
    A.field('النوع', A.select('sex', [{ v: 'm', t: 'ذكر' }, { v: 'f', t: 'أنثى' }], 'm')) +
    '</div>' +
    '<div class="grid2">' +
    A.field('اليوم', '<input type="date" data-f="date" value="' + A.dateKey() + '">') +
    A.field('الساعة', '<input type="time" data-f="time" value="10:00">') +
    A.field('نوع الحجز', A.select('type', [{ v: 'walkin', t: 'حضوري' }, { v: 'phone', t: 'تليفون' }], 'phone')) +
    A.field('قيمة الكشف', A.input('fee', A.db.settings.fee, 'inputmode="decimal"')) +
    '</div>' +
    A.field('ملاحظات', A.input('note', '', 'placeholder="اختياري"'));
  A.sheet('حجز جديد', body, { saveAct: 'save-booking', saveLabel: 'حجز' });
  const sel = A.q('#bkPatient');
  const toggle = () => { A.q('#bkNew').style.display = sel.value ? 'none' : 'grid'; };
  sel.addEventListener('change', toggle); toggle();
}

function saveBooking() {
  const f = A.collect(A.q('#sheetHost'));
  let p = f.patientId ? A.patient(f.patientId) : null;
  if (!p) {
    if (!f.name) { A.uiAlert('error', 'اسم المريض مطلوب', 'اكتب اسم المريض الأول.'); return; }
    if (!f.phone) { A.uiAlert('error', 'رقم التليفون مطلوب', 'رقم التليفون إجباري لكل مريض.'); return; }
    p = A.db.patients.find(x => x.phone === f.phone) || null;
    if (!p) {
      p = { id: A.uid('p'), code: A.nextFileNo(), name: f.name, phone: f.phone, age: f.age, sex: f.sex, address: '', chronic: '', allergy: '', notes: '', createdAt: A.nowISO(), updatedAt: A.nowISO() };
      A.db.patients.push(p);
    }
  }
  const date = f.date || A.dateKey();
  const a = {
    id: A.uid('a'), patientId: p.id, date: date, time: f.time || '', queueNo: A.nextQueue(date),
    type: f.type, status: 'booked', fee: A.num(f.fee), paid: false, pay: 'cash',
    complaint: '', note: f.note || '', createdAt: A.nowISO(), updatedAt: A.nowISO()
  };
  A.db.appts.push(a);
  A.save(); A.closeSheet(); A.render();
  A.audit('حجز دور', p.name + ' — ' + A.fmtDayShort(date));
  A.toast('تم الحجز — ' + p.name + ' يوم ' + A.fmtDayShort(date) + (f.time ? ' الساعة ' + A.fmtTime(f.time) : ''));
}

function waLink(p, a) {
  let ph = String(p.phone || '').replace(/[^0-9]/g, '');
  if (ph.startsWith('0')) ph = '20' + ph.slice(1);
  const msg = 'أهلاً ' + (p.name || '') + '، موعدك في ' + (A.db.clinic.name || 'العيادة') +
    ' يوم ' + A.fmtDay(a.date) + (a.time ? ' الساعة ' + A.fmtTime(a.time) : '') + '.';
  return 'https://wa.me/' + ph + '?text=' + encodeURIComponent(msg);
}

  C.addScreen('booking', viewBooking, 'clinic');

  C.addActions({
    "new-booking": async function (el, id) { bookingSheet(); },
    "save-booking": async function (el, id) { saveBooking(); },
    "del-appt": async function (el, id) { {
        if (!(await A.uiConfirm('حذف الحجز؟', 'الحجز هيتشال من الدور ومش هينفع ترجّعه.', { danger: true, okText: 'احذف' }))) return;
        A.db.appts = A.db.appts.filter(a => a.id !== id); A.save(); A.render(); A.audit('حذف حجز', id); A.toast('تم حذف الحجز'); return;
      } },
  });
})(window.ClinicCore);
