'use strict';
/* Phase 31 suite — the sleep timer and offline chapter downloads.
   Groups: A timer faces (pill + panel row, one state) · B timer
   fire (pause, fade, chapter-end stop, level restored) · C the
   downloads panel (states, true sizes, remove, quota failure,
   no-Cache-Storage degradation) · D Listen Together silence ·
   E the WebAudio fade path. */


const { boot, suite, readRepo } = require('./boot');
const ROOT = require("path").join(__dirname, "..");
const BOOK = 'la-torre-que-quiso-celebrar';

async function openPanel(h) {
  const { doc, win } = h;
  if (win.__p29Test.play.state().book !== BOOK || !doc.getElementById('bkChap')) {
    win.goTab('libro');
    await h.tick(150);
    const open = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
    if (open) open.click();
    await h.tick(200);
  }
  const orb = doc.getElementById('ctlOrb');
  if (orb) orb.click();
  await h.tick(150);
  return doc.getElementById('ctlPanel');
}

(async () => {
  const s = suite('test31');

  /* ---------- Boot A: timer faces + fire + downloads ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p31Test;
    s.check(!!T, 'A0 __p31Test hooks present');
    s.eq(JSON.stringify(T.sleep.steps()), JSON.stringify(['off', 15, 30, 45, 60, 'chapter']), 'A1 steps in house order');
    const pill = doc.getElementById('pSleep');
    s.check(!!pill, 'A2 sleep pill exists in the player seek row');
    s.eq(pill.textContent, '🌙', 'A3 pill starts as the bare moon (off)');
    s.check(!pill.classList.contains('on'), 'A4 pill not lit when off');
    s.check((pill.getAttribute('aria-label') || '').includes('Temporizador'), 'A5 pill aria names the timer (ES)');

    pill.click();
    s.eq(T.sleep.mode(), 15, 'A6 one pill tap arms 15');
    s.eq(pill.textContent, '🌙 15 min', 'A7 pill label IS the state');
    s.check(pill.classList.contains('on'), 'A8 pill lit while armed');
    pill.click();
    s.eq(T.sleep.mode(), 30, 'A9 pill cycles 15 → 30');
    T.sleep.set('chapter');
    s.eq(pill.textContent, '🌙 cap.', 'A10 chapter mode shows cap. in ES');
    T.sleep.set(20);
    s.eq(T.sleep.mode(), 'chapter', 'A11 an off-list value is refused');
    T.sleep.set('off');
    s.eq(T.sleep.mode(), 'off', 'A12 back to off');
    s.eq(pill.textContent, '🌙', 'A13 pill back to the bare moon');

    /* the timer is a tonight choice: nothing about it may land
       in the persisted house state */
    win.__p29Test.play.start(BOOK, 0); /* forces saves along the way */
    await h.tick(120);
    T.sleep.set(45);
    doc.getElementById('pRate').click(); /* a persisting action (speed) */
    await h.tick(60);
    const stored = JSON.parse(win.localStorage.getItem('liga-biblio-v1') || '{}');
    s.check(!Object.keys(stored).some(k => /sleep/i.test(k)), 'A14 no sleep key is persisted in liga-biblio-v1');
    T.sleep.set('off');

    /* orb panel: the segmented row is the same state */
    const panel = await openPanel(h);
    s.check(!!panel, 'A15 orb panel built');
    const rows = panel ? panel.querySelectorAll('[data-sleep]') : [];
    s.eq(rows.length, 6, 'A16 six sleep options in the panel');
    const btn30 = panel.querySelector('[data-sleep="30"]');
    btn30.click();
    s.eq(T.sleep.mode(), 30, 'A17 panel row arms the same timer');
    s.eq(doc.getElementById('pSleep').textContent, '🌙 30 min', 'A18 pill follows the panel');
    s.eq(btn30.getAttribute('aria-checked'), 'true', 'A19 chosen option checked');
    s.eq(panel.querySelector('[data-sleep="15"]').getAttribute('aria-checked'), 'false', 'A20 others unchecked');
    T.sleep.set('off');

    /* fire: graceful pause, timer spent, nothing else moves */
    s.eq(h.audio.paused, false, 'A21 narration playing before the fire');
    T.sleep.set(15);
    T.sleep.fire();
    s.eq(h.audio.paused, true, 'A22 the fire pauses playback');
    s.eq(T.sleep.mode(), 'off', 'A23 the timer is spent after firing');
    s.eq(doc.getElementById('pSleep').textContent, '🌙', 'A24 pill resets after firing');
    s.eq(T.sleep.ltMute(), false, 'A25 the LT swallow flag was consumed by the pause (nothing left dangling)');

    /* chapter mode: the fade rides the segment clock (fallback
       path — no WebAudio in this boot, so the element volume
       steps down), and seeking back out restores the level */
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(100);
    h.audio.duration = 100;
    T.sleep.set('chapter');
    h.audio.currentTime = 95;
    h.audio.dispatchEvent(new win.Event('timeupdate'));
    s.eq(T.sleep.fading(), true, 'A26 fade begins inside the last seconds');
    await h.tick(320);
    s.check(h.audio.volume < 1, 'A27 fallback fade steps the element volume down (got ' + h.audio.volume + ')');
    h.audio.currentTime = 40;
    h.audio.dispatchEvent(new win.Event('timeupdate'));
    s.eq(T.sleep.fading(), false, 'A28 seeking back out of the window ends the fade');
    s.eq(h.audio.volume, 1, 'A29 level restored to the listener volume');

    /* chapter mode: the segment end stops the book (no advance) */
    h.audio.currentTime = 99;
    h.audio.dispatchEvent(new win.Event('timeupdate'));
    h.audio.__media.fireEnded();
    await h.tick(60);
    s.eq(win.__p29Test.play.state().idx, 0, 'A30 end-of-chapter mode does NOT advance');
    s.eq(T.sleep.mode(), 'off', 'A31 chapter timer spent at the segment end');
    s.eq(h.audio.volume, 1, 'A32 level restored after the stop');

    /* control: with the timer off, the same end advances as ever */
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(100);
    h.audio.__media.fireEnded();
    await h.tick(60);
    s.eq(win.__p29Test.play.state().idx, 1, 'A33 control: timer off, segment end advances normally');

    /* downloads: the panel lists the book's chapters honestly */
    const panel2 = await openPanel(h);
    const list = doc.getElementById('dlList');
    s.check(!!list, 'C1 downloads list exists in the panel');
    const dlRows = list ? list.querySelectorAll('.dlrow') : [];
    s.eq(dlRows.length, 6, 'C2 one row per chapter (ES)');
    s.check(dlRows[0].textContent.includes('≈13.9 MB'), 'C3 size shown BEFORE download, honest ≈ at 128 kbps (got: ' + dlRows[0].textContent.trim() + ')');
    s.check(!!dlRows[0].querySelector('[data-dl-get]'), 'C4 row offers Descargar');
    s.eq(T.dl.approx({ duration: 911 }), 911 * 16000, 'C5 approx bytes = duration × 16 KB/s');
    s.eq(T.dl.cacheName, 'liga-audio-v1', 'C6 downloads live in the unversioned audio cache');

    const servedSize = readRepo('la-torre-capitulo-01.mp3').length; /* Phase 49: docs/ holds the real mastered file — the served size is the file's own size (the harness once synthesized duration × 16,000 stand-in bytes when the tree lacked it) */
    dlRows[0].querySelector('[data-dl-get]').click();
    await h.until(() => Object.keys(T.dl.map()).length === 1);
    const key = Object.keys(T.dl.map())[0];
    s.check(key.endsWith('/la-torre-capitulo-01.mp3'), 'C7 cache key is the chapter URL');
    s.eq(T.dl.map()[key], servedSize, 'C8 stored size is the served file size, byte for byte');
    const rowAfter = doc.getElementById('dlList').querySelectorAll('.dlrow')[0];
    s.check(rowAfter.textContent.includes('En el aparato'), 'C9 row now reads En el aparato');
    s.check(!!rowAfter.querySelector('[data-dl-del]'), 'C10 row offers Quitar');
    s.check((doc.getElementById('dlTotal').textContent || '').includes('MB'), 'C11 total on device is shown');

    /* a panel rebuild (chapter change) re-reads the cache: the
       downloaded state survives, because it was never panel state */
    const sel = doc.getElementById('bkChap');
    sel.value = '2';
    sel.dispatchEvent(new win.Event('change'));
    await h.tick(250);
    const rowRebuilt = doc.getElementById('dlList').querySelectorAll('.dlrow')[0];
    s.check(!!rowRebuilt.querySelector('[data-dl-del]'), 'C12 after a panel rebuild the chapter still shows downloaded');

    rowRebuilt.querySelector('[data-dl-del]').click();
    await h.until(() => Object.keys(T.dl.map()).length === 0);
    const rowGone = doc.getElementById('dlList').querySelectorAll('.dlrow')[0];
    s.check(!!rowGone.querySelector('[data-dl-get]'), 'C13 Quitar frees the chapter; Descargar returns');
    s.eq(doc.getElementById('dlTotal').textContent, '', 'C14 total clears when the device holds nothing');
    h.dom.window.close();
  }

  /* ---------- Boot B: quota failure degrades to streaming ---------- */
  {
    const h = await boot({ cacheFail: { put: true } });
    const { win, doc } = h;
    const T = win.__p31Test;
    await openPanel(h);
    const row = doc.getElementById('dlList').querySelectorAll('.dlrow')[0];
    row.querySelector('[data-dl-get]').click();
    await h.until(() => T.dl.err().length > 0);
    s.check(T.dl.err().includes('streaming'), 'C15 quota failure surfaces the bilingual streaming sentence (ES first)');
    s.eq(Object.keys(T.dl.map()).length, 0, 'C16 nothing pretends to be downloaded');
    const rowAfter = doc.getElementById('dlList').querySelectorAll('.dlrow')[0];
    s.check(!!rowAfter.querySelector('[data-dl-get]'), 'C17 the row is not stuck on Descargando…');
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(120);
    s.eq(h.audio.paused, false, 'C18 the player still plays — streaming untouched');
    h.dom.window.close();
  }

  /* ---------- Boot C: no Cache Storage at all ---------- */
  {
    const h = await boot({ noCaches: true });
    const { win, doc } = h;
    const T = win.__p31Test;
    s.eq(T.dl.supported(), false, 'C19 dlSupported() false without Cache Storage');
    await openPanel(h);
    const list = doc.getElementById('dlList');
    s.check(list && list.textContent.includes('streaming'), 'C20 the panel says so, in house words');
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(100);
    T.sleep.set(15); T.sleep.fire();
    s.eq(h.audio.paused, true, 'C21 the sleep timer works regardless');
    h.dom.window.close();
  }

  /* ---------- Boot D: Listen Together hears nothing ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const T = win.__p31Test, LT = win.__p17Test.lt;
    const roomWrites = () => h.fbLog.filter(e => e.path.indexOf('rooms/') === 0).length;
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(150);
    LT.host();
    await h.tick(150);
    s.eq(LT.state().mode, 'host', 'D1 host mode entered');
    const base = roomWrites();
    s.check(base > 0, 'D2 hosting published the room (baseline sane)');
    h.audio.pause(); /* a human pause: the room MUST hear it */
    await h.tick(80);
    s.check(roomWrites() > base, 'D3 control: a manual pause publishes');
    h.audio.play();
    await h.tick(80);
    const before = roomWrites();
    T.sleep.set(15);
    T.sleep.fire();
    await h.tick(120);
    s.eq(h.audio.paused, true, 'D4 host timer fire pauses locally');
    s.eq(roomWrites(), before, 'D5 the room received NOTHING when the host timer fired');
    LT.end();
    h.dom.window.close();
  }
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const T = win.__p31Test, LT = win.__p17Test.lt;
    const roomWrites = () => h.fbLog.filter(e => e.path.indexOf('rooms/') === 0).length;
    LT.join('SALA31');
    await h.tick(150);
    LT.apply({ book: BOOK, lang: 'es', seg: 0, chapter: 1, pos: 0, playing: true, at: Date.now(), closed: false, hostName: 'Victor (DM)' });
    await h.tick(200);
    s.eq(LT.state().mode, 'guest', 'D6 guest mode entered');
    s.eq(h.audio.paused, false, 'D7 guest is following (playing)');
    const before = roomWrites();
    T.sleep.set(30);
    T.sleep.fire();
    await h.tick(120);
    s.eq(h.audio.paused, true, 'D8 guest timer fire pauses their own device');
    s.eq(LT.state().steppedOut, true, 'D9 the guest steps out locally — the room is not dragged');
    s.eq(roomWrites(), before, 'D10 the room received NOTHING when the guest timer fired');
    h.dom.window.close();
  }

  /* ---------- Boot E: the fade through the WebAudio graph ---------- */
  {
    const h = await boot({ webAudio: true });
    const { win } = h;
    const T = win.__p31Test;
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(200);
    h.audio.duration = 100;
    T.sleep.set('chapter');
    h.audio.currentTime = 96;
    h.audio.dispatchEvent(new win.Event('timeupdate'));
    s.eq(T.sleep.fading(), true, 'E1 graph fade begins');
    const g = win.__gains[win.__gains.length - 1];
    s.check(g && g.gain.value < 0.01, 'E2 bookGain ramps toward silence (got ' + (g && g.gain.value) + ')');
    h.audio.__media.fireEnded();
    await h.tick(60);
    s.check(g.gain.value > 0.5, 'E3 the stop restores the graph level (got ' + g.gain.value + ')');
    s.eq(win.__p29Test.play.state().idx, 0, 'E4 chapter mode still stops the advance on the graph path');
    h.dom.window.close();
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
