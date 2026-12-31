'use strict';
/* Phase 44 suite — the chapter map (Routes 1+3, Horizon 2 #7).
   One component, three doors: the reader chrome's progress line,
   the player bar's Chapters pill, and a row in the orb's Escuchar
   drawer all open the same sheet. Groups: D the derived data
   (durations from the book's own segments; per-chapter state
   from the same S.read / S.listen bookProgress reads; the
   in-progress chapter's heard fraction) · R the reader chrome
   (chapter x of y + book % + the map button) · S the sheet
   (rows, states, dismissal family, focus lands on the current
   row) · J tap-to-jump (page AND voice move together; the sheet
   closes) · P the player pill (inert with no book, alive with
   one, opens the player's book) · O the orb door · V the trio
   at 52. No new storage: the map writes nothing but the jump's
   own progress, exactly as the chapter select always has. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const BOOKJ = JSON.parse(readRepo('la-torre.book.json').toString('utf8'));

async function openReader(h) {
  const { doc, win } = h;
  win.goTab('libro');
  await h.tick(150);
  const open = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
  if (open) open.click();
  await h.tick(200);
}

(async () => {
  const s = suite('test44');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- D: the derived data, seeded progress ---------- */
  {
    const storage = { read: { [BOOK]: { es: { ch: 3 } } },
                      listen: { [BOOK]: { es: { seg: 1, time: 600 } } },
                      pts: { [BOOK]: Date.now() } };
    const h = await boot({ storage });
    const { win, doc } = h;
    const T = win.__p44Test;
    await openReader(h);
    /* grab the book object through the sheet itself */
    doc.getElementById('rdMapBtn').click();
    await h.tick(120);
    const list = doc.getElementById('chapList');
    const rowEls = list.querySelectorAll('[data-chaprow]');
    s.eq(rowEls.length, 6, 'D2 the map lists all six chapters');
    const durs = [...rowEls].map(r => r.querySelector('.cd') ? r.querySelector('.cd').textContent : '');
    s.eq(durs[0], '15:11', 'D3 chapter 1 duration from its segment (911s)');
    s.eq(durs[1], '22:13', 'D4 chapter 2 duration (1333s)');
    s.check(rowEls[0].textContent.includes('Terminado'), 'D5 chapter 1 is finished (behind both cursors)');
    s.check(rowEls[1].textContent.includes('Terminado'), 'D6 chapter 2 is finished (the read cursor has passed it)');
    s.check(rowEls[2].classList.contains('cur'), 'D7 chapter 3 wears the current marker (the read cursor)');
    s.check(rowEls[2].textContent.includes('Estás aquí'), 'D8 ...and says so in ES');
    s.check(!rowEls[3].textContent.includes('Terminado') && !rowEls[3].classList.contains('cur'), 'D9 chapter 4 is simply ahead');
    const sub = doc.getElementById('chapSheetSub').textContent;
    s.check(sub.includes('2 de 6') && sub.includes('33%'), 'D10 the sheet head carries the book progress (2 of 6, 33%): ' + sub);
    T.close();
    await h.tick(400);
    s.check(doc.getElementById('chapSheetWrap').classList.contains('hidden'), 'D11 close hides the sheet after its glide');
    h.dom.window.close();
  }
  {
    /* the in-progress fraction: listen position INSIDE chapter 2,
       read cursor still at chapter 1 */
    const storage = { listen: { [BOOK]: { es: { seg: 1, time: 666 } } } };
    const h = await boot({ storage });
    const { win, doc } = h;
    await openReader(h);
    doc.getElementById('rdMapBtn').click();
    await h.tick(120);
    const row2 = doc.querySelector('[data-chaprow="2"]');
    const bar = row2.querySelector('.cbar i');
    s.check(!!bar, 'F1 the chapter being heard carries a progress bar');
    s.eq(bar.style.width, '50%', 'F2 ...at the heard fraction (666 of 1333s)');
    s.check(!row2.textContent.includes('Terminado'), 'F3 a half-heard chapter is not called finished');
    h.dom.window.close();
  }

  /* ---------- R: the reader chrome ---------- */
  {
    const h = await boot({});
    const { doc } = h;
    await openReader(h);
    const rp = doc.querySelector('.readerprog');
    s.check(!!rp, 'R1 the reader chrome carries a progress line');
    s.check(rp.textContent.includes('Capítulo 1 de 6') && rp.textContent.includes('0%'), 'R2 it names chapter 1 of 6 and the book %: ' + rp.textContent.trim());
    s.check(!!doc.getElementById('rdMapBtn'), 'R3 ...with the map button beside it');
    h.dom.window.close();
  }

  /* ---------- S + J: the sheet and the jump ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p44Test, P29 = win.__p29Test;
    await openReader(h);
    doc.getElementById('rdMapBtn').click();
    await h.tick(150);
    s.check(T.isOpen(), 'S1 the reader door opens the sheet');
    s.check(!doc.getElementById('chapSheetWrap').classList.contains('hidden'), 'S2 the wrap is shown');
    s.eq(doc.getElementById('chapSheetTitle').textContent, 'Mapa de capítulos', 'S3 the sheet is titled in ES');
    s.check(doc.activeElement && doc.activeElement.classList.contains('chaprow'), 'S4 focus lands on a chapter row');
    /* jump: tap chapter 4 */
    doc.querySelector('[data-chaprow="4"]').click();
    await h.tick(250);
    s.check(!T.isOpen(), 'J1 the jump closes the sheet');
    s.check(doc.querySelector('.readerhead h2') !== null, 'J2 the reader still stands');
    s.check(doc.querySelector('.readerprog').textContent.includes('Capítulo 4 de 6'), 'J3 the page moved to chapter 4');
    s.eq(P29.play.state().book, BOOK, 'J4 the player took the same book');
    s.eq(P29.play.state().ch, 4, 'J5 ...and the same chapter');
    s.eq(P29.play.state().paused, true, 'J6 a paused jump stays paused');
    /* Esc dismissal */
    doc.getElementById('rdMapBtn').click();
    await h.tick(150);
    doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await h.tick(60);
    s.check(!T.isOpen(), 'S5 Esc puts the sheet away');
    /* scrim dismissal */
    doc.getElementById('rdMapBtn').click();
    await h.tick(150);
    doc.getElementById('chapScrim').click();
    await h.tick(60);
    s.check(!T.isOpen(), 'S6 a scrim tap puts the sheet away');
    h.dom.window.close();
  }

  /* ---------- P: the player pill ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p44Test, P29 = win.__p29Test;
    const pill = doc.getElementById('pChaps');
    s.check(!!pill, 'P1 the Chapters pill exists in the player pill row');
    s.check(pill.disabled, 'P2 it is inert while the player holds nothing');
    P29.play.start(BOOK, 0);
    await h.tick(200);
    s.check(!pill.disabled, 'P3 a loaded book wakes it');
    s.eq(pill.getAttribute('aria-label'), 'Mapa de capítulos', 'P4 its name is the map, in ES');
    pill.click();
    await h.tick(150);
    s.check(T.isOpen(), 'P5 the pill opens the map for the player book');
    s.eq(doc.querySelectorAll('[data-chaprow]').length, 6, 'P6 ...with its six chapters');
    T.close();
    h.dom.window.close();
  }

  /* ---------- O: the orb select takes the shared jump ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const P29 = win.__p29Test;
    await openReader(h);
    doc.getElementById('ctlOrb').click();
    await h.tick(150);
    const sel = doc.getElementById('bkChap');
    s.check(!!sel, 'O1 the orb keeps its chapter select');
    s.eq(sel.closest('.ctlrow').children.length, 1, 'O2 the select is still the only child of its row (Phase 34)');
    sel.value = '3';
    sel.dispatchEvent(new win.Event('change', { bubbles: true }));
    await h.tick(250);
    s.check(doc.querySelector('.readerprog').textContent.includes('Capítulo 3 de 6'), 'O3 the select moves the page to chapter 3');
    s.eq(P29.play.state().ch, 3, 'O4 ...and the voice follows, through the shared jump');
    h.dom.window.close();
  }

  /* ---------- EN: the map speaks English ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    win.setLang ? win.setLang('en') : doc.getElementById('langEn').click();
    await h.tick(200);
    await openReader(h);
    doc.getElementById('rdMapBtn').click();
    await h.tick(150);
    s.eq(doc.getElementById('chapSheetTitle').textContent, 'Chapter map', 'E1 the sheet is titled in EN');
    s.check(doc.querySelector('.readerprog').textContent.includes('Chapter 1 of 6'), 'E2 the chrome line speaks EN');
    s.check(doc.querySelector('[data-chaprow="1"]').textContent.includes('Chapter'), 'E3 rows carry the EN chapter titles');
    h.dom.window.close();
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
    s.check(html.includes('id="chapSheetWrap"') && html.includes('id="pChaps"') && html.includes('jumpToChapter'), 'V6 the three doors ship in the source');
  }

  const r = s.done();
  if (typeof process !== 'undefined') process.exit(r.fail ? 1 : 0);
})();
