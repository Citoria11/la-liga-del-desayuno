'use strict';
/* Phase 50 suite — the animation starter pack (Victor, 2026-12-31:
   "ship the starter pack as the next phase"). Three native pieces,
   no video, no new assets: (1) HEARTH LIFE — embers and dust in
   the tavern canvas plus a breath and an occasional stretch for
   the cast, inside the existing sprite machinery; (2) the
   END-OF-BOOK EMBER RAIN over the Phase 48 finish sheet, fired
   by bookFinish and only by bookFinish; (3) the SHELF→READER
   COVER MORPH via View Transitions, guarded so unsupported
   browsers and reduced motion keep the plain open, with the
   audio element and its position untouched across the swap.
   Groups: V trio + changelog · T tavern life · E ember rain ·
   M the morph. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const CAMP = JSON.parse(readRepo('campaign.json').toString('utf8'));
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;

const storedOf = (win) => JSON.parse(win.localStorage.getItem('liga-biblio-v1') || '{}');

function fakeCtx() {
  return { fillStyle: '', rects: 0, clears: 0, styles: [],
    fillRect() { this.rects++; this.styles.push(this.fillStyle); },
    clearRect() { this.clears++; }, save() {}, restore() {}, scale() {} };
}

/* Drive the narration through an honest listen (the heard-tracker
   counts only <=2s timeupdate steps), as test48 does. */
function hearHalf(h, dur) {
  h.audio.duration = dur || 100;
  const steps = Math.ceil((dur || 100) / 2) + 4;
  for (let i = 0; i < steps; i++) {
    h.audio.currentTime = Math.min(dur || 100, (i + 1) * 2);
    h.audio.dispatchEvent(new h.win.Event('timeupdate'));
  }
}

async function toShelf(h) {
  h.win.goTab('libro');
  await h.until(() => h.doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]'), 8000).catch(() => {});
  await h.tick(60);
}

