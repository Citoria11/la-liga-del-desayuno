'use strict';
/* Phase 39 suite — the empty-shelf incident (2026-12-30).
   Victor was LISTENING when shell v45 landed; the self-update
   refreshed the page and the shelf came up EMPTY on a healthy
   server. The v45 boot had three weaknesses that met in that
   moment: library.json was a single point of failure whose
   rejection load() swallowed into a bare empty shelf; the page
   kept NO fallback of its own (the Phase 28 cache belonged to
   the SW, and the new shell's activate had just swept the old
   shell's cache — the only copy of la-torre.book.json — while
   the reload raced the install); and an empty shelf offered no
   way back short of a manual reload.
   Groups: R the incident itself (every data fetch fails in the
   update window, then the network "comes back" and the shelf
   must heal IN PLACE through the retry) · U the update-window
   cache (data copies survive in Cache Storage while their
   network fetches fail — the books must render from the second
   door) · P one book's package down (Phase 56: the shelf stands
   whole from summaries; the open fails in place, a healthy book
   opens) · C the
   campaign down, the books fine (isolation) · L library.json
   down alone (the old single point of failure) · X the road
   answer (a middlebox replies 200 + HTML to every .json — the
   shelf must refuse the costume, say so, and heal on retry) ·
   H the healing (SW layer: a poisoned v46 cache meets the v47
   worker — the poison is purged wholesale at activate, never
   served at fallback, and a poisoned install fails safe) ·
   S the shipped source's shape · V the trio at 47.
   The network here is a wrapper over the harness's repo stub:
   a path in the down-set rejects like a dead connection, a path
   in the portal-set answers 200 with an HTML page, and lifting
   either mid-test is the road giving Victor his signal back. */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { boot, suite, readRepo, PAGE_URL, FakeCaches } = require('./boot');
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const ALLIDS = JSON.parse(readRepo('library.json').toString('utf8')).books.map(b => b.id); /* Phase 53: expected shelf contents, read from the data */
const CACHE_NAME = 'liga-biblioteca-v' + SHELL;
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */

