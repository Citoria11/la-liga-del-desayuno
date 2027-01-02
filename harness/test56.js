'use strict';
/* Phase 56 suite — lazy loading: the boot carries the shelf,
   the books travel when opened.
   Until shell 66 the cold boot fetched EVERY book package whole
   (plus the merged readalong.json, fire-and-forget): the boot
   grew with every book and every entrega forever, and test40's
   W3 stood red at 806,678 B against its 805,000 ceiling. Phase
   56 splits the load: library.json entries carry a SUMMARY of
   their book (title, subtitle, cover, chapter flags, segment
   triples, ambience/soundtrack where declared); the boot builds
   shelf stubs from the summaries and fetches nothing else; a
   book's package and its own read-along file (readalong/<id>.json)
   load at first open through fetchJSON — the cache answers at
   once, the cap bounds the wait, a body counts only if it parses.
   Groups: S the summaries agree with their packages, field by
   field (the generator's contract) · B the boot fetches no
   package and no read-along, and the shelf stands complete ·
   O first open online (one flight per book, then it is home) ·
   C first open on a hanging road with the cache holding the
   book · F the offline open of a downloaded book, played ·
   Z zero packages cached: the shelf, its serial lines and the
   ambience registry stand on summaries alone. */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo, PAGE_URL } = require('./boot');
const SITE = path.join(__dirname, '..', 'docs');
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const CACHE_NAME = 'liga-biblioteca-v' + SHELL;
const LIB = JSON.parse(readRepo('library.json').toString('utf8'));
const TORRE = 'la-torre-que-quiso-celebrar';
const GUIA = 'la-guia-de-prismeer';
const CARN = 'carnival-stories';

