/* سندات القبض (من العملاء) ودفعات التجار (للموردين) */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;

  function render(el, params) {
    params = params || {};
    var kind = params.kind === 'supplier_payment' ? 'supplier_payment' : 'customer_receipt';
    var isSup = kind === 'supplier_payment';
    var title = isSup ? 'دفعات التجار' : 'سندات القبض';
    var partyLabel = isSup ? 'المورد' : 'العميل';
    var DK = 'kasir_voucher_' + kind;
    var draft = {};
    try { draft = JSON.parse(localStorage.getItem(DK) || '{}') || {}; } catch (e) { draft = {}; }
    var party = draft.party || null;

    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon(isSup ? 'dollar' : 'cash') + title + '</h2><span class="chip blue" id="v-count"></span></div>' +
      '<div class="card card-pad"><div class="form-grid">' +
      '<label class="field"><span>' + partyLabel + '</span><div id="v-party"></div></label>' +
      '<div class="field"><span>المبلغ</span><input type="number" step="any" min="0" id="v-amount" value="' + (draft.amount || '') + '"></div>' +
      '<div class="field"><span>طريقة الدفع</span><select id="v-method"><option value="cash">نقدي</option><option value="bank">تحويل بنكي</option></select></div>' +
      '<div class="field"><span>التاريخ</span><input type="date" id="v-date" value="' + (draft.date || U.todayISO()) + '"></div>' +
      '<div class="field full"><span>ملاحظات</span><input type="text" id="v-notes" value="' + U.esc(draft.notes || '') + '"></div>' +
      '</div><div class="inline" style="margin-top:12px"><span id="v-balance" class="chip"></span><span class="spacer"></span>' +
      '<button class="btn btn-green" id="v-save" type="button">' + root.icon('check') + 'حفظ السند</button></div></div>' +
      '<div class="card" style="margin-top:14px"><div class="table-wrap" style="border:0"><table class="table"><thead><tr>' +
      '<th>التاريخ</th><th>' + partyLabel + '</th><th class="num">المبلغ</th><th>الطريقة</th><th>ملاحظات</th><th></th></tr></thead><tbody id="v-rows"></tbody></table></div></div>';

    function saveDraft() {
      try {
        localStorage.setItem(DK, JSON.stringify({ party: party, amount: U.$('#v-amount', el).value, date: U.$('#v-date', el).value, notes: U.$('#v-notes', el).value }));
      } catch (e) { /* ignore */ }
    }
    function list() { return isSup ? root.App.suppliers : root.App.customers; }
    function showBalance() {
      var chip = U.$('#v-balance', el);
      if (!party) { chip.textContent = ''; return; }
      var cur = list().filter(function (x) { return x.id === party.id; })[0];
      var b = cur ? C.num(cur.balance) : 0;
      if (isSup) chip.textContent = b < 0 ? 'علينا له: ' + U.money(-b) : (b > 0 ? 'له عندنا (دفعنا زيادة): ' + U.money(b) : 'الحساب متساوي');
      else chip.textContent = b > 0 ? 'عليه: ' + U.money(b) : (b < 0 ? 'له عندنا: ' + U.money(-b) : 'الحساب متساوي');
    }

    var combo = U.combo({
      items: function () { return list().map(function (x) { return { id: x.id, label: x.name, sub: C.num(x.balance) ? U.money(x.balance) : '', search: x.phone || '', raw: x }; }); },
      placeholder: 'اختر ' + partyLabel,
      onNew: function (name) { return newParty(name); },
      onChange: function (it) { party = it && it.raw ? { id: it.raw.id, name: it.raw.name } : null; saveDraft(); showBalance(); }
    });
    U.$('#v-party', el).appendChild(combo);
    if (party) { combo.setValue({ id: party.id, label: party.name }); }

    function newParty(name) {
      return new Promise(function (resolve) {
        U.modal({
          title: isSup ? 'مورد جديد' : 'عميل جديد', width: '460px',
          body: '<div class="form-grid"><div class="field full"><span>الاسم</span><input type="text" id="np-name" value="' + U.esc(name || '') + '"></div>' +
            '<div class="field"><span>الهاتف</span><input type="text" id="np-phone" inputmode="tel"></div>' +
            '<div class="field"><span>رصيد سابق</span><input type="number" step="any" id="np-bal" value="0"></div></div>',
          buttons: [
            { label: 'إلغاء', cls: 'btn-outline', onClick: function () { resolve(null); } },
            {
              label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
                root.API.call(isSup ? 'suppliers.save' : 'customers.save', {
                  name: api.body.querySelector('#np-name').value.trim(),
                  phone: api.body.querySelector('#np-phone').value.trim(),
                  opening_balance: api.body.querySelector('#np-bal').value
                }).then(function (res) {
                  var rec = isSup ? res.supplier : res.customer;
                  U.toast('تم الحفظ', 'ok'); api.close();
                  (isSup ? root.App.reloadSuppliers() : root.App.reloadCustomers()).then(function () { resolve({ id: rec.id, label: rec.name, raw: rec }); });
                }).catch(function (e) { U.toast(e.message, 'err'); });
                return false;
              }
            }
          ]
        });
      });
    }

    ['#v-amount', '#v-date', '#v-notes'].forEach(function (s) { U.$(s, el).addEventListener('input', saveDraft); });
    U.$('#v-method', el).value = draft.method || 'cash';
    U.$('#v-method', el).addEventListener('change', function () { draft.method = this.value; });

    function load() {
      root.API.call('payments.list', { kind: kind }).then(function (res) {
        var rows = res.payments;
        U.$('#v-count', el).textContent = rows.length + ' سند';
        U.$('#v-rows', el).innerHTML = rows.length ? rows.map(function (p) {
          return '<tr><td>' + U.esc(String(p.pay_date).slice(0, 10)) + '</td><td>' + U.esc(p.party_name || '') + '</td>' +
            '<td class="num"><b>' + U.money(p.amount) + '</b></td><td>' + (p.method === 'bank' ? 'بنكي' : 'نقدي') + '</td>' +
            '<td>' + U.esc(p.notes || '') + '</td>' +
            '<td><button class="btn btn-outline btn-sm" data-del="' + p.id + '" type="button">' + root.icon('trash') + '</button></td></tr>';
        }).join('') : '<tr><td colspan="6"><div class="table-empty">لا توجد سندات</div></td></tr>';
      });
    }
    U.$('#v-rows', el).addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]'); if (!b) return;
      if (!root.App.isAdmin()) { U.toast('حذف السندات للمدير بس', 'err'); return; }
      U.confirm({ title: 'حذف السند', message: 'متأكد إنك عايز تحذف السند؟ رصيد الحساب هيتغيّر.', okLabel: 'حذف', danger: true }).then(function (ok) {
        if (!ok) return;
        root.API.call('payments.delete', { id: Number(b.dataset.del) }).then(function () {
          (isSup ? root.App.reloadSuppliers() : root.App.reloadCustomers()).then(function () { showBalance(); load(); });
          U.toast('تم الحذف', 'ok');
        });
      });
    });
    U.$('#v-save', el).addEventListener('click', function () {
      if (!party) { U.toast('اختر ' + partyLabel + ' أولاً', 'warn'); return; }
      var btn = this; btn.disabled = true;
      root.API.call('payments.save', {
        kind: kind, party_id: party.id, amount: U.$('#v-amount', el).value, method: U.$('#v-method', el).value,
        pay_date: U.$('#v-date', el).value, notes: U.$('#v-notes', el).value
      }).then(function () {
        U.toast('تم حفظ السند', 'ok', 2200);
        U.$('#v-amount', el).value = ''; U.$('#v-notes', el).value = ''; saveDraft();
        return (isSup ? root.App.reloadSuppliers() : root.App.reloadCustomers());
      }).then(function () { showBalance(); load(); })
        .catch(function (e) { U.toast(e.message, 'err', 5000); })
        .then(function () { btn.disabled = false; });
    });
    showBalance(); load();
  }

  root.Screens = root.Screens || {};
  root.Screens.vouchers = render;
})(window);
