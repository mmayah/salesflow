/* ============================================================
   وحدة المستشفى — المخزون
   الأصناف + حركات (توريد/صرف) والرصيد بيتحسب من الحركات نفسها.
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();
  const ensure = () => C.use('hospitalEnsure')();
  const stat = C.use('hospitalStat');
  const docHead = C.use('hospitalDocHead');
  const log = C.use('hospitalLog');
  const qtyOf = C.use('hospitalStockQty');

  const itemOf = id => (A.db.items || []).find(i => String(i.id) === String(id)) || null;
  const lowStock = () => (A.db.items || []).filter(i => qtyOf(i.id) <= A.num(i.min || 0));

  function viewStore() {
    const db = ensure();
    const items = (db.items || []).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    const totalValue = items.reduce((s, i) => s + qtyOf(i.id) * A.num(i.price || 0), 0);
    const low = lowStock();

    const rows = items.map(function (i) {
      const q = qtyOf(i.id);
      const isLow = q <= A.num(i.min || 0);
      return '<div class="qrow">' +
        '<div class="qnum" style="' + (isLow ? 'color:#b91c1c' : '') + '">' + A.esc(String(q)) + '</div>' +
        '<div class="qmain"><div class="qname"><span class="qn">' + A.esc(i.name || '—') + '</span>' +
        (isLow ? A.chip('تحت الحد', 'soft') : '') + '</div>' +
        '<div class="qmeta">' + A.esc(i.unit || 'وحدة') + ' · سعر ' + A.money(A.num(i.price || 0)) +
        ' · حد أدنى ' + A.esc(String(A.num(i.min || 0))) + '</div>' +
        '<div class="qacts">' +
        (A.can('store') ? '<button class="btn sm primary" data-act="h-receive" data-id="' + i.id + '">توريد</button>' +
          '<button class="btn sm ghost" data-act="h-issue" data-id="' + i.id + '">صرف</button>' +
          '<button class="btn sm ghost" data-act="h-item-edit" data-id="' + i.id + '">تعديل</button>' : '') +
        '<button class="btn sm ghost" data-act="h-item-card" data-id="' + i.id + '">كارت الصنف</button>' +
        '</div></div></div>';
    }).join('');

    return '<div class="page">' +
      '<div class="hero"><div class="hero-top"><div class="hero-id">' + A.logoHTML('hero-logo') +
      '<div class="hero-meta"><div class="hero-hi">المخزون</div>' +
      '<div class="hero-date">' + A.esc(A.fmtDay(A.dateKey())) + '</div></div></div>' +
      (A.can('store') ? '<button class="btn white sm hero-cta" data-act="h-item-new">+ صنف جديد</button>' : '') +
      '</div><div class="stats">' +
      stat(items.length, 'أصناف') +
      stat(low.length, 'تحت الحد') +
      stat(A.money(totalValue), 'قيمة المخزون') +
      '</div></div>' +
      '<div class="list">' + (rows || A.emptyBox('📦', 'مفيش أصناف', 'اضغط «صنف جديد» وابدأ تسجّل اللي عندك.')) + '</div>' +
      '</div>';
  }

  function itemSheet(id) {
    const i = id ? itemOf(id) : null;
    const body = A.field('اسم الصنف *', A.input('name', i ? i.name : '', 'required placeholder="مثال: باراسيتامول 500"')) +
      A.field('الوحدة', A.input('unit', i ? i.unit : 'علبة', 'placeholder="علبة / شريط / أمبول"')) +
      A.field('سعر البيع', A.input('price', i ? i.price : '', 'inputmode="decimal" placeholder="0"')) +
      A.field('الحد الأدنى (تنبيه)', A.input('min', i ? i.min : '', 'inputmode="numeric" placeholder="0"'));
    A.sheet(i ? 'تعديل صنف' : 'صنف جديد', body, { saveAct: 'h-save-item', saveLabel: 'حفظ' });
    A.q('#sheetHost').dataset.item = id || '';
  }

  function moveSheet(itemId, kind) {
    const i = itemOf(itemId);
    if (!i) return;
    const body = A.field('الصنف', '<input value="' + A.esc(i.name) + '" disabled>') +
      A.field(kind === 'in' ? 'الكمية الواردة *' : 'الكمية المصروفة *', A.input('qty', '', 'required inputmode="numeric" placeholder="0"')) +
      A.field(kind === 'in' ? 'المورد' : 'الجهة / السبب', A.input('note', '', 'placeholder="' + (kind === 'in' ? 'اسم المورد' : 'قسم / سبب الصرف') + '"'));
    A.sheet(kind === 'in' ? 'توريد صنف' : 'صرف صنف', body, { saveAct: 'h-save-move', saveLabel: kind === 'in' ? 'سجّل التوريد' : 'سجّل الصرف' });
    const h = A.q('#sheetHost');
    h.dataset.item = itemId;
    h.dataset.kind = kind;
  }

  C.addActions({
    'h-item-new': function () { if (!A.can('store')) return A.toast('مش مسموح'); itemSheet(''); },
    'h-item-edit': function (el) { if (!A.can('store')) return A.toast('مش مسموح'); itemSheet(el.dataset.id); },

    'h-save-item': function () {
      if (!A.can('store')) return A.toast('مش مسموح');
      const db = ensure();
      const f = A.collect(A.q('.sheet-body'));
      if (!f.name) return A.toast('اكتب اسم الصنف');
      const id = A.q('#sheetHost').dataset.item || '';
      let it = id ? itemOf(id) : null;
      if (!it) { it = { id: A.uid('it'), at: A.nowISO() }; db.items.push(it); }
      Object.assign(it, { name: f.name, unit: f.unit || 'وحدة', price: A.num(f.price || 0), min: A.num(f.min || 0) });
      A.save(); A.closeSheet(); A.render(); A.toast('اتحفظ الصنف');
    },

    'h-receive': function (el) { if (!A.can('store')) return A.toast('مش مسموح'); moveSheet(el.dataset.id, 'in'); },
    'h-issue': function (el) { if (!A.can('store')) return A.toast('مش مسموح'); moveSheet(el.dataset.id, 'out'); },

    'h-save-move': function () {
      if (!A.can('store')) return A.toast('مش مسموح');
      const db = ensure();
      const h = A.q('#sheetHost');
      const f = A.collect(A.q('.sheet-body'));
      const it = itemOf(h.dataset.item);
      const q = A.num(f.qty);
      if (!it) return;
      if (!(q > 0)) return A.toast('اكتب كمية أكبر من صفر');
      if (h.dataset.kind === 'out' && q > qtyOf(it.id)) {
        return A.uiAlert('error', 'الرصيد مش كفاية', 'المتاح من «' + it.name + '» هو ' + qtyOf(it.id) + ' بس.');
      }
      db.moves.push({ id: A.uid('mv'), itemId: it.id, qty: q, kind: h.dataset.kind, note: f.note || '', at: A.nowISO(), by: (A.me() || {}).name || '' });
      log(h.dataset.kind === 'in' ? 'stock-in' : 'stock-out', it.name + ' × ' + q);
      A.save(); A.closeSheet(); A.render(); A.toast(h.dataset.kind === 'in' ? 'اتسجل التوريد ✔' : 'اتسجل الصرف ✔');
    },

    'h-item-card': function (el) {
      const it = itemOf(el.dataset.id);
      if (!it) return;
      const moves = (A.db.moves || []).filter(m => String(m.itemId) === String(it.id)).slice().reverse();
      const rows = moves.map(m => '<tr><td>' + A.esc((m.at || '').slice(0, 10)) + '</td><td>' + A.esc(m.kind === 'in' ? 'توريد' : 'صرف') +
        '</td><td>' + A.esc(String(A.num(m.qty))) + '</td><td>' + A.esc(m.note || '') + '</td><td>' + A.esc(m.by || '') + '</td></tr>').join('');
      const html = docHead('كارت صنف — ' + it.name, 'الرصيد الحالي: ' + qtyOf(it.id) + ' ' + (it.unit || ''), A.fmtDay(A.dateKey())) +
        '<table class="rx-table" style="width:100%;border-collapse:collapse"><thead><tr><th>التاريخ</th><th>الحركة</th><th>الكمية</th><th>ملاحظة</th><th>بواسطة</th></tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="5">مفيش حركات</td></tr>') + '</tbody></table>';
      A.beginPrint(html);
    }
  });

  C.addScreen('store', viewStore, 'hospital');
})(window.ClinicCore);
