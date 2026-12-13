/* sw.js — كاش الواجهة عشان البرنامج يفتح أسرع ويتثبت على الموبايل.
   بيانات المرضى مش بتتخزن هنا: البرنامج بيقرا ويكتب على السيرفر بس. */
const CACHE = 'nahhas-shell-v1';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/api/') >= 0) return;
  /* الصفحات: من الشبكة الأول (عشان النسخة الجديدة تظهر)، ومن الكاش لو مفيش نت */
  if (req.mode === 'navigate' || /\.html?$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(r => {
      if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
      return r;
    }).catch(() => caches.match(req).then(h => h || caches.match('./index.html'))));
    return;
  }
  /* الستايل والسكربت: من الشبكة الأول عشان أي تحديث يظهر فورًا، والكاش لو مفيش نت */
  if (/\.(css|js)$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(r => {
      if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
      return r;
    }).catch(() => caches.match(req)));
    return;
  }
  /* الخطوط والأيقونات: من الكاش الأول (مش بتتغير) */
  if (/\.(woff2?|ttf|png|jpe?g|svg|ico|json)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(h => h || fetch(req).then(r => {
      if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
      return r;
    })));
  }
});
