// Keeps the last list available offline: network first, cached copy if there's no signal.
const CACHE = 'clearance-v3';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'index.html', 'icon.png', 'phone.webmanifest', 'hunts-lib.js', 'hunt-view.js']).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = /(data|hunts)\.json$/.test(url.pathname) ? new Request(url.origin + url.pathname) : e.request;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(key, copy)); return r; }).catch(() => caches.match(key)));
});
