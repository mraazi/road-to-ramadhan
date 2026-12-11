/* Offline copy of the app. Tries the network first, so updates arrive the next time it opens online. */
const NAME = 'r2r-1';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'core.js', 'net.js', 'draw.js', 'config.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('r2r-') && x !== NAME).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin, font = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (e.request.method !== 'GET' || !(own || font)) return;          // check-ins always go to the network
  const keep = r => { if (r.ok) { const c = r.clone(); caches.open(NAME).then(x => x.put(e.request, c)); } return r; };
  const cached = () => caches.match(e.request, { ignoreSearch: own });
  e.respondWith(font ? cached().then(r => r || fetch(e.request).then(keep)) : fetch(e.request).then(keep).catch(() => cached().then(r => r || Response.error())));
});
