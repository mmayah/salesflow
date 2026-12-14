/* ============================================================
   وحدة العيادة — زيارة الدكتور والروشتة والطباعة
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

function lineText(l) {
  const d = A.drugOf(l.drugId);
  const name = (d && d.name) || l.drugName || '';
  const parts = [name];
  if (l.dose) parts.push(l.dose);
  if (l.freq) parts.push(l.freq);
  if (l.dur) parts.push(l.dur);
  if (l.route) parts.push(l.route);
  if (l.qty) parts.push('الكمية: ' + l.qty);
  return parts.join(' — ');
}

function newDraft(appt, p) {
  return {
    apptId: appt ? appt.id : '', patientId: p.id, id: '',
    complaint: A.complaintOf(appt), bp: '', temp: '', pulse: '', weight: '', rbs: '',
    diagnosis: '', lines: [{ drugId: '', dose: '', freq: '', dur: '', route: '', qty: '', note: '' }],
    advice: '', next: '',
    fee: appt ? A.num(appt.fee) : A.num(A.db.settings.fee),
    paid: appt ? !!appt.paid : true, pay: appt ? (appt.pay || 'cash') : 'cash',
    doctor: A.db.clinic.doctor || ''
  };
}

function draftFromVisit(v) {
  return {
    apptId: v.apptId || '', patientId: v.patientId, id: v.id,
    complaint: v.complaint || '', bp: (v.vitals || {}).bp || '', temp: (v.vitals || {}).temp || '',
    pulse: (v.vitals || {}).pulse || '', weight: (v.vitals || {}).weight || '', rbs: (v.vitals || {}).rbs || '',
    diagnosis: v.diagnosis || '', lines: (v.lines || []).map(l => Object.assign({ drugId: '', dose: '', freq: '', dur: '', route: '', qty: '', note: '' }, l)),
    advice: v.advice || '', next: v.next || '', fee: A.num(v.fee), paid: !!v.paid, pay: v.pay || 'cash',
    doctor: v.doctor || A.db.clinic.doctor || ''
  };
}

function draftFor(apptId) {
  const a = A.apptOf(apptId);
  if (!a) return null;
  const existing = A.db.visits.find(v => v.apptId === apptId);
  if (existing) return draftFromVisit(existing);
  return newDraft(a, A.patient(a.patientId) || { id: a.patientId, name: '—' });
}

function drugSpecFilter() {
  const s = A.db.settings.drugSpec || '';
  return (s && s !== 'all') ? s : '';
}
function drugPickHTML(i, q) {
  const spec = drugSpecFilter();
  const term = String(q || '').trim().toLowerCase();
  let list = A.db.drugs.filter(d => d.active !== false);
  if (spec) list = list.filter(d => (d.spec || 'عام') === spec);
  if (term) list = list.filter(d => (d.name || '').toLowerCase().indexOf(term) >= 0 ||
    (d.form || '').toLowerCase().indexOf(term) >= 0 || (d.spec || '').toLowerCase().indexOf(term) >= 0);
  const total = list.length;
  list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const shown = list.slice(0, 80);
  return (shown.length
    ? shown.map(d => '<div class="dp-row" data-act="set-drug" data-i="' + i + '" data-id="' + A.esc(d.id) + '">' +
        '<span class="dp-n">' + A.esc(d.name) + '</span>' +
        '<span class="dp-m">' + A.esc(d.spec || 'عام') + ' · ' + A.esc(d.form || '') + '</span></div>').join('')
    : '<div class="dp-empty">مفيش دواء بالاسم ده' + (spec ? ' في تخصص ' + A.esc(spec) : '') + '</div>') +
    '<div class="dp-foot">' + (spec ? 'التخصص: ' + A.esc(spec) + ' — ' : 'كل التخصصات — ') +
    'بيظهر ' + shown.length + ' من ' + total + (term ? ' نتيجة' : ' دواء') + '</div>';
}
function pickDrug(i) {
  A.sheet('اختيار دواء',
    '<input id="drugQ" class="dp-q" type="search" autocomplete="off" placeholder="اكتب اسم الدواء…">' +
    '<div id="drugList" class="dp-list">' + drugPickHTML(i, '') + '</div>',
    { footer: false });
  A.q('#sheetHost').dataset.line = String(i);
  setTimeout(function () { const el = A.q('#drugQ'); if (el) el.focus(); }, 150);
}

function tplChipsHTML(kind, cur) {
  const list = A.tplOf(kind, A.tplSpec());
  if (!list.length) return '';
  const head = list.slice(0, 10);
  return '<div class="chips tpl-chips">' + head.map(t =>
    '<button type="button" class="chip' + (cur && cur.indexOf(t) >= 0 ? ' on' : '') + '" data-act="tpl-pick" data-kind="' + kind + '" data-v="' + A.esc(t) + '">' + A.esc(t) + '</button>').join('') +
    (list.length > 10 ? '<button type="button" class="chip soft" data-act="tpl-more" data-kind="' + kind + '">المزيد (' + list.length + ')</button>' : '') +
    '</div>';
}

function lineHTML(l, i, spec) {
  const d = A.drugOf(l.drugId);
  const form = d ? d.form : 'قرص';
  const doseOpts = ['', ...(A.DOSES[form] || A.DOSES['قرص'])];
  return '<div class="rx-line" data-i="' + i + '">' +
    '<div class="rx-top"><span class="rx-num">' + (i + 1) + '</span>' +
    '<button type="button" class="rx-drug rx-drug-btn" data-act="pick-drug" data-i="' + i + '">' +
    (d ? A.esc(d.name) : (l.drugName ? A.esc(l.drugName) : '— اختر دواء —')) +
    '<span class="rx-drug-q">بحث</span></button>' +
    '<button class="x" data-act="del-line" data-i="' + i + '" aria-label="حذف">✕</button></div>' +
    '<div class="rx-grid">' +
    '<label>الجرعة<select data-line="dose" data-i="' + i + '">' + doseOpts.map(o => '<option value="' + A.esc(o) + '"' + (o === l.dose ? ' selected' : '') + '>' + A.esc(o || '—') + '</option>').join('') + '</select></label>' +
    '<label>التكرار<select data-line="freq" data-i="' + i + '">' + ['', ...A.FREQS].map(o => '<option value="' + A.esc(o) + '"' + (o === l.freq ? ' selected' : '') + '>' + A.esc(o || '—') + '</option>').join('') + '</select></label>' +
    '<label>المدة<select data-line="dur" data-i="' + i + '">' + ['', ...A.DURS].map(o => '<option value="' + A.esc(o) + '"' + (o === l.dur ? ' selected' : '') + '>' + A.esc(o || '—') + '</option>').join('') + '</select></label>' +
    '<label>الطريقة<select data-line="route" data-i="' + i + '">' + ['', ...A.ROUTES].map(o => '<option value="' + A.esc(o) + '"' + (o === l.route ? ' selected' : '') + '>' + A.esc(o || '—') + '</option>').join('') + '</select></label>' +
    '<label>الكمية<input data-line="qty" data-i="' + i + '" value="' + A.esc(l.qty || '') + '" placeholder="مثال: 20 قرص"></label>' +
    '</div>' +
    '<input class="rx-note" data-line="note" data-i="' + i + '" value="' + A.esc(l.note || '') + '" placeholder="ملاحظة للصيدلي (اختياري)">' +
    '</div>';
}

function rxListHTML(spec) {
  return A.draft.lines.map((l, i) => lineHTML(l, i, spec)).join('');
}

function lastVisitCard(pid) {
  const vs = A.visitsOf(pid).filter(v => v.id !== (A.draft && A.draft.id));
  if (!vs.length) return '';
  const v = vs[0];
  const n = (v.lines || []).filter(l => l.drugName || l.drugId).length;
  return '<div class="card last-visit">' +
    '<div class="lv-head"><b>آخر زيارة: ' + A.esc(A.fmtDayShort((v.date || '').slice(0, 10))) + '</b>' +
    '<span class="muted">' + A.esc(v.diagnosis || 'كشف') + (n ? ' · ' + n + ' دواء' : '') + '</span></div>' +
    (n ? '<button class="btn ghost sm" data-act="reuse-rx" data-id="' + v.id + '">استخدام نفس الروشتة</button>' : '') +
    '</div>';
}

function viewVisit(apptId) {
  if (!A.can('visit')) return A.noPerm();
  const a = A.apptOf(apptId);
  if (!a) return A.emptyBox('❓', 'الكشف مش موجود', '');
  const p = A.patient(a.patientId) || { name: '—' };
  if (!A.draft || A.draft.apptId !== apptId) A.draft = draftFor(apptId);
  const spec = A.db.clinic.spec || '';

  return '<div class="page visit-page">' +
    '<div class="page-head"><button class="btn ghost sm" data-act="back">‹ رجوع</button>' +
    '<div class="ph-acts"><button class="btn ghost sm" data-act="openpatient" data-id="' + p.id + '">الملف الطبي</button>' +
    (a.type === 'consult' ? '<span class="chip soft">استشارة متابعة</span>' : '') +
    '<span class="muted">دور ' + A.esc(a.queueNo) + '</span></div></div>' +

    '<div class="pat-head card">' +
    '<div class="avatar">' + A.esc((p.name || '؟').trim().charAt(0)) + '</div>' +
    '<div><h2>' + A.esc(p.name) + '</h2>' +
    '<div class="pmeta">ملف <b>#' + A.esc(p.code || '—') + '</b> · ' + A.esc(p.phone || '') + (p.age ? ' · ' + A.esc(p.age) + ' سنة' : '') + ' · ' + (p.sex === 'f' ? 'أنثى' : 'ذكر') + '</div>' +
    '</div></div>' +
    ((p.chronic || p.allergy) ? '<div class="alerts">' +
      (p.chronic ? '<div class="alert red"><b>مزمن</b><span>' + A.esc(p.chronic) + '</span></div>' : '') +
      (p.allergy ? '<div class="alert amber"><b>حساسية</b><span>' + A.esc(p.allergy) + '</span></div>' : '') +
      '</div>' : '') +

    (lastVisitCard(p.id)) +
    '<div class="card">' +
    A.field('الشكوى', tplChipsHTML('complaints', A.draft.complaint) + A.textarea('complaint', A.draft.complaint, 'rows="2" placeholder="اللي المريض بيشتكي منه — أو اختار من فوق"')) +
    '<div class="vitals">' +
    '<label>الضغط' + A.input('bp', A.draft.bp, 'placeholder="120/80"') + '</label>' +
    '<label>الحرارة' + A.input('temp', A.draft.temp, 'inputmode="decimal" placeholder="37"') + '</label>' +
    '<label>النبض' + A.input('pulse', A.draft.pulse, 'inputmode="numeric" placeholder="80"') + '</label>' +
    '<label>الوزن' + A.input('weight', A.draft.weight, 'inputmode="decimal" placeholder="70"') + '</label>' +
    '<label>سكر عشوائي' + A.input('rbs', A.draft.rbs, 'inputmode="numeric" placeholder="110"') + '</label>' +
    '</div>' +
    A.field('التشخيص', tplChipsHTML('diagnoses', A.draft.diagnosis) + A.input('diagnosis', A.draft.diagnosis, 'placeholder="مثال: التهاب حلق — أو اختار من فوق"')) +
    '</div>' +

    '<div class="card rx-card">' +
    '<div class="rx-head"><h3>الروشتة</h3>' +
    '<div class="rx-tools">' +
    '<button class="btn sm ghost" data-act="add-line">＋ دواء</button>' +
    '<button class="btn sm ghost" data-act="add-drug">＋ دواء جديد للقائمة</button>' +
    '</div></div>' +
    '<div id="rxLines">' + rxListHTML(spec) + '</div>' +
    '<div id="rxEmpty" class="rx-empty" style="display:none">مفيش أدوية — اضغط «＋ دواء».</div>' +
    '</div>' +

    '<div class="card">' +
    A.field('تعليمات / نصايح', A.textarea('advice', A.draft.advice, 'rows="2" placeholder="راحة، سوائل، متابعة بعد أسبوع…"')) +
    '<div class="follow-row">' + A.field('المتابعة', A.input('next', A.draft.next, 'placeholder="مثال: بعد أسبوع"')) +
    '<button class="btn ghost sm" data-act="followup" data-id="' + p.id + '">حجز متابعة</button></div>' +
    '<div class="grid2">' +
    A.field('قيمة الكشف', A.input('fee', A.draft.fee, 'inputmode="decimal"')) +
    '<label class="check tall"><input type="checkbox" data-v="paid"' + (A.draft.paid ? ' checked' : '') + '> تم التحصيل</label>' +
    '</div>' +
    '</div>' +

    consultCard(p, a) +
    '<div class="sticky-actions">' +
    '<button class="btn ghost" data-act="save-visit" data-finish="0">حفظ</button>' +
    '<button class="btn primary" data-act="save-visit" data-finish="1">حفظ وطباعة</button>' +
    '<button class="btn dark" data-act="save-visit" data-finish="2">إنهاء الكشف</button>' +
    '</div>' +
    '</div>';
}

/* كارت الاستشارة: الدكتور يحدد ميعاد المتابعة من التقويم، والسعر افتراضي من الإعدادات */
function consultCard(p, a) {
  const existing = A.consultOfVisit(A.draft.id || '');
  if (existing) {
    return '<div class="card"><h3>استشارة متابعة محجوزة</h3>' +
      '<div class="r-row"><span>الميعاد</span><b>' + A.esc(A.fmtDayShort(existing.date)) + (existing.time ? ' · ' + A.esc(A.fmtTime(existing.time)) : '') + '</b></div>' +
      '<div class="r-row"><span>القيمة</span><b>' + A.money(existing.fee) + '</b></div>' +
      (existing.note ? '<div class="r-row"><span>ملاحظة</span><b>' + A.esc(existing.note) + '</b></div>' : '') +
      '<div class="btns" style="margin-top:8px">' +
      '<button class="btn ghost sm" data-act="consult-cancel" data-id="' + existing.id + '">إلغاء الاستشارة</button>' +
      '</div></div>';
  }
  const d = A.draft;
  const def = A.consultDays();
  if (!d.consDate) {
    const t = new Date(); t.setDate(t.getDate() + def);
    d.consDate = A.dateKey(t);
  }
  if (d.consFee == null || d.consFee === '') d.consFee = A.consultFee();
  const on = !!d.consOn;
  return '<div class="card">' +
    '<h3>استشارة متابعة</h3>' +
    '<label class="check"><input type="checkbox" data-v="consOn"' + (on ? ' checked' : '') + '> المريض محتاج استشارة متابعة</label>' +
    (on ? '<div class="grid2" style="margin-top:8px">' +
      A.field('ميعاد الاستشارة', '<input type="date" data-f="consDate" value="' + A.esc(d.consDate || '') + '">') +
      A.field('الساعة', '<input type="time" data-f="consTime" value="' + A.esc(d.consTime || '') + '">') +
      '</div>' +
      '<div class="grid2">' +
      A.field('قيمة الاستشارة', A.input('consFee', d.consFee, 'inputmode="decimal"')) +
      A.field('ملاحظة على الاستشارة (اختياري)', A.input('consNote', d.consNote || '', 'placeholder="مثال: متابعة ضغط"')) +
      '</div>' +
      '<p class="hint">الاستشارة هتتحجز كموعد في نفس اليوم المختار، وهتظهر في الدور وفي الروشتة المطبوعة، وقيمتها بتتسجل في الإيراد منفصلة. الافتراضي ' + A.consultDays() + ' يوم — بيتغير من الإعدادات.</p>'
      : '<p class="hint">لو المريض محتاج متابعة بعد ' + A.consultDays() + ' يوم، علّم الخانة واختار الميعاد من التقويم.</p>') +
    '</div>';
}

