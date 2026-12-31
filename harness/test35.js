'use strict';
/* Phase 35 suite — the tavern gets a voice of its own: the
   error beacon (bounded, scrubbed, throttled, silent when the
   backend is down), the aggregate counters at their seams, the
   DM corner's Señales readout (owner-only fetch + render), the
   ?errtest=1 self-test, and the self-hosted icons.
   Groups: A app_open at boot · B the beacon's shape + scrub ·
   C dedupe + throttle + the two global listeners · D the
   counter seams · E FB-down silence · F a failing errors write
   · G the DM readout · H the ?errtest=1 self-test · I statics. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';

const VICTOR = { uid: 'victor-uid', isAnonymous: false, displayName: 'Victor Hinojosa', email: 'pohidie14@gmail.com', photoURL: null };
const OTHER = { uid: 'other-uid', isAnonymous: false, displayName: 'Otra Cuenta', email: 'otra@example.com', photoURL: null };

/* A stateful fake in the Phase 32 mould, extended for this
   phase's collections: stats docs really accumulate increments
   in a store, errors really collect add()s (with an insertion
   sequence standing in for server timestamps), and every read
   is logged so the suite can prove who fetched what. */
function sigFakeFactory(opts) {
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
    let currentUser = { uid: 'anon-uid-1', isAnonymous: true, displayName: null, email: null, photoURL: null };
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
        if (this.path.indexOf('stats/') === 0 && opts.failStats) return Promise.reject(new Error('permission-denied'));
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
        if (this.path === 'errors') {
          if (opts.failErrors) return Promise.reject(new Error('permission-denied'));
          errDocs.push(Object.assign({ __seq: seq++ }, clone(data)));
        }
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

const errAdds = (h) => h.fbLog.filter(e => e.op === 'add' && e.path === 'errors');
const sigReads = (h) => h.fbLog.filter(e => e.op === 'get' && (e.path === 'stats' || e.path === 'errors')).length;

(async () => {
  const s = suite('test35');

  /* ---------- Boot 1: beacon + counters (anonymous visitor) ---------- */
  {
    const h = await boot({ firebaseFactory: sigFakeFactory() });
    const { win, doc } = h;
    const T = win.__p35Test, ctl = h.firebaseFake.__control;
    s.check(!!T, 'A0 __p35Test hooks present');
    await h.tick(150);

    /* A — the app counted its own opening, once, in total and per shell */
    s.eq(ctl.stat('app_open'), 1, 'A1 app_open counted once at boot');
    s.eq(ctl.stat('app_open_v' + SHELL), 1, 'A2 app_open counted under the running shell');

    /* B — one report, the bounded shape, the scrub */
    const baseSent = T.beacon.state().sent, baseAdds = errAdds(h).length;
    const longMsg = 'Boom for vecino@example.com via https://x.test/p?token=abc&x=1 ' + 'z'.repeat(400);
    T.beacon.report('error', longMsg);
    await h.tick(60);
    s.eq(T.beacon.state().sent, baseSent + 1, 'B1 the report was accepted');
    s.eq(errAdds(h).length, baseAdds + 1, 'B2 exactly one errors doc was written');
    const docData = errAdds(h)[errAdds(h).length - 1].data;
    s.eq(Object.keys(docData).sort().join(','), 'kind,msg,page,shell,ts', 'B3 the doc is exactly {kind, msg, shell, page, ts} — no identity, nothing else');
    s.eq(docData.kind, 'error', 'B4 the kind rides along');
    s.eq(docData.shell, SHELL, 'B5 the shell number rides along');
    s.check(typeof docData.page === 'string', 'B6 the page is a plain string');
    s.check(!/@/.test(docData.msg) && !/vecino/.test(docData.msg), 'B7 the email-looking text was scrubbed out');
    s.check(!/token=abc/.test(docData.msg) && !/[?&]x=1/.test(docData.msg), 'B8 the URL query string was scrubbed out');
    s.check(docData.msg.length <= 300, 'B9 the message is truncated to 300 chars (got ' + docData.msg.length + ')');
    s.check(docData.ts !== undefined, 'B10 a timestamp rides along');

    /* C — dedupe, the manual hook, the two global listeners, the throttle */
    T.beacon.report('error', longMsg);
    T.beacon.report('error', longMsg);
    await h.tick(40);
    s.eq(errAdds(h).length, baseAdds + 1, 'C1 an identical message is reported once per session');
    T.beacon.hook('audio', 'segment failed to load: la-torre-capitulo-01.mp3');
    await h.tick(40);
    s.eq(errAdds(h).length, baseAdds + 2, 'C2 FB.reportError writes through the same beacon');
    s.eq(errAdds(h)[errAdds(h).length - 1].data.kind, 'audio', 'C3 the hook\u2019s kind is preserved');
    win.dispatchEvent(new win.ErrorEvent('error', { message: 'script blew up sideways' }));
    await h.tick(40);
    s.eq(errAdds(h).length, baseAdds + 3, 'C4 window.onerror is captured');
    const rej = new win.Event('unhandledrejection');
    rej.reason = new Error('async went wrong');
    win.dispatchEvent(rej);
    await h.tick(40);
    s.eq(errAdds(h).length, baseAdds + 4, 'C5 unhandledrejection is captured');
    s.eq(errAdds(h)[errAdds(h).length - 1].data.kind, 'rejection', 'C6 the rejection kind is named');
    for (let i = 0; i < 8; i++) T.beacon.report('error', 'distinct failure ' + i);
    await h.tick(40);
    s.eq(T.beacon.state().sent, 5, 'C7 the session budget is five reports, hard stop');
    s.eq(errAdds(h).length, baseAdds + (5 - baseSent), 'C8 no doc is written past the budget');

    /* D — the counter seams */
    win.openReader(BOOK);
    await h.tick(60);
    s.eq(ctl.stat('book_open'), 1, 'D1 openReader counts book_open');
    s.eq(ctl.stat('book_open_' + BOOK), 1, 'D2 book_open is counted per book');
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(60);
    s.eq(ctl.stat('chapter_play'), 1, 'D3 a segment set playing counts chapter_play');
    s.eq(ctl.stat('chapter_play_' + BOOK), 1, 'D4 chapter_play is counted per book');
    win.persistGrade(BOOK, { character: 'groto', axes: { pacing: 9 }, comment: '', at: Date.now() });
    await h.tick(60);
    s.eq(ctl.stat('grade_submitted'), 1, 'D5 persistGrade counts grade_submitted');
    win.__p17Test.lt.host();
    await h.tick(60);
    s.eq(ctl.stat('lt_room_created'), 1, 'D6 creating a room counts lt_room_created');
    const bookObj = JSON.parse(readRepo('la-torre.book.json').toString('utf8'));
    await win.__p31Test.dl.scan(bookObj);
    const seg0 = win.__p31Test.dl.segs(bookObj)[0];
    await win.__p31Test.dl.get(seg0);
    await h.tick(60);
    s.eq(ctl.stat('download_done'), 1, 'D7 a finished download counts download_done');
    h.dom.window.close();
  }

  /* ---------- Boot 2: no Firebase at all — the beacon stays silent ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p35Test;
    s.check(!!T, 'E0 hooks present without Firebase');
    let threw = false;
    try {
      T.beacon.report('error', 'silent boom one');
      T.beacon.report('error', 'silent boom two');
      T.beacon.hook('audio', 'segment failed to load: nowhere.mp3');
      for (let i = 0; i < 6; i++) T.beacon.report('error', 'queued noise ' + i);
    } catch (e) { threw = true; }
    s.check(!threw, 'E1 reporting without a backend never throws');
    s.check(T.beacon.state().queued <= 3, 'E2 at most a couple of reports wait in memory (got ' + T.beacon.state().queued + ')');
    s.check(!!doc.getElementById('tavernCv') || !!doc.querySelector('.mantel'), 'E3 the app rendered on, unaffected');
    s.check(doc.querySelectorAll('.card').length > 0 || !!doc.getElementById('newsSlot') || !!doc.querySelector('.shelf'), 'E4 the shelf stands');
    h.dom.window.close();
  }

  /* ---------- Boot 3: the errors write itself fails ---------- */
  {
    const h = await boot({ firebaseFactory: sigFakeFactory({ failErrors: true }) });
    const { win, doc } = h;
    const T = win.__p35Test, ctl = h.firebaseFake.__control;
    await h.tick(120);
    let threw = false;
    try { T.beacon.report('error', 'this write will be refused'); } catch (e) { threw = true; }
    await h.tick(60);
    s.check(!threw, 'F1 a refused errors write never throws');
    s.eq(ctl.errDocs.length, 0, 'F2 nothing was stored');
    s.eq(ctl.stat('app_open'), 1, 'F3 the counters are unaffected by the beacon\u2019s failure');
    s.check(!!doc.getElementById('tavernCv') || !!doc.querySelector('.mantel'), 'F4 the app rendered on');
    h.dom.window.close();
  }

  /* ---------- Boot 4: the DM readout — owner only ---------- */
  {
    const seedCfg = { uid: 'victor-uid', email: 'pohidie14@gmail.com', claimedAt: 1766000000000 };
    const h = await boot({
      storage: { identity: 'dm' },
      firebaseFactory: sigFakeFactory({
        seedCfg,
        seedStats: { app_open: 12, app_open_v42: 3, book_open: 5, ['book_open_' + BOOK]: 5, chapter_play: 9, ['chapter_play_' + BOOK]: 9, lt_room_created: 2, grade_submitted: 4, download_done: 1 },
        seedErrors: [
          { kind: 'audio', msg: 'segment failed to load: la-torre-capitulo-01.mp3', shell: 41, page: 'libro', ts: 1767200000000 },
          { kind: 'error', msg: 'Cannot read properties of undefined', shell: 42, page: 'inicio', ts: 1767210000000 },
          { kind: 'rejection', msg: 'network hiccup', shell: 42, page: 'comunidad', ts: 1767220000000 },
        ],
      }),
    });
    const { win, doc } = h;
    const T = win.__p35Test, ctl = h.firebaseFake.__control;
    const openComunidad = async () => { win.goTab('comunidad'); await h.tick(200); };
    await openComunidad();
    s.eq(sigReads(h), 0, 'G1 the anonymous visitor fetches no stats and no errors');
    ctl.setUser(OTHER);
    await openComunidad();
    s.eq(sigReads(h), 0, 'G2 another account fetches nothing either');
    s.check(doc.getElementById('dmSlot').textContent.includes('pertenece a otra cuenta'), 'G3 the other account meets the wall, not the signals');
    ctl.setUser(VICTOR);
    await openComunidad();
    s.check(!!doc.getElementById('dmOpen'), 'G4 the owner is offered his corner');
    s.eq(sigReads(h), 0, 'G5 still nothing fetched before the corner opens');
    doc.getElementById('dmOpen').click();
    await h.tick(250);
    s.check(sigReads(h) > 0, 'G6 opening the corner fetches the signals');
    const sig = T.dm.signals();
    s.check(!!sig && !!sig.stats, 'G7 the signals state landed');
    s.eq(sig && sig.stats.app_open, 13, 'G8 the seeded 12 app opens + this very load\u2019s count');
    s.eq(sig && sig.errors && sig.errors.length, 3, 'G9 the recent errors came back');
    const slot = doc.getElementById('dmSlot');
    s.check(slot.textContent.includes('Señales de la taberna'), 'G10 the Señales block renders for the owner');
    s.check(slot.textContent.includes('Aperturas de la app'), 'G11 the counter labels render');
    s.check(slot.textContent.includes('segment failed to load: la-torre-capitulo-01.mp3'), 'G12 an error excerpt renders');
    s.check(slot.textContent.includes('Capítulos escuchados'), 'G13 the per-book line renders');
    h.dom.window.close();
  }

  /* ---------- Boot 5: ?errtest=1 — exactly one synthetic report ---------- */
  {
    const h = await boot({ urlSuffix: '?errtest=1', firebaseFactory: sigFakeFactory() });
    const { win } = h;
    await h.tick(400);
    const selftests = errAdds(h).filter(e => e.data && e.data.kind === 'selftest');
    s.eq(selftests.length, 1, 'H1 ?errtest=1 fires exactly one synthetic report');
    s.check(selftests.length && /Synthetic beacon test/.test(selftests[0].data.msg), 'H2 the synthetic report names itself');
    s.eq(win.__p35Test.beacon.state().sent >= 1, true, 'H3 the self-test spent beacon budget like any report');
    h.dom.window.close();
  }

  /* ---------- I: statics ---------- */
  {
    const src = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    s.check(rules.includes('match /errors/{doc}'), 'I1 the rules carry the errors collection');
    s.check(rules.includes('match /stats/{doc}'), 'I2 the rules carry the stats collection');
    s.check((rules.match(/match \/errors\/\{doc\} \{[\s\S]*?allow create: if request\.auth != null;/m) || []).length > 0, 'I3 errors are create-only for signed-in visitors');
    s.check(/PARTY-SCALE TRUST/.test(rules) && /ADVISORY/.test(rules), 'I4 the stats rule states its party-scale trust plainly');
    const man = fs.readFileSync(path.join(SITE, 'manifest.webmanifest'), 'utf8');
    s.check(!/drive\.google/.test(man), 'I5 the manifest no longer hot-links Drive');
    s.check(man.includes('"src":"img/icon-512.jpg"') && man.includes('"sizes":"192x192"') && man.includes('"sizes":"512x512"'), 'I6 the manifest icons are same-origin, 192 + 512');
    s.check(!/drive\.google\.com\/thumbnail/.test(src), 'I7 the page\u2019s favicon and touch icon left Drive too');
    s.check(src.includes('<link rel="icon" href="img/icon-512.jpg">'), 'I8 the favicon is the house icon');
    s.check(fs.existsSync(path.join(SITE, 'img', 'icon-512.jpg')), 'I9 the icon file exists in the repo');
    s.check(src.includes("collection('errors')") && src.includes("collection('stats')"), 'I10 the page writes both collections');
    s.check(src.includes('errtest=1'), 'I11 the self-test trigger ships in the page');
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
