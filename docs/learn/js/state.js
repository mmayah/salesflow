/* نجّوم المذاكرة — حفظ التقدّم في الجهاز (localStorage) */
(function () {
  var KEY = 'nogoom_state_v1';
  var def = {
    name: '', grade: 'g5', coins: 0,
    streak: { count: 0, last: '' },
    stars: {}, unlocked: {}, topics: {},
    badges: [], games: {}, answered: 0, correct: 0,
    muted: false, contentVersion: 1
  };
  var S = null;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    if (S) return S;
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    var base = clone(def);
    if (raw) {
      try {
        var p = JSON.parse(raw);
        for (var k in base) if (Object.prototype.hasOwnProperty.call(p, k)) base[k] = p[k];
        if (!base.streak || typeof base.streak.count !== 'number') base.streak = { count: 0, last: '' };
      } catch (e) {}
    }
    S = base;
    return S;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function reset() { S = clone(def); save(); }
  function pad(n) { return ('0' + n).slice(-2); }
  function dayStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dayStr(new Date()); }
  function yesterday() { var d = new Date(); d.setDate(d.getDate() - 1); return dayStr(d); }

  var Store = {
    get: load, save: save, reset: reset, today: today,
    addCoins: function (n) { S.coins = Math.max(0, S.coins + n); save(); return S.coins; },
    starKey: function (g, s, i) { return g + '|' + s + '|' + i; },
    getStars: function (g, s, i) { return S.stars[Store.starKey(g, s, i)] || 0; },
    setStars: function (g, s, i, n) {
      var k = Store.starKey(g, s, i);
      if ((S.stars[k] || 0) < n) S.stars[k] = n;
      save();
    },
    subjectStars: function (g, s, stages) {
      var t = 0; for (var i = 0; i < stages; i++) t += Store.getStars(g, s, i); return t;
    },
    totalStars: function () { var t = 0; for (var k in S.stars) t += S.stars[k]; return t; },
    unlockedCount: function (g, s) { return S.unlocked[g + '|' + s] || 1; },
    isOpen: function (g, s, i) { return i < Store.unlockedCount(g, s); },
    openNext: function (g, s, i) {
      var k = g + '|' + s, cur = S.unlocked[k] || 1;
      if (cur < i + 2) S.unlocked[k] = i + 2;
      save();
    },
    recordTopic: function (g, s, topic, ok) {
      var k = g + '|' + s + '|' + topic;
      var t = S.topics[k] || { c: 0, w: 0 };
      if (ok) t.c++; else t.w++;
      S.topics[k] = t;
      S.answered++; if (ok) S.correct++;
      save();
    },
    touchStreak: function () {
      var t = today(), y = yesterday();
      if (S.streak.last === t) return S.streak.count;
      S.streak.count = (S.streak.last === y) ? S.streak.count + 1 : 1;
      S.streak.last = t; save();
      return S.streak.count;
    },
    award: function (id) {
      if (S.badges.indexOf(id) === -1) { S.badges.push(id); save(); return true; }
      return false;
    },
    has: function (id) { return S.badges.indexOf(id) !== -1; },
    topicsFor: function (g, s) {
      var out = [], pre = g + '|' + s + '|';
      for (var k in S.topics) {
        if (k.indexOf(pre) === 0) {
          var t = S.topics[k], tot = t.c + t.w;
          out.push({ topic: k.slice(pre.length), c: t.c, w: t.w, total: tot, acc: tot ? t.c / tot : 0 });
        }
      }
      return out;
    }
  };
  window.Store = Store;
})();
