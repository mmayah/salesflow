/* نسخة تجريبية: نفس العمليات لكن البيانات محفوظة على هذا الجهاز فقط (localStorage)
   تُستخدم عند فتح الملف بدون الخادم — كل إدخال يُحفظ فوراً. */
(function (root) {
  'use strict';
  var C = root.Calc;
  var KEY = 'kasir_demo_db_v1';
  var SESSION = 'kasir_demo_session';
  var db = null;
  var memoryFallback = false;

  function hash(s) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    var str = 'ksr$' + String(s);
    for (var i = 0; i < str.length; i++) {
      h1 = (h1 ^ str.charCodeAt(i)) * 16777619 >>> 0;
      h2 = ((h2 + str.charCodeAt(i)) * 2654435761) >>> 0;
    }
    return h1.toString(16) + h2.toString(16);
  }

  function save() {
    if (memoryFallback) return;
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { memoryFallback = true; }
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { memoryFallback = true; }
    if (raw) {
      try { db = JSON.parse(raw); } catch (e) { db = null; }
    }
    if (!db || !db.items) { db = seed(); save(); }
    if (!db.seq) db.seq = {};
    if (!db.nextId) db.nextId = {};
  }

  function nid(table) {
    db.nextId[table] = (db.nextId[table] || 0) + 1;
    return db.nextId[table];
  }

  function seed() {
    var now = root.U.nowLocal();
    db = {
      v: 1,
      users: [{ id: 1, username: 'admin', password: hash('123456'), name: 'المدير', role: 'admin', active: 1, created_at: now }],
      warehouses: [{ id: 1, name: 'المخزن الرئيسي', is_default: 1, created_at: now }],
      items: [], stock: [], moves: [], customers: [], suppliers: [], invoices: [], expenses: [], payments: [], wip: [],
      settings: {
        shop_name: 'محل السيراميك', shop_phone: '', shop_address: '', invoice_footer: 'شكراً لتعاملكم معنا',
        currency: 'ج.م', thermal_width: '80', auto_print: '1', default_warehouse: '1', app_name: 'كاشير'
      },
      seq: {}, nextId: { users: 1, warehouses: 1, items: 0, customers: 0, suppliers: 0, invoices: 0, expenses: 0, moves: 0, stock: 0 }
    };
    var data = db;
    // بيانات تجريبية بسيطة عشان الشاشة تبان حيّة من أول مرة
    var demo = [
      ['4206', 'مرايا استانلس', 1600, 50, 2400, 12],
      ['5049', 'طقم مجسم بورسلين موردن', 885, 50, 1330, 4],
      ['4904', 'كاسك', 1350, 45, 1960, 6],
      ['3192', 'طقم عصفورة 2 قطع', 130, 50, 195, 20],
      ['6132', 'سيراميك دهني 10-14', 250, 50, 375, 30],
      ['6126', 'سيراميك دهني 10-19', 250, 50, 375, 15]
    ];
    demo.forEach(function (d) {
      var id = nid('items');
      data.items.push({
        id: id, code: d[0], name: d[1], unit: 'قطعة', cost_price: d[2], markup_pct: d[3], sale_price: d[4],
        warehouse_id: 1, reorder_level: 3, expiry_date: null, active: 1, created_at: now, updated_at: now
      });
      data.stock.push({ item_id: id, warehouse_id: 1, qty: d[5] });
    });
    return data;
  }

  /* ---------- أدوات داخلية ---------- */
  function stockRow(itemId, whId) {
    var r = db.stock.filter(function (s) { return s.item_id === itemId && s.warehouse_id === whId; })[0];
    if (!r) { r = { item_id: itemId, warehouse_id: whId, qty: 0 }; db.stock.push(r); }
    return r;
  }
  function stockOf(itemId, whId) { var r = stockRow(itemId, whId); return r.qty; }
  function addStock(itemId, whId, delta) { var r = stockRow(itemId, whId); r.qty = C.round3(r.qty + delta); }
  function addMove(itemId, whId, qty, type, refType, refId, note, userId) {
    db.moves.push({ id: nid('moves'), item_id: itemId, warehouse_id: whId || null, qty: C.round3(qty), type: type, ref_type: refType || null, ref_id: refId || null, note: note || null, user_id: userId || null, created_at: root.U.nowLocal() });
  }
  function whName(id) { var w = db.warehouses.filter(function (x) { return x.id === id; })[0]; return w ? w.name : ''; }

  function itemView(i) {
    return Object.assign({}, i, { qty: stockOf(i.id, i.warehouse_id), warehouse_name: whName(i.warehouse_id) });
  }

  function itemsList(p) {
    p = p || {};
    var q = (p.q || '').toLowerCase();
    var list = db.items.filter(function (i) { return i.active; }).map(itemView);
    if (q) list = list.filter(function (i) { return (i.name + ' ' + i.code).toLowerCase().indexOf(q) >= 0; });
    if (p.warehouse_id) list = list.filter(function (i) { return String(i.warehouse_id) === String(p.warehouse_id); });
    if (p.filter === 'low') list = list.filter(function (i) { return i.reorder_level > 0 && i.qty <= i.reorder_level; });
    if (p.filter === 'expiring') list = list.filter(function (i) {
      var d = root.U.daysUntil(i.expiry_date);
      return d !== null && d <= 60;
    });
    return list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
  }

  function nextInvoiceNumber(type) {
    var prefix = (C.TYPES[type] || C.TYPES.sale).prefix;
    db.seq[type] = (db.seq[type] || 0) + 1;
    return prefix + '-' + String(db.seq[type]).padStart(5, '0');
  }

  function invoiceSave(data, user) {
    var type = data.type && C.TYPES[data.type] ? data.type : 'sale';
    var rawLines = (data.lines || []).filter(function (l) { return l && (l.item_id || l.name); });
    if (!rawLines.length) throw new Error('أضف صنفاً واحداً على الأقل للفاتورة');
    var status = data.status === 'suspended' ? 'suspended' : 'completed';
    var paymentType = data.payment_type === 'credit' ? 'credit' : 'cash';
    var defWh = Number(db.settings.default_warehouse) || 1;
    var lines = rawLines.map(function (l) {
      var item = l.item_id ? db.items.filter(function (x) { return x.id === l.item_id; })[0] : null;
      return {
        item_id: item ? item.id : null,
        code: String(l.code || (item ? item.code : '')),
        name: String(l.name || (item ? item.name : '')),
        qty: C.round3(l.qty), price: C.round2(l.price), discount: C.round2(l.discount),
        cost_price: C.round2(l.cost_price != null && l.cost_price !== '' ? l.cost_price : (item ? item.cost_price : 0)),
        warehouse_id: Number(l.warehouse_id) || (item ? item.warehouse_id : defWh),
        item: item
      };
    });
    var totals = C.invoiceTotals(lines, data.discount);
    var cost = C.invoiceCost(lines);
    var paid = paymentType === 'cash' ? totals.total : C.round2(Math.min(C.num(data.paid), totals.total));
    var now = root.U.nowLocal();
    var inv, warnings = [];

    if (data.id) {
      inv = db.invoices.filter(function (i) { return i.id === data.id; })[0];
      if (!inv) throw new Error('الفاتورة غير موجودة');
      if (inv.status === 'completed') throw new Error('الفاتورة مكتملة ولا يمكن تعديلها');
    } else {
      inv = { id: nid('invoices'), type: type, number: nextInvoiceNumber(type), created_at: now };
      db.invoices.push(inv);
    }
    inv.type = type;
    inv.customer_id = data.customer_id || null;
    inv.supplier_id = data.supplier_id || null;
    inv.payment_type = paymentType;
    inv.status = status;
    inv.subtotal = totals.subtotal;
    inv.discount = totals.discount;
    inv.total = totals.total;
    inv.paid = paid;
    inv.cost = cost;
    inv.notes = String(data.notes || '');
    inv.user_id = user ? user.id : null;
    inv.updated_at = now;
    inv.lines = lines.map(function (l) {
      return {
        item_id: l.item_id, code: l.code, name: l.name, qty: l.qty, price: l.price, discount: l.discount,
        total: C.lineTotal(l.qty, l.price, l.discount), cost_price: l.cost_price, warehouse_id: l.warehouse_id
      };
    });

    if (status === 'completed') {
      lines.forEach(function (l) {
        if (!l.item_id || !l.item) return;
        var effect = C.stockEffect(type, l.qty);
        var before = stockOf(l.item.id, l.warehouse_id);
        if (effect < 0 && before + effect < 0) {
          warnings.push('الكمية المتاحة من «' + l.item.name + '» ' + before + ' — تم البيع بالسالب');
        }
        if (type === 'purchase' && l.qty > 0) { l.item.cost_price = C.round2(C.lineTotal(l.qty, l.price, l.discount) / l.qty); }
        addStock(l.item.id, l.warehouse_id, effect);
        addMove(l.item.id, l.warehouse_id, effect, type, 'invoice', inv.id, 'فاتورة ' + inv.number, user ? user.id : null);
      });
    }
    save();
    var out = invoiceGet(inv.id);
    out.warnings = warnings;
    return out;
  }

  function invoiceGet(id) {
    var inv = db.invoices.filter(function (i) { return i.id === Number(id); })[0];
    if (!inv) return null;
    var copy = JSON.parse(JSON.stringify(inv));
    var c = inv.customer_id ? db.customers.filter(function (x) { return x.id === inv.customer_id; })[0] : null;
    var s = inv.supplier_id ? db.suppliers.filter(function (x) { return x.id === inv.supplier_id; })[0] : null;
    copy.customer_name = c ? c.name : 'كاش';
    copy.customer_phone = c ? c.phone : '';
    copy.supplier_name = s ? s.name : '';
    var u = inv.user_id ? db.users.filter(function (x) { return x.id === inv.user_id; })[0] : null;
    copy.user_name = u ? u.name : '';
    return copy;
  }

  function invoicesList(p) {
    p = p || {};
    var list = db.invoices.slice();
    if (p.type) list = list.filter(function (i) { return i.type === p.type; });
    if (p.status) list = list.filter(function (i) { return i.status === p.status; });
    if (p.customer_id) list = list.filter(function (i) { return i.customer_id === Number(p.customer_id); });
    if (p.from) list = list.filter(function (i) { return String(i.created_at).slice(0, 10) >= p.from; });
    if (p.to) list = list.filter(function (i) { return String(i.created_at).slice(0, 10) <= p.to; });
    if (p.q) {
      var q = String(p.q).toLowerCase();
      list = list.filter(function (i) {
        var c = i.customer_id ? db.customers.filter(function (x) { return x.id === i.customer_id; })[0] : null;
        return (i.number + ' ' + (c ? c.name : 'كاش')).toLowerCase().indexOf(q) >= 0;
      });
    }
    return list.sort(function (a, b) { return b.id - a.id; }).slice(0, p.limit || 200).map(function (i) {
      var c = i.customer_id ? db.customers.filter(function (x) { return x.id === i.customer_id; })[0] : null;
      var row = Object.assign({}, i, { customer_name: c ? c.name : (i.supplier_id ? ((db.suppliers.filter(function (x) { return x.id === i.supplier_id; })[0] || {}).name || '') : 'كاش'), lines_count: (i.lines || []).length });
      if (p.with_lines) row.lines = (i.lines || []).map(function (l) { return Object.assign({}, l); });
      return row;
    });
  }

  function customersList() {
    return db.customers.filter(function (c) { return c.active; }).map(function (c) {
      var bal = C.num(c.opening_balance);
      db.invoices.forEach(function (i) {
        if (i.customer_id === c.id && i.status === 'completed') bal += C.balanceEffect(i);
      });
      db.payments.forEach(function (p) { if (p.kind === 'customer_receipt' && p.party_id === c.id) bal -= C.round2(p.amount); });
      return Object.assign({}, c, { balance: C.round2(bal) });
    }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
  }

  function suppliersList() {
    return db.suppliers.filter(function (s) { return s.active; }).map(function (s) {
      var bal = C.num(s.opening_balance);
      db.invoices.forEach(function (i) {
        if (i.supplier_id === s.id && i.status === 'completed') bal += C.balanceEffect(i);
      });
      db.payments.forEach(function (p) { if (p.kind === 'supplier_payment' && p.party_id === s.id) bal += C.round2(p.amount); });
      return Object.assign({}, s, { balance: C.round2(bal) });
    });
  }

  function reportSummary(from, to) {
    function sumType(type) {
      var rows = db.invoices.filter(function (i) { return i.type === type && i.status === 'completed' && String(i.created_at).slice(0, 10) >= from && String(i.created_at).slice(0, 10) <= to; });
      return { count: rows.length, total: C.round2(rows.reduce(function (a, i) { return a + i.total; }, 0)), cost: C.round2(rows.reduce(function (a, i) { return a + i.cost; }, 0)), rows: rows };
    }
    var sales = sumType('sale'), rets = sumType('sale_return'), purch = sumType('purchase'), pret = sumType('purchase_return');
    var exps = db.expenses.filter(function (e) { return String(e.exp_date).slice(0, 10) >= from && String(e.exp_date).slice(0, 10) <= to; });
    var expTotal = C.round2(exps.reduce(function (a, e) { return a + C.num(e.amount); }, 0));
    var byDay = {};
    sales.rows.concat(rets.rows).forEach(function (i) {
      var d = String(i.created_at).slice(0, 10);
      byDay[d] = byDay[d] || { day: d, sales: 0, returns: 0, cost: 0, invoices: 0 };
      if (i.type === 'sale') { byDay[d].sales = C.round2(byDay[d].sales + i.total); byDay[d].cost = C.round2(byDay[d].cost + i.cost); }
      else byDay[d].returns = C.round2(byDay[d].returns + i.total);
      byDay[d].invoices++;
    });
    var items = {};
    sales.rows.forEach(function (i) {
      (i.lines || []).forEach(function (l) {
        items[l.name] = items[l.name] || { name: l.name, qty: 0, total: 0 };
        items[l.name].qty = C.round3(items[l.name].qty + l.qty);
        items[l.name].total = C.round2(items[l.name].total + l.total);
      });
    });
    var cats = {};
    exps.forEach(function (e) { var k = e.category || 'عام'; cats[k] = C.round2((cats[k] || 0) + C.num(e.amount)); });
    return {
      from: from, to: to,
      sales: { count: sales.count, total: sales.total },
      sale_returns: { count: rets.count, total: rets.total },
      purchases: { count: purch.count, total: purch.total },
      purchase_returns: { count: pret.count, total: pret.total },
      expenses: { count: exps.length, total: expTotal },
      net_sales: C.round2(sales.total - rets.total),
      profit: C.round2(sales.total - rets.total - (sales.cost - rets.cost)),
      cash_in: C.round2(sales.rows.filter(function (i) { return i.payment_type === 'cash'; }).reduce(function (a, i) { return a + i.paid; }, 0)),
      credit_total: C.round2(sales.rows.filter(function (i) { return i.payment_type === 'credit'; }).reduce(function (a, i) { return a + (i.total - i.paid); }, 0)),
      daily: Object.keys(byDay).sort().reverse().map(function (k) { return byDay[k]; }),
      top_items: Object.keys(items).map(function (k) { return items[k]; }).sort(function (a, b) { return b.total - a.total; }).slice(0, 10),
      expenses_by_category: Object.keys(cats).map(function (k) { return { category: k, total: cats[k] }; })
    };
  }

  /* ---------- المنفّذ ---------- */
  var OPS = {
    'login': function (p) {
      var u = db.users.filter(function (x) { return x.username === String(p.username || '').trim() && x.active; })[0];
      if (!u || u.password !== hash(p.password)) { var e = new Error('اسم المستخدم أو الرقم السري غير صحيح'); e.status = 401; throw e; }
      var session = { token: 'demo-' + Date.now(), user: { id: u.id, username: u.username, name: u.name, role: u.role } };
      try { localStorage.setItem(SESSION, JSON.stringify(session)); } catch (err) { /* ignore */ }
      return session;
    },
    'logout': function () { try { localStorage.removeItem(SESSION); } catch (e) { /* ignore */ } return { ok: true }; },
    'me': function () {
      var s = null;
      try { s = JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch (e) { s = null; }
      if (!s) { var err = new Error('سجّل الدخول'); err.status = 401; throw err; }
      return { user: s.user };
    },
    'bootstrap': function () {
      return { items: itemsList({}), warehouses: db.warehouses.slice(), customers: customersList(), suppliers: suppliersList(), settings: Object.assign({}, db.settings), today: root.U.todayISO() };
    },
    'items.list': function (p) { return { items: itemsList(p) }; },
    'items.save': function (p, user) {
      var name = String(p.name || '').trim();
      if (!name) throw new Error('اسم الصنف مطلوب');
      var code = String(p.code || '').trim();
      var cost = C.round2(p.cost_price), sale = C.round2(p.sale_price);
      var pct = (p.markup_pct === '' || p.markup_pct == null) ? C.markupFromPrices(cost, sale) : C.round2(p.markup_pct);
      var whId = Number(p.warehouse_id) || Number(db.settings.default_warehouse) || 1;
      var now = root.U.nowLocal();
      var barcode = p.barcode === undefined || p.barcode === null ? undefined : String(p.barcode).trim();
      if (p.id) {
        var it = db.items.filter(function (x) { return x.id === p.id; })[0];
        if (!it) throw new Error('الصنف غير موجود');
        if (!code) code = it.code;
        if (db.items.some(function (x) { return x.code === code && x.id !== p.id; })) throw new Error('الكود مستخدم لصنف آخر: ' + code);
        if (barcode === undefined) barcode = it.barcode || '';
        if (barcode && db.items.some(function (x) { return String(x.barcode || '') === barcode && x.id !== p.id; })) throw new Error('الباركود مستخدم لصنف آخر: ' + barcode);
        var oldWh = it.warehouse_id;
        Object.assign(it, {
          code: code, barcode: barcode || null, name: name, unit: String(p.unit || it.unit || 'قطعة'), cost_price: cost, markup_pct: pct, sale_price: sale,
          warehouse_id: whId, reorder_level: C.round3(p.reorder_level), expiry_date: p.expiry_date || null, updated_at: now
        });
        if (oldWh !== whId) {
          var q = stockOf(it.id, oldWh);
          addStock(it.id, oldWh, -q);
          addStock(it.id, whId, q);
          addMove(it.id, whId, q, 'transfer', 'item', it.id, 'نقل رصيد الصنف إلى مخزن آخر', user ? user.id : null);
        }
        save();
        return { item: itemView(it) };
      }
      if (!code) {
        var max = 0;
        db.items.forEach(function (x) { var n = parseInt(String(x.code).replace(/\D/g, ''), 10); if (isFinite(n) && n > max) max = n; });
        code = 'IT' + String(max + 1).padStart(5, '0');
      }
      if (db.items.some(function (x) { return x.code === code; })) throw new Error('الكود مستخدم لصنف آخر: ' + code);
      if (barcode === undefined || barcode === '') barcode = root.ItemLib.nextBarcode(db.items);
      else if (db.items.some(function (x) { return String(x.barcode || '') === barcode; })) throw new Error('الباركود مستخدم لصنف آخر: ' + barcode);
      var item = {
        id: nid('items'), code: code, barcode: barcode, name: name, unit: String(p.unit || 'قطعة'), cost_price: cost, markup_pct: pct,
        sale_price: sale, warehouse_id: whId, reorder_level: C.round3(p.reorder_level), expiry_date: p.expiry_date || null,
        active: 1, created_at: now, updated_at: now
      };
      db.items.push(item);
      var opening = C.round3(p.opening_qty);
      if (opening) { addStock(item.id, whId, opening); addMove(item.id, whId, opening, 'opening', 'item', item.id, 'رصيد أول المدة', user ? user.id : null); }
      save();
      return { item: itemView(item) };
    },
    'items.delete': function (p) {
      var it = db.items.filter(function (x) { return x.id === Number(p.id); })[0];
      if (!it) throw new Error('الصنف غير موجود');
      var used = db.invoices.some(function (i) { return (i.lines || []).some(function (l) { return l.item_id === it.id; }); });
      if (used) it.active = 0;
      else {
        db.items = db.items.filter(function (x) { return x.id !== it.id; });
        db.stock = db.stock.filter(function (s) { return s.item_id !== it.id; });
        db.moves = db.moves.filter(function (m) { return m.item_id !== it.id; });
      }
      save();
      return { ok: true, soft: used };
    },
    'items.moves': function (p) {
      return {
        moves: db.moves.filter(function (m) { return m.item_id === Number(p.item_id); })
          .sort(function (a, b) { return b.id - a.id; })
          .map(function (m) { return Object.assign({}, m, { warehouse_name: whName(m.warehouse_id) }); })
      };
    },
    'customers.list': function () { return { customers: customersList() }; },
    'customers.save': function (p) {
      var name = String(p.name || '').trim();
      if (!name) throw new Error('اسم العميل مطلوب');
      if (p.id) {
        var c = db.customers.filter(function (x) { return x.id === p.id; })[0];
        if (!c) throw new Error('العميل غير موجود');
        Object.assign(c, { name: name, phone: String(p.phone || ''), address: String(p.address || ''), opening_balance: C.round2(p.opening_balance), notes: String(p.notes || '') });
        save();
        return { customer: c };
      }
      var cust = { id: nid('customers'), name: name, phone: String(p.phone || ''), address: String(p.address || ''), opening_balance: C.round2(p.opening_balance), notes: String(p.notes || ''), active: 1, created_at: root.U.nowLocal() };
      db.customers.push(cust);
      save();
      return { customer: cust };
    },
    'suppliers.list': function () { return { suppliers: suppliersList() }; },
    'suppliers.save': function (p) {
      var name = String(p.name || '').trim();
      if (!name) throw new Error('اسم المورد مطلوب');
      if (p.id) {
        var s = db.suppliers.filter(function (x) { return x.id === p.id; })[0];
        if (!s) throw new Error('المورد غير موجود');
        Object.assign(s, { name: name, phone: String(p.phone || ''), address: String(p.address || ''), opening_balance: C.round2(p.opening_balance), notes: String(p.notes || '') });
        save();
        return { supplier: s };
      }
      var sup = { id: nid('suppliers'), name: name, phone: String(p.phone || ''), address: String(p.address || ''), opening_balance: C.round2(p.opening_balance), notes: String(p.notes || ''), active: 1, created_at: root.U.nowLocal() };
      db.suppliers.push(sup);
      save();
      return { supplier: sup };
    },
    'warehouses.list': function () { return { warehouses: db.warehouses.slice() }; },
    'warehouses.save': function (p) {
      var name = String(p.name || '').trim();
      if (!name) throw new Error('اسم المخزن مطلوب');
      if (p.id) {
        var w = db.warehouses.filter(function (x) { return x.id === p.id; })[0];
        if (!w) throw new Error('المخزن غير موجود');
        w.name = name;
        save();
        return { warehouse: w };
      }
      if (db.warehouses.some(function (x) { return x.name === name; })) throw new Error('يوجد مخزن بنفس الاسم');
      var wh = { id: nid('warehouses'), name: name, is_default: 0, created_at: root.U.nowLocal() };
      db.warehouses.push(wh);
      save();
      return { warehouse: wh };
    },
    'invoices.save': function (p, user) { return { invoice: invoiceSave(p, user) }; },
    'invoices.list': function (p) { return { invoices: invoicesList(p) }; },
    'invoices.get': function (p) { return { invoice: invoiceGet(p.id) }; },
    'invoices.delete': function (p) {
      var inv = db.invoices.filter(function (i) { return i.id === Number(p.id); })[0];
      if (!inv) throw new Error('الفاتورة غير موجودة');
      if (inv.status === 'completed') throw new Error('لا يمكن حذف فاتورة مكتملة — استخدم مرتجع');
      db.invoices = db.invoices.filter(function (i) { return i.id !== inv.id; });
      save();
      return { ok: true };
    },
    'transfers.save': function (p, user) {
      var lines = (p.lines || []).filter(function (l) { return l && l.item_id && C.num(l.qty) > 0; });
      if (!lines.length) throw new Error('أضف صنفاً واحداً على الأقل للتحويل');
      var from = Number(p.from_wh), to = Number(p.to_wh);
      if (!from || !to) throw new Error('اختر المخزن المرسل والمستلم');
      if (from === to) throw new Error('المخزن المرسل والمستلم لازم يكونوا مختلفين');
      var warnings = [];
      lines.forEach(function (l) {
        var it = db.items.filter(function (x) { return x.id === Number(l.item_id); })[0];
        if (!it) return;
        var qty = C.round3(l.qty), before = stockOf(it.id, from);
        if (before < qty) warnings.push('«' + it.name + '» المتاح في المخزن المرسل ' + before + ' فقط');
        addStock(it.id, from, -qty); addMove(it.id, from, -qty, 'transfer_out', 'transfer', null, 'تحويل إلى ' + whName(to), user ? user.id : null);
        addStock(it.id, to, qty); addMove(it.id, to, qty, 'transfer_in', 'transfer', null, 'تحويل من ' + whName(from), user ? user.id : null);
      });
      save();
      return { ok: true, count: lines.length, warnings: warnings };
    },
    'stocktake.save': function (p, user) {
      var wh = Number(p.warehouse_id);
      if (!wh) throw new Error('اختر المخزن');
      var changes = [];
      (p.lines || []).forEach(function (l) {
        if (!l || !l.item_id || l.qty === '' || l.qty === null || l.qty === undefined) return;
        var it = db.items.filter(function (x) { return x.id === Number(l.item_id); })[0];
        if (!it) return;
        var before = stockOf(it.id, wh), counted = C.round3(l.qty), diff = C.round3(counted - before);
        if (!diff) return;
        addStock(it.id, wh, diff);
        addMove(it.id, wh, diff, 'adjust', 'stocktake', null, 'جرد: كان ' + before + ' وبقى ' + counted, user ? user.id : null);
        changes.push({ item_id: it.id, name: it.name, before: before, counted: counted, diff: diff });
      });
      save();
      return { ok: true, changes: changes };
    },
    'stock.moves': function (p) {
      p = p || {};
      var list = (db.moves || []).slice();
      if (p.item_id) list = list.filter(function (m) { return m.item_id === Number(p.item_id); });
      if (p.warehouse_id) list = list.filter(function (m) { return m.warehouse_id === Number(p.warehouse_id); });
      if (p.type) list = list.filter(function (m) { return m.type === p.type; });
      if (p.from) list = list.filter(function (m) { return String(m.created_at).slice(0, 10) >= p.from; });
      if (p.to) list = list.filter(function (m) { return String(m.created_at).slice(0, 10) <= p.to; });
      return { moves: list.sort(function (a, b) { return b.id - a.id; }).slice(0, p.limit || 300).map(function (m) {
        var it = db.items.filter(function (x) { return x.id === m.item_id; })[0] || {};
        return Object.assign({}, m, { item_name: it.name || '', item_code: it.code || '', warehouse_name: whName(m.warehouse_id) });
      }) };
    },
    'stock.warehouse': function (p) {
      var wh = Number(p && p.warehouse_id) || 1;
      return { items: db.items.filter(function (i) { return i.active; }).map(function (i) {
        return { id: i.id, code: i.code, name: i.name, cost_price: i.cost_price, sale_price: i.sale_price, reorder_level: i.reorder_level, qty: stockOf(i.id, wh) };
      }) };
    },
    'payments.list': function (p) {
      p = p || {};
      var kind = p.kind === 'supplier_payment' ? 'supplier_payment' : 'customer_receipt';
      var src = kind === 'supplier_payment' ? db.suppliers : db.customers;
      var list = (db.payments || []).filter(function (x) { return x.kind === kind; });
      if (p.party_id) list = list.filter(function (x) { return x.party_id === Number(p.party_id); });
      if (p.from) list = list.filter(function (x) { return String(x.pay_date).slice(0, 10) >= p.from; });
      if (p.to) list = list.filter(function (x) { return String(x.pay_date).slice(0, 10) <= p.to; });
      return { payments: list.slice().sort(function (a, b) { return b.id - a.id; }).map(function (x) {
        var who = src.filter(function (c) { return c.id === x.party_id; })[0];
        return Object.assign({}, x, { party_name: who ? who.name : '' });
      }) };
    },
    'payments.save': function (p, user) {
      var kind = p.kind === 'supplier_payment' ? 'supplier_payment' : 'customer_receipt';
      var amount = C.round2(p.amount);
      if (!Number(p.party_id)) throw new Error(kind === 'customer_receipt' ? 'اختر العميل' : 'اختر المورد');
      if (amount <= 0) throw new Error('المبلغ لازم يكون أكبر من صفر');
      var rec = { id: nid('payments'), kind: kind, party_type: kind === 'customer_receipt' ? 'customer' : 'supplier', party_id: Number(p.party_id), amount: amount, method: p.method === 'bank' ? 'bank' : 'cash', notes: String(p.notes || ''), pay_date: p.pay_date ? String(p.pay_date) : root.U.todayISO(), user_id: user ? user.id : null, created_at: root.U.nowLocal() };
      db.payments = db.payments || [];
      db.payments.push(rec);
      save();
      return { payment: rec };
    },
    'payments.delete': function (p) {
      db.payments = (db.payments || []).filter(function (x) { return x.id !== Number(p.id); });
      save();
      return { ok: true };
    },
    'expenses.list': function (p) {
      p = p || {};
      var list = db.expenses.slice();
      if (p.from) list = list.filter(function (e) { return String(e.exp_date).slice(0, 10) >= p.from; });
      if (p.to) list = list.filter(function (e) { return String(e.exp_date).slice(0, 10) <= p.to; });
      if (p.q) { var q = String(p.q).toLowerCase(); list = list.filter(function (e) { return (e.name + ' ' + (e.notes || '')).toLowerCase().indexOf(q) >= 0; }); }
      return { expenses: list.sort(function (a, b) { return b.id - a.id; }) };
    },
    'expenses.save': function (p, user) {
      var name = String(p.name || '').trim();
      var amount = C.round2(p.amount);
      if (!name) throw new Error('اسم المصروف مطلوب');
      if (amount <= 0) throw new Error('المبلغ لازم يكون أكبر من صفر');
      if (p.id) {
        var e = db.expenses.filter(function (x) { return x.id === p.id; })[0];
        if (!e) throw new Error('المصروف غير موجود');
        Object.assign(e, { name: name, amount: amount, category: String(p.category || ''), notes: String(p.notes || ''), exp_date: p.exp_date || e.exp_date });
        save();
        return { expense: e };
      }
      var exp = { id: nid('expenses'), name: name, amount: amount, category: String(p.category || ''), notes: String(p.notes || ''), exp_date: p.exp_date || root.U.todayISO(), user_id: user ? user.id : null, created_at: root.U.nowLocal() };
      db.expenses.push(exp);
      save();
      return { expense: exp };
    },
    'expenses.delete': function (p) {
      db.expenses = db.expenses.filter(function (e) { return e.id !== Number(p.id); });
      save();
      return { ok: true };
    },
    'settings': function () { return { settings: Object.assign({}, db.settings) }; },
    'settings.save': function (p) {
      var vals = p.settings || p;
      Object.keys(vals).forEach(function (k) { db.settings[k] = String(vals[k] == null ? '' : vals[k]); });
      save();
      return { settings: Object.assign({}, db.settings) };
    },
    'users.list': function () {
      return { users: db.users.map(function (u) { return { id: u.id, username: u.username, name: u.name, role: u.role, active: u.active, created_at: u.created_at }; }) };
    },
    'users.save': function (p) {
      var username = String(p.username || '').trim();
      if (!username) throw new Error('اسم المستخدم مطلوب');
      if (p.id) {
        var u = db.users.filter(function (x) { return x.id === p.id; })[0];
        if (!u) throw new Error('المستخدم غير موجود');
        u.username = username;
        u.name = String(p.name || u.name);
        u.role = p.role || u.role;
        u.active = p.active === 0 || p.active === false ? 0 : 1;
        if (p.password) u.password = hash(p.password);
        save();
        return { user: { id: u.id, username: u.username, name: u.name, role: u.role, active: u.active } };
      }
      if (!p.password || String(p.password).length < 4) throw new Error('الرقم السري 4 أرقام على الأقل');
      if (db.users.some(function (x) { return x.username === username; })) throw new Error('اسم المستخدم مستخدم بالفعل');
      var nu = { id: nid('users'), username: username, password: hash(p.password), name: String(p.name || username), role: p.role || 'cashier', active: 1, created_at: root.U.nowLocal() };
      db.users.push(nu);
      save();
      return { user: { id: nu.id, username: nu.username, name: nu.name, role: nu.role, active: nu.active } };
    },
    'items.nextBarcode': function () { return { barcode: root.ItemLib.nextBarcode(db.items) }; },
    'items.import': function (p, user) {
      var out = { created: 0, updated: 0, skipped: 0, errors: [] };
      var onExisting = p.on_existing === 'update' ? 'update' : 'skip';
      (p.rows || []).forEach(function (r, idx) {
        var rowNo = Number(r.row_no) || (idx + 2);
        try {
          var existing = null;
          if (r.code) existing = db.items.filter(function (x) { return String(x.code) === String(r.code); })[0] || null;
          if (!existing && r.barcode) existing = db.items.filter(function (x) { return String(x.barcode || '') === String(r.barcode); })[0] || null;
          if (!existing && !r.code && !r.barcode) existing = db.items.filter(function (x) { return String(x.name).trim() === String(r.name || '').trim(); })[0] || null;
          if (existing && onExisting === 'skip') { out.skipped++; return; }
          var payload = {
            id: existing ? existing.id : undefined,
            code: r.code || (existing ? existing.code : ''),
            barcode: r.barcode || (existing ? existing.barcode || '' : ''),
            name: r.name, unit: r.unit, cost_price: r.cost_price, markup_pct: r.markup_pct,
            sale_price: r.sale_price, warehouse_id: r.warehouse_id, reorder_level: r.reorder_level,
            expiry_date: r.expiry_date, opening_qty: existing ? 0 : r.opening_qty
          };
          OPS['items.save'](payload, user);
          if (existing) out.updated++; else out.created++;
        } catch (e) {
          out.errors.push({ row: rowNo, reason: e.message });
        }
      });
      return out;
    },
    'items.bulkPrice': function (p) {
      var ids = (p.ids || []).map(Number);
      if (!ids.length) throw new Error('اختار أصناف الأول');
      var value = C.round2(p.value);
      if (!isFinite(value) || value === 0) throw new Error('اكتب نسبة أو مبلغ مش صفر');
      var n = 0;
      ids.forEach(function (id) {
        var it = db.items.filter(function (x) { return x.id === id; })[0];
        if (!it) return;
        var next = root.ItemLib.applyPrice(it, p.mode, p.field, value);
        it.cost_price = next.cost_price;
        it.sale_price = next.sale_price;
        it.markup_pct = next.markup_pct;
        it.updated_at = root.U.nowLocal();
        n++;
      });
      save();
      return { updated: n };
    },
    'wip.list': function (p) {
      var list = (db.wip || []).slice().sort(function (a, b) { return b.id - a.id; });
      if (p.status) list = list.filter(function (w) { return w.status === p.status; });
      return {
        wip: list.map(function (w) {
          var it = db.items.filter(function (x) { return x.id === w.item_id; })[0] || {};
          return Object.assign({}, w, { item_name: it.name || '', item_code: it.code || '', item_unit: it.unit || '' });
        })
      };
    },
    'wip.save': function (p) {
      db.wip = db.wip || [];
      var itemId = Number(p.item_id);
      if (!itemId) throw new Error('اختار الصنف');
      var qty = C.round3(p.qty);
      if (!(qty > 0)) throw new Error('الكمية لازم تكون أكبر من صفر');
      var row = { id: nid('wip'), item_id: itemId, qty: qty, note: String(p.note || ''), status: 'open', created_at: root.U.nowLocal(), done_at: null };
      db.wip.push(row);
      save();
      return { wip: row };
    },
    'wip.done': function (p, user) {
      var row = (db.wip || []).filter(function (x) { return x.id === Number(p.id); })[0];
      if (!row) throw new Error('السجل مش موجود');
      if (row.status === 'done') throw new Error('الكمية دي اتضافت للمخزن قبل كده');
      var it = db.items.filter(function (x) { return x.id === row.item_id; })[0];
      if (!it) throw new Error('الصنف مش موجود');
      var whId = Number(it.warehouse_id) || 1;
      addStock(row.item_id, whId, row.qty);
      addMove(row.item_id, whId, row.qty, 'wip', 'wip', row.id, 'خروج من تحت التصنيع', user ? user.id : null);
      row.status = 'done';
      row.done_at = root.U.nowLocal();
      save();
      return { ok: true, qty: row.qty, item_id: row.item_id, warehouse_id: whId };
    },
    'wip.delete': function (p) {
      db.wip = (db.wip || []).filter(function (x) { return x.id !== Number(p.id); });
      save();
      return { ok: true };
    },
    'reports.summary': function (p) { return { report: reportSummary(p.from, p.to) }; },
    'backup': function () {
      return { json: JSON.stringify(db, null, 1), filename: 'kasir-demo-' + root.U.todayISO() + '.json' };
    },
    'restore': function (p) {
      var parsed;
      try { parsed = JSON.parse(String(p.text || '')); } catch (e) { throw new Error('الملف مش نسخة احتياطية صالحة'); }
      if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.users)) throw new Error('الملف مش نسخة من برنامج الكاشير');
      db = parsed;
      save();
      return { ok: true, counts: { items: db.items.length, invoices: (db.invoices || []).length } };
    }
  };

  var DemoDB = {
    mode: 'demo',
    init: function () { load(); return DemoDB; },
    call: function (op, params) {
      return new Promise(function (resolve, reject) {
        try {
          var fn = OPS[op];
          if (!fn) throw new Error('عملية غير معروفة: ' + op);
          var user = null;
          try { user = (JSON.parse(localStorage.getItem(SESSION) || 'null') || {}).user; } catch (e) { user = null; }
          resolve(fn(params || {}, user));
        } catch (e) { reject(e); }
      });
    },
    reset: function () { db = seed(); save(); }
  };

  root.DemoDB = DemoDB;
})(window);