function afterVisitRender() {
  const r = A.q('#rxLines');
  if (r) A.q('#rxEmpty').style.display = A.draft.lines.length ? 'none' : 'block';
  A.qa('.visit-page [data-f]').forEach(el => {
    el.addEventListener('input', () => { A.draft[el.dataset.f] = el.value; });
  });
  A.qa('.visit-page [data-v]').forEach(el => {
    el.addEventListener('change', () => {
      A.draft[el.dataset.v] = el.checked;
      /* كارت الاستشارة بيتفتح/يتقفل فورًا */
      if (el.dataset.v === 'consOn') A.render();
    });
  });
  A.qa('#rxLines [data-line]').forEach(el => {
    el.addEventListener('change', () => onLineChange(el));
    el.addEventListener('input', () => onLineChange(el));
  });
}

function onLineChange(el) {
  const i = Number(el.dataset.i), key = el.dataset.line;
  const line = A.draft.lines[i]; if (!line) return;
  line[key] = el.value;
  if (key === 'drugId') {
    const d = A.drugOf(el.value);
    if (d) {
      line.dose = d.dose || ''; line.freq = d.freq || ''; line.dur = d.dur || ''; line.route = d.route || ''; line.qty = d.qty || '';
      const row = el.closest('.rx-line');
      const q = row.querySelector('[data-line="qty"]'); if (q) q.value = line.qty;
      const sets = { dose: line.dose, freq: line.freq, dur: line.dur, route: line.route };
      Object.keys(sets).forEach(k => {
        const s = row.querySelector('[data-line="' + k + '"]');
        if (s) {
          if (k === 'dose') {
            const opts = ['', ...(A.DOSES[d.form] || A.DOSES['قرص'])];
            s.innerHTML = opts.map(o => '<option value="' + A.esc(o) + '">' + A.esc(o || '—') + '</option>').join('');
          }
          s.value = sets[k];
        }
      });
    }
  }
}

