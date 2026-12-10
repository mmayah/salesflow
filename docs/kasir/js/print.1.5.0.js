/* الطباعة: فاتورة حرارية 80مم، فاتورة A4، وملصق باركود — كلها من المتصفح بدون إنترنت */
(function (root) {
  'use strict';
  var U = root.U;

  function run(html, pageRule, extraCss) {
    var holder = document.getElementById('print-root');
    var style = document.createElement('style');
    style.textContent = '@media print{ @page{ ' + pageRule + ' } ' + (extraCss || '') + ' }';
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

  /* مقاسات ملصق الباركود الشائعة */
  var SIZES = {
    '60x40': { w: '60mm', h: '40mm', shop: '7.5pt', name: '11pt', price: '12pt', code: '8.5pt', bc: 1.5, bh: 46 },
    '50x30': { w: '50mm', h: '30mm', shop: '6.5pt', name: '9pt', price: '10pt', code: '7.5pt', bc: 1.2, bh: 36 },
    '40x25': { w: '40mm', h: '25mm', shop: '6pt', name: '8pt', price: '8.5pt', code: '6.5pt', bc: 0.95, bh: 28 }
  };

  /* بيرسم الباركود: EAN-13 لو الرقم 13 وصحيح (أضيق بكتير)، وإلا Code128.
     maxWidth بالبكسل = عرض الملصق المتاح، عشان الباركود مايتقصّش في الطباعة. */
  function barcodeFor(code, moduleWidth, height, maxWidth) {
    var c = String(code == null ? '' : code);
    var m = Number(moduleWidth) || 1.2;
    if (root.EAN13 && root.EAN13.valid(c)) {
      var total = root.EAN13.modules + 18;
      if (maxWidth) m = Math.min(m, maxWidth / total);
      m = Math.max(0.55, m);
      return root.EAN13.svg(c, m, height);
    }
    if (maxWidth) {
      var enc = null;
      try { enc = root.Code128.encode(c); } catch (e) { enc = null; }
      if (enc && enc.modules) m = Math.min(m, maxWidth / enc.modules);
      m = Math.max(0.5, m);
    }
    return barcodeSvg(c, m, height);
  }

  function labelHtml(item, s, key) {
    var z = SIZES[key] || SIZES['60x40'];
    var cur = s.currency || 'ج.م';
    var code = safeCode(item.barcode || item.code);
    var svg = '';
    var maxW = Math.round(parseFloat(z.w) * 96 / 25.4) - 12;   /* عرض الملصق بالبكسل ناقص الهوامش */
    try { svg = barcodeFor(code, z.bc, z.bh, maxW); } catch (e) { svg = ''; }
    return '<div class="lbl" style="width:' + z.w + ';height:' + z.h + ';box-sizing:border-box;padding:1.2mm 1.5mm;' +
      'display:flex;flex-direction:column;align-items:center;justify-content:space-between;overflow:hidden;' +
      'font-family:inherit;color:#000;background:#fff">' +
      '<div style="font-size:' + z.shop + ';line-height:1.1;white-space:nowrap;overflow:hidden">' + U.esc(s.shop_name || '') + '</div>' +
      '<div style="font-size:' + z.name + ';font-weight:700;line-height:1.15;text-align:center;max-height:2.3em;overflow:hidden">' + U.esc(item.name) + '</div>' +
      '<div style="font-size:' + z.price + ';font-weight:700">' + U.money(item.sale_price) + ' ' + U.esc(cur) + '</div>' +
      svg +
      '<div style="font-size:' + z.code + ';direction:ltr;letter-spacing:.4px">' + U.esc(code) + '</div>' +
      '</div>';
  }

  /* ملصق واحد (أو نسخ متعددة) — بيرجع HTML الملصق كمان عشان المعاينة */
  function label(item, s, opts) {
    s = s || {};
    opts = opts || {};
    var key = SIZES[opts.size] ? opts.size : '60x40';
    var copies = Math.max(1, Math.min(200, Number(opts.copies) || 1));
    if (opts.previewOnly) return labelHtml(item, s, key);
    var html = [];
    for (var i = 0; i < copies; i++) html.push(labelHtml(item, s, key));
    var z = SIZES[key];
    run(html.join(''), 'size: ' + z.w + ' ' + z.h + '; margin: 0;',
      '.lbl{page-break-after:always;break-after:page}.lbl:last-child{page-break-after:auto;break-after:auto}');
  }

  /* ملصقات لمجموعة أصناف بعدد نسخ لكل صنف */
  function labels(items, s, opts) {
    s = s || {};
    opts = opts || {};
    var list = items || [];
    if (!list.length) { U.toast('مفيش أصناف مختارة', 'warn'); return; }
    var key = SIZES[opts.size] ? opts.size : '60x40';
    var copies = Math.max(1, Math.min(200, Number(opts.copies) || 1));
    var html = [];
    list.forEach(function (it) {
      for (var i = 0; i < copies; i++) html.push(labelHtml(it, s, key));
    });
    if (opts.sheet === 'a4') {
      run('<div class="lbl-sheet">' + html.join('') + '</div>', 'size: A4 portrait; margin: 8mm;',
        '.lbl-sheet{display:flex;flex-wrap:wrap;gap:4mm}.lbl-sheet .lbl{page-break-inside:avoid;break-inside:avoid;border:1px dashed #ddd}');
      return;
    }
    var z = SIZES[key];
    run(html.join(''), 'size: ' + z.w + ' ' + z.h + '; margin: 0;',
      '.lbl{page-break-after:always;break-after:page}.lbl:last-child{page-break-after:auto;break-after:auto}');
  }

  root.Print = { receipt: receipt, a4: a4, label: label, labels: labels, labelHtml: labelHtml, barcodeFor: barcodeFor, SIZES: SIZES, typeLabel: typeLabel, safeCode: safeCode };
})(window);
