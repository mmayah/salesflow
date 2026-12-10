/* الطباعة: فاتورة حرارية 80مم، فاتورة A4، وملصق باركود — كلها من المتصفح بدون إنترنت */
(function (root) {
  'use strict';
  var U = root.U;

  function run(html, pageRule) {
    var holder = document.getElementById('print-root');
    var style = document.createElement('style');
    style.textContent = '@media print{ @page{ ' + pageRule + ' } }';
    document.head.appendChild(style);
    holder.innerHTML = html;
    var cleanup = function () {
      holder.innerHTML = '';
      if (style.parentNode) style.parentNode.removeChild(style);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(function () {
      window.print();
      setTimeout(cleanup, 1200);
    }, 80);
  }

  /* أرقام الفواتير فيها حروف عربية — الباركود يقبل ASCII فقط */
  function safeCode(value) {
    var s = String(value == null ? '' : value);
    var map = { 'ب': 'B', 'م': 'M', 'ش': 'P', 'أ': 'A' };
    s = s.replace(/[بمشأ]/g, function (c) { return map[c] || c; });
    s = s.replace(/[^\x20-\x7E]/g, '');
    return s || String(Date.now()).slice(-8);
  }

  function barcodeSvg(code, moduleWidth, height) {
    try {
      return root.Code128.svg(code, { moduleWidth: moduleWidth || 1, height: height || 34 }).svg;
    } catch (e) {
      return '';
    }
  }

  function typeLabel(type) {
    return (root.Calc.TYPES[type] || { label: 'فاتورة' }).label;
  }

  function receipt(inv, s) {
    s = s || {};
    var cur = s.currency || 'ج.م';
    var rows = (inv.lines || []).map(function (l) {
      return '<tr><td>' + U.esc(l.name) + '</td>' +
        '<td class="n">' + U.qty(l.qty) + '</td>' +
        '<td class="n">' + U.money(l.price) + '</td>' +
        '<td class="n">' + U.money(l.total) + '</td></tr>';
    }).join('');
    var remaining = root.Calc.round2(inv.total - inv.paid);
    var html = '<div class="receipt">' +
      '<div class="r-head">' +
      '<div class="r-shop">' + U.esc(s.shop_name || 'محل') + '</div>' +
      (s.shop_phone ? '<div>' + U.esc(s.shop_phone) + '</div>' : '') +
      (s.shop_address ? '<div>' + U.esc(s.shop_address) + '</div>' : '') +
      '</div>' +
      '<div class="r-meta"><span>' + U.esc(typeLabel(inv.type)) + ' ' + U.esc(inv.number) + '</span><span>' + U.esc(U.fmtDateTime(inv.created_at)) + '</span></div>' +
      '<div class="r-meta"><span>العميل: ' + U.esc(inv.customer_name || 'كاش') + '</span><span>' + (inv.payment_type === 'credit' ? 'آجل' : 'كاش') + '</span></div>' +
      '<div class="r-line"></div>' +
      '<table><thead><tr><th>الصنف</th><th class="n">عدد</th><th class="n">سعر</th><th class="n">إجمالي</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="r-line"></div>' +
      '<div class="r-row"><span>الإجمالي</span><span>' + U.money(inv.subtotal) + ' ' + U.esc(cur) + '</span></div>' +
      (inv.discount ? '<div class="r-row"><span>الخصم</span><span>-' + U.money(inv.discount) + '</span></div>' : '') +
      '<div class="r-total"><span>الصافي</span><span>' + U.money(inv.total) + ' ' + U.esc(cur) + '</span></div>' +
      (inv.payment_type === 'credit'
        ? '<div class="r-row"><span>المدفوع</span><span>' + U.money(inv.paid) + '</span></div><div class="r-row"><span>المتبقي</span><span>' + U.money(remaining) + '</span></div>'
        : '') +
      '<div class="r-foot">' + U.esc(s.invoice_footer || '') + '</div>' +
      '<div class="r-barcode">' + barcodeSvg(safeCode(inv.number), 1.1, 32) + '</div>' +
      '</div>';
    var width = s.thermal_width === '58' ? '58mm' : '80mm';
    run(html, 'size: ' + width + ' auto; margin: 3mm;');
  }

  function a4(inv, s) {
    s = s || {};
    var cur = s.currency || 'ج.م';
    var rows = (inv.lines || []).map(function (l, i) {
      return '<tr><td class="n">' + (i + 1) + '</td><td>' + U.esc(l.name) + '</td><td class="n">' + U.esc(l.code || '') + '</td>' +
        '<td class="n">' + U.qty(l.qty) + '</td><td class="n">' + U.money(l.price) + '</td>' +
        '<td class="n">' + U.money(l.discount) + '</td><td class="n">' + U.money(l.total) + '</td></tr>';
    }).join('');
    var remaining = root.Calc.round2(inv.total - inv.paid);
    var html = '<div class="a4">' +
      '<div class="a4-head"><div>' +
      '<div class="a4-shop">' + U.esc(s.shop_name || 'محل') + '</div>' +
      (s.shop_phone ? '<div>' + U.esc(s.shop_phone) + '</div>' : '') +
      (s.shop_address ? '<div>' + U.esc(s.shop_address) + '</div>' : '') +
      '</div><div class="a4-meta">' +
      '<div><b>' + U.esc(typeLabel(inv.type)) + '</b></div>' +
      '<div>رقم: ' + U.esc(inv.number) + '</div>' +
      '<div>التاريخ: ' + U.esc(U.fmtDateTime(inv.created_at)) + '</div>' +
      '<div>العميل: ' + U.esc(inv.customer_name || 'كاش') + '</div>' +
      '<div>الدفع: ' + (inv.payment_type === 'credit' ? 'آجل' : 'كاش') + '</div>' +
      '</div></div>' +
      '<table><thead><tr><th class="n">#</th><th>الصنف</th><th class="n">الكود</th><th class="n">العدد</th><th class="n">السعر</th><th class="n">الخصم</th><th class="n">الإجمالي</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<div class="a4-totals">' +
      '<div class="box"><div>الإجمالي: <b>' + U.money(inv.subtotal) + '</b></div>' +
      '<div>الخصم: <b>' + U.money(inv.discount) + '</b></div>' +
      '<div>الصافي: <b>' + U.money(inv.total) + ' ' + U.esc(cur) + '</b></div>' +
      (inv.payment_type === 'credit' ? '<div>المدفوع: <b>' + U.money(inv.paid) + '</b></div><div>المتبقي: <b>' + U.money(remaining) + '</b></div>' : '') +
      '</div></div>' +
      (inv.notes ? '<div style="margin-top:8px">ملاحظات: ' + U.esc(inv.notes) + '</div>' : '') +
      '<div class="a4-foot"><span>' + U.esc(s.invoice_footer || '') + '</span><span>التوقيع: ....................</span></div>' +
      '</div>';
    run(html, 'size: A4 portrait; margin: 12mm;');
  }

  function label(item, s) {
    s = s || {};
    var cur = s.currency || 'ج.م';
    var html = '<div class="label">' +
      '<div class="l-shop">' + U.esc(s.shop_name || '') + '</div>' +
      '<div class="l-name">' + U.esc(item.name) + '</div>' +
      '<div class="l-price">' + U.money(item.sale_price) + ' ' + U.esc(cur) + '</div>' +
      barcodeSvg(safeCode(item.code), 1.4, 44) +
      '<div class="l-code">' + U.esc(item.code) + '</div>' +
      '</div>';
    run(html, 'size: 60mm 40mm; margin: 0;');
  }

  root.Print = { receipt: receipt, a4: a4, label: label, typeLabel: typeLabel, safeCode: safeCode };
})(window);
