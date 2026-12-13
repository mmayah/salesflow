/* ============================================================
   Clinic Core — سجل الوحدات والصلاحيات (module registry)
   الطبقة اللي بتخلي نفس البرنامج يشتغل كعيادة أو هوسبيتال:
   كل وحدة (module) بتسجل نفسها: تاباتها، شاشاتها، صلاحياتها.
   الكور مالوش أي كود خاص بالعيادة أو الهوسبيتال.
   ============================================================ */
(function (global) {
  'use strict';

  const Core = {
    version: '1.0.0',
    roles: {},        /* key -> { label, perms:Set } */
    modules: {},      /* id  -> { id, label, edition, enabledByDefault, tabs[], screens{} } */
    screens: {},      /* route name -> render fn */
    tabs: [],         /* { id, label, icon, perm, module, order } */

    /* ---------- roles / permissions ---------- */
    registerRole: function (key, def) {
      if (!key) throw new Error('role key required');
      this.roles[key] = { key: key, label: (def && def.label) || key, perms: new Set((def && def.perms) || []) };
      return this.roles[key];
    },
    extendRole: function (key, perms) {
      const r = this.roles[key];
      if (!r) throw new Error('unknown role: ' + key);
      (perms || []).forEach(p => r.perms.add(p));
      return r;
    },
    roleLabel: function (key) { return (this.roles[key] && this.roles[key].label) || key || ''; },
    can: function (role, perm) {
      const r = this.roles[role];
      if (!r) return false;
      if (r.perms.has('*')) return true;
      return r.perms.has(perm);
    },

    /* ---------- modules ---------- */
    registerModule: function (def) {
      if (!def || !def.id) throw new Error('module id required');
      const mod = Object.assign({ label: def.id, edition: 'clinic', enabledByDefault: false, tabs: [], screens: {} }, def);
      this.modules[mod.id] = mod;
      (mod.tabs || []).forEach(t => {
        this.tabs.push(Object.assign({ module: mod.id }, t));
      });
      Object.keys(mod.screens || {}).forEach(name => { this.screens[name] = mod.screens[name]; });
      return mod;
    },
    /* شاشة إضافية لوحدة موجودة (بعد التسجيل) */
    addScreen: function (name, fn, moduleId) {
      this.screens[name] = fn;
      return fn;
    },
    isEnabled: function (id, flags) {
      const m = this.modules[id];
      if (!m) return false;
      if (flags && typeof flags[id] === 'boolean') return flags[id];
      return !!m.enabledByDefault;
    },
    enabledModules: function (flags) {
      return Object.keys(this.modules).filter(id => this.isEnabled(id, flags));
    },
    tabsFor: function (role, flags) {
      return this.tabs
        .filter(t => this.isEnabled(t.module, flags) && (!t.perm || this.can(role, t.perm)))
        .sort((a, b) => (a.order || 0) - (b.order || 0));
    },
    screen: function (name) { return this.screens[name] || null; }
  };

  global.ClinicCore = Core;
})(window);
