/* Shell versions move as a PAIR (Phase 16, standing rule): this
   CACHE name, version.json's {"shell": N} and index.html's baked
   SHELL_VERSION are three faces of one number — bump all three
   together, every phase, or the self-update check lies. */
const CACHE = 'liga-biblioteca-v69';
/* Phase 31: the downloads live in their own cache, deliberately
   NOT shell-versioned — a shell update must never evict the
   party's saved chapters, so the activate sweep below spares
   this name alongside the shell's, forever. Only the page's
   explicit download action writes here; only the fetch branch
   for book audio reads here. */
const AUDIO_CACHE = 'liga-audio-v1';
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
/* Phase 38: readalong.json LEFT the precache. It is content data
   (the isContentData branch below has network-firsted it since
   Phase 28), and at 258 KB it was the second-heaviest thing every
   install carried — for timings only an open reader ever reads.
   It now travels like the book JSONs always have (la-torre.book.json
   was never in CORE): fetched on first need, kept by the
   content-data branch as the offline fallback. Install weight of
   CORE dropped from ~822 KB to ~564 KB raw.
   Phase 53 (Split Step 2): campaign.json leaves CORE by the same
   logic — it is content data (the branch below network-firsts it
   and keeps the fresh copy), and at ~43 KB of campaign + changelog
   it had become the heaviest thing every install carried, for data
   the first boot's own fetch caches anyway. The install no longer
   waits on it; offline boots read the runtime-cached copy.
   Phase 56: the last package leaves CORE — bienvenida.book.json
   is a book like the others now, fetched when first opened and
   kept by the content-data branch. CORE is shell + shelf list
   only; the boot's weight no longer grows with the library. */
const CORE = ['./', 'index.html', 'authx.js', 'library.json', 'voices.json', 'manifest.webmanifest', 'firebase-config.js'];
/* Phase 40: the road diet changed no CORE membership — the WebP
   picture twins and the '-64' light chapter files are runtime
   citizens, exactly like their JPG and 128 kbps originals: the
   generic branch below keeps pictures (whichever extension the
   page asked for), and the .mp3 branch treats a '-64' chapter
   like any chapter (a downloaded one serves from AUDIO_CACHE by
   its own URL). Nothing about the diet needed a worker rule. */
/* Phase 43: the connection-adaptive audio needed no worker rule
   either — the fetch branch below has always let cross-origin
   requests stream straight from the network (first line of the
   handler), which is exactly what a chapter drawn from the
   OTHER door is; and a download stays keyed by its local URL,
   so the .mp3 branch serves it from AUDIO_CACHE as ever. */

/* Phase 41: the navigation race's cap. Five seconds of silence
   from the network is a dead road, not a slow one — the cached
   shell takes over. (The page's own data cap is its own:
   DATA_TIMEOUT_MS in index.html.) */
const NAV_TIMEOUT_MS = 5000;
/* fetchWithTimeout: a fetch that settles when the fetch settles
   OR when the cap passes, whichever comes first. A rejection
   after the cap is a timeout, indistinguishable downstream from
   a network failure — which is the point: both mean "serve the
   cache". The underlying fetch is left to finish or die on its
   own; its late answer is never awaited and never kept. */
function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error('fetch timed out')); }
    }, ms);
    fetch(request).then(
      (res) => { if (!settled) { settled = true; clearTimeout(timer); resolve(res); } },
      (err) => { if (!settled) { settled = true; clearTimeout(timer); reject(err); } }
    );
  });
}

/* Phase 28: the content-data set — campaign facts, the shelf list,
   the cast, the read-along maps and the books themselves. These
   change BETWEEN shell versions (a new book, a corrected quote, a
   fresh changelog) while the shell that renders them stays put,
   so they are held to a freshness rule, not a shell rule. */