function learnTemplate(kind, value) {
  const raw = String(value || '').trim();
  if (!raw) return;
  const parts = raw.split(/[،,\n]+/).map(x => x.trim()).filter(x => x.length > 1 && x.length < 60);
  if (!parts.length) return;
  const spec = A.tplSpec();
  const t = A.db.templates || (A.db.templates = { complaints: {}, diagnoses: {} });
  t[kind] = t[kind] || {}; t[kind][spec] = t[kind][spec] || [];
  let changed = false;
  parts.forEach(p => { if (t[kind][spec].indexOf(p) < 0) { t[kind][spec].push(p); changed = true; } });
  if (changed) { A.db.templates = t; A.save(); }
}

function saveVisit(mode) {
  if (!A.draft) return;
  const a = A.apptOf(A.draft.apptId);
  const p = A.patient(A.draft.patientId);
  const lines = A.draft.lines.filter(l => l.drugId || l.drugName);
  let v = A.draft.id ? A.visitOf(A.draft.id) : null;
  learnTemplate('complaints', A.draft.complaint);
  learnTemplate('diagnoses', A.draft.diagnosis);
  const data = {
    patientId: A.draft.patientId, apptId: A.draft.apptId, date: a ? a.date : A.dateKey(),
    complaint: A.draft.complaint, diagnosis: A.draft.diagnosis,
    vitals: { bp: A.draft.bp, temp: A.draft.temp, pulse: A.draft.pulse, weight: A.draft.weight, rbs: A.draft.rbs },
    lines: lines.map(l => {
      const d = A.drugOf(l.drugId);
      return { drugId: l.drugId, drugName: d ? d.name : (l.drugName || ''), dose: l.dose, freq: l.freq, dur: l.dur, route: l.route, qty: l.qty || '', note: l.note || '' };
    }),
    advice: A.draft.advice, next: A.draft.next, fee: A.num(A.draft.fee), paid: !!A.draft.paid, pay: A.draft.pay,
    doctor: A.db.clinic.doctor || '', doctorId: (A.me() || {}).id || '', updatedAt: A.nowISO()
  };
  if (!v) { v = Object.assign({ id: A.uid('v'), createdAt: A.nowISO() }, data); A.db.visits.push(v); A.draft.id = v.id; }
  else { Object.assign(v, data); }
  if (a) {
    a.fee = A.num(A.draft.fee); a.paid = !!A.draft.paid;
    a.status = mode === 2 ? 'done' : 'with_doctor';
    if (mode === 2) a.doneAt = A.nowISO();
    a.updatedAt = A.nowISO();
  }
  /* استشارة المتابعة: بتتحجز مرة واحدة لكل كشف */
  if (A.draft.consOn && A.draft.consDate) {
    const dup = A.consultOfVisit(v.id);
    if (!dup) {
      A.makeConsult(a, v, { date: A.draft.consDate, time: A.draft.consTime || '', fee: A.draft.consFee, note: A.draft.consNote || '' });
    } else {
      dup.date = A.draft.consDate; dup.time = A.draft.consTime || ''; dup.fee = A.num(A.draft.consFee);
      dup.note = A.draft.consNote || ''; dup.updatedAt = A.nowISO();
    }
  }
  /* ربط الزيارة بالكشف الأصلي لو دي استشارة */
  if (a && a.type === 'consult' && a.srcApptId) { v.srcApptId = a.srcApptId; v.isConsult = true; }
  A.save();
  A.audit(mode === 2 ? 'إنهاء كشف' : 'حفظ زيارة', (A.patient(v.patientId) || {}).name || '');
  A.uiAlert('success', mode === 2 ? 'تم إنهاء الكشف' : 'تم حفظ الزيارة', 'الروشتة جاهزة للطباعة من ملف المريض.');
  if (mode === 1) printVisit(v.id);
  if (mode === 2) { A.draft = null; A.go('/queue'); } else if (!a || a.status !== 'with_doctor') { /* stay */ }
}

