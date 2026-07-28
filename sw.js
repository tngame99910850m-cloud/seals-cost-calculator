/* Juniors Food Cost — service worker
   Network-first for the page so new deploys show immediately;
   cache-first for static assets; offline fallback to the cached shell. */
const CACHE = 'fc-v4';

self.addEventListener('install', e => { self.skipWaiting(); });

self.addEventListener('activate', e => {
  // Drop every old cache so a returning visitor never gets a stale page or asset.
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  // Network-first for everything same-origin (pages, css, js) so deploys show
  // immediately; cache is only a fallback for offline use. True static
  // binary assets (icons) still get a quick cache-first check.
  const isStaticBinary = /\.(png|jpg|jpeg|svg|ico|webp)$/.test(url.pathname);

  if (isStaticBinary && !isPage) {
    e.respondWith(
      caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }))
    );
    return;
  }

  // Always try the network first; fall back to cache only when offline.
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request).then(h => h || (isPage ? caches.match('./index.html') : undefined)))
  );
});