function isContentData(url) {
  const p = url.pathname;
  if (p.endsWith('/campaign.json') || p.endsWith('/library.json') ||
      p.endsWith('/voices.json') || p.endsWith('/readalong.json')) return true;
  if (p.includes('/readalong/') && p.endsWith('.json')) return true; /* Phase 56: the per-book timings */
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
        if (u.endsWith('.json')) {
          /* Phase 39: a data file that is not JSON — a middlebox's
             HTML answer wearing a 200, seen on the road — must
             never be baked into a new shell. Fail the install
             instead: the previous worker stays in charge, and a
             later update can land on a healthier network. */
          const probe = res.clone();
          try { JSON.parse(await probe.text()); }
          catch (err) { throw new Error('CORE entry is not JSON: ' + u); }
        }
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
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Phase 31: answer a request from the downloads cache. Returns
   the stored response (whole, or a 206 slice for a Range
   request), or null when the URL was never downloaded — the
   caller then falls back to the network, untouched. Seeking
   inside a saved chapter is the whole point: the media element
   asks for byte ranges, and a cache that cannot slice cannot
   seek. */
async function audioFromCache(request) {
  try {
    const cache = await caches.open(AUDIO_CACHE);
    const hit = await cache.match(request.url);
    if (!hit) return null;
    const range = request.headers.get('range');
    if (!range) return hit;
    const blob = await hit.blob();
    const total = blob.size;
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!m) return hit;
    let start, end;
    if (m[1] === '') {
      const n = parseInt(m[2], 10);
      if (!n) return hit;
      start = Math.max(0, total - n); end = total - 1;
    } else {
      start = parseInt(m[1], 10);
      end = m[2] === '' ? total - 1 : Math.min(parseInt(m[2], 10), total - 1);
    }
    if (start > end || start >= total) {
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
    }
    const slice = blob.slice(start, end + 1);
    return new Response(slice, {
      status: 206, statusText: 'Partial Content',
      headers: {
        'Content-Type': blob.type || 'audio/mpeg',
        'Content-Length': String(slice.size),
        'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
        'Accept-Ranges': 'bytes'
      }
    });
  } catch (e) { return null; }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // cross-origin (audio) streams straight from the network
  if (url.pathname.endsWith('/version.json') || url.pathname === '/version.json') return; // the version probe: never intercepted, never cached
  if (url.pathname.endsWith('.mp3')) {
    /* Phase 31: book audio (and only book audio is ever put in
       the downloads cache) — a saved chapter is served from
       AUDIO_CACHE, Range requests answered with a true 206
       slice of the stored file, so a downloaded chapter plays
       AND seeks with no signal. A miss answers with the plain
       network fetch: streaming exactly as it has always been,
       the cache a pure addition, never a gate.
       Phase 41: verified by construction — a HIT resolves from
       audioFromCache alone and never calls the network at all,
       so even a route that hangs forever (never resolves,
       never rejects) cannot delay a downloaded chapter; only
       a miss ever waits on the road. */
    e.respondWith(audioFromCache(e.request).then((hit) => hit || fetch(e.request)));
    return;
  }
  if (e.request.destination === 'audio' || e.request.destination === 'video' || e.request.headers.has('range')) return; // media streams natively, never through the cache
  if (e.request.mode === 'navigate') {
    /* Phase 15: the SHELL is network-first — try the network, keep
       the copy, and only fall back to the cache when offline.
       Phase 41: network-first needs a clock. On the owner's road
       the route to this host can BLACK-HOLE — the fetch neither
       resolves nor rejects — and an unraced network-first
       navigation white-screens for as long as the route hangs,
       even with the whole shell sitting in the cache. The fetch
       now races NAV_TIMEOUT_MS; a timeout is treated exactly
       like a failure — the cached shell answers — and the late
       network copy, if it ever lands, is simply not kept (the
       next navigation asks again). */
    e.respondWith((async () => {
      try {
        const res = await fetchWithTimeout(e.request, NAV_TIMEOUT_MS);
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      } catch (err) {
        const hit = await caches.match(e.request);
        return hit || caches.match('index.html');
      }
    })());
    return;
  }
  if (isContentData(url)) {
    /* Phase 28: content data is NETWORK-FIRST — the fresh copy
       wins, refreshes the cache on its way past, and the cache is
       only the offline fallback. The fetch itself is no-store, so
       the browser's HTTP cache cannot hand back a copy older than
       the network's (the same poison as the install's, one door
       over). A shell can now never outrun its data.
       Phase 39: a 200 is not a book. The old branch stored ANY
       ok body — and on the road a middlebox can answer a .json
       URL with an HTML page at 200, which the old branch then
       cached under library.json: poison with a shelf life,
       served again at every later fallback (reproduced against
       this very worker in the Phase 39 experiment). Now a body
       is parsed before it is stored — unparseable bodies are
       answered but never kept — and a cached copy that no longer
       parses is DELETED on sight, never served: the branch
       answers an honest 504 and the page's own two-door loader
       plus the shelf's retry become the way back. The activate
       sweep above already guarantees the other half of the
       healing: this cache is version-named, so the previous
       shell's cache — poisoned entries included — is deleted
       wholesale the moment a new shell takes over. */
    e.respondWith((async () => {
      try {
        const res = await fetch(new Request(e.request, { cache: 'no-store' }));
        if (res && res.ok) {
          const probe = res.clone();
          let valid = true;
          try { JSON.parse(await probe.text()); } catch (err) { valid = false; }
          if (valid) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
        }
        return res;
      } catch (err) {
        const hit = await caches.match(e.request);
        if (hit) {
          let valid = true;
          try { JSON.parse(await (hit.clone()).text()); } catch (e2) { valid = false; }
          if (valid) return hit;
          const names = await caches.keys();
          for (const name of names) {
            const c = await caches.open(name);
            await c.delete(e.request);
          }
        }
        return new Response(JSON.stringify({ error: 'data unavailable offline' }), {
          status: 504, headers: { 'Content-Type': 'application/json' }
        });
      }
    })());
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
