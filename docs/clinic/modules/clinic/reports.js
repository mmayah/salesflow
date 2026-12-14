/* ============================================================
   وحدة العيادة — شاشة التقارير
   (أول شاشة منتقلة من app.js للمرحلة ب — النمط اللي باقي الشاشات هتمشي عليه)
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();
  let repDoc = '';   /* فلتر الدكتور في وضع البولي كلينك */
  function docScope() {
    if (!A.db.settings.polyclinic) return '';
    const meU = A.me() || {};
    if (meU.role === 'doctor') return meU.id;
    return repDoc;
  }
  function docsList() { return A.db.users.filter(u => u.role === 'doctor' && u.active !== false); }

  function viewReports() {
    const U = C.ui;
    const store = C.store;
    const d = U.dateKey();
    const scope = docScope();
    const appts = store.list('appts').filter(a => !scope || a.doctorId === scope);
    const visits = store.list('visits').filter(v => !scope || v.doctorId === scope);

    const today = appts.filter(a => a.date === d && a.status !== 'cancelled');
    const paid = today.filter(a => a.paid);
    const total = paid.reduce((s, a) => s + U.num(a.fee), 0);
    const byPay = { cash: 0, card: 0, ins: 0, free: 0 };
    paid.forEach(a => { byPay[a.pay || 'cash'] = (byPay[a.pay || 'cash'] || 0) + U.num(a.fee); });
    const doneCount = today.filter(a => a.status === 'done').length;
    const consults = today.filter(a => a.type === 'consult').length;
    const consultMoney = paid.filter(a => a.type === 'consult').reduce((s, a) => s + U.num(a.fee), 0);
    const exams = today.filter(a => a.type !== 'consult').length;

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
      (A.db.settings.polyclinic && (A.me() || {}).role !== 'doctor' ?
        '<div class="chips" style="margin-bottom:8px">' +
        '<button class="btn sm ' + (scope ? 'ghost' : 'primary') + '" data-act="rep-doc" data-id="">كل الدكاترة</button>' +
        docsList().map(u => '<button class="btn sm ' + (scope === u.id ? 'primary' : 'ghost') + '" data-act="rep-doc" data-id="' + u.id + '">' + U.esc(u.name) + '</button>').join('') +
        '</div>' : '') +
      '<div class="quick"><button class="btn ghost" data-act="print-report">طباعة التقرير (A4)</button>' +
      '<button class="btn ghost" data-act="day-summary">نسخ ملخص اليوم</button></div>' +
      '<div class="card"><h3>ملخص سريع للنهاردة</h3>' +
      '<div class="r-row"><span>مرضى / كشوف / استشارات</span><b>' + today.length + ' · ' + exams + ' · ' + consults + '</b></div>' +
      '<div class="r-row"><span>محصل (كاش + فيزا + تأمين)</span><b>' + U.money(total) + '</b></div>' +
      '<div class="r-row"><span>لسه في الانتظار</span><b>' + today.filter(a => a.status === 'waiting').length + '</b></div>' +
      '<div class="muted" style="font-size:12.5px;padding:0 4px 4px">زر «نسخ ملخص اليوم» بينسخ الأرقام كنص جاهز تبعته للمدير على واتساب.</div>' +
      '</div>' +
      '<div class="hero"><div class="hero-top"><div><div class="hero-hi">' + U.money(total) + '</div>' +
      '<div class="hero-date">محصل اليوم · ' + today.length + ' مريض · ' + doneCount + ' كشف مكتمل</div>' +
      (consultMoney > 0 ? '<div class="hero-date">منها استشارة: ' + U.money(consultMoney) + ' (' + consults + ')</div>' : '') +
      '</div></div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + U.money(byPay.cash) + '</b><span>كاش</span></div>' +
      '<div class="stat"><b>' + U.money(byPay.card) + '</b><span>فيزا</span></div>' +
      '<div class="stat"><b>' + U.money(byPay.ins) + '</b><span>تأمين</span></div>' +
      '<div class="stat"><b>' + U.money(byPay.free) + '</b><span>مجاني</span></div>' +
      '</div></div>' +
      (insCard(U) ) +
      (A.db.settings.polyclinic && !scope ? '<div class="card"><h3>حساب كل دكتور النهاردة</h3>' +
        (docsList().length ? docsList().map(u => {
          const mine = today.filter(a => a.doctorId === u.id);
          const sum = mine.filter(a => a.paid).reduce((s, a) => s + U.num(a.fee), 0);
          return '<div class="r-row"><span>' + U.esc(u.name) + ' · ' + mine.length + ' مريض</span><b>' + U.money(sum) + '</b></div>';
        }).join('') : '<div class="muted" style="font-size:12.5px">ضيف الدكاترة من «المستخدمين والصلاحيات» وهتلاقي حساب كل واحد هنا.</div>') +
        '</div>' : '') +
      '<div class="card"><h3>آخر ٧ أيام</h3>' + week + '</div>' +
      (U.can('visit') && topDrugs.length ? '<div class="card"><h3>أكتر أدوية اتكتبت (٣٠ يوم)</h3>' +
        topDrugs.map(n => '<div class="r-row"><span>' + U.esc(n) + '</span><b>' + drugCount[n] + '</b></div>').join('') + '</div>' : '') +
      (U.can('visit') && topDx.length ? '<div class="card"><h3>أكتر تشخيصات (٣٠ يوم)</h3>' +
        topDx.map(n => '<div class="r-row"><span>' + U.esc(n) + '</span><b>' + dxCount[n] + '</b></div>').join('') + '</div>' : '') +
      '<div class="card"><h3>أرقام عامة</h3>' +
      '<div class="r-row"><span>كشوف النهاردة</span><b>' + exams + '</b></div>' +
      '<div class="r-row"><span>استشارات النهاردة (جوّه الإيراد)</span><b>' + consults + (consultMoney > 0 ? ' · ' + U.money(consultMoney) : '') + '</b></div>' +
      '<div class="r-row"><span>عدد المرضى</span><b>' + store.list('patients').length + '</b></div>' +
      '<div class="r-row"><span>عدد الزيارات</span><b>' + visits.length + '</b></div>' +
      '<div class="r-row"><span>عدد الأدوية في القوائم</span><b>' + store.list('drugs').length + '</b></div>' +
      '</div></div>';
  }

