'use strict';
/* Phase 41 suite — the black-hole road (2026-12-30).
   Victor downloaded every chapter for offline, then took the
   app onto his mobile data — whose route to this host does
   not fail, it HANGS: requests neither resolve nor reject
   (and sometimes answer with wrong content). On Wi-Fi all was
   well; on data he got an empty shelf and could not reach the
   downloads sitting on his own phone. The mechanism: Phase
   39's fetchJSON was network-first with NO timeout, so a
   hanging network promise meant the cache fallback never
   engaged and loadData never completed — no shelf, no book,
   no player, downloads unreachable behind a load that never
   finished. Navigations in sw.js were network-first with the
   same exposure.
   Groups: H the hang, with a populated data cache (the shelf
   renders both books FROM THE CACHE, promptly — the cached
   door is now the FIRST door) · E the hang, with an empty
   cache (the honest note + Reintentar arrive within the cap,
   no infinite wait — and the retry heals when the road
   returns) · R stale-while-revalidate (a stale cached shelf
   renders first; the background probe lands fresher data and
   one quiet pass repaints — both books, no duplicates) ·
   D the downloaded chapter (downloaded on a healthy road,
   then the road hangs: the chapter still starts, the
   downloads list still reads the cache — the player never
   waits on the network for what the phone already holds) ·
   S the shipped source's shape · V the trio (version read from version.json).
   The road here is a wrapper over the harness's repo stub:
   state.hang turns every fetch into a black hole — a promise
   that never settles on its own but, like a real browser's
   fetch, rejects when its caller aborts it; state.delay
   slows named paths. The worker half of the fix (navigation
   race, downloaded-segment-under-hang) is pinned in sw-sim. */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo, PAGE_URL } = require('./boot');
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const BOTH = JSON.parse(readRepo('library.json').toString('utf8')).books.map(b => b.id); /* Phase 53: the shelf's contents are read from library.json itself — the list grows, the suite follows the data */

