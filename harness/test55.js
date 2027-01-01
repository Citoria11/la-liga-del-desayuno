'use strict';
/* Phase 55 suite — one pause silences everything: the narration's
   pause takes the ambience bed down with it (the ambHold debt),
   and the narration's next play owes it back — paid only while
   the reader's ambience preference stands and the house is
   unmuted, so a resume never forces the bed on.
   Groups: S statics · P the coupling at the play button (the one
   button serves FULL, MINI and PILL — the folds are one element)
   · O the preference outranks the debt · M the master mute's own
   resume set is untouched · T a book retarget and a reader
   opening never raise a held bed · X the soundtrack's
   mutual-exclusion pause is NOT a narration pause (the bed ducks
   under music, as designed since Phase 15) · E a natural end is
   not a pause · L a Listen Together room's pause holds the
   guest's bed too (the room already mirrors play/pause at the
   same element seam — no LT code changed) · V the version trio.
   jsdom hears nothing: whether the bed's fall and return SOUND
   right at the pause is the fingerprint ledger's row 65. */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const SITE = path.join(__dirname, '..', 'docs');
const TORRE = 'la-torre-que-quiso-celebrar';
const GUIA = 'la-guia-de-prismeer';
const PANTANO = GUIA + ':pantano-de-hither';

(async () => {
  const s = suite('test55');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- S: statics ---------- */
  {
    s.check(html.includes('let ambHold=false') && html.includes('function holdAmbience(') && html.includes('function releaseAmbience('),
      'S1 the coupling machinery lives in the shell');
    s.check(/addEventListener\('pause', \(\)=>\{[^}]*holdAmbience\(\)/.test(html),
      'S2 the narration\u2019s pause listener carries the hold');
    s.check(/addEventListener\('play', \(\)=>\{[^}]*releaseAmbience\(\)/.test(html),
      'S3 the narration\u2019s play listener carries the release');
    s.check(html.includes('if(ambHold) return;'), 'S4 engagement points stand down while the bed is held');
    s.check(html.includes('window.__p55Test'), 'S5 the Phase 55 hooks are exposed');
  }

  /* ---------- P: the coupling at the play button ---------- */
  {
    const h = await boot({});
    const doc = h.doc, T = h.win.__p55Test;
    s.check(!!T, 'P0 the Phase 55 hooks are exposed');
    h.win.__p29Test.play.start(TORRE, 0);
    await h.tick(150);
    s.check(h.audio.paused === false, 'P1 the narration is playing');
    s.check(h.amb.paused === false, 'P2 ...and the bed sounds under it');
    doc.getElementById('pPlay').click();
    s.check(h.audio.paused === true, 'P3 the pause stops the narration');
    s.check(h.amb.paused === true, 'P4 ...and takes the bed down with it');
    s.eq(T.hold(), true, 'P5 the debt is remembered');
    doc.getElementById('pPlay').click();
    s.check(h.audio.paused === false, 'P6 the resume restarts the narration');
    s.check(h.amb.paused === false, 'P7 ...and pays the bed back');
    s.eq(T.hold(), false, 'P8 the debt is cleared');
    h.dom.window.close();
  }

  /* ---------- O: the preference outranks the debt ---------- */
  {
    const h = await boot({ storage: { ambOn: false } });
    const T = h.win.__p55Test;
    h.win.__p29Test.play.start(TORRE, 0);
    await h.tick(150);
    s.check(h.audio.paused === false && h.amb.paused === true, 'O1 with the preference off, the narration plays and no bed ever engages');
    h.doc.getElementById('pPlay').click();
    s.eq(T.hold(), false, 'O2 no debt is recorded for a bed that never sounded');
    h.doc.getElementById('pPlay').click();
    s.check(h.audio.paused === false && h.amb.paused === true, 'O3 the resume does not force the bed on');
    h.dom.window.close();
  }
  {
    const h = await boot({});
    const doc = h.doc, T = h.win.__p55Test;
    h.win.goTab('libro');
    await h.until(() => doc.querySelector('button[data-act="read"][data-id="' + TORRE + '"]'), 8000).catch(() => {});
    doc.querySelector('button[data-act="read"][data-id="' + TORRE + '"]').click();
    await h.until(() => doc.querySelector('.readerhead h2'), 8000).catch(() => {});
    h.win.__p29Test.play.start(TORRE, 0);
    await h.tick(150);
    s.check(h.amb.paused === false, 'O4 the bed sounds under the narration');
    doc.getElementById('ambToggle').click(); /* the reader's own toggle: preference off, mid-listen */
    s.eq(h.win.__p54Test.ambOn(), false, 'O5 the toggle took the preference down');
    s.check(h.amb.paused === true, 'O6 ...and the bed with it');
    doc.getElementById('pPlay').click();
    s.eq(T.hold(), false, 'O7 pausing now records no debt — the bed was already the reader\u2019s own off');
    doc.getElementById('pPlay').click();
    s.check(h.audio.paused === false && h.amb.paused === true, 'O8 the resume leaves the bed off');
    h.dom.window.close();
  }

  /* ---------- M: the master mute's own seams are untouched ---------- */
  {
    const h = await boot({});
    const doc = h.doc, T = h.win.__p55Test;
    h.win.__p29Test.play.start(TORRE, 0);
    await h.tick(150);
    doc.getElementById('muteBtn').click();
    s.check(h.audio.paused === true && h.amb.paused === true, 'M1 the master mute still silences every feed at its own seam');
    doc.getElementById('muteBtn').click();
    s.check(h.audio.paused === false && h.amb.paused === false, 'M2 ...and its remembered set resumes both feeds');
    s.eq(T.hold(), false, 'M3 the mute round-trip leaves no phantom debt');
    doc.getElementById('pPlay').click(); /* pause first this time */
    s.eq(T.hold(), true, 'M4 the pause records its debt');
    doc.getElementById('muteBtn').click();
    doc.getElementById('muteBtn').click();
    s.check(h.audio.paused === true && h.amb.paused === true, 'M5 muting and unmuting over a held pause resurrects nothing');
    s.eq(T.hold(), true, 'M6 ...and the debt survives the round-trip');
    doc.getElementById('pPlay').click();
    s.check(h.audio.paused === false && h.amb.paused === false, 'M7 the eventual resume pays both back');
    s.eq(T.hold(), false, 'M8 ...and clears the debt');
    h.dom.window.close();
  }

  /* ---------- T: no resurrection by retarget or engagement ---------- */
  {
    const h = await boot({});
    const doc = h.doc, T = h.win.__p55Test, A = h.win.__p54Test;
    h.win.__p29Test.play.start(GUIA, 0);
    await h.tick(150);
    A.apply(GUIA);
    s.eq(A.key(), PANTANO, 'T1 the bed aims at the Guide\u2019s own default');
    s.check(h.amb.paused === false, 'T2 ...and sounds');
    doc.getElementById('pPlay').click();
    s.eq(T.hold(), true, 'T3 the pause holds the bed');
    A.apply(TORRE); /* a book default retargets the bed mid-hold */
    s.eq(A.key(), 'taberna', 'T4 the retarget lands (the tavern bed is La Torre\u2019s default)');
    s.check(h.amb.paused === true, 'T5 ...but the held bed does not rise for it');
    h.win.goTab('libro');
    await h.until(() => doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]'), 8000).catch(() => {});
    doc.querySelector('button[data-act="read"][data-id="' + GUIA + '"]').click();
    await h.tick(200);
    s.check(h.amb.paused === true, 'T6 opening the reader (an engagement point) does not resurrect it either');
    s.eq(T.hold(), true, 'T7 the debt still stands');
    doc.getElementById('pPlay').click();
    s.check(h.amb.paused === false, 'T8 the resume pays the bed back');
    s.eq(A.curSrc(), 'music/guia-pantano.mp3', 'T9 ...aimed at the open book\u2019s own default');
    h.dom.window.close();
  }

  /* ---------- X: the soundtrack's pause is not a narration pause ---------- */
  {
    const h = await boot({});
    h.win.__p29Test.play.start(TORRE, 0);
    await h.tick(150);
    s.check(h.audio.paused === false && h.amb.paused === false, 'X1 narration and bed are up');
    h.music.play(); /* a track takes the foreground: the app's own listener pauses the narration */
    await h.tick(60);
    s.check(h.audio.paused === true, 'X2 the track takes the foreground (mutual exclusion, as ever)');
    s.check(h.amb.paused === false, 'X3 ...but the bed is NOT held — it ducks under the music, as designed');
    s.eq(h.win.__p55Test.hold(), false, 'X4 no debt is recorded');
    h.music.pause();
    h.dom.window.close();
  }

  /* ---------- E: a natural end is not a pause ---------- */
  {
    const torre = JSON.parse(fs.readFileSync(path.join(SITE, 'la-torre.book.json'), 'utf8'));
    const last = (torre.segments.es || []).length - 1;
    const h = await boot({});
    const T = h.win.__p55Test;
    h.win.__p29Test.play.start(TORRE, 0);
    await h.tick(150);
    h.audio.__media.fireEnded();
    await h.tick(200);
    s.check(h.audio.paused === false, 'E1 a mid-book end advances and the voice plays on');
    s.check(h.amb.paused === false, 'E2 ...and the bed never blinked');
    h.win.__p29Test.play.seg(last);
    await h.tick(150);
    s.check(h.audio.paused === false && h.amb.paused === false, 'E3 the final segment plays over the bed');
    h.audio.__media.fireEnded();
    await h.tick(200);
    s.check(h.amb.paused === false, 'E4 the book\u2019s natural end is not a pause either — the bed plays on');
    s.eq(T.hold(), false, 'E5 no debt is recorded at either end');
    h.dom.window.close();
  }

  /* ---------- L: the room's pause holds the guest's bed ---------- */
  {
    const h = await boot({ firebase: true });
    const { win, doc } = h;
    const LT = win.__p17Test.lt, T = win.__p55Test;
    win.goTab('libro');
    await h.until(() => doc.querySelector('button[data-act="read"][data-id="' + TORRE + '"]'), 8000).catch(() => {});
    doc.querySelector('button[data-act="read"][data-id="' + TORRE + '"]').click();
    await h.tick(200);
    s.check(h.amb.paused === false, 'L1 the guest\u2019s own bed is up (their own engagement point)');
    LT.join('SALA55');
    await h.tick(150);
    const room = { book: TORRE, lang: 'es', seg: 0, chapter: 1, pos: 0, playing: true, at: Date.now(), closed: false, hostName: 'Victor (DM)' };
    LT.apply(room);
    await h.tick(250);
    s.check(h.audio.paused === false, 'L2 the guest follows the room — the voice plays');
    s.check(h.amb.paused === false, 'L3 ...over their bed');
    LT.apply(Object.assign({}, room, { playing: false }));
    await h.tick(200);
    s.check(h.audio.paused === true, 'L4 the host\u2019s pause reaches the guest\u2019s voice');
    s.check(h.amb.paused === true, 'L5 ...and holds the guest\u2019s bed with it');
    s.eq(T.hold(), true, 'L6 the debt is the guest\u2019s own, recorded on their device');
    LT.apply(Object.assign({}, room, { playing: true, at: Date.now() }));
    await h.tick(200);
    s.check(h.audio.paused === false && h.amb.paused === false, 'L7 the host\u2019s resume pays the guest\u2019s bed back');
    s.eq(T.hold(), false, 'L8 the debt clears');
    h.dom.window.close();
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