function netState() { return { down: new Set(), portal: new Set(), all: false, portalAll: false }; }
function netFactory(state) {
  return (stub) => (input) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    let rel = '';
    try { rel = decodeURIComponent(new URL(url, PAGE_URL).pathname.replace(/^\/la-liga-del-desayuno\//, '')); } catch (e) { rel = String(url); }
    if (!rel || rel.endsWith('/')) rel = 'index.html';
    if (state.all || state.down.has(rel)) {
      return Promise.reject(new TypeError('Failed to fetch (simulated outage: ' + rel + ')'));
    }
    if ((state.portalAll || state.portal.has(rel)) && rel.endsWith('.json')) {
      return Promise.resolve(new Response('<html><body>road answer</body></html>',
        { status: 200, headers: { 'Content-Type': 'text/html' } }));
    }
    return stub(input);
  };
}
function shelfCards(h) { return [...h.doc.querySelectorAll('.card')]; }
function shelfBookIds(h) {
  return [...h.doc.querySelectorAll('button[data-act="read"]')].map(b => b.getAttribute('data-id'));
}
async function goShelf(h) {
  h.win.goTab('libro');
  await h.tick(150);
}

(async () => {
  const s = suite('test39');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- R: the incident — the update window eats every fetch ---------- */
  {
    const state = netState(); state.all = true; /* the reload lands mid-swap; nothing answers */
    const h = await boot({ fetchFactory: netFactory(state) });
    await goShelf(h);
    const emptyP = h.doc.querySelector('.empty');
    s.check(!!emptyP, 'R1 with every data fetch dead, the shelf shows its empty state');
    s.eq(shelfCards(h).length, 0, 'R2 …and no book cards — the incident, reproduced');
    const retry = h.doc.querySelector('[data-retry]');
    s.check(!!retry, 'R3 the empty shelf offers a Reintentar / Try again button');
    s.check(!!h.doc.querySelector('.emptynote'), 'R4 …with an honest note, not a bare shelf');
    /* the road gives the signal back */
    state.all = false;
    if (retry) { retry.click(); }
    await h.until(() => shelfCards(h).length === ALLIDS.length, 6000).catch(() => {});
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(ALLIDS),
      'R5 the retry heals the shelf IN PLACE — all the books, library order, no page reload');
    s.check(!h.doc.querySelector('[data-retry]'), 'R6 the healed shelf carries no retry button');
  }

  /* ---------- U: the second door — Phase 28 cache copies outlive their fetches ---------- */
  {
    const state = netState();
    state.down = new Set(['library.json', 'campaign.json', 'la-torre.book.json']);
    const seed = { 'liga-biblioteca-v44': {
      'library.json': readRepo('library.json').toString('utf8'),
      'campaign.json': readRepo('campaign.json').toString('utf8'),
      'la-torre.book.json': readRepo('la-torre.book.json').toString('utf8'),
    } };
    const h = await boot({ fetchFactory: netFactory(state), seedCache: seed });
    await goShelf(h);
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(ALLIDS),
      'U1 library.json and La Torre render from their cached copies when their fetches fail');
    const T = h.win.__p39Test;
    s.check(!!T && T.camp() === true, 'U2 campaign.json also arrives through the second door');
    s.check(!!T && T.voices() === true, 'U3 voices (network up) still load the ordinary way');
  }

  /* ---------- P: one book's package down (Phase 56: the lazy door) ----------
     The boot no longer fetches packages at all, so a dead package
     costs the shelf NOTHING — the book stands from its summary.
     The cost lands where it belongs: at that book's first open,
     which fails in place while a healthy book opens normally. */
  {
    const state = netState();
    state.down = new Set(['la-torre.book.json']);
    const h = await boot({ fetchFactory: netFactory(state) });
    await goShelf(h);
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(ALLIDS),
      'P1 the shelf stands COMPLETE with La Torre\'s package unreachable — summaries carry the shelf (Phase 56)');
    s.check(!h.doc.querySelector('[data-retry]'), 'P2 a complete shelf is not the empty state (no retry offered)');
    const torreBtn = h.doc.querySelector('button[data-act="read"][data-id="la-torre-que-quiso-celebrar"]');
    s.check(!!torreBtn, 'P3a La Torre offers its read door from the summary alone');
    if (torreBtn) {
      torreBtn.click();
      await h.tick(400);
      s.check(!h.doc.querySelector('.chapter-body'), 'P3 the dead package fails the OPEN in place — no reader, no crash');
      s.check(shelfCards(h).length > 0, 'P3b …and the shelf still stands behind the failed open');
    }
    const guiaBtn = h.doc.querySelector('button[data-act="read"][data-id="la-guia-de-prismeer"]');
    s.check(!!guiaBtn, 'P4a the Guía offers its read door too');
    if (guiaBtn) {
      guiaBtn.click();
      await h.until(() => !!h.doc.querySelector('.chapter-body'), 5000).catch(() => {});
      s.check(!!h.doc.querySelector('.chapter-body'), 'P4 a healthy book opens normally past its broken neighbour');
    }
  }

  /* ---------- C: the campaign down — the books never notice ---------- */
  {
    const state = netState();
    state.down = new Set(['campaign.json']);
    const h = await boot({ fetchFactory: netFactory(state) });
    await goShelf(h);
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(ALLIDS),
      'C1 both books render with campaign.json dead');
    const T = h.win.__p39Test;
    s.check(!!T && T.camp() === false, 'C2 the campaign is honestly absent, not faked');
    const realErrors = h.errors.filter(e => !/HTMLCanvasElement/.test(e));
    s.eq(realErrors.length, 0, 'C3 the boot survives it without page errors');
  }

  /* ---------- L: library.json down alone — the old single point of failure ---------- */
  {
    const state = netState();
    state.down = new Set(['library.json']);
    const h = await boot({ fetchFactory: netFactory(state) });
    await goShelf(h);
    s.eq(shelfCards(h).length, 0, 'L1 with the shelf list dead and uncached, no books can stand');
    const retry = h.doc.querySelector('[data-retry]');
    s.check(!!retry, 'L2 …but the shelf says so and offers the way back');
    state.down.clear();
    if (retry) retry.click();
    await h.until(() => shelfCards(h).length === ALLIDS.length, 6000).catch(() => {});
    s.eq(shelfCards(h).length, ALLIDS.length, 'L3 the retry brings all the books home');
  }

  /* ---------- X: the road answer — 200 + HTML is not data ---------- */
  {
    const state = netState(); state.portalAll = true;
    const h = await boot({ fetchFactory: netFactory(state) });
    await goShelf(h);
    s.eq(shelfCards(h).length, 0, 'X1 HTML wearing a 200 puts no books on the shelf');
    s.check(!!h.doc.querySelector('.empty'), 'X2 …the shelf says so, in words');
    const retry = h.doc.querySelector('[data-retry]');
    s.check(!!retry, 'X3 …and offers the way back');
    const realErrors = h.errors.filter(e => !/HTMLCanvasElement/.test(e));
    s.eq(realErrors.length, 0, 'X4 the boot survives the costume without page errors');
    state.portalAll = false; /* the road gives the real road back */
    if (retry) retry.click();
    await h.until(() => shelfCards(h).length === ALLIDS.length, 6000).catch(() => {});
    s.eq(JSON.stringify(shelfBookIds(h)), JSON.stringify(ALLIDS),
      'X5 the retry brings all the books home once the answers are honest');
  }

  /* ---------- H: the healing — a poisoned v46 world meets the v47 worker ---------- */
  {
    const swSrc = readRepo('sw.js').toString('utf8');
    const caches = new FakeCaches();
    let netDown = false, netPortal = false;
    const netFetch = (input) => {
      if (netDown) return Promise.reject(new Error('offline'));
      const url = typeof input === 'string' ? input : input.url;
      const u = new URL(url, PAGE_URL);
      let rel = decodeURIComponent(u.pathname.replace(/^\/la-liga-del-desayuno\//, ''));
      if (!rel || rel.endsWith('/')) rel = 'index.html';
      if (netPortal && rel.endsWith('.json')) {
        return Promise.resolve(new Response('<html><body>portal</body></html>', { status: 200 }));
      }
      const buf = readRepo(rel);
      if (buf == null) return Promise.resolve(new Response('nf', { status: 404 }));
      return Promise.resolve(new Response(buf, { status: 200 }));
    };
    const loadWorker = () => {
      const listeners = {};
      const selfObj = {
        addEventListener: (n, fn) => { listeners[n] = fn; },
        skipWaiting: () => {},
        clients: { claim: () => Promise.resolve() },
        location: { origin: 'https://citoria11.github.io' },
        caches, fetch: netFetch,
      };
      class SimRequest extends Request {
        constructor(input, init) {
          if (typeof input === 'string' && !/^[a-z]+:/i.test(input)) input = new URL(input, PAGE_URL).href;
          super(input, init);
        }
      }
      const sandbox = { self: selfObj, caches, fetch: netFetch, Request: SimRequest, Response, Headers, URL, console, Promise, setTimeout, clearTimeout };
      sandbox.globalThis = sandbox;
      vm.createContext(sandbox);
      vm.runInContext(swSrc, sandbox);
      return listeners;
    };
    const fire = async (listeners, name, ev) => {
      let p = null; ev.waitUntil = (q) => { p = q; };
      listeners[name](ev);
      if (p) await p;
    };
    const fireFetch = (listeners, req) => {
      let out = null;
      listeners.fetch({ request: req, respondWith: (p) => { out = p; } });
      return out;
    };

    /* the stuck client: v46's cache, poisoned at library + campaign */
    const stuck = await caches.open('liga-biblioteca-v46');
    await stuck.put(PAGE_URL + 'library.json', new Response('<html><body>portal</body></html>', { status: 200 }));
    await stuck.put(PAGE_URL + 'campaign.json', new Response('<html><body>portal</body></html>', { status: 200 }));
    await stuck.put(PAGE_URL + 'la-torre.book.json', new Response(readRepo('la-torre.book.json'), { status: 200 }));

    const L = loadWorker();
    await fire(L, 'install', {});
    await fire(L, 'activate', {});
    s.check(!(await caches.keys()).includes('liga-biblioteca-v46'),
      'H1 activate of the running shell purges the v46 cache wholesale — poison included, no manual clearing');
    s.check((await caches.keys()).includes(CACHE_NAME), 'H2 …and the cache of the running shell stands in its place');

    const lib1 = await fireFetch(L, new Request(PAGE_URL + 'library.json'));
    const lib1res = lib1 && await lib1;
    s.check(!!lib1res && lib1res.status === 200 && (await lib1res.text()).includes('"books"'),
      'H3 with the network back, library.json arrives fresh through the running worker');
    netDown = true;
    const lib2 = await fireFetch(L, new Request(PAGE_URL + 'library.json'));
    const lib2res = lib2 && await lib2;
    s.check(!!lib2res && lib2res.status === 200 && (await lib2res.text()).includes('"books"'),
      'H4 offline, the fallback serves the good copy — never the purged poison');
    /* poison written straight into the running shell's cache by some other hand */
    const shellCur = await caches.open(CACHE_NAME);
    await shellCur.put(PAGE_URL + 'campaign.json', new Response('<html><body>portal</body></html>', { status: 200 }));
    const camp = await fireFetch(L, new Request(PAGE_URL + 'campaign.json'));
    const campRes = camp && await camp;
    s.eq(campRes && campRes.status, 504, 'H5 a cached body that is not JSON is refused, not served');
    s.check(!(await shellCur.match(PAGE_URL + 'campaign.json')),
      'H6 …and the poisoned entry is deleted on sight');
    netDown = false;
    /* a poisoned install fails safe: the old worker stays in charge */
    netPortal = true;
    const L2 = loadWorker();
    let installThrew = false;
    try { await fire(L2, 'install', {}); } catch (e) { installThrew = true; }
    s.check(installThrew, 'H7 an install fed HTML for a data file fails instead of baking the poison in');
    netPortal = false;
  }

  /* ---------- S: the shipped shape ---------- */
  {
    s.check(/async function fetchJSON\(/.test(html), 'S1 the two-door JSON loader exists');
    s.check(/caches\.match\(/.test(html), 'S2 …and its second door is the Cache Storage copy');
    s.check(/async function loadData\(/.test(html), 'S3 the data load is its own re-runnable step');
    s.check(/data-retry/.test(html), 'S4 the empty state carries the retry in the shipped source');
    s.check(!/catch\(e\)\{\}\s*\n\s*setLang/.test(html), 'S5 the old silent swallow in front of setLang is gone');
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
