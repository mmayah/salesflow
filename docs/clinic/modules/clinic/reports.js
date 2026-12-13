/* ============================================================
   وحدة العيادة — شاشة التقارير
   (أول شاشة منتقلة من app.js للمرحلة ب — النمط اللي باقي الشاشات هتمشي عليه)
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

  function viewReports() {
    const U = C.ui;
    const store = C.store;
    const d = U.dateKey();
    const appts = store.list('appts');
    const visits = store.list('visits');

    const today = appts.filter(a => a.date === d && a.status !== 'cancelled');
    const paid = today.filter(a => a.paid);
    const total = paid.reduce((s, a) => s + U.num(a.fee), 0);
    const byPay = { cash: 0, card: 0, ins: 0, free: 0 };
    paid.forEach(a => { byPay[a.pay || 'cash'] = (byPay[a.pay || 'cash'] || 0) + U.num(a.fee); });
    const doneCount = today.filter(a => a.status === 'done').length;

    let week = '';
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const k = U.dateKey(dt);
      const day = appts.filter(a => a.date === k && a.status !== 'cancelled');
      const sum = day.filter(a => a.paid).reduce((s, a) => s + U.num(a.fee), 0);
      week += '<div class="r-row"><span>' + U.esc(U.fmtDayShort(k)) + '</span><b>' + day.length + ' مريض · ' + U.money(sum) + '</b></div>';
    }

    const since = U.dateKey(new Date(Date.now() - 30 * 864e5));
    const vs = visits.filter(v => (v.date || '') >= since);
    const drugCount = {};
    vs.forEach(v => (v.lines || []).forEach(l => { if (l.drugName) drugCount[l.drugName] = (drugCount[l.drugName] || 0) + 1; }));
    const topDrugs = Object.keys(drugCount).sort((x, y) => drugCount[y] - drugCount[x]).slice(0, 6);
    const dxCount = {};
    vs.forEach(v => { if (v.diagnosis) dxCount[v.diagnosis] = (dxCount[v.diagnosis] || 0) + 1; });
    const topDx = Object.keys(dxCount).sort((x, y) => dxCount[y] - dxCount[x]).slice(0, 6);

    return '<div class="page">' +
      '<div class="page-head"><h1>التقارير</h1></div>' +
      '<div class="quick"><button class="btn ghost" data-act="print-report">طباعة التقرير (A4)</button></div>' +
      '<div class="hero"><div class="hero-top"><div><div class="hero-hi">' + U.money(total) + '</div>' +
      '<div class="hero-date">محصل اليوم · ' + today.length + ' مريض · ' + doneCount + ' كشف مكتمل</div></div></div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + U.money(byPay.cash) + '</b><span>كاش</span></div>' +
      '<div class="stat"><b>' + U.money(byPay.card) + '</b><span>فيزا</span></div>' +
      '<div class="stat"><b>' + U.money(byPay.ins) + '</b><span>تأمين</span></div>' +
      '<div class="stat"><b>' + U.money(byPay.free) + '</b><span>مجاني</span></div>' +
      '</div></div>' +
      '<div class="card"><h3>آخر ٧ أيام</h3>' + week + '</div>' +
      (U.can('visit') && topDrugs.length ? '<div class="card"><h3>أكتر أدوية اتكتبت (٣٠ يوم)</h3>' +
        topDrugs.map(n => '<div class="r-row"><span>' + U.esc(n) + '</span><b>' + drugCount[n] + '</b></div>').join('') + '</div>' : '') +
      (U.can('visit') && topDx.length ? '<div class="card"><h3>أكتر تشخيصات (٣٠ يوم)</h3>' +
        topDx.map(n => '<div class="r-row"><span>' + U.esc(n) + '</span><b>' + dxCount[n] + '</b></div>').join('') + '</div>' : '') +
      '<div class="card"><h3>أرقام عامة</h3>' +
      '<div class="r-row"><span>عدد المرضى</span><b>' + store.list('patients').length + '</b></div>' +
      '<div class="r-row"><span>عدد الزيارات</span><b>' + visits.length + '</b></div>' +
      '<div class="r-row"><span>عدد الأدوية في القوائم</span><b>' + store.list('drugs').length + '</b></div>' +
      '</div></div>';
  }

function printReport() {
  const c = A.db.clinic, d = A.dateKey();
  const today = A.db.appts.filter(a => a.date === d && a.status !== 'cancelled');
  const paid = today.filter(a => a.paid);
  const total = paid.reduce((s, a) => s + A.num(a.fee), 0);
  const byPay = { cash: 0, card: 0, ins: 0, free: 0 };
  paid.forEach(a => { byPay[a.pay || 'cash'] = (byPay[a.pay || 'cash'] || 0) + A.num(a.fee); });
  const payName = { cash: 'كاش', card: 'فيزا', ins: 'تأمين', free: 'مجاني' };
  let week = '';
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    const k = A.dateKey(dt);
    const day = A.db.appts.filter(a => a.date === k && a.status !== 'cancelled');
    const sum = day.filter(a => a.paid).reduce((s, a) => s + A.num(a.fee), 0);
    week += '<tr><td>' + A.esc(A.fmtDayShort(k)) + '</td><td>' + day.length + '</td><td>' + A.money(sum) + '</td></tr>';
  }
  const since = A.dateKey(new Date(Date.now() - 30 * 864e5));
  const vs = A.db.visits.filter(v => (v.date || '') >= since);
  const drugCount = {};
  vs.forEach(v => (v.lines || []).forEach(l => { if (l.drugName) drugCount[l.drugName] = (drugCount[l.drugName] || 0) + 1; }));
  const topDrugs = Object.keys(drugCount).sort((x, y) => drugCount[y] - drugCount[x]).slice(0, 8);
  const dxCount = {};
  vs.forEach(v => { if (v.diagnosis) dxCount[v.diagnosis] = (dxCount[v.diagnosis] || 0) + 1; });
  const topDx = Object.keys(dxCount).sort((x, y) => dxCount[y] - dxCount[x]).slice(0, 8);

  const html = '<div class="rx-sheet">' +
    '<div class="rx-h"><div class="rx-h-l">' + A.logoHTML('rx-logo') + '<div><div class="rx-cname">' + A.esc(c.name || 'العيادة') + '</div>' +
    '<div class="rx-cdoc">' + A.esc(c.doctor || '') + (c.spec ? ' — ' + A.esc(c.spec) : '') + '</div>' +
    '<div class="rx-cmeta">' + A.esc(c.address || '') + (c.phone ? ' · ت: ' + A.esc(c.phone) : '') + '</div></div></div>' +
    '<div class="rx-h-r"><div class="rx-rx">📊</div></div></div>' +
    '<div class="pf-title">تقرير العيادة</div>' +
    '<div class="rx-pt"><div><b>التاريخ:</b> ' + A.esc(A.fmtDay(d)) + '</div><div><b>مرضى اليوم:</b> ' + today.length + '</div>' +
    '<div><b>كشف مكتمل:</b> ' + today.filter(a => a.status === 'done').length + '</div><div><b>محصل اليوم:</b> ' + A.money(total) + '</div></div>' +
    '<div class="rep-h">تحصيل اليوم حسب طريقة الدفع</div>' +
    '<table class="rx-table"><thead><tr><th>الطريقة</th><th>المبلغ</th></tr></thead><tbody>' +
    ['cash', 'card', 'ins', 'free'].map(k => '<tr><td>' + payName[k] + '</td><td>' + A.money(byPay[k]) + '</td></tr>').join('') +
    '<tr><td><b>الإجمالي</b></td><td><b>' + A.money(total) + '</b></td></tr></tbody></table>' +
    '<div class="rep-h">آخر ٧ أيام</div>' +
    '<table class="rx-table"><thead><tr><th>اليوم</th><th>عدد المرضى</th><th>المحصل</th></tr></thead><tbody>' + week + '</tbody></table>' +
    (topDrugs.length ? '<div class="rep-h">أكتر أدوية اتكتبت (٣٠ يوم)</div>' +
      '<table class="rx-table"><thead><tr><th>الدواء</th><th>عدد المرات</th></tr></thead><tbody>' +
      topDrugs.map(n => '<tr><td>' + A.esc(n) + '</td><td>' + drugCount[n] + '</td></tr>').join('') + '</tbody></table>' : '') +
    (topDx.length ? '<div class="rep-h">أكتر تشخيصات (٣٠ يوم)</div>' +
      '<table class="rx-table"><thead><tr><th>التشخيص</th><th>عدد المرات</th></tr></thead><tbody>' +
      topDx.map(n => '<tr><td>' + A.esc(n) + '</td><td>' + dxCount[n] + '</td></tr>').join('') + '</tbody></table>' : '') +
    '<div class="rx-foot"><div class="rx-sign">إجمالي المرضى: ' + A.db.patients.length + ' · إجمالي الزيارات: ' + A.db.visits.length + '</div>' +
    '<div class="rx-cfoot">' + A.esc(c.footer || (c.name + ' — ' + (c.phone || ''))) + '</div></div>' + '</div>';

  A.beginPrint(html);
}

  C.addScreen('reports', viewReports, 'clinic');
  C.addActions({
    'print-report': async function (el, id) { printReport(); A.audit('طباعة تقرير', ''); },
  });
})(window.ClinicCore);


