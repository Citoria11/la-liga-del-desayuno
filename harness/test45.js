'use strict';
/* Phase 45 suite — Inicio gives space back and greets returners.
   Groups: N the What's New fold (the header always rendered; the
   fold toggles the body and persists across a reload; a version
   bump NEVER unfolds a folded card — it only lights the marker;
   engaging with the head marks seen; the archive path intact) ·
   S the "since your last visit" strip (first visit: no strip,
   the visit recorded; a return with newer notes: the strip names
   them; a return with nothing new: silence; the progress line
   only when the snapshot truly moved; the ✕ hides it for the
   session and the next load recomputes from the updated record) ·
   E the strip and the card in English · V the trio (version read from version.json). */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const CAMP = JSON.parse(readRepo('campaign.json').toString('utf8'));
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const NEXT = SHELL + 1;
/* The app's own short-title rule (newsShortTitle in index.html),
   mirrored so the strip checks pin the DERIVATION, never the
   changelog's wording: first note, cut at its opening colon or
   full stop when that lands within 60 chars, capped at 64. */
function shortTitle(note) {
  let s = String(note);
  const cut = s.search(/[:.]/);
  if (cut > 0 && cut <= 60) s = s.slice(0, cut);
  if (s.length > 64) s = s.slice(0, 63).trim() + '…';
  return s;
}
const SHORT = (i, lang) => shortTitle(CAMP.changelog[i].notes[lang][0]);

function storedOf(win) { return JSON.parse(win.localStorage.getItem('liga-biblio-v1') || '{}'); }
function newsCard(doc) { return doc.querySelector('#newsSlot .newscard'); }
function newsHead(doc) { return doc.querySelector('#newsSlot [data-newshead]'); }

/* A campaign.json with one newer entry on top — the next
   version arriving, for the bump checks. */
function bumpFactory(def) {
  return async (input) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const res = await def(input);
    if (!/campaign\.json/.test(url)) return res;
    const data = JSON.parse(await res.clone().text());
    data.changelog = [{
      v: NEXT, date: '2026-12-31',
      notes: { es: ['La prueba de la próxima versión: una nota de mentira para el arnés.'],
               en: ['The next-version test: a harness-only note.'] },
    }].concat(data.changelog);
    return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}

