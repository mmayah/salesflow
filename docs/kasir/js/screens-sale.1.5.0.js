/* شاشة البيع (الرئيسية) — إنشاء فاتورة، إضافة أصناف، تعليق، إتمام وطباعة */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;
  var DRAFT = 'kasir_draft_v1';

  var S = {
    lines: [],
    customer: null,
    payment: 'cash',
    paid: 0,
    discount: 0,
    notes: '',
    type: 'sale',
    suspendedId: null,
    printOn: true,
    selected: -1,
    tab: 'home',
    q: ''
  };

  function draftKey() { return DRAFT + '_' + (root.App.user ? root.App.user.id : 0); }

  function saveDraft() {
    try {
      localStorage.setItem(draftKey(), JSON.stringify({
        lines: S.lines, customer: S.customer, payment: S.payment, paid: S.paid,
        discount: S.discount, notes: S.notes, type: S.type, suspendedId: S.suspendedId, printOn: S.printOn
      }));
    } catch (e) { /* ignore */ }
  }

  function loadDraft() {
    try {
      var raw = localStorage.getItem(draftKey());
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && Array.isArray(d.lines)) {
        S.lines = d.lines; S.customer = d.customer || null; S.payment = d.payment || 'cash';
        S.paid = d.paid || 0; S.discount = d.discount || 0; S.notes = d.notes || '';
        S.type = d.type || 'sale'; S.suspendedId = d.suspendedId || null;
        S.printOn = d.printOn !== false;
      }
    } catch (e) { /* ignore */ }
  }

  function clearCart(keepCustomer) {
    S.lines = []; S.discount = 0; S.paid = 0; S.notes = ''; S.suspendedId = null; S.selected = -1;
    S.payment = 'cash';
    if (!keepCustomer) S.customer = null;
    saveDraft();
  }

  function itemRow(item) {
    var found = S.lines.filter(function (l) { return l.item_id === item.id; })[0];
    return found ? found.qty : 0;
  }

  function addItem(item, qty) {
    if (!item) return;
    var existing = S.lines.filter(function (l) { return l.item_id === item.id && l.price === item.sale_price; })[0];
    if (existing) {
      existing.qty = C.round3(existing.qty + (qty || 1));
    } else {
      S.lines.push({
        item_id: item.id, code: item.code, name: item.name, qty: qty || 1,
        price: C.round2(item.sale_price), discount: 0,
        cost_price: C.round2(item.cost_price), warehouse_id: item.warehouse_id
      });
      S.selected = S.lines.length - 1;
    }
    saveDraft();
    refresh();
    U.toast('تمت إضافة: ' + item.name, 'ok', 1400);
  }

  function totals() {
    var t = C.invoiceTotals(S.lines, S.discount);
    var paid = S.payment === 'cash' ? t.total : C.round2(Math.min(C.num(S.paid), t.total));
    return { subtotal: t.subtotal, discount: t.discount, total: t.total, paid: paid, remaining: C.round2(t.total - paid) };
  }

  var dom = {};

  function refresh() {
    renderLines();
    updateTotals();
    renderGrid();
    if (dom.paidWrap) dom.paidWrap.hidden = S.payment !== 'credit';
    if (dom.customerCombo && !dom.customerCombo.getValue() && S.customer) dom.customerCombo.setValue(S.customer);
  }

  function renderLines() {
    if (!dom.tbody) return;
    if (!S.lines.length) {
      dom.tbody.innerHTML = '<tr><td colspan="5"><div class="lines-empty">أضف صنفاً من القائمة على اليسار أو اكتب الكود/الباركود فوق</div></td></tr>';
      return;
    }
    dom.tbody.innerHTML = S.lines.map(function (l, i) {
      return '<tr data-i="' + i + '" class="' + (i === S.selected ? 'selected' : '') + '">' +
        '<td class="col-qty"><input type="number" inputmode="decimal" min="0" step="any" data-f="qty" value="' + l.qty + '"></td>' +
        '<td class="wrap">' + U.esc(l.name) + '</td>' +
        '<td class="col-price"><input type="number" inputmode="decimal" min="0" step="any" data-f="price" value="' + l.price + '"></td>' +
        '<td class="col-total">' + U.money(C.lineTotal(l.qty, l.price, l.discount)) + '</td>' +
        '<td class="col-disc"><input type="number" inputmode="decimal" min="0" step="any" data-f="discount" value="' + l.discount + '"></td>' +
        '</tr>';
    }).join('');
  }

  function updateTotals() {
    if (!dom.totalVal) return;
    var t = totals();
    dom.totalVal.textContent = U.money(t.total);
    if (dom.subVal) dom.subVal.textContent = U.money(t.subtotal);
    if (dom.discVal) dom.discVal.textContent = U.money(t.discount);
    if (dom.remainingVal) dom.remainingVal.value = U.money(t.remaining);
    if (dom.itemsCount) dom.itemsCount.textContent = S.lines.length + ' صنف';
  }

  function renderGrid() {
    if (!dom.gridBody) return;
    var q = (S.q || '').toLowerCase();
    var items = root.App.items.filter(function (i) {
      return !q || (i.name + ' ' + i.code).toLowerCase().indexOf(q) >= 0;
    });
    if (!items.length) {
      dom.gridBody.innerHTML = '<tr><td colspan="5"><div class="table-empty">لا توجد أصناف مطابقة</div></td></tr>';
      return;
    }
    dom.gridBody.innerHTML = items.map(function (i, n) {
      var inCart = itemRow(i);
      return '<tr data-id="' + i.id + '">' +
        '<td class="n">' + (n + 1) + '</td>' +
        '<td>' + U.esc(i.name) + '</td>' +
        '<td class="price">' + U.money(i.sale_price) + '</td>' +
        '<td class="qty-in">' + (inCart ? '<span>' + U.qty(inCart) + '</span>' : '') + '</td>' +
        '<td class="code">' + U.esc(i.code) + '</td>' +
        '</tr>';
    }).join('');
  }

  /* ---------- عمليات ---------- */
  function deleteSelected() {
    if (S.selected < 0 || !S.lines[S.selected]) { U.toast('اختر سطراً من الفاتورة أولاً', 'warn'); return; }
    var name = S.lines[S.selected].name;
    S.lines.splice(S.selected, 1);
    S.selected = -1;
    saveDraft(); refresh();
    U.toast('تم حذف: ' + name, 'ok', 1600);
  }

  function priceSelected() {
    if (S.selected < 0 || !S.lines[S.selected]) { U.toast('اختر سطراً من الفاتورة أولاً', 'warn'); return; }
    var l = S.lines[S.selected];
    U.modal({
      title: 'تسعير الصنف',
      width: '420px',
      body: '<div class="form-grid"><div class="field full"><span>اسم الصنف</span><input type="text" value="' + U.esc(l.name) + '" disabled></div>' +
        '<div class="field"><span>السعر</span><input type="number" step="any" min="0" id="pr-price" value="' + l.price + '"></div>' +
        '<div class="field"><span>الخصم</span><input type="number" step="any" min="0" id="pr-disc" value="' + l.discount + '"></div></div>',
      buttons: [
        { label: 'إلغاء', cls: 'btn-outline' },
        {
          label: 'حفظ', cls: 'btn-primary', icon: 'check', onClick: function (api) {
            l.price = C.round2(api.body.querySelector('#pr-price').value);
            l.discount = C.round2(api.body.querySelector('#pr-disc').value);
            saveDraft(); refresh();
            U.toast('تم تعديل السعر', 'ok', 1500);
          }
        }
      ]
    });
  }

  function suspendInvoice() {
    if (!S.lines.length) { U.toast('لا توجد أصناف لتعليقها', 'warn'); return; }
    var t = totals();
    root.API.call('invoices.save', {
      id: S.suspendedId || undefined, type: S.type, customer_id: S.customer ? S.customer.id : null,
      payment_type: S.payment, status: 'suspended', discount: S.discount, paid: S.paid, notes: S.notes,
      lines: S.lines
    }).then(function () {
      U.toast('تم تعليق الفاتورة — تقدر ترجع لها من «فواتير معلقة»', 'ok', 3200);
      clearCart(false);
      refresh();
      if (dom.customerCombo) dom.customerCombo.setValue(null);
    }).catch(function (e) { U.toast(e.message, 'err'); });
  }

  function completeInvoice() {
    if (!S.lines.length) { U.toast('أضف صنفاً واحداً على الأقل', 'warn'); return; }
    if (S.payment === 'credit' && !S.customer) { U.toast('الفاتورة الآجلة تحتاج اختيار عميل', 'warn'); return; }
    var btn = dom.btnDone;
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ…'; }
    root.API.call('invoices.save', {
      id: S.suspendedId || undefined, type: S.type, customer_id: S.customer ? S.customer.id : null,
      payment_type: S.payment, status: 'completed', discount: S.discount, paid: S.paid, notes: S.notes,
      lines: S.lines
    }).then(function (res) {
      var inv = res.invoice;
      if (inv.warnings && inv.warnings.length) U.toast(inv.warnings[0], 'warn', 5000);
      U.toast('تم حفظ ' + Print.typeLabel(inv.type) + ' ' + inv.number, 'ok', 3000);
      clearCart(false);
      refresh();
      if (dom.customerCombo) dom.customerCombo.setValue(null);
      U.$$('input[name=pay]', document).forEach(function (r) { r.checked = r.value === 'cash'; });
      root.App.reloadItems();
      if (S.printOn) root.Print.receipt(inv, root.App.settings);
      if (dom.itemSearch) { dom.itemSearch.input.value = ''; dom.itemSearch.input.focus(); }
    }).catch(function (e) {
      U.toast(e.message, 'err', 6000);
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'إتمام'; }
    });
  }

  /* ---------- بناء الشاشة ---------- */
  function render(el, params) {
    params = params || {};
    if (!S._loaded) { loadDraft(); S._loaded = true; }
    if (params.type === 'sale_return' && S.type !== 'sale_return') { S.type = 'sale_return'; }
    if (params.type === 'sale' && S.type !== 'sale') { S.type = 'sale'; }

    el.innerHTML =
      '<div class="page-head">' +
      '  <h2>' + root.icon(S.type === 'sale_return' ? 'refresh2' : 'cart') + (S.type === 'sale_return' ? 'مرتجع بيع' : 'إنشاء فاتورة') + '</h2>' +
      '  <span class="chip blue" id="lines-count"></span>' +
      '  <span class="spacer"></span>' +
      '  <button class="btn btn-outline btn-sm" id="btn-clear" type="button">' + root.icon('trash') + 'إفراغ الفاتورة</button>' +
      '</div>' +
      '<div class="sale-grid">' +
      '  <section class="sale-main">' +
      '    <div class="card card-pad">' +
      '      <div class="sale-head">' +
      '        <label class="field"><span>كود أو اسم الصنف</span><div class="field-with-scan"><div id="item-search" style="flex:1"></div><span id="item-scan"></span></div></label>' +
      '        <label class="field"><span>اسم العميل</span><div id="customer-combo"></div></label>' +
      '        <div class="pay-toggle">' +
      '          <label><input type="radio" name="pay" value="cash"' + (S.payment === 'cash' ? ' checked' : '') + '> كاش</label>' +
      '          <label><input type="radio" name="pay" value="credit"' + (S.payment === 'credit' ? ' checked' : '') + '> آجل</label>' +
      '          <button class="btn btn-primary btn-sm" id="btn-confirm" type="button">تأكيد</button>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '    <div class="lines-box">' +
      '      <div class="lines-scroll"><table class="lines"><thead><tr>' +
      '        <th class="col-qty">عدد</th><th>صنف</th><th class="col-price">سعر</th><th class="col-total">إجمالي</th><th class="col-disc">خصم</th>' +
      '      </tr></thead><tbody id="lines-body"></tbody></table></div>' +
      '      <div class="sale-foot">' +
      '        <div class="total-box"><span class="lbl">الإجمالي</span><span class="val" id="total-val">0.00</span></div>' +
      '        <button class="btn btn-green btn-done" id="btn-done" type="button">إتمام</button>' +
      '        <label class="print-toggle"><input type="checkbox" id="print-on"' + (S.printOn ? ' checked' : '') + '> الطباعة مفعلة</label>' +
      '      </div>' +
      '    </div>' +
      '    <div id="paid-wrap" class="card card-pad" hidden>' +
      '      <div class="form-grid">' +
      '        <div class="field"><span>المدفوع الآن</span><input type="number" step="any" min="0" id="paid-input" value="' + S.paid + '"></div>' +
      '        <div class="field"><span>المتبقي على العميل</span><input type="text" id="remaining-val" disabled value="0.00"></div>' +
      '      </div>' +
      '    </div>' +
      '    <div class="sale-actions">' +
      '      <button class="btn btn-danger" id="btn-del" type="button">' + root.icon('trash') + 'حذف</button>' +
      '      <button class="btn btn-outline" id="btn-price" type="button">' + root.icon('dollar') + 'تسعير</button>' +
      '      <button class="btn btn-outline" id="btn-hold" type="button">' + root.icon('pause') + 'تعليق</button>' +
      '    </div>' +
      '  </section>' +
      '  <aside class="items-panel">' +
      '    <div class="tabs">' +
      '      <button class="tab' + (S.tab === 'home' ? ' active' : '') + '" data-tab="home" type="button">الرئيسية</button>' +
      '      <button class="tab' + (S.tab === 'returns' ? ' active' : '') + '" data-tab="returns" type="button">مرتجعات</button>' +
      '      <button class="tab' + (S.tab === 'daily' ? ' active' : '') + '" data-tab="daily" type="button">الحركة اليومية</button>' +
      '    </div>' +
      '    <div class="pane-search"><div class="search-box">' + root.icon('search') +
      '      <input type="search" id="grid-q" placeholder="بحث في الأصناف" value="' + U.esc(S.q) + '"></div></div>' +
      '    <div class="grid-scroll" id="grid-scroll"><table class="itemgrid"><thead><tr>' +
      '      <th class="n">مسلسل</th><th>اسم الصنف</th><th>السعر</th><th class="qty-in">العدد</th><th>الكود</th>' +
      '    </tr></thead><tbody id="grid-body"></tbody></table></div>' +
      '  </aside>' +
      '</div>';

    dom.tbody = U.$('#lines-body', el);
    dom.gridBody = U.$('#grid-body', el);
    dom.gridScroll = U.$('#grid-scroll', el);
    dom.totalVal = U.$('#total-val', el);
    dom.itemsCount = U.$('#lines-count', el);
    dom.paidWrap = U.$('#paid-wrap', el);
    dom.remainingVal = U.$('#remaining-val', el);
    dom.btnDone = U.$('#btn-done', el);

    /* بحث الصنف: باركود أو اسم */
    var search = U.combo({
      items: function () {
        return root.App.items.map(function (i) {
          return { id: i.id, label: i.name, sub: U.money(i.sale_price), search: i.code, raw: i };
        });
      },
      placeholder: 'اكتب اسم الصنف أو امسح الباركود',
      onNew: function (name) { return newItemDialog(name).then(function (it) { return it ? { id: it.id, label: it.name, sub: U.money(it.sale_price), search: it.code, raw: it } : null; }); },
      onChange: function (it) { if (it && it.raw) addItem(it.raw); }
    });
    search.id = 'item-search';
    U.$('#item-search', el).appendChild(search);

    /* قراءة بالكاميرا أو بالماسح: الكود يدخل على الفاتورة على طول */
    function addByCode(code) {
      var c = String(code || '').trim().toLowerCase();
      if (!c) return;
      var found = root.App.items.filter(function (i) {
        return String(i.code).toLowerCase() === c || String(i.barcode || '').toLowerCase() === c;
      })[0];
      if (found) { addItem(found); return; }
      U.toast('مفيش صنف بالكود ' + code + ' — تعمل صنف جديد بيه؟', 'warn', 3000);
      newItemDialog('', String(code).trim()).then(function (created) {
        if (created) addItem(created);
      });
    }
    U.$('#item-scan', el).appendChild(U.scanButton(addByCode, { modalTitle: 'قراءة باركود الصنف' }));
    root.App.scanHandler = addByCode;
    dom.itemSearch = search;

    /* العميل */
    var cust = U.combo({
      items: function () {
        return root.App.customers.map(function (c) {
          return { id: c.id, label: c.name, sub: C.num(c.balance) ? U.money(c.balance) : '', search: c.phone || '', raw: c };
        });
      },
      placeholder: 'كاش (بدون عميل)',
      allowEmpty: true,
      emptyLabel: 'كاش — بدون عميل',
      onNew: function (name) { return newCustomerDialog(name); },
      onChange: function (it) { S.customer = it && it.raw ? it.raw : null; saveDraft(); }
    });
    U.$('#customer-combo', el).appendChild(cust);
    dom.customerCombo = cust;
    if (S.customer) cust.setValue({ id: S.customer.id, label: S.customer.name });

    /* الأحداث */
    U.$$('input[name=pay]', el).forEach(function (r) {
      r.addEventListener('change', function () {
        S.payment = r.value; saveDraft();
        dom.paidWrap.hidden = S.payment !== 'credit';
        updateTotals();
      });
    });
    dom.paidWrap.hidden = S.payment !== 'credit';
    var paidInput = U.$('#paid-input', el);
    if (paidInput) paidInput.addEventListener('input', function () { S.paid = C.round2(paidInput.value); saveDraft(); updateTotals(); });

    U.$('#btn-done', el).addEventListener('click', completeInvoice);
    U.$('#btn-del', el).addEventListener('click', deleteSelected);
    U.$('#btn-price', el).addEventListener('click', priceSelected);
    U.$('#btn-hold', el).addEventListener('click', suspendInvoice);
    U.$('#btn-confirm', el).addEventListener('click', function () {
      var it = search.getValue();
      if (it && it.raw) addItem(it.raw);
      else if (search.input.value.trim()) {
        var q = search.input.value.trim().toLowerCase();
        var match = root.App.items.filter(function (i) { return i.code === q || i.name.toLowerCase() === q; })[0];
        if (match) addItem(match);
        else newItemDialog(search.input.value.trim()).then(function (created) {
          if (created) { addItem(created); search.setValue(null); search.input.value = ''; }
        });
      }
    });
    U.$('#print-on', el).addEventListener('change', function (e) { S.printOn = e.target.checked; saveDraft(); });
    U.$('#btn-clear', el).addEventListener('click', function () {
      if (!S.lines.length) return;
      U.confirm({ title: 'إفراغ الفاتورة', message: 'هتحذف كل الأصناف من الفاتورة الحالية؟', okLabel: 'إفراغ', danger: true })
        .then(function (ok) { if (ok) { clearCart(true); refresh(); } });
    });

    /* تعديل السطور */
    dom.tbody.addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-i]');
      if (!tr) return;
      S.selected = Number(tr.dataset.i);
      U.$$('tr', dom.tbody).forEach(function (r) { r.classList.toggle('selected', r === tr); });
    });
    dom.tbody.addEventListener('input', function (e) {
      var tr = e.target.closest('tr[data-i]');
      if (!tr) return;
      var i = Number(tr.dataset.i), f = e.target.dataset.f;
      if (!f || !S.lines[i]) return;
      var v = C.num(e.target.value);
      if (f === 'qty') S.lines[i].qty = Math.max(0, C.round3(v));
      if (f === 'price') S.lines[i].price = Math.max(0, C.round2(v));
      if (f === 'discount') S.lines[i].discount = Math.max(0, C.round2(v));
      var cell = U.$('.col-total', tr);
      if (cell) cell.textContent = U.money(C.lineTotal(S.lines[i].qty, S.lines[i].price, S.lines[i].discount));
      saveDraft(); updateTotals(); renderGrid();
    });

    /* لوحة الأصناف */
    U.$$('.tab', el).forEach(function (b) {
      b.addEventListener('click', function () {
        S.tab = b.dataset.tab;
        U.$$('.tab', el).forEach(function (x) { x.classList.toggle('active', x === b); });
        loadTab(el);
      });
    });
    U.$('#grid-q', el).addEventListener('input', U.debounce(function (e) {
      S.q = e.target.value;
      if (S.tab === 'home') renderGrid();
    }, 150));
    dom.gridBody.addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      var id = Number(tr.dataset.id);
      var item = root.App.items.filter(function (i) { return i.id === id; })[0];
      if (item) addItem(item);
    });

    renderLines();
    updateTotals();
    loadTab(el);
    setTimeout(function () { if (dom.itemSearch) dom.itemSearch.input.focus(); }, 60);
  }

  /* تبويبات لوحة الأصناف */
  function loadTab(el) {
    if (S.tab === 'home') { renderGrid(); return; }
    if (S.tab === 'returns') {
      dom.gridBody.innerHTML = '<tr><td colspan="5"><div class="table-empty">جارٍ التحميل…</div></td></tr>';
      root.API.call('invoices.list', { type: 'sale', from: U.todayISO(), to: U.todayISO(), limit: 60, with_lines: 1 }).then(function (res) {
        var seen = {}, list = [];
        res.invoices.forEach(function (inv) {
          (inv.lines || []).forEach(function (l) {
            if (seen[l.item_id]) { seen[l.item_id].qty += l.qty; return; }
            seen[l.item_id] = { id: l.item_id, name: l.name, price: l.price, code: l.code, qty: l.qty };
            list.push(seen[l.item_id]);
          });
        });
        if (!list.length) { dom.gridBody.innerHTML = '<tr><td colspan="5"><div class="table-empty">لا توجد مبيعات اليوم بعد</div></td></tr>'; return; }
        dom.gridBody.innerHTML = list.map(function (l, n) {
          return '<tr data-id="' + l.id + '"><td class="n">' + (n + 1) + '</td><td>' + U.esc(l.name) + '</td>' +
            '<td class="price">' + U.money(l.price) + '</td><td class="qty-in"><span>' + U.qty(l.qty) + '</span></td>' +
            '<td class="code">' + U.esc(l.code) + '</td></tr>';
        }).join('');
      }).catch(function (e) { dom.gridBody.innerHTML = '<tr><td colspan="5"><div class="table-empty">' + U.esc(e.message) + '</div></td></tr>'; });
      return;
    }
    /* الحركة اليومية */
    dom.gridBody.innerHTML = '<tr><td colspan="5"><div class="table-empty">جارٍ التحميل…</div></td></tr>';
    root.API.call('invoices.list', { from: U.todayISO(), to: U.todayISO(), limit: 60 }).then(function (res) {
      if (!res.invoices.length) { dom.gridBody.innerHTML = '<tr><td colspan="5"><div class="table-empty">لا توجد حركة اليوم</div></td></tr>'; return; }
      dom.gridBody.innerHTML = res.invoices.map(function (inv, n) {
        return '<tr data-inv="' + inv.id + '"><td class="n">' + (n + 1) + '</td>' +
          '<td>' + U.esc(Print.typeLabel(inv.type)) + ' ' + U.esc(inv.number) + '</td>' +
          '<td class="price">' + U.money(inv.total) + '</td>' +
          '<td class="qty-in">' + (inv.status === 'suspended' ? '<span style="background:#fff4e5;color:#a05a00">معلق</span>' : '') + '</td>' +
          '<td class="code">' + U.esc(String(inv.created_at).slice(11, 16)) + '</td></tr>';
      }).join('');
      dom.gridBody.onclick = function (e) {
        var tr = e.target.closest('tr[data-inv]');
        if (tr) root.Screens.invoiceView(Number(tr.dataset.inv));
      };
    }).catch(function (e) { dom.gridBody.innerHTML = '<tr><td colspan="5"><div class="table-empty">' + U.esc(e.message) + '</div></td></tr>'; });
  }

  /* ---------- نوافذ مساعدة ---------- */
  function newItemDialog(presetName, presetCode) {
    return new Promise(function (resolve) {
      var wh = root.App.warehouses.map(function (w) {
        return '<option value="' + w.id + '"' + (String(w.id) === String(root.App.settings.default_warehouse) ? ' selected' : '') + '>' + U.esc(w.name) + '</option>';
      }).join('');
      U.modal({
        title: 'إضافة صنف جديد',
        width: '560px',
        body: '<div class="form-grid">' +
          '<div class="field"><span>كود الصنف</span><div class="inline"><input type="text" id="ni-code" class="grow" value="' + U.esc(presetCode || '') + '" placeholder="اتركه فارغاً لتوليده"><button class="btn btn-outline btn-sm" id="ni-gen" type="button">انشاء كود</button></div></div>' +
          '<div class="field"><span>اسم الصنف</span><input type="text" id="ni-name" value="' + U.esc(presetName || '') + '"></div>' +
          '<div class="field"><span>سعر الشراء</span><input type="number" step="any" min="0" id="ni-cost"></div>' +
          '<div class="field"><span>نسبة الربح %</span><input type="number" step="any" min="0" id="ni-pct" value="50"></div>' +
          '<div class="field"><span>سعر البيع</span><input type="number" step="any" min="0" id="ni-sale"></div>' +
          '<div class="field"><span>العدد (رصيد أول المدة)</span><input type="number" step="any" min="0" id="ni-open" value="0"></div>' +
          '<div class="field"><span>المخزن</span><select id="ni-wh">' + wh + '</select></div>' +
          '<div class="field"><span>حد الطلب</span><input type="number" step="any" min="0" id="ni-reorder" value="0"></div>' +
          '</div>',
        buttons: [
          { label: 'إلغاء', cls: 'btn-outline', onClick: function () { resolve(null); } },
          {
            label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
              var payload = {
                code: api.body.querySelector('#ni-code').value.trim(),
                name: api.body.querySelector('#ni-name').value.trim(),
                cost_price: api.body.querySelector('#ni-cost').value,
                markup_pct: api.body.querySelector('#ni-pct').value,
                sale_price: api.body.querySelector('#ni-sale').value,
                opening_qty: api.body.querySelector('#ni-open').value,
                warehouse_id: api.body.querySelector('#ni-wh').value,
                reorder_level: api.body.querySelector('#ni-reorder').value
              };
              root.API.call('items.save', payload).then(function (res) {
                U.toast('تم حفظ الصنف', 'ok');
                api.close();
                root.App.reloadItems().then(function () { resolve(res.item); });
              }).catch(function (e) { U.toast(e.message, 'err'); });
              return false; /* النافذة تُغلق بعد النجاح */
            }
          }
        ],
        onMount: function (body, api) {
          var cost = body.querySelector('#ni-cost'), pct = body.querySelector('#ni-pct'), sale = body.querySelector('#ni-sale');
          var manual = false;
          sale.addEventListener('input', function () { manual = true; });
          function calc() { if (!manual) sale.value = C.priceFromMarkup(cost.value, pct.value); }
          cost.addEventListener('input', calc);
          pct.addEventListener('input', calc);
          body.querySelector('#ni-gen').addEventListener('click', function () {
            var n = Date.now().toString().slice(-6);
            body.querySelector('#ni-code').value = n;
          });
          setTimeout(function () { body.querySelector('#ni-name').focus(); }, 50);
        }
      });
    });
  }

  function newCustomerDialog(presetName) {
    return new Promise(function (resolve) {
      U.modal({
        title: 'عميل جديد',
        width: '480px',
        body: '<div class="form-grid">' +
          '<div class="field full"><span>اسم العميل</span><input type="text" id="nc-name" value="' + U.esc(presetName || '') + '"></div>' +
          '<div class="field"><span>الهاتف</span><input type="text" id="nc-phone" inputmode="tel"></div>' +
          '<div class="field"><span>رصيد سابق</span><input type="number" step="any" id="nc-bal" value="0"></div>' +
          '</div>',
        buttons: [
          { label: 'إلغاء', cls: 'btn-outline', onClick: function () { resolve(null); } },
          {
            label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
              root.API.call('customers.save', {
                name: api.body.querySelector('#nc-name').value.trim(),
                phone: api.body.querySelector('#nc-phone').value.trim(),
                opening_balance: api.body.querySelector('#nc-bal').value
              }).then(function (res) {
                U.toast('تم حفظ العميل', 'ok');
                api.close();
                root.App.reloadCustomers().then(function () { resolve({ id: res.customer.id, label: res.customer.name, raw: res.customer }); });
              }).catch(function (e) { U.toast(e.message, 'err'); });
              return false;
            }
          }
        ]
      });
    });
  }

  root.Screens = root.Screens || {};
  root.Screens.sale = render;
  root.Screens.saleNewItem = newItemDialog;
  root.Screens.saleNewCustomer = newCustomerDialog;
  root.Screens.saleState = S;
})(window);
