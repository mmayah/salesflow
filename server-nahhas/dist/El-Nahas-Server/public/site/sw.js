/* service worker — الموقع بيفتح من غير نت بعد أول زيارة */
const CACHE = 'nahhas-site-v3';
const SHELL = ['index.html', 'site.css', 'site.js', 'fonts.css', 'offline.html', 'manifest.webmanifest',
  'img/logo.png', 'img/shield.png', 'img/favicon.png', 'img/icon-192.png', 'img/icon-512.png',
  'dept.html', 'radiology.html', 'data/site.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/api/') >= 0) {
    e.respondWith(fetch(req).catch(() => new Response(JSON.stringify({ ok: false, offline: true }), { headers: { 'content-type': 'application/json' } })));
    return;
  }
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('offline.html') : Response.error())))
  );
});
