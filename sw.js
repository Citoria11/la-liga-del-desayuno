/* Shell versions move as a PAIR (Phase 16, standing rule): this
   CACHE name, version.json's {"shell": N} and index.html's baked
   SHELL_VERSION are three faces of one number — bump all three
   together, every phase, or the self-update check lies. */
const CACHE = 'liga-biblioteca-v37';
/* Phase 11: the word-level read-along files (readalong-words/*.json) and
   the quote illustrations (img/quotes/*.jpg) are deliberately NOT in
   CORE — they are runtime-fetched and kept by the handlers below,
   exactly like the book JSONs: precaching them would bloat every
   install for data only readers of one book ever ask for.
   Phase 15 (Part B): version.json is NEVER cached and never even
   intercepted — the page fetches it with cache:'no-store' to learn
   whether a newer shell exists, so it must always reach the network
   (or fail honestly offline). Navigations (the shell itself) are
   NETWORK-FIRST below: a fresh index.html is never more than one
   load away, with the cache as the offline fallback.
   Phase 28: CONTENT DATA is network-first too (see isContentData
   and its fetch branch): campaign.json, library.json, voices.json,
   readalong.json, the *.book.json files and readalong-words/*.json
   are content, not shell — a new shell must never be able to render
   yesterday's data as if it were today's (v34 shipped a changelog
   the owner's phone never saw, because his SW had cached the
   pre-changelog campaign.json during the Pages deploy-lag window
   and cache-first served it to the fresh shell). And the install
   below fetches CORE with cache:'no-store', so a stale copy
   sitting in the browser's HTTP cache can no longer be baked
   into a brand-new SW cache at install time. */
const CORE = ['./', 'index.html', 'library.json', 'campaign.json', 'readalong.json', 'voices.json', 'manifest.webmanifest', 'bienvenida.book.json', 'firebase-config.js'];

/* Phase 28: the content-data set — campaign facts, the shelf list,
   the cast, the read-along maps and the books themselves. These
   change BETWEEN shell versions (a new book, a corrected quote, a
   fresh changelog) while the shell that renders them stays put,
   so they are held to a freshness rule, not a shell rule. */
function isContentData(url) {
  const p = url.pathname;
  if (p.endsWith('/campaign.json') || p.endsWith('/library.json') ||
      p.endsWith('/voices.json') || p.endsWith('/readalong.json')) return true;
  if (p.endsWith('.book.json')) return true;
  if (p.includes('/readalong-words/') && p.endsWith('.json')) return true;
  return false;
}

self.addEventListener('install', (e) => {
  /* skipWaiting: a new SW takes over immediately instead of waiting
     for every tab of the old one to close (Phase 15 — it was already
     here; it stays, and the page's self-update leans on it).
     Phase 28: addAll() trusted the browser HTTP cache, which is how
     a lagging CDN edge's stale campaign.json got baked into the
     v34 cache at install. Each CORE entry is now fetched with
     cache:'no-store' — the copy that enters the cache is the one
     the network answers with NOW. The all-or-nothing contract of
     addAll is kept by hand: any failed fetch fails the install,
     and the previous SW stays in charge. */
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      const fetched = await Promise.all(CORE.map(async (u) => {
        const res = await fetch(new Request(u, { cache: 'no-store' }));
        if (!res || !res.ok) throw new Error('CORE fetch failed: ' + u);
        return [u, res];
      }));
      await Promise.all(fetched.map(([u, res]) => c.put(u, res)));
    }).then(() => self.skipWaiting())
  );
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
  if (isContentData(url)) {
    /* Phase 28: content data is NETWORK-FIRST — the fresh copy
       wins, refreshes the cache on its way past, and the cache is
       only the offline fallback. The fetch itself is no-store, so
       the browser's HTTP cache cannot hand back a copy older than
       the network's (the same poison as the install's, one door
       over). A shell can now never outrun its data. */
    e.respondWith(
      fetch(new Request(e.request, { cache: 'no-store' })).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match(e.request))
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
