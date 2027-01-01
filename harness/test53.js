'use strict';
/* Phase 53 suite — La Estantería Verdadera: the library at scale.
   Groups: D the data model (library.json's new fields, the split's
   statics) · B the bookcase on production data (wing, boards,
   plaques, spines, the tomo numeral, the reading table, the fold
   law) · R «Sigue donde ibas» (the rail from seeded progress, and
   its landing at the right chapter) · C the catalog (toggle,
   search, filters, the row's walk back to the bookcase) · L lore
   on synthetic data (the second wing, the lore board, the seal,
   the line, both languages) · E editions (the newest stands, the
   superseded lives in the Archivo and still opens) · M the
   reduced-motion pin · V the version trio.
   The synthetic boots override ONLY library.json at the fetch
   seam; the book packages are the real ones. jsdom does no
   layout: spine sizes, wood and wax are a phone's to judge (the
   fingerprint ledger carries them). */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo, PAGE_URL } = require('./boot');
const SITE = path.join(__dirname, '..', 'docs');
const TORRE = 'la-torre-que-quiso-celebrar';

function libFactory(libObj) {
  return (def) => (input, init) => {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u.includes('library.json')) {
      return Promise.resolve(new Response(JSON.stringify(libObj), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return def(input, init);
  };
}
const WINGS2 = [
  { id: 'witchlight', name: { es: 'Wild Beyond the Witchlight', en: 'Wild Beyond the Witchlight' } },
  { id: 'strahd', name: { es: 'La Maldición de Strahd', en: 'Curse of Strahd' } },
];
/* The serialized fixture (Amendments 2+3): La Torre's real
   package, re-cut at the fetch seam — chapters 1–3 released with
   audio, chapter 4 released text-only, chapters 5–6 present ONLY
   as index entries ({n, title, coming:true} — the shipped field,
   no content, no segments). */
function serialFactory() {
  const recut = (pkg) => {
    for (const L of ['es', 'en']) {
      pkg.chapters[L] = pkg.chapters[L].map(c => (c.n >= 5 ? { n: c.n, title: c.title, coming: true } : c));
      pkg.segments[L] = (pkg.segments[L] || []).filter(sg => sg.chapter <= 3);
    }
    return pkg;
  };
  return (def) => async (input, init) => {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u.includes('la-torre.book.json')) {
      const pkg = recut(await (await def(input, init)).json());
      return new Response(JSON.stringify(pkg), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('library.json')) {
      /* Phase 56: the boot builds the shelf from the entry's
         SUMMARY now — the synthetic entry must carry one, derived
         from the same re-cut package, or the S group's serial
         states (read off the stub) would describe another book. */
      const pkg = recut(await (await def(PAGE_URL + 'la-torre.book.json', init)).json());
      const entry = { data: 'la-torre.book.json', id: TORRE, kind: 'lore', wing: 'witchlight', work: 'guia', edition: 1, author: 'Tinsel',
        title: pkg.title, subtitle: pkg.subtitle || { es: '', en: '' }, cover: pkg.cover, coverUrl: pkg.coverUrl, chaps: {}, segs: {} };
      for (const L of ['es', 'en']) {
        entry.chaps[L] = pkg.chapters[L].map(c => (c.coming ? 1 : 0));
        entry.segs[L] = (pkg.segments[L] || []).map(sg => [sg.chapter, sg.index, sg.duration]);
      }
      const lib = { wings: [WINGS2[0]], books: [entry] };
      return new Response(JSON.stringify(lib), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return def(input, init);
  };
}

(async () => {
  const s = suite('test53');
  const html = readRepo('index.html').toString('utf8');
  const shelfx = readRepo('shelfx.js') ? readRepo('shelfx.js').toString('utf8') : '';
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- D: the data model + the split's statics ---------- */
  {
    const lib = JSON.parse(fs.readFileSync(path.join(SITE, 'library.json'), 'utf8'));
    s.check(Array.isArray(lib.wings) && lib.wings.some(w => w.id === 'witchlight'), 'D1 library.json names its wings; witchlight is the first');
    for (const e of lib.books) {
      s.check(typeof e.kind === 'string' && typeof e.wing === 'string' && typeof e.work === 'string' && Number.isInteger(e.edition),
        'D2 entry carries kind/wing/work/edition: ' + e.id);
    }
    const torre = lib.books.find(b => b.id === TORRE);
    s.check(torre.kind === 'cronica' && torre.tomo === 1 && torre.wing === 'witchlight', 'D3 La Torre: crónica, tomo 1, ala witchlight');
    s.check(shelfx.length > 5000 && shelfx.includes('function shelfxRender'), 'D4 the shelf window lives in shelfx.js');
    s.check(html.includes('<script src="shelfx.js" defer></script>'), 'D5 index.html loads shelfx.js deferred');
    s.check(html.includes("typeof shelfxRender==='function'"), 'D6 the renderShelf door delegates, with its honest fallback');
    const coreMatch = /const CORE = \[([^\]]*)\];/.exec(sw);
    const core = coreMatch ? [...coreMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
    s.check(!core.includes('shelfx.js'), 'D7 shelfx.js is NOT precached (runtime cache, the versioned one)');
    let total = 0; const seen = new Set();
    for (const entry of core) { const rel = entry === './' ? 'index.html' : entry; if (seen.has(rel)) continue; seen.add(rel); total += readRepo(rel).length; }
    s.check(total <= 585000, 'D8 CORE weight after Split Step 2 (' + total + ' B ≤ 585,000)');
    s.check(total < 584757, 'D9 ...and lighter than shell 57\u2019s 584,757 B — the split bought real room');
  }

  /* ---------- B: the bookcase on production data ---------- */
  {
    const libDisk = JSON.parse(fs.readFileSync(path.join(SITE, 'library.json'), 'utf8'));
    const entries = libDisk.books;
    const loreEntries = entries.filter(e => e.kind === 'lore');
    const boardKinds = new Set(entries.map(e => e.kind === 'lore' ? 'lore' : 'cronica'));
    const h = await boot({});
    const T = h.win.__p53Test;
    s.check(!!T, 'B1 the Phase 53 hooks are exposed');
    h.win.goTab('libro');
    await h.tick(150);
    const doc = h.doc;
    s.check(!!doc.querySelector('.bookcase'), 'B2 the bookcase stands');
    const wings = doc.querySelectorAll('.wing');
    s.eq(wings.length, 1, 'B3 one wing on the shelf today');
    s.eq(wings[0].getAttribute('data-wing'), 'witchlight', 'B4 ...the witchlight wing');
    s.check(doc.querySelector('.wingplaque').textContent.includes('Wild Beyond the Witchlight'), 'B5 the wing wears its campaign\u2019s name');
    s.eq(doc.querySelectorAll('.caseboard').length, boardKinds.size, 'B6 one board per kind the data holds (no empty boards)');
    s.check(!!doc.querySelector('.caseboard[data-kind="cronica"]'), 'B7 the chronicles\u2019 board stands');
    s.check(doc.querySelector('.caseboard[data-kind="cronica"] .plaque').textContent.includes('Las Crónicas'), 'B8 its brass plaque speaks (ES)');
    if (loreEntries.length) {
      const lb = doc.querySelector('.caseboard[data-kind="lore"]');
      s.check(!!lb && lb.querySelector('.plaque').textContent.includes('El Saber de Prismeer'), 'B8b the lore board stands under its own plaque');
    }
    const spines = [...doc.querySelectorAll('.spine')];
    s.eq(spines.length, entries.length, 'B9 every book in library.json stands as a spine');
    const torreSpine = doc.querySelector('.spine[data-spine="' + TORRE + '"]');
    s.check(!!torreSpine, 'B10 La Torre stands');
    s.check(torreSpine.querySelector('.spt').textContent.includes('La Torre que Quiso Celebrar'), 'B11 its title is lettered on the spine');
    s.eq(torreSpine.querySelector('.sptom').textContent, 'I', 'B12 ...with its tomo numeral, I');
    s.eq(doc.querySelectorAll('.spine .seal').length, loreEntries.length, 'B13 one wax seal per lore book in the data — and no more');
    s.check(!torreSpine.querySelector('.seal'), 'B13b the played chronicle wears no seal');
    for (const le of loreEntries) {
      const ls = doc.querySelector('.spine[data-spine="' + le.id + '"]');
      s.check(!!ls && ls.classList.contains('lore') && !!ls.querySelector('.seal'), 'B13c the lore book wears its seal: ' + le.id);
      const ld = doc.getElementById('bkd-' + le.id);
      s.check(!!ld && !!ld.querySelector('.loreline') && ld.querySelector('.loreline').textContent.includes('no jugadas en la mesa'),
        'B13d ...and its detail carries the lore line: ' + le.id);
    }
    const details = [...doc.querySelectorAll('.bkdetail')];
    s.eq(details.length, entries.length, 'B14 every book\u2019s detail lives on the reading table');
    s.eq(details.filter(d => !d.classList.contains('tucked')).length, 1, 'B15 exactly one stands open (the house default)');
    const torreDetail = doc.getElementById('bkd-' + TORRE);
    s.check(torreDetail.querySelector('.meta').textContent.includes('Tomo I'), 'B16 La Torre\u2019s detail names its tomo');
    s.check(!torreDetail.querySelector('.loreline'), 'B17 a chronicle carries no lore line');
    torreSpine.click();
    await h.tick(60);
    s.check(!torreDetail.classList.contains('tucked') && torreSpine.classList.contains('out'), 'B18 a tap pulls the book out and opens its detail');
    s.eq(T.pick(), TORRE, 'B19 the pick is La Torre');
    torreSpine.click();
    await h.tick(60);
    s.check(torreDetail.classList.contains('tucked') && T.pick() === null, 'B20 a second tap folds it away — and the fold is remembered (the fold law)');
    h.win.setLang('en');
    await h.tick(120);
    s.check(h.doc.querySelector('.plaque').textContent.includes('The Chronicles'), 'B21 the plaque follows the language toggle (EN)');
    const errs = h.errors.filter(e => !/HTMLCanvasElement/.test(e));
    s.eq(errs.length, 0, 'B22 no page errors across the bookcase boot');
  }

  /* ---------- R: «Sigue donde ibas» ---------- */
  {
    const h = await boot({ storage: {
      read: { [TORRE]: { es: { ch: 3 } } },
      listen: {},
      pts: { [TORRE]: 1750000000000 },
    } });
    h.win.goTab('libro');
    await h.tick(150);
    const item = h.doc.querySelector('.railitem[data-rail="' + TORRE + '"]');
    s.check(!!item, 'R1 the rail offers the unfinished book');
    s.check(item.querySelector('.rails').textContent.includes('Capítulo 3'), 'R2 ...at its chapter');
    s.check(item.querySelector('.rails').textContent.includes('%'), 'R3 ...with its progress');
    s.check(!h.doc.querySelector('.railitem[data-rail="bienvenida"]'), 'R4 an untouched book is not on the rail');
    item.click();
    await h.tick(250);
    s.check(!!h.doc.querySelector('.readerhead'), 'R5 the tap lands in the reader');
    s.check(h.doc.querySelector('.readerprog').textContent.includes('3'), 'R6 ...at chapter 3, where the reader left off');
  }

  /* ---------- C: the catalog ---------- */
  {
    const libDisk = JSON.parse(fs.readFileSync(path.join(SITE, 'library.json'), 'utf8'));
    const entries = libDisk.books;
    const loreCount = entries.filter(e => e.kind === 'lore').length;
    const campDisk = JSON.parse(fs.readFileSync(path.join(SITE, 'campaign.json'), 'utf8'));
    const tinselBooks = new Set(campDisk.quotes.filter(q => q.speaker === 'Tinsel').map(q => q.book));
    const h = await boot({});
    const win = h.win, doc = h.doc;
    win.goTab('libro');
    await h.tick(150);
    doc.querySelector('[data-view="cat"]').click();
    await h.tick(120);
    s.check(!!doc.querySelector('.catbox'), 'C1 the toggle opens the catalog');
    s.eq(doc.querySelectorAll('.catrow').length, entries.length, 'C2 every book in library.json is listed');
    const q = doc.getElementById('catQ');
    q.value = 'torre'; q.dispatchEvent(new win.Event('input'));
    await h.tick(40);
    s.eq(doc.querySelectorAll('.catrow').length, 1, 'C3 search narrows by title');
    q.value = 'zzz-nada'; q.dispatchEvent(new win.Event('input'));
    await h.tick(40);
    s.check(!!doc.querySelector('.catempty'), 'C4 a search with no match says so');
    q.value = ''; q.dispatchEvent(new win.Event('input'));
    await h.tick(40);
    const kind = doc.getElementById('catKind');
    kind.value = 'lore'; kind.dispatchEvent(new win.Event('change'));
    await h.tick(40);
    s.eq(doc.querySelectorAll('.catrow').length, loreCount, 'C5 the lore filter lists exactly the lore books in the data');
    s.check([...doc.querySelectorAll('.catrow')].every(r => !!r.querySelector('.seal')), 'C5b ...each wearing its seal in the catalog too');
    kind.value = ''; kind.dispatchEvent(new win.Event('change'));
    await h.tick(40);
    const chr = doc.getElementById('catChr');
    s.check(!!chr, 'C6 the character filter exists — the quote wall\u2019s speakers support it');
    const hasTinsel = chr && [...chr.options].some(o => o.value === 'Tinsel');
    s.check(hasTinsel, 'C7 ...and Tinsel, who speaks in La Torre, is one of its options');
    if (hasTinsel) {
      chr.value = 'Tinsel'; chr.dispatchEvent(new win.Event('change'));
      await h.tick(40);
      s.eq(doc.querySelectorAll('.catrow').length, tinselBooks.size, 'C8 filtering by Tinsel leaves exactly the books his quotes live in');
      s.check(doc.querySelector('.catrow').getAttribute('data-cat') === TORRE, 'C9 ...the right book');
    }
    chr.value = ''; chr.dispatchEvent(new win.Event('change'));
    await h.tick(40);
    const state = doc.getElementById('catState');
    state.value = 'mid'; state.dispatchEvent(new win.Event('change'));
    await h.tick(40);
    s.eq(doc.querySelectorAll('.catrow').length, 0, 'C10 "unfinished" is empty on a fresh device');
    state.value = 'new'; state.dispatchEvent(new win.Event('change'));
    await h.tick(40);
    s.eq(doc.querySelectorAll('.catrow').length, entries.length, 'C11 "not started" holds them all');
    doc.querySelector('.catrow[data-cat="' + TORRE + '"]').click();
    await h.tick(150);
    s.check(!!doc.querySelector('.bookcase'), 'C12 a row tap walks back to the bookcase');
    s.check(!doc.getElementById('bkd-' + TORRE).classList.contains('tucked'), 'C13 ...with that book open on the table');
  }

  /* ---------- L: lore + a second wing, on synthetic data ---------- */
  {
    const lib = { wings: WINGS2, books: [
      { data: 'la-torre.book.json', id: TORRE, kind: 'lore', wing: 'witchlight', work: 'guia', edition: 1, spine: '#224422', author: 'Tinsel' },
      { data: 'bienvenida.book.json', id: 'bienvenida', kind: 'cronica', wing: 'strahd', work: 'bienvenida', edition: 1 },
    ] };
    const h = await boot({ fetchFactory: libFactory(lib) });
    const doc = h.doc;
    h.win.goTab('libro');
    await h.tick(180);
    s.eq(doc.querySelectorAll('.wing').length, 2, 'L1 two wings stand when the data names two campaigns');
    s.check([...doc.querySelectorAll('.wingplaque')].some(p => p.textContent.includes('La Maldición de Strahd')), 'L2 the second wing wears its own plaque');
    const loreBoard = doc.querySelector('.caseboard[data-kind="lore"]');
    s.check(!!loreBoard, 'L3 the lore board exists');
    s.check(loreBoard.querySelector('.plaque').textContent.includes('El Saber de Prismeer'), 'L4 ...under its brass plaque');
    const spine = doc.querySelector('.spine[data-spine="' + TORRE + '"]');
    s.check(spine.classList.contains('lore') && !!spine.querySelector('.seal'), 'L5 the lore spine wears the wax seal');
    s.check(spine.getAttribute('aria-label').includes('Libro de lore'), 'L6 ...and says so to a screen reader');
    const line = doc.getElementById('bkd-' + TORRE).querySelector('.loreline');
    s.check(!!line && line.textContent.includes('no jugadas en la mesa'), 'L7 the detail carries the lore line in plain words');
    s.check(!!line.querySelector('.seal'), 'L8 ...with the seal beside it');
    s.check(!doc.querySelector('.spine[data-spine="bienvenida"] .seal'), 'L9 the chronicle in the other wing wears no seal');
    doc.querySelector('[data-view="cat"]').click();
    await h.tick(120);
    const kind = doc.getElementById('catKind');
    kind.value = 'lore'; kind.dispatchEvent(new h.win.Event('change'));
    await h.tick(40);
    const rows = doc.querySelectorAll('.catrow');
    s.eq(rows.length, 1, 'L10 the catalog\u2019s lore filter finds the lore book');
    s.check(!!rows[0].querySelector('.seal'), 'L11 ...and the catalog row wears the seal too');
    kind.value = ''; kind.dispatchEvent(new h.win.Event('change'));
    await h.tick(40);
    const q = doc.getElementById('catQ');
    q.value = 'tinsel'; q.dispatchEvent(new h.win.Event('input'));
    await h.tick(40);
    s.eq(doc.querySelectorAll('.catrow').length, 1, 'L12 search finds the book by its author');
    h.win.setLang('en');
    await h.tick(150);
    h.win.goTab('libro');
    await h.tick(150);
    doc.querySelector('[data-view="case"]').click();
    await h.tick(120);
    const lineEn = doc.getElementById('bkd-' + TORRE).querySelector('.loreline');
    s.check(!!lineEn && lineEn.textContent.includes('not played at the table'), 'L13 the lore line speaks English under the toggle');
    s.check([...doc.querySelectorAll('.plaque')].some(p => p.textContent.includes('Lore of Prismeer')), 'L14 ...and so does the lore plaque');
  }

  /* ---------- E: editions replace; the Archivo keeps the rest ---------- */
  {
    const lib = { wings: [WINGS2[0]], books: [
      { data: 'bienvenida.book.json', id: 'bienvenida', kind: 'casa', wing: 'witchlight', work: 'guia', edition: 1 },
      { data: 'la-torre.book.json', id: TORRE, kind: 'cronica', wing: 'witchlight', tomo: 1, work: 'guia', edition: 2 },
    ] };
    const h = await boot({ fetchFactory: libFactory(lib) });
    const T = h.win.__p53Test, doc = h.doc;
    h.win.goTab('libro');
    await h.tick(180);
    s.eq(JSON.stringify(T.lib().map(b => b.id)), JSON.stringify([TORRE]), 'E1 only the newest edition stands in LIB');
    s.eq(JSON.stringify(T.arc()), JSON.stringify(['bienvenida']), 'E2 the superseded edition lives in the archive');
    s.eq(doc.querySelectorAll('.spine').length, 1, 'E3 one spine on the board — the editions never compete');
    s.check(!doc.getElementById('bkd-bienvenida'), 'E4 the superseded edition has no detail block of its own');
    const arc = doc.querySelector('#bkd-' + TORRE + ' .arc-exp');
    s.check(!!arc, 'E5 the current edition\u2019s detail carries the Archivo');
    s.check(arc.textContent.includes('Archivo') && arc.textContent.includes('Edición anterior'), 'E6 ...naming what it keeps');
    const arcBtn = arc.querySelector('button[data-act="read"][data-id="bienvenida"]');
    s.check(!!arcBtn, 'E7 the archived edition keeps its Leer door');
    arcBtn.click();
    await h.tick(250);
    const h2 = doc.querySelector('.readerhead h2');
    s.check(!!h2 && h2.textContent.includes('Bienvenidos'), 'E8 the archived edition still opens and reads');
    doc.getElementById('bkBack').click();
    await h.tick(150);
    s.check(!!doc.querySelector('.bookcase'), 'E9 ...and the way back lands on the bookcase');
    s.eq(T.finDone(TORRE), false, 'E10 a fresh book is not finish-marked');
  }

  /* ---------- S: serialized publication (Amendments 2+3) ---------- */
  {
    const h = await boot({ storage: { read: { [TORRE]: { es: { ch: 3 } } } }, fetchFactory: serialFactory() });
    const T = h.win.__p53Test, doc = h.doc, win = h.win;
    win.goTab('libro');
    await h.tick(200);
    const spine = doc.querySelector('.spine[data-spine="' + TORRE + '"]');
    s.check(!!spine && !!spine.querySelector('.srib'), 'S1 the serializing book\u2019s spine wears the gold ribbon');
    s.check(spine.getAttribute('aria-label').includes('Publicándose por entregas'), 'S2 ...and the marker reaches a screen reader');
    const ser = doc.querySelector('#bkd-' + TORRE + ' .serialline');
    s.check(!!ser && ser.textContent.includes('Publicándose por entregas'), 'S3 the detail carries the «Publicándose por entregas» line');
    s.check(!!ser && ser.textContent.includes('4') && ser.textContent.includes('6'), 'S4 ...counting 4 released of 6 chapters');
    s.eq(JSON.stringify(T.serial(TORRE)), JSON.stringify({ serial: true, rel: 4, total: 6 }), 'S5 the model reads: serializing, 4 of 6 released');
    s.eq(win.eval('bookProgress(LIB[0]).pct'), 50, 'S6 progress is measured against RELEASED chapters (2 of 4, not 2 of 6)');
    doc.querySelector('#bkd-' + TORRE + ' button[data-act="read"]').click();
    await h.tick(250);
    doc.getElementById('rdMapBtn').click();
    await h.tick(150);
    const rows = [...doc.querySelectorAll('#chapList .chaprow')];
    s.eq(rows.length, 6, 'S7 the chapter map lists all six chapters — anticipation, not absence');
    const soonRows = rows.filter(r => r.classList.contains('soon'));
    s.eq(soonRows.length, 2, 'S8 two rows wait «En camino»');
    s.check(soonRows.every(r => r.textContent.includes('En camino') && !r.hasAttribute('data-chaprow')), 'S9 ...titled, marked, and not tappable');
    s.check(rows[3].tagName === 'BUTTON', 'S10 the released text-only chapter is a live row');
    doc.getElementById('chapSheetClose').click();
    await h.tick(120);
    win.eval('jumpToChapter(LIB[0], 5, true)');
    await h.tick(60);
    s.eq(win.eval('readPos(LIB[0].id)'), 3, 'S11 a jump into an en-camino chapter is refused, politely');
    win.eval('setChapter(LIB[0], 5)');
    await h.tick(200);
    const soon = doc.querySelector('.chapsoon');
    s.check(!!soon && soon.textContent.includes('En camino'), 'S12 landing on an en-camino chapter shows its waiting page');
    s.check(!doc.querySelector('.chapter-body').textContent.includes('undefined'), 'S13 ...never a raw undefined');
    win.eval('setChapter(LIB[0], 4)');
    await h.tick(200);
    const audioSoon = doc.querySelector('#readerCtl .ctlaudio-soon');
    s.check(!!audioSoon && audioSoon.textContent.includes('Audio en camino'), 'S14 a released chapter without audio says «Audio en camino» in the panel');
    s.check(!doc.getElementById('bkListen'), 'S15 ...and offers no dead listen button');
    win.eval('bookFinish(LIB[0])');
    await h.tick(60);
    s.eq(win.eval('!!(S.finished && S.finished[LIB[0].id])'), false, 'S16 no finish is marked while the book is still arriving');
    s.eq(T.finDone(TORRE), false, 'S17 ...and finDone agrees');
    const errs = h.errors.filter(e => !/HTMLCanvasElement/.test(e));
    s.eq(errs.length, 0, 'S18 no page errors across the serialized boot');
  }
  {
    /* the entrega greeting: the last visit's record says 2
       chapters were out; the package now carries 4 */
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    const h = await boot({ storage: {
      lastVisit: { t: Date.now() - 86400000, shell: vj.shell, prog: { [TORRE]: 0 }, rel: { [TORRE]: 2 } },
    }, fetchFactory: serialFactory() });
    await h.until(() => h.doc.querySelector('.sylv'), 6000).catch(() => {});
    await h.tick(150);
    const strip = h.doc.querySelector('.sylv');
    s.check(!!strip, 'S19 a new entrega earns the since-last-visit strip');
    s.check(!!strip && strip.textContent.includes('Nueva entrega'), 'S20 ...announced as «Nueva entrega»');
    s.check(!!strip && strip.textContent.includes('La Torre que Quiso Celebrar'), 'S21 ...naming the book');
    const lv = JSON.parse(h.win.localStorage.getItem('liga-biblio-v1')).lastVisit;
    s.eq(lv.rel[TORRE], 4, 'S22 the rewritten record snapshots the new released count');
  }

  /* ---------- M: reduced motion ---------- */
  {
    s.check(html.includes('#progress,.spine,.bkdetail{transition:none}'), 'M1 the reduced-motion block stills the spines and the details');
    s.check(shelfx.includes('tavReduced()'), 'M2 the shelf\u2019s own scrolling honours reduced motion');
  }

  /* ---------- V: the trio ---------- */
  {
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    s.check(new RegExp('const SHELL_VERSION=' + vj.shell + ';').test(html), 'V1 SHELL_VERSION matches version.json (v' + vj.shell + ')');
    s.check(sw.includes('liga-biblioteca-v' + vj.shell), 'V2 the SW cache matches version.json');
    const camp = JSON.parse(fs.readFileSync(path.join(SITE, 'campaign.json'), 'utf8'));
    s.eq(camp.changelog[0].v, vj.shell, 'V3 the changelog head matches the shell');
    s.check(camp.changelog[0].notes.es.length >= 2 && camp.changelog[0].notes.en.length >= 2
      && camp.changelog[0].notes.es.every(n => n.length > 20) && camp.changelog[0].notes.en.every(n => n.length > 20),
      'V4 the head entry carries real notes in both languages');
  }

  const r = s.done();
  if (typeof process !== 'undefined') process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
