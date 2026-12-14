/* ============================================================
   وحدة العيادة — المرضى والملف الطبي والمرفقات
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

function patientRowsHTML() {
  const term = A.pSearch.trim().toLowerCase();
  let list = A.db.patients.slice();
  if (term) {
    list = list.filter(p =>
      (p.name || '').toLowerCase().includes(term) ||
      (p.phone || '').includes(term) ||
      String(p.code || '').includes(term));
  }
  list.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
  if (!list.length) return A.emptyBox('👥', term ? 'مفيش نتائج' : 'مفيش مرضى مسجلين',
    term ? 'جرّب اسم تاني أو رقم ملف أو تليفون.' : 'أول مريض يتسجل من «دور جديد» أو «مريض جديد».');
  const rows = list.slice(0, 200).map(p => {
    const vs = A.visitsOf(p.id);
    const last = vs[0];
    return '<div class="pt-row" data-act="openpatient" data-id="' + p.id + '">' +
      '<div class="pt-c pt-name"><b>' + A.esc(p.name) + '</b>' +
      '<span class="pt-file">#' + A.esc(p.code) + '</span>' +
      '<span class="pt-sub">' + A.esc(p.phone || '—') + (p.age ? ' · ' + A.esc(p.age) + ' سنة' : '') +
      ' · ' + (vs.length ? vs.length + ' زيارة' : 'لم يزر بعد') + '</span></div>' +
      '<div class="pt-c pt-phone">' + A.esc(p.phone || '—') + '</div>' +
      '<div class="pt-c pt-age">' + (p.age ? A.esc(p.age) + ' سنة' : '—') + '</div>' +
      '<div class="pt-c pt-visits">' + (vs.length ? '<b>' + vs.length + '</b>' + (last ? ' <i>' + A.esc(A.fmtDayShort((last.date || '').slice(0, 10))) + '</i>' : '') : '<span class="muted">جديد</span>') + '</div>' +
      '</div>';
  }).join('');
  return '<div class="ptable">' +
    '<div class="pt-head"><span>المريض</span><span>التليفون</span><span>السن</span><span>الزيارات</span></div>' +
    rows + '</div>';
}

function patientsCountHTML() {
  const term = A.pSearch.trim();
  if (!term) return A.db.patients.length + ' مريض';
  const t = term.toLowerCase();
  const n = A.db.patients.filter(p => (p.name || '').toLowerCase().includes(t) || (p.phone || '').includes(t) || String(p.code || '').includes(t)).length;
  return n + ' نتيجة';
}

function viewPatients() {
  return '<div class="page">' +
    '<div class="page-head"><h1>المرضى</h1><button class="btn primary" data-act="new-patient">＋ مريض جديد</button></div>' +
    '<div class="search"><input id="pSearch" type="search" placeholder="ابحث بالاسم أو رقم الملف أو التليفون" value="' + A.esc(A.pSearch) + '"></div>' +
    '<div class="muted-count" id="pCount">' + A.esc(patientsCountHTML()) + '</div>' +
    '<div id="pList">' + patientRowsHTML() + '</div>' +
    '</div>';
}

function patientSheet(id) {
  const p = id ? A.patient(id) : {};
  const body =
    '<div class="grid2">' +
    A.field('الاسم بالكامل *', A.input('name', p.name, 'placeholder="اسم المريض"')) +
    A.field('التليفون *', A.input('phone', p.phone, 'inputmode="tel" placeholder="01xxxxxxxxx"')) +
    A.field('السن', A.input('age', p.age, 'inputmode="numeric"')) +
    A.field('النوع', A.select('sex', [{ v: 'm', t: 'ذكر' }, { v: 'f', t: 'أنثى' }], p.sex || 'm')) +
    '</div>' +
    A.field('العنوان', A.input('address', p.address, 'placeholder="اختياري"')) +
    A.field('أمراض مزمنة', A.textarea('chronic', p.chronic, 'placeholder="ضغط، سكر، ربو… (تظهر للدكتور في كل زيارة)"')) +
    A.field('حساسية من أدوية', A.textarea('allergy', p.allergy, 'placeholder="مثال: بنسلين"')) +
    (id ? '' : A.field('رقم الملف', A.input('code', A.nextFileNo(), 'inputmode="numeric"') + '<i class="note">بيتولد تلقائي — تقدر تغيّره</i>'));
  A.sheet(id ? 'تعديل بيانات المريض' : 'مريض جديد', body, { saveAct: 'save-patient', saveLabel: 'حفظ' });
  A.q('#sheetHost').dataset.pid = id || '';
}

function savePatient() {
  const f = A.collect(A.q('#sheetHost'));
  const id = A.q('#sheetHost').dataset.pid;
  if (!f.name) { A.toast('اكتب الاسم'); return; }
  if (!f.phone) { A.toast('رقم التليفون مطلوب'); return; }
  if (id) {
    const p = A.patient(id);
    Object.assign(p, { name: f.name, phone: f.phone, age: f.age, sex: f.sex, address: f.address, chronic: f.chronic, allergy: f.allergy, updatedAt: A.nowISO() });
  } else {
    const p = {
      id: A.uid('p'), code: f.code || A.nextFileNo(), name: f.name, phone: f.phone, age: f.age, sex: f.sex,
      address: f.address, chronic: f.chronic, allergy: f.allergy, notes: '', createdAt: A.nowISO(), updatedAt: A.nowISO()
    };
    A.db.patients.push(p);
  }
  A.save(); A.closeSheet(); A.render();
  A.audit('حفظ بيانات مريض', f.name);
  A.uiAlert('success', 'تم حفظ بيانات المريض', f.name);
}

function apptsOfPatientHTML(pid) {
  const list = A.db.appts.filter(a => a.patientId === pid).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 20);
  if (!list.length) return A.emptyBox('🗓️', 'مفيش مواعيد', 'أول حجز هيظهر هنا.');
  return list.map(a => '<div class="r-row"><span>' + A.esc(A.fmtDayShort(a.date)) + (a.time ? ' — ' + A.esc(A.fmtTime(a.time)) : '') +
    '<div class="muted" style="font-size:12px">دور ' + A.esc(a.queueNo) + ' · ' + A.esc(A.STATUS[a.status] ? A.STATUS[a.status].t : '') + '</div></span>' +
    '<b style="font-size:12px">' + (a.paid ? A.money(a.fee) : 'غير مدفوع') + '</b></div>').join('');
}

function viewPatient(id) {
  const p = A.patient(id);
  if (!p) return A.emptyBox('❓', 'المريض مش موجود', '');
  const vs = A.visitsOf(p.id);
  const allDrugs = {};
  vs.forEach(v => (v.lines || []).forEach(l => {
    const n = (A.drugOf(l.drugId) || {}).name || l.drugName;
    if (n) allDrugs[n] = (allDrugs[n] || 0) + 1;
  }));
  const drugChips = Object.keys(allDrugs).slice(0, 24).map(n => A.chip(n + (allDrugs[n] > 1 ? ' ×' + allDrugs[n] : ''), 'soft')).join('');

  const visitsHTML = vs.map(v => {
    const dx = v.diagnosis || 'كشف';
    const lines = (v.lines || []).filter(l => l.drugId || l.drugName);
    return '<div class="card visit-card">' +
      '<div class="vc-head"><b>' + A.esc(A.fmtDayShort((v.date || '').slice(0, 10))) + '</b>' +
      '<span class="muted">' + (v.doctor ? A.esc(v.doctor) : '') + '</span></div>' +
      (v.complaint ? '<div class="vc-line"><i>الشكوى:</i> ' + A.esc(v.complaint) + '</div>' : '') +
      (v.diagnosis ? '<div class="vc-line"><i>التشخيص:</i> ' + A.esc(v.diagnosis) + '</div>' : '') +
      (lines.length ? '<ul class="rx-mini">' + lines.map(l => '<li>' + A.esc(C.api.lineText(l)) + '</li>').join('') + '</ul>' : '') +
      (v.advice ? '<div class="vc-line"><i>تعليمات:</i> ' + A.esc(v.advice) + '</div>' : '') +
      '<div class="vc-foot"><button class="btn sm ghost" data-act="print-visit" data-id="' + v.id + '">طباعة الروشتة</button>' +
      '<button class="btn sm ghost" data-act="repeat-visit" data-id="' + v.id + '" title="كشف جديد بنفس الأدوية">إعادة صرف</button>' +
      (p.phone && A.db.settings.waOn !== false ? '<button class="btn sm ghost" data-act="wa-visit" data-id="' + v.id + '" title="إرسال ملخص على واتساب">واتساب</button>' : '') +
      '<button class="btn sm ghost" data-act="edit-visit" data-id="' + v.id + '">تعديل</button></div>' +
      '</div>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><button class="btn ghost sm" data-act="back">‹ رجوع</button>' +
    '<div class="ph-acts"><button class="btn ghost sm" data-act="edit-patient" data-id="' + p.id + '">تعديل</button></div></div>' +
    '<div class="pat-head card">' +
    '<div class="avatar">' + A.esc((p.name || '؟').trim().charAt(0)) + '</div>' +
    '<div><h2>' + A.esc(p.name) + '</h2>' +
    '<div class="pmeta">ملف <b>#' + A.esc(p.code) + '</b> · ' + A.esc(p.phone || '') + (p.age ? ' · ' + A.esc(p.age) + ' سنة' : '') + ' · ' + (p.sex === 'f' ? 'أنثى' : 'ذكر') + '</div>' +
    (p.address ? '<div class="pmeta">' + A.esc(p.address) + '</div>' : '') +
    '</div></div>' +
    (A.can('visit') && (p.chronic || p.allergy) ? '<div class="alerts">' +
      (p.chronic ? '<div class="alert red"><b>أمراض مزمنة</b><span>' + A.esc(p.chronic) + '</span></div>' : '') +
      (p.allergy ? '<div class="alert amber"><b>حساسية</b><span>' + A.esc(p.allergy) + '</span></div>' : '') +
      '</div>' : '') +
    '<div class="quick">' +
    (A.can('visit') ? '<button class="btn primary block" data-act="quick-visit" data-id="' + p.id + '">كشف جديد</button>' : '') +
    '<a class="btn ghost block" href="tel:' + A.esc(p.phone || '') + '">اتصل</a>' +
    (A.can('visit') ? '<button class="btn ghost block" data-act="print-file" data-id="' + p.id + '">طباعة الملف الطبي</button>' : '') +
    (A.can('visit') ? '<button class="btn ghost block" data-act="med-report" data-id="' + p.id + '">تقرير طبي لجهة العمل</button>' : '') +
    '</div>' +
    (A.can('visit') && drugChips ? '<div class="sec"><h3>أدوية اتكتبت له قبل كده</h3><div class="chips">' + drugChips + '</div></div>' : '') +
    (A.can('visit')
      ? '<div class="sec"><h3>الزيارات (' + vs.length + ')</h3>' + (vs.length ? visitsHTML : A.emptyBox('📄', 'مفيش زيارات', 'أول كشف هيتسجل هنا.')) + '</div>'
      : '<div class="sec"><h3>المواعيد والمدفوعات</h3>' + apptsOfPatientHTML(p.id) + '</div>') +
    (A.can('visit') ? '<div class="sec"><div class="sec-head"><h3>الأشعة والتحاليل</h3>' +
      '<button class="btn ghost sm" data-act="add-att" data-id="' + p.id + '">＋ مرفق</button></div>' +
      '<div id="attBox"></div></div>' : '') +
    '</div>';
}

function medReportSheet(patientId) {
  const p = A.patient(patientId); if (!p) return;
  const vs = A.visitsOf(patientId);
  const last = vs[0] || {};
  A.sheet('تقرير طبي لجهة العمل',
    '<div class="muted">لـ ' + A.esc(p.name) + ' — ملف #' + A.esc(p.code) + '</div>' +
    A.field('اسم الموظف / العامل', A.input('empName', p.name || '')) +
    A.field('جهة العمل (الشركة / الجهة)', A.input('employer', '', 'placeholder="اسم جهة العمل"')) +
    A.field('التشخيص / الحالة', A.textarea('dx', last.diagnosis || last.complaint || '', 'rows="2"')) +
    '<div class="grid2">' +
    A.field('مدة الإجازة (أيام)', A.input('days', '3', 'inputmode="numeric"')) +
    A.field('تاريخ التقرير', A.input('date', A.dateKey(), 'type="date"')) +
    '</div>' +
    A.field('التوصيات', A.textarea('recs', 'يحتاج راحة تامة لمدة المذكورة، مع الاستمرار على العلاج الموصوف، ومراجعة العيادة بعد انتهاء الإجازة.', 'rows="3"')),
    { saveAct: 'save-med-report', saveLabel: 'طباعة التقرير' });
  A.q('#sheetHost').dataset.pid = patientId;
}

function printMedReport() {
  const host = A.q('#sheetHost');
  const f = A.collect(host);
  const pid = host.dataset.pid;
  const p = A.patient(pid) || {};
  const c = A.db.clinic;
  const days = A.num(f.days) || 0;
  const lastV = A.visitsOf(pid)[0] || {};
  const doc = A.doctorOf({ doctorId: lastV.doctorId || (A.me() || {}).id || '' });
  const html = '<div class="rx-sheet mr-sheet">' +
    '<div class="rx-h"><div class="rx-h-l">' + A.logoHTML('rx-logo') +
    '<div><div class="rx-cname">' + A.esc(c.name || 'العيادة') + '</div>' + A.doctorCardHTML(doc) + '</div></div>' +
    '</div>' +
    '<div class="mr-title">تقرير طبي</div>' +
    '<div class="mr-row"><span>التاريخ</span><b>' + A.esc(A.fmtDay(f.date || A.dateKey())) + '</b></div>' +
    '<div class="mr-row"><span>اسم الموظف</span><b>' + A.esc(f.empName || p.name || '') + '</b></div>' +
    (f.employer ? '<div class="mr-row"><span>جهة العمل</span><b>' + A.esc(f.employer) + '</b></div>' : '') +
    '<div class="mr-row"><span>السن</span><b>' + A.esc(p.age || '—') + ' سنة</b></div>' +
    '<div class="mr-body"><b>التشخيص / الحالة:</b><br>' + A.esc(f.dx || '—') + '</div>' +
    (days ? '<div class="mr-row"><span>مدة الإجازة</span><b>' + days + ' يوم</b></div>' : '') +
    '<div class="mr-body"><b>التوصيات:</b><br>' + A.esc(f.recs || '') + '</div>' +
    '<div class="mr-foot"><div class="rx-sign">توقيع وختم الطبيب: ____________</div>' + A.stampHTML('rx-stamp') + '</div>' +
    '</div>';
  A.closeSheet();
  A.beginPrint(html);
  A.audit('تقرير طبي لجهة عمل', (p.name || '') + (f.employer ? ' — ' + f.employer : ''));
}

function followupSheet(patientId) {
  const p = A.patient(patientId); if (!p) return;
  const d = new Date(); d.setDate(d.getDate() + A.num(A.db.settings.followup || 7));
  const body =
    '<div class="muted">متابعة لـ ' + A.esc(p.name) + '</div>' +
    A.field('يوم المتابعة', '<input type="date" data-f="date" value="' + A.dateKey(d) + '">') +
    A.field('الساعة', '<input type="time" data-f="time" value="17:00">') +
    A.field('قيمة الكشف', A.input('fee', A.db.settings.fee, 'inputmode="decimal"')) +
    A.field('ملاحظة', A.input('note', 'متابعة', ''));
  A.sheet('حجز متابعة', body, { saveAct: 'save-followup', saveLabel: 'حجز' });
  A.q('#sheetHost').dataset.pid = patientId;
}

function saveFollowup() {
  const f = A.collect(A.q('#sheetHost'));
  const pid = A.q('#sheetHost').dataset.pid;
  const p = A.patient(pid); if (!p) return;
  const date = f.date || A.dateKey();
  A.db.appts.push({
    id: A.uid('a'), patientId: p.id, date, time: f.time || '', queueNo: A.nextQueue(date),
    type: 'phone', status: 'booked', fee: A.num(f.fee), paid: false, pay: 'cash',
    complaint: '', note: f.note || 'متابعة', createdAt: A.nowISO(), updatedAt: A.nowISO()
  });
  A.save(); A.closeSheet(); A.render();
  A.toast('تم حجز متابعة ' + p.name + ' يوم ' + A.fmtDayShort(date));
}

function attSheet(pid) {
  A.sheet('إضافة مرفق طبي',
    '<label class="field"><span>النوع</span><select data-f="kind">' +
    '<option value="ray">أشعة</option><option value="lab">تحليل</option><option value="report">تقرير</option></select></label>' +
    A.field('التاريخ', '<input type="date" data-f="date" value="' + A.dateKey() + '">') +
    A.field('ملاحظات', A.input('note', '', 'placeholder="مثال: رنين على الركبة اليمين"')) +
    '<label class="field"><span>الملف (صورة أو PDF)</span><input type="file" id="attFile" accept="image/*,application/pdf"></label>' +
    '<p class="hint">الصور بتتصغّر تلقائيًا (أقصى عرض 1600px) قبل الحفظ عشان التخزين.</p>',
    { saveAct: 'save-att', saveLabel: 'حفظ المرفق', footer: true });
  A.q('#sheetHost').dataset.pid = pid;
}

async function saveAtt() {
  const host = A.q('#sheetHost'), pid = host.dataset.pid;
  const f = A.collect(host);
  const inp = A.q('#attFile');
  const file = inp && inp.files && inp.files[0];
  if (!file) { A.toast('اختار ملف الأول'); return; }
  if (file.size > 25 * 1024 * 1024) { A.toast('الملف كبير — الحد ٢٥ ميجا'); return; }
  let blob = file, mime = file.type || 'application/octet-stream', name = file.name;
  if (/^image\//.test(mime)) {
    try { const out = await A.resizeImage(file, 1600, 0.85); blob = out.blob; mime = out.mime; }
    catch (e) { A.toast('الصورة مش مقروءة'); return; }
  }
  const rec = {
    id: A.uid('f'), patientId: pid, kind: f.kind || 'ray', date: f.date || A.dateKey(),
    note: f.note || '', name: name, mime: mime, size: blob.size,
    createdAt: A.nowISO(), by: (A.me() || {}).name || '', blob: blob
  };
  try { await A.idbPut(rec); } catch (e) { A.toast('تعذر الحفظ — المساحة ممتلئة'); return; }
  A.closeSheet(); A.render();
  A.audit('إضافة مرفق طبي', (A.patient(pid) || {}).name + ' — ' + (A.ATT_KIND[rec.kind] || '') + (f.note ? ' — ' + f.note : ''));
  A.toast('تم حفظ المرفق');
}

async function renderAtts(pid) {
  const box = A.q('#attBox'); if (!box) return;
  let items = [];
  try { items = await A.idbByPatient(pid); } catch (e) { box.innerHTML = '<p class="muted">تعذر فتح المرفقات</p>'; return; }
  if (!items.length) { box.innerHTML = '<p class="muted" style="font-size:12.5px">مفيش أشعة أو تحاليل مرفوعة.</p>'; return; }
  box.innerHTML = '<div class="att-grid">' + items.map(function (a) {
    const isImg = /^image\//.test(a.mime);
    return '<div class="att" data-act="open-att" data-id="' + a.id + '">' +
      (isImg ? '<div class="att-th" data-id="' + a.id + '"></div>' : '<div class="att-th att-pdf">PDF</div>') +
      '<div class="att-meta"><b>' + (A.ATT_KIND[a.kind] || '') + '</b> · ' + A.esc(A.fmtDayShort(a.date)) +
      (a.note ? '<span>' + A.esc(a.note) + '</span>' : '') + '</div></div>';
  }).join('') + '</div>';
  for (const a of items) {
    if (/^image\//.test(a.mime)) {
      const el = box.querySelector('.att-th[data-id="' + a.id + '"]');
      if (el) { try { el.style.backgroundImage = 'url(' + URL.createObjectURL(a.blob) + ')'; } catch (e) { } }
    }
  }
}

async function openAtt(id) {
  const a = await A.idbGet(id);
  if (!a) { A.toast('المرفق مش موجود'); return; }
  const url = URL.createObjectURL(a.blob);
  const v = document.createElement('div');
  v.className = 'att-viewer';
  v.innerHTML = '<div class="att-vhead"><b>' + (A.ATT_KIND[a.kind] || '') + ' · ' + A.esc(A.fmtDayShort(a.date)) + '</b>' +
    '<div><button class="btn ghost sm" data-att-del="' + a.id + '">حذف</button>' +
    '<button class="btn ghost sm" data-att-close="1">✕</button></div></div>' +
    (/^image\//.test(a.mime) ? '<img src="' + url + '" alt="مرفق">' : '<iframe src="' + url + '"></iframe>') +
    (a.note ? '<div class="att-vnote">' + A.esc(a.note) + '</div>' : '');
  document.body.appendChild(v);
  v.addEventListener('click', async function (ev) {
    if (ev.target.closest('[data-att-close]')) { URL.revokeObjectURL(url); v.remove(); }
    const del = ev.target.closest('[data-att-del]');
    if (del) {
      if (!(await A.uiConfirm('حذف المرفق؟', 'الصورة/الملف هيتشال من ملف المريض نهائيًا.', { danger: true, okText: 'احذف' }))) return;
      await A.idbDel(del.dataset.attDel);
      URL.revokeObjectURL(url); v.remove(); A.render();
      A.audit('حذف مرفق طبي', id);
      A.toast('تم حذف المرفق');
    }
  });
}

function printPatientFile(pid) {
  const p = A.patient(pid); if (!p) return;
  const c = A.db.clinic;
  const vs = A.visitsOf(p.id).slice().reverse();
  const rows = vs.map(v => {
    const lines = (v.lines || []).filter(l => l.drugName || l.drugId).map(l => A.esc(l.drugName) +
      (l.dose ? ' — ' + A.esc(l.dose) : '') + (l.freq ? ' — ' + A.esc(l.freq) : '') + (l.dur ? ' — ' + A.esc(l.dur) : '')).join('<br>');
    const vit = v.vitals ? [v.vitals.bp ? 'ضغط ' + A.esc(v.vitals.bp) : '', v.vitals.temp ? 'حرارة ' + A.esc(v.vitals.temp) : '',
      v.vitals.pulse ? 'نبض ' + A.esc(v.vitals.pulse) : '', v.vitals.rbs ? 'سكر ' + A.esc(v.vitals.rbs) : ''].filter(Boolean).join(' · ') : '';
    return '<tr><td>' + A.esc(A.fmtDayShort((v.date || '').slice(0, 10))) + '</td>' +
      '<td>' + A.esc(v.complaint || '—') + '</td>' +
      '<td>' + A.esc(v.diagnosis || '—') + (vit ? '<div class="lnote">' + vit + '</div>' : '') + '</td>' +
      '<td>' + (lines || '—') + '</td></tr>';
  }).join('');
  const html = '<div class="rx-sheet">' +
    '<div class="rx-h"><div class="rx-h-l">' + A.logoHTML('rx-logo') + '<div><div class="rx-cname">' + A.esc(c.name || 'العيادة') + '</div>' +
    '<div class="rx-cdoc">' + A.esc(c.doctor || '') + (c.spec ? ' — ' + A.esc(c.spec) : '') + '</div>' +
    '<div class="rx-cmeta">' + A.esc(c.address || '') + (c.phone ? ' · ت: ' + A.esc(c.phone) : '') + '</div></div></div>' +
    '<div class="rx-h-r"><div class="rx-rx">📋</div></div></div>' +
    '<div class="pf-title">الملف الطبي</div>' +
    '<div class="rx-pt"><div><b>الاسم:</b> ' + A.esc(p.name) + '</div><div><b>ملف:</b> #' + A.esc(p.code) + '</div>' +
    '<div><b>السن:</b> ' + A.esc(p.age || '—') + '</div><div><b>التليفون:</b> ' + A.esc(p.phone || '') + '</div></div>' +
    ((p.chronic || p.allergy) ? '<div class="rx-dx">' +
      (p.chronic ? '<div><b>أمراض مزمنة:</b> ' + A.esc(p.chronic) + '</div>' : '') +
      (p.allergy ? '<div><b>حساسية:</b> ' + A.esc(p.allergy) + '</div>' : '') + '</div>' : '') +
    '<table class="rx-table pf-table"><thead><tr><th style="width:20mm">التاريخ</th><th style="width:38mm">الشكوى</th><th style="width:42mm">التشخيص</th><th>الأدوية</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="4">لا توجد زيارات</td></tr>') + '</tbody></table>' +
    '<div class="rx-foot"><div class="rx-sign">عدد الزيارات: ' + vs.length + '</div>' +
    '<div class="rx-cfoot">' + A.esc(c.footer || (c.name + ' — ' + (c.phone || ''))) + '</div></div>' + '</div>';
  A.beginPrint(html);
}

  C.addScreen('patients', viewPatients, 'clinic');
  C.addScreen('patient', viewPatient, 'clinic', { after: renderAtts });

  C.addActions({
    "openpatient": async function (el, id) { A.go('/patient/' + id); },
    "new-patient": async function (el, id) { patientSheet(''); },
    "edit-patient": async function (el, id) { patientSheet(id); },
    "save-patient": async function (el, id) { savePatient(); },
    "add-att": async function (el, id) { attSheet(id); },
    "save-att": async function (el, id) { saveAtt(); },
    "open-att": async function (el, id) { openAtt(id); },
    "print-file": async function (el, id) { printPatientFile(id); A.audit('طباعة ملف طبي', (A.patient(id) || {}).name || ''); },
    "repeat-visit": async function (el, id) {
      const v = A.db.visits.find(x => x.id === id); if (!v) return;
      const p = A.patient(v.patientId); if (!p) return;
      const n = (v.lines || []).filter(l => l.drugId || l.drugName).length;
      const ok = await A.uiConfirm('إعادة صرف روشتة', 'هيتفتح كشف جديد لـ ' + p.name + ' بنفس ' + n + ' دواء — تعدّل اللي تحبه قبل الحفظ.', { okText: 'افتح الكشف' });
      if (!ok) return;
      const today = A.dateKey();
      const a = { id: A.uid('a'), patientId: p.id, date: today, time: '', queueNo: A.nextQueue(today),
        type: 'walkin', status: 'with_doctor', fee: A.num(A.db.settings.fee), paid: false, pay: 'cash',
        complaint: '', srcVisitId: v.id, createdAt: A.nowISO(), updatedAt: A.nowISO() };
      A.db.appts.push(a); A.save();
      const d = C.api.newDraft(a, p);
      d.lines = (v.lines || []).filter(l => l.drugId || l.drugName).map(l => Object.assign({}, l));
      if (!d.lines.length) d.lines = [{ drugId: '', dose: '', freq: '', dur: '', route: '', note: '' }];
      d.diagnosis = v.diagnosis || ''; d.complaint = v.complaint || ''; d.next = '';
      A.draft = d; A.audit('إعادة صرف روشتة', p.name);
      A.go('/visit/' + a.id);
    },
    "wa-visit": async function (el, id) {
      if (A.db.settings.waOn === false) { A.toast('إرسال الواتساب متوقف من الإعدادات'); return; }
      const v = A.db.visits.find(x => x.id === id); if (!v) return;
      const p = A.patient(v.patientId) || {};
      let ph = String(p.phone || '').replace(/[^0-9]/g, '');
      if (!ph) { A.toast('مفيش رقم تليفون للمريض'); return; }
      if (ph.indexOf('00') === 0) ph = ph.slice(2);
      else if (ph.charAt(0) === '0') ph = '20' + ph.slice(1);
      else if (ph.indexOf('20') !== 0 && ph.length <= 10) ph = '20' + ph;
      const doc = A.doctorOf(v);
      const lines = (v.lines || []).filter(l => l.drugId || l.drugName).map(l => '• ' + C.api.lineText(l)).join('\n');
      const t = (A.db.clinic.name || 'العيادة') + '\n' +
        (doc && doc.name ? doc.name + (doc.spec ? ' — ' + doc.spec : '') + '\n' : '') +
        'المريض: ' + (p.name || '') + '\n' + (v.date ? 'التاريخ: ' + String(v.date).slice(0, 10) + '\n' : '') +
        (v.diagnosis ? 'التشخيص: ' + v.diagnosis + '\n' : '') +
        (lines ? 'الأدوية:\n' + lines + '\n' : '') +
        (v.advice ? 'تعليمات: ' + v.advice + '\n' : '') +
        (v.next ? 'المتابعة: ' + v.next + '\n' : '');
      A.audit('إرسال روشتة واتساب', p.name || '');
      A.openUrl('https://wa.me/' + ph + '?text=' + encodeURIComponent(t));
    },
    "med-report": async function (el, id) { medReportSheet(id); },
    "save-med-report": async function (el, id) { printMedReport(); },
    "followup": async function (el, id) { followupSheet(id); },
    "save-followup": async function (el, id) { saveFollowup(); },
  });

  C.addInput('pSearch', function (ev) {A.pSearch = ev.target.value;
  const l = A.q('#pList'), c = A.q('#pCount');
  if (l) l.innerHTML = patientRowsHTML();
  if (c) c.textContent = patientsCountHTML(); });
})(window.ClinicCore);