function renderRx() {
  const box = A.q('#rxLines'); if (!box || !A.draft) return;
  box.innerHTML = rxListHTML(A.db.clinic.spec || '');
  A.q('#rxEmpty').style.display = A.draft.lines.length ? 'none' : 'block';
  A.qa('#rxLines [data-line]').forEach(el => {
    el.addEventListener('change', () => onLineChange(el));
    el.addEventListener('input', () => onLineChange(el));
  });
}

function printVisit(visitId) {
  const v = A.visitOf(visitId); if (!v) { A.toast('مفيش روشتة'); return; }
  const p = A.patient(v.patientId) || {};
  const c = A.db.clinic;
  const lines = (v.lines || []).filter(l => l.drugName || l.drugId);
  const hasQty = lines.some(l => l.qty);
  const rows = lines.map((l, i) =>
    '<tr><td class="n">' + (i + 1) + '</td><td class="d">' + A.esc(l.drugName) +
    (l.note ? '<div class="lnote">' + A.esc(l.note) + '</div>' : '') + '</td>' +
    '<td>' + A.esc(l.dose || '') + '</td><td>' + A.esc(l.freq || '') + '</td>' +
    '<td>' + A.esc(l.dur || '') + '</td><td>' + A.esc(l.route || '') + '</td>' +
    (hasQty ? '<td>' + A.esc(l.qty || '') + '</td>' : '') + '</tr>').join('');

  const html =
    '<div class="rx-sheet">' +
    '<div class="rx-h">' +
    '<div class="rx-h-l">' + A.logoHTML('rx-logo') + '<div><div class="rx-cname">' + A.esc(c.name || 'العيادة') + '</div>' +
    A.doctorCardHTML(A.doctorOf(v)) + '</div></div>' +
    '<div class="rx-h-r"><div class="rx-rx">Rx</div></div>' +
    '</div>' +
    '<div class="rx-pt">' +
    '<div><b>الاسم:</b> ' + A.esc(p.name || '') + '</div>' +
    '<div><b>ملف:</b> #' + A.esc(p.code || '') + '</div>' +
    '<div><b>السن:</b> ' + A.esc(p.age || '—') + '</div>' +
    '<div><b>التاريخ:</b> ' + A.esc(A.fmtDay((v.date || '').slice(0, 10))) + '</div>' +
    '</div>' +
    (v.complaint || v.diagnosis ? '<div class="rx-dx">' +
      (v.complaint ? '<div><b>الشكوى:</b> ' + A.esc(v.complaint) + '</div>' : '') +
      (v.diagnosis ? '<div><b>التشخيص:</b> ' + A.esc(v.diagnosis) + '</div>' : '') + '</div>' : '') +
    '<table class="rx-table"><thead><tr><th class="n">#</th><th class="d">الدواء</th><th>الجرعة</th><th>التكرار</th><th>المدة</th><th>الطريقة</th>' + (hasQty ? '<th>الكمية</th>' : '') + '</tr></thead>' +
    '<tbody>' + rows + '</tbody></table>' +
    (v.advice ? '<div class="rx-advice"><b>تعليمات:</b> ' + A.esc(v.advice) + '</div>' : '') +
    (v.next ? '<div class="rx-advice"><b>المتابعة:</b> ' + A.esc(v.next) + '</div>' : '') +
    (function () {
      const c = A.consultOfVisit(v.id);
      if (!c) return '';
      return '<div class="rx-advice" style="border:1.5px solid #111;padding:6px 10px;margin-top:6px">' +
        '<b>ميعاد الاستشارة:</b> ' + A.esc(A.fmtDay(c.date)) + (c.time ? ' — الساعة ' + A.esc(A.fmtTime(c.time)) : '') +
        (c.note ? ' · ' + A.esc(c.note) : '') + '</div>';
    })() +
    '<div class="rx-foot"><div class="rx-sign">توقيع الطبيب: ______________________</div>' + A.stampHTML('rx-stamp') +
    '<div class="rx-cfoot">' + A.esc(c.footer || (c.name + ' — ' + (c.phone || ''))) + '</div></div>' +
    '</div>';

  A.beginPrint(html);
}

