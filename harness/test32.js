'use strict';
/* Phase 32 suite — the DM's Corner changes its key: from a PIN
   hashed to one device's anonymous uid, to an ACCOUNT claim in
   config/dm {uid, email, claimedAt}, with in-corner transfer
   and release. Groups: A the anonymous wall (explanation, no
   claim, no data) · B claim by a signed-in account + the corner
   opens · C transfer (bad email refused, offer, non-matching
   account sees nothing, matching account accepts, old owner is
   out) · D release → claimable again · E the anonymous-era
   claim is superseded · F a denied write surfaces honestly and
   fakes nothing · G statics (PIN gone, rules carry the model). */
const fs = require('fs');
const path = require('path');
const { boot, suite } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */

const VICTOR = { uid: 'victor-uid', isAnonymous: false, displayName: 'Victor Hinojosa', email: 'pohidie14@gmail.com', photoURL: null };
const OTHER = { uid: 'other-uid', isAnonymous: false, displayName: 'Otra Cuenta', email: 'otra@example.com', photoURL: null };
const HEIR = { uid: 'heir-uid', isAnonymous: false, displayName: 'La Sucesora', email: 'sucesora@example.com', photoURL: null };
const GRADES = [
  { bookId: 'la-torre-que-quiso-celebrar', character: 'groto', axes: { pacing: 9, improv: 8, agency: 9, npcs: 8, desc: 9, mech: 7, emo: 10, table: 8 }, comment: 'Gran noche', ts: 1767100000000 },
  { bookId: 'la-torre-que-quiso-celebrar', character: 'arlet', axes: { pacing: 7, improv: 8, agency: 8, npcs: 9, desc: 8, mech: 6, emo: 9, table: 8 }, comment: '', ts: 1767000000000 },
];

/* A stateful fake Firestore + a switchable auth user — the
   generic harness fake resolves every read empty and can only
   ever be the anonymous visitor, which is exactly the world
   this phase abolishes. Writes land in a real store the suite
   can inspect; config/dm writes can be made to fail, to prove
   the corner never fakes a success. */
function dmFakeFactory(opts) {
  opts = opts || {};
  return function (log) {
    const store = new Map();
    if (opts.seedCfg) store.set('config/dm', JSON.parse(JSON.stringify(opts.seedCfg)));
    const cbs = [];
    let currentUser = { uid: 'anon-uid-1', isAnonymous: true, displayName: null, email: null, photoURL: null };
    const failCfg = () => !!opts.failConfigWrites;
    class DocRef {
      constructor(p) { this.path = p; this.id = p.split('/').pop(); }
      collection(name) { return new CollRef(this.path + '/' + name); }
      get() {
        log.push({ op: 'get', path: this.path });
        const d = store.get(this.path);
        return Promise.resolve({ exists: d !== undefined, id: this.id, data: () => (d === undefined ? undefined : JSON.parse(JSON.stringify(d))) });
      }
      set(data) {
        log.push({ op: 'set', path: this.path, data });
        if (this.path === 'config/dm' && failCfg()) return Promise.reject(new Error('permission-denied'));
        store.set(this.path, JSON.parse(JSON.stringify(data)));
        return Promise.resolve();
      }
      update(data) {
        log.push({ op: 'update', path: this.path, data });
        store.set(this.path, Object.assign({}, store.get(this.path) || {}, JSON.parse(JSON.stringify(data))));
        return Promise.resolve();
      }
      delete() {
        log.push({ op: 'delete', path: this.path });
        if (this.path === 'config/dm' && failCfg()) return Promise.reject(new Error('permission-denied'));
        store.delete(this.path);
        return Promise.resolve();
      }
      onSnapshot() { return () => {}; }
    }
    class CollRef {
      constructor(p) { this.path = p; }
      doc(id) { return new DocRef(this.path + '/' + (id || ('auto' + Math.random().toString(36).slice(2, 9)))); }
      add(data) { log.push({ op: 'add', path: this.path, data }); return Promise.resolve({ id: 'newdoc' }); }
      where() { return this; } orderBy() { return this; } limit() { return this; }
      get() {
        log.push({ op: 'get', path: this.path });
        const docs = this.path === 'grades'
          ? GRADES.slice().sort((a, b) => b.ts - a.ts).map(g => ({ id: 'g' + g.ts, data: () => JSON.parse(JSON.stringify(g)) }))
          : [];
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
        store,
        setUser(u) { currentUser = u; authTarget.currentUser = u; cbs.slice().forEach(cb => cb(u)); },
      },
    };
  };
}

