/* قواعد مشتركة لاستيراد الأصناف من إكسيل/CSV ولتعديل الأسعار الجماعي
   بتستخدم في المعاينة وفي النسخة التجريبية، والسيرفر عنده نفس القواعد. */
(function (root) {
  'use strict';
  var C = root.Calc;

  var FIELDS = {
    code: ['كود', 'الكود', 'كود الصنف', 'كود او باركود', 'كود أو باركود', 'code'],
    barcode: ['باركود', 'الباركود', 'بار كود', 'barcode'],
    name: ['اسم الصنف', 'الاسم', 'الصنف', 'اسم', 'name'],
    unit: ['الوحدة', 'وحدة', 'unit'],
    cost_price: ['سعر الشراء', 'سعر شراء', 'الشراء', 'cost', 'cost_price'],
    markup_pct: ['نسبة الربح', 'النسبة', 'نسبة', 'markup', 'markup_pct'],
    sale_price: ['سعر البيع', 'سعر بيع', 'السعر', 'سعر', 'sale', 'sale_price'],
    opening_qty: ['رصيد أول المدة', 'رصيد اول المدة', 'الرصيد', 'رصيد', 'العدد', 'qty', 'opening'],
    reorder_level: ['حد الطلب', 'حد الطلب ', 'reorder', 'reorder_level'],
    expiry_date: ['الصلاحية', 'تاريخ الصلاحية', 'expiry', 'expiry_date'],
    warehouse: ['المخزن', 'مخزن', 'warehouse']
  };

  var HEADERS = [
    { key: 'code', label: 'كود' },
    { key: 'name', label: 'اسم الصنف' },
    { key: 'unit', label: 'الوحدة' },
    { key: 'cost_price', label: 'سعر الشراء' },
    { key: 'markup_pct', label: 'نسبة الربح' },
    { key: 'sale_price', label: 'سعر البيع' },
    { key: 'opening_qty', label: 'رصيد أول المدة' },
    { key: 'reorder_level', label: 'حد الطلب' },
    { key: 'expiry_date', label: 'الصلاحية' },
    { key: 'warehouse', label: 'المخزن' },
    { key: 'barcode', label: 'باركود' }
  ];

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[إأآا]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  var LOOKUP = {};
  Object.keys(FIELDS).forEach(function (key) {
    FIELDS[key].forEach(function (label) { LOOKUP[norm(label)] = key; });
    LOOKUP[key] = key;
  });

  function fieldOfHeader(cell) {
    var n = norm(cell);
    if (!n) return null;
    if (LOOKUP[n]) return LOOKUP[n];
    /* مطابقة جزئية: «سعر الشراء (ج.م)» مثلًا */
    var keys = Object.keys(LOOKUP);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].length > 2 && n.indexOf(keys[i]) > -1) return LOOKUP[keys[i]];
    }
    return null;
  }

  function num(v) {
    if (v === null || v === undefined) return 0;
    var s = String(v).replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[^\d.\-]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  function dateOf(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (/^\d{5}$/.test(s)) { var d = root.XLSX ? root.XLSX.excelSerialToDate(s) : ''; if (d) return d; }
    var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/.exec(s);
    if (m) {
      var y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
      return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    }
    return null; /* تاريخ مش مفهوم */
  }

  /* يحوّل جدول خلايا (صفوف) لسجلات حسب أسماء الأعمدة */
  function parseTable(rows) {
    if (!rows || !rows.length) return { records: [], missing: ['اسم الصنف'] };
    var headerRow = null, headerAt = -1;
    for (var i = 0; i < Math.min(rows.length, 8); i++) {
      var mapped = (rows[i] || []).map(fieldOfHeader);
      if (mapped.indexOf('name') > -1) { headerRow = mapped; headerAt = i; break; }
    }
    if (!headerRow) {
      /* مفيش سطر عناوين فيه «اسم الصنف» — غالبًا الملف مش على النموذج */
      return { records: [], missing: ['اسم الصنف'], headers: null };
    }
    var records = [];
    for (var r = headerAt + 1; r < rows.length; r++) {
      var cells = rows[r] || [];
      if (!cells.some(function (c) { return String(c == null ? '' : c).trim() !== ''; })) continue;
      var rec = { row_no: r + 1 };
      headerRow.forEach(function (key, c) {
        if (!key) return;
        rec[key] = cells[c];
      });
      records.push(rec);
    }
    var missing = [];
    if (headerRow.indexOf('name') < 0) missing.push('اسم الصنف');
    return { records: records, missing: missing, headers: headerRow };
  }

  /* تحقق من سطر واحد */
  function validateRow(rec, ctx) {
    var name = String(rec.name == null ? '' : rec.name).trim();
    var code = String(rec.code == null ? '' : rec.code).trim();
    var barcode = String(rec.barcode == null ? '' : rec.barcode).trim();
    var data = {
      row_no: rec.row_no,
      name: name, code: code, barcode: barcode,
      unit: String(rec.unit == null ? '' : rec.unit).trim() || 'قطعة',
      warehouse: String(rec.warehouse == null ? '' : rec.warehouse).trim()
    };
    if (!name) return { status: 'error', reason: 'اسم الصنف ناقص', data: data };

    var cost = rec.cost_price === undefined || String(rec.cost_price).trim() === '' ? 0 : num(rec.cost_price);
    var sale = rec.sale_price === undefined || String(rec.sale_price).trim() === '' ? 0 : num(rec.sale_price);
    var pct = rec.markup_pct === undefined || String(rec.markup_pct).trim() === '' ? null : num(rec.markup_pct);
    var open = rec.opening_qty === undefined || String(rec.opening_qty).trim() === '' ? 0 : num(rec.opening_qty);
    var reorder = rec.reorder_level === undefined || String(rec.reorder_level).trim() === '' ? 0 : num(rec.reorder_level);
    if (!isFinite(cost) || cost < 0) return { status: 'error', reason: 'سعر الشراء مش رقم صحيح', data: data };
    if (!isFinite(sale) || sale < 0) return { status: 'error', reason: 'سعر البيع مش رقم صحيح', data: data };
    if (pct !== null && (!isFinite(pct) || pct < -100)) return { status: 'error', reason: 'نسبة الربح مش رقم صحيح', data: data };
    if (!isFinite(open) || open < 0) return { status: 'error', reason: 'رصيد أول المدة مش رقم صحيح', data: data };
    if (!isFinite(reorder) || reorder < 0) return { status: 'error', reason: 'حد الطلب مش رقم صحيح', data: data };

    var expiry = dateOf(rec.expiry_date);
    if (expiry === null) return { status: 'error', reason: 'تاريخ الصلاحية مش مفهوم (اكتبه 2026-12-31)', data: data };

    data.cost_price = C.round2(cost);
    data.sale_price = C.round2(sale);
    data.markup_pct = pct === null ? C.markupFromPrices(data.cost_price, data.sale_price) : C.round2(pct);
    data.opening_qty = C.round3(open);
    data.reorder_level = C.round3(reorder);
    data.expiry_date = expiry;

    if (data.warehouse) {
      var found = ctx.warehouses.filter(function (w) {
        var wn = norm(w.name);
        return wn === norm(data.warehouse) || wn.indexOf(norm(data.warehouse)) > -1;
      })[0];
      if (!found) return { status: 'error', reason: 'المخزن «' + data.warehouse + '» مش موجود', data: data };
      data.warehouse_id = found.id;
    }

    var existing = null;
    if (code) existing = ctx.items.filter(function (i) { return String(i.code) === code; })[0] || null;
    if (!existing && barcode) existing = ctx.items.filter(function (i) { return String(i.barcode || '') === barcode; })[0] || null;
    /* مفيش كود ولا باركود: بنطابق بالاسم عشان إعادة استيراد نفس الملف متكررش الأصناف */
    if (!existing && !code && !barcode) {
      existing = ctx.items.filter(function (i) { return norm(i.name) === norm(name); })[0] || null;
    }

    if (code && ctx.seenCodes[code] && (!existing || ctx.seenCodes[code] !== existing.id)) {
      return { status: 'error', reason: 'الكود ' + code + ' مكرر في نفس الملف', data: data };
    }
    if (!code && barcode && ctx.seenBarcodes[barcode]) {
      return { status: 'error', reason: 'الباركود ' + barcode + ' مكرر في نفس الملف', data: data };
    }
    if (existing) {
      if (code) ctx.seenCodes[code] = existing.id;
      if (barcode) ctx.seenBarcodes[barcode] = existing.id;
      data.id = existing.id;
      data.existing_name = existing.name;
      return { status: 'update', reason: 'الصنف موجود بنفس ' + (code ? 'الكود' : 'الباركود') + ': ' + existing.name, data: data };
    }
    if (code) ctx.seenCodes[code] = 'new-' + rec.row_no;
    if (barcode) ctx.seenBarcodes[barcode] = 'new-' + rec.row_no;
    return { status: 'new', reason: 'صنف جديد', data: data };
  }

  function validateAll(records, ctx) {
    var out = [];
    records.forEach(function (rec) { out.push(validateRow(rec, ctx)); });
    return out;
  }

  /* باركود EAN-13 جديد من غير تكرار */
  function nextBarcode(items) {
    var max = 0;
    (items || []).forEach(function (it) {
      var b = String(it.barcode || '');
      if (/^\d{13}$/.test(b) && b.slice(0, 3) === '200') {
        var seq = Number(b.slice(3, 12));
        if (isFinite(seq) && seq > max) max = seq;
      }
    });
    var base = '200' + String(max + 1).padStart(9, '0');
    return base + C.ean13Check(base);
  }

  /* تعديل جماعي للأسعار — بيرجّع القيم الجديدة لكل صنف */
  function bulkPrice(ids, opts) {
    var mode = opts.mode === 'amount' ? 'amount' : 'pct';
    var field = opts.field === 'cost' ? 'cost' : 'sale';
    var value = C.round2(opts.value);
    var out = [];
    (ids || []).forEach(function (id) {
      out.push({ id: id, mode: mode, field: field, value: value });
    });
    return out;
  }

  function applyPrice(item, mode, field, value) {
    var cost = Number(item.cost_price) || 0;
    var sale = Number(item.sale_price) || 0;
    if (field === 'sale') {
      sale = mode === 'pct' ? C.round2(sale * (1 + value / 100)) : C.round2(sale + value);
      if (sale < 0) sale = 0;
    } else {
      cost = mode === 'pct' ? C.round2(cost * (1 + value / 100)) : C.round2(cost + value);
      if (cost < 0) cost = 0;
    }
    return { cost_price: cost, sale_price: sale, markup_pct: C.markupFromPrices(cost, sale) };
  }

  root.ItemLib = {
    HEADERS: HEADERS,
    norm: norm,
    fieldOfHeader: fieldOfHeader,
    parseTable: parseTable,
    validateRow: validateRow,
    validateAll: validateAll,
    nextBarcode: nextBarcode,
    bulkPrice: bulkPrice,
    applyPrice: applyPrice,
    num: num,
    dateOf: dateOf
  };
})(window);