function printTicket(apptId) {
  const a = A.apptOf(apptId); if (!a) return;
  const p = A.patient(a.patientId) || {};
  const c = A.db.clinic;
  const html = '<div class="ticket">' + A.logoHTML('t-logo') +
    '<div class="t-name">' + A.esc(c.name || 'العيادة') + '</div>' +
    (function () { const d = A.doctorOf(a); return '<div class="t-doc">' + A.esc((d.title ? d.title + ' ' : '') + d.name) + (d.spec ? ' — ' + A.esc(d.spec) : '') + '</div>' +
      (d.hours ? '<div class="t-doc" style="font-weight:400">' + A.esc(d.hours) + '</div>' : ''); })() +
    '<div class="t-lbl">رقم الدور</div>' +
    '<div class="t-num">' + A.esc(a.queueNo) + '</div>' +
    '<div class="t-p">' + A.esc(p.name || '') + '</div>' +
    '<div class="t-p">ملف #' + A.esc(p.code || '') + '</div>' +
    '<div class="t-p">' + A.esc(A.fmtDay(a.date)) + (a.time ? ' — ' + A.esc(A.fmtTime(a.time)) : '') + '</div>' +
    '<div class="t-p">' + (a.paid ? 'مدفوع: ' + A.money(a.fee) : 'غير مدفوع') + '</div>' +
    '</div>';
  A.beginPrint(html);
}

