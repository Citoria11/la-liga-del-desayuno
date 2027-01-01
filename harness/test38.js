'use strict';
/* Phase 38 suite — Route 4: the performance diet + the install kit.
   Groups: P the precache & boot statics (CORE parsed out of the
   shipped sw.js, its weight summed from the repo files themselves;
   the read-along fetch's absence from load()'s awaited chain read
   in the shipped source — the mechanism, not a timing hope) ·
   D the diet, live (library order preserved under parallel fetch,
   the shelf covers carrying their lazy/async hints in the DOM,
   the deferred timings landing after the render and the reader
   none the worse) · I the install kit's five states (generic
   steps, dismissal remembered, a remembered dismissal, the
   captured prompt spent on the platform dialog, iOS steps,
   standalone absence) · V the version trio.
   jsdom does no layout and fires no real beforeinstallprompt:
   the prompt state is driven through the app's own capture path
   with a fake event (installSimulateBIP), and the platform
   detections read navigator/matchMedia at render time, so the
   suite re-points those two surfaces per boot. Real install
   dialogs on real phones remain the parent's live fingerprint. */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */

(async () => {
  const s = suite('test38');
  const html = readRepo('index.html').toString('utf8');
  /* Phase 53: the shelf window lives in shelfx.js now (Split
     Step 2) — the source pins that were always about the shelf's
     template read across the split, as test52 reads authx.js. */
  const shelfx = readRepo('shelfx.js').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- P: precache & boot statics ---------- */
  {
    const coreMatch = /const CORE = \[([^\]]*)\];/.exec(sw);
    s.check(!!coreMatch, 'P1 the CORE list parses out of sw.js');
    const core = coreMatch ? [...coreMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
    s.check(!core.includes('readalong.json'), 'P2 readalong.json is OUT of the precache');
    /* Phase 53 (Split Step 2): campaign.json is OUT too — content
       data, network-firsted and runtime-cached by the worker's
       content branch; the precache keeps the shell and the small
       house files only. */
    s.check(!core.includes('campaign.json'), 'P2b campaign.json is OUT of the precache (Split Step 2)');
    for (const need of ['index.html', 'library.json', 'voices.json', 'manifest.webmanifest', 'firebase-config.js']) {
      s.check(core.includes(need), 'P3 CORE still carries ' + need);
    }
    let total = 0;
    const seen = new Set();
    for (const entry of core) {
      const rel = entry === './' ? 'index.html' : entry;
      if (seen.has(rel)) continue;
      seen.add(rel);
      const buf = readRepo(rel);
      s.check(!!buf, 'P4 CORE entry exists on disk: ' + entry);
      if (buf) total += buf.length;
    }
    s.check(total <= 585000, 'P5 CORE unique weight within budget (' + total + ' B ≤ 585,000)');
    s.check(total < 700000, 'P6 CORE stays a diet, not the old 822 KB shelf (' + total + ' B)');
    const idxBytes = readRepo('index.html').length;
    s.check(idxBytes <= 535000, 'P7 index.html within its budget (' + idxBytes + ' B ≤ 535,000)');

    /* Phase 56: the read-along is per-book now — its loader exists,
       the merged file is never fetched, and no package fetch
       stands in the boot path at all. */
    s.check(html.includes('function loadBookRA('), 'P8 the per-book read-along loader exists (Phase 56)');
    s.check(!/fetch\('readalong\.json'\)/.test(html) && !/fetchJSON\('readalong\.json'\)/.test(html),
      'P9 the merged readalong.json is never fetched — per-book files only');
    s.check(html.includes('function stubBook(') && html.includes('function ensureBookLoaded('),
      'P10 the boot builds shelf stubs; packages load through the lazy door (Phase 56)');
    s.check(!core.includes('bienvenida.book.json'), 'P10b no book package remains in the precache (Phase 56)');
    s.check(shelfx.includes('<img class="cover" src="\'+imgW(coverOf(b))+\'" alt="" loading="lazy" decoding="async">'),
      'P11 the shelf cover template carries lazy + async decoding (Phase 40: through imgW, the WebP seam; Phase 53: read in shelfx.js, its new home)');
    s.check(((html.match(/decoding="async"/g) || []).length + (shelfx.match(/decoding="async"/g) || []).length) >= 5, 'P12 async decoding on all five below-fold content images (index.html + shelfx.js across the split)');
    s.check(!/\.hearth\{/.test(html) && !/\.ringcard\{/.test(html) && !/\.hero-kicker\{/.test(html) && !/\.an-lock\{/.test(html),
      'P13 the retired hearth/ringcard/hero/an-lock rules are gone from the CSS');
    s.check(!/#player\.mini \.sleeprow-note/.test(html), 'P14 the dead sleeprow-note rule is gone');
    /* The Firebase SDKs stay deferred (verified, not assumed). */
    const sdkTags = [...html.matchAll(/<script src="https:[^"]*firebase[^"]*"[^>]*>/g)].map(m => m[0]);
    s.eq(sdkTags.length, 3, 'P15 three Firebase compat SDK tags');
    s.check(sdkTags.every(t => /\bdefer\b/.test(t)), 'P16 every SDK tag carries defer');
  }

  /* ---------- D: the diet, live ---------- */
  {
    const h = await boot({});
    const T = h.win.__p38Test;
    s.check(!!T, 'D1 the Phase 38 test hooks are exposed');
    const libEntries = JSON.parse(fs.readFileSync(path.join(SITE, 'library.json'), 'utf8')).books;
    s.eq(JSON.stringify(T.libOrder()), JSON.stringify(libEntries.map(e => e.id)),
      'D2 the shelf stands in library.json order');
    s.check(!T.raLoaded(), 'D3 no read-along data travels at boot (Phase 56: it loads with its book)');
    h.win.goTab('libro');
    await h.tick(120);
    const covers = [...h.doc.querySelectorAll('.card img.cover')];
    s.eq(h.doc.querySelectorAll('.card').length, libEntries.length, 'D4 the shelf renders every book library.json names');
    const withCover = libEntries.filter(e => { try { return !!JSON.parse(fs.readFileSync(path.join(SITE, e.data), 'utf8')).cover; } catch (err) { return false; } }).length;
    s.check(covers.length === withCover && !!h.doc.querySelector('.nocover'), 'D4b covered books render their cover image; Bienvenida wears its no-cover card, as shipped');
    s.check(covers.every(c => c.getAttribute('loading') === 'lazy'), 'D5 every shelf cover is lazy in the DOM');
    s.check(covers.every(c => c.getAttribute('decoding') === 'async'), 'D6 every shelf cover decodes async in the DOM');
    const readBtn = h.doc.querySelector('button[data-act="read"][data-id="la-torre-que-quiso-celebrar"]');
    s.check(!!readBtn, 'D7 the reader opens from the shelf');
    if (readBtn) {
      readBtn.click();
      await h.tick(200);
      s.check(!!h.doc.querySelector('.chapter-body'), 'D8 the reader renders its chapter with the timings already home');
      s.check(T.raLoaded(), 'D8b …and the book\'s own read-along file landed with the open (Phase 56)');
    }
    const realErrors = h.errors.filter(e => !/HTMLCanvasElement/.test(e)); /* jsdom's canvas notice is the tavern's, not the diet's */
    s.eq(realErrors.length, 0, 'D9 no page errors across the diet boot');
  }

  /* ---------- I: the install kit ---------- */
  {
    /* Boot 1 — a plain browser: generic menu steps, then dismissal. */
    const h = await boot({});
    const T = h.win.__p38Test;
    s.check(!h.doc.getElementById('instBoard'), 'I1 no install card outside Comunidad');
    h.win.goTab('comunidad');
    await h.tick(120);
    s.eq(T.platform(), 'generic', 'I2 a plain browser reads as the generic platform');
    s.check(!!h.doc.getElementById('instBoard'), 'I3 the card stands in Comunidad');
    const slot = h.doc.getElementById('instSlot');
    s.check(!!slot && slot.textContent.includes('Abre el menú de tu navegador'), 'I4 the generic steps speak (ES default)');
    s.check(!!slot && !slot.querySelector('#instGo'), 'I5 no install button without a captured prompt — nothing is faked');
    s.check(!!slot && slot.querySelectorAll('.inststeps li').length === 3, 'I6 three honest steps');
    slot.querySelector('#instNo').click();
    await h.tick(30);
    s.check(T.off() === true, 'I7 dismissal is remembered in state');
    const stored = JSON.parse(h.win.localStorage.getItem('liga-biblio-v1'));
    s.check(stored.installOff === true, 'I8 dismissal persisted to liga-biblio-v1');
    s.check(!h.doc.getElementById('instBoard'), 'I9 the card leaves the DOM on dismissal');
  }
  {
    /* Boot 2 — a remembered dismissal: the card never exists. */
    const h = await boot({ storage: { installOff: true } });
    h.win.goTab('comunidad');
    await h.tick(120);
    s.check(!h.doc.getElementById('instBoard'), 'I10 a remembered dismissal keeps the card away');
  }
  {
    /* Boot 3 — the captured prompt: button, dialog, acceptance. */
    const h = await boot({});
    const T = h.win.__p38Test;
    h.win.goTab('comunidad');
    await h.tick(120);
    T.simulateBIP();
    await h.tick(30);
    s.eq(T.platform(), 'prompt', 'I11 a captured prompt makes the prompt state');
    const go = h.doc.querySelector('#instGo');
    s.check(!!go, 'I12 the install button appears with the captured prompt');
    go.click();
    await h.tick(80);
    s.check(T.fakePrompted(), 'I13 the click spent the prompt on the platform dialog');
    s.check(!!T.choice() && T.choice().outcome === 'accepted', 'I14 the acceptance is the platform’s answer, recorded');
    s.check(T.accepted() === true, 'I15 acceptance is remembered for the session');
    s.check(T.bip() === false, 'I16 a spent prompt cannot be spent twice');
    s.check(!h.doc.getElementById('instBoard'), 'I17 the card steps aside once installed');
  }
  {
    /* Boot 4 — iOS: no prompt API, so the Share-sheet steps. */
    const h = await boot({});
    const T = h.win.__p38Test;
    try {
      Object.defineProperty(h.win.navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        configurable: true,
      });
    } catch (e) {}
    s.check(T.ios() === true, 'I18 the iPhone user agent is read as iOS');
    h.win.goTab('comunidad');
    await h.tick(120);
    s.eq(T.platform(), 'ios', 'I19 iOS reads as the ios platform');
    const slot = h.doc.getElementById('instSlot');
    s.check(!!slot && slot.textContent.includes('Compartir'), 'I20 the Share-sheet steps speak');
    s.check(!!slot && !slot.querySelector('#instGo'), 'I21 iOS gets steps, never a fake button');
  }
  {
    /* Boot 5 — already installed: standalone swallows the card whole. */
    const h = await boot({});
    const T = h.win.__p38Test;
    h.win.matchMedia = (q) => ({ matches: String(q).includes('display-mode'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    s.check(T.standalone() === true, 'I22 standalone display-mode is detected');
    T.simulateBIP();
    h.win.goTab('comunidad');
    await h.tick(120);
    s.eq(T.platform(), 'standalone', 'I23 standalone outranks even a captured prompt');
    s.check(!h.doc.getElementById('instBoard'), 'I24 no card at all once installed');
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
