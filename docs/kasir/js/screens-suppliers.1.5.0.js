/* التجار والموردين — قايمة، إضافة/تعديل، كشف حساب */
(function (root) {
  'use strict';
  var U = root.U, C = root.Calc;

  function suppliersScreen(el) {
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('truck') + 'التجار والموردين</h2><span class="chip" id="s-count"></span>' +
      '<span class="spacer"></span><button class="btn btn-primary" id="btn-add" type="button">' + root.icon('plus') + 'مورد جديد</button></div>' +
      '<div class="card"><div class="card-pad toolbar" style="border-bottom:1px solid var(--line)">' +
      '<div class="search-box">' + root.icon('search') + '<input type="search" id="sq" placeholder="بحث بالاسم أو الهاتف"></div></div>' +
      '<div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>#</th><th>الاسم</th><th>الهاتف</th><th class="num">رصيد الحساب</th><th></th></tr></thead><tbody id="srows"></tbody></table></div></div>';

    var all = [];
    function load() {
      root.API.call('suppliers.list', {}).then(function (res) { all = res.suppliers; root.App.suppliers = all; render(); })
        .catch(function (e) { U.toast(e.message, 'err'); });
    }
    function balChip(b) {
      b = C.round2(b);
      if (!b) return U.money(0);
      if (b < 0) return '<span class="chip red">علينا له ' + U.money(-b) + '</span>';
      return '<span class="chip green">لينا عنده ' + U.money(b) + '</span>';
    }
    function render() {
      var q = (U.$('#sq', el).value || '').toLowerCase();
      var list = all.filter(function (s) { return !q || (s.name + ' ' + (s.phone || '')).toLowerCase().indexOf(q) >= 0; });
      U.$('#s-count', el).textContent = list.length + ' مورد';
      U.$('#srows', el).innerHTML = list.length ? list.map(function (s, i) {
        return '<tr data-id="' + s.id + '"><td>' + (i + 1) + '</td><td class="wrap">' + U.esc(s.name) + '</td>' +
          '<td>' + U.esc(s.phone || '') + '</td><td class="num">' + balChip(s.balance) + '</td>' +
          '<td><div class="row-actions">' +
          '<button class="btn btn-outline btn-sm" data-act="statement">' + root.icon('file') + 'كشف حساب</button>' +
          '<button class="btn btn-outline btn-sm" data-act="edit">' + root.icon('edit') + '</button></div></td></tr>';
      }).join('') : '<tr><td colspan="5"><div class="table-empty">لا يوجد موردين</div></td></tr>';
    }
    function dialog(s) {
      U.modal({
        title: s ? 'تعديل مورد' : 'مورد جديد', width: '520px',
        body: '<div class="form-grid">' +
          '<div class="field full"><span>الاسم</span><input type="text" id="su-name" value="' + U.esc(s ? s.name : '') + '"></div>' +
          '<div class="field"><span>الهاتف</span><input type="text" id="su-phone" inputmode="tel" value="' + U.esc(s ? s.phone || '' : '') + '"></div>' +
          '<div class="field"><span>رصيد سابق (علينا له)</span><input type="number" step="any" id="su-bal" value="' + (s ? -C.num(s.opening_balance) : 0) + '"></div>' +
          '<div class="field full"><span>العنوان</span><input type="text" id="su-addr" value="' + U.esc(s ? s.address || '' : '') + '"></div>' +
          '<div class="field full"><span>ملاحظات</span><textarea id="su-notes">' + U.esc(s ? s.notes || '' : '') + '</textarea></div></div>',
        buttons: [
          { label: 'إلغاء', cls: 'btn-outline' },
          {
            label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
              root.API.call('suppliers.save', {
                id: s ? s.id : undefined,
                name: api.body.querySelector('#su-name').value.trim(),
                phone: api.body.querySelector('#su-phone').value.trim(),
                address: api.body.querySelector('#su-addr').value.trim(),
                opening_balance: -C.round2(api.body.querySelector('#su-bal').value),
                notes: api.body.querySelector('#su-notes').value.trim()
              }).then(function () { U.toast('تم الحفظ', 'ok'); api.close(); load(); })
                .catch(function (e) { U.toast(e.message, 'err'); });
              return false;
            }
          }
        ]
      });
    }
    /* كشف حساب: فواتير الشراء والمرتجعات والدفعات بالترتيب */
    function statement(s) {
      Promise.all([
        root.API.call('invoices.list', { type: 'purchase', q: s.name, limit: 200 }),
        root.API.call('invoices.list', { type: 'purchase_return', q: s.name, limit: 200 }),
        root.API.call('payments.list', { kind: 'supplier_payment', party_id: s.id })
      ]).then(function (r) {
        var rows = [];
        r[0].invoices.forEach(function (i) { if (i.customer_name === s.name) rows.push({ d: i.created_at, t: 'فاتورة شراء ' + i.number, dr: i.total, cr: 0 }); });
        r[1].invoices.forEach(function (i) { if (i.customer_name === s.name) rows.push({ d: i.created_at, t: 'مرتجع شراء ' + i.number, dr: 0, cr: i.total }); });
        r[2].payments.forEach(function (p) { rows.push({ d: p.pay_date, t: 'دفعة' + (p.method === 'bank' ? ' (بنكي)' : ' (نقدي)'), dr: 0, cr: p.amount }); });
        rows.sort(function (a, b) { return String(a.d) < String(b.d) ? -1 : 1; });
        var run = -C.num(s.opening_balance);
        var body = rows.map(function (x) {
          run = C.round2(run + C.num(x.dr) - C.num(x.cr));
          return '<tr><td>' + U.esc(String(x.d).slice(0, 10)) + '</td><td>' + U.esc(x.t) + '</td>' +
            '<td class="num">' + (x.dr ? U.money(x.dr) : '') + '</td><td class="num">' + (x.cr ? U.money(x.cr) : '') + '</td>' +
            '<td class="num">' + (run < 0 ? 'علينا ' + U.money(-run) : (run > 0 ? 'لينا ' + U.money(run) : '0.00')) + '</td></tr>';
        }).join('');
        U.modal({
          title: 'كشف حساب: ' + s.name, width: '720px',
          body: '<p class="muted small">رصيد أول المدة: ' + (C.num(s.opening_balance) < 0 ? 'علينا له ' + U.money(-C.num(s.opening_balance)) : U.money(C.num(s.opening_balance))) + '</p>' +
            '<div class="table-wrap"><table class="table"><thead><tr><th>التاريخ</th><th>البيان</th><th class="num">علينا (شراء)</th><th class="num">دفعنا</th><th class="num">الرصيد</th></tr></thead><tbody>' +
            (body || '<tr><td colspan="5"><div class="table-empty">لا حركة على الحساب</div></td></tr>') + '</tbody></table></div>',
          buttons: [{ label: 'إغلاق', cls: 'btn-outline' }]
        });
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }
    U.$('#btn-add', el).addEventListener('click', function () { dialog(null); });
    U.$('#sq', el).addEventListener('input', U.debounce(render, 150));
    U.$('#srows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]'); if (!btn) return;
      var id = Number(btn.closest('tr').dataset.id);
      var s = all.filter(function (x) { return x.id === id; })[0];
      if (btn.dataset.act === 'edit') dialog(s); else statement(s);
    });
    load();
  }

  /* ---------- البريد الإلكتروني ---------- */
  function emailScreen(el) {
    var DK = 'kasir_email_v1';
    var d = {};
    try { d = JSON.parse(localStorage.getItem(DK) || '{}') || {}; } catch (e) { d = {}; }
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('file') + 'البريد الإلكتروني</h2></div>' +
      '<div class="card card-pad"><div class="form-grid">' +
      '<div class="field"><span>إلى</span><input type="email" id="m-to" value="' + U.esc(d.to || '') + '" placeholder="name@example.com"></div>' +
      '<div class="field"><span>الموضوع</span><input type="text" id="m-sub" value="' + U.esc(d.sub || '') + '"></div>' +
      '<div class="field full"><span>الرسالة</span><textarea id="m-body" rows="7">' + U.esc(d.body || '') + '</textarea></div>' +
      '</div><div class="inline" style="margin-top:12px"><span class="muted small">الرسالة تفتح في برنامج البريد اللي على الجهاز، ومحتاجة إنترنت وقت الإرسال.</span>' +
      '<span class="spacer"></span><button class="btn btn-primary" id="m-send" type="button">' + root.icon('file') + 'فتح في برنامج البريد</button></div></div>';
    function save() {
      try {
        localStorage.setItem(DK, JSON.stringify({ to: U.$('#m-to', el).value, sub: U.$('#m-sub', el).value, body: U.$('#m-body', el).value }));
      } catch (e) { /* ignore */ }
    }
    ['#m-to', '#m-sub', '#m-body'].forEach(function (s) { U.$(s, el).addEventListener('input', save); });
    U.$('#m-send', el).addEventListener('click', function () {
      var to = U.$('#m-to', el).value.trim();
      if (!to) { U.toast('اكتب بريد المرسل إليه', 'warn'); return; }
      var url = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(U.$('#m-sub', el).value) + '&body=' + encodeURIComponent(U.$('#m-body', el).value);
      try { window.open(url, '_blank'); U.toast('فتحنا برنامج البريد', 'ok'); }
      catch (e) { U.toast('مش قادر أفتح برنامج البريد على الجهاز ده', 'err'); }
    });
  }

  root.Screens = root.Screens || {};
  root.Screens.suppliers = suppliersScreen;
  root.Screens.email = emailScreen;
})(window);
