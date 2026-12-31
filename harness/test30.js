'use strict';
/* Phase 30 regression suite (rebuilt — the original harness
   sources lived in /tmp and were wiped; this covers the same
   invariant groups the phase record documents): the fold cycle
   FULL→MINI→PILL→FULL, the percent volume, MINI transport,
   ±30s skips, the five letter steps + migration, the orb's
   fixed head, the chapter-select sync, playback speed — and
   the DRIFT group: the read-along ticker is a pure function of
   audio.currentTime, so the lit word at a given clock time is
   IDENTICAL at every rate and never leads the sound. */
const fs = require('fs');
const path = require('path');
const { boot, suite } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';

(async () => {
  const s = suite('test30');

  /* ---------- fold cycle, volume, skips, speed, orb, select ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const P29 = win.__p29Test, P30 = win.__p30Test;
    const player = doc.getElementById('player');

    P29.play.start(BOOK, 0);
    await h.tick(150);
    s.eq(P29.fold.eff(), 'full', 'F1 playback starts FULL');
    doc.getElementById('pFold').click();
    s.eq(P29.fold.state(), 'mini', 'F2 chevron: FULL → MINI (manual state)');
    s.eq(P29.fold.eff(), 'mini', 'F3 effective fold follows the hand');
    s.check(player.classList.contains('mini'), 'F4 player wears .mini');
    doc.getElementById('pFold').click();
    s.eq(P29.fold.eff(), 'pill', 'F5 chevron: MINI → PILL');
    s.check(player.classList.contains('pill'), 'F6 player wears .pill (the bubble is the player itself)');
    doc.getElementById('pFold').click();
    s.eq(P29.fold.eff(), 'full', 'F7 chevron on the pill closes the cycle back to FULL (the Phase 30 trap fix)');
    /* the strip tap agrees: MINI expands to FULL when its body
       (not a control) is tapped */
    P29.fold.set('mini');
    await h.tick(40);
    player.querySelector('.inner').click();
    await h.tick(60);
    s.eq(P29.fold.eff(), 'full', 'F8 MINI strip tap expands to FULL');

    /* MINI transport: chapter buttons are not hidden in mini */
    P29.fold.set('mini'); P29.fold.render();
    await h.tick(40);
    const prev = doc.getElementById('pPrev'), next = doc.getElementById('pNext');
    s.check(win.getComputedStyle(prev).display !== 'none', 'F9 MINI keeps Previous chapter visible');
    s.check(win.getComputedStyle(next).display !== 'none', 'F10 MINI keeps Next chapter visible');
    P29.fold.set('full'); P29.fold.render();

    /* volume: one percent scale, honest default */
    s.eq(P30.vol.pct(), 84, 'V1 fresh volume presents as 84%, never a raw gain');
    P30.vol.set(50);
    s.eq(P30.vol.gain(), 0.8, 'V2 50% is gain 0.8 on the 0–1.6 scale');
    P30.vol.set(100);
    s.eq(P30.vol.gain(), 1.6, 'V3 100% is the graph ceiling 1.6');
    P30.vol.set(84);

    /* ±30s skips clamp at both ends */
    h.audio.duration = 200; h.audio.currentTime = 100;
    P30.skip.by(30); s.eq(h.audio.currentTime, 130, 'S1 +30 seeks forward');
    P30.skip.by(-30); s.eq(h.audio.currentTime, 100, 'S2 −30 seeks back');
    h.audio.currentTime = 190; P30.skip.by(30);
    s.eq(h.audio.currentTime, 200, 'S3 +30 clamps at the end');
    h.audio.currentTime = 10; P30.skip.by(-30);
    s.eq(h.audio.currentTime, 0, 'S4 −30 clamps at zero');

    /* speed: the six rates, the element only, pitch untouched */
    s.eq(JSON.stringify(win.__p26Test.speed.rates()), JSON.stringify([0.75, 1, 1.25, 1.5, 1.75, 2]), 'R1 the six house rates');
    doc.getElementById('pRate').click(); /* 1 → 1.25 */
    s.eq(h.audio.playbackRate, 1.25, 'R2 pill tap steps the rate on #audio');
    s.eq(h.music.playbackRate, 1, 'R3 the soundtrack never speeds');
    s.eq(h.amb.playbackRate, 1, 'R4 the ambience never speeds');
    win.__p26Test.speed.set(1);

    /* orb: fixed head, scrolling body, chapter select in sync */
    win.goTab('libro');
    await h.tick(150);
    const readBtn = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
    if (readBtn) readBtn.click();
    await h.tick(200);
    doc.getElementById('ctlOrb').click();
    await h.tick(150);
    const panel = doc.getElementById('ctlPanel');
    s.check(!!panel.querySelector('.ctlhead'), 'O1 the panel has a fixed head');
    s.check(!!panel.querySelector('.ctlhead #bkListen'), 'O2 Escuchar lives in the fixed head');
    s.check(!!panel.querySelector('.ctlbody'), 'O3 the body scrolls beneath it');
    const sel = doc.getElementById('bkChap');
    sel.value = '3';
    sel.dispatchEvent(new win.Event('change'));
    await h.tick(250);
    s.eq(P29.play.state().ch, 3, 'O4 orb chapter select moves the PLAYER too (the live desync, fixed)');
    h.dom.window.close();
  }

  /* ---------- letter steps + legacy migration ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const F = win.__p30Test.font;
    s.eq(JSON.stringify(F.steps()), JSON.stringify([0.92, 1.03, 1.15, 1.29, 1.45]), 'T1 five letter steps');
    s.eq(F.idx(), 2, 'T2 fresh state sits at L (the old default)');
    win.goTab('libro');
    await h.tick(150);
    const readBtn = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
    if (readBtn) readBtn.click();
    await h.tick(200);
    const body = doc.querySelector('.chapter-body');
    s.check(!!body, 'T3a reader open for the letter checks');
    F.set(4);
    s.eq(body.style.getPropertyValue('--fs'), String(1.06 * 1.45) + 'rem', 'T3 XXL applies live via --fs on the chapter body');
    F.set(0);
    s.eq(body.style.getPropertyValue('--fs'), String(1.06 * 0.92) + 'rem', 'T4 S applies live');
    h.dom.window.close();
  }
  {
    const h = await boot({ storage: { font: 2, fontV: 1 } });
    s.eq(h.win.__p30Test.font.idx(), 3, 'T5 legacy index migrates once to the equivalent size (old 2 → new 3)');
    h.dom.window.close();
  }

  /* ---------- DRIFT: the lit word is a pure function of the clock ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(150);
    win.goTab('libro');
    await h.tick(150);
    const readBtn = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
    if (readBtn) readBtn.click();
    await h.tick(200);
    doc.getElementById('ctlOrb').click();
    await h.tick(150);
    const wordToggle = doc.querySelector('[data-ratoggle="word"]');
    if (wordToggle && wordToggle.getAttribute('aria-checked') !== 'true') wordToggle.click();
    await h.until(() => doc.querySelectorAll('.rw').length > 100, 10000);
    const words = JSON.parse(fs.readFileSync(path.join(SITE, 'readalong-words', 'la-torre-que-quiso-celebrar-es-1.json'), 'utf8'));
    const flat = [];
    words.paragraphs.forEach(p => p.forEach(w => flat.push(w)));
    const spans = [...doc.querySelectorAll('.rw')];
    s.eq(spans.length, flat.length, 'D0 one span per aligned word');
    const expectedIdx = (t) => { let i = -1; for (let k = 0; k < flat.length; k++) { if (flat[k].t <= t) i = k; else break; } return i; };
    const litIdx = () => spans.findIndex(el => el.classList.contains('ra-w'));
    for (const t of [12, 65, 200, 500]) {
      for (const rate of [1, 1.25, 2]) {
        h.audio.playbackRate = rate;
        h.audio.currentTime = t;
        h.audio.play().catch(() => {});
        await h.tick(320);
        s.eq(litIdx(), expectedIdx(t), 'D1 lit word at t=' + t + ' is the bisect of the clock at ' + rate + '× (never leads, rate-blind)');
      }
    }
    h.dom.window.close();
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