/* ---------- التأمين: مستحقات الشركات + تقرير مطالبات ---------- */
function monthKey() { return A.dateKey().slice(0, 7); }
function claimsOf(insId, monthOnly) {
  const m = monthKey();
  return A.db.appts.filter(a => a.insurerId && a.status !== 'cancelled' &&
    (!insId || a.insurerId === insId) && (!monthOnly || String(a.date || '').slice(0, 7) === m));
}
function insCard(U) {
  const list = A.db.insurers || [];
  if (!list.length) return '';
  const rows = list.map(x => {
    const c = claimsOf(x.id, false);
    const company = c.reduce((s, a) => s + A.num(a.companyShare), 0);
    const got = c.filter(a => a.claimPaid).reduce((s, a) => s + A.num(a.companyShare), 0);
    const patient = c.reduce((s, a) => s + A.num(a.patientShare != null ? a.patientShare : 0), 0);
    return '<div class="r-row"><span>' + U.esc(x.name) + ' · ' + c.length + ' حالة' +
      '<div class="muted" style="font-size:11.5px">حصة المرضى ' + U.money(patient) + ' · اتحصل ' + U.money(got) + '</div></span>' +
      '<b>' + U.money(company) + '</b>' +
      '<button class="btn sm ghost" data-act="print-claims" data-id="' + x.id + '">مطالبة</button></div>';
  }).join('');
  return '<div class="card"><h3>مستحقات شركات التأمين</h3>' + rows +
    '<div class="muted" style="font-size:11.5px;padding:6px 4px">الرقم الكبير = إجمالي حصة الشركة من كل الحالات. «مطالبة» بتطبع كشف بالحالات الشهرية.</div></div>';
}
function printClaims(insId) {
  const ins = A.insurerOf(insId);
  const c = claimsOf(insId, true).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const total = c.reduce((s, a) => s + A.num(a.fee), 0);
  const company = c.reduce((s, a) => s + A.num(a.companyShare), 0);
  const patient = c.reduce((s, a) => s + A.num(a.patientShare != null ? a.patientShare : a.fee), 0);
  const html = '<div class="rx-sheet">' +
    '<div class="rx-h"><div class="rx-h-l">' + A.logoHTML('rx-logo') +
    '<div><div class="rx-cname">' + A.esc(A.db.clinic.name || 'العيادة') + '</div>' + A.doctorCardHTML(A.doctorOf({})) + '</div></div></div>' +
    '<div class="pf-title">مطالبة تأمين — ' + A.esc(ins ? ins.name : 'كل الشركات') + '</div>' +
    '<div class="rep-h">شهر ' + A.esc(monthKey()) + ' · ' + c.length + ' حالة</div>' +
    '<table class="rx-table"><thead><tr><th>#</th><th>المريض</th><th>التاريخ</th><th>الإجمالي</th><th>حصة الشركة</th><th>حصة المريض</th><th>الحالة</th></tr></thead><tbody>' +
    c.map((a, i) => {
      const p = A.patient(a.patientId) || {};
      return '<tr><td>' + (i + 1) + '</td><td>' + A.esc(p.name || '') + '</td><td>' + A.esc(String(a.date || '').slice(0, 10)) + '</td>' +
        '<td>' + A.money(a.fee) + '</td><td>' + A.money(a.companyShare || 0) + '</td><td>' + A.money(a.patientShare != null ? a.patientShare : a.fee) + '</td>' +
        '<td>' + (a.claimPaid ? 'اتحصلت' : 'مستحقة') + '</td></tr>';
    }).join('') +
    '</tbody></table>' +
    '<div class="rep-h">الإجماليات</div>' +
    '<table class="rx-table"><tbody>' +
    '<tr><td>إجمالي الفواتير</td><td>' + A.money(total) + '</td></tr>' +
    '<tr><td><b>حصة الشركة (المطالبة)</b></td><td><b>' + A.money(company) + '</b></td></tr>' +
    '<tr><td>حصة المرضى</td><td>' + A.money(patient) + '</td></tr>' +
    '</tbody></table>' +
    '<div class="rx-foot"><div class="rx-sign">توقيع وختم الطبيب: ____________</div>' + A.stampHTML('rx-stamp') + '</div>' +
    '</div>';
  A.beginPrint(html);
  A.audit('طباعة مطالبة تأمين', ins ? ins.name : 'كل الشركات');
}

