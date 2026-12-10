/* بقية الشاشات: الفواتير، المعلقة، المصروفات، العملاء، التقارير، المستخدمون، الضبط، النسخ الاحتياطي */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;

  /* ============ قائمة الفواتير ============ */
  function invoicesScreen(el, params) {
    params = params || {};
    var st = { type: params.type || '', from: params.period === 'today' ? U.todayISO() : '', to: params.period === 'today' ? U.todayISO() : '', q: '' };
    var titles = { sale: 'فواتير البيع', sale_return: 'مرتجع بيع', purchase: 'فواتير الشراء', purchase_return: 'مرتجع شراء' };

    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('invoice') + U.esc(titles[st.type] || 'الفواتير') + '</h2>' +
      '<span class="chip" id="inv-count"></span><span class="spacer"></span>' +
      '<button class="btn btn-outline btn-sm" id="btn-today" type="button">اليوم</button>' +
      '<button class="btn btn-outline btn-sm" id="btn-all" type="button">الكل</button></div>' +
      '<div class="card"><div class="card-pad toolbar" style="border-bottom:1px solid var(--line)">' +
      '<div class="search-box">' + root.icon('search') + '<input type="search" id="iq" placeholder="رقم الفاتورة أو اسم العميل"></div>' +
      (st.type ? '' : '<select id="itype" style="max-width:180px"><option value="">كل الأنواع</option><option value="sale">بيع</option><option value="sale_return">مرتجع بيع</option></select>') +
      '<label class="check">من <input type="date" id="ifrom" style="width:150px"></label>' +
      '<label class="check">إلى <input type="date" id="ito" style="width:150px"></label>' +
      '</div>' +
      '<div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>الرقم</th><th>النوع</th><th>العميل</th><th class="num">الأصناف</th><th class="num">الإجمالي</th><th class="num">المدفوع</th>' +
      '<th>الدفع</th><th>التاريخ</th><th></th></tr></thead><tbody id="irows"></tbody></table></div></div>';

    var ifrom = U.$('#ifrom', el), ito = U.$('#ito', el);
    ifrom.value = st.from; ito.value = st.to;

    function load() {
      U.$('#irows', el).innerHTML = '<tr><td colspan="9"><div class="table-empty">جارٍ التحميل…</div></td></tr>';
      root.API.call('invoices.list', { type: st.type, from: st.from, to: st.to, q: st.q, limit: 300 }).then(function (res) {
        var list = res.invoices;
        U.$('#inv-count', el).textContent = list.length + ' فاتورة';
        if (!list.length) { U.$('#irows', el).innerHTML = '<tr><td colspan="9"><div class="table-empty">لا توجد فواتير</div></td></tr>'; return; }
        U.$('#irows', el).innerHTML = list.map(function (inv) {
          var b = U.badgeForType(inv.type);
          return '<tr data-id="' + inv.id + '">' +
            '<td><b>' + U.esc(inv.number) + '</b></td>' +
            '<td><span class="chip ' + b[1] + '">' + U.esc(b[0]) + '</span></td>' +
            '<td>' + U.esc(inv.customer_name || 'كاش') + '</td>' +
            '<td class="num">' + inv.lines_count + '</td>' +
            '<td class="num"><b>' + U.money(inv.total) + '</b></td>' +
            '<td class="num">' + U.money(inv.paid) + '</td>' +
            '<td>' + (inv.payment_type === 'credit' ? '<span class="chip orange">آجل</span>' : '<span class="chip green">كاش</span>') + '</td>' +
            '<td>' + U.esc(U.fmtDateTime(inv.created_at)) + '</td>' +
            '<td><div class="row-actions">' +
            '<button class="btn btn-outline btn-sm" data-act="view" title="عرض">' + root.icon('file') + '</button>' +
            '<button class="btn btn-outline btn-sm" data-act="thermal" title="طباعة حرارية">' + root.icon('print') + '</button>' +
            '<button class="btn btn-outline btn-sm" data-act="a4" title="طباعة A4">' + root.icon('clip') + '</button>' +
            '</div></td></tr>';
        }).join('');
      }).catch(function (e) { U.$('#irows', el).innerHTML = '<tr><td colspan="9"><div class="table-empty">' + U.esc(e.message) + '</div></td></tr>'; });
    }

    U.$('#iq', el).addEventListener('input', U.debounce(function (e) { st.q = e.target.value; load(); }, 250));
    ifrom.addEventListener('change', function () { st.from = ifrom.value; load(); });
    ito.addEventListener('change', function () { st.to = ito.value; load(); });
    var itype = U.$('#itype', el);
    if (itype) itype.addEventListener('change', function () { st.type = itype.value; load(); });
    U.$('#btn-today', el).addEventListener('click', function () {
      st.from = st.to = U.todayISO(); ifrom.value = ito.value = st.from; load();
    });
    U.$('#btn-all', el).addEventListener('click', function () {
      st.from = st.to = ''; ifrom.value = ito.value = ''; load();
    });
    U.$('#irows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = Number(btn.closest('tr').dataset.id);
      if (btn.dataset.act === 'view') invoiceView(id);
      else printInvoice(id, btn.dataset.act);
    });
    load();
  }

  function printInvoice(id, kind) {
    root.API.call('invoices.get', { id: id }).then(function (res) {
      if (!res.invoice) { U.toast('الفاتورة غير موجودة', 'err'); return; }
      if (kind === 'a4') root.Print.a4(res.invoice, root.App.settings);
      else root.Print.receipt(res.invoice, root.App.settings);
    }).catch(function (e) { U.toast(e.message, 'err'); });
  }

  function invoiceView(id) {
    root.API.call('invoices.get', { id: id }).then(function (res) {
      var inv = res.invoice;
      if (!inv) { U.toast('الفاتورة غير موجودة', 'err'); return; }
      var rows = (inv.lines || []).map(function (l, i) {
        return '<tr><td>' + (i + 1) + '</td><td class="wrap">' + U.esc(l.name) + '</td><td class="num">' + U.qty(l.qty) + '</td>' +
          '<td class="num">' + U.money(l.price) + '</td><td class="num">' + U.money(l.discount) + '</td><td class="num">' + U.money(l.total) + '</td></tr>';
      }).join('');
      var b = U.badgeForType(inv.type);
      U.modal({
        title: 'فاتورة ' + inv.number,
        width: '760px',
        body: '<div class="toolbar" style="margin-bottom:10px">' +
          '<span class="chip ' + b[1] + '">' + U.esc(b[0]) + '</span>' +
          '<span class="chip">' + U.esc(U.fmtDateTime(inv.created_at)) + '</span>' +
          '<span class="chip">' + (inv.payment_type === 'credit' ? 'آجل' : 'كاش') + '</span>' +
          (inv.status === 'suspended' ? '<span class="chip orange">معلقة</span>' : '') +
          '<span class="chip">العميل: ' + U.esc(inv.customer_name || 'كاش') + '</span></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>الصنف</th><th class="num">عدد</th><th class="num">سعر</th><th class="num">خصم</th><th class="num">إجمالي</th></tr></thead><tbody>' + rows + '</tbody>' +
          '<tfoot><tr><td colspan="5">الإجمالي</td><td class="num">' + U.money(inv.subtotal) + '</td></tr>' +
          (inv.discount ? '<tr><td colspan="5">خصم الفاتورة</td><td class="num">-' + U.money(inv.discount) + '</td></tr>' : '') +
          '<tr><td colspan="5">الصافي</td><td class="num">' + U.money(inv.total) + '</td></tr>' +
          (inv.payment_type === 'credit' ? '<tr><td colspan="5">المدفوع / المتبقي</td><td class="num">' + U.money(inv.paid) + ' / ' + U.money(inv.total - inv.paid) + '</td></tr>' : '') +
          '</tfoot></table></div>',
        buttons: [
          { label: 'إغلاق', cls: 'btn-outline' },
          { label: 'طباعة A4', cls: 'btn-outline', icon: 'clip', onClick: function () { root.Print.a4(inv, root.App.settings); } },
          { label: 'طباعة حرارية', cls: 'btn-primary', icon: 'print', onClick: function () { root.Print.receipt(inv, root.App.settings); } }
        ]
      });
    }).catch(function (e) { U.toast(e.message, 'err'); });
  }

  /* ============ الفواتير المعلقة ============ */
  function suspendedScreen(el) {
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('pause') + 'فواتير معلقة</h2><span class="spacer"></span>' +
      '<button class="btn btn-primary btn-sm" id="btn-new" type="button">' + root.icon('plus') + 'فاتورة جديدة</button></div>' +
      '<div class="card"><div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>الرقم</th><th>العميل</th><th class="num">الإجمالي</th><th>التاريخ</th><th></th></tr></thead><tbody id="srows"></tbody></table></div></div>';

    function load() {
      root.API.call('invoices.list', { status: 'suspended', limit: 200 }).then(function (res) {
        if (!res.invoices.length) {
          U.$('#srows', el).innerHTML = '<tr><td colspan="5"><div class="table-empty">لا توجد فواتير معلقة</div></td></tr>';
          return;
        }
        U.$('#srows', el).innerHTML = res.invoices.map(function (inv) {
          return '<tr data-id="' + inv.id + '"><td><b>' + U.esc(inv.number) + '</b></td>' +
            '<td>' + U.esc(inv.customer_name || 'كاش') + '</td>' +
            '<td class="num">' + U.money(inv.total) + '</td>' +
            '<td>' + U.esc(U.fmtDateTime(inv.created_at)) + '</td>' +
            '<td><div class="row-actions">' +
            '<button class="btn btn-primary btn-sm" data-act="resume">متابعة</button>' +
            '<button class="btn btn-outline btn-sm" data-act="view" title="عرض">' + root.icon('file') + '</button>' +
            '<button class="btn btn-danger btn-sm" data-act="del" title="حذف">' + root.icon('trash') + '</button>' +
            '</div></td></tr>';
        }).join('');
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }

    U.$('#btn-new', el).addEventListener('click', function () { root.App.go('sale'); });
    U.$('#srows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = Number(btn.closest('tr').dataset.id);
      if (btn.dataset.act === 'view') return invoiceView(id);
      if (btn.dataset.act === 'resume') {
        root.API.call('invoices.get', { id: id }).then(function (res) {
          var inv = res.invoice;
          var S = root.Screens.saleState;
          S.lines = (inv.lines || []).map(function (l) {
            return { item_id: l.item_id, code: l.code, name: l.name, qty: l.qty, price: l.price, discount: l.discount, cost_price: l.cost_price, warehouse_id: l.warehouse_id };
          });
          S.customer = inv.customer_id ? { id: inv.customer_id, name: inv.customer_name } : null;
          S.payment = inv.payment_type;
          S.paid = inv.paid;
          S.discount = inv.discount;
          S.type = inv.type;
          S.suspendedId = inv.id;
          S._loaded = true;
          root.App.go('sale');
          U.toast('تم استرجاع الفاتورة ' + inv.number, 'ok');
        }).catch(function (e2) { U.toast(e2.message, 'err'); });
        return;
      }
      if (btn.dataset.act === 'del') {
        if (!root.App.isAdmin()) { U.toast('حذف الفواتير للمدير بس', 'err'); return; }
        U.confirm({ title: 'حذف الفاتورة المعلقة', message: 'هتحذف الفاتورة المعلقة نهائياً؟', okLabel: 'حذف', danger: true }).then(function (ok) {
          if (!ok) return;
          root.API.call('invoices.delete', { id: id }).then(function () { U.toast('تم الحذف', 'ok'); load(); })
            .catch(function (e3) { U.toast(e3.message, 'err'); });
        });
      }
    });
    load();
  }

  /* ============ المصروفات ============ */
  function expensesScreen(el, params) {
    params = params || {};
    var st = { from: params.period === 'today' ? U.todayISO() : '', to: params.period === 'today' ? U.todayISO() : '', q: '' };
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('wallet') + 'المصروفات</h2><span class="chip" id="exp-total"></span>' +
      '<span class="spacer"></span><button class="btn btn-primary" id="btn-add" type="button">' + root.icon('plus') + 'مصروف جديد</button></div>' +
      '<div class="card"><div class="card-pad toolbar" style="border-bottom:1px solid var(--line)">' +
      '<div class="search-box">' + root.icon('search') + '<input type="search" id="eq" placeholder="بحث في المصروفات"></div>' +
      '<label class="check">من <input type="date" id="efrom" style="width:150px"></label>' +
      '<label class="check">إلى <input type="date" id="eto" style="width:150px"></label>' +
      '</div><div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>#</th><th>البيان</th><th>التصنيف</th><th class="num">المبلغ</th><th>التاريخ</th><th></th></tr></thead><tbody id="erows"></tbody></table></div></div>';

    var ef = U.$('#efrom', el), et = U.$('#eto', el);
    ef.value = st.from; et.value = st.to;

    function load() {
      root.API.call('expenses.list', st).then(function (res) {
        var list = res.expenses;
        var total = list.reduce(function (a, e) { return a + C.num(e.amount); }, 0);
        U.$('#exp-total', el).textContent = 'الإجمالي: ' + U.money(total);
        if (!list.length) { U.$('#erows', el).innerHTML = '<tr><td colspan="6"><div class="table-empty">لا توجد مصروفات</div></td></tr>'; return; }
        U.$('#erows', el).innerHTML = list.map(function (e, i) {
          return '<tr data-id="' + e.id + '"><td>' + (i + 1) + '</td><td class="wrap">' + U.esc(e.name) + '</td>' +
            '<td>' + U.esc(e.category || '') + '</td><td class="num">' + U.money(e.amount) + '</td>' +
            '<td>' + U.esc(U.fmtDate(e.exp_date)) + '</td>' +
            '<td><div class="row-actions"><button class="btn btn-outline btn-sm" data-act="edit">' + root.icon('edit') + '</button>' +
            '<button class="btn btn-danger btn-sm" data-act="del">' + root.icon('trash') + '</button></div></td></tr>';
        }).join('');
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }

    function dialog(exp) {
      U.modal({
        title: exp ? 'تعديل مصروف' : 'مصروف جديد',
        width: '520px',
        body: '<div class="form-grid">' +
          '<div class="field full"><span>البيان</span><input type="text" id="ex-name" value="' + U.esc(exp ? exp.name : '') + '"></div>' +
          '<div class="field"><span>المبلغ</span><input type="number" step="any" min="0" id="ex-amount" value="' + (exp ? exp.amount : '') + '"></div>' +
          '<div class="field"><span>التصنيف</span><input type="text" id="ex-cat" value="' + U.esc(exp ? exp.category || '' : '') + '" placeholder="إيجار / كهرباء / بضاعة…"></div>' +
          '<div class="field"><span>التاريخ</span><input type="date" id="ex-date" value="' + U.esc(exp ? U.fmtDate(exp.exp_date) : U.todayISO()) + '"></div>' +
          '<div class="field full"><span>ملاحظات</span><textarea id="ex-notes">' + U.esc(exp ? exp.notes || '' : '') + '</textarea></div>' +
          '</div>',
        buttons: [
          { label: 'إلغاء', cls: 'btn-outline' },
          {
            label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
              root.API.call('expenses.save', {
                id: exp ? exp.id : undefined,
                name: api.body.querySelector('#ex-name').value.trim(),
                amount: api.body.querySelector('#ex-amount').value,
                category: api.body.querySelector('#ex-cat').value.trim(),
                exp_date: api.body.querySelector('#ex-date').value,
                notes: api.body.querySelector('#ex-notes').value.trim()
              }).then(function () { U.toast('تم حفظ المصروف', 'ok'); api.close(); load(); })
                .catch(function (e) { U.toast(e.message, 'err'); });
              return false;
            }
          }
        ]
      });
    }

    U.$('#btn-add', el).addEventListener('click', function () { dialog(null); });
    U.$('#eq', el).addEventListener('input', U.debounce(function (e) { st.q = e.target.value; load(); }, 250));
    ef.addEventListener('change', function () { st.from = ef.value; load(); });
    et.addEventListener('change', function () { st.to = et.value; load(); });
    U.$('#erows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var tr = btn.closest('tr');
      var id = Number(tr.dataset.id);
      var exp = { id: id };
      if (btn.dataset.act === 'del') {
        if (!root.App.isAdmin()) { U.toast('حذف المصروفات للمدير بس', 'err'); return; }
        U.confirm({ title: 'حذف المصروف', message: 'تأكيد حذف المصروف؟', okLabel: 'حذف', danger: true }).then(function (ok) {
          if (!ok) return;
          root.API.call('expenses.delete', { id: id }).then(function () { U.toast('تم الحذف', 'ok'); load(); })
            .catch(function (e2) { U.toast(e2.message, 'err'); });
        });
        return;
      }
      root.API.call('expenses.list', { from: '', to: '' }).then(function (res) {
        var full = res.expenses.filter(function (x) { return x.id === id; })[0];
        if (full) dialog(full);
      });
    });
    load();
  }

  /* ============ العملاء ============ */
  function customersScreen(el) {
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('users') + 'ادارة العملاء</h2><span class="chip" id="c-count"></span>' +
      '<span class="spacer"></span><button class="btn btn-primary" id="btn-add" type="button">' + root.icon('plus') + 'عميل جديد</button></div>' +
      '<div class="card"><div class="card-pad toolbar" style="border-bottom:1px solid var(--line)">' +
      '<div class="search-box">' + root.icon('search') + '<input type="search" id="cq" placeholder="بحث بالاسم أو الهاتف"></div></div>' +
      '<div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>#</th><th>الاسم</th><th>الهاتف</th><th>العنوان</th><th class="num">الرصيد</th><th></th></tr></thead><tbody id="crows"></tbody></table></div></div>';

    var all = [];
    function load() {
      root.API.call('customers.list', {}).then(function (res) {
        all = res.customers;
        root.App.customers = all;
        render();
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }
    function render() {
      var q = (U.$('#cq', el).value || '').toLowerCase();
      var list = all.filter(function (c) { return !q || (c.name + ' ' + (c.phone || '')).toLowerCase().indexOf(q) >= 0; });
      U.$('#c-count', el).textContent = list.length + ' عميل';
      if (!list.length) { U.$('#crows', el).innerHTML = '<tr><td colspan="6"><div class="table-empty">لا يوجد عملاء</div></td></tr>'; return; }
      U.$('#crows', el).innerHTML = list.map(function (c, i) {
        return '<tr data-id="' + c.id + '"><td>' + (i + 1) + '</td><td class="wrap">' + U.esc(c.name) + '</td>' +
          '<td>' + U.esc(c.phone || '') + '</td><td class="wrap">' + U.esc(c.address || '') + '</td>' +
          '<td class="num">' + (C.num(c.balance) > 0 ? '<span class="chip red">' + U.money(c.balance) + '</span>' :
            (C.num(c.balance) < 0 ? '<span class="chip green">' + U.money(c.balance) + '</span>' : U.money(0))) + '</td>' +
          '<td><div class="row-actions"><button class="btn btn-outline btn-sm" data-act="edit">' + root.icon('edit') + '</button></div></td></tr>';
      }).join('');
    }
    function dialog(c) {
      U.modal({
        title: c ? 'تعديل عميل' : 'عميل جديد',
        width: '520px',
        body: '<div class="form-grid">' +
          '<div class="field full"><span>الاسم</span><input type="text" id="cu-name" value="' + U.esc(c ? c.name : '') + '"></div>' +
          '<div class="field"><span>الهاتف</span><input type="text" id="cu-phone" inputmode="tel" value="' + U.esc(c ? c.phone || '' : '') + '"></div>' +
          '<div class="field"><span>رصيد سابق</span><input type="number" step="any" id="cu-bal" value="' + (c ? c.opening_balance : 0) + '"></div>' +
          '<div class="field full"><span>العنوان</span><input type="text" id="cu-addr" value="' + U.esc(c ? c.address || '' : '') + '"></div>' +
          '<div class="field full"><span>ملاحظات</span><textarea id="cu-notes">' + U.esc(c ? c.notes || '' : '') + '</textarea></div>' +
          '</div>',
        buttons: [
          { label: 'إلغاء', cls: 'btn-outline' },
          {
            label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
              root.API.call('customers.save', {
                id: c ? c.id : undefined,
                name: api.body.querySelector('#cu-name').value.trim(),
                phone: api.body.querySelector('#cu-phone').value.trim(),
                address: api.body.querySelector('#cu-addr').value.trim(),
                opening_balance: api.body.querySelector('#cu-bal').value,
                notes: api.body.querySelector('#cu-notes').value.trim()
              }).then(function () { U.toast('تم الحفظ', 'ok'); api.close(); load(); })
                .catch(function (e) { U.toast(e.message, 'err'); });
              return false;
            }
          }
        ]
      });
    }
    U.$('#btn-add', el).addEventListener('click', function () { dialog(null); });
    U.$('#cq', el).addEventListener('input', U.debounce(render, 150));
    U.$('#crows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = Number(btn.closest('tr').dataset.id);
      dialog(all.filter(function (x) { return x.id === id; })[0]);
    });
    load();
  }

  /* ============ التقارير ============ */
  function reportsScreen(el, params) {
    params = params || {};
    var st = { from: params.from || U.todayISO(), to: params.to || U.todayISO() };
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('chart') + 'تقارير الأداء</h2><span class="spacer"></span>' +
      '<button class="btn btn-outline btn-sm" data-range="today">اليوم</button>' +
      '<button class="btn btn-outline btn-sm" data-range="week">آخر 7 أيام</button>' +
      '<button class="btn btn-outline btn-sm" data-range="month">هذا الشهر</button></div>' +
      '<div class="card card-pad" style="margin-bottom:12px"><div class="toolbar">' +
      '<label class="check">من <input type="date" id="rfrom" style="width:150px"></label>' +
      '<label class="check">إلى <input type="date" id="rto" style="width:150px"></label>' +
      '<button class="btn btn-primary btn-sm" id="btn-run" type="button">عرض</button>' +
      '<span class="muted small" id="rrange"></span></div></div>' +
      '<div class="stats" id="stats"></div>' +
      '<div class="grid-2">' +
      '<div class="card card-pad"><h3 class="section-title">' + root.icon('calendar') + 'الحركة اليومية</h3><div class="table-wrap"><table class="table"><thead><tr>' +
      '<th>اليوم</th><th class="num">فواتير</th><th class="num">مبيعات</th><th class="num">مرتجعات</th><th class="num">صافي</th></tr></thead><tbody id="daily"></tbody></table></div></div>' +
      '<div class="card card-pad"><h3 class="section-title">' + root.icon('box') + 'أعلى الأصناف مبيعاً</h3><div class="table-wrap"><table class="table"><thead><tr>' +
      '<th>الصنف</th><th class="num">الكمية</th><th class="num">القيمة</th></tr></thead><tbody id="top"></tbody></table></div></div>' +
      '</div>' +
      '<div class="card card-pad" style="margin-top:12px"><h3 class="section-title">' + root.icon('wallet') + 'المصروفات بالتصنيف</h3>' +
      '<div class="table-wrap"><table class="table"><thead><tr><th>التصنيف</th><th class="num">المبلغ</th></tr></thead><tbody id="cats"></tbody></table></div></div>';

    var rf = U.$('#rfrom', el), rt = U.$('#rto', el);
    rf.value = st.from; rt.value = st.to;

    function stat(k, v, cls) {
      return '<div class="stat ' + (cls || '') + '"><div class="k">' + U.esc(k) + '</div><div class="v">' + v + '</div></div>';
    }

    function load() {
      U.$('#rrange', el).textContent = 'من ' + st.from + ' إلى ' + st.to;
      root.API.call('reports.summary', st).then(function (res) {
        var r = res.report;
        U.$('#stats', el).innerHTML =
          stat('إجمالي المبيعات', U.money(r.sales.total), 'green') +
          stat('عدد فواتير البيع', r.sales.count, '') +
          stat('المرتجعات', U.money(r.sale_returns.total), 'red') +
          stat('صافي المبيعات', U.money(r.net_sales), 'blue') +
          stat('المصروفات', U.money(r.expenses.total), 'red') +
          stat('الربح التقديري', U.money(r.profit), 'green') +
          stat('كاش محصّل', U.money(r.cash_in), '') +
          stat('آجل (مستحق)', U.money(r.credit_total), '');
        U.$('#daily', el).innerHTML = r.daily.length ? r.daily.map(function (d) {
          return '<tr><td>' + U.esc(d.day) + '</td><td class="num">' + d.invoices + '</td>' +
            '<td class="num">' + U.money(d.sales) + '</td><td class="num">' + U.money(d.returns) + '</td>' +
            '<td class="num"><b>' + U.money(d.sales - d.returns) + '</b></td></tr>';
        }).join('') : '<tr><td colspan="5"><div class="table-empty">لا حركة في الفترة</div></td></tr>';
        U.$('#top', el).innerHTML = r.top_items.length ? r.top_items.map(function (t) {
          return '<tr><td class="wrap">' + U.esc(t.name) + '</td><td class="num">' + U.qty(t.qty) + '</td><td class="num">' + U.money(t.total) + '</td></tr>';
        }).join('') : '<tr><td colspan="3"><div class="table-empty">لا مبيعات</div></td></tr>';
        U.$('#cats', el).innerHTML = r.expenses_by_category.length ? r.expenses_by_category.map(function (c) {
          return '<tr><td>' + U.esc(c.category) + '</td><td class="num">' + U.money(c.total) + '</td></tr>';
        }).join('') : '<tr><td colspan="2"><div class="table-empty">لا مصروفات</div></td></tr>';
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }

    U.$('#btn-run', el).addEventListener('click', function () { st.from = rf.value; st.to = rt.value; load(); });
    U.$$('[data-range]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var d = new Date();
        if (b.dataset.range === 'today') st = { from: U.todayISO(), to: U.todayISO() };
        if (b.dataset.range === 'week') {
          var w = new Date(d.getTime() - 6 * 86400000);
          st = { from: w.getFullYear() + '-' + U.pad(w.getMonth() + 1) + '-' + U.pad(w.getDate()), to: U.todayISO() };
        }
        if (b.dataset.range === 'month') st = { from: U.todayISO().slice(0, 8) + '01', to: U.todayISO() };
        rf.value = st.from; rt.value = st.to;
        load();
      });
    });
    load();
  }

  /* ============ المستخدمون ============ */
  function usersScreen(el) {
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('user') + 'المستخدمون</h2><span class="spacer"></span>' +
      '<button class="btn btn-primary" id="btn-add" type="button">' + root.icon('plus') + 'مستخدم جديد</button></div>' +
      '<div class="card"><div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>#</th><th>اسم المستخدم</th><th>الاسم</th><th>الصلاحية</th><th>الحالة</th><th></th></tr></thead><tbody id="urows"></tbody></table></div></div>';

    var users = [];
    function load() {
      root.API.call('users.list', {}).then(function (res) {
        users = res.users;
        U.$('#urows', el).innerHTML = users.map(function (u, i) {
          return '<tr data-id="' + u.id + '"><td>' + (i + 1) + '</td><td>' + U.esc(u.username) + '</td>' +
            '<td>' + U.esc(u.name) + '</td><td>' + (u.role === 'admin' ? 'مدير' : 'كاشير') + '</td>' +
            '<td>' + (u.active ? '<span class="chip green">مفعل</span>' : '<span class="chip red">موقوف</span>') + '</td>' +
            '<td><div class="row-actions"><button class="btn btn-outline btn-sm" data-act="edit">' + root.icon('edit') + '</button></div></td></tr>';
        }).join('');
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }
    function dialog(u) {
      U.modal({
        title: u ? 'تعديل مستخدم' : 'مستخدم جديد',
        width: '480px',
        body: '<div class="form-grid">' +
          '<div class="field"><span>اسم المستخدم</span><input type="text" id="us-name" value="' + U.esc(u ? u.username : '') + '"></div>' +
          '<div class="field"><span>الاسم الظاهر</span><input type="text" id="us-full" value="' + U.esc(u ? u.name : '') + '"></div>' +
          '<div class="field"><span>' + (u ? 'رقم سري جديد (اختياري)' : 'الرقم السري') + '</span><input type="password" id="us-pass" autocomplete="new-password"></div>' +
          '<div class="field"><span>الصلاحية</span><select id="us-role"><option value="cashier"' + (u && u.role === 'cashier' ? ' selected' : '') + '>كاشير</option>' +
          '<option value="admin"' + (u && u.role === 'admin' ? ' selected' : '') + '>مدير</option></select></div>' +
          (u ? '<div class="field full"><label class="check"><input type="checkbox" id="us-active"' + (u.active ? ' checked' : '') + '> الحساب مفعل</label></div>' : '') +
          '</div>',
        buttons: [
          { label: 'إلغاء', cls: 'btn-outline' },
          {
            label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
              var payload = {
                id: u ? u.id : undefined,
                username: api.body.querySelector('#us-name').value.trim(),
                name: api.body.querySelector('#us-full').value.trim(),
                password: api.body.querySelector('#us-pass').value,
                role: api.body.querySelector('#us-role').value
              };
              if (u) payload.active = api.body.querySelector('#us-active').checked ? 1 : 0;
              root.API.call('users.save', payload).then(function () { U.toast('تم الحفظ', 'ok'); api.close(); load(); })
                .catch(function (e) { U.toast(e.message, 'err'); });
              return false;
            }
          }
        ]
      });
    }
    U.$('#btn-add', el).addEventListener('click', function () { dialog(null); });
    U.$('#urows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = Number(btn.closest('tr').dataset.id);
      dialog(users.filter(function (x) { return x.id === id; })[0]);
    });
    load();
  }

  /* ============ ضبط الفاتورة ============ */
  function settingsScreen(el) {
    var s = root.App.settings;
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('settings') + 'ضبط الفاتورة</h2></div>' +
      '<div class="card card-pad" style="max-width:760px">' +
      '<div class="form-grid">' +
      '<div class="field full"><span>اسم المحل (يظهر في الفاتورة)</span><input type="text" id="s-shop" value="' + U.esc(s.shop_name || '') + '"></div>' +
      '<div class="field"><span>الهاتف</span><input type="text" id="s-phone" value="' + U.esc(s.shop_phone || '') + '"></div>' +
      '<div class="field"><span>العملة</span><input type="text" id="s-cur" value="' + U.esc(s.currency || 'ج.م') + '"></div>' +
      '<div class="field full"><span>العنوان</span><input type="text" id="s-addr" value="' + U.esc(s.shop_address || '') + '"></div>' +
      '<div class="field full"><span>نص أسفل الفاتورة</span><input type="text" id="s-foot" value="' + U.esc(s.invoice_footer || '') + '"></div>' +
      '<div class="field"><span>عرض الفاتورة الحرارية</span><select id="s-therm"><option value="80"' + (s.thermal_width === '80' ? ' selected' : '') + '>80 مم</option>' +
      '<option value="58"' + (s.thermal_width === '58' ? ' selected' : '') + '>58 مم</option></select></div>' +
      '<div class="field"><span>المخزن الافتراضي</span><select id="s-wh">' + root.App.warehouses.map(function (w) {
        return '<option value="' + w.id + '"' + (String(w.id) === String(s.default_warehouse) ? ' selected' : '') + '>' + U.esc(w.name) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field full"><label class="check"><input type="checkbox" id="s-autoprint"' + (s.auto_print === '1' ? ' checked' : '') + '> الطباعة مفعلة افتراضياً بعد كل فاتورة</label></div>' +
      '</div>' +
      '<div class="toolbar" style="margin-top:14px"><button class="btn btn-primary" id="s-save" type="button">' + root.icon('save') + 'حفظ الإعدادات</button></div>' +
      '</div>' +
      '<div class="card card-pad" style="max-width:760px;margin-top:12px"><h3 class="section-title">' + root.icon('camera') + 'فتح البرنامج من الموبايل (وكاميرا الباركود)</h3>' +
      '<p class="muted small" id="net-info">جارٍ معرفة عنوان الجهاز…</p></div>';

    /* روابط الشبكة: الكاميرا محتاجة https أو localhost */
    root.API.call('net', {}).then(function (res) {
      var box = U.$('#net-info', el);
      if (!box) return;
      if (root.API.mode === 'demo') { box.textContent = 'النسخة التجريبية على الإنترنت — الكاميرا بتشتغل عليها عادي.'; return; }
      var ips = (res.lan || []);
      if (!ips.length) { box.textContent = 'الجهاز مش متوصل بشبكة محلية.'; return; }
      var secure = res.https ? ips.map(function (ip) { return 'https://' + ip + ':' + res.https; }) : [];
      var plain = ips.map(function (ip) { return 'http://' + ip + ':' + res.http; });
      box.innerHTML = (secure.length
        ? 'من الموبايل (كاميرا الباركود شغالة): <b dir="ltr">' + U.esc(secure.join(' — ')) + '</b><br><span class="muted">أول مرة هيطلع تحذير شهادة: اضغط «متقدم» ثم «متابعة».</span><br>'
        : '<span class="chip orange">نسخة https مش متاحة على الجهاز ده</span><br>') +
        'بدون كاميرا (نفس الشبكة): <b dir="ltr">' + U.esc(plain.join(' — ')) + '</b>';
    }).catch(function () { /* ignore */ });

    U.$('#s-save', el).addEventListener('click', function () {
      var vals = {
        shop_name: U.$('#s-shop', el).value.trim(),
        shop_phone: U.$('#s-phone', el).value.trim(),
        shop_address: U.$('#s-addr', el).value.trim(),
        invoice_footer: U.$('#s-foot', el).value.trim(),
        currency: U.$('#s-cur', el).value.trim() || 'ج.م',
        thermal_width: U.$('#s-therm', el).value,
        default_warehouse: U.$('#s-wh', el).value,
        auto_print: U.$('#s-autoprint', el).checked ? '1' : '0'
      };
      root.API.call('settings.save', { settings: vals }).then(function (res) {
        root.App.settings = res.settings;
        root.Screens.saleState.printOn = res.settings.auto_print === '1';
        U.toast('تم حفظ الإعدادات', 'ok');
      }).catch(function (e) { U.toast(e.message, 'err'); });
    });
  }

  /* ============ النسخة الاحتياطية ============ */
  function sizeText(b) {
    b = Number(b) || 0;
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' ميجا';
    return Math.max(1, Math.round(b / 1024)) + ' كيلو';
  }

  function whenText(at) { return String(at || '').replace('T', ' ').slice(0, 16); }

  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  /* تاريخ مقروء بالعربي: 2026-12-10 → 10 ديسمبر 2026 */
  function dateWords(name) {
    var m = String(name || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(name || '');
    return Number(m[3]) + ' ' + MONTHS_AR[Number(m[2]) - 1] + ' ' + m[1];
  }

  function backupScreen(el) {
    var isDemo = root.API.mode === 'demo';
    var picked = null;

    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('download') + 'نسخة احتياطية</h2></div>' +
      '<div class="card card-pad" style="max-width:820px">' +
      '<p style="margin-top:0">' + (isDemo
        ? 'أنت في النسخة التجريبية، والبيانات محفوظة داخل هذا المتصفح فقط. التنزيل هنا يطلع ملف <b>JSON</b> بكل بياناتك، وتقدر ترجّعه من نفس الشاشة.'
        : 'كل بيانات المحل في ملف قاعدة بيانات واحد على هذا الجهاز. البرنامج بيعمل نسخة لوحده كل يوم، وتقدر تنزّل نسخة بضغطة، وترجّع أي نسخة من جوه البرنامج.') + '</p>' +
      '<div class="toolbar" style="margin:14px 0 0">' +
      '<button class="btn btn-primary" id="btn-backup" type="button">' + root.icon('download') + 'تنزيل نسخة احتياطية الآن</button>' +
      '<span class="muted small" id="backup-note"></span></div>' +
      '</div>' +
      '<div class="card card-pad" id="auto-card" style="max-width:820px;margin-top:14px"></div>' +
      '<div class="card card-pad" style="max-width:820px;margin-top:14px">' +
      '<div class="section-title">' + root.icon('upload') + 'استرجاع من ملف</div>' +
      '<p class="muted small" style="margin:6px 0 12px;line-height:1.9">اختار ملف نسخة احتياطية' + (isDemo ? ' (JSON)' : ' (.db)') +
      '، والبرنامج هياخد نسخة من بياناتك الحالية الأول وبعدها يرجّع الملف. أي حاجة اتسجلت بعد تاريخ النسخة دي هتتشال.</p>' +
      '<input type="file" id="restore-file" accept="' + (isDemo ? '.json,application/json' : '.db,application/octet-stream') + '" hidden>' +
      '<div class="toolbar">' +
      '<button class="btn btn-outline" id="btn-pick" type="button">' + root.icon('upload') + 'اختار ملف</button>' +
      '<span class="muted small" id="pick-note">مفيش ملف مختار</span>' +
      '<button class="btn btn-primary" id="btn-restore" type="button" disabled>' + root.icon('refresh2') + 'استرجاع</button>' +
      '</div></div>';

    U.$('#btn-backup', el).addEventListener('click', function () {
      var btn = U.$('#btn-backup', el);
      btn.disabled = true;
      root.API.backup().then(function () {
        U.toast('تم تنزيل النسخة الاحتياطية', 'ok', 4000);
        U.$('#backup-note', el).textContent = 'آخر نسخة نزّلتها: ' + U.nowLocal().replace('T', ' ').slice(0, 16);
      }).catch(function (e) { U.toast(e.message, 'err'); })
        .then(function () { btn.disabled = false; });
    });

    /* النسخ التلقائية */
    function renderAuto(st) {
      var card = U.$('#auto-card', el);
      if (!card) return;
      if (isDemo) {
        card.innerHTML = '<div class="section-title">' + root.icon('clock') + 'نسخة تلقائية كل يوم</div>' +
          '<p class="muted small" style="margin:0;line-height:1.9">النسخة التلقائية اليومية بتشتغل في نسخة البرنامج اللي على الجهاز. هنا في النسخة التجريبية نزّل نسخة بضغطة من فوق، وارجّعها من تحت في أي وقت.</p>';
        return;
      }
      var rows = (st.auto || []).map(function (f) {
        var label = dateWords(f.name);
        return '<tr><td>' + U.esc(label) + '</td><td class="num">' + sizeText(f.size) + '</td><td>' + U.esc(whenText(f.at)) + '</td>' +
          '<td><button class="btn btn-outline btn-sm" type="button" data-file="' + U.esc(f.name) + '">' + root.icon('refresh2') + ' استرجاع</button></td></tr>';
      }).join('');
      card.innerHTML = '<div class="section-title">' + root.icon('clock') + 'نسخة تلقائية كل يوم</div>' +
        '<p class="muted small" style="margin:6px 0 10px;line-height:1.9">البرنامج بيعمل نسخة لوحده كل يوم وبيحفظ آخر ' + (st.keep || 7) + ' نسخ، من غير أي خطوة منك.</p>' +
        (rows
          ? '<div class="table-wrap"><table class="table"><thead><tr><th>التاريخ</th><th>الحجم</th><th>وقت النسخة</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="table-empty">لسه مفيش نسخ تلقائية. أول نسخة بتتعمل مع تشغيل البرنامج.</div>') +
        '<p class="muted small" style="margin:10px 0 0">مكان النسخ: <span dir="ltr">' + U.esc(st.dir || '') + '</span></p>';
    }

    function loadAuto() {
      if (isDemo) { renderAuto({ demo: true }); return; }
      root.API.backupStatus().then(renderAuto).catch(function () {
        renderAuto({ auto: [], keep: 7, dir: '' });
      });
    }
    loadAuto();

    /* الاسترجاع */
    function afterRestore(r) {
      var c = (r && r.counts) || {};
      U.toast('تم الاسترجاع: ' + (c.items !== undefined ? (c.items + ' صنف و' + (c.invoices || 0) + ' فاتورة') : 'تمام'), 'ok', 5000);
      U.toast('سجّل الدخول من جديد', 'ok', 5000);
      setTimeout(function () { root.API.setToken(''); location.reload(); }, 1600);
    }

    function confirmRestore(what, run) {
      U.confirm({
        title: 'استرجاع البيانات',
        message: 'هيتم استبدال كل البيانات الحالية بـ' + what + '. البرنامج هياخد نسخة أمان من البيانات الحالية الأول، بس أي فاتورة أو صنف اتسجل بعد تاريخ النسخة هيتشال.',
        okLabel: 'استرجاع', danger: true
      }).then(function (ok) {
        if (!ok) return;
        var btn = U.$('#btn-restore', el);
        if (btn) btn.disabled = true;
        run().then(afterRestore).catch(function (e) {
          U.toast(e.message, 'err', 6000);
          if (btn) btn.disabled = false;
        });
      });
    }

    U.$('#btn-pick', el).addEventListener('click', function () { U.$('#restore-file', el).click(); });

    U.$('#restore-file', el).addEventListener('change', function (e) {
      picked = (e.target.files || [])[0] || null;
      U.$('#pick-note', el).textContent = picked ? (picked.name + ' — ' + sizeText(picked.size)) : 'مفيش ملف مختار';
      U.$('#btn-restore', el).disabled = !picked;
    });

    U.$('#btn-restore', el).addEventListener('click', function () {
      if (!picked) return;
      confirmRestore('الملف «' + picked.name + '»', function () { return root.API.restoreUpload(picked); });
    });

    U.$('#auto-card', el).addEventListener('click', function (e) {
      var b = e.target.closest('[data-file]');
      if (!b) return;
      var name = b.dataset.file;
      confirmRestore('نسخة يوم ' + dateWords(name), function () { return root.API.restoreBackup(name); });
    });
  }

  /* ============ صفحة «قريب» ============ */
  function soonScreen(el, params) {
    el.innerHTML = '<div class="card soon"><div class="soon-ico">' + root.icon('grid') + '</div>' +
      '<h2>' + U.esc((params && params.title) || 'قريب') + '</h2>' +
      '<p>الشاشة دي جاية في المرحلة الجاية. كل اللي في المرحلة الحالية شغال بالكامل: الأصناف، فاتورة البيع، الباركود، الطباعة، الفواتير المعلقة، المصروفات والعملاء.</p>' +
      '<button class="btn btn-primary" type="button" onclick="App.go(\'sale\')">رجوع لشاشة البيع</button></div>';
  }

  root.Screens = root.Screens || {};
  root.Screens.invoices = invoicesScreen;
  root.Screens.invoiceView = invoiceView;
  root.Screens.suspended = suspendedScreen;
  root.Screens.expenses = expensesScreen;
  root.Screens.customers = customersScreen;
  root.Screens.reports = reportsScreen;
  root.Screens.users = usersScreen;
  root.Screens.settings = settingsScreen;
  root.Screens.backup = backupScreen;
  root.Screens.soon = soonScreen;
})(window);
