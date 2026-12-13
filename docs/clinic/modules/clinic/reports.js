/* ============================================================
   وحدة العيادة — شاشة التقارير
   (أول شاشة منتقلة من app.js للمرحلة ب — النمط اللي باقي الشاشات هتمشي عليه)
   ============================================================ */
(function (C) {
  'use strict';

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

  C.addScreen('reports', viewReports, 'clinic');
})(window.ClinicCore);