function printReport() {
  const c = A.db.clinic, d = A.dateKey();
  const scope = docScope();
  const scopeName = scope ? ((A.db.users.find(u => u.id === scope) || {}).name || '') : '';
  const today = A.db.appts.filter(a => a.date === d && a.status !== 'cancelled' && (!scope || a.doctorId === scope));
  const paid = today.filter(a => a.paid);
  const total = paid.reduce((s, a) => s + A.num(a.fee), 0);
  const byPay = { cash: 0, card: 0, ins: 0, free: 0 };
  paid.forEach(a => { byPay[a.pay || 'cash'] = (byPay[a.pay || 'cash'] || 0) + A.num(a.fee); });
  const consultCount = today.filter(a => a.type === 'consult' && a.paid).length;
  const consultMoney = paid.filter(a => a.type === 'consult').reduce((s, a) => s + A.num(a.fee), 0);
  const payName = { cash: 'كاش', card: 'فيزا', ins: 'تأمين', free: 'مجاني' };
  let week = '';
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    const k = A.dateKey(dt);
    const day = A.db.appts.filter(a => a.date === k && a.status !== 'cancelled' && (!scope || a.doctorId === scope));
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
    '<div class="pf-title">تقرير العيادة' + (scopeName ? ' — د. ' + A.esc(scopeName) : '') + '</div>' +
    '<div class="rx-pt"><div><b>التاريخ:</b> ' + A.esc(A.fmtDay(d)) + '</div><div><b>مرضى اليوم:</b> ' + today.length + '</div>' +
    '<div><b>كشف مكتمل:</b> ' + today.filter(a => a.status === 'done').length + '</div><div><b>محصل اليوم:</b> ' + A.money(total) + '</div></div>' +
    '<div class="rep-h">تحصيل اليوم حسب طريقة الدفع</div>' +
    '<table class="rx-table"><thead><tr><th>الطريقة</th><th>المبلغ</th></tr></thead><tbody>' +
    ['cash', 'card', 'ins', 'free'].map(k => '<tr><td>' + payName[k] + '</td><td>' + A.money(byPay[k]) + '</td></tr>').join('') +
    '<tr><td><b>الإجمالي</b></td><td><b>' + A.money(total) + '</b></td></tr>' +
    (consultMoney > 0 ? '<tr><td>منها استشارة (' + consultCount + ')</td><td>' + A.money(consultMoney) + '</td></tr>' : '') +
    '</tbody></table>' +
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
  function daySummaryText() {
    const U = C.ui, d = U.dateKey();
    const appts = A.db.appts.filter(a => a.date === d && a.status !== 'cancelled');
    const paid = appts.filter(a => a.paid);
    const total = paid.reduce((s, a) => s + U.num(a.fee), 0);
    const consults = appts.filter(a => a.type === 'consult').length;
    const waiting = appts.filter(a => a.status === 'waiting').length;
    const done = appts.filter(a => a.status === 'done').length;
    const since = U.dateKey(new Date(Date.now() - 30 * 864e5));
    const dx = {};
    A.db.visits.filter(v => (v.date || '') >= since).forEach(v => { if (v.diagnosis) dx[v.diagnosis] = (dx[v.diagnosis] || 0) + 1; });
    const topDx = Object.keys(dx).sort((x, y) => dx[y] - dx[x]).slice(0, 3);
    return (A.db.clinic.name || 'العيادة') + ' — ملخص ' + U.fmtDay(d) + '\n' +
      '• المرضى: ' + appts.length + ' (كشوف ' + (appts.length - consults) + ' · استشارات ' + consults + ')\n' +
      '• خلصوا: ' + done + ' · لسه مستنيين: ' + waiting + '\n' +
      '• المحصل: ' + U.money(total) + '\n' +
      (topDx.length ? '• أكتر تشخيصات الشهر: ' + topDx.map(n => n + ' (' + dx[n] + ')').join('، ') + '\n' : '') +
      '— من برنامج العيادة';
  }
  C.addActions({
    'print-report': async function (el, id) { printReport(); A.audit('طباعة تقرير', ''); },
    'rep-doc': async function (el, id) { repDoc = id || ''; A.render(); },
    'claim-paid': async function (el, id) {
      const a = A.apptOf(id); if (!a) return;
      a.claimPaid = !a.claimPaid; a.updatedAt = A.nowISO(); A.save(); A.render();
      A.audit(a.claimPaid ? 'تحصيل مطالبة من شركة' : 'إلغاء تحصيل مطالبة', (A.patient(a.patientId) || {}).name || '');
    },
    'print-claims': async function (el, id) { printClaims(id || ''); },
    'day-summary': async function (el, id) {
      const t = daySummaryText();
      let ok = false;
      try {
        const ta = document.createElement('textarea'); ta.value = t;
        ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        ok = document.execCommand('copy'); ta.remove();
      } catch (e) { ok = false; }
      if (!ok) { try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { ok = false; } }
      if (ok) { A.toast('ملخص اليوم اتنسخ — ابعته للمدير'); A.audit('نسخ ملخص اليوم', ''); }
      else A.uiAlert('info', 'ملخص اليوم', t);
    },
  });
})(window.ClinicCore);


