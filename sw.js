/* Shell versions move as a PAIR (Phase 16, standing rule): this
   CACHE name, version.json's {"shell": N} and index.html's baked
   SHELL_VERSION are three faces of one number — bump all three
   together, every phase, or the self-update check lies. */
const CACHE = 'liga-biblioteca-v29';
/* Phase 11: the word-level read-along files (readalong-words/*.json) and
   the quote illustrations (img/quotes/*.jpg) are deliberately NOT in
   CORE — they are runtime-fetched and kept by the cache-first handler
   below, exactly like the book JSONs: precaching them would bloat every
   install for data only readers of one book ever ask for.
   Phase 15 (Part B): version.json is NEVER cached and never even
   intercepted — the page fetches it with cache:'no-store' to learn
   whether a newer shell exists, so it must always reach the network
   (or fail honestly offline). Navigations (the shell itself) are
   NETWORK-FIRST below: a fresh index.html is never more than one
   load away, with the cache as the offline fallback. */
const CORE = ['./', 'index.html', 'library.json', 'campaign.json', 'readalong.json', 'voices.json', 'manifest.webmanifest', 'bienvenida.book.json', 'firebase-config.js'];

self.addEventListener('install', (e) => {
  /* skipWaiting: a new SW takes over immediately instead of waiting
     for every tab of the old one to close (Phase 15 — it was already
     here; it stays, and the page's self-update leans on it). */
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  /* clients.claim: the new SW controls open pages at once, so the
     page's controllerchange listener fires and it reloads onto the
     fresh shell in the same visit. */
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // cross-origin (audio) streams straight from the network
  if (url.pathname.endsWith('/version.json') || url.pathname === '/version.json') return; // the version probe: never intercepted, never cached
  if (e.request.destination === 'audio' || e.request.destination === 'video' || e.request.headers.has('range')) return; // media streams natively, never through the cache
  if (e.request.mode === 'navigate') {
    /* Phase 15: the SHELL is network-first — try the network, keep
       the copy, and only fall back to the cache when offline. */
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('index.html')))
    );
    return;
  }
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
