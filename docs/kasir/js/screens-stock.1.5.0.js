/* نقل الأصناف بين المخازن + جرد المخازن */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;

  function whOptions(selected) {
    return root.App.warehouses.map(function (w) {
      return '<option value="' + w.id + '"' + (String(w.id) === String(selected) ? ' selected' : '') + '>' + U.esc(w.name) + '</option>';
    }).join('');
  }

  /* ---------- نقل بين المخازن ---------- */
  function transferScreen(el) {
    var DK = 'kasir_transfer_v1';
    var draft = {};
    try { draft = JSON.parse(localStorage.getItem(DK) || '{}') || {}; } catch (e) { draft = {}; }
    var lines = Array.isArray(draft.lines) ? draft.lines : [];
    var whs = root.App.warehouses;
    var from = draft.from_wh || (whs[0] ? whs[0].id : 1);
    var to = draft.to_wh || (whs[1] ? whs[1].id : (whs[0] ? whs[0].id : 1));
    var stock = {};

    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('truck') + 'نقل الأصناف بين المخازن</h2><span class="chip blue" id="t-count"></span></div>' +
      '<div class="card card-pad"><div class="form-grid">' +
      '<div class="field"><span>من مخزن</span><select id="t-from">' + whOptions(from) + '</select></div>' +
      '<div class="field"><span>إلى مخزن</span><select id="t-to">' + whOptions(to) + '</select></div>' +
      '<div class="field full"><span>الصنف</span><div class="field-with-scan"><div id="t-item" style="flex:1"></div><span id="t-scan"></span></div></div>' +
      '</div></div>' +
      '<div class="card table-card"><table class="lines"><thead><tr><th>العدد</th><th>الصنف</th><th>المتاح في المرسل</th><th></th></tr></thead><tbody id="t-body"></tbody></table></div>' +
      '<div class="inline" style="margin-top:12px"><span class="spacer"></span>' +
      '<button class="btn btn-green" id="t-save" type="button">' + root.icon('check') + 'تنفيذ النقل</button></div>';

    function persist() {
      try { localStorage.setItem(DK, JSON.stringify({ from_wh: from, to_wh: to, lines: lines })); } catch (e) { /* ignore */ }
    }
    function loadStock(wh) {
      return root.API.call('stock.warehouse', { warehouse_id: wh }).then(function (res) {
        stock = {};
        res.items.forEach(function (i) { stock[i.id] = i.qty; });
      });
    }
    function paint() {
      U.$('#t-count', el).textContent = lines.length + ' صنف';
      U.$('#t-body', el).innerHTML = lines.length ? lines.map(function (l, i) {
        return '<tr data-i="' + i + '"><td class="col-qty"><input type="number" step="any" min="0" inputmode="decimal" data-f="qty" value="' + l.qty + '"></td>' +
          '<td class="wrap">' + U.esc(l.name) + '</td><td class="num">' + U.qty(stock[l.item_id] != null ? stock[l.item_id] : 0) + '</td>' +
          '<td><button class="btn btn-outline btn-sm" data-del="' + i + '" type="button">' + root.icon('trash') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="4"><div class="lines-empty">اختار صنف من فوق وهيتضاف هنا</div></td></tr>';
    }

    var combo = U.combo({
      items: function () { return root.App.items.map(function (i) { return { id: i.id, label: i.name, sub: U.money(i.sale_price), search: i.code, raw: i }; }); },
      placeholder: 'اكتب اسم الصنف أو امسح الباركود',
      onChange: function (it) {
        if (!it || !it.raw) return;
        var found = lines.filter(function (l) { return l.item_id === it.raw.id; })[0];
        if (found) found.qty = C.round3(found.qty + 1);
        else lines.push({ item_id: it.raw.id, code: it.raw.code, name: it.raw.name, qty: 1 });
        persist(); paint(); combo.setValue(null); combo.input.value = '';
      }
    });
    U.$('#t-item', el).appendChild(combo);

    function addByCode(code) {
      var c = String(code || '').trim().toLowerCase();
      if (!c) return;
      var found = root.App.items.filter(function (i) {
        return String(i.code).toLowerCase() === c || String(i.barcode || '').toLowerCase() === c;
      })[0];
      if (!found) { U.toast('مفيش صنف بالكود ' + code, 'warn', 3000); return; }
      var ex = lines.filter(function (l) { return l.item_id === found.id; })[0];
      if (ex) ex.qty = C.round3(ex.qty + 1);
      else lines.push({ item_id: found.id, code: found.code, name: found.name, qty: 1 });
      persist(); paint();
    }
    U.$('#t-scan', el).appendChild(U.scanButton(addByCode, { modalTitle: 'قراءة باركود الصنف' }));
    root.App.scanHandler = addByCode;

    U.$('#t-from', el).addEventListener('change', function () { from = Number(this.value); persist(); loadStock(from).then(paint); });
    U.$('#t-to', el).addEventListener('change', function () { to = Number(this.value); persist(); });
    U.$('#t-body', el).addEventListener('input', function (e) {
      var tr = e.target.closest('tr[data-i]'); if (!tr || e.target.dataset.f !== 'qty') return;
      lines[Number(tr.dataset.i)].qty = C.round3(e.target.value); persist();
    });
    U.$('#t-body', el).addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]'); if (!b) return;
      lines.splice(Number(b.dataset.del), 1); persist(); paint();
    });
    U.$('#t-save', el).addEventListener('click', function () {
      var btn = this; btn.disabled = true;
      root.API.call('transfers.save', { from_wh: from, to_wh: to, lines: lines }).then(function (res) {
        if (res.warnings && res.warnings.length) U.toast(res.warnings[0], 'warn', 5000);
        else U.toast('تم نقل ' + res.count + ' صنف', 'ok', 2500);
        lines = []; persist();
        return Promise.all([root.App.reloadItems(), loadStock(from)]).then(paint);
      }).catch(function (e) { U.toast(e.message, 'err', 5000); })
        .then(function () { btn.disabled = false; });
    });
    loadStock(from).then(paint);
  }

  /* ---------- الجرد ---------- */
  function stocktakeScreen(el) {
    var wh = Number(root.App.settings.default_warehouse) || (root.App.warehouses[0] || {}).id || 1;
    var counts = {};   /* item_id -> الكمية الفعلية */
    var items = [];
    var q = '';

    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('clip') + 'جرد المخازن</h2><span class="chip blue" id="s-count"></span></div>' +
      '<div class="card card-pad"><div class="inline">' +
      '<label class="check">المخزن <select id="s-wh">' + whOptions(wh) + '</select></label>' +
      '<input type="search" id="s-q" placeholder="بحث في الأصناف" style="max-width:260px">' +
      '<span id="s-scan"></span>' +
      '<span class="spacer"></span>' +
      '<span class="chip" id="s-diff">لا فروق</span>' +
      '<button class="btn btn-green" id="s-save" type="button">' + root.icon('check') + 'حفظ الجرد</button>' +
      '</div></div>' +
      '<div class="card table-card"><div class="table-wrap" style="border:0"><table class="table"><thead><tr>' +
      '<th>الكود</th><th>الصنف</th><th class="num">الرصيد في البرنامج</th><th class="num">الكمية الفعلية</th><th class="num">الفرق</th></tr></thead>' +
      '<tbody id="s-rows"></tbody></table></div></div>';

    function paint() {
      var list = items.filter(function (i) { return !q || (i.name + ' ' + i.code).toLowerCase().indexOf(q) >= 0; });
      var diffs = 0;
      U.$('#s-rows', el).innerHTML = list.length ? list.map(function (i) {
        var c = counts[i.id];
        var diff = (c === undefined || c === '') ? null : C.round3(C.num(c) - i.qty);
        if (diff) diffs++;
        return '<tr data-id="' + i.id + '"><td class="code">' + U.esc(i.code) + '</td><td>' + U.esc(i.name) + '</td>' +
          '<td class="num">' + U.qty(i.qty) + '</td>' +
          '<td class="col-qty"><input type="number" step="any" inputmode="decimal" data-count="' + i.id + '" value="' + (c === undefined ? '' : c) + '" placeholder="—"></td>' +
          '<td class="num">' + (diff ? (diff > 0 ? '+' : '') + U.qty(diff) : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="5"><div class="table-empty">لا توجد أصناف</div></td></tr>';
      U.$('#s-count', el).textContent = list.length + ' صنف';
      U.$('#s-diff', el).textContent = diffs ? diffs + ' صنف فيه فرق' : 'لا فروق';
    }
    function load() {
      return root.API.call('stock.warehouse', { warehouse_id: wh }).then(function (res) { items = res.items; counts = {}; paint(); });
    }
    /* مسح صنف في الجرد = زيادة العدد الفعلي بواحد وتمييز السطر */
    function countByCode(code) {
      var c = String(code || '').trim().toLowerCase();
      if (!c) return;
      var it = items.filter(function (i) { return String(i.code).toLowerCase() === c || String(i.barcode || '').toLowerCase() === c; })[0];
      if (!it) { U.toast('مفيش صنف بالكود ' + code + ' في المخزن ده', 'warn', 3000); return; }
      var cur = counts[it.id];
      counts[it.id] = C.round3((cur === undefined || cur === '' ? 0 : C.num(cur)) + 1);
      if (q) { q = ''; U.$('#s-q', el).value = ''; }
      paint();
      var row = U.$('#s-rows tr[data-id="' + it.id + '"]', el);
      if (row) {
        row.classList.add('scan-hit');
        row.scrollIntoView({ block: 'center' });
        setTimeout(function () { row.classList.remove('scan-hit'); }, 1200);
      }
      U.toast(it.name + ': ' + U.qty(counts[it.id]), 'ok', 1200);
    }
    U.$('#s-scan', el).appendChild(U.scanButton(countByCode, { modalTitle: 'عدّ صنف بالكاميرا' }));
    root.App.scanHandler = countByCode;
    U.$('#s-wh', el).addEventListener('change', function () { wh = Number(this.value); load(); });
    U.$('#s-q', el).addEventListener('input', function () { q = this.value.trim().toLowerCase(); paint(); });
    U.$('#s-rows', el).addEventListener('input', function (e) {
      var id = e.target.dataset.count; if (!id) return;
      counts[Number(id)] = e.target.value;
      var row = e.target.closest('tr');
      var it = items.filter(function (x) { return x.id === Number(id); })[0];
      var diff = e.target.value === '' ? null : C.round3(C.num(e.target.value) - it.qty);
      row.lastElementChild.textContent = diff ? (diff > 0 ? '+' : '') + U.qty(diff) : '';
      var n = Object.keys(counts).filter(function (k) { var c = counts[k]; return c !== '' && C.round3(C.num(c) - (items.filter(function (x) { return x.id === Number(k); })[0] || {}).qty); }).length;
      U.$('#s-diff', el).textContent = n ? n + ' صنف فيه فرق' : 'لا فروق';
    });
    U.$('#s-save', el).addEventListener('click', function () {
      var lines = Object.keys(counts).filter(function (k) { return counts[k] !== ''; }).map(function (k) { return { item_id: Number(k), qty: counts[k] }; });
      if (!lines.length) { U.toast('مفيش كمية اتكتبت', 'warn'); return; }
      var btn = this; btn.disabled = true;
      root.API.call('stocktake.save', { warehouse_id: wh, lines: lines }).then(function (res) {
        U.toast(res.changes.length ? 'تم الجرد — اتعدّل ' + res.changes.length + ' صنف' : 'مفيش فروق تتسجل', 'ok', 3000);
        return Promise.all([root.App.reloadItems(), load()]);
      }).catch(function (e) { U.toast(e.message, 'err', 5000); })
        .then(function () { btn.disabled = false; });
    });
    load();
  }

  root.Screens = root.Screens || {};
  root.Screens.transfer = transferScreen;
  root.Screens.stocktake = stocktakeScreen;
})(window);
