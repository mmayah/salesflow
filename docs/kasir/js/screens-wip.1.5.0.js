/* شاشة تحت التصنيع: كميات عند الورشة/التصنيع، ولما تخلص بتضاف للمخزن */
(function (root) {
  'use strict';
  var U = root.U;

  function wipScreen(el) {
    var state = { status: 'open' };
    el.innerHTML =
      '<div class="page-head"><h2>' + root.icon('box') + 'تحت التصنيع</h2>' +
      '<span class="chip" id="wip-count"></span></div>' +
      '<div class="card card-pad" style="margin-bottom:12px">' +
      '<div class="form-grid">' +
      '<div class="field"><span>الصنف</span><div id="wip-item"></div></div>' +
      '<div class="field"><span>الكمية</span><input type="number" step="any" min="0" id="wip-qty" value="1"></div>' +
      '<div class="field"><span>ملاحظات</span><input type="text" id="wip-note" placeholder="مثال: عند النجار، ورشة الخارج"></div>' +
      '<div class="field"><span>&nbsp;</span><button class="btn btn-primary" id="wip-add" type="button">' + root.icon('plus') + 'إضافة</button></div>' +
      '</div>' +
      '<p class="muted small" style="margin:10px 0 0">الكمية دي مش في المخزن. لما تدوس «تم التصنيع» بتتضاف للمخزن وتظهر في حركة الصنف.</p>' +
      '</div>' +
      '<div class="card">' +
      '<div class="card-pad toolbar" style="border-bottom:1px solid var(--line)">' +
      '<select id="wip-filter" style="max-width:200px"><option value="open">اللي تحت التصنيع</option><option value="">الكل</option></select>' +
      '</div>' +
      '<div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      '<th>الصنف</th><th class="num">الكمية</th><th>تاريخ الإضافة</th><th>ملاحظات</th><th>الحالة</th><th></th>' +
      '</tr></thead><tbody id="wip-rows"></tbody></table></div></div>';

    var combo = U.combo({
      items: function () {
        return (root.App.items || []).map(function (i) { return { id: i.id, label: i.name, sub: i.code, raw: i }; });
      },
      placeholder: 'اختار الصنف'
    });
    U.$('#wip-item', el).appendChild(combo);

    function load() {
      root.API.call('wip.list', { status: state.status }).then(function (res) {
        var rows = res.wip || [];
        var open = rows.filter(function (r) { return r.status === 'open'; });
        U.$('#wip-count', el).textContent = open.length + ' تحت التصنيع';
        if (!rows.length) {
          U.$('#wip-rows', el).innerHTML = '<tr><td colspan="6"><div class="table-empty">مفيش أي حاجة تحت التصنيع</div></td></tr>';
          return;
        }
        U.$('#wip-rows', el).innerHTML = rows.map(function (r) {
          var done = r.status === 'done';
          return '<tr data-id="' + r.id + '">' +
            '<td class="wrap">' + U.esc(r.item_name || '—') + '</td>' +
            '<td class="num">' + U.qty(r.qty) + ' ' + U.esc(r.item_unit || '') + '</td>' +
            '<td>' + U.esc(U.fmtDateTime(r.created_at)) + '</td>' +
            '<td class="wrap small">' + U.esc(r.note || '') + '</td>' +
            '<td>' + (done ? '<span class="chip green">تم التصنيع</span>' : '<span class="chip orange">قيد التصنيع</span>') + '</td>' +
            '<td><div class="row-actions">' +
            (done ? '' : '<button class="btn btn-primary btn-sm" data-act="done" type="button">' + root.icon('check') + 'تم التصنيع</button>') +
            '<button class="btn btn-danger btn-sm" data-act="del" type="button" title="حذف">' + root.icon('trash') + '</button>' +
            '</div></td></tr>';
        }).join('');
      }).catch(function (e) { U.toast(e.message, 'err'); });
    }

    U.$('#wip-filter', el).addEventListener('change', function (e) { state.status = e.target.value; load(); });

    U.$('#wip-add', el).addEventListener('click', function () {
      var item = combo.getValue();
      var qty = U.$('#wip-qty', el).value;
      if (!item) { U.toast('اختار الصنف', 'warn'); return; }
      if (!(Number(qty) > 0)) { U.toast('اكتب كمية أكبر من صفر', 'warn'); return; }
      root.API.call('wip.save', { item_id: item.id, qty: qty, note: U.$('#wip-note', el).value }).then(function () {
        U.toast('اتضاف تحت التصنيع', 'ok');
        U.$('#wip-qty', el).value = 1;
        U.$('#wip-note', el).value = '';
        load();
      }).catch(function (e) { U.toast(e.message, 'err'); });
    });

    U.$('#wip-rows', el).addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = Number(btn.closest('tr').dataset.id);
      if (btn.dataset.act === 'done') {
        U.confirm({
          title: 'تم التصنيع', message: 'الكمية هتتضاف للمخزن وتظهر في حركة الصنف. متأكد؟', okLabel: 'تم التصنيع'
        }).then(function (ok) {
          if (!ok) return;
          root.API.call('wip.done', { id: id }).then(function (r) {
            U.toast('اتضافت ' + U.qty(r.qty) + ' للمخزن', 'ok');
            root.App.reloadItems().then(load);
          }).catch(function (err) { U.toast(err.message, 'err'); });
        });
      }
      if (btn.dataset.act === 'del') {
        U.confirm({ title: 'حذف السجل', message: 'هتحذف السجل ده من تحت التصنيع؟', okLabel: 'حذف', danger: true }).then(function (ok) {
          if (!ok) return;
          root.API.call('wip.delete', { id: id }).then(function () { U.toast('تم الحذف', 'ok'); load(); })
            .catch(function (err) { U.toast(err.message, 'err'); });
        });
      }
    });

    load();
  }

  root.Screens = root.Screens || {};
  root.Screens.wip = wipScreen;
})(window);
