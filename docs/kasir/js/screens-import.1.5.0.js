/* أدوات الأصناف: استيراد من إكسيل/CSV، تصدير، نموذج جاهز، تعديل جماعي للأسعار، طباعة ملصقات */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;

  function download(blob, filename) {
    root.API.downloadBlob(blob, filename);
  }

  function stamp() { return U.nowLocal().replace(/[-:T]/g, '').slice(0, 12); }

  /* ---------- تصدير الأصناف ---------- */
  function exportRows(items) {
    var rows = [root.ItemLib.HEADERS.map(function (h) { return h.label; })];
    (items || []).forEach(function (it) {
      rows.push([
        it.code, it.name, it.unit || 'قطعة', C.round2(it.cost_price), C.round2(it.markup_pct), C.round2(it.sale_price),
        C.round3(it.qty), C.round3(it.reorder_level), it.expiry_date || '', it.warehouse_name || '', it.barcode || ''
      ]);
    });
    return rows;
  }

  function exportItems(items) {
    var list = items && items.length ? items : (root.App.items || []);
    if (!list.length) { U.toast('مفيش أصناف تتصدّر', 'warn'); return; }
    if (!root.XLSX.supported()) { U.toast('المتصفح ده مش بيدعم ملفات إكسيل، استخدم CSV', 'err'); return; }
    root.XLSX.toBlob(exportRows(list), 'الأصناف').then(function (blob) {
      download(blob, 'الاصناف-' + stamp() + '.xlsx');
      U.toast('تم تصدير ' + list.length + ' صنف', 'ok', 4000);
    }).catch(function (e) { U.toast(e.message, 'err'); });
  }

  function exportCsv(items) {
    var list = items && items.length ? items : (root.App.items || []);
    if (!list.length) { U.toast('مفيش أصناف تتصدّر', 'warn'); return; }
    var csv = '\uFEFF' + root.XLSX.toCsv(exportRows(list));
    download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'الاصناف-' + stamp() + '.csv');
    U.toast('تم تصدير ' + list.length + ' صنف (CSV)', 'ok', 4000);
  }

  /* ---------- نموذج جاهز ---------- */
  function templateRows() {
    var wh = (root.App.warehouses[0] || {}).name || 'المخزن الرئيسي';
    return [
      root.ItemLib.HEADERS.map(function (h) { return h.label; }),
      ['1001', 'سيراميك أرضية 60×60', 'متر', 120, 25, 150, 40, 5, '2027-06-30', wh, ''],
      ['1002', 'بورسلين حوائط', 'متر', 200, 30, 260, 12, 3, '', wh, ''],
      ['', 'لاصق سيراميك 20 كيلو', 'شيكارة', 90, 20, 108, 6, 2, '', wh, ''],
      ['', 'صنف بباركود جاهز', 'قطعة', 50, 20, 60, 0, 0, '', wh, '6221032491234']
    ];
  }

  function downloadTemplate() {
    if (!root.XLSX.supported()) {
      var csv = '\uFEFF' + root.XLSX.toCsv(templateRows());
      download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'نموذج-الأصناف.csv');
      return;
    }
    root.XLSX.toBlob(templateRows(), 'الأصناف').then(function (blob) {
      download(blob, 'نموذج-الأصناف.xlsx');
      U.toast('تم تنزيل النموذج', 'ok', 4000);
    }).catch(function (e) { U.toast(e.message, 'err'); });
  }

  /* ---------- استيراد ---------- */
  function importDialog(done) {
    var parsed = null, results = [], onExisting = 'update';

    var api = U.modal({
      title: 'استيراد أصناف من إكسيل',
      width: '980px',
      body:
        '<div class="toolbar" style="margin-bottom:10px">' +
        '<button class="btn btn-outline" id="imp-pick" type="button">' + root.icon('upload') + 'اختار ملف إكسيل أو CSV</button>' +
        '<button class="btn btn-outline" id="imp-tpl" type="button">' + root.icon('download') + 'نموذج جاهز</button>' +
        '<span class="muted small" id="imp-name">مفيش ملف مختار</span>' +
        '</div>' +
        '<input type="file" id="imp-file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" hidden>' +
        '<div id="imp-body"><div class="table-empty">اختار الملف، وهتشوف معاينة قبل أي حفظ.</div></div>',
      buttons: [
        { label: 'إلغاء', cls: 'btn-outline' },
        { label: 'تأكيد الاستيراد', cls: 'btn-primary', icon: 'save', keepOpen: true, disabled: true, id: 'imp-go', onClick: function (a) { commit(a); } }
      ]
    });

    var body = api.body;
    var goBtn = api.buttons.querySelector('#imp-go');

    U.$('#imp-tpl', body).addEventListener('click', downloadTemplate);
    U.$('#imp-pick', body).addEventListener('click', function () { U.$('#imp-file', body).click(); });

    U.$('#imp-file', body).addEventListener('change', function (e) {
      var file = (e.target.files || [])[0];
      if (!file) return;
      U.$('#imp-name', body).textContent = file.name + ' — ' + Math.max(1, Math.round(file.size / 1024)) + ' كيلو';
      U.$('#imp-body', body).innerHTML = '<div class="table-empty">جارٍ قراءة الملف…</div>';
      root.XLSX.readFile(file).then(function (rows) {
        parsed = root.ItemLib.parseTable(rows);
        if (parsed.missing && parsed.missing.length) {
          U.$('#imp-body', body).innerHTML = '<div class="card-pad" style="color:var(--danger)">الملف مفيهوش عمود «' +
            U.esc(parsed.missing.join('، ')) + '». نزّل النموذج الجاهز واملا نفس الأعمدة.</div>';
          return;
        }
        if (!parsed.records.length) {
          U.$('#imp-body', body).innerHTML = '<div class="table-empty">الملف مفيهوش صفوف بيانات تحت العناوين</div>';
          return;
        }
        preview();
      }).catch(function (err) {
        U.$('#imp-body', body).innerHTML = '<div class="card-pad" style="color:var(--danger)">' + U.esc(err.message) + '</div>';
      });
    });

    function preview() {
      var ctx = { items: root.App.items || [], warehouses: root.App.warehouses || [], seenCodes: {}, seenBarcodes: {} };
      results = root.ItemLib.validateAll(parsed.records, ctx);
      var counts = { new: 0, update: 0, error: 0 };
      results.forEach(function (r) { counts[r.status]++; });
      var rows = results.map(function (r, i) {
        var d = r.data || {};
        var chip = r.status === 'new' ? '<span class="chip green">جديد</span>'
          : r.status === 'update' ? '<span class="chip orange">هيتحدث</span>'
            : '<span class="chip red">خطأ</span>';
        return '<tr' + (r.status === 'error' ? ' style="background:#fff5f5"' : '') + '>' +
          '<td>' + (d.row_no || i + 2) + '</td>' +
          '<td class="wrap">' + U.esc(d.name || '—') + '</td>' +
          '<td>' + U.esc(d.code || '—') + '</td>' +
          '<td>' + U.esc(d.barcode || (r.status === 'new' ? 'هيتولّد تلقائي' : '—')) + '</td>' +
          '<td class="num">' + (d.sale_price != null ? U.money(d.sale_price) : '—') + '</td>' +
          '<td class="num">' + (d.opening_qty != null ? U.qty(d.opening_qty) : '—') + '</td>' +
          '<td>' + chip + '</td>' +
          '<td class="wrap small">' + U.esc(r.reason || '') + '</td></tr>';
      }).join('');

      U.$('#imp-body', body).innerHTML =
        '<div class="toolbar" style="margin-bottom:8px">' +
        '<span class="chip green">' + counts.new + ' جديد</span>' +
        '<span class="chip orange">' + counts.update + ' هيتحدث</span>' +
        '<span class="chip red">' + counts.error + ' خطأ</span>' +
        '<span class="spacer"></span>' +
        '<label class="check small"><input type="radio" name="imp-ex" value="update"' + (onExisting === 'update' ? ' checked' : '') + '> الأصناف المكررة تتحدث</label>' +
        '<label class="check small"><input type="radio" name="imp-ex" value="skip"' + (onExisting === 'skip' ? ' checked' : '') + '> تتخطى</label>' +
        '</div>' +
        '<div class="table-wrap" style="max-height:46vh;overflow:auto"><table class="table"><thead><tr>' +
        '<th>صف</th><th>الاسم</th><th>الكود</th><th>الباركود</th><th class="num">سعر البيع</th><th class="num">الرصيد</th><th>الحالة</th><th>ملاحظة</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (counts.error ? '<p class="muted small" style="margin:10px 0 0">الصفوف اللي فيها خطأ مش هتتحفظ، والباقي هيتحفظ عادي. صلّحها في الملف واستورد تاني لو عايز.</p>' : '');

      U.$$('input[name=imp-ex]', body).forEach(function (r) {
        r.addEventListener('change', function () { onExisting = r.value; });
      });
      goBtn.disabled = (counts.new + counts.update) === 0;
    }

    function commit(a) {
      var rows = results.filter(function (r) { return r.status !== 'error'; }).map(function (r) {
        var d = r.data;
        return {
          row_no: d.row_no, name: d.name, code: d.code, barcode: d.barcode, unit: d.unit,
          cost_price: d.cost_price, markup_pct: d.markup_pct, sale_price: d.sale_price,
          opening_qty: d.opening_qty, reorder_level: d.reorder_level, expiry_date: d.expiry_date,
          warehouse: d.warehouse, warehouse_id: d.warehouse_id
        };
      });
      goBtn.disabled = true;
      root.API.call('items.import', { rows: rows, on_existing: onExisting }).then(function (res) {
        var msg = 'تم: ' + res.created + ' صنف جديد';
        if (res.updated) msg += '، ' + res.updated + ' اتحدث';
        if (res.skipped) msg += '، ' + res.skipped + ' اتخطى';
        if (res.errors && res.errors.length) msg += '، ' + res.errors.length + ' صف مرفوض';
        U.toast(msg, res.errors && res.errors.length ? 'warn' : 'ok', 6000);
        a.close();
        root.App.reloadItems().then(function () { if (done) done(); });
      }).catch(function (e) {
        U.toast(e.message, 'err', 6000);
        goBtn.disabled = false;
      });
    }
  }

  /* ---------- تعديل جماعي للأسعار ---------- */
  function bulkPriceDialog(ids, done) {
    var list = (root.App.items || []).filter(function (i) { return ids.indexOf(i.id) > -1; });
    if (!list.length) { U.toast('اختار أصناف الأول', 'warn'); return; }
    var api = U.modal({
      title: 'تعديل جماعي للأسعار',
      width: '560px',
      body:
        '<p class="muted small" style="margin-top:0">هيتم تعديل ' + list.length + ' صنف مختار. الأسعار بتتقرب لأقرب قرش.</p>' +
        '<div class="form-grid">' +
        '<label class="field"><span>السعر اللي هيتعدل</span><select id="bp-field">' +
        '<option value="sale">سعر البيع</option><option value="cost">سعر الشراء</option></select></label>' +
        '<label class="field"><span>الطريقة</span><select id="bp-mode">' +
        '<option value="pct">نسبة %</option><option value="amount">مبلغ ثابت</option></select></label>' +
        '<label class="field"><span>القيمة</span><input type="number" step="any" id="bp-value" value="10"></label>' +
        '</div>' +
        '<div class="card card-pad" style="background:#fbfaff;margin-top:12px"><div class="section-title">مثال</div>' +
        '<div id="bp-example" class="small" style="line-height:1.9"></div></div>',
      buttons: [
        { label: 'إلغاء', cls: 'btn-outline' },
        { label: 'تنفيذ التعديل', cls: 'btn-primary', icon: 'save', keepOpen: true, onClick: function (a) { run(a); } }
      ]
    });
    var body = api.body;
    function example() {
      var field = U.$('#bp-field', body).value;
      var mode = U.$('#bp-mode', body).value;
      var value = Number(U.$('#bp-value', body).value) || 0;
      var sample = list.slice(0, 3).map(function (it) {
        var next = root.ItemLib.applyPrice(it, mode, field, value);
        var before = field === 'cost' ? it.cost_price : it.sale_price;
        var after = field === 'cost' ? next.cost_price : next.sale_price;
        return U.esc(it.name) + ': ' + U.money(before) + ' ← <b>' + U.money(after) + '</b>';
      }).join('<br>');
      U.$('#bp-example', body).innerHTML = sample;
    }
    U.$('#bp-field', body).addEventListener('change', example);
    U.$('#bp-mode', body).addEventListener('change', example);
    U.$('#bp-value', body).addEventListener('input', example);
    example();

    function run(a) {
      var payload = {
        ids: ids,
        field: U.$('#bp-field', body).value,
        mode: U.$('#bp-mode', body).value,
        value: U.$('#bp-value', body).value
      };
      if (!Number(payload.value)) { U.toast('اكتب نسبة أو مبلغ مش صفر', 'warn'); return; }
      root.API.call('items.bulkPrice', payload).then(function (res) {
        U.toast('تم تعديل أسعار ' + res.updated + ' صنف', 'ok', 4000);
        a.close();
        root.App.reloadItems().then(function () { if (done) done(); });
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }
  }

  /* ---------- طباعة ملصقات ---------- */
  function labelsDialog(items, done) {
    var list = items || [];
    if (!list.length) { U.toast('اختار أصناف الأول', 'warn'); return; }
    var api = U.modal({
      title: 'طباعة ملصقات باركود',
      width: '760px',
      body:
        '<div class="toolbar" style="margin-bottom:10px">' +
        '<label class="field" style="margin:0"><span>المقاس</span><select id="lb-size">' +
        '<option value="60x40">60 × 40 مم (حراري)</option>' +
        '<option value="50x30">50 × 30 مم</option>' +
        '<option value="40x25">40 × 25 مم</option>' +
        '<option value="a4">ورقة A4 ملصقات</option></select></label>' +
        '<label class="field" style="margin:0"><span>عدد النسخ لكل صنف</span><input type="number" min="1" max="200" step="1" id="lb-copies" value="1" style="max-width:110px"></label>' +
        '<span class="spacer"></span>' +
        '<span class="chip" id="lb-count"></span>' +
        '</div>' +
        '<div class="card card-pad" style="background:#fafafa;text-align:center">' +
        '<div class="muted small" style="margin-bottom:8px">معاينة أول ملصق</div>' +
        '<div id="lb-preview" style="display:inline-block;background:#fff;border:1px solid var(--line);padding:2mm"></div>' +
        '</div>' +
        '<p class="muted small" style="margin:10px 0 0">الباركود اللي بيتطبع هو باركود الصنف، ولو الصنف مش عنده باركود بيتطبع الكود.</p>',
      buttons: [
        { label: 'إغلاق', cls: 'btn-outline' },
        { label: 'طباعة', cls: 'btn-primary', icon: 'print', onClick: function (a) { printAll(a); } }
      ]
    });
    var body = api.body;
    function refresh() {
      var size = U.$('#lb-size', body).value;
      var copies = Math.max(1, Number(U.$('#lb-copies', body).value) || 1);
      var key = size === 'a4' ? '60x40' : size;
      U.$('#lb-preview', body).innerHTML = root.Print.labelHtml(list[0], root.App.settings, key);
      U.$('#lb-count', body).textContent = (list.length * copies) + ' ملصق';
    }
    U.$('#lb-size', body).addEventListener('change', refresh);
    U.$('#lb-copies', body).addEventListener('input', refresh);
    refresh();

    function printAll(a) {
      root.Print.labels(list, root.App.settings, {
        size: U.$('#lb-size', body).value,
        copies: U.$('#lb-copies', body).value,
        sheet: U.$('#lb-size', body).value === 'a4' ? 'a4' : ''
      });
      a.close();
      if (done) done();
    }
  }

  root.ItemTools = {
    exportItems: exportItems,
    exportCsv: exportCsv,
    downloadTemplate: downloadTemplate,
    importDialog: importDialog,
    bulkPriceDialog: bulkPriceDialog,
    labelsDialog: labelsDialog
  };
})(window);