(async () => {
  const s = suite('test45');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- N: the fold ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    await h.until(() => newsHead(doc), 6000).catch(() => {});
    const T = win.__p45Test;
    s.check(!!T, 'N0 __p45Test hooks present');
    s.check(!!newsCard(doc), 'N1 a fresh visitor gets the card (unseen news)');
    s.check(!!newsHead(doc), 'N2 the header row is rendered');
    s.check(!newsCard(doc).classList.contains('folded'), 'N3 ...open by default while the news is unseen');
    s.eq(newsHead(doc).getAttribute('aria-expanded'), 'true', 'N4 the head is a real button, expanded');
    s.check(!!newsCard(doc).querySelector('.newsnew'), 'N5 the unseen tag is lit');
    s.check(newsHead(doc).textContent.includes('Novedades · v' + SHELL), 'N6 the head carries the title and the version');
    s.check(newsHead(doc).textContent.includes(SHORT(0, 'es')), 'N7 ...and the newest entry short title');
    s.check(newsCard(doc).querySelector('.newsbody .newslist li').textContent.includes(CAMP.changelog[0].notes.es[0].slice(0, 30)), 'N8 the body carries the newest entry notes');

    /* fold it by hand */
    newsHead(doc).click();
    await h.tick(120);
    s.check(newsCard(doc).classList.contains('folded'), 'N9 a tap on the head folds the card');
    s.eq(newsHead(doc).getAttribute('aria-expanded'), 'false', 'N10 aria-expanded follows the fold');
    s.check(!newsCard(doc).querySelector('.newsnew'), 'N11 engaging with the head puts the tag out');
    let st = storedOf(win);
    s.eq(st.newsFold, true, 'N12 the fold choice is persisted');
    s.eq(st.newsSeen, SHELL, 'N13 ...and the entry is marked seen');

    /* reload: the folded choice survives, the header stands */
    const h2 = await boot({ storage: st });
    await h2.until(() => newsHead(h2.doc), 6000).catch(() => {});
    s.check(!!newsCard(h2.doc), 'N14 after a reload the card still stands (its header, at least)');
    s.check(newsCard(h2.doc).classList.contains('folded'), 'N15 ...still folded — the choice persisted');
    s.check(!newsCard(h2.doc).querySelector('.newsnew'), 'N16 ...with no tag (the running entry was seen)');

    /* open it again; that persists too */
    newsHead(h2.doc).click();
    await h2.tick(120);
    s.check(!newsCard(h2.doc).classList.contains('folded'), 'N17 a second tap unfolds it');
    st = storedOf(h2.win);
    s.eq(st.newsFold, false, 'N18 the open choice is persisted as well');
    h.dom.window.close(); h2.dom.window.close();
  }
  {
    /* the bump: folded choice + a newer version — stays folded, tag lit */
    const storage = { newsFold: true, newsSeen: SHELL };
    const h = await boot({ storage, fetchFactory: bumpFactory });
    const { doc } = h;
    await h.until(() => newsHead(doc), 6000).catch(() => {});
    s.check(!!newsCard(doc), 'B1 the card stands under the bumped changelog');
    s.check(newsHead(doc).textContent.includes('v' + NEXT), 'B2 the head names the new version');
    s.check(newsCard(doc).classList.contains('folded'), 'B3 a newer version NEVER unfolds a folded card');
    s.check(!!newsCard(doc).querySelector('.newsnew'), 'B4 ...it only lights the tag');
    s.eq(newsHead(doc).getAttribute('aria-expanded'), 'false', 'B5 aria-expanded stays honest');
    newsHead(doc).click();
    await h.tick(120);
    s.check(!newsCard(doc).classList.contains('folded'), 'B6 opening it by hand works');
    s.eq(storedOf(h.win).newsSeen, NEXT, 'B7 ...and marks the new entry seen');
    h.dom.window.close();
  }
  {
    /* the archive path is untouched */
    const h = await boot({});
    const { win, doc } = h;
    win.goTab('comunidad');
    await h.tick(200);
    const arch = doc.getElementById('newsArchive');
    s.check(!!arch, 'A1 the archive still lives in Comunidad');
    s.check(arch.textContent.includes(SHORT(2, 'es')), 'A2 ...with the older entries in it');
    s.check(!!doc.querySelector('[data-vtag]'), 'A3 the footer version tag (its door) still stands');
    h.dom.window.close();
  }

  /* ---------- S: since your last visit ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    await h.until(() => newsHead(doc), 6000).catch(() => {});
    await h.tick(150);
    s.check(!doc.querySelector('.sylv'), 'S1 a first visit gets NO strip');
    const lv = storedOf(win).lastVisit;
    s.check(!!lv && typeof lv.t === 'number', 'S2 ...but the visit is recorded (timestamp)');
    s.eq(lv && lv.shell, SHELL, 'S3 ...under the running shell');
    s.check(!!lv && typeof lv.prog[BOOK] === 'number' && typeof lv.prog['bienvenida'] === 'number',
      'S4 ...with a progress snapshot per book');
    h.dom.window.close();
  }
  {
    const storage = { lastVisit: { t: Date.now() - 86400000, shell: SHELL - 3, prog: {} } };
    const h = await boot({ storage });
    const { win, doc } = h;
    await h.until(() => doc.querySelector('.sylv'), 6000).catch(() => {});
    const strip = doc.querySelector('.sylv');
    s.check(!!strip, 'S5 a return with newer notes gets the strip');
    s.check(strip.textContent.includes('Mientras no estabas'), 'S6 it greets in ES');
    s.check(strip.textContent.includes(SHORT(0, 'es')), 'S7 it names the newest entry');
    s.check(strip.textContent.includes(SHORT(1, 'es')), 'S8 ...and the one before it — the top two');
    s.check(!strip.textContent.includes(SHORT(2, 'es')), 'S9 ...and no further back than two');
    const slot = doc.getElementById('sylvSlot'), newsSlot = doc.getElementById('newsSlot');
    s.check(!!slot && !!newsSlot && (slot.compareDocumentPosition(newsSlot) & 4) !== 0,
      'S10 the strip hangs above the news card');
    s.eq(storedOf(win).lastVisit.shell, SHELL, 'S11 the record was rewritten for THIS visit');
    /* dismiss: this visit only */
    strip.querySelector('[data-sylvx]').click();
    await h.tick(120);
    s.check(!doc.querySelector('.sylv'), 'S12 the ✕ hides the strip');
    win.goTab('comunidad'); await h.tick(150);
    win.goTab('inicio'); await h.tick(150);
    s.check(!doc.querySelector('.sylv'), 'S13 ...for the rest of this visit, across windows');
    /* next load recomputes from the updated record: nothing new */
    const h2 = await boot({ storage: storedOf(win) });
    await h2.until(() => newsHead(h2.doc), 6000).catch(() => {});
    await h2.tick(150);
    s.check(!h2.doc.querySelector('.sylv'), 'S14 the next load, measured from the updated record, is silent');
    h.dom.window.close(); h2.dom.window.close();
  }
  {
    /* nothing new at all: no strip */
    const storage = { lastVisit: { t: Date.now() - 3600000, shell: SHELL, prog: { [BOOK]: 0, 'bienvenida': 0 } } };
    const h = await boot({ storage });
    const { doc } = h;
    await h.until(() => newsHead(doc), 6000).catch(() => {});
    await h.tick(150);
    s.check(!doc.querySelector('.sylv'), 'S15 a return with nothing new gets silence, not a strip');
    h.dom.window.close();
  }
  {
    /* progress advanced since the snapshot */
    const storage = { read: { [BOOK]: { es: { ch: 3 } } },
                      lastVisit: { t: Date.now() - 86400000, shell: SHELL, prog: { [BOOK]: 0, 'bienvenida': 0 } } };
    const h = await boot({ storage });
    const { doc } = h;
    await h.until(() => doc.querySelector('.sylv'), 6000).catch(() => {});
    const strip = doc.querySelector('.sylv');
    s.check(!!strip, 'S16 progress alone (no new notes) still earns the strip');
    s.check(strip.textContent.includes('Tu libro va en 33%'), 'S17 ...with the book line at the true progress (2 of 6 chapters)');
    s.check(!strip.textContent.includes('Novedades'), 'S18 no news lines are invented');
    h.dom.window.close();
  }
  {
    /* progress NOT advanced: the snapshot already says 33% */
    const storage = { read: { [BOOK]: { es: { ch: 3 } } },
                      lastVisit: { t: Date.now() - 86400000, shell: SHELL, prog: { [BOOK]: 33, 'bienvenida': 0 } } };
    const h = await boot({ storage });
    const { doc } = h;
    await h.until(() => newsHead(doc), 6000).catch(() => {});
    await h.tick(150);
    s.check(!doc.querySelector('.sylv'), 'S19 an unmoved snapshot means no progress line — and no strip');
    h.dom.window.close();
  }

  /* ---------- E: English ---------- */
  {
    const storage = { lang: 'en', lastVisit: { t: Date.now() - 86400000, shell: SHELL - 3, prog: {} } };
    const h = await boot({ storage });
    const { doc } = h;
    await h.until(() => doc.querySelector('.sylv'), 6000).catch(() => {});
    const strip = doc.querySelector('.sylv');
    s.check(!!strip, 'E1 the strip stands in English too');
    s.check(strip.textContent.includes('While you were away'), 'E2 its greeting is EN');
    s.check(strip.textContent.includes(SHORT(0, 'en')), 'E3 it names the newest entry in EN');
    s.check(strip.textContent.includes(SHORT(1, 'en')), 'E4 ...and the one before it in EN');
    s.check(newsHead(doc).textContent.includes("What's new · v" + SHELL), 'E5 the card head speaks EN');
    s.check(newsCard(doc).querySelector('.newsnew').textContent === 'New', 'E6 the tag reads New');
    h.dom.window.close();
  }

  /* ---------- V: the trio (version read from version.json) ---------- */
  {
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    s.check(Number.isInteger(vj.shell) && vj.shell > 0, 'V1 version.json carries the shell number (v' + vj.shell + ')');
    s.check(new RegExp('const SHELL_VERSION=' + vj.shell + ';').test(html), 'V2 SHELL_VERSION matches version.json');
    s.check(sw.includes('liga-biblioteca-v' + vj.shell), 'V3 the SW cache matches version.json');
    s.eq(CAMP.changelog[0].v, vj.shell, 'V4 the changelog head matches the shell');
    s.check(Array.isArray(CAMP.changelog[0].notes.es) && Array.isArray(CAMP.changelog[0].notes.en)
      && CAMP.changelog[0].notes.es.length > 0 && CAMP.changelog[0].notes.en.length > 0
      && CAMP.changelog[0].notes.es.every(n => typeof n === 'string' && n.length > 20)
      && CAMP.changelog[0].notes.en.every(n => typeof n === 'string' && n.length > 20),
      'V5 the head entry carries real notes in both languages (structure pinned, wording never)')
    s.check(html.includes('data-newshead') && html.includes('id="sylvSlot"') && html.includes('sylvCompute'),
      'V6 the fold and the strip ship in the source');
    s.check(Buffer.byteLength(html, 'utf8') <= 535000, 'V7 index.html holds the 535,000 B pin (' + Buffer.byteLength(html, 'utf8') + ' B)');
  }

  const r = s.done();
  if (typeof process !== 'undefined') process.exit(r.fail ? 1 : 0);
})();
