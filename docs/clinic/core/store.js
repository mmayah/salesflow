/* ============================================================
   Clinic Core — طبقة البيانات (store)
   أي وحدة بتقرأ/تكتب من هنا، مش من الـ db مباشرة.
   ============================================================ */
(function (global) {
  'use strict';
  const Core = global.ClinicCore;
  if (!Core) throw new Error('registry.js لازم يتحمل قبل store.js');

  const listeners = [];
  const COLLECTIONS = ['patients', 'appts', 'visits', 'drugs', 'users', 'audit'];

  Core.store = {
    db: null,
    _save: null,

    attach: function (db) { this.db = db; return this; },
    bindSave: function (fn) { this._save = fn; return this; },

    on: function (fn) { if (typeof fn === 'function') listeners.push(fn); return this; },
    emit: function (what) {
      listeners.forEach(f => { try { f(what); } catch (e) { } });
    },

    list: function (name) {
      if (!this.db) return [];
      if (COLLECTIONS.indexOf(name) !== -1) {
        if (!Array.isArray(this.db[name])) this.db[name] = [];
        return this.db[name];
      }
      return this.db[name] || null;
    },
    byId: function (name, id) {
      const arr = this.list(name);
      return Array.isArray(arr) ? (arr.find(r => r && r.id === id) || null) : null;
    },
    upsert: function (name, rec) {
      if (!rec || !rec.id) throw new Error('record needs id');
      const arr = this.list(name);
      const i = arr.findIndex(r => r && r.id === rec.id);
      if (i === -1) arr.push(rec); else arr[i] = Object.assign({}, arr[i], rec);
      this.emit(name);
      return rec;
    },
    remove: function (name, id) {
      const arr = this.list(name);
      const i = arr.findIndex(r => r && r.id === id);
      if (i !== -1) { arr.splice(i, 1); this.emit(name); return true; }
      return false;
    },
    save: function () {
      if (typeof this._save === 'function') this._save();
      this.emit('save');
    },
    collections: COLLECTIONS.slice()
  };
})(window);