async function openComunidad(h) {
  h.win.goTab('comunidad');
  await h.tick(200);
  return h.doc.getElementById('dmSlot');
}
const gradesReads = (h) => h.fbLog.filter(e => e.op === 'get' && e.path === 'grades').length;

(async () => {
  const s = suite('test32');

  /* ---------- Boots 1: wall → claim → transfer → release ---------- */
  {
    const h = await boot({ storage: { identity: 'dm' }, firebaseFactory: dmFakeFactory() });
    const { win, doc } = h;
    const T = win.__p32Test, ctl = h.firebaseFake.__control;
    s.check(!!T, 'A0 __p32Test hooks present');

    /* A — anonymous: the explanation, and nothing behind it */
    let slot = await openComunidad(h);
    s.check(!!slot, 'A1 the DM slot exists for the DM identity');
    s.check(slot.textContent.includes('se abre con una cuenta'), 'A2 anonymous sees the account explanation (ES)');
    s.check(!doc.getElementById('dmClaim'), 'A3 anonymous is offered NO claim');
    s.check(!slot.textContent.includes('Calificaciones de la mesa'), 'A4 no inbox content for anonymous');
    s.eq(gradesReads(h), 0, 'A5 no grades read while anonymous');
    s.check(!doc.querySelector('#dmPin, #dmPin1, #dmPin2, input[type="password"]'), 'A6 no PIN field exists anywhere');

    /* B — a signed-in account claims; the corner opens */
    ctl.setUser(VICTOR);
    slot = await openComunidad(h);
    s.check(!!doc.getElementById('dmClaim'), 'B1 signed-in + unclaimed → the claim is offered');
    s.eq(gradesReads(h), 0, 'B2 still no grades read before the claim');
    doc.getElementById('dmClaim').click();
    await h.tick(150);
    const cfg = ctl.store.get('config/dm');
    s.check(!!cfg, 'B3 the claim wrote config/dm');
    s.eq(cfg && cfg.uid, 'victor-uid', 'B4 the claim carries the account uid');
    s.eq(cfg && cfg.email, 'pohidie14@gmail.com', 'B5 the claim carries the account email');
    s.check(cfg && typeof cfg.claimedAt === 'number', 'B6 the claim carries claimedAt');
    s.eq(cfg && Object.keys(cfg).sort().join(','), 'claimedAt,email,uid', 'B7 the claim is exactly {uid, email, claimedAt} — no hash, no PIN');
    s.eq(T.dm.state().open, true, 'B8 the corner opens for its owner');
    s.check(gradesReads(h) > 0, 'B9 the inbox is fetched once the owner is in');
    slot = doc.getElementById('dmSlot');
    s.check(slot.textContent.includes('Calificaciones de la mesa') && slot.textContent.includes('Groto'), 'B10 the inbox renders the seeded grades');
    s.check(slot.textContent.includes('pohidie14@gmail.com'), 'B11 the role section names the owning account');
    s.check(!!doc.getElementById('dmTransferMail') && !!doc.getElementById('dmTransferBtn'), 'B12 the transfer form is the owner\u2019s');
    s.check(!!doc.getElementById('dmReleaseArm'), 'B13 release is offered to the owner');

    /* C — transfer: refused, offered, invisible to others, accepted */
    doc.getElementById('dmTransferMail').value = 'no-es-correo';
    doc.getElementById('dmTransferBtn').click();
    await h.tick(60);
    s.check(T.dm.state().transferMsg.includes('no parece válido'), 'C1 a malformed email is refused in house words');
    s.check(!ctl.store.get('config/dm').transferTo, 'C2 nothing was written for the bad email');
    doc.getElementById('dmTransferMail').value = 'sucesora@example.com';
    doc.getElementById('dmTransferBtn').click();
    await h.tick(120);
    s.eq(ctl.store.get('config/dm').transferTo, 'sucesora@example.com', 'C3 the offer is written to config/dm');
    slot = doc.getElementById('dmSlot');
    s.check(slot.textContent.includes('Transferencia ofrecida a sucesora@example.com'), 'C4 the owner sees the pending offer');
    s.check(!!doc.getElementById('dmTransferCancel'), 'C5 the owner can cancel the offer');
    doc.getElementById('dmTransferCancel').click();
    await h.tick(120);
    s.check(!ctl.store.get('config/dm').transferTo, 'C6 cancel clears the offer');
    doc.getElementById('dmTransferMail').value = 'sucesora@example.com';
    doc.getElementById('dmTransferBtn').click();
    await h.tick(120);
    s.eq(ctl.store.get('config/dm').transferTo, 'sucesora@example.com', 'C7 the offer is written again');

    const readsBefore = gradesReads(h);
    ctl.setUser(OTHER);
    slot = await openComunidad(h);
    s.check(slot.textContent.includes('pertenece a otra cuenta'), 'C8 a different account is told the corner is not theirs');
    s.check(!doc.getElementById('dmAccept'), 'C9 a non-matching account sees NO accept offer');
    s.check(!doc.getElementById('dmClaim'), 'C10 a different account is offered NO claim');
    s.eq(gradesReads(h), readsBefore, 'C11 no grades read for the other account');

    ctl.setUser(HEIR);
    slot = await openComunidad(h);
    s.check(!!doc.getElementById('dmAccept'), 'C12 the named account sees the accept offer');
    s.check(slot.textContent.includes('te ofrece el rol de DM'), 'C13 the offer names what it is');
    doc.getElementById('dmAccept').click();
    await h.tick(150);
    const cfg2 = ctl.store.get('config/dm');
    s.eq(cfg2 && cfg2.uid, 'heir-uid', 'C14 accepting installs the new owner uid');
    s.eq(cfg2 && cfg2.email, 'sucesora@example.com', 'C15 accepting installs the new owner email');
    s.check(cfg2 && !('transferTo' in cfg2), 'C16 the offer is spent by the accept');
    s.eq(T.dm.state().open, true, 'C17 the corner opens for the new owner');

    ctl.setUser(VICTOR);
    slot = await openComunidad(h);
    s.check(slot.textContent.includes('pertenece a otra cuenta'), 'C18 the previous owner is now the other account');
    s.check(!doc.getElementById('dmAccept'), 'C19 and holds no path back in');

    /* D — release: the corner returns to claimable */
    ctl.setUser(HEIR);
    slot = await openComunidad(h);
    if (doc.getElementById('dmOpen')) doc.getElementById('dmOpen').click();
    await h.tick(150);
    s.check(!!doc.getElementById('dmReleaseArm'), 'D1 the new owner holds the release');
    doc.getElementById('dmReleaseArm').click();
    await h.tick(60);
    s.check(!!doc.getElementById('dmReleaseYes'), 'D2 release asks for a confirmation first');
    s.check(ctl.store.has('config/dm'), 'D3 nothing is released before the confirm');
    doc.getElementById('dmReleaseYes').click();
    await h.tick(150);
    s.check(!ctl.store.has('config/dm'), 'D4 the confirm deletes the claim');
    s.check(!!doc.getElementById('dmClaim'), 'D5 the corner is claimable again at once');
    h.dom.window.close();
  }

  /* ---------- Boot 2: the anonymous-era claim is superseded ---------- */
  {
    const legacy = { pinHash: 'deadbeef', uid: 'anon-uid-1', claimedAt: 1766000000000 };
    const h = await boot({ storage: { identity: 'dm' }, firebaseFactory: dmFakeFactory({ seedCfg: legacy }) });
    const { win, doc } = h;
    const ctl = h.firebaseFake.__control;
    let slot = await openComunidad(h);
    s.check(slot.textContent.includes('se abre con una cuenta'), 'E1 anonymous still gets the explanation over a legacy claim');
    ctl.setUser(VICTOR);
    slot = await openComunidad(h);
    s.check(!!doc.getElementById('dmClaim'), 'E2 a legacy claim does NOT lock the account out — the claim is offered');
    s.check(!slot.textContent.includes('pertenece a otra cuenta'), 'E3 and it is not mistaken for another account\u2019s corner');
    doc.getElementById('dmClaim').click();
    await h.tick(150);
    const cfg = ctl.store.get('config/dm');
    s.eq(cfg && cfg.uid, 'victor-uid', 'E4 the new claim supersedes the legacy doc');
    s.check(cfg && !('pinHash' in cfg), 'E5 the hash is gone from the doc');
    h.dom.window.close();
  }

  /* ---------- Boot 3: a denied write fakes nothing ---------- */
  {
    const h = await boot({ storage: { identity: 'dm' }, firebaseFactory: dmFakeFactory({ failConfigWrites: true }) });
    const { win, doc } = h;
    const T = win.__p32Test, ctl = h.firebaseFake.__control;
    ctl.setUser(VICTOR);
    await openComunidad(h);
    s.check(!!doc.getElementById('dmClaim'), 'F1 the claim is offered');
    doc.getElementById('dmClaim').click();
    await h.tick(150);
    s.check(!ctl.store.has('config/dm'), 'F2 the denied write stored nothing');
    s.eq(T.dm.state().open, false, 'F3 the corner does NOT pretend to open');
    s.check(doc.getElementById('dmSlot').textContent.includes('No se pudo guardar'), 'F4 the failure surfaces in house words');
    s.check(!!doc.getElementById('dmClaim'), 'F5 the claim is offered again for a retry');
    h.dom.window.close();
  }

  /* ---------- G: statics ---------- */
  {
    const src = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
    s.check(!/dmPin|dmHash|dmEnterPin|dmWrongPin/.test(src), 'G1 no PIN code paths remain in index.html');
    s.check(!/dmClaim\(/.test(src), 'G2 the old FB.dmClaim is gone');
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    s.check(rules.includes('match /config/dm'), 'G3 the rules still carry config/dm');
    s.check(rules.includes("sign_in_provider != 'anonymous'"), 'G4 the rules bind claims to full accounts');
    s.check(rules.includes('resource.data.transferTo == request.auth.token.email'), 'G5 the rules carry the transfer-accept branch');
    s.check(/allow delete: if request\.auth != null\s*&& resource\.data\.uid == request\.auth\.uid/.test(rules), 'G6 the rules let the owner release (delete)');
    s.check(!/pinHash/.test(rules), 'G7 the rules no longer speak of the hash');
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    s.check(Number.isInteger(vj.shell) && vj.shell > 0, 'G8 version.json carries the shell number (v' + vj.shell + ')');
    s.check(new RegExp('const SHELL_VERSION=' + vj.shell + ';').test(src), 'G9 SHELL_VERSION matches version.json');
    const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
    s.check(sw.includes('liga-biblioteca-v' + vj.shell), 'G10 the SW cache matches version.json');
    const camp = JSON.parse(fs.readFileSync(path.join(SITE, 'campaign.json'), 'utf8'));
    s.eq(camp.changelog[0].v, vj.shell, 'G11 the changelog head matches the shell');
    s.check(Array.isArray(camp.changelog[0].notes.es) && Array.isArray(camp.changelog[0].notes.en)
      && camp.changelog[0].notes.es.length > 0 && camp.changelog[0].notes.en.length > 0
      && camp.changelog[0].notes.es.every(n => typeof n === 'string' && n.length > 20)
      && camp.changelog[0].notes.en.every(n => typeof n === 'string' && n.length > 20),
      'G12 the head entry carries real notes in both languages (structure pinned, wording never)')
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