function relOf(u) {
  try { return decodeURIComponent(new URL(u, PAGE_URL).pathname.replace(/^\/la-liga-del-desayuno\//, '')); }
  catch (e) { return String(u); }
}
function countingFactory(counts) {
  return (def) => (input, init) => {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    const rel = relOf(u);
    counts[rel] = (counts[rel] || 0) + 1;
    return def(input, init);
  };
}
function hangFactory() {
  return () => () => new Promise(() => {}); /* the road accepts and never answers */
}
function deadFactory() {
  return () => () => Promise.reject(new TypeError('Failed to fetch (offline)'));
}
async function goShelf(h) { h.win.goTab('libro'); await h.tick(150); }
function readBtn(h, id) { return h.doc.querySelector('button[data-act="read"][data-id="' + id + '"]'); }
/* Canonical stringify: the summary is written key-sorted (the
   library's own style) while packages keep their authoring
   order — equality here is about content, never key order. */
function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
async function toShelf(h, id) {
  /* The reader's own road back is its «← Estante» button; from
     anywhere else the tab does it. */
  const back = h.doc.getElementById('bkBack');
  if (back) back.click(); else h.win.goTab('libro');
  await h.until(() => readBtn(h, id), 6000).catch(() => {});
  await h.tick(60);
}

(async () => {
  const s = suite('test56');

  /* ---------- S: every summary agrees with its package ---------- */
  {
    for (const e of LIB.books) {
      const pkg = JSON.parse(fs.readFileSync(path.join(SITE, e.data), 'utf8'));
      s.eq(e.id, pkg.id, 'S0 the entry names its package: ' + e.id);
      s.eq(canon(e.title), canon(pkg.title), 'S1 title rides in the summary: ' + e.id);
      s.eq(canon(e.subtitle || null), canon(pkg.subtitle || null), 'S2 subtitle rides too: ' + e.id);
      s.eq(canon(e.cover), canon(pkg.cover), 'S3 cover rides too: ' + e.id);
      s.eq(canon(e.coverUrl), canon(pkg.coverUrl), 'S4 coverUrl rides too: ' + e.id);
      for (const L of ['es', 'en']) {
        const wantFlags = (pkg.chapters[L] || []).map(c => (c.coming ? 1 : 0));
        s.eq(JSON.stringify(e.chaps[L]), JSON.stringify(wantFlags), 'S5 chapter flags agree (' + L + '): ' + e.id);
        const wantSegs = (pkg.segments[L] || []).map(sg => [sg.chapter, sg.index, sg.duration]);
        s.eq(JSON.stringify(e.segs[L]), JSON.stringify(wantSegs), 'S6 segment triples agree (' + L + '): ' + e.id);
      }
      s.eq(canon(e.ambience || null), canon(pkg.ambience || null), 'S7 ambience agrees where declared: ' + e.id);
      s.eq(canon(e.soundtrack || null), canon(pkg.soundtrack || null), 'S8 soundtrack agrees where declared: ' + e.id);
      s.check(!('chapters' in e) && !('segments' in e) && !('html' in e),
        'S9 the summary carries no content — flags and triples only: ' + e.id);
    }
    const raDir = path.join(SITE, 'readalong');
    s.check(fs.existsSync(raDir), 'S10 the per-book read-along folder exists');
    s.check(!fs.existsSync(path.join(SITE, 'readalong.json')), 'S11 the merged readalong.json is retired from the tree');
    for (const e of LIB.books) {
      const pkg = JSON.parse(fs.readFileSync(path.join(SITE, e.data), 'utf8'));
      const hasSegs = ['es', 'en'].some(L => (pkg.segments[L] || []).length > 0);
      if (hasSegs) {
        const raFile = path.join(raDir, e.id + '.json');
        s.check(fs.existsSync(raFile), 'S12 a narrated book has its own read-along file: ' + e.id);
        if (fs.existsSync(raFile)) {
          const ra = JSON.parse(fs.readFileSync(raFile, 'utf8'));
          s.check(Object.keys(ra).every(k => k === 'es' || k === 'en'), 'S13 …holding language subtrees only: ' + e.id);
        }
      }
    }
  }

  /* ---------- B: the boot fetches no package, no read-along ---------- */
  {
    const counts = {};
    const h = await boot({ fetchFactory: countingFactory(counts) });
    await goShelf(h);
    const pkgFetches = Object.keys(counts).filter(r => r.endsWith('.book.json'));
    s.eq(pkgFetches.length, 0, 'B1 zero book packages travel at boot');
    const raFetches = Object.keys(counts).filter(r => r.includes('readalong'));
    s.eq(raFetches.length, 0, 'B2 zero read-along files travel at boot');
    s.eq(h.doc.querySelectorAll('.spine').length, LIB.books.length, 'B3 the shelf still stands complete — every spine from summaries');
    const T = h.win.__p56Test;
    s.check(!!T, 'B4 the Phase 56 hooks are exposed');
    for (const e of LIB.books) s.eq(T.stub(e.id), true, 'B5 every book stands as a stub after boot: ' + e.id);
    s.eq(T.ra(TORRE), false, 'B6 no timings are home before any open');
  }

  /* ---------- O: first open online — one flight, then it is home ---------- */
  {
    const counts = {};
    const h = await boot({ fetchFactory: countingFactory(counts) });
    await goShelf(h);
    const T = h.win.__p56Test;
    const btn = readBtn(h, TORRE);
    s.check(!!btn, 'O1 La Torre offers its read door from the stub');
    if (btn) {
      btn.click();
      await h.until(() => T.loaded(TORRE), 6000).catch(() => {});
      s.eq(T.loaded(TORRE), true, 'O2 the package lands on first open');
      s.eq(counts['la-torre.book.json'] || 0, 1, 'O3 …in exactly one flight');
      s.eq(counts['readalong/' + TORRE + '.json'] || 0, 1, 'O4 its read-along file rides the same open');
      s.eq(T.ra(TORRE), true, 'O5 the timings are home');
      const pkg = JSON.parse(fs.readFileSync(path.join(SITE, 'la-torre.book.json'), 'utf8'));
      const plain = pkg.chapters.es[0].html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
      const probe = plain.slice(200, 240);
      const body = h.doc.querySelector('.chapter-body');
      s.check(!!body && body.textContent.replace(/\s+/g, ' ').includes(probe),
        'O6 the reader renders the real chapter — its own words, from the package');
    }
    await toShelf(h, GUIA);
    const gBtn = readBtn(h, GUIA);
    s.check(!!gBtn, 'O7 the Guía offers its read door');
    if (gBtn) {
      gBtn.click();
      await h.until(() => T.loaded(GUIA), 6000).catch(() => {});
      s.eq(T.loaded(GUIA), true, 'O8 a second book loads on its own first open');
      s.eq(counts['guia-de-prismeer.book.json'] || 0, 1, 'O9 …one flight of its own');
    }
    await toShelf(h, TORRE);
    const tBtn2 = readBtn(h, TORRE);
    if (tBtn2) {
      tBtn2.click();
      await h.tick(300);
      s.eq(counts['la-torre.book.json'] || 0, 1, 'O10 a loaded book never flies again — reopening is free');
    }
  }

  /* ---------- C: a hanging road, the cache holding the book ---------- */
  {
    const seed = { [CACHE_NAME]: {
      'library.json': readRepo('library.json').toString('utf8'),
      'campaign.json': readRepo('campaign.json').toString('utf8'),
      'voices.json': readRepo('voices.json').toString('utf8'),
      'guia-de-prismeer.book.json': readRepo('guia-de-prismeer.book.json').toString('utf8'),
      ['readalong/' + GUIA + '.json']: readRepo('readalong/' + GUIA + '.json').toString('utf8'),
    } };
    const h = await boot({ fetchFactory: hangFactory(), seedCache: seed });
    await goShelf(h);
    s.eq(h.doc.querySelectorAll('.spine').length, LIB.books.length, 'C1 the shelf stands from the cached list while every fetch hangs');
    const T = h.win.__p56Test;
    const btn = readBtn(h, GUIA);
    s.check(!!btn, 'C2 the Guía offers its read door');
    if (btn) {
      btn.click();
      await h.until(() => !!h.doc.querySelector('.chapter-body'), 8000).catch(() => {});
      s.check(!!h.doc.querySelector('.chapter-body'), 'C3 the open completes from the cache inside the cap — the hanging road never gets a say');
      s.eq(T.loaded(GUIA), true, 'C4 the cached package stands in the stub\'s place');
      s.eq(T.ra(GUIA), true, 'C5 …and its timings came from the cache too');
    }
  }

  /* ---------- F: offline open of a downloaded book, played ---------- */
  {
    const seed = { [CACHE_NAME]: {
      'library.json': readRepo('library.json').toString('utf8'),
      'voices.json': readRepo('voices.json').toString('utf8'),
      'la-torre.book.json': readRepo('la-torre.book.json').toString('utf8'),
      ['readalong/' + TORRE + '.json']: readRepo('readalong/' + TORRE + '.json').toString('utf8'),
    } };
    const h = await boot({ fetchFactory: deadFactory(), seedCache: seed });
    await goShelf(h);
    s.eq(h.doc.querySelectorAll('.spine').length, LIB.books.length, 'F1 the shelf stands offline from the cached list');
    const btn = readBtn(h, TORRE);
    s.check(!!btn, 'F2 the downloaded book offers its read door');
    if (btn) {
      btn.click();
      await h.until(() => !!h.doc.querySelector('.chapter-body'), 8000).catch(() => {});
      s.check(!!h.doc.querySelector('.chapter-body'), 'F3 the reader opens fully offline');
    }
    const P29 = h.win.__p29Test;
    P29.play.start(TORRE, 0);
    await h.until(() => P29.play.state().book === TORRE, 6000).catch(() => {});
    const st = P29.play.state();
    s.check(st.book === TORRE && st.ch === 1, 'F4 playback builds its queue from the cached package — the listen door never needed the road');
  }

  /* ---------- Z: zero packages cached — summaries alone ---------- */
  {
    const h = await boot({ storage: { readPos: { [TORRE]: { lang: 'es', seg: 0, t: 100 } } } });
    await goShelf(h);
    const T = h.win.__p56Test;
    s.eq(h.doc.querySelectorAll('.spine').length, LIB.books.length, 'Z1 every spine stands with no package anywhere near the device');
    for (const e of LIB.books) s.eq(T.stub(e.id), true, 'Z2 stub, honestly: ' + e.id);
    const g = h.doc.querySelector('#bkd-' + GUIA + ' .serialline');
    s.check(!!g && g.textContent.includes('2') && g.textContent.includes('6'), 'Z3 the Guía\'s serial line reads 2 of 6 from its flags alone');
    const c = h.doc.querySelector('#bkd-' + CARN + ' .serialline');
    s.check(!!c && c.textContent.includes('2') && c.textContent.includes('7'), 'Z4 Carnival Stories reads 2 of 7 from its flags alone');
    s.eq(h.win.eval('ambSets().length'), 5, 'Z5 the ambience registry stands complete from summaries (taberna + the Guía\'s three + Carnival\'s one)');
    s.check(h.doc.body.textContent.includes('Sigue donde ibas') || !!h.doc.querySelector('.railcard, .rail'),
      'Z6 the continue rail renders against the stub\'s segment triples');
    const errs = h.errors.filter(e => !/HTMLCanvasElement/.test(e));
    s.eq(errs.length, 0, 'Z7 no page errors on the summaries-only shelf');
  }

  const r = s.done();
  if (typeof process !== 'undefined') process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
