'use strict';
/* Phase 48 suite — the end-of-book moment (forward-audit move 2,
   Lens 1.1). Listening dominates but only 1 of 5 players had
   graded La Torre, so four deep analyses sat locked; nothing
   marked the moment a book is FINISHED. This suite pins: the
   audio path (the final segment ending NATURALLY — heard, not
   skipped), the reader path (the last chapter read to its end),
   once per book per device with the honest re-arm (a fresh play
   from chapter one), the surface's three faces (grade form via
   the ONE persistGrade seam / already-graded corner pointer /
   identity-first), Listen Together suppression for a following
   guest, and the new counters (chapter_finished, book_finished,
   + per-book variants) passing through the Phase 46 DM guard.
   Groups: A audio finish · B mid-book chapter end · C skip ·
   D reader finish · E already graded · F grade from the sheet ·
   G identity first · H LT suppression · I the DM guard ·
   J re-arm · P persistence · V the trio + the pin. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const CAMP = JSON.parse(readRepo('campaign.json').toString('utf8'));
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;

const VICTOR = { uid: 'victor-uid', isAnonymous: false, displayName: 'Victor Hinojosa', email: 'pohidie14@gmail.com', photoURL: null };
const OTHER = { uid: 'other-uid', isAnonymous: false, displayName: 'Otra Cuenta', email: 'otra@example.com', photoURL: null };
const CFG = { uid: 'victor-uid', email: 'pohidie14@gmail.com', claimedAt: 1766000000000 };

/* test46's stateful fake, copied (suites are self-contained):
   the suite chooses the user the page is born with, stats
   accumulate in a store, config/dm is served from it. */
function guardFakeFactory(opts) {
  opts = opts || {};
  return function (log) {
    const store = new Map();
    const errDocs = [];
    let seq = 0;
    const clone = (o) => JSON.parse(JSON.stringify(o));
    if (opts.seedCfg) store.set('config/dm', clone(opts.seedCfg));
    if (opts.seedStats) Object.keys(opts.seedStats).forEach(k => store.set('stats/' + k, { count: opts.seedStats[k] }));
    if (opts.seedErrors) opts.seedErrors.forEach(e => errDocs.push(Object.assign({ __seq: seq++ }, clone(e))));
    const cbs = [];
    let currentUser = opts.initialUser || { uid: 'anon-uid-1', isAnonymous: true, displayName: null, email: null, photoURL: null };
    class DocRef {
      constructor(p) { this.path = p; this.id = p.split('/').pop(); }
      collection(name) { return new CollRef(this.path + '/' + name); }
      get() {
        log.push({ op: 'get', path: this.path });
        const d = store.get(this.path);
        return Promise.resolve({ exists: d !== undefined, id: this.id, data: () => (d === undefined ? undefined : clone(d)) });
      }
      set(data) {
        log.push({ op: 'set', path: this.path, data });
        const cur = store.get(this.path) || {};
        const out = Object.assign({}, cur);
        Object.keys(data || {}).forEach(k => {
          const v = data[k];
          if (v && typeof v === 'object' && typeof v.__inc === 'number') out[k] = (out[k] || 0) + v.__inc;
          else out[k] = v;
        });
        store.set(this.path, out);
        return Promise.resolve();
      }
      update(data) { log.push({ op: 'update', path: this.path, data }); return this.set(data); }
      delete() { log.push({ op: 'delete', path: this.path }); store.delete(this.path); return Promise.resolve(); }
      onSnapshot() { return () => {}; }
    }
    class CollRef {
      constructor(p) { this.path = p; }
      doc(id) { return new DocRef(this.path + '/' + (id || ('auto' + Math.random().toString(36).slice(2, 9)))); }
      add(data) {
        log.push({ op: 'add', path: this.path, data });
        if (this.path === 'errors') errDocs.push(Object.assign({ __seq: seq++ }, clone(data)));
        return Promise.resolve({ id: 'newdoc' });
      }
      where() { return this; } orderBy() { return this; } limit() { return this; }
      get() {
        log.push({ op: 'get', path: this.path });
        let docs = [];
        if (this.path === 'stats') {
          docs = [...store.keys()].filter(k => k.indexOf('stats/') === 0)
            .map(k => ({ id: k.slice(6), data: () => clone(store.get(k)) }));
        } else if (this.path === 'errors') {
          docs = errDocs.slice().sort((a, b) => b.__seq - a.__seq)
            .map(e => ({ id: 'e' + e.__seq, data: () => { const c = clone(e); delete c.__seq; return c; } }));
        }
        return Promise.resolve({ docs, empty: !docs.length, size: docs.length, forEach(cb) { docs.forEach(cb); } });
      }
      onSnapshot() { return () => {}; }
    }
    const db = { collection: (n) => new CollRef(n) };
    const authTarget = {
      currentUser,
      onAuthStateChanged(cb) { cbs.push(cb); setTimeout(() => cb(currentUser), 0); return () => {}; },
      signInAnonymously() { return Promise.resolve({ user: currentUser }); },
      signOut() { return Promise.resolve(); },
      isSignInWithEmailLink() { return false; },
      getRedirectResult() { return Promise.resolve(null); },
    };
    const auth = new Proxy(authTarget, {
      get(t, k) { if (k in t) return t[k]; if (k === 'then') return undefined; return () => Promise.resolve(undefined); },
    });
    function authFn() { return auth; }
    authFn.GoogleAuthProvider = class { addScope() {} };
    authFn.EmailAuthProvider = { PROVIDER_ID: 'password' };
    const firestoreFn = () => db;
    firestoreFn.FieldValue = { serverTimestamp: () => 'TS', increment: (n) => ({ __inc: n }), arrayUnion: (x) => ({ __union: x }), arrayRemove: (x) => ({ __remove: x }) };
    return {
      initializeApp: () => ({}), auth: authFn, firestore: firestoreFn,
      __control: {
        store, errDocs,
        stat(name) { const d = store.get('stats/' + name); return d ? d.count : 0; },
        setUser(u) { currentUser = u; authTarget.currentUser = u; cbs.slice().forEach(cb => cb(u)); },
      },
    };
  };
}

