/* شاشة الأصناف: إضافة/تعديل/بحث/قائمة + حركة الصنف + طباعة ملصق الباركود */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;

  function itemsScreen(el, params) {
    params = params || {};
    var state = { q: '', filter: params.filter || 'all', warehouse: '' };
    var rows = [];
    var picked = {};   /* الأصناف المختارة بالصح */

    el.innerHTML =
      '<div class="page-head">' +
      '  <h2>' + root.icon('box') + 'الأصناف</h2>' +
      '  <span class="chip" id="items-count"></span>' +
      '  <span class="spacer"></span>' +
      '  <button class="btn btn-primary" id="btn-add" type="button">' + root.icon('plus') + 'اضافة صنف</button>' +
      '</div>' +
      '<div class="card">' +
      '  <div class="card-pad toolbar" style="border-bottom:1px solid var(--line)">' +
      '    <div class="search-box">' + root.icon('search') + '<input type="search" id="q" placeholder="بحث بالاسم أو الكود"></div>' +
      '    <span id="i-scan"></span>' +
      '    <select id="filter" style="max-width:190px">' +
      '      <option value="all">كل الأصناف</option>' +
      '      <option value="low">قاربت على الانتهاء</option>' +
      '      <option value="expiring">انتهت / قاربت الصلاحية</option>' +
      '    </select>' +
      '    <select id="wh" style="max-width:190px"></select>' +
      '  </div>' +
      '  <div class="card-pad toolbar" style="border-bottom:1px solid var(--line);background:#fbfaff">' +
      '    <button class="btn btn-primary" id="btn-import" type="button">' + root.icon('upload') + 'استيراد من إكسيل</button>' +
      '    <button class="btn btn-outline" id="btn-export" type="button">' + root.icon('download') + 'تصدير إكسيل</button>' +
      '    <button class="btn btn-outline" id="btn-template" type="button">' + root.icon('file') + 'نموذج جاهز</button>' +
      '    <span class="spacer"></span>' +
      '    <span class="muted small" id="sel-count">مفيش أصناف مختارة</span>' +
      '    <button class="btn btn-outline" id="btn-bulk" type="button" disabled>' + root.icon('dollar') + 'تعديل جماعي للأسعار</button>' +
      '    <button class="btn btn-outline" id="btn-labels" type="button" disabled>' + root.icon('barcode') + 'طباعة ملصقات</button>' +
      '  </div>' +
      '  <div class="table-wrap" style="border:0;border-radius:0">' +
      '    <table class="table"><thead><tr>' +
      '      <th style="width:34px"><input type="checkbox" id="sel-all" title="تحديد الكل"></th>' +
      '      <th>مسلسل</th><th>الصنف</th><th class="num">العدد</th><th class="num">السعر</th><th class="num">سعر الشراء</th>' +
      '      <th>الكود</th><th>الباركود</th><th>المخزن</th><th class="num">حد الطلب</th><th>الصلاحية</th><th></th>' +
      '    </tr></thead><tbody id="rows"></tbody></table>' +
      '  </div>' +
      '</div>';

    U.$('#filter', el).value = state.filter;
    var whSel = U.$('#wh', el);
    whSel.innerHTML = '<option value="">كل المخازن</option>' + root.App.warehouses.map(function (w) {
      return '<option value="' + w.id + '">' + U.esc(w.name) + '</option>';
    }).join('');

    function load() {
      U.$('#rows', el).innerHTML = '<tr><td colspan="12"><div class="table-empty">جارٍ التحميل…</div></td></tr>';
      root.API.call('items.list', { q: state.q, filter: state.filter === 'all' ? '' : state.filter, warehouse_id: state.warehouse })
        .then(function (res) {
          rows = res.items;
          root.App.items = rows;
          render();
        }).catch(function (e) {
          U.$('#rows', el).innerHTML = '<tr><td colspan="12"><div class="table-empty">' + U.esc(e.message) + '</div></td></tr>';
        });
    }

    function render() {
      U.$('#items-count', el).textContent = rows.length + ' صنف';
      if (!rows.length) {
        U.$('#rows', el).innerHTML = '<tr><td colspan="12"><div class="table-empty">لا توجد أصناف — اضغط «اضافة صنف»</div></td></tr>';
        return;
      }
      U.$('#rows', el).innerHTML = rows.map(function (it, n) {
        var d = U.daysUntil(it.expiry_date);
        var exp = '';
        if (it.expiry_date) {
          exp = d === null ? U.esc(it.expiry_date) :
            (d < 0 ? '<span class="chip red">منتهي</span>' : (d <= 60 ? '<span class="chip orange">' + d + ' يوم</span>' : U.esc(U.fmtDate(it.expiry_date))));
        }
        var low = it.reorder_level > 0 && it.qty <= it.reorder_level;
        return '<tr data-id="' + it.id + '">' +
          '<td><input type="checkbox" class="pick" data-id="' + it.id + '"' + (picked[it.id] ? ' checked' : '') + '></td>' +
          '<td>' + (n + 1) + '</td>' +
          '<td class="wrap">' + U.esc(it.name) + '</td>' +
          '<td class="num">' + (low ? '<span class="chip red">' + U.qty(it.qty) + '</span>' : U.qty(it.qty)) + '</td>' +
          '<td class="num">' + U.money(it.sale_price) + '</td>' +
          '<td class="num">' + U.money(it.cost_price) + '</td>' +
          '<td>' + U.esc(it.code) + '</td>' +
          '<td dir="ltr">' + U.esc(it.barcode || '—') + '</td>' +
          '<td>' + U.esc(it.warehouse_name || '') + '</td>' +
          '<td class="num">' + U.qty(it.reorder_level) + '</td>' +
          '<td>' + exp + '</td>' +
          '<td><div class="row-actions">' +
          '<button class="btn btn-outline btn-sm" data-act="edit" title="تعديل">' + root.icon('edit') + '</button>' +
          '<button class="btn btn-outline btn-sm" data-act="barcode" title="باركود وملصق">' + root.icon('barcode') + '</button>' +
          '<button class="btn btn-outline btn-sm" data-act="label" title="طباعة ملصق">' + root.icon('print') + '</button>' +
          '<button class="btn btn-danger btn-sm" data-act="del" title="حذف">' + root.icon('trash') + '</button>' +
          '</div></td></tr>';
      }).join('');
      syncPick();
    }

    U.$('#q', el).addEventListener('input', U.debounce(function (e) { state.q = e.target.value; load(); }, 220));
    U.$('#filter', el).addEventListener('change', function (e) { state.filter = e.target.value; load(); });
    whSel.addEventListener('change', function (e) { state.warehouse = e.target.value; load(); });
    U.$('#btn-add', el).addEventListener('click', function () { itemDialog(null, load); });

    /* اختيار الأصناف */
    function pickedIds() {
      return Object.keys(picked).filter(function (k) { return picked[k]; }).map(Number);
    }
    function syncPick() {
      var ids = pickedIds();
      U.$('#sel-count', el).textContent = ids.length ? ids.length + ' صنف مختار' : 'مفيش أصناف مختارة';
      U.$('#btn-bulk', el).disabled = !ids.length;
      U.$('#btn-labels', el).disabled = !ids.length;
      var all = U.$('#sel-all', el);
      if (all) all.checked = rows.length > 0 && ids.length === rows.length;
    }
    U.$('#rows', el).addEventListener('change', function (e) {
      var cb = e.target.closest('input.pick');
      if (!cb) return;
      picked[cb.dataset.id] = cb.checked;
      syncPick();
    });
    U.$('#sel-all', el).addEventListener('change', function (e) {
      var on = e.target.checked;
      rows.forEach(function (it) { picked[it.id] = on; });
      U.$$('input.pick', el).forEach(function (cb) { cb.checked = on; });
      syncPick();
    });

    /* استيراد وتصدير ونموذج */
    U.$('#btn-import', el).addEventListener('click', function () { root.ItemTools.importDialog(load); });
    U.$('#btn-export', el).addEventListener('click', function () {
      var ids = pickedIds();
      var list = ids.length ? rows.filter(function (r) { return ids.indexOf(r.id) > -1; }) : rows;
      root.ItemTools.exportItems(list);
    });
    U.$('#btn-template', el).addEventListener('click', root.ItemTools.downloadTemplate);
    U.$('#btn-bulk', el).addEventListener('click', function () { root.ItemTools.bulkPriceDialog(pickedIds(), load); });
    U.$('#btn-labels', el).addEventListener('click', function () {
      var ids = pickedIds();
      root.ItemTools.labelsDialog(rows.filter(function (r) { return ids.indexOf(r.id) > -1; }), load);
    });

    U.$('#rows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var tr = btn.closest('tr[data-id]');
      var item = rows.filter(function (r) { return String(r.id) === tr.dataset.id; })[0];
      if (!item) return;
      if (btn.dataset.act === 'edit') itemDialog(item, load);
      if (btn.dataset.act === 'barcode') barcodeDialog(item);
      if (btn.dataset.act === 'label') root.ItemTools.labelsDialog([item], load);
      if (btn.dataset.act === 'del') {
        if (!root.App.isAdmin()) { U.toast('حذف الأصناف للمدير بس', 'err'); return; }
        U.confirm({
          title: 'حذف الصنف', message: 'هتحذف «' + item.name + '»؟ لو الصنف مستخدم في فواتير، هيتشال من القائمة ويظل في الفواتير القديمة.',
          okLabel: 'حذف', danger: true
        }).then(function (ok) {
          if (!ok) return;
          root.API.call('items.delete', { id: item.id }).then(function () {
            U.toast('تم حذف الصنف', 'ok');
            load();
          }).catch(function (err) { U.toast(err.message, 'err'); });
        });
      }
    });

    /* مسح باركود في شاشة الأصناف = بحث فوري بالكود */
    function scanToSearch(code) {
      var c = String(code || '').trim();
      if (!c) return;
      U.$('#q', el).value = c;
      state.q = c.toLowerCase();
      render();
      U.toast('بحث عن الكود ' + c, 'ok', 1500);
    }
    U.$('#i-scan', el).appendChild(U.scanButton(scanToSearch, { modalTitle: 'قراءة باركود الصنف' }));
    root.App.scanHandler = scanToSearch;

    load();
    if (params.openImport) setTimeout(function () { root.ItemTools.importDialog(load); }, 300);
  }

  /* ---------- نافذة إضافة/تعديل صنف ---------- */
  function itemDialog(item, done) {
    var isEdit = !!item;
    var whCombo;
    var submit;   /* تُعرَّف داخل onMount وتُستخدم من أزرار النافذة */
    U.modal({
      title: isEdit ? 'تعديل الصنف' : 'إضافة صنف جديد',
      width: '600px',
      body: '<div class="form-grid">' +
        '<div class="field"><span>كود الصنف</span><div class="inline">' +
        '<input type="text" id="it-code" class="grow" value="' + U.esc(isEdit ? item.code : '') + '" placeholder="اتركه فارغاً لتوليده تلقائياً">' +
        '<button class="btn btn-outline btn-sm" id="it-gen" type="button">انشاء كود</button></div></div>' +
        '<div class="field"><span>الباركود</span><div class="inline">' +
        '<input type="text" id="it-barcode" class="grow" dir="ltr" value="' + U.esc(isEdit ? (item.barcode || '') : '') + '" placeholder="اتركه فاضي ويتولّد تلقائياً">' +
        '<button class="btn btn-outline btn-sm" id="it-bc-gen" type="button">توليد</button>' +
        '<span id="it-bc-scan"></span></div></div>' +
        '<div class="field"><span>اسم الصنف</span><input type="text" id="it-name" value="' + U.esc(isEdit ? item.name : '') + '"></div>' +
        '<div class="field"><span>العدد ' + (isEdit ? '(الرصيد الحالي)' : '(رصيد أول المدة)') + '</span>' +
        '<input type="number" step="any" id="it-open" value="' + (isEdit ? item.qty : 0) + '"' + (isEdit ? ' disabled' : '') + '></div>' +
        '<div class="field"><span>سعر الشراء</span><div class="inline">' +
        '<input type="number" step="any" min="0" id="it-cost" class="grow" value="' + (isEdit ? item.cost_price : 0) + '">' +
        '<input type="number" step="any" min="0" id="it-pct" style="width:78px" value="' + (isEdit ? item.markup_pct : 50) + '" title="نسبة الربح %">' +
        '<span class="muted small">%</span></div></div>' +
        '<div class="field"><span>سعر البيع</span><input type="number" step="any" min="0" id="it-sale" value="' + (isEdit ? item.sale_price : 0) + '"></div>' +
        '<div class="field"><span>المخزن</span><div id="it-wh"></div></div>' +
        '<div class="field"><span>حد الطلب</span><input type="number" step="any" min="0" id="it-reorder" value="' + (isEdit ? item.reorder_level : 0) + '"></div>' +
        '<div class="field"><span>الصلاحية</span><div class="inline">' +
        '<input type="date" id="it-exp" class="grow" value="' + U.esc(isEdit && item.expiry_date ? item.expiry_date : '') + '">' +
        '<label class="check"><input type="checkbox" id="it-noexp"' + (isEdit && !item.expiry_date ? ' checked' : '') + '> بدون</label></div></div>' +
        '</div>' + (isEdit ? '<p class="muted small" style="margin:12px 0 0">تغيير الكمية بيتم من شاشة الجرد، هنا بيتغير اسم الصنف وأسعاره ومخزنه فقط.</p>' : ''),
      buttons: [
        { label: 'إلغاء', cls: 'btn-outline' },
        {
          label: 'حفظ', cls: 'btn-primary', icon: 'save', keepOpen: true, onClick: function (api) { submit(api, false); }
        },
        {
          label: 'حفظ وطباعة', cls: 'btn-outline', icon: 'print', keepOpen: true, onClick: function (api) { submit(api, true); }
        }
      ],
      onMount: function (body, api) {
        var cost = body.querySelector('#it-cost'), pct = body.querySelector('#it-pct'), sale = body.querySelector('#it-sale');
        var manual = false;
        sale.addEventListener('input', function () { manual = true; });
        function calc() { if (!manual) sale.value = C.priceFromMarkup(cost.value, pct.value); }
        cost.addEventListener('input', calc);
        pct.addEventListener('input', calc);
        body.querySelector('#it-gen').addEventListener('click', function () {
          body.querySelector('#it-code').value = String(Date.now()).slice(-6);
        });

        /* الباركود: توليد تلقائي أو مسح بالكاميرا أو بجهاز المسح */
        var bc = body.querySelector('#it-barcode');
        body.querySelector('#it-bc-gen').addEventListener('click', function () {
          root.API.call('items.nextBarcode').then(function (r) {
            bc.value = r.barcode;
            U.toast('باركود جديد: ' + r.barcode, 'ok', 2500);
          }).catch(function (e) { U.toast(e.message, 'err'); });
        });
        var scanBtn = U.scanButton(function (code) {
          bc.value = String(code || '').trim();
          U.toast('اتقرأ الباركود ' + bc.value, 'ok', 2000);
        }, { modalTitle: 'قراءة باركود الصنف', label: 'كاميرا' });
        body.querySelector('#it-bc-scan').appendChild(scanBtn);
        /* جهاز المسح USB بيكتب في خانة الباركود طول ما النافذة مفتوحة */
        var prevHandler = root.App.scanHandler;
        root.App.scanHandler = function (code) {
          bc.value = String(code || '').trim();
          U.toast('اتقرأ الباركود ' + bc.value, 'ok', 2000);
        };
        var noExp = body.querySelector('#it-noexp');
        var exp = body.querySelector('#it-exp');
        noExp.addEventListener('change', function () { exp.disabled = noExp.checked; if (noExp.checked) exp.value = ''; });
        exp.disabled = noExp.checked;

        whCombo = U.combo({
          items: function () {
            return root.App.warehouses.map(function (w) { return { id: w.id, label: w.name }; });
          },
          placeholder: 'اختر المخزن',
          onNew: function (name) {
            return U.modal({
              title: 'مخزن جديد', width: '420px',
              body: '<label class="field"><span>اسم المخزن</span><input type="text" id="nw-name" value="' + U.esc(name || '') + '"></label>',
              buttons: [
                { label: 'إلغاء', cls: 'btn-outline' },
                {
                  label: 'حفظ', cls: 'btn-primary', onClick: function (a2) {
                    root.API.call('warehouses.save', { name: a2.body.querySelector('#nw-name').value.trim() })
                      .then(function (r) {
                        U.toast('تم إضافة المخزن', 'ok');
                        a2.close();
                        root.App.reloadWarehouses().then(function () {
                          whCombo.setValue({ id: r.warehouse.id, label: r.warehouse.name });
                          whCombo.refresh();
                        });
                      }).catch(function (e) { U.toast(e.message, 'err'); });
                    return false;
                  }
                }
              ]
            });
          }
        });
        body.querySelector('#it-wh').appendChild(whCombo);
        var current = isEdit ? root.App.warehouses.filter(function (w) { return String(w.id) === String(item.warehouse_id); })[0] : null;
        if (!current) current = root.App.warehouses.filter(function (w) { return String(w.id) === String(root.App.settings.default_warehouse); })[0] || root.App.warehouses[0];
        if (current) whCombo.setValue({ id: current.id, label: current.name });

        submit = function (api, thenPrint) {
          var payload = {
            id: isEdit ? item.id : undefined,
            code: body.querySelector('#it-code').value.trim(),
            barcode: body.querySelector('#it-barcode').value.trim(),
            name: body.querySelector('#it-name').value.trim(),
            cost_price: body.querySelector('#it-cost').value,
            markup_pct: body.querySelector('#it-pct').value,
            sale_price: body.querySelector('#it-sale').value,
            opening_qty: isEdit ? 0 : body.querySelector('#it-open').value,
            warehouse_id: whCombo.getId() || undefined,
            reorder_level: body.querySelector('#it-reorder').value,
            expiry_date: body.querySelector('#it-noexp').checked ? '' : body.querySelector('#it-exp').value
          };
          if (!payload.name) { U.toast('اكتب اسم الصنف', 'warn'); return; }
          root.App.scanHandler = prevHandler;
          root.API.call('items.save', payload).then(function (res) {
            U.toast(isEdit ? 'تم تحديث الصنف' : 'تم حفظ الصنف', 'ok');
            api.close();
            root.App.reloadItems().then(function () { if (done) done(); });
            if (thenPrint) setTimeout(function () { root.Print.label(res.item, root.App.settings); }, 300);
          }).catch(function (e) { U.toast(e.message, 'err'); });
        };
      }
    });
  }

  /* ---------- نافذة الباركود ---------- */
  function barcodeDialog(item) {
    var svg = '';
    var code = root.Print.safeCode(item.barcode || item.code);
    try { svg = root.Code128.svg(code, 2, 64).svg; } catch (e) { svg = '<div class="muted">' + U.esc(e.message) + '</div>'; }
    U.modal({
      title: 'باركود الصنف',
      width: '460px',
      body: '<div style="text-align:center">' +
        '<div style="font-weight:700;margin-bottom:4px">' + U.esc(item.name) + '</div>' +
        '<div class="muted small" style="margin-bottom:10px">' + U.money(item.sale_price) + ' ' + U.esc(root.App.settings.currency || '') + '</div>' +
        '<div style="background:#fff;padding:10px;border:1px solid var(--line);border-radius:10px;overflow:auto;display:flex;justify-content:center">' + svg + '</div>' +
        '<div class="muted small" style="margin-top:6px;direction:ltr">' + U.esc(code) + '</div>' +
        '</div>',
      buttons: [
        { label: 'إغلاق', cls: 'btn-outline' },
        { label: 'طباعة ملصق', cls: 'btn-primary', icon: 'print', onClick: function () { root.ItemTools.labelsDialog([item]); } }
      ]
    });
  }

  /* ---------- حركة الصنف ---------- */
  function movesScreen(el) {
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('activity') + 'حركة صنف</h2></div>' +
      '<div class="card card-pad" style="margin-bottom:12px">' +
      '<div class="form-grid"><div class="field"><span>الصنف</span><div id="mv-item"></div></div></div></div>' +
      '<div class="card"><div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>التاريخ</th><th>النوع</th><th class="num">الكمية</th><th>المخزن</th><th>البيان</th>' +
      '</tr></thead><tbody id="mv-rows"><tr><td colspan="5"><div class="table-empty">اختر صنفاً لعرض حركته</div></td></tr></tbody></table></div></div>';

    var labels = {
      opening: 'رصيد أول المدة', sale: 'بيع', sale_return: 'مرتجع بيع', purchase: 'شراء',
      purchase_return: 'مرتجع شراء', adjust: 'جرد', transfer: 'نقل', wip: 'تحت التصنيع'
    };
    var combo = U.combo({
      items: function () {
        return root.App.items.map(function (i) { return { id: i.id, label: i.name, sub: i.code, raw: i }; });
      },
      placeholder: 'اختر الصنف',
      onChange: function (it) {
        if (!it) return;
        root.API.call('items.moves', { item_id: it.id }).then(function (res) {
          if (!res.moves.length) { U.$('#mv-rows', el).innerHTML = '<tr><td colspan="5"><div class="table-empty">لا توجد حركات</div></td></tr>'; return; }
          U.$('#mv-rows', el).innerHTML = res.moves.map(function (m) {
            var positive = C.num(m.qty) > 0;
            return '<tr><td>' + U.esc(U.fmtDateTime(m.created_at)) + '</td>' +
              '<td>' + U.esc(labels[m.type] || m.type) + '</td>' +
              '<td class="num" style="color:' + (positive ? 'var(--green-dark)' : 'var(--danger)') + '">' + (positive ? '+' : '') + U.qty(m.qty) + '</td>' +
              '<td>' + U.esc(m.warehouse_name || '') + '</td>' +
              '<td class="wrap">' + U.esc(m.note || '') + '</td></tr>';
          }).join('');
        }).catch(function (e) { U.toast(e.message, 'err'); });
      }
    });
    U.$('#mv-item', el).appendChild(combo);
  }

  root.Screens = root.Screens || {};
  root.Screens.items = itemsScreen;
  root.Screens.itemMoves = movesScreen;
  root.Screens.itemDialog = itemDialog;
  root.Screens.barcodeDialog = barcodeDialog;
})(window);