function receiptSheet(apptId) {
  const a = A.apptOf(apptId); if (!a) return;
  const p = A.patient(a.patientId) || {};
  A.sheet('طباعة الإيصال',
    '<div class="muted">' + A.esc(p.name || '') + ' — ' + A.money(a.fee) + ' · دور ' + A.esc(a.queueNo) + '</div>' +
    '<div class="quick" style="margin-top:10px">' +
    '<button class="btn primary block" data-act="print-receipt-a4" data-id="' + A.esc(apptId) + '">طباعة على ورق A4</button>' +
    '<button class="btn ghost block" data-act="print-receipt-80" data-id="' + A.esc(apptId) + '">طباعة على ٨٠ مم حراري</button>' +
    '</div>' +
    '<p class="hint">الافتراضي بيتحدد من الإعدادات › مقاس الإيصال (حاليًا: ' + (A.paperMode() === '80mm' ? '٨٠ مم حراري' : 'A4') + ').</p>',
    { footer: false });
}

function docNameOf(a) {
  if (A.db.settings.polyclinic && a && a.doctorId) {
    const u = A.db.users.find(x => x.id === a.doctorId);
    if (u) return u.name;
  }
  return (A.db.clinic.doctor || '');
}

function printReceipt(apptId, mode) {
  const a = A.apptOf(apptId); if (!a) return;
  const p = A.patient(a.patientId) || {};
  const c = A.db.clinic;
  const payName = { cash: 'كاش', card: 'فيزا', ins: 'تأمين', free: 'مجاني' }[a.pay] || 'كاش';
  const html = '<div class="ticket receipt">' + A.logoHTML('t-logo') +
    '<div class="t-name">' + A.esc(c.name || 'العيادة') + '</div>' +
    '<div class="t-p">' + A.esc(docNameOf(a)) + '</div>' +
    '<div class="r-title">إيصال دفع</div>' +
    '<div class="r-row"><span>التاريخ</span><b>' + A.esc(A.fmtDayShort(a.date)) + '</b></div>' +
    '<div class="r-row"><span>المريض</span><b>' + A.esc(p.name || '') + '</b></div>' +
    '<div class="r-row"><span>ملف</span><b>#' + A.esc(p.code || '') + '</b></div>' +
    '<div class="r-row"><span>البيان</span><b>كشف — دور ' + A.esc(a.queueNo) + '</b></div>' +
    '<div class="r-row"><span>طريقة الدفع</span><b>' + A.esc(payName) + '</b></div>' +
    (a.insurerId ? '<div class="r-row"><span>شركة التأمين</span><b>' + A.esc(a.insurerName || '') + ' (' + A.num(a.coverage) + '%)</b></div>' +
      '<div class="r-row"><span>حصة الشركة</span><b>' + A.money(a.companyShare || 0) + '</b></div>' : '') +
    '<div class="r-total"><span>الإجمالي</span><b>' + A.money(a.fee) + '</b></div>' +
    (a.insurerId ? '<div class="r-row"><span>المدفوع من المريض</span><b>' + A.money(a.patientShare != null ? a.patientShare : a.fee) + '</b></div>' : '') +
    A.stampHTML('r-stamp') +
    '<div class="r-foot">شكرًا — ' + A.esc(c.phone || '') + '</div>' +
    '</div>';
  A.beginPrint(html, mode || A.paperMode());
}

  C.addScreen('visit', viewVisit, 'clinic', { after: afterVisitRender });
  C.provide('newDraft', newDraft);
  C.provide('draftFor', draftFor);
  C.provide('draftFromVisit', draftFromVisit);
  C.provide('lineText', lineText);
  C.provide('renderRx', renderRx);

  C.addActions({
    "tpl-pick": async function (el, id) {
      const kind = el.dataset.kind, v = el.dataset.v || '';
      if (!A.draft || !v) return;
      const fld = kind === 'complaints' ? 'complaint' : 'diagnosis';
      const cur = String(A.draft[fld] || '').trim();
      A.draft[fld] = cur ? (cur.indexOf(v) >= 0 ? cur : cur + '، ' + v) : v;
      A.render();
    },
    "tpl-more": async function (el, id) {
      const kind = el.dataset.kind || 'diagnoses';
      A.sheet(kind === 'complaints' ? 'قائمة الشكوى' : 'قائمة التشخيص',
        '<input id="tplQ" class="dp-q" type="search" autocomplete="off" placeholder="ابحث…">' +
        '<div id="tplList" class="dp-list">' + tplSheetHTML(kind, '') + '</div>',
        { footer: false });
      A.q('#sheetHost').dataset.kind = kind;
      setTimeout(function () { const q = A.q('#tplQ'); if (q) q.focus(); }, 150);
    },
    "tpl-set": async function (el, id) {
      const host = A.q('#sheetHost');
      const kind = el.dataset.kind || (host && host.dataset.kind) || 'diagnoses';
      const v = el.dataset.v || '';
      if (!A.draft || !v) return;
      const fld = kind === 'complaints' ? 'complaint' : 'diagnosis';
      const cur = String(A.draft[fld] || '').trim();
      A.draft[fld] = cur ? (cur.indexOf(v) >= 0 ? cur : cur + '، ' + v) : v;
      A.closeSheet(); A.render();
    },
    "pick-drug": async function (el, id) { pickDrug(Number(el.dataset.i || 0)); },
    "set-drug": async function (el, id) {
      const host = A.q('#sheetHost');
      const i = Number(el.dataset.i != null ? el.dataset.i : (host && host.dataset.line) || 0);
      const d = A.drugOf(id); if (!d || !A.draft || !A.draft.lines[i]) return;
      const line = A.draft.lines[i];
      line.drugId = d.id; line.drugName = d.name;
      line.dose = d.dose || ''; line.freq = d.freq || ''; line.dur = d.dur || ''; line.route = d.route || ''; line.qty = d.qty || '';
      A.closeSheet(); A.render();
    },
    "openvisit": async function (el, id) { { A.draft = draftFor(id); A.go('/visit/' + id); return; } },
    "add-line": async function (el, id) { A.draft.lines.push({ drugId: '', dose: '', freq: '', dur: '', route: '', note: '' }); renderRx(); },
    "del-line": async function (el, id) { A.draft.lines.splice(Number(el.dataset.i), 1); renderRx(); },
    "save-visit": async function (el, id) { saveVisit(Number(el.dataset.finish)); },
    "print-visit": async function (el, id) { printVisit(id); A.audit('طباعة روشتة', (A.visitOf(id) ? ((A.patient(A.visitOf(id).patientId) || {}).name || '') : '')); },
    "print-ticket": async function (el, id) { printTicket(id); A.audit('طباعة تذكرة دور', id); },
    "print-receipt": async function (el, id) { receiptSheet(id); },
    "print-receipt-a4": async function (el, id) { A.closeSheet(); printReceipt(id, 'a4'); A.audit('طباعة إيصال A4', id); },
    "print-receipt-80": async function (el, id) { A.closeSheet(); printReceipt(id, '80mm'); A.audit('طباعة إيصال ٨٠ مم', id); },
    "reuse-rx": async function (el, id) { {
        const v = A.visitOf(id); if (!v || !A.draft) return;
        const lines = (v.lines || []).filter(l => l.drugName || l.drugId)
          .map(l => ({ drugId: l.drugId || '', drugName: l.drugName || '', dose: l.dose || '', freq: l.freq || '', dur: l.dur || '', route: l.route || '', note: l.note || '' }));
        if (!lines.length) return;
        A.draft.lines = A.draft.lines.filter(l => l.drugId || l.drugName).concat(lines);
        renderRx(); A.toast('اتضافت ' + lines.length + ' أدوية من آخر روشتة');
        return;
      } },
    "edit-visit": async function (el, id) { {
        const v = A.visitOf(id); if (!v) return;
        A.draft = draftFromVisit(v);
        if (v.apptId && A.apptOf(v.apptId)) A.go('/visit/' + v.apptId);
        else { const a = A.apptOf(v.apptId); if (a) A.go('/visit/' + a.id); else { A.toast('الزيارة دي من غير دور'); } }
        return;
      } },
  });
