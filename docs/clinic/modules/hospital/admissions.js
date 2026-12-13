/* ============================================================
   وحدة المستشفى — التنويم والأسرّة
   تنويم مريض على سرير، نقل بين الأقسام، خروج، وطباعة ورقة تنويم A4.
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();
  const ensure = () => C.use('hospitalEnsure')();
  const stat = C.use('hospitalStat');
  const docHead = C.use('hospitalDocHead');
  const log = C.use('hospitalLog');
  const patOf = C.use('hospitalPatient');
  const patName = id => { const p = patOf(id); return p ? (p.name || '—') : '—'; };

  const bedOf = id => (A.db.beds || []).find(b => String(b.id) === String(id)) || null;
  const deptOf = id => (A.db.departments || []).find(d => String(d.id) === String(id)) || null;
  const bedLabel = b => {
    const d = deptOf(b.deptId);
    return (d ? d.name : 'قسم') + ' — سرير ' + b.no;
  };
  const active = () => (A.db.admissions || []).filter(a => a.status !== 'out');
  const stayDays = a => {
    if (!a.dateIn) return 0;
    const d1 = new Date(a.dateIn + 'T00:00:00'), d2 = new Date(((a.dateOut || A.dateKey()) + 'T00:00:00'));
    const n = Math.round((d2 - d1) / 86400000);
    return n > 0 ? n : 0;
  };

  /* ---------- الشاشة ---------- */
  function viewAdmissions() {
    const db = ensure();
    const inNow = active();
    const beds = db.beds || [];
    const busyIds = new Set(inNow.map(a => String(a.bedId)));
    const free = beds.filter(b => !busyIds.has(String(b.id)));
    const occ = beds.length ? Math.round(inNow.length / beds.length * 100) : 0;

    const rows = inNow.map(a => {
      const b = bedOf(a.bedId), p = patOf(a.patientId) || {};
      return '<div class="qrow">' +
        '<div class="qnum">' + A.esc((b && b.no) || '—') + '</div>' +
        '<div class="qmain">' +
        '<div class="qname"><span class="qn">' + A.esc(p.name || 'مريض') + '</span>' +
        A.chip((b && deptOf(b.deptId) ? deptOf(b.deptId).name : '—'), 'soft') +
        A.chip('يوم ' + (stayDays(a) + 1), 'soft') + '</div>' +
        '<div class="qmeta">' + A.esc(a.doctor || '') + (a.dx ? ' · ' + A.esc(a.dx) : '') +
        ' · دخول ' + A.esc(A.fmtDay(a.dateIn)) + '</div>' +
        '<div class="qacts">' +
        '<button class="btn sm ghost" data-act="h-move" data-id="' + a.id + '">نقل</button>' +
        '<button class="btn sm ghost" data-act="h-print-adm" data-id="' + a.id + '">طباعة</button>' +
        (A.can('admissions') ? '<button class="btn sm primary" data-act="h-discharge" data-id="' + a.id + '">خروج</button>' : '') +
        '</div></div></div>';
    }).join('');

    const bedGrid = (db.departments || []).map(function (d) {
      const list = beds.filter(b => String(b.deptId) === String(d.id));
      if (!list.length) return '';
      const cells = list.map(function (b) {
        const on = busyIds.has(String(b.id));
        return '<span class="chip ' + (on ? 'soft' : '') + '" style="' + (on ? 'opacity:.55' : '') + '">' + A.esc(b.no) + (on ? ' ●' : '') + '</span>';
      }).join(' ');
      return '<div style="margin-bottom:8px"><div style="font-weight:700;font-size:13px;margin-bottom:4px">' + A.esc(d.name) +
        ' <span style="color:#64748b;font-weight:400">(' + list.length + ' سرير)</span></div><div style="display:flex;flex-wrap:wrap;gap:5px">' + cells + '</div></div>';
    }).join('');

    return '<div class="page">' +
      '<div class="hero"><div class="hero-top"><div class="hero-id">' + A.logoHTML('hero-logo') +
      '<div class="hero-meta"><div class="hero-hi">' + A.esc((A.db.clinic || {}).name || 'المستشفى') + '</div>' +
      '<div class="hero-date">التنويم والأسرّة — ' + A.esc(A.fmtDay(A.dateKey())) + '</div></div></div>' +
      (A.can('admissions') ? '<button class="btn white sm hero-cta" data-act="h-admit">+ تنويم جديد</button>' : '') +
      '</div><div class="stats">' +
      stat(inNow.length, 'منوّمين دلوقتي') +
      stat(free.length, 'أسرّة فاضية') +
      stat(beds.length, 'إجمالي الأسرّة') +
      stat(occ + '%', 'الإشغال') +
      '</div></div>' +
      '<div class="list">' + (rows || A.emptyBox('🗓', 'مفيش حد منوّم دلوقتي', 'اضغط «تنويم جديد» عشان تحجز سرير لمريض.')) + '</div>' +
      '<div class="panel"><b style="display:block;margin-bottom:8px">خريطة الأسرّة</b>' + (bedGrid || '<span class="hint">مفيش أسرّة معرّفة.</span>') + '</div>' +
      '</div>';
  }

  /* ---------- نافذة التنويم ---------- */
  function admitSheet(admId) {
    const db = ensure();
    const a = admId ? db.admissions.find(x => String(x.id) === String(admId)) : null;
    const busy = new Set(active().map(x => String(x.bedId)));
    const freeBeds = db.beds.filter(b => !busy.has(String(b.id)) || (a && String(a.bedId) === String(b.id)));
    const pats = (db.patients || []).slice().sort((x, y) => String(x.name || '').localeCompare(String(y.name || '')));
    const patOpts = pats.map(p => ({ v: p.id, t: (p.name || '—') + (p.code ? ' · ملف ' + p.code : '') }));
    const bedOpts = freeBeds.map(b => ({ v: b.id, t: bedLabel(b) }));

    if (!patOpts.length) { A.toast('سجّل مريض الأول من تبويب المرضى'); return; }
    if (!bedOpts.length) { A.toast('مفيش أسرّة فاضية — خروج مريض أو زوّد أسرّة'); return; }

    const body =
      A.field('المريض *', A.select('patientId', patOpts, a ? a.patientId : '')) +
      A.field('السرير *', A.select('bedId', bedOpts, a ? a.bedId : '')) +
      A.field('الدكتور المسؤول', A.input('doctor', a ? a.doctor : '', 'placeholder="اسم الطبيب"')) +
      A.field('التشخيص عند الدخول', A.textarea('dx', a ? a.dx : '', 'placeholder="اختياري"')) +
      A.field('تاريخ الدخول', A.input('dateIn', a ? a.dateIn : A.dateKey(), 'type="date"')) +
      A.field('ملاحظات', A.input('note', a ? a.note : '', 'placeholder="اختياري"'));

    A.sheet(a ? 'تعديل تنويم' : 'تنويم مريض جديد', body, { saveAct: 'h-save-admit', saveLabel: 'حفظ التنويم' });
    A.q('#sheetHost').dataset.adm = admId || '';
  }

  C.addActions({
    'h-admit': function () { if (!A.can('admissions')) return A.toast('مش مسموح'); admitSheet(''); },

    'h-save-admit': function () {
      if (!A.can('admissions')) return A.toast('مش مسموح');
      const db = ensure();
      const f = A.collect(A.q('.sheet-body'));
      if (!f.patientId) return A.toast('اختار المريض');
      if (!f.bedId) return A.toast('اختار السرير');
      const id = A.q('#sheetHost').dataset.adm || '';
      let rec = id ? db.admissions.find(x => String(x.id) === String(id)) : null;
      if (!rec) { rec = { id: A.uid('adm'), status: 'in', at: A.nowISO() }; db.admissions.push(rec); }
      Object.assign(rec, {
        patientId: f.patientId, bedId: f.bedId, doctor: f.doctor || '',
        dx: f.dx || '', dateIn: f.dateIn || A.dateKey(), note: f.note || ''
      });
      log('admit', 'تنويم ' + patName(rec.patientId) + ' — ' + (bedOf(rec.bedId) ? bedLabel(bedOf(rec.bedId)) : ''));
      A.save(); A.closeSheet(); A.render(); A.toast('اتحجز السرير ✔');
    },

    'h-move': function (el) {
      if (!A.can('admissions')) return A.toast('مش مسموح');
      const db = ensure();
      const a = db.admissions.find(x => String(x.id) === String(el.dataset.id));
      if (!a) return;
      const busy = new Set(active().map(x => String(x.bedId)));
      const opts = db.beds.filter(b => !busy.has(String(b.id))).map(b => ({ v: b.id, t: bedLabel(b) }));
      if (!opts.length) return A.toast('مفيش أسرّة فاضية');
      const body = A.field('السرير الجديد *', A.select('bedId', opts, opts[0].v)) +
        A.field('سبب النقل', A.input('why', '', 'placeholder="اختياري"'));
      A.sheet('نقل مريض', body, { saveAct: 'h-save-move', saveLabel: 'انقل' });
      A.q('#sheetHost').dataset.adm = a.id;
    },

    'h-save-move': function () {
      const db = ensure();
      const a = db.admissions.find(x => String(x.id) === String(A.q('#sheetHost').dataset.adm));
      const f = A.collect(A.q('.sheet-body'));
      if (!a || !f.bedId) return;
      const from = bedOf(a.bedId);
      a.bedId = f.bedId;
      a.movesLog = a.movesLog || [];
      a.movesLog.push({ at: A.nowISO(), from: from ? bedLabel(from) : '', to: bedLabel(bedOf(f.bedId)), why: f.why || '' });
      log('move', 'نقل ' + patName(a.patientId) + ' إلى ' + bedLabel(bedOf(f.bedId)));
      A.save(); A.closeSheet(); A.render(); A.toast('اتنقل ✔');
    },

    'h-discharge': async function (el) {
      if (!A.can('admissions')) return A.toast('مش مسموح');
      const db = ensure();
      const a = db.admissions.find(x => String(x.id) === String(el.dataset.id));
      if (!a) return;
      if (!(await A.uiConfirm('خروج المريض؟', patName(a.patientId) + ' — هيتحرر السرير والملف بيفضل زي ما هو.', { okText: 'خروج' }))) return;
      a.status = 'out';
      a.dateOut = A.dateKey();
      a.outAt = A.nowISO();
      log('discharge', 'خروج ' + patName(a.patientId));
      A.save(); A.render(); A.toast('تم الخروج — السرير فاضي');
    },

    'h-print-adm': function (el) {
      const db = ensure();
      const a = db.admissions.find(x => String(x.id) === String(el.dataset.id));
      if (!a) return;
      const p = patOf(a.patientId) || {};
      const b = bedOf(a.bedId);
      const mv = (a.movesLog || []).map(m => '<tr><td>' + A.esc(A.fmtDay((m.at || '').slice(0, 10))) + '</td><td>' + A.esc(m.from) + ' / ' + A.esc(m.to) + '</td><td>' + A.esc(m.why || '') + '</td></tr>').join('');
      const html = docHead('ورقة تنويم', 'رقم ' + String(a.id).slice(-6), A.fmtDay(A.dateKey())) +
        '<table class="rx-table" style="width:100%;border-collapse:collapse">' +
        '<tr><th style="text-align:right;padding:6px">المريض</th><td style="padding:6px">' + A.esc(p.name || '—') + '</td>' +
        '<th style="text-align:right;padding:6px">الملف</th><td style="padding:6px">' + A.esc(p.code || '—') + '</td></tr>' +
        '<tr><th style="text-align:right;padding:6px">السرير</th><td style="padding:6px">' + A.esc(b ? bedLabel(b) : '—') + '</td>' +
        '<th style="text-align:right;padding:6px">الدكتور</th><td style="padding:6px">' + A.esc(a.doctor || '—') + '</td></tr>' +
        '<tr><th style="text-align:right;padding:6px">تاريخ الدخول</th><td style="padding:6px">' + A.esc(A.fmtDay(a.dateIn)) + '</td>' +
        '<th style="text-align:right;padding:6px">الخروج</th><td style="padding:6px">' + A.esc(a.dateOut ? A.fmtDay(a.dateOut) : '—') + '</td></tr>' +
        '<tr><th style="text-align:right;padding:6px">التشخيص</th><td style="padding:6px" colspan="3">' + A.esc(a.dx || '—') + '</td></tr>' +
        '</table>' +
        (mv ? '<h4 style="margin:14px 0 6px">حركة الأسرّة</h4><table class="rx-table" style="width:100%;border-collapse:collapse"><thead><tr><th>التاريخ</th><th>من / إلى</th><th>السبب</th></tr></thead><tbody>' + mv + '</tbody></table>' : '') +
        '<div style="margin-top:26px;display:flex;justify-content:space-between;font-size:12px">' +
        '<div>توقيع الطبيب: ______________________</div><div>توقيع التمريض: ______________________</div></div>';
      A.beginPrint(html);
    }
  });

  C.addScreen('admissions', viewAdmissions, 'hospital');
})(window.ClinicCore);
