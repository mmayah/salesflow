/* ============================================================
   وحدة المستشفى — الصيدلية
   صرف دواء لمريض من كتالوج الأدوية (نفس كتالوج العيادة) مع خصم المخزون.
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();
  const ensure = () => C.use('hospitalEnsure')();
  const stat = C.use('hospitalStat');
  const docHead = C.use('hospitalDocHead');
  const log = C.use('hospitalLog');
  const qtyOf = C.use('hospitalStockQty');
  const patOf = C.use('hospitalPatient');

  const itemByName = name => (A.db.items || []).find(i => String(i.name || '').trim() === String(name || '').trim()) || null;

  function viewPharmacy() {
    const db = ensure();
    const today = A.dateKey();
    const list = (db.rxs || []).filter(r => String(r.at || '').slice(0, 10) === today).slice().reverse();
    const outQty = list.reduce((s, r) => s + A.num(r.qty), 0);
    const lowCount = (db.items || []).filter(i => qtyOf(i.id) <= A.num(i.min || 0)).length;

    const rows = list.map(function (r) {
      const p = patOf(r.patientId) || {};
      return '<div class="qrow"><div class="qnum">' + A.esc(String(A.num(r.qty))) + '</div>' +
        '<div class="qmain"><div class="qname"><span class="qn">' + A.esc(r.drugName || '—') + '</span></div>' +
        '<div class="qmeta">' + A.esc(p.name || '—') + ' · ' + A.esc(A.fmtTime((r.at || '').slice(11, 16))) +
        (r.note ? ' · ' + A.esc(r.note) : '') + (r.stock ? '' : ' · من غير خصم مخزون') + '</div>' +
        '<div class="qacts"><button class="btn sm ghost" data-act="h-print-rx" data-id="' + r.id + '">طباعة</button></div></div></div>';
    }).join('');

    return '<div class="page">' +
      '<div class="hero"><div class="hero-top"><div class="hero-id">' + A.logoHTML('hero-logo') +
      '<div class="hero-meta"><div class="hero-hi">الصيدلية</div><div class="hero-date">' + A.esc(A.fmtDay(today)) + '</div></div></div>' +
      (A.can('pharmacy') ? '<button class="btn white sm hero-cta" data-act="h-dispense">+ صرف دواء</button>' : '') +
      '</div><div class="stats">' +
      stat(list.length, 'صرف النهاردة') +
      stat(outQty, 'وحدات مصروفة') +
      stat(lowCount, 'أصناف تحت الحد') +
      '</div></div>' +
      '<div class="list">' + (rows || A.emptyBox('✔', 'مفيش صرف النهاردة', 'اضغط «صرف دواء» واختار المريض والدواء.')) + '</div>' +
      '</div>';
  }

  function dispenseSheet() {
    const db = ensure();
    const pats = (db.patients || []).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    if (!pats.length) return A.toast('سجّل مريض الأول من تبويب المرضى');
    const drugs = (db.drugs || []).filter(d => d.active !== false);
    const patOpts = pats.map(p => ({ v: p.id, t: (p.name || '—') + (p.code ? ' · ملف ' + p.code : '') }));
    const drugOpts = drugs.map(d => ({ v: d.id, t: (d.name || '') + (d.form ? ' — ' + d.form : '') }));
    const body = A.field('المريض *', A.select('patientId', patOpts, '')) +
      A.field('الدواء *', A.select('drugId', drugOpts, '')) +
      A.field('الكمية', A.input('qty', '1', 'inputmode="numeric"')) +
      A.field('ملاحظات', A.input('note', '', 'placeholder="جرعة / تعليمات — اختياري"')) +
      '<div class="hint" style="margin-top:6px">لو الدواء ليه صنف في المخزون بنفس الاسم، الكمية بتتخصم من الرصيد تلقائيًا.</div>';
    A.sheet('صرف دواء', body, { saveAct: 'h-save-dispense', saveLabel: 'صرف' });
  }

  C.addActions({
    'h-dispense': function () { if (!A.can('pharmacy')) return A.toast('مش مسموح'); dispenseSheet(); },

    'h-save-dispense': function () {
      if (!A.can('pharmacy')) return A.toast('مش مسموح');
      const db = ensure();
      const f = A.collect(A.q('.sheet-body'));
      const drug = (db.drugs || []).find(d => String(d.id) === String(f.drugId));
      if (!f.patientId) return A.toast('اختار المريض');
      if (!drug) return A.toast('اختار الدواء');
      const q = A.num(f.qty) || 1;

      let item = itemByName(drug.name);
      let stock = false;
      if (!item) {
        item = { id: A.uid('it'), name: drug.name, unit: drug.form || 'وحدة', price: 0, min: 0, at: A.nowISO() };
        db.items.push(item);
      }
      const have = qtyOf(item.id);
      if (have >= q) {
        db.moves.push({ id: A.uid('mv'), itemId: item.id, qty: q, kind: 'out', note: 'صرف صيدلية', at: A.nowISO(), by: (A.me() || {}).name || '' });
        stock = true;
      } else if (have > 0) {
        db.moves.push({ id: A.uid('mv'), itemId: item.id, qty: have, kind: 'out', note: 'صرف صيدلية (آخر رصيد)', at: A.nowISO(), by: (A.me() || {}).name || '' });
      }
      const rec = { id: A.uid('rx'), patientId: f.patientId, drugId: drug.id, drugName: drug.name, form: drug.form || '', qty: q, note: f.note || '', stock: stock, at: A.nowISO(), by: (A.me() || {}).name || '' };
      db.rxs.push(rec);
      log('dispense', drug.name + ' × ' + q + ' — ' + ((patOf(f.patientId) || {}).name || ''));
      A.save(); A.closeSheet(); A.render();
      A.toast(stock ? 'اتصرف ✔ واتخصم من المخزون' : 'اتسجل الصرف — الرصيد كان أقل من الكمية');
    },

    'h-print-rx': function (el) {
      const r = (A.db.rxs || []).find(x => String(x.id) === String(el.dataset.id));
      if (!r) return;
      const p = patOf(r.patientId) || {};
      const html = docHead('إذن صرف دواء', 'رقم ' + String(r.id).slice(-6), A.fmtDay((r.at || '').slice(0, 10))) +
        '<table class="rx-table" style="width:100%;border-collapse:collapse">' +
        '<tr><th style="text-align:right;padding:6px">المريض</th><td style="padding:6px">' + A.esc(p.name || '—') + '</td>' +
        '<th style="text-align:right;padding:6px">الملف</th><td style="padding:6px">' + A.esc(p.code || '—') + '</td></tr>' +
        '<tr><th style="text-align:right;padding:6px">الدواء</th><td style="padding:6px">' + A.esc(r.drugName) + '</td>' +
        '<th style="text-align:right;padding:6px">الكمية</th><td style="padding:6px">' + A.esc(String(A.num(r.qty))) + ' ' + A.esc(r.form || '') + '</td></tr>' +
        '<tr><th style="text-align:right;padding:6px">ملاحظات</th><td style="padding:6px" colspan="3">' + A.esc(r.note || '—') + '</td></tr>' +
        '</table>' +
        '<div style="margin-top:26px;display:flex;justify-content:space-between;font-size:12px">' +
        '<div>الصيدلي: ' + A.esc(r.by || '______________________') + '</div><div>توقيع المستلم: ______________________</div></div>';
      A.beginPrint(html);
    }
  });

  C.addScreen('pharmacy', viewPharmacy, 'hospital');
})(window.ClinicCore);