function tplSheetHTML(kind, q) {
  const term = String(q || '').trim().toLowerCase();
  let list = A.tplOf(kind, A.tplSpec());
  if (term) list = list.filter(t => t.toLowerCase().indexOf(term) >= 0);
  if (!list.length) return '<div class="dp-empty">مفيش عناصر — المدير يقدر يزوّد من الإعدادات.</div>';
  return list.map(t => '<div class="dp-row" data-act="tpl-set" data-kind="' + kind + '" data-v="' + A.esc(t) + '"><span class="dp-n">' + A.esc(t) + '</span></div>').join('') +
    '<div class="dp-foot">التخصص: ' + A.esc(A.tplSpec()) + ' — ' + list.length + ' عنصر</div>';
}

  C.addInput('tplQ', function (ev) {
    const host = A.q('#sheetHost');
    const kind = (host && host.dataset.kind) || 'diagnoses';
    const box = A.q('#tplList');
    if (box) box.innerHTML = tplSheetHTML(kind, ev.target.value);
  });
  C.addInput('drugQ', function (ev) {
    const host = A.q('#sheetHost');
    const i = Number((host && host.dataset.line) || 0);
    const box = A.q('#drugList');
    if (box) box.innerHTML = drugPickHTML(i, ev.target.value);
  });
})(window.ClinicCore);