(async () => {
  const s = suite('test50');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- V: the trio, the changelog, the markers ---------- */
  {
    s.check(html.includes('const SHELL_VERSION=' + SHELL + ';'), 'V1 index.html SHELL_VERSION agrees with version.json (' + SHELL + ')');
    s.check(sw.includes("const CACHE = 'liga-biblioteca-v" + SHELL + "';"), 'V2 sw.js CACHE agrees with version.json');
    const head = (CAMP.changelog || [])[0] || {};
    s.eq(head.v, SHELL, 'V3 the changelog head is this shell');
    const es = (head.notes && head.notes.es) || [], en = (head.notes && head.notes.en) || [];
    s.check(es.length > 0 && es.length === en.length, 'V4 the entry speaks both languages, note for note');
    s.check(es.every(x => typeof x === 'string' && x.length > 20) && en.every(x => typeof x === 'string' && x.length > 20), 'V5 every note is a real sentence (>20 chars), both languages');
    for (const [mark, label] of [['function tvParts', 'tvParts'], ['function tvDrawParts', 'tvDrawParts'],
        ['function finEmbers', 'finEmbers'], ['function vtCoverSrc', 'vtCoverSrc'],
        ['readercover', 'the reader cover class'], ['id="finEmbers"', 'the fin canvas'], ['startViewTransition', 'the VT guard']]) {
      s.check(html.includes(mark), 'V6 the pack is in the file: ' + label);
    }
    s.check(!html.includes('view-transition-name'), 'V7 no permanent view-transition-name anywhere — the name lives only in JS, only during a transition');
    s.check(html.includes('tvBubbleStep();\n  tvParts();'), 'V8 particles step inside tvUpdate (the loop is their only clock)');
  }

  /* ---------- T: hearth life — particles and the cast's breath ---------- */
  {
    const h = await boot({});
    const { win } = h;
    const P50 = win.__p50Test;
    s.check(!!P50 && !!P50.tav, 'T0 __p50Test hooks present');
    P50.tav.init();
    s.eq(P50.tav.parts().length, 0, 'T1 a fresh room has no particles yet');
    s.check(P50.tav.chars().length >= 5, 'T2 the cast is in the room');
    P50.tav.step(300);
    let ps = P50.tav.parts();
    const embers = ps.filter(p => p.e === 1), motes = ps.filter(p => p.e === 0);
    s.check(embers.length >= 5 && embers.length <= 12, 'T3 embers rise, capped at a dozen (got ' + embers.length + ')');
    s.check(motes.length >= 4 && motes.length <= 9, 'T4 dust drifts, capped at nine (got ' + motes.length + ')');
    P50.tav.step(1700);
    ps = P50.tav.parts();
    s.check(ps.filter(p => p.e === 1).length <= 12 && ps.filter(p => p.e === 0).length <= 9 && ps.length <= 21,
      'T5 the caps hold forever — the census never grows up');
    const fc = fakeCtx();
    P50.tav.setCtx(fc);
    P50.tav.draw();
    s.check(fc.rects > 0, 'T6 the room draws against a real pen');
    s.check(fc.styles.some(x => typeof x === 'string' && x.indexOf('rgba(247,180,84') === 0), 'T7 ...and at least one ember burns gold among the strokes');
    /* the stretch: a cast member rises 2px; Tlahco does not move */
    const dyOf = (id) => (P50.tav.chars().find(c => c.id === id) || {}).dy;
    P50.tav.draw();
    const g0 = dyOf('groto'), t0 = dyOf('tlahco');
    P50.tav.stretch('groto', 10); P50.tav.stretch('tlahco', 10);
    P50.tav.draw();
    s.eq(dyOf('groto'), g0 - 2, 'T8 a stretch lifts Groto exactly 2px above his breath');
    s.eq(dyOf('tlahco'), t0, 'T9 Tlahco stretched by force still does not move — his stillness is structural');
    h.dom.window.close();
  }

  /* ---------- E: the ember rain over the finish sheet ---------- */
  {
    const h = await boot({ firebase: true });
    const { win, doc } = h;
    const P50 = win.__p50Test, P29 = win.__p29Test;
    const fc = fakeCtx();
    win.HTMLCanvasElement.prototype.getContext = function () { return fc; };
    const cv = doc.getElementById('finEmbers');
    s.check(!!cv && !!doc.getElementById('finWrap').contains(cv), 'E1 the rain canvas hangs inside the finish wrap');
    s.check(/#finEmbers\{[^}]*pointer-events:none/.test(html), 'E2 ...and it can never take a tap (pointer-events: none)');
    s.eq((html.match(/finEmbers\(\);/g) || []).length, 1, 'E3 exactly one call site fires the rain — bookFinish itself');
    P29.play.start(BOOK, 5);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.check(win.__p48Test.fin.isOpen(), 'E4 the finish opens the sheet');
    s.eq(P50.embers.runs(), 1, 'E5 ...and the rain fires with it, once');
    await h.tick(500);
    s.check(fc.rects > 0 && fc.clears > 0, 'E6 the rain actually falls (frames drawn and cleared)');
    doc.getElementById('finSheetClose').click();
    await h.tick(80);
    P29.play.seg(5);
    await h.tick(120);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.eq(P50.embers.runs(), 1, 'E7 a repeat ending without a fresh start does NOT rain again');
    s.check(!win.__p48Test.fin.isOpen(), 'E8 ...and the sheet stays closed');
    h.dom.window.close();
  }
  {
    /* reduced motion: the rain refuses, the finish still stands */
    const h = await boot({ firebase: true });
    const { win } = h;
    win.matchMedia = (q) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    win.__p50Test.embers.fire();
    s.eq(win.__p50Test.embers.runs(), 0, 'E9 under reduced motion the rain never starts');
    h.dom.window.close();
  }

  /* ---------- M: the cover morph ---------- */
  {
    /* no View Transitions (jsdom): the plain open, with the new header cover */
    const h = await boot({});
    const { win, doc } = h;
    s.check(!win.__p50Test.vt.supported(), 'M1 jsdom offers no View Transitions');
    s.eq(win.__p50Test.vt.src(BOOK), null, 'M2 no shelf on screen → no morph source');
    await toShelf(h);
    const srcImg = win.__p50Test.vt.src(BOOK);
    s.check(!!srcImg && srcImg.classList.contains('cover'), 'M3 on the shelf, the source is the book\u2019s cover');
    doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]').click();
    await h.tick(200);
    s.check(!!doc.querySelector('.readerhead h2'), 'M4 the reader stands after the plain open');
    s.check(!!doc.getElementById('rdCover'), 'M5 ...wearing its own cover in the header');
    s.eq(win.__p50Test.vt.src(BOOK), null, 'M6 the shelf gone, the source is gone — later opens cannot morph');
    h.dom.window.close();
  }
  {
    /* View Transitions stubbed: the name rides only during the run,
       and the voice never notices */
    const h = await boot({});
    const { win, doc } = h;
    const P29 = win.__p29Test;
    await toShelf(h);
    P29.play.start(BOOK, 2);
    await h.tick(150);
    h.audio.currentTime = 33;
    const srcBefore = h.audio.src, stBefore = P29.play.state();
    const srcImg = win.__p50Test.vt.src(BOOK);
    let during = null;
    doc.startViewTransition = (cb) => {
      cb();
      during = { src: srcImg.style.viewTransitionName,
                 rd: (doc.getElementById('rdCover') || { style: {} }).style.viewTransitionName };
      return { finished: Promise.resolve() };
    };
    s.check(win.__p50Test.vt.supported(), 'M7 the stub makes VT available');
    doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]').click();
    await h.tick(200);
    s.check(!!during, 'M8 the morph path was taken');
    s.eq(during && during.src, 'vtcover', 'M9 during the run, the shelf cover carries the shared name');
    s.eq(during && during.rd, 'vtcover', 'M10 ...and the reader\u2019s cover answers with the same name');
    s.eq(srcImg.style.viewTransitionName, '', 'M11 once settled, the name is cleared from the shelf cover');
    s.eq(doc.getElementById('rdCover').style.viewTransitionName, '', 'M12 ...and from the reader\u2019s cover');
    const stAfter = P29.play.state();
    s.eq(stAfter.book, stBefore.book, 'M13 the player still holds the same book');
    s.eq(stAfter.idx, stBefore.idx, 'M14 ...on the same segment');
    s.eq(h.audio.src, srcBefore, 'M15 ...through the same audio element, never reloaded');
    s.eq(stAfter.t, stBefore.t, 'M16 ...at the same second of narration');
    const stored = storedOf(win);
    s.check(!('parts' in stored) && !('vt' in stored) && !('embers' in stored), 'M17 the pack stores nothing new — no new localStorage keys');
    h.dom.window.close();
  }
  {
    /* reduced motion: no morph even where VT exists */
    const h = await boot({});
    const { win, doc } = h;
    win.matchMedia = (q) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    let vtCalled = false;
    doc.startViewTransition = (cb) => { vtCalled = true; cb(); return { finished: Promise.resolve() }; };
    await toShelf(h);
    doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]').click();
    await h.tick(200);
    s.check(!vtCalled, 'M18 reduced motion skips the morph entirely');
    s.check(!!doc.querySelector('.readerhead h2'), 'M19 ...and the reader still opens, plainly');
    h.dom.window.close();
  }

  s.done();
})();
