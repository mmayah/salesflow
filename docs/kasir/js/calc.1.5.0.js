/* حسابات المبالغ المشتركة بين الخادم والنسخة المحلية — مصدر واحد للحقيقة */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function num(v) {
    if (v === null || v === undefined || v === '') return 0;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[٠-٩]/g, function (d) {
      return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    }).replace(/,/g, ''));
    return isFinite(n) ? n : 0;
  }

  function round2(n) {
    var r = Math.round((num(n) + Number.EPSILON) * 100) / 100;
    return Object.is(r, -0) ? 0 : r;
  }

  function round3(n) {
    var r = Math.round((num(n) + Number.EPSILON) * 1000) / 1000;
    return Object.is(r, -0) ? 0 : r;
  }

  /* إجمالي السطر = (العدد × السعر) − خصم السطر */
  function lineTotal(qty, price, discount) {
    var gross = round2(num(qty) * num(price));
    var t = round2(gross - num(discount));
    return t < 0 ? 0 : t;
  }

  /* إجمالي الفاتورة: مجموع السطور، ثم خصم الفاتورة، ثم الصافي */
  function invoiceTotals(lines, invoiceDiscount) {
    var subtotal = 0;
    (lines || []).forEach(function (l) {
      subtotal = round2(subtotal + lineTotal(l.qty, l.price, l.discount));
    });
    var discount = round2(Math.min(num(invoiceDiscount), subtotal));
    var total = round2(subtotal - discount);
    return { subtotal: subtotal, discount: discount, total: total < 0 ? 0 : total };
  }

  /* تكلفة السطور (لحساب الربح التقديري) */
  function invoiceCost(lines) {
    var cost = 0;
    (lines || []).forEach(function (l) {
      cost = round2(cost + round2(num(l.qty) * num(l.cost_price)));
    });
    return cost;
  }

  /* سعر البيع من سعر الشراء ونسبة الربح */
  /* رقم التحقق لباركود EAN-13 (12 رقم → الرقم 13) */
  function ean13Check(d12) {
    var s = String(d12 == null ? '' : d12).replace(/\D/g, '');
    if (s.length !== 12) return '';
    var sum = 0;
    for (var i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
    return String((10 - (sum % 10)) % 10);
  }

  function priceFromMarkup(cost, pct) {
    return round2(num(cost) * (1 + num(pct) / 100));
  }

  /* نسبة الربح من السعرين */
  function markupFromPrices(cost, sale) {
    if (!num(cost)) return 0;
    return round2(((num(sale) - num(cost)) / num(cost)) * 100);
  }

  var TYPES = {
    sale: { label: 'فاتورة بيع', prefix: 'ب', stock: -1, dir: 'out' },
    sale_return: { label: 'مرتجع بيع', prefix: 'مب', stock: 1, dir: 'in' },
    purchase: { label: 'فاتورة شراء', prefix: 'ش', stock: 1, dir: 'in' },
    purchase_return: { label: 'مرتجع شراء', prefix: 'مش', stock: -1, dir: 'out' }
  };

  /* أثر الفاتورة على المخزون (موجب = إدخال، سالب = إخراج) */
  function stockEffect(type, qty) {
    var t = TYPES[type];
    if (!t) return 0;
    return round3(t.stock * num(qty));
  }

  /* أثر الفاتورة على حساب العميل/المورد (موجب = مديونية عليه) */
  function balanceEffect(invoice) {
    if (!invoice || invoice.status !== 'completed') return 0;
    var remaining = round2(num(invoice.total) - num(invoice.paid));
    if (invoice.type === 'sale') return remaining;
    if (invoice.type === 'sale_return') return round2(-remaining);
    if (invoice.type === 'purchase') return round2(-remaining);
    if (invoice.type === 'purchase_return') return remaining;
    return 0;
  }

  return {
    num: num,
    round2: round2,
    round3: round3,
    lineTotal: lineTotal,
    invoiceTotals: invoiceTotals,
    invoiceCost: invoiceCost,
    priceFromMarkup: priceFromMarkup, ean13Check: ean13Check,
    markupFromPrices: markupFromPrices,
    stockEffect: stockEffect,
    balanceEffect: balanceEffect,
    TYPES: TYPES
  };
});