function roadState() { return { hang: false, delay: {} }; }
function roadFactory(state) {
  return (stub) => (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    let rel = '';
    try { rel = decodeURIComponent(new URL(url, PAGE_URL).pathname.replace(/^\/la-liga-del-desayuno\//, '')); } catch (e) { rel = String(url); }
    if (!rel || rel.endsWith('/')) rel = 'index.html';
    if (state.hang) {
      return new Promise((resolve, reject) => {
        const sig = init && init.signal;
        if (sig) {
          if (sig.aborted) { reject(new Error('aborted')); return; }
          sig.addEventListener('abort', () => reject(new Error('aborted')));
        }
        /* otherwise: silence, forever — the black hole */
      });
    }
    const d = state.delay[rel];
    if (d) return new Promise((res, rej) => setTimeout(() => { stub(input).then(res, rej); }, d));
    return stub(input);
  };
}
function shelfBookIds(h) {
  return [...h.doc.querySelectorAll('button[data-act="read"]')].map(b => b.getAttribute('data-id'));
}
async function goShelf(h) {
  h.win.goTab('libro');
  await h.tick(150);
}
function seedAll() {
  return { ['liga-biblioteca-v' + SHELL]: {
    'library.json': readRepo('library.json').toString('utf8'),
    'campaign.json': readRepo('campaign.json').toString('utf8'),
    'voices.json': readRepo('voices.json').toString('utf8'),
    'bienvenida.book.json': readRepo('bienvenida.book.json').toString('utf8'),
    'la-torre.book.json': readRepo('la-torre.book.json').toString('utf8'),
    'guia-de-prismeer.book.json': readRepo('guia-de-prismeer.book.json').toString('utf8'),
    'carnival-stories.book.json': readRepo('carnival-stories.book.json').toString('utf8'),
  } };
}

(async () => {
  const s = suite('test41');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- H: the hang, with the phone already holding the data ---------- */
  {
    const state = roadState(); state.hang = true; /* the road never answers again */
    const h = await boot({ fetchFactory: roadFactory(state), seedCache: seedAll() });
    await goShelf(h);
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(BOTH),
      'H1 with the network hanging and the data cached, the shelf renders BOTH books from the cache');
    const T = h.win.__p41Test;
    s.check(!!T, 'H2 __p41Test hooks present');
    const t0 = Date.now();
    const camp = await T.fetchJSON('campaign.json');
    s.check(!!camp && Date.now() - t0 < 2000,
      'H3 a cached file answers at once under the hang (' + (Date.now() - t0) + ' ms — no network wait)');
    s.check(h.win.__p39Test.camp() === true, 'H4 the campaign arrived through the cache door too');
    await h.tick(300);
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(BOTH),
      'H5 the hanging background probes change nothing — the cached render stands');
    h.dom.window.close();
  }

  /* ---------- E: the hang, with nothing cached — bounded, honest, healable ---------- */
  {
    const state = roadState(); state.hang = true;
    const t0 = Date.now();
    const h = await boot({ fetchFactory: roadFactory(state) });
    await goShelf(h);
    await h.until(() => h.doc.querySelector('[data-retry]'), 8000).catch(() => {});
    const waited = Date.now() - t0;
    s.check(!!h.doc.querySelector('.empty'), 'E1 with no cache and a hanging road, the shelf reaches its empty state');
    s.check(!!h.doc.querySelector('.emptynote'), 'E2 …with the honest note, not silence');
    s.check(!!h.doc.querySelector('[data-retry]'), 'E3 …and the Reintentar button');
    s.check(waited < 12000, 'E4 it arrived within the cap, not after an infinite wait (' + waited + ' ms)');
    s.eq(shelfBookIds(h).length, 0, 'E5 no books are faked onto the shelf');
    /* the road comes back; the retry is the way home */
    state.hang = false;
    const retryBtn = h.doc.querySelector('[data-retry]');
    if (retryBtn) retryBtn.click();
    await h.until(() => shelfBookIds(h).length === BOTH.length, 6000).catch(() => {});
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(BOTH),
      'E6 the retry heals the shelf in place once the road answers');
    h.dom.window.close();
  }

  /* ---------- R: stale first, fresh behind it — one quiet repaint ---------- */
  {
    const state = roadState();
    state.delay = { 'library.json': 2500 }; /* the fresh shelf list is on a slow road */
    const staleLib = JSON.stringify({ books: [{ data: 'bienvenida.book.json', id: 'bienvenida' }] });
    const seed = { ['liga-biblioteca-v' + SHELL]: {
      'library.json': staleLib,
      'campaign.json': readRepo('campaign.json').toString('utf8'),
      'voices.json': readRepo('voices.json').toString('utf8'),
      'bienvenida.book.json': readRepo('bienvenida.book.json').toString('utf8'),
    } };
    const h = await boot({ fetchFactory: roadFactory(state), seedCache: seed });
    await goShelf(h);
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(['bienvenida']),
      'R1 the stale cached shelf renders FIRST — Bienvenida alone, exactly what the phone held');
    await h.until(() => shelfBookIds(h).length === BOTH.length, 9000).catch(() => {});
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(BOTH),
      'R2 the background refresh lands the fresh list — both books, library order, no duplicates');
    s.eq(h.win.__p41Test.fresh().length, 0, 'R3 the refresh stash is consumed, not left pending');
    s.check(h.win.__p41Test.quiet() === false, 'R4 the quiet pass has closed behind itself');
    h.dom.window.close();
  }

  /* ---------- D: the downloaded chapter outlives the road ---------- */
  {
    const state = roadState();
    const h = await boot({ fetchFactory: roadFactory(state) });
    const { win, doc } = h;
    /* open La Torre's reader and its orb panel, as a listener would */
    win.goTab('libro');
    await h.tick(150);
    const open = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
    if (open) open.click();
    await h.tick(200);
    const orb = doc.getElementById('ctlOrb');
    if (orb) orb.click();
    await h.tick(150);
    const dlBtn = doc.querySelector('#dlList [data-dl-get]');
    s.check(!!dlBtn, 'D1 the downloads list offers chapter 1 on a healthy road');
    if (dlBtn) dlBtn.click();
    await h.until(() => Object.keys(win.__p31Test.dl.map()).length === 1, 6000).catch(() => {});
    const keys = Object.keys(win.__p31Test.dl.map());
    s.eq(keys.length, 1, 'D2 chapter 1 is downloaded');
    s.check(keys.length === 1 && keys[0].endsWith('/la-torre-capitulo-01.mp3'),
      'D3 …under the chapter URL the player will ask for');

    state.hang = true; /* the road dies */
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(200);
    const st = win.__p29Test.play.state();
    s.eq(st.book, BOOK, 'D4 under the hang, playback still starts the book');
    s.eq(st.paused, false, 'D5 …and it is playing, not waiting on the network');
    s.check((h.audio.getAttribute('src') || '').includes('la-torre-capitulo-01.mp3'),
      'D6 the player is pointed at the downloaded chapter');
    await win.__p31Test.dl.scan();
    s.eq(Object.keys(win.__p31Test.dl.map()).length, 1,
      'D7 the downloads list still reads the cache with the road dead');
    s.eq(JSON.stringify(win.__p39Test.libIds()), JSON.stringify(BOTH),
      'D8 …and both books still stand in the data layer — the whole visit runs on what the phone holds');
    h.dom.window.close();
  }

  /* ---------- S: the shipped shape ---------- */
  {
    s.check(/const DATA_TIMEOUT_MS=6000;/.test(html), 'S1 the page data cap ships (6000 ms)');
    s.check(/async function cachedJSON\(/.test(html) && /function netJSON\(/.test(html),
      'S2 both doors exist as named functions');
    s.check(/AbortController/.test(html), 'S3 the network wait is abort-capped');
    s.check(/function scheduleSwrRefresh\(/.test(html), 'S4 the background refresh is scheduled, not improvised');
    s.check(/const NAV_TIMEOUT_MS = 5000;/.test(sw), 'S5 the worker navigation cap ships (5000 ms)');
    s.check(/fetchWithTimeout\(e\.request, NAV_TIMEOUT_MS\)/.test(sw),
      'S6 the navigation branch races the network against the cap');
    s.check(/audioFromCache\(e\.request\)\.then\(\(hit\) => hit \|\| fetch\(e\.request\)\)/.test(sw),
      'S7 a downloaded chapter still answers from its cache before any network call');
  }

  /* ---------- V: the trio (version read from version.json) ---------- */
  {
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    s.check(Number.isInteger(vj.shell) && vj.shell > 0, 'V1 version.json carries the shell number (v' + vj.shell + ')');
    s.check(new RegExp('const SHELL_VERSION=' + vj.shell + ';').test(html), 'V2 SHELL_VERSION matches version.json');
    s.check(sw.includes('liga-biblioteca-v' + vj.shell), 'V3 the SW cache matches version.json');
    const camp = JSON.parse(fs.readFileSync(path.join(SITE, 'campaign.json'), 'utf8'));
    s.eq(camp.changelog[0].v, vj.shell, 'V4 the changelog head matches the shell');
    s.check(Array.isArray(camp.changelog[0].notes.es) && Array.isArray(camp.changelog[0].notes.en)
      && camp.changelog[0].notes.es.length > 0 && camp.changelog[0].notes.en.length > 0
      && camp.changelog[0].notes.es.every(n => typeof n === 'string' && n.length > 20)
      && camp.changelog[0].notes.en.every(n => typeof n === 'string' && n.length > 20),
      'V5 the head entry carries real notes in both languages (structure pinned, wording never)')
  }

  const r = s.done();
  if (typeof process !== 'undefined') process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
