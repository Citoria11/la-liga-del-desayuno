'use strict';
/* Phase 46 suite — the two house standards Victor set on
   2026-12-30 20:55. Standard 1: EVERYTHING FOLDS — one shared
   fold component on every secondary page section across the
   five tabs (gold-ringed chevron head, teaser while folded,
   the choice persisted per section in S.folds, manual beats
   automatic across reloads AND version bumps), and BOTH What's
   New surfaces wearing it (the Inicio card re-skinned, the
   Comunidad archive folded at last). Standard 2: THE DM
   DOESN'T COUNT HIMSELF — the Phase 35 counters never increment
   for the config/dm account, judged at the single FB.stat seam
   with the claim resolved before app_open is counted, and the
   Señales readout says so, for the owner only.
   Groups: F the component renders · P persistence · N the
   What's New re-skin · D the stat guard · S the Señales line ·
   V the trio (version read from version.json) + the size pin. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const CAMP = JSON.parse(readRepo('campaign.json').toString('utf8'));
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const NEXT = SHELL + 1;

const VICTOR = { uid: 'victor-uid', isAnonymous: false, displayName: 'Victor Hinojosa', email: 'pohidie14@gmail.com', photoURL: null };
const OTHER = { uid: 'other-uid', isAnonymous: false, displayName: 'Otra Cuenta', email: 'otra@example.com', photoURL: null };
const CFG = { uid: 'victor-uid', email: 'pohidie14@gmail.com', claimedAt: 1766000000000 };

/* A stateful fake in the sigFake mould, with one addition: the
   suite chooses the user the page is BORN with (opts.initialUser),
   so a boot can start already signed in as the DM — the case the
   guard's boot order exists for. Stats accumulate increments in
   a store; config/dm and the signals reads are served from it. */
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
const sec = (doc, id) => doc.querySelector('[data-foldsec="' + id + '"]');
const head = (doc, id) => doc.querySelector('[data-foldhead="' + id + '"]');

