'use strict';
/* Phase 54 suite — Ambiente por Libro: per-book ambience.
   Groups: D the data model (the Guía's declared slots, the
   fallback's shape, Split Step 3's statics) · A the registry on
   production data · B book defaults against production data (the
   Guía's three slots lit at shell 63, so its own default stands)
   · C defaults, picks and the fold law on synthetic data (the
   Carnival slot re-sealed «En camino» at the fetch seam, so the
   refusal still has a world to live in) · P the picker in the
   reader's panel, both data worlds · M the mute and the
   preference outrank every default · V the version trio.
   jsdom does no listening: whether a bed SOUNDS like its place
   is a phone's to judge (the fingerprint ledger carries it). */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const SITE = path.join(__dirname, '..', 'docs');
const GUIA = 'la-guia-de-prismeer';
const TORRE = 'la-torre-que-quiso-celebrar';
const PANTANO = GUIA + ':pantano-de-hither';
const TORRE_NIGHT = GUIA + ':la-torre-al-anochecer';
const CARNAVAL = GUIA + ':luces-del-carnaval';
const CARNAVAL_CS = 'carnival-stories:luces-del-carnaval'; /* Carnival Stories declares the same waltz as its own set (shell 66) */

/* The Guía's package with its Carnival slot re-sealed
   «En camino» — production data itself is fully lit since
   shell 63 (Victor's three files landed and the flags flipped,
   a data edit with no code change, exactly as Phase 54
   designed); the refusal tests still need one declared-but-
   empty slot to refuse, so the seam puts one back. */
