/* ============================================================
   وحدة المستشفى — الأساس (hospital module)
   ملك نسخة المستشفى. مفيش أي تعديل على core/ ولا modules/clinic/.
   الشاشات بتسجل نفسها هنا، والبيانات بتتخزن في نفس الـ db عن طريق الجسر.
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

  /* ---------- أدوار المستشفى (من غير ما نلمس أدوار العيادة) ----------
     أدوار العيادة بتتسجل في app.js اللي بيتحمّل بعد الوحدات، فبنستنى لحظة التحميل
     وبعدها نضيف صلاحيات المستشفى على الأدوار الموجودة. */
  const HROLES = {
    nurse: { label: 'تمريض', perms: ['queue', 'patients', 'admissions', 'hprint'] },
    pharmacist: { label: 'صيدلي', perms: ['patients', 'pharmacy', 'store', 'hprint'] },
    accountant: { label: 'حسابات', perms: ['patients', 'store', 'pharmacy', 'reports', 'hprint'] }
  };
  const HGRANTS = {
    manager: ['admissions', 'pharmacy', 'store', 'hprint'],
    doctor: ['admissions', 'hprint']
  };
  function applyRoles() {
    if (!C.roles || !C.roles.manager) return false;      /* app.js لسه ماحمّلش */
    Object.keys(HROLES).forEach(function (k) {
      if (C.roles[k]) C.extendRole(k, HROLES[k].perms);
      else C.registerRole(k, HROLES[k]);
    });
    Object.keys(HGRANTS).forEach(function (k) { if (C.roles[k]) C.extendRole(k, HGRANTS[k]); });
    try { if (A.syncRoleMaps) A.syncRoleMaps(); } catch (e) { }
    return true;
  }
  if (!applyRoles()) {
    document.addEventListener('DOMContentLoaded', applyRoles);
    setTimeout(applyRoles, 0);
    setTimeout(applyRoles, 300);
  }

  /* ---------- تسجيل الوحدة ---------- */
  C.registerModule({
    id: 'hospital',
    label: 'المستشفى (تنويم · صيدلية · مخزون)',
    edition: 'hospital',
    enabledByDefault: false,
    tabs: [
      { id: 'admissions', label: 'التنويم', perm: 'admissions', order: 10, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 20V9.5A2.5 2.5 0 015.5 7H9v13"/><path d="M9 12h9.5A2.5 2.5 0 0121 14.5V20"/><path d="M3 20h18"/><circle cx="6.4" cy="10.6" r="1.1"/></svg>' },
      { id: 'pharmacy', label: 'الصيدلية', perm: 'pharmacy', order: 11, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/></svg>' },
      { id: 'store', label: 'المخزون', perm: 'store', order: 12, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8l8-4 8 4v9l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v9"/></svg>' }
    ]
  });

  /* ---------- تجهيز مجموعات البيانات (بنسيب بيانات العيادة زي ما هي) ---------- */
  function ensure() {
    const db = A.db;
    ['departments', 'beds', 'admissions', 'items', 'moves', 'rxs', 'hAudit'].forEach(function (k) {
      if (!Array.isArray(db[k])) db[k] = [];
    });
    if (!db.departments.length) {
      db.departments = [
        { id: A.uid('dp'), name: 'الداخلي' },
        { id: A.uid('dp'), name: 'العناية المركزة' },
        { id: A.uid('dp'), name: 'الطوارئ' }
      ];
      let n = 0;
      db.departments.forEach(function (d, i) {
        const count = i === 1 ? 4 : 10;
        for (let b = 1; b <= count; b++) db.beds.push({ id: A.uid('bd'), deptId: d.id, no: String(b), status: 'free' });
        n += count;
      });
    }
    return db;
  }
  C.provide('hospitalEnsure', ensure);

  /* ---------- رصيد الصنف من الحركات (مش من خانة في الصنف) ---------- */
  function stockQty(itemId) {
    const db = A.db;
    return (db.moves || []).reduce(function (s, m) {
      if (String(m.itemId) !== String(itemId)) return s;
      return s + (m.kind === 'in' ? A.num(m.qty) : -A.num(m.qty));
    }, 0);
  }
  C.provide('hospitalStockQty', stockQty);

  /* ---------- اسم المريض من رقمه ---------- */
  function patName(id) {
    const p = (A.db.patients || []).find(function (x) { return String(x.id) === String(id); });
    return p ? (p.name || '—') : '—';
  }
  function patOf(id) {
    return (A.db.patients || []).find(function (x) { return String(x.id) === String(id); }) || null;
  }
  C.provide('hospitalPatient', patOf);

  /* ---------- ترويسة الطباعة A4 (بنفس هوية البرنامج) ---------- */
  function docHead(title, sub, meta) {
    const c = A.db.clinic || {};
    return '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;border-bottom:2px solid #0f766e;padding-bottom:10px;margin-bottom:12px">' +
      '<div style="display:flex;gap:10px;align-items:center">' + A.logoHTML('rx-logo') +
      '<div><div style="font-size:17px;font-weight:800">' + A.esc(c.name || 'المستشفى') + '</div>' +
      '<div style="font-size:12px;color:#475569">' + A.esc(c.address || '') + (c.phone ? ' · ت: ' + A.esc(c.phone) : '') + '</div></div></div>' +
      '<div style="text-align:left"><div style="font-size:15px;font-weight:800">' + A.esc(title) + '</div>' +
      (sub ? '<div style="font-size:12px;color:#475569">' + A.esc(sub) + '</div>' : '') +
      '<div style="font-size:11px;color:#64748b">' + A.esc(meta || '') + '</div></div>' +
      '</div>';
  }
  C.provide('hospitalDocHead', docHead);

  /* ---------- سجل حركة المستشفى ---------- */
  function log(kind, detail) {
    try {
      const db = ensure();
      db.hAudit.push({ id: A.uid('ha'), at: A.nowISO(), by: ((A.me() || {}).name || (A.me() || {}).user || ''), kind: kind, detail: detail });
      if (db.hAudit.length > 2000) db.hAudit.splice(0, db.hAudit.length - 2000);
    } catch (e) { }
  }
  C.provide('hospitalLog', log);

  /* ---------- بطاقة إحصائية ---------- */
  function stat(n, label, cls) {
    return '<div class="stat' + (cls ? ' ' + cls : '') + '"><b>' + A.esc(String(n)) + '</b><span>' + A.esc(label) + '</span></div>';
  }
  C.provide('hospitalStat', stat);

  /* المجموعات بتتجهز أول ما أي شاشة تفتح (مش وقت تحميل الملف — الـ db لسه مش جاهز) */
})(window.ClinicCore);
