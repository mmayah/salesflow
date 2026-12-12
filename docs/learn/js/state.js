/* نجّوم المذاكرة — حفظ التقدّم في الجهاز (localStorage) + أكتر من طالب على نفس الجهاز */
(function () {
  var KEY = 'nogoom_profiles_v2';
  var OLD = 'nogoom_state_v1';
  var BAK = KEY + '_bak';            // نسخة احتياطية دوّارة (الحالة اللي قبل آخر حفظ)
  var SNAP = KEY + '_snap_';         // نسخة يومية تلقائية (آخر ٣ أيام)
  /* ملاحظة مهمة: مفتاح التخزين KEY عمره ما يتغيّر — تغييره بيفصل تقدّم التلميذ عند التحديث */

  function blank(name, avatar) {
    return {
      id: '', name: name || '', avatar: avatar || 'svg:fox', grade: 'g5', coins: 0,
      streak: { count: 0, last: '' },
      stars: {}, unlocked: {}, topics: {},
      badges: [], games: {}, answered: 0, correct: 0,
      muted: false,
      review: {},                                   // مفتاح السؤال -> { g, s, si, qi, due, level, cs }
      daily: { date: '', done: false, score: 0 },
      exams: [],                                    // { date, g, s, score, total }
      plan: null,                                   // { exam, made, days:[{date, items:[{sid,name,si,title}]}] }
      planNote: '',                                 // آخر يوم اتذكر فيه
      arcade: {},                                   // لعبة الأركيد -> أفضل نجوم (٠-٣)
      mastery: {},                                  // سؤال -> { f: 1 لو اتحل من أول مرة }
      week: { k: '', s: 0 },
      wk: { k: '', q: 0, c: 0, min: 0, t: {} },
      settings: { theme: 'blue', night: false, limitMinutes: 0, goalStages: 0, usedDate: '', usedMinutes: 0, stagesToday: 0, parentAlert: '' },
      created: ''
    };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(n) { return ('0' + n).slice(-2); }
  function dayStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dayStr(new Date()); }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return dayStr(d); }
  function yesterday() { return addDays(-1); }
  function uid() { return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }

  var DB = null;

  function normalize(p) {
    var b = blank();
    for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k) && typeof p[k] === 'undefined') p[k] = b[k];
    if (!p.streak || typeof p.streak.count !== 'number') p.streak = { count: 0, last: '' };
    if (!p.review || typeof p.review !== 'object') p.review = {};
    if (!p.daily || typeof p.daily !== 'object') p.daily = { date: '', done: false, score: 0 };
    if (!p.exams || !Array.isArray(p.exams)) p.exams = [];
    if (!p.arcade || typeof p.arcade !== 'object') p.arcade = {};
    if (!p.mastery || typeof p.mastery !== 'object') p.mastery = {};
    if (!p.week || typeof p.week !== 'object') p.week = { k: '', s: 0 };
    if (!p.wk || typeof p.wk !== 'object') p.wk = { k: '', q: 0, c: 0, min: 0, t: {} };
    if (!p.wk.t || typeof p.wk.t !== 'object') p.wk.t = {};
    if (!p.settings || typeof p.settings !== 'object') p.settings = blank().settings;
    var sd = blank().settings;
    for (var s in sd) if (Object.prototype.hasOwnProperty.call(sd, s) && typeof p.settings[s] === 'undefined') p.settings[s] = sd[s];
    if (!p.id) p.id = uid();
    if (!p.created) p.created = today();
    return p;
  }

  function quarantine(raw) {
    /* بنحتفظ بالنسخة التالفة في مفتاح لوحده بدل ما نمسحها — عشان نقدر نرجع أي حاجة منها */
    try { if (raw) localStorage.setItem('nogoom_db_broken_' + Date.now(), String(raw).slice(0, 200000)); } catch (e) {}
  }
  function parseDB(raw) {
    if (!raw) return null;
    try {
      var d = JSON.parse(raw);
      if (d && d.items && d.active && d.items[d.active]) {
        for (var id in d.items) d.items[id] = normalize(d.items[id]);
        return d;
      }
    } catch (e) {}
    return null;
  }
  function loadDB() {
    if (DB) return DB;
    var raw = null, bak = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    try { bak = localStorage.getItem(BAK); } catch (e) { bak = null; }
    var d = parseDB(raw);
    if (d) { DB = d; return DB; }
    if (raw) quarantine(raw);
    /* الأساسي ضاع أو بايظ: نرجّع من النسخة الاحتياطية بدل ما نبدأ من الصفر */
    var b = parseDB(bak);
    if (!b) {
      var b2 = null;
      try { b2 = localStorage.getItem(BAK + '2'); } catch (e) { b2 = null; }
      b = parseDB(b2);
      if (b2 && !b) quarantine(b2);
    }
    if (!b) {
      /* آخر حل: أحدث نسخة يومية محفوظة */
      try {
        var snaps = [];
        for (var i = 0; i < localStorage.length; i++) {
          var sk = localStorage.key(i);
          if (sk && sk.indexOf(SNAP) === 0) snaps.push(sk);
        }
        snaps.sort();
        for (var j = snaps.length - 1; j >= 0 && !b; j--) b = parseDB(localStorage.getItem(snaps[j]));
      } catch (e) {}
    }
    if (b) {
      DB = b;
      try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {}
      try { localStorage.setItem(BAK, JSON.stringify(b)); } catch (e) {}
      try { window.__restoredFromBackup = true; } catch (e) {}
      return DB;
    }
    if (bak) quarantine(bak);
    // ترحيل من النسخة القديمة (ملف واحد)
    var old = null;
    try { old = localStorage.getItem(OLD); } catch (e) {}
    var p = blank();
    if (old) {
      try {
        var o = JSON.parse(old);
        for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && k !== 'id') p[k] = o[k];
      } catch (e) {}
    }
    p.id = uid();
    DB = { active: p.id, items: {} };
    try { DB.items[p.id] = normalize(p); } catch (e) { DB.items[p.id] = p; }
    saveDB();
    return DB;
  }
  /* الحفظ مؤجل: الضغط على زرار (زي شراء لعبة) مايقفش على كتابة localStorage */
  var saveTimer = null;
  function snapToday(json) {
    try {
      var k = SNAP + today();
      /* نسخة اليوم بتتحدّث لأفضل حالة وصلها النهاردة (مش أول حالة بس) */
      var old = null;
      try { old = localStorage.getItem(k); } catch (e) { old = null; }
      var oldS = 0, newS = 0;
      try { var od = parseDB(old); if (od) for (var oid in od.items) oldS += totalStarsOf(od.items[oid]); } catch (e) {}
      try { var nd = JSON.parse(json); if (nd && nd.items) for (var nid in nd.items) newS += totalStarsOf(nd.items[nid]); } catch (e) {}
      if (!old || newS >= oldS) localStorage.setItem(k, json);
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var kk = localStorage.key(i);
        if (kk && kk.indexOf(SNAP) === 0) keys.push(kk);
      }
      keys.sort();
      while (keys.length > 3) { try { localStorage.removeItem(keys.shift()); } catch (e) {} }
    } catch (e) {}
  }
  function writeNow() {
    try {
      var json = JSON.stringify(DB);
      var prev = null;
      try { prev = localStorage.getItem(KEY); } catch (e) { prev = null; }
      try { localStorage.setItem(KEY, json); } catch (e) {}
      /* BAK = آخر حالة سليمة اتكتبت (لو الأساسي اتقطع أو اتقرص)
         BAK2 = الحالة اللي قبلها (لو الأساسي اتكتب فيه كلام غلط من البرنامج نفسه) */
      try { localStorage.setItem(BAK, json); } catch (e) {}
      if (prev && prev.length > 2) { try { localStorage.setItem(BAK + '2', prev); } catch (e) {} }
      snapToday(json);
    } catch (e) {}
  }
  function saveDB() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = null; writeNow(); }, 0);
  }
  function flushDB() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; writeNow(); }
  }
  window.addEventListener('pagehide', flushDB);
  window.addEventListener('beforeunload', flushDB);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flushDB(); });
  function active() { var d = loadDB(); return d.items[d.active]; }

  var S = null;
  function load() {
    if (!S) {
      try { S = active(); } catch (e) {
        try { quarantine(''); } catch (e2) {}
        S = blank(); S.id = uid(); DB = { active: S.id, items: {} }; DB.items[S.id] = S;
      }
    }
    return S;
  }
  function save() { saveDB(); }

  function reset() {
    var d = loadDB(), cur = d.items[d.active];
    var fresh = blank(cur.name, cur.avatar);
    fresh.id = cur.id; fresh.created = cur.created;
    fresh.settings = cur.settings;                    // إعدادات الأهل والتخصيص تفضل زي ما هي
    fresh.muted = cur.muted;
    d.items[d.active] = fresh;
    S = fresh;
    saveDB();
  }

  var INTERVALS = [1, 7];   /* غلط → بكرة، صح مرة → بعد أسبوع، صح مرتين ورا بعض → يخرج */

  var Store = {
    get: load, save: save, reset: reset, today: today, addDays: addDays,

    /* ---------- ملفات الطلاب ---------- */
    list: function () {
      var d = loadDB(), out = [];
      for (var id in d.items) {
        var p = d.items[id];
        out.push({ id: id, name: p.name || 'لاعب', avatar: p.avatar || 'svg:fox', active: id === d.active, stars: totalStarsOf(p), coins: p.coins || 0 });
      }
      return out;
    },
    activeId: function () { return loadDB().active; },
    createProfile: function (name, avatar) {
      var d = loadDB();
      var p = normalize(blank(name, avatar));
      d.items[p.id] = p; d.active = p.id;
      S = p; saveDB();
      return p;
    },
    switchTo: function (id) {
      var d = loadDB();
      if (!d.items[id]) return false;
      d.active = id; S = d.items[id]; saveDB();
      return true;
    },
    removeProfile: function (id) {
      var d = loadDB();
      var ids = Object.keys(d.items);
      if (ids.length <= 1) return false;
      delete d.items[id];
      if (d.active === id) { d.active = Object.keys(d.items)[0]; S = d.items[d.active]; }
      saveDB();
      return true;
    },
    setAvatar: function (av) { var p = load(); p.avatar = av; save(); },

    /* ---------- الأساسيات ---------- */
    addCoins: function (n) { var p = load(); p.coins = Math.max(0, p.coins + n); save(); return p.coins; },
    starKey: function (g, s, i) { return g + '|' + s + '|' + i; },
    getStars: function (g, s, i) { return load().stars[Store.starKey(g, s, i)] || 0; },
    setStars: function (g, s, i, n) {
      var p = load(), k = Store.starKey(g, s, i), old = p.stars[k] || 0;
      if (old < n) {
        p.stars[k] = n;
        var wk = Store.weekKey();
        if (!p.week || p.week.k !== wk) p.week = { k: wk, s: 0 };
        p.week.s = (p.week.s || 0) + (n - old);
      }
      save();
    },
    weekKey: function () {
      var d = new Date(), day = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - day);
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    },
    weekStars: function () { var p = load(); return (p.week && p.week.k === Store.weekKey()) ? (p.week.s || 0) : 0; },
    weekBoard: function () {
      var d = loadDB(), wk = Store.weekKey(), out = [];
      for (var id in d.items) {
        var p = d.items[id], w = (p.week && p.week.k === wk) ? (p.week.s || 0) : 0;
        out.push({ id: id, name: p.name || 'لاعب', avatar: p.avatar || 'svg:fox', stars: w, active: id === d.active });
      }
      out.sort(function (a, b) { return b.stars - a.stars; });
      return out;
    },
    subjectStars: function (g, s, stages) { var t = 0, p = load(); for (var i = 0; i < stages; i++) t += p.stars[Store.starKey(g, s, i)] || 0; return t; },
    totalStars: function () { return totalStarsOf(load()); },
    unlockedCount: function (g, s) { return load().unlocked[g + '|' + s] || 1; },
    isOpen: function (g, s, i) { return i < Store.unlockedCount(g, s); },
    openNext: function (g, s, i) {
      var p = load(), k = g + '|' + s, cur = p.unlocked[k] || 1;
      if (cur < i + 2) p.unlocked[k] = i + 2;
      save();
    },
    recordTopic: function (g, s, topic, ok) {
      var p = load(), k = g + '|' + s + '|' + topic;
      var t = p.topics[k] || { c: 0, w: 0 };
      if (ok) t.c++; else t.w++;
      p.topics[k] = t;
      p.answered++; if (ok) p.correct++;
      var wk = Store.weekKey();
      if (!p.wk || p.wk.k !== wk) p.wk = { k: wk, q: 0, c: 0, min: 0, t: {} };
      if (!p.wk.t) p.wk.t = {};
      var tk = g + '|' + s + '|' + topic;
      var tw = p.wk.t[tk] || { c: 0, w: 0 };
      if (ok) tw.c++; else tw.w++;
      p.wk.t[tk] = tw;
      p.wk.q++; if (ok) p.wk.c++;
      save();
    },
    weekReport: function () {
      var p = load(), wk = Store.weekKey();
      var fresh = p.wk && p.wk.k === wk;
      var q = fresh ? (p.wk.q || 0) : 0, c = fresh ? (p.wk.c || 0) : 0, min = fresh ? (p.wk.min || 0) : 0;
      var src = fresh && p.wk.t ? p.wk.t : p.topics;
      var rows = [];
      for (var k in src) {
        var parts = k.split('|'), t = src[k], tot = t.c + t.w;
        if (!tot) continue;
        rows.push({ g: parts[0], s: parts[1], topic: parts[2] || '', total: tot, correct: t.c, acc: t.c / tot });
      }
      rows.sort(function (a, b) { return b.acc - a.acc || b.total - a.total; });
      return { key: wk, fresh: !!fresh, q: q, c: c, min: min, rows: rows };
    },
    touchStreak: function () {
      var p = load(), t = today(), y = yesterday();
      if (p.streak.last === t) return p.streak.count;
      p.streak.count = (p.streak.last === y) ? p.streak.count + 1 : 1;
      p.streak.last = t; save();
      return p.streak.count;
    },
    award: function (id) { var p = load(); if (p.badges.indexOf(id) === -1) { p.badges.push(id); save(); return true; } return false; },
    has: function (id) { return load().badges.indexOf(id) !== -1; },
    topicsFor: function (g, s) {
      var out = [], pre = g + '|' + s + '|', p = load();
      for (var k in p.topics) {
        if (k.indexOf(pre) === 0) {
          var t = p.topics[k], tot = t.c + t.w;
          out.push({ topic: k.slice(pre.length), c: t.c, w: t.w, total: tot, acc: tot ? t.c / tot : 0 });
        }
      }
      return out;
    },

    /* ---------- المراجعة الذكية ---------- */
    reviewKey: function (g, s, si, qi) { return g + '|' + s + '|' + si + '|' + qi; },
    addReview: function (g, s, si, qi, dueToday) {
      var p = load(), k = Store.reviewKey(g, s, si, qi);
      var it = p.review[k] || { g: g, s: s, si: si, qi: qi, due: '', level: 0, cs: 0 };
      it.due = dueToday ? today() : addDays(INTERVALS[0]);
      it.level = 0; it.cs = 0;
      p.review[k] = it; save();
      return it;
    },
    reviewCount: function () { return Object.keys(load().review).length; },
    reviewDue: function () {
      var p = load(), t = today(), out = [];
      for (var k in p.review) { var it = p.review[k]; if (!it.due || it.due <= t) out.push(it); }
      return out;
    },
    reviewAnswer: function (key, ok) {
      var p = load(), it = p.review[key];
      if (!it) return;
      if (ok) {
        it.cs = (it.cs || 0) + 1;
        if (it.cs >= 2) { delete p.review[key]; save(); return 'done'; }
        it.level = Math.min((it.level || 0) + 1, INTERVALS.length - 1);
        it.due = addDays(INTERVALS[it.level]);
      } else {
        it.cs = 0; it.level = 0;
        it.due = addDays(INTERVALS[0]);
      }
      p.review[key] = it; save();
      return it.cs >= 2 ? 'done' : 'again';
    },

    /* ---------- تحدي اليوم ---------- */
    dailyState: function () {
      var p = load();
      if (!p.daily || typeof p.daily !== 'object') p.daily = { date: today(), done: false, score: 0, streak: 0 };
      if (p.daily.date !== today()) {
        var keep = (p.daily.date === yesterday() && p.daily.done) ? (p.daily.streak || 0) : 0;
        p.daily = { date: today(), done: false, score: 0, streak: keep };
        save();
      }
      if (typeof p.daily.streak !== 'number') { p.daily.streak = 0; save(); }
      return p.daily;
    },
    dailyDone: function (score, coins) {
      var p = load();
      var streak = (p.daily && typeof p.daily.streak === 'number' ? p.daily.streak : 0) + 1;
      p.daily = { date: today(), done: true, score: score, streak: streak };
      p.coins = Math.max(0, p.coins + (coins || 0));
      save();
      return p.daily;
    },
    dailyStreak: function () { var d = Store.dailyState(); return d.streak || 0; },

    /* ---------- الامتحانات ---------- */
    addExam: function (rec) {
      var p = load();
      p.exams.unshift(rec);
      p.exams = p.exams.slice(0, 30);
      save();
    },
    exams: function () { return load().exams || []; },

    /* ---------- خطة المذاكرة ---------- */
    planGet: function () { return load().plan || null; },
    planSet: function (pl) { var p = load(); p.plan = pl; save(); return pl; },
    planClear: function () { var p = load(); p.plan = null; save(); },
    planNoteGet: function () { return load().planNote || ''; },
    planNoteSet: function (d) { var p = load(); p.planNote = d; save(); },

    /* ---------- الإتقان ---------- */
    masteryKey: function (g, s, si, qi) { return g + '|' + s + '|' + si + '|' + qi; },
    setMastery: function (g, s, si, qi, first) {
      var p = load();
      p.mastery[Store.masteryKey(g, s, si, qi)] = { f: first ? 1 : 0 };
      save();
    },
    stageMastered: function (g, s, si) {
      var p = load(), pre = g + '|' + s + '|' + si + '|', n = 0;
      for (var k in p.mastery) if (k.indexOf(pre) === 0) n++;
      return n;
    },
    masteryStats: function () {
      var p = load(), first = 0, rep = 0;
      for (var k in p.mastery) { if (p.mastery[k].f) first++; else rep++; }
      return { first: first, repeat: rep, weak: Object.keys(p.review).length };
    },

    /* ---------- ألعاب النجوم ---------- */
    stageStars: function () {
      var p = load(), t = 0;
      for (var k in p.stars) if (k.indexOf('arcade|') !== 0) t += p.stars[k] || 0;
      return t;
    },
    arcadeStars: function (id) { return load().arcade[id] || 0; },
    setArcade: function (id, n) {
      var p = load();
      if ((p.arcade[id] || 0) < n) { p.arcade[id] = n; save(); return true; }
      return false;
    },

    /* ---------- إعدادات الأهل ---------- */
    settings: function () { return load().settings; },
    setSettings: function (patch) {
      var p = load(), s = p.settings;
      for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) s[k] = patch[k];
      save();
      return s;
    },
    bumpMinutes: function (n) {
      var p = load(), s = p.settings, t = today();
      if (s.usedDate !== t) { s.usedDate = t; s.usedMinutes = 0; s.stagesToday = 0; }
      s.usedMinutes += n;
      var wk = Store.weekKey();
      if (!p.wk || p.wk.k !== wk) p.wk = { k: wk, q: 0, c: 0, min: 0, t: {} };
      p.wk.min = (p.wk.min || 0) + n;
      save();
      return s;
    },
    bumpStage: function () {
      var p = load(), s = p.settings, t = today();
      if (s.usedDate !== t) { s.usedDate = t; s.usedMinutes = 0; s.stagesToday = 0; }
      s.stagesToday += 1;
      save();
      return s;
    },
    timeLeft: function () {
      var s = load().settings;
      if (!s.limitMinutes) return -1;
      var used = (s.usedDate === today()) ? s.usedMinutes : 0;
      return Math.max(0, s.limitMinutes - used);
    },

    /* ---------- نسخ محفوظة على الجهاز ---------- */
    localBackups: function () {
      var out = [];
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (!k || k.indexOf(SNAP) !== 0) continue;
          var d = parseDB(localStorage.getItem(k));
          if (!d) continue;
          var st = 0, n = 0;
          for (var id in d.items) { st += totalStarsOf(d.items[id]); n++; }
          out.push({ key: k, date: k.slice(SNAP.length), stars: st, profiles: n });
        }
      } catch (e) {}
      out.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      return out;
    },
    restoreLocal: function (key) {
      var raw = null;
      try { raw = localStorage.getItem(key); } catch (e) {}
      var d = parseDB(raw);
      if (!d) return false;
      DB = d; S = d.items[d.active]; writeNow();
      return true;
    },

    /* ---------- نسخة احتياطية ---------- */
    exportAll: function () {
      var d = loadDB();
      return { app: 'nogoom', version: 1, exportedAt: new Date().toISOString(), active: d.active, items: d.items };
    },
    importAll: function (obj) {
      if (!obj || obj.app !== 'nogoom' || !obj.items || typeof obj.items !== 'object') throw new Error('الملف مش نسخة احتياطية من نجّوم');
      var d = loadDB(), count = 0;
      for (var id in obj.items) {
        var p = normalize(obj.items[id]);
        if (!p.id) p.id = uid();
        d.items[p.id] = p; count++;
      }
      if (obj.active && d.items[obj.active]) d.active = obj.active;
      else d.active = Object.keys(d.items)[0];
      S = d.items[d.active];
      saveDB();
      return count;
    }
  };

  function totalStarsOf(p) { var t = 0; for (var k in p.stars) t += p.stars[k] || 0; return t; }

  window.Store = Store;
})();
