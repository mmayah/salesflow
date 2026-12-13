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

    /* ---------- screens + hooks ---------- */
    screenHooks: {},   /* route -> { after } */
    addScreen: function (name, fn, moduleId, opts) {
      this.screens[name] = fn;
      if (opts && opts.after) this.screenHooks[name] = { after: opts.after };
      return fn;
    },
    screenHook: function (name) { return this.screenHooks[name] || null; },

    /* ---------- actions (data-act handlers owned by modules) ---------- */
    actions: {},
    addActions: function (map) {
      const self = this;
      Object.keys(map || {}).forEach(function (k) { self.actions[k] = map[k]; });
    },
    action: function (name) { return this.actions[name] || null; },

    /* ---------- input handlers (by element id) ---------- */
    inputs: {},
    addInput: function (id, fn) { this.inputs[id] = fn; },
    input: function (id) { return this.inputs[id] || null; },

    /* ---------- module-to-module api ---------- */
    api: {},
    provide: function (name, fn) { this.api[name] = fn; return fn; },
    use: function (name) { return this.api[name]; },

    /* ---------- bridge to the host app (set once by app.js at boot) ---------- */
    app: null,
    bridge: function () {
      const C = this;
      return new Proxy({}, {
        get: function (_, k) { const a = C.app; return a ? a[k] : undefined; },
        set: function (_, k, v) { const a = C.app; if (a) a[k] = v; return true; },
        has: function (_, k) { return !!(C.app && k in C.app); }
      });
    },

    screen: function (name) { return this.screens[name] || null; }
  };

  global.ClinicCore = Core;
})(window);


