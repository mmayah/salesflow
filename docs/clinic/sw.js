const CACHE = 'clinic-v47';
const ASSETS = ['./', './index.html', './manifest.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const isHTML = req.mode === 'navigate' || ((req.headers.get('accept') || '').indexOf('text/html') >= 0);
  if (isHTML) {
    /* الصفحة: من الشبكة الأول عشان التحديثات توصل فورًا، والكاش للطوارئ بس */
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(r => {
        if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); }
        return r;
      }).catch(() => caches.match('./index.html').then(h => h || caches.match('./')))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(h => h || fetch(req).then(r => {
      if (r && r.ok && new URL(req.url).origin === location.origin) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
      return r;
    }).catch(() => caches.match('./index.html')))
  );
});
