/* ============================================================
   وحدة العيادة — تاباتها وصلاحياتها وشاشاتها
   (شاشات العيادة نفسها لسه في app.js — المرحلة (ب) بتنقلها هنا)
   ============================================================ */
(function (C) {
  'use strict';

  C.registerModule({
    id: 'clinic',
    label: 'العيادة',
    edition: 'clinic',
    enabledByDefault: true,
    tabs: [
      { id: 'queue', label: 'الدور', perm: 'queue', order: 1, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>' },
      { id: 'booking', label: 'حجز', perm: 'booking', order: 2, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>' },
      { id: 'patients', label: 'المرضى', perm: 'patients', order: 3, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c0-3.2 2.5-5.2 5.5-5.2s5.5 2 5.5 5.2"/><path d="M16 5.5a3 3 0 010 5.6M17.5 20c0-2.2-.6-3.6-1.7-4.6"/></svg>' },
      { id: 'drugs', label: 'الأدوية', perm: 'drugs', order: 4, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/></svg>' },
      { id: 'reports', label: 'تقارير', perm: 'reports', order: 5, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>' },
      { id: 'settings', label: 'الإعدادات', perm: 'settings', order: 6, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2M12 18.5v2M4.2 7.5l1.7 1M18.1 15.5l1.7 1M4.2 16.5l1.7-1M18.1 8.5l1.7-1"/></svg>' }
    ]
  });
})(window.ClinicCore);