const storedOf = (win) => JSON.parse(win.localStorage.getItem('liga-biblio-v1') || '{}');
const statCount = (fbLog, name) => fbLog.filter(e => e.op === 'set' && e.path === 'stats/' + name).length;
const finOpen = (win) => win.__p48Test.fin.isOpen();

/* Drive the narration element through a natural listen: a short
   stub duration, then honest timeupdate steps (<=2s each, the
   only steps the heard-tracker counts) past the halfway mark. */
function hearHalf(h, dur) {
  h.audio.duration = dur || 100;
  const steps = Math.ceil((dur || 100) / 2) + 4;
  for (let i = 0; i < steps; i++) {
    h.audio.currentTime = Math.min(dur || 100, (i + 1) * 2);
    h.audio.dispatchEvent(new h.win.Event('timeupdate'));
  }
}

async function openReader(h) {
  const { doc, win } = h;
  win.goTab('libro');
  await h.tick(150);
  const open = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
  if (open) open.click();
  await h.tick(200);
}

(async () => {
  const s = suite('test48');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- A: the audio finish — surface once, counters once ---------- */
  {
    const h = await boot({ firebase: true });
    const { win, doc } = h;
    const P29 = win.__p29Test;
    s.check(!!win.__p48Test && !!win.__p48Test.fin, 'A0 __p48Test hooks present');
    P29.play.start(BOOK, 5);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.check(finOpen(win), 'A1 the last segment ending naturally opens the completion surface');
    s.eq(statCount(h.fbLog, 'book_finished'), 1, 'A2 book_finished counted once');
    s.eq(statCount(h.fbLog, 'book_finished_' + BOOK), 1, 'A3 ...and its per-book variant');
    s.eq(statCount(h.fbLog, 'chapter_finished'), 1, 'A4 the final chapter end counts as a chapter finish too');
    s.check(!!storedOf(win).finished && !!storedOf(win).finished[BOOK], 'A5 the finish is marked in S.finished');
    const body = doc.getElementById('finBody');
    s.check(body.textContent.includes('Lo terminaste'), 'A6 the surface speaks the completion line (ES)');
    s.check(body.textContent.includes('1:47:21'), 'A7 ...with the book total duration (6,441s of ES narration)');
    s.check(!!body.querySelector('.fincov'), 'A8 ...and the book cover');
    s.check(!doc.getElementById('fgSubmit'), 'A9 no identity yet → no grade form (identity comes first)');
    s.check(!!body.querySelector('.idchip'), 'A10 ...the identity chips stand in the surface instead');
    doc.getElementById('finSheetClose').click();
    await h.tick(80);
    s.check(!finOpen(win), 'A11 the close button folds the surface away');
    /* the same ending again, no re-arm: nothing fires twice */
    P29.play.seg(5);
    await h.tick(120);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.check(!finOpen(win), 'A12 a repeat ending without a fresh start does NOT reopen the surface');
    s.eq(statCount(h.fbLog, 'book_finished'), 1, 'A13 book_finished still counted exactly once');
    h.dom.window.close();
  }

  /* ---------- B: a mid-book chapter end — chapter counter only ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 0);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(200);
    s.eq(statCount(h.fbLog, 'chapter_finished'), 1, 'B1 chapter 1 ending naturally counts chapter_finished');
    s.eq(statCount(h.fbLog, 'chapter_finished_' + BOOK), 1, 'B2 ...and its per-book variant');
    s.eq(statCount(h.fbLog, 'book_finished'), 0, 'B3 no book finish mid-book');
    s.check(!finOpen(win), 'B4 the surface stays closed');
    s.eq(P29.play.state().idx, 1, 'B5 the narration advanced to the next segment as ever');
    h.dom.window.close();
  }

  /* ---------- C: skipping to the end fires nothing ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 5);
    await h.tick(150);
    h.audio.duration = 100;
    h.audio.__media.fireEnded(); /* ended with ~nothing heard: a seek-past, not a listen */
    await h.tick(150);
    s.eq(statCount(h.fbLog, 'chapter_finished'), 0, 'C1 a skipped-to ending counts no chapter finish');
    s.eq(statCount(h.fbLog, 'book_finished'), 0, 'C2 ...and no book finish');
    s.check(!finOpen(win), 'C3 the surface never opens for a skip');
    s.check(!storedOf(win).finished || !storedOf(win).finished[BOOK], 'C4 no finish mark is written');
    h.dom.window.close();
  }

  /* ---------- D: the reader path finishes the book too ---------- */
  {
    const h = await boot({ firebase: true, storage: { read: { [BOOK]: { es: { ch: 6 } } } } });
    const { win } = h;
    await openReader(h);
    win.dispatchEvent(new win.Event('scroll'));
    await h.tick(200);
    s.check(finOpen(win), 'D1 reaching the end of the last chapter on paper opens the surface');
    s.eq(statCount(h.fbLog, 'book_finished'), 1, 'D2 book_finished counted on the reader path');
    s.eq(statCount(h.fbLog, 'chapter_finished'), 0, 'D3 the reader path counts no chapter finish (an audio counter)');
    s.check(!!storedOf(win).finished && !!storedOf(win).finished[BOOK], 'D4 the reader finish marks the book');
    h.dom.window.close();
  }

  /* ---------- E: already graded — the corner pointer, not the form ---------- */
  {
    const h = await boot({ firebase: true, storage: { identity: 'arlet' } });
    const { win, doc } = h;
    win.localStorage.setItem('liga-grades-v1', JSON.stringify({
      [BOOK]: { axes: { pacing: 8, improv: 9, agency: 9, npcs: 8, description: 9, mechanics: 7 }, character: 'arlet', comment: '', at: 1766000000000 },
    }));
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 5);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.check(finOpen(win), 'E1 the surface opens for a graded finisher too');
    s.check(!doc.getElementById('fgSubmit'), 'E2 ...but there is no second grade form');
    const corner = doc.getElementById('finCorner');
    s.check(!!corner, 'E3 ...the surface points to her corner instead');
    corner.click();
    await h.tick(250);
    s.check(!!doc.querySelector('.board.corner'), 'E4 the pointer lands on Comunidad with the corner standing');
    h.dom.window.close();
  }

  /* ---------- F: ungraded with identity — the real grading path ---------- */
  {
    const h = await boot({ firebase: true, storage: { identity: 'arlet' } });
    const { win, doc } = h;
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 5);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.check(!!doc.getElementById('fgSubmit'), 'F1 the grade form stands in the surface');
    s.eq(doc.getElementById('fgChar').value, 'arlet', 'F2 the character select opens on her identity');
    doc.getElementById('fgSubmit').click();
    await h.tick(250);
    const grades = JSON.parse(win.localStorage.getItem('liga-grades-v1') || '{}');
    s.check(!!grades[BOOK] && grades[BOOK].character === 'arlet', 'F3 the submit landed in liga-grades-v1 via persistGrade');
    s.check(h.fbLog.some(e => e.op === 'add' && e.path === 'grades'), 'F4 ...and a create-only copy went to Firestore grades');
    s.check(h.fbLog.some(e => e.op === 'set' && e.path.indexOf('gradedMarks/') === 0), 'F5 ...and the graded mark was written (the corner unlock)');
    s.eq(statCount(h.fbLog, 'grade_submitted'), 1, 'F6 grade_submitted counted through the same seam');
    s.check(!!doc.getElementById('finCorner') && !doc.getElementById('fgSubmit'),
      'F7 after submitting, the surface turns to the corner pointer');
    h.dom.window.close();
  }

  /* ---------- G: no identity — the pick comes first, then the form ---------- */
  {
    const h = await boot({ firebase: true });
    const { win, doc } = h;
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 5);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    const chip = doc.querySelector('#finBody .idchip[data-idchip="arlet"]');
    s.check(!!chip, 'G1 the surface asks who you are first');
    s.check(!doc.getElementById('fgSubmit'), 'G2 no form before the pick');
    chip.click();
    await h.tick(250);
    s.check(!!doc.getElementById('fgSubmit'), 'G3 once she picks, the grade form takes the chips’ place');
    h.dom.window.close();
  }

  /* ---------- H: a Listen Together guest's finish is the room's ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const LT = win.__p17Test.lt;
    LT.join('SALA48');
    await h.tick(150);
    LT.apply({ book: BOOK, lang: 'es', seg: 5, chapter: 6, pos: 0, playing: true, at: Date.now(), closed: false, hostName: 'Victor (DM)' });
    await h.tick(250);
    s.eq(LT.state().mode, 'guest', 'H1 guest mode entered, following the room');
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(200);
    s.check(!finOpen(win), 'H2 the surface is suppressed for a following guest');
    s.eq(statCount(h.fbLog, 'book_finished'), 0, 'H3 no book_finished is counted for the room’s finish');
    s.check(!storedOf(win).finished || !storedOf(win).finished[BOOK], 'H4 no finish mark is written on the guest’s device');
    s.eq(statCount(h.fbLog, 'chapter_finished'), 1, 'H5 the chapter DID end naturally on this device — chapter_finished still counts it');
    h.dom.window.close();
  }

  /* ---------- I: the new counters pass through the DM guard ---------- */
  {
    const h = await boot({ firebaseFactory: guardFakeFactory({ initialUser: VICTOR, seedCfg: CFG }) });
    const { win } = h;
    await h.tick(400);
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 5);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(250);
    s.check(finOpen(win), 'I1 the DM still gets his own completion surface');
    s.eq(h.firebaseFake.__control.stat('book_finished'), 0, 'I2 ...but book_finished is NOT counted for the claiming account');
    s.eq(h.firebaseFake.__control.stat('chapter_finished'), 0, 'I3 ...nor chapter_finished');
    h.dom.window.close();

    const h2 = await boot({ firebaseFactory: guardFakeFactory({ initialUser: OTHER, seedCfg: CFG }) });
    const P29b = h2.win.__p29Test;
    P29b.play.start(BOOK, 5);
    await h2.tick(150);
    hearHalf(h2);
    h2.audio.__media.fireEnded();
    await h2.tick(250);
    s.eq(h2.firebaseFake.__control.stat('book_finished'), 1, 'I4 control: another account’s finish counts normally');
    h2.dom.window.close();
  }

  /* ---------- J + P: the re-arm, and the mark surviving a reload ---------- */
  {
    const h = await boot({ firebase: true });
    const { win, doc } = h;
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 5);
    await h.tick(150);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.check(finOpen(win), 'J1 first finish opens the surface');
    doc.getElementById('finSheetClose').click();
    await h.tick(80);
    P29.play.start(BOOK, 0); /* a fresh play from the first chapter re-arms */
    await h.tick(150);
    s.check(!storedOf(win).finished || !storedOf(win).finished[BOOK], 'J2 starting again from chapter one clears the mark');
    P29.play.seg(5);
    await h.tick(120);
    hearHalf(h);
    h.audio.__media.fireEnded();
    await h.tick(150);
    s.check(finOpen(win), 'J3 the re-earned finish opens the surface again');
    s.eq(statCount(h.fbLog, 'book_finished'), 2, 'J4 ...and counts as a second finish');
    const st = storedOf(win);
    h.dom.window.close();

    const h2 = await boot({ firebase: true, storage: st });
    s.check(!!h2.win.__p48Test.fin.state().marks[BOOK], 'P1 the finish mark survives a reload (once per book per device)');
    const P29c = h2.win.__p29Test;
    P29c.play.seg(5);
    await h2.tick(120);
    hearHalf(h2);
    h2.audio.__media.fireEnded();
    await h2.tick(150);
    s.check(!finOpen(h2.win), 'P2 after the reload the same ending stays quiet');
    s.eq(statCount(h2.fbLog, 'book_finished'), 0, 'P3 ...and counts nothing new');
    h2.dom.window.close();
  }

  /* ---------- V: the trio, the structure, the pin ---------- */
  {
    s.check(html.includes('const SHELL_VERSION=' + SHELL + ';'), 'V1 index.html carries the stamped shell ' + SHELL);
    s.check(sw.includes("liga-biblioteca-v" + SHELL), 'V2 sw.js carries the stamped cache name');
    s.eq(CAMP.changelog[0].v, SHELL, 'V3 the changelog head is the shipped shell');
    const n = CAMP.changelog[0].notes || {};
    s.check((n.es || []).join(' ').length > 20 && (n.en || []).join(' ').length > 20,
      'V4 the v' + SHELL + ' entry speaks both languages');
    s.check(html.includes('id="finWrap"') && html.includes('id="finSheetClose"'), 'V5 the completion sheet stands in the shell');
    s.check(html.includes('finOnEnded') && html.includes('bookFinish'), 'V6 the finish detection is wired');
    s.check(html.includes("FB.stat('chapter_finished')") && html.includes("FB.stat('book_finished')"),
      'V7 both counters go through the FB.stat seam (the DM guard inherits)');
    s.check(html.includes('persistGrade(b.id, entry)'), 'V8 the sheet submits through the ONE persistGrade seam');
    const bytes = fs.statSync(path.join(SITE, 'index.html')).size;
    s.check(bytes <= 535000, 'V9 index.html holds the 535,000 B pin (got ' + bytes + ')');
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