function bumpFactoryNext(def) {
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
  const s = suite('test46');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- F: the component renders, everywhere it should ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p46Test;
    s.check(!!T && !!T.folds, 'F0 __p46Test hooks present');

    /* Inicio: threads, tablón, deck, roadmap, guestbook peek */
    for (const id of ['quests', 'board', 'deck', 'roadmap', 'gbpeek']) {
      s.check(!!sec(doc, id), 'F1 Inicio carries the fold section "' + id + '"');
      s.check(!!head(doc, id), 'F2 ...with its head ("' + id + '")');
    }
    s.check(sec(doc, 'deck').classList.contains('folded'), 'F3 the soundtrack list starts folded (a long reference section)');
    s.check(sec(doc, 'roadmap').classList.contains('folded'), 'F4 the roadmap starts folded');
    s.check(!sec(doc, 'quests').classList.contains('folded'), 'F5 the open threads start open (a first visit needs them)');
    s.check(!sec(doc, 'board').classList.contains('folded'), 'F6 El tablón starts open');
    for (const id of ['deck', 'roadmap', 'quests']) {
      const tz = sec(doc, id).querySelector('.foldteaser');
      s.check(!!tz && tz.textContent.trim().length > 0, 'F7 the "' + id + '" head carries its one-line teaser');
    }
    s.eq(head(doc, 'deck').getAttribute('aria-expanded'), 'false', 'F8 a folded head says aria-expanded=false');
    s.eq(head(doc, 'quests').getAttribute('aria-expanded'), 'true', 'F9 an open head says aria-expanded=true');
    s.check(!!sec(doc, 'deck').querySelector('.foldring'), 'F10 the head wears the gold ring');

    /* the ring's size, from the shipped CSS itself (jsdom does no layout) */
    const ring = /\.foldring\{([^}]*)\}/.exec(html);
    const rw = ring && /width:(\d+)px/.exec(ring[1]), rh = ring && /height:(\d+)px/.exec(ring[1]);
    s.check(!!rw && +rw[1] >= 40 && !!rh && +rh[1] >= 40,
      'F11 the chevron ring is at least 40px in the shipped CSS (got ' + (rw && rw[1]) + 'x' + (rh && rh[1]) + ')');
    const fh = /\.foldhead\{([^}]*)\}/.exec(html);
    const fm = fh && /min-height:(\d+)px/.exec(fh[1]);
    s.check(!!fm && +fm[1] >= 44, 'F12 the head row is at least 44px tall (got ' + (fm && fm[1]) + ')');

    /* La partida: the NPC gallery and Las voces fold; the company does not */
    win.goTab('partida');
    await h.tick(150);
    s.check(!!sec(doc, 'npcs'), 'F13 La partida carries the fold section "npcs"');
    s.check(!!sec(doc, 'voices'), 'F14 ...and "voices" (Las voces)');
    s.check(!doc.querySelector('[data-foldsec="chars"]') && !win.__p46Test.folds.defaults.chars,
      'F15 the company itself (primary content) wears no fold');

    /* Crónica: the full quote wall folds, and starts folded */
    win.goTab('cronica');
    await h.tick(150);
    s.check(!!sec(doc, 'quotes'), 'F16 Crónica carries the fold section "quotes"');
    s.check(sec(doc, 'quotes').classList.contains('folded'), 'F17 the full quote wall starts folded (a long reference section)');
    s.check(sec(doc, 'quotes').querySelectorAll('.quote').length === (CAMP.quotes || []).length,
      'F18 ...with every quote still in the DOM under the fold');

    /* Comunidad: the What's New archive — the surface Phase 45 missed */
    win.goTab('comunidad');
    await h.tick(150);
    s.check(!!sec(doc, 'newsarchive'), 'F19 Comunidad carries the fold section "newsarchive"');
    s.check(sec(doc, 'newsarchive').classList.contains('folded'), 'F20 the archive starts folded');
    s.eq(sec(doc, 'newsarchive').querySelectorAll('.newsentry').length, CAMP.changelog.length,
      'F21 ...with the whole changelog inside it');
    s.check(!sec(doc, 'newsarchive').querySelector('.foldteaser').textContent.trim() === false,
      'F22 the archive head carries its teaser (newest version + short title)');
    h.dom.window.close();
  }

  /* ---------- P: the choice persists — reload, and a version bump ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    head(doc, 'roadmap').click();
    await h.tick(80);
    s.check(!sec(doc, 'roadmap').classList.contains('folded'), 'P1 a tap opens the folded roadmap');
    s.eq(head(doc, 'roadmap').getAttribute('aria-expanded'), 'true', 'P2 aria-expanded follows the tap');
    let st = storedOf(win);
    s.eq(st.folds && st.folds.roadmap, false, 'P3 the opening is written to S.folds');
    head(doc, 'quests').click();
    await h.tick(80);
    s.check(sec(doc, 'quests').classList.contains('folded'), 'P4 a tap folds the open threads');
    st = storedOf(win);
    s.eq(st.folds && st.folds.quests, true, 'P5 the folding is written to S.folds');

    const h2 = await boot({ storage: st });
    s.check(!sec(h2.doc, 'roadmap').classList.contains('folded'), 'P6 after a reload the roadmap is still open — the reader’s word stands');
    s.check(sec(h2.doc, 'quests').classList.contains('folded'), 'P7 ...and the threads are still folded');
    h.dom.window.close(); h2.dom.window.close();

    /* a version bump changes nothing: folded stays folded */
    const h3 = await boot({ storage: { folds: { deck: true, roadmap: false } }, fetchFactory: bumpFactoryNext });
    await h3.tick(150);
    s.check(sec(h3.doc, 'deck').classList.contains('folded'), 'P8 under a bumped changelog the folded deck stays folded');
    s.check(!sec(h3.doc, 'roadmap').classList.contains('folded'), 'P9 ...and the opened roadmap stays open');
    h3.dom.window.close();
  }

  /* ---------- N: the Inicio What's New card wears the component ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    await h.until(() => doc.querySelector('[data-newshead]'), 6000).catch(() => {});
    const nh = doc.querySelector('[data-newshead]');
    s.check(!!nh, 'N1 the card head stands');
    s.check(nh.classList.contains('foldhead'), 'N2 ...wearing the shared foldhead skin');
    s.check(!!nh.querySelector('.foldring'), 'N3 ...with the gold ring around its chevron');
    s.check(!!nh.querySelector('.newsnew'), 'N4 the Nuevo tag still lights for unseen news');
    nh.click();
    await h.tick(80);
    const card = doc.querySelector('.newscard');
    s.check(card.classList.contains('folded'), 'N5 a tap still folds the card (Phase 45 behaviour)');
    const st = storedOf(win);
    s.eq(st.newsFold, true, 'N6 ...persisted as newsFold, as Phase 45 pinned it');
    s.eq(st.folds && st.folds.news, true, 'N7 ...and mirrored into the one S.folds map');
    s.eq(st.newsSeen, SHELL, 'N8 ...and the running entry is marked seen');
    h.dom.window.close();
  }

  /* ---------- D: the DM does not count himself ---------- */
  {
    /* born signed in as the DM, the claim his: nothing counts */
    const h = await boot({ firebaseFactory: guardFakeFactory({ initialUser: VICTOR, seedCfg: CFG }) });
    const { win } = h;
    const ctl = h.firebaseFake.__control, G = win.__p46Test.dm;
    await h.tick(250);
    s.eq(G.uid(), 'victor-uid', 'D1 the guard resolved the claim’s uid at boot');
    s.check(G.isSelf(), 'D2 ...and knows this visitor is the DM');
    s.eq(ctl.stat('app_open'), 0, 'D3 the DM’s own app_open is NOT counted');
    s.eq(ctl.stat('app_open_v' + SHELL), 0, 'D4 ...nor its per-shell variant');
    for (const n of ['book_open', 'chapter_play', 'download_done', 'grade_submitted', 'lt_room_created']) {
      win.__p35Test.stat(n);
    }
    await h.tick(80);
    for (const n of ['book_open', 'chapter_play', 'download_done', 'grade_submitted', 'lt_room_created']) {
      s.eq(ctl.stat(n), 0, 'D5 the seam refuses "' + n + '" for the DM');
    }
    h.dom.window.close();
  }
  {
    /* a player, same claim in place: everything counts */
    const h = await boot({ firebaseFactory: guardFakeFactory({ initialUser: OTHER, seedCfg: CFG }) });
    const { win } = h;
    const ctl = h.firebaseFake.__control;
    await h.tick(250);
    s.eq(ctl.stat('app_open'), 1, 'D6 a player’s app_open counts');
    s.eq(ctl.stat('app_open_v' + SHELL), 1, 'D7 ...and its per-shell variant');
    win.__p35Test.stat('book_open');
    await h.tick(80);
    s.eq(ctl.stat('book_open'), 1, 'D8 ...and the seam fires for them');
    h.dom.window.close();
  }
  {
    /* anonymous: counted at once, as ever */
    const h = await boot({ firebaseFactory: guardFakeFactory({ seedCfg: CFG }) });
    const ctl = h.firebaseFake.__control;
    await h.tick(200);
    s.eq(ctl.stat('app_open'), 1, 'D9 an anonymous boot counts immediately');
    h.dom.window.close();
  }
  {
    /* signed in, NO claim anywhere: the held counts are taken once the read lands */
    const h = await boot({ firebaseFactory: guardFakeFactory({ initialUser: OTHER }) });
    const { win } = h;
    const ctl = h.firebaseFake.__control;
    await h.tick(250);
    s.eq(win.__p46Test.dm.uid(), '', 'D10 with no claim the guard resolves to "no claim known"');
    s.eq(ctl.stat('app_open'), 1, 'D11 ...and the held app_open is counted, not lost');
    h.dom.window.close();
  }

  /* ---------- S: the Señales line — the owner's eyes only ---------- */
  {
    const h = await boot({ storage: { identity: 'dm' }, firebaseFactory: guardFakeFactory({ seedCfg: CFG, seedStats: { app_open: 12 } }) });
    const { win, doc } = h;
    const ctl = h.firebaseFake.__control;
    win.goTab('comunidad');
    await h.tick(200);
    ctl.setUser(OTHER);
    win.goTab('comunidad');
    await h.tick(200);
    const wall = doc.getElementById('dmSlot');
    s.check(!!wall && wall.textContent.includes('pertenece a otra cuenta'), 'S1 another account meets the wall');
    s.check(!!wall && !wall.textContent.includes('no se cuentan'), 'S2 ...and never the innkeeper line');
    ctl.setUser(VICTOR);
    win.goTab('comunidad');
    await h.tick(200);
    s.check(!!doc.getElementById('dmOpen'), 'S3 the owner is offered his corner');
    doc.getElementById('dmOpen').click();
    await h.tick(300);
    const slot = doc.getElementById('dmSlot');
    s.check(!!slot && slot.textContent.includes('Señales de la taberna'), 'S4 the Señales block renders for the owner');
    s.check(!!slot && slot.textContent.includes('Tus propias visitas no se cuentan'), 'S5 ...with the honest line: his own visits are not counted');
    h.dom.window.close();
  }
  {
    const h = await boot({ storage: { identity: 'dm', lang: 'en' }, firebaseFactory: guardFakeFactory({ seedCfg: CFG, seedStats: { app_open: 3 } }) });
    const { win, doc } = h;
    const ctl = h.firebaseFake.__control;
    ctl.setUser(VICTOR);
    win.goTab('comunidad');
    await h.tick(200);
    if (doc.getElementById('dmOpen')) doc.getElementById('dmOpen').click();
    await h.tick(300);
    const slot = doc.getElementById('dmSlot');
    s.check(!!slot && slot.textContent.includes('Your own visits are not counted'), 'S6 the line speaks English too');
    h.dom.window.close();
  }

  /* ---------- V: the trio (version read from version.json), the notes, the pin ---------- */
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
    s.check(CAMP.changelog[0].notes.es.length === CAMP.changelog[0].notes.en.length,
      'V6 the head entry is bilingual in step — as many notes in English as in Spanish (structure, never wording)');
    s.check(html.includes('data-foldsec') && html.includes('foldSecHTML') && html.includes('S.folds'),
      'V7 the fold component ships in the source');
    s.check(html.includes('dmSigSelf') && html.includes('_dmIsSelf'),
      'V8 the stat guard ships in the source');
    s.check(Buffer.byteLength(html, 'utf8') <= 535000, 'V9 index.html holds the 535,000 B pin (' + Buffer.byteLength(html, 'utf8') + ' B)');
  }

  const r = s.done();
  if (r.fail) process.exitCode = 1;
})();
