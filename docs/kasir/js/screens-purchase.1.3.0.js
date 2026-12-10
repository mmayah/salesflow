/* شاشة المشتريات ومرتجع الشراء — نفس منطق البيع لكن بالمورد وسعر الشراء */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;
  var DRAFT = 'kasir_pdraft_v1';

  function blank() { return { lines: [], supplier: null, payment: 'cash', paid: 0, discount: 0, notes: '', selected: -1 }; }
  var STATE = { purchase: blank(), purchase_return: blank() };
  var loaded = false;

  function key(type) { return DRAFT + '_' + type + '_' + (root.App.user ? root.App.user.id : 0); }
  function save(type) {
    try { localStorage.setItem(key(type), JSON.stringify(STATE[type])); } catch (e) { /* ignore */ }
  }
  function load() {
    ['purchase', 'purchase_return'].forEach(function (t) {
      try {
        var d = JSON.parse(localStorage.getItem(key(t)) || 'null');
        if (d && Array.isArray(d.lines)) STATE[t] = Object.assign(blank(), d, { selected: -1 });
      } catch (e) { /* ignore */ }
    });
  }

  function newSupplierDialog(preset) {
    return new Promise(function (resolve) {
      U.modal({
        title: 'مورد جديد', width: '480px',
        body: '<div class="form-grid">' +
          '<div class="field full"><span>اسم المورد</span><input type="text" id="ns-name" value="' + U.esc(preset || '') + '"></div>' +
          '<div class="field"><span>الهاتف</span><input type="text" id="ns-phone" inputmode="tel"></div>' +
          '<div class="field"><span>رصيد سابق (علينا له)</span><input type="number" step="any" id="ns-bal" value="0"></div></div>',
        buttons: [
          { label: 'إلغاء', cls: 'btn-outline', onClick: function () { resolve(null); } },
          {
            label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
              root.API.call('suppliers.save', {
                name: api.body.querySelector('#ns-name').value.trim(),
                phone: api.body.querySelector('#ns-phone').value.trim(),
                opening_balance: api.body.querySelector('#ns-bal').value
              }).then(function (res) {
                U.toast('تم حفظ المورد', 'ok'); api.close();
                root.App.reloadSuppliers().then(function () { resolve({ id: res.supplier.id, label: res.supplier.name, raw: res.supplier }); });
              }).catch(function (e) { U.toast(e.message, 'err'); });
              return false;
            }
          }
        ]
      });
    });
  }

  function render(el, params) {
    params = params || {};
    if (!loaded) { load(); loaded = true; }
    var type = params.type === 'purchase_return' ? 'purchase_return' : 'purchase';
    var S = STATE[type];
    var isRet = type === 'purchase_return';
    var dom = {};

    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon(isRet ? 'refresh2' : 'truck') + (isRet ? 'مرتجع شراء' : 'فاتورة شراء') + '</h2>' +
      '<span class="chip blue" id="p-count"></span><span class="spacer"></span>' +
      '<button class="btn btn-outline btn-sm" id="p-clear" type="button">' + root.icon('trash') + 'إفراغ الفاتورة</button></div>' +
      '<div class="sale-grid"><section class="sale-main">' +
      '<div class="card card-pad"><div class="form-grid">' +
      '<label class="field"><span>كود أو اسم الصنف</span><div class="field-with-scan"><div id="p-item" style="flex:1"></div><span id="p-scan"></span></div></label>' +
      '<label class="field"><span>اسم المورد</span><div id="p-sup"></div></label>' +
      '<div class="field"><span>طريقة الدفع</span><div class="inline">' +
      '<label><input type="radio" name="ppay" value="cash"' + (S.payment === 'cash' ? ' checked' : '') + '> نقدي</label> ' +
      '<label><input type="radio" name="ppay" value="credit"' + (S.payment === 'credit' ? ' checked' : '') + '> آجل</label></div></div>' +
      '<div class="field"><span>خصم على الفاتورة</span><input type="number" step="any" min="0" id="p-disc" value="' + S.discount + '"></div>' +
      '</div></div>' +
      '<div class="card table-card"><table class="lines"><thead><tr><th>عدد</th><th>صنف</th><th>سعر الشراء</th><th>إجمالي</th><th>خصم</th></tr></thead><tbody id="p-body"></tbody></table></div>' +
      '<div class="card card-pad sale-foot"><div class="total-box"><span class="lbl">الإجمالي</span><span class="val" id="p-total">0.00</span></div>' +
      '<button class="btn btn-green btn-done" id="p-done" type="button">إتمام</button></div>' +
      '<div id="p-paidwrap" class="card card-pad" hidden><div class="form-grid">' +
      '<div class="field"><span>المدفوع الآن</span><input type="number" step="any" min="0" id="p-paid" value="' + S.paid + '"></div>' +
      '<div class="field"><span>المتبقي للمورد</span><input type="text" id="p-rem" disabled value="0.00"></div></div></div>' +
      '<div class="sale-actions"><button class="btn btn-danger" id="p-del" type="button">' + root.icon('trash') + 'حذف</button></div>' +
      '</section></div>';

    dom.body = U.$('#p-body', el); dom.total = U.$('#p-total', el); dom.paidwrap = U.$('#p-paidwrap', el);

    function totals() {
      var t = C.invoiceTotals(S.lines, S.discount);
      var paid = S.payment === 'cash' ? t.total : C.round2(Math.min(C.num(S.paid), t.total));
      return { total: t.total, paid: paid, remaining: C.round2(t.total - paid) };
    }
    function paint() {
      if (!S.lines.length) {
        dom.body.innerHTML = '<tr><td colspan="5"><div class="lines-empty">اكتب كود الصنف أو اسمه فوق وهيتضاف هنا</div></td></tr>';
      } else {
        dom.body.innerHTML = S.lines.map(function (l, i) {
          return '<tr data-i="' + i + '" class="' + (i === S.selected ? 'selected' : '') + '">' +
            '<td class="col-qty"><input type="number" inputmode="decimal" min="0" step="any" data-f="qty" value="' + l.qty + '"></td>' +
            '<td class="wrap">' + U.esc(l.name) + '</td>' +
            '<td class="col-price"><input type="number" inputmode="decimal" min="0" step="any" data-f="price" value="' + l.price + '"></td>' +
            '<td class="col-total">' + U.money(C.lineTotal(l.qty, l.price, l.discount)) + '</td>' +
            '<td class="col-disc"><input type="number" inputmode="decimal" min="0" step="any" data-f="discount" value="' + l.discount + '"></td></tr>';
        }).join('');
      }
      totalsPaint();
    }
    function totalsPaint() {
      var t = totals();
      dom.total.textContent = U.money(t.total);
      U.$('#p-rem', el).value = U.money(t.remaining);
      U.$('#p-count', el).textContent = S.lines.length + ' صنف';
      dom.paidwrap.hidden = S.payment !== 'credit';
    }
    function addItem(item) {
      var ex = S.lines.filter(function (l) { return l.item_id === item.id; })[0];
      if (ex) ex.qty = C.round3(ex.qty + 1);
      else {
        S.lines.push({ item_id: item.id, code: item.code, name: item.name, qty: 1, price: C.round2(item.cost_price), discount: 0, cost_price: C.round2(item.cost_price), warehouse_id: item.warehouse_id });
        S.selected = S.lines.length - 1;
      }
      save(type); paint(); U.toast('تمت إضافة: ' + item.name, 'ok', 1400);
    }

    var search = U.combo({
      items: function () { return root.App.items.map(function (i) { return { id: i.id, label: i.name, sub: U.money(i.cost_price), search: i.code, raw: i }; }); },
      placeholder: 'اكتب اسم الصنف أو امسح الباركود',
      onNew: function (name) { return root.Screens.saleNewItem(name).then(function (it) { return it ? { id: it.id, label: it.name, sub: U.money(it.cost_price), search: it.code, raw: it } : null; }); },
      onChange: function (it) { if (it && it.raw) { addItem(it.raw); search.setValue(null); search.input.value = ''; } }
    });
    U.$('#p-item', el).appendChild(search);

    function addByCode(code) {
      var c = String(code || '').trim().toLowerCase();
      if (!c) return;
      var found = root.App.items.filter(function (i) {
        return String(i.code).toLowerCase() === c || String(i.barcode || '').toLowerCase() === c;
      })[0];
      if (found) { addItem(found); return; }
      U.toast('مفيش صنف بالكود ' + code + ' — تعمل صنف جديد بيه؟', 'warn', 3000);
      root.Screens.saleNewItem('', String(code).trim()).then(function (created) { if (created) addItem(created); });
    }
    U.$('#p-scan', el).appendChild(U.scanButton(addByCode, { modalTitle: 'قراءة باركود الصنف' }));
    root.App.scanHandler = addByCode;

    var sup = U.combo({
      items: function () { return root.App.suppliers.map(function (s) { return { id: s.id, label: s.name, sub: C.num(s.balance) ? U.money(s.balance) : '', search: s.phone || '', raw: s }; }); },
      placeholder: 'اختر المورد', allowEmpty: true, emptyLabel: 'بدون مورد',
      onNew: function (name) { return newSupplierDialog(name); },
      onChange: function (it) { S.supplier = it && it.raw ? it.raw : null; save(type); }
    });
    U.$('#p-sup', el).appendChild(sup);
    if (S.supplier) sup.setValue({ id: S.supplier.id, label: S.supplier.name });

    U.$$('input[name=ppay]', el).forEach(function (r) {
      r.addEventListener('change', function () { S.payment = r.value; save(type); totalsPaint(); });
    });
    U.$('#p-disc', el).addEventListener('input', function (e) { S.discount = C.round2(e.target.value); save(type); totalsPaint(); });
    U.$('#p-paid', el).addEventListener('input', function (e) { S.paid = C.round2(e.target.value); save(type); totalsPaint(); });
    dom.body.addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-i]'); if (!tr) return;
      S.selected = Number(tr.dataset.i);
      U.$$('tr', dom.body).forEach(function (r) { r.classList.toggle('selected', r === tr); });
    });
    dom.body.addEventListener('input', function (e) {
      var inp = e.target; var tr = inp.closest('tr[data-i]'); if (!tr || !inp.dataset.f) return;
      var l = S.lines[Number(tr.dataset.i)];
      l[inp.dataset.f] = inp.dataset.f === 'qty' ? C.round3(inp.value) : C.round2(inp.value);
      tr.querySelector('.col-total').textContent = U.money(C.lineTotal(l.qty, l.price, l.discount));
      save(type); totalsPaint();
    });
    U.$('#p-del', el).addEventListener('click', function () {
      if (S.selected < 0 || !S.lines[S.selected]) { U.toast('اختر سطراً من الفاتورة أولاً', 'warn'); return; }
      S.lines.splice(S.selected, 1); S.selected = -1; save(type); paint();
    });
    U.$('#p-clear', el).addEventListener('click', function () {
      if (!S.lines.length) return;
      U.confirm({ title: 'إفراغ الفاتورة', message: 'هتحذف كل الأصناف من الفاتورة الحالية؟', okLabel: 'إفراغ', danger: true })
        .then(function (ok) { if (ok) { S.lines = []; S.discount = 0; S.paid = 0; S.selected = -1; save(type); U.$('#p-disc', el).value = 0; paint(); } });
    });
    U.$('#p-done', el).addEventListener('click', function () {
      if (!S.lines.length) { U.toast('أضف صنفاً واحداً على الأقل', 'warn'); return; }
      if (S.payment === 'credit' && !S.supplier) { U.toast('الفاتورة الآجلة تحتاج اختيار مورد', 'warn'); return; }
      var btn = U.$('#p-done', el); btn.disabled = true; btn.textContent = 'جارٍ الحفظ…';
      root.API.call('invoices.save', {
        type: type, supplier_id: S.supplier ? S.supplier.id : null, payment_type: S.payment,
        status: 'completed', discount: S.discount, paid: S.paid, notes: S.notes, lines: S.lines
      }).then(function (res) {
        var inv = res.invoice;
        if (inv.warnings && inv.warnings.length) U.toast(inv.warnings[0], 'warn', 5000);
        U.toast('تم حفظ ' + root.Print.typeLabel(inv.type) + ' ' + inv.number, 'ok', 3000);
        STATE[type] = blank(); S = STATE[type]; save(type);
        root.App.reloadItems(); root.App.reloadSuppliers();
        root.App.go('purchase', { type: type });
      }).catch(function (e) { U.toast(e.message, 'err', 6000); btn.disabled = false; btn.textContent = 'إتمام'; });
    });
    paint();
  }

  root.Screens = root.Screens || {};
  root.Screens.purchase = render;
})(window);