function liveSlotsFactory() {
  const reseal = (amb) => {
    if (!amb || !Array.isArray(amb.sets)) return;
    for (const st of amb.sets) if (st.id === 'luces-del-carnaval') st.coming = true;
  };
  return (def) => async (input, init) => {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u.includes('guia-de-prismeer.book.json')) {
      const pkg = await (await def(input, init)).json();
      reseal(pkg.ambience);
      return new Response(JSON.stringify(pkg), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('library.json')) {
      /* Phase 56: the boot builds its ambience registry from the
         entry's SUMMARY — the seam re-seals the slot there too,
         so stub and package tell the same story. */
      const lib = await (await def(input, init)).json();
      for (const e of (lib.books || [])) if (e.id === 'la-guia-de-prismeer') reseal(e.ambience);
      return new Response(JSON.stringify(lib), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return def(input, init);
  };
}

(async () => {
  const s = suite('test54');
  const html = readRepo('index.html').toString('utf8');
  const shelfx = readRepo('shelfx.js') ? readRepo('shelfx.js').toString('utf8') : '';
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- D: the data model + Split Step 3's statics ---------- */
  {
    const guia = JSON.parse(fs.readFileSync(path.join(SITE, 'guia-de-prismeer.book.json'), 'utf8'));
    s.check(!!guia.ambience && Array.isArray(guia.ambience.sets), 'D1 the Guía package declares its ambience');
    s.eq(guia.ambience.default, 'pantano-de-hither', 'D2 ...and names its default set');
    s.eq(guia.ambience.sets.map(x => x.id).join(','), 'pantano-de-hither,luces-del-carnaval,la-torre-al-anochecer',
      'D3 the three slots, in Victor\u2019s order');
    s.eq(guia.ambience.sets.map(x => x.src).join(','), 'music/guia-pantano.mp3,music/guia-carnaval.mp3,music/guia-torre.mp3',
      'D4 ...at their declared paths under music/');
    s.check(guia.ambience.sets.every(x => !x.coming && fs.existsSync(path.join(SITE, x.src))),
      'D5 every slot is lit (shell 63): no coming flag, and each declared file stands in the tree');
    s.check(guia.ambience.sets.every(x => x.name && x.name.es && x.name.en), 'D6 every slot is named in both languages');
    s.eq(guia.ambience.sets[0].name.es, 'Pantano de Hither', 'D7 ...Pantano de Hither');
    s.eq(guia.ambience.sets[1].name.es, 'Luces del Carnaval', 'D8 ...Luces del Carnaval');
    s.eq(guia.ambience.sets[2].name.es, 'La Torre al anochecer', 'D9 ...La Torre al anochecer');
    const torre = JSON.parse(fs.readFileSync(path.join(SITE, 'la-torre.book.json'), 'utf8'));
    s.check(!('ambience' in torre), 'D10 La Torre declares no ambience — the tavern bed is its default by fallback');
    s.check(html.includes('function ambSets(') && html.includes('function applyBookAmbience(') && html.includes('function pickAmbience('),
      'D11 the registry, the default-applier and the pick live in the shell');
    s.check(html.includes("typeof shelfxDeckHTML==='function'"), 'D12 the deck door delegates to shelfx, with its honest fallback');
    s.check(!html.includes('function deckTracks'), 'D13 the deck itself no longer lives in index.html');
    s.check(shelfx.includes('function shelfxDeckHTML') && shelfx.includes('function shelfxRefreshDeck') && shelfx.includes('ambCurSrc()'),
      'D14 shelfx holds the deck, and its ambience row follows the current set');
    const coreMatch = /const CORE = \[([^\]]*)\];/.exec(sw);
    const core = coreMatch ? [...coreMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
    let total = 0; const seen = new Set();
    for (const entry of core) { const rel = entry === './' ? 'index.html' : entry; if (seen.has(rel)) continue; seen.add(rel); total += readRepo(rel).length; }
    s.check(total <= 585000, 'D15 CORE weight after Split Step 3 (' + total + ' B \u2264 585,000)');
    s.check(readRepo('index.html').length <= 535000, 'D16 the size pin holds (' + readRepo('index.html').length + ' B \u2264 535,000)');
  }

  /* ---------- A: the registry on production data ---------- */
  {
    const h = await boot({});
    const T = h.win.__p54Test;
    s.check(!!T, 'A1 the Phase 54 hooks are exposed');
    const sets = T.sets();
    s.eq(sets.length, 5, 'A2 five sets stand in the library: the tavern bed + the Guía\u2019s three + Carnival Stories\u2019 one');
    s.eq(sets[0].key, 'taberna', 'A3 the tavern bed stands first (the fallback)');
    s.eq(sets[0].src, 'music/reading.mp3', 'A4 ...the reading rain, as ever');
    s.check(sets[0].coming === false, 'A5 ...and it is available');
    s.eq(sets.slice(1).map(x => x.key).join(','), [PANTANO, CARNAVAL, TORRE_NIGHT, CARNAVAL_CS].join(','), 'A6 the Guía\u2019s sets follow, then Carnival Stories\u2019, keyed by their books');
    s.check(sets.slice(1).every(x => x.coming === false), 'A7 ...all lit on production data (shell 63) — no «En camino» left');
    s.check(sets.slice(1, 4).every(x => x.owner === 'La Guía de Prismeer') && sets[4].owner === 'Carnival Stories', 'A8 ...labelled by their book');
    s.eq(T.key(), 'taberna', 'A9 the bed starts aimed at the tavern set');
    s.eq(T.curSrc(), 'music/reading.mp3', 'A10 ...playing the tavern file');
  }

  /* ---------- B: book defaults against production data ---------- */
  {
    const h = await boot({});
    const T = h.win.__p54Test;
    T.apply(GUIA);
    s.eq(T.key(), PANTANO, 'B1 opening the Guía aims the bed at its own default — Pantano de Hither, lit at shell 63');
    s.eq(T.loaded(), 'music/guia-pantano.mp3', 'B2 ...and the loaded file is the marsh bed itself');
    T.apply(TORRE);
    s.eq(T.key(), 'taberna', 'B3 opening La Torre (no declaration) lands on the tavern bed too');
  }

  /* ---------- C: defaults, picks and the fold law (synthetic) ---------- */
  {
    const h = await boot({ fetchFactory: liveSlotsFactory() });
    const T = h.win.__p54Test;
    T.apply(GUIA);
    s.eq(T.key(), PANTANO, 'C1 with its slot live, opening the Guía aims the bed at Pantano de Hither');
    s.eq(T.loaded(), 'music/guia-pantano.mp3', 'C2 ...and loads the declared file');
    T.apply(TORRE);
    s.eq(T.key(), 'taberna', 'C3 opening a book with no live set of its own returns the bed to the tavern');
    s.eq(T.loaded(), 'music/reading.mp3', 'C4 ...the switch is reversible');
    T.choose(TORRE_NIGHT);
    s.eq(T.pick(), TORRE_NIGHT, 'C5 a manual pick is recorded');
    s.eq(T.key(), TORRE_NIGHT, 'C6 ...and takes the bed over at once');
    s.eq(T.loaded(), 'music/guia-torre.mp3', 'C7 ...loading La Torre al anochecer');
    T.apply(TORRE);
    s.eq(T.key(), TORRE_NIGHT, 'C8 a book default does NOT override the reader\u2019s pick (the fold law)');
    T.choose(CARNAVAL);
    s.eq(T.pick(), TORRE_NIGHT, 'C9 an «En camino» slot refuses the pick — no dead ends');
    s.eq(T.key(), TORRE_NIGHT, 'C10 ...and the bed never moved');
    T.setPick(null);
    T.apply(TORRE);
    s.eq(T.key(), 'taberna', 'C11 with the pick cleared, defaults rule again');
    T.choose('taberna');
    s.eq(T.pick(), 'taberna', 'C12 the tavern bed itself can be the manual pick');
    T.apply(GUIA);
    s.eq(T.key(), 'taberna', 'C13 ...and it, too, outranks a book\u2019s default');
  }

  /* ---------- P: the picker in the reader's panel ---------- */
  {
    const h = await boot({});
    const doc = h.doc;
    h.win.goTab('libro');
    await h.until(() => doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]'), 8000).catch(() => {});
    doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]').click();
    await h.until(() => doc.querySelector('.readerhead h2'), 8000).catch(() => {});
    const rows = [...doc.querySelectorAll('[data-ambset]')];
    s.eq(rows.length, 5, 'P1 the picker lists every set in the library');
    const tav = rows.find(r => r.getAttribute('data-ambset') === 'taberna');
    s.check(!!tav && !tav.disabled, 'P2 the tavern row stands available — the fallback is always pickable');
    const soon = rows.find(r => r.getAttribute('data-ambset') === PANTANO);
    s.check(!!soon && !soon.disabled, 'P3 the Guía’s default slot stands lit (shell 63) — a live play button, no longer disabled');
    s.check(soon && soon.getAttribute('aria-checked') === 'true', 'P4 ...and it is the current set — opening the Guía lit its own row');
    s.check(soon && soon.textContent.includes('La Guía de Prismeer'), 'P5 ...labelled by its book');
    s.check(doc.querySelector('.ctlpanel').textContent.includes('Elige el ambiente'), 'P6 the picker carries its plain-language name (ES)');
  }
  {
    /* The same panel in the synthetic world: the Guía's default
       lights its own row the moment the reader opens. */
    const h = await boot({ fetchFactory: liveSlotsFactory() });
    const doc = h.doc;
    h.win.goTab('libro');
    await h.until(() => doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]'), 8000).catch(() => {});
    doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]').click();
    await h.until(() => doc.querySelector('.readerhead h2'), 8000).catch(() => {});
    await h.tick(120);
    const T = h.win.__p54Test;
    s.eq(T.key(), PANTANO, 'P7 opening the Guía in the live-slots world switches the bed to its default');
    const row = doc.querySelector('[data-ambset="' + PANTANO + '"]');
    s.check(!!row && !row.disabled && row.getAttribute('aria-checked') === 'true', 'P8 ...and the picker shows that row lit');
    const other = doc.querySelector('[data-ambset="' + TORRE_NIGHT + '"]');
    other.click();
    s.eq(T.pick(), TORRE_NIGHT, 'P9 tapping another live set in the panel makes it the reader\u2019s pick');
    s.eq(T.loaded(), 'music/guia-torre.mp3', 'P10 ...and the bed retargets to it');
  }

  /* ---------- M: the mute and the preference outrank defaults ---------- */
  {
    const h = await boot({ storage: { muted: true }, fetchFactory: liveSlotsFactory() });
    const doc = h.doc;
    h.win.goTab('libro');
    await h.until(() => doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]'), 8000).catch(() => {});
    doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]').click();
    await h.until(() => doc.querySelector('.readerhead h2'), 8000).catch(() => {});
    await h.tick(120);
    const T = h.win.__p54Test;
    s.eq(T.key(), PANTANO, 'M1 under the master mute the default still retargets the bed...');
    s.check(h.amb.paused === true, 'M2 ...but nothing sounds — the mute is never overridden');
  }
  {
    const h = await boot({ storage: { ambOn: false } });
    const T = h.win.__p54Test;
    T.apply(GUIA);
    s.check(T.ambOn() === false, 'M3 applying a book default never switches the ambience preference on');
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
