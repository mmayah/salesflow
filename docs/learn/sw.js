/* نجّوم المذاكرة — service worker: أوفلاين كامل + تحديث محتوى */
var CACHE = 'nogoom-v115';
var SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/state.js', 'js/audio.js', 'js/content.js', 'js/app.js', 'js/games.js', 'js/minigames.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'content/index.json',
  'content/g5-arabic.json', 'content/g5-math.json', 'content/g5-science.json',
  'content/g5-social.json', 'content/g5-english.json',
  'content/g10-arabic.json', 'content/g10-english.json', 'content/g10-french.json',
  'content/g10-philosophy.json', 'content/g10-history.json', 'content/g10-math.json',
  'content/g10-science.json', 'content/g10-ict.json',
  'content/g11b-arabic.json', 'content/g11b-history.json',
  'content/g11b-english.json', 'content/g11b-french.json',
  'content/gk-general.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type === 'purge-content') {
    e.waitUntil(caches.open(CACHE).then(function (c) {
      return c.keys().then(function (reqs) {
        return Promise.all(reqs.filter(function (r) { return r.url.indexOf('/content/') !== -1; })
          .map(function (r) { return c.delete(r); }));
      });
    }));
  }
  if (d.type === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // المحتوى: الشبكة الأولًا، ولو مفيش نت نستخدم المحفوظ
  if (url.pathname.indexOf('/content/') !== -1) {
    e.respondWith(fetch(req, { cache: 'no-store' }).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req).then(function (r) {
        return r || new Response('{}', { headers: { 'Content-Type': 'application/json' } });
      });
    }));
    return;
  }

  // التنقل: رجّع الصفحة الرئيسية لو أوفلاين
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(function () { return caches.match('index.html'); }));
    return;
  }

  // باقي الملفات: الشبكة الأولًا عشان التحديثات توصل، ولو أوفلاين نستخدم المحفوظ
  e.respondWith(fetch(req).then(function (res) {
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { c.put(req, copy); });
    return res;
  }).catch(function () {
    return caches.match(req).then(function (r) { return r || caches.match('index.html'); });
  }));
});
