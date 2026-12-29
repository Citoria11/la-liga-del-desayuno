const CACHE = 'liga-biblioteca-v21';
/* Phase 11: the word-level read-along files (readalong-words/*.json) and
   the quote illustrations (img/quotes/*.jpg) are deliberately NOT in
   CORE — they are runtime-fetched and kept by the cache-first handler
   below, exactly like the book JSONs: precaching them would bloat every
   install for data only readers of one book ever ask for. */
const CORE = ['./', 'index.html', 'library.json', 'campaign.json', 'readalong.json', 'voices.json', 'manifest.webmanifest', 'bienvenida.book.json', 'firebase-config.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // cross-origin (audio) streams straight from the network
  if (e.request.destination === 'audio' || e.request.destination === 'video' || e.request.headers.has('range')) return; // media streams natively, never through the cache
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const network = fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
