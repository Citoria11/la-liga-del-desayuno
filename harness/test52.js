'use strict';
/* Phase 52 suite — the elegant sign-in (Victor, 2026-12-31:
   Google still failed in the installed app, and the email link
   opened in the browser, defeating the download). Root cause:
   the installed PWA is a separate storage room — popup/redirect
   handshakes and email links all complete OUTSIDE it. The fix:
   (1) GOOGLE BY TOKEN (GIS) as the primary door — Google's own
   button inside the page, its ID token exchanged in-context
   via signInWithCredential, the session minted in the app;
   the Phase 51 popup→redirect chain is the fallback, the
   webview escape card untouched; (2) the email link COMPLETED
   IN-APP — paste the link (or its bare code) into the sent
   state and signInWithEmailLink finishes where the player
   stands; the click path is byte-for-byte the Phase 21 one;
   (3) a DIAGNOSTICS LINE naming the last attempt (method +
   outcome, no PII, local only); (4) SPLIT STEP 1 — the sign-in
   module lives in docs/authx.js (precached, version-stamped),
   reached through signInMethodsSafe so a missing module is
   the honest "connecting" state, never a dead button.
   Groups: V trio + split statics · X extraction integrity ·
   G the GIS door · W webview: no GIS · P paste-to-complete ·
   D the diagnostics line. The fake is the Phase 35 stateful
   mould plus the two token seams (GoogleAuthProvider.credential
   and signInWithCredential, both logged), with a switchable
   credential rejection for the fallback proof. GIS itself is
   stubbed at window.google — jsdom cannot load Google's script,
   which is also exactly the GIS-unavailable case. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const CAMP = JSON.parse(readRepo('campaign.json').toString('utf8'));
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const GIS_ID = '416060125869-iko4d0vk6uge589qmmpu219340qnj17l.apps.googleusercontent.com';
const UA_WA = 'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36 WhatsApp/2.24.25.78';

function authFakeFactory(ctl) {
  return function (log) {
    const store = new Map();
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const cbs = [];
    const anonUser = { uid: 'anon-uid-1', isAnonymous: true, displayName: null, email: null, photoURL: null };
    const googleUser = { uid: 'google-uid-1', isAnonymous: false, displayName: 'Jugadora Ejemplo', email: 'jugadora@example.com', photoURL: null };
    let currentUser = anonUser;
    const setUser = (u) => { currentUser = u; cbs.forEach(cb => setTimeout(() => cb(currentUser), 0)); };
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
      add(data) { log.push({ op: 'add', path: this.path, data }); return Promise.resolve({ id: 'newdoc' }); }
      where() { return this; } orderBy() { return this; } limit() { return this; }
      get() {
        log.push({ op: 'get', path: this.path });
        let docs = [];
        if (this.path === 'stats') {
          docs = [...store.keys()].filter(k => k.indexOf('stats/') === 0)
            .map(k => ({ id: k.slice(6), data: () => clone(store.get(k)) }));
        }
        return Promise.resolve({ docs, empty: !docs.length, size: docs.length, forEach(cb) { docs.forEach(cb); } });
      }
      onSnapshot() { return () => {}; }
    }
    const db = { collection: (n) => new CollRef(n) };
    const authTarget = {
      get currentUser() { return currentUser; },
      onAuthStateChanged(cb) { cbs.push(cb); setTimeout(() => cb(currentUser), 0); return () => {}; },
      signInAnonymously() { return Promise.resolve({ user: currentUser }); },
      signOut() { return Promise.resolve(); },
      isSignInWithEmailLink() { return false; },
      getRedirectResult() { return Promise.resolve(null); },
      sendSignInLinkToEmail() { return Promise.resolve(); },
      signInWithEmailLink(email, url) { log.push({ op: 'signInWithEmailLink', email, url }); setUser(googleUser); return Promise.resolve({ user: googleUser }); },
      signInWithPopup() { log.push({ op: 'signInWithPopup' }); return Promise.resolve({ user: currentUser }); },
      signInWithRedirect() { log.push({ op: 'signInWithRedirect' }); return Promise.resolve(); },
      signInWithCredential(cred) {
        log.push({ op: 'signInWithCredential', cred });
        if (ctl && ctl.rejectCred) return Promise.reject({ code: 'auth/invalid-credential' });
        setUser(googleUser);
        return Promise.resolve({ user: googleUser });
      },
    };
    const auth = new Proxy(authTarget, {
      get(t, k) { if (k in t) return t[k]; if (k === 'then') return undefined; return () => Promise.resolve(undefined); },
    });
    function authFn() { return auth; }
    authFn.GoogleAuthProvider = class { addScope() {} };
    authFn.GoogleAuthProvider.credential = (token) => { log.push({ op: 'credential', token }); return { providerId: 'google.com', token }; };
    authFn.EmailAuthProvider = { PROVIDER_ID: 'password' };
    const firestoreFn = () => db;
    firestoreFn.FieldValue = { serverTimestamp: () => 'TS', increment: (n) => ({ __inc: n }), arrayUnion: (x) => ({ __union: x }), arrayRemove: (x) => ({ __remove: x }) };
    return { initializeApp: () => ({}), auth: authFn, firestore: firestoreFn };
  };
}
function gisStub() {
  const log = { init: [], render: [] };
  const google = { accounts: { id: {
    initialize(cfg) { log.init.push(cfg); },
    renderButton(el, opts) { log.render.push({ id: el && el.id, opts }); if (el) el.innerHTML = '<button type="button" class="gisbtn">Google</button>'; },
  } } };
  return { google, log };
}
function setUA(win, ua) { Object.defineProperty(win.navigator, 'userAgent', { value: ua, configurable: true }); }

(async () => {
  const s = suite('test52');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');
  const authx = readRepo('authx.js').toString('utf8');

  /* ---------- V: the trio (now four faces), the split statics ---------- */
  {
    s.check(html.includes('const SHELL_VERSION=' + SHELL + ';'), 'V1 index.html SHELL_VERSION agrees with version.json (' + SHELL + ')');
    s.check(sw.includes("const CACHE = 'liga-biblioteca-v" + SHELL + "';"), 'V2 sw.js CACHE agrees with version.json');
    s.check(authx.includes('const AUTHX_SHELL=' + SHELL + ';'), 'V3 authx.js AUTHX_SHELL agrees with version.json — the split file is a stamped face');
    const head = (CAMP.changelog || [])[0] || {};
    s.eq(head.v, SHELL, 'V4 the changelog head is this shell');
    const es = (head.notes && head.notes.es) || [], en = (head.notes && head.notes.en) || [];
    s.check(es.length > 0 && es.length === en.length, 'V5 the entry speaks both languages, note for note');
    s.check(html.includes('<script src="authx.js" defer></script>'), 'V6 index.html loads the module deferred');
    const coreMatch = /const CORE = \[([^\]]*)\];/.exec(sw);
    const core = coreMatch ? [...coreMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
    s.check(core.includes('authx.js'), 'V7 the module is in the worker precache (CORE)');
    s.check(authx.includes(GIS_ID), 'V8 the module carries the exact GIS web client ID');
    s.check(authx.includes('signInWithCredential'), 'V9 the token exchange is in the module');
    s.check(authx.includes('function mailPasteParse') && authx.includes('Object.assign(FB'), 'V10 the paste parser and the FB attachment are in the module');
    s.check(!html.includes('sendMailLink(email){'), 'V11 the mail methods LEFT index.html (the split is real, not a copy)');
    s.check(html.includes('function signInMethodsSafe') && html.includes('function authLastHTML') && html.includes('window.__p52Test'),
      'V12 index.html keeps the safe wrapper, the diagnostics line and the hooks');
  }

  /* ---------- X: extraction integrity, live ---------- */
  const h = await boot({ firebaseFactory: authFakeFactory({}) });
  const T = h.win.__p52Test, T19 = h.win.__p19Test, T21 = h.win.__p21Test;
  await h.until(() => T19.auth.state().uid, 8000).catch(() => {});
  await h.tick(80);
  h.win.goTab('comunidad');
  await h.tick(80);
  {
    s.eq(T.authx.ready(), true, 'X1 the module loaded before any sign-in surface was used (authxReady)');
    s.eq(T.authx.shell(), SHELL, 'X2 the live module reports this shell');
    s.check(!!h.doc.querySelector('#acctSlot #acctGis') && !!h.doc.querySelector('#acctSlot #acctGoogle'),
      'X3 both surfaces\' pieces bind after load: the GIS slot and the house button are in the live strip');
    s.check(typeof h.win.eval('FB.sendMailLink') === 'function' && typeof h.win.eval('FB.finishMailLink') === 'function',
      'X4 the mail methods are attached to FB');
  }

  /* ---------- G: the GIS door ---------- */
  {
    s.eq(T.gis.id(), GIS_ID, 'G1 the GIS door is initialized with the exact web client ID');
    const loaded = await new Promise(res => T.gis.load(ok => res(ok)));
    s.eq(loaded, false, 'G2 with Google\u2019s script unreachable (jsdom), the loader reports failure — no throw, no dead end');
    s.eq(T.gis.state(), 'failed', 'G3 the loader state reads failed');
    const hb = h.doc.querySelector('#acctSlot #acctGoogle');
    s.check(!!hb && hb.style.display !== 'none', 'G4 the house button stands visible as the fallback');

    const stub = gisStub();
    h.win.google = stub.google;
    T19.acct.render();
    await h.tick(60);
    s.eq(stub.log.init.length, 1, 'G5 GIS initializes once the script is at hand');
    s.eq(stub.log.init[0].client_id, GIS_ID, 'G6 initialize carries the exact client ID');
    s.check(typeof stub.log.init[0].callback === 'function', 'G7 initialize carries the credential callback');
    s.check(stub.log.render.some(r => r.id === 'acctGis'), 'G8 Google\u2019s button renders into the account slot');
    s.eq(h.doc.querySelector('#acctSlot #acctGoogle').style.display, 'none', 'G9 the house button steps aside once Google\u2019s button is in');

    stub.log.init[0].callback({ credential: 'tok-abc-123' });
    await h.tick(80);
    const credOp = h.fbLog.find(e => e.op === 'credential');
    s.check(!!credOp && credOp.token === 'tok-abc-123', 'G10 the ID token becomes a Firebase credential (GoogleAuthProvider.credential)');
    const sicOp = h.fbLog.find(e => e.op === 'signInWithCredential');
    s.check(!!sicOp && sicOp.cred && sicOp.cred.token === 'tok-abc-123', 'G11 signInWithCredential receives that credential — the session is minted in-page');
    s.eq(T19.auth.state().isGoogle, true, 'G12 the app lands signed in, no navigation');
    const last = T.diag.last();
    s.check(!!last && last.m === 'token' && last.ok === true, 'G13 the diagnostics line records the token door\u2019s success');
    s.check(T.diag.html().includes('Google (token) · ok'), 'G14 the line reads "Google (token) · ok"');
  }

  /* ---------- G2: a rejected credential hands over to the chain ---------- */
  {
    const h2 = await boot({ firebaseFactory: authFakeFactory({ rejectCred: true }) });
    const T2 = h2.win.__p52Test, T219 = h2.win.__p19Test;
    await h2.until(() => T219.auth.state().uid, 8000).catch(() => {});
    await h2.tick(60);
    h2.win.goTab('comunidad');
    await h2.tick(60);
    const stub2 = gisStub();
    h2.win.google = stub2.google;
    T219.acct.render();
    await h2.tick(60);
    stub2.log.init[0].callback({ credential: 'tok-bad' });
    await h2.tick(100);
    s.check(h2.fbLog.some(e => e.op === 'signInWithCredential'), 'G15 the token exchange was attempted');
    s.check(h2.fbLog.some(e => e.op === 'signInWithPopup'), 'G16 a rejected credential engages the Phase 51 popup→redirect chain, unchanged');
    s.eq(T219.auth.state().isGoogle, false, 'G17 the chain\u2019s popup resolving as the visitor leaves the state honest (not signed in)');
  }

  /* ---------- W: in a webview, GIS is never mounted ---------- */
  {
    const h3 = await boot({ firebaseFactory: authFakeFactory({}) });
    const T3 = h3.win.__p52Test, T319 = h3.win.__p19Test, T351 = h3.win.__p51Test;
    await h3.until(() => T319.auth.state().uid, 8000).catch(() => {});
    await h3.tick(60);
    h3.win.goTab('comunidad');
    await h3.tick(60);
    setUA(h3.win, UA_WA);
    const stub3 = gisStub();
    h3.win.google = stub3.google;
    const m = T351.methods('acct');
    s.check(m.includes('wvcard') && !m.includes('acctGis') && !m.includes('id="acctGoogle"'),
      'W1 a webview gets the escape card — no GIS slot, no Google button');
    T319.acct.render();
    await h3.tick(60);
    T3.gis.mount('acct');
    s.eq(stub3.log.init.length, 0, 'W2 GIS never initializes inside a webview, even with the script at hand');
    s.check(!!h3.doc.querySelector('#acctSlot .wvcard'), 'W3 the escape card is what the live strip shows');
  }

  /* ---------- P: paste-to-complete ---------- */
  {
    const h4 = await boot({ firebaseFactory: authFakeFactory({}) });
    const T4 = h4.win.__p52Test, T419 = h4.win.__p19Test, T421 = h4.win.__p21Test, T451 = h4.win.__p51Test;
    await h4.until(() => T419.auth.state().uid, 8000).catch(() => {});
    await h4.tick(60);
    h4.win.goTab('comunidad');
    await h4.tick(60);

    const full = 'https://citoria11.github.io/la-liga-del-desayuno/?mode=signIn&oobCode=CODE123456789&apiKey=AIzaSyFake&lang=es';
    const pFull = T4.paste.parse(full);
    s.check(!!pFull && pFull.includes('mode=signIn') && pFull.includes('oobCode=CODE123456789'), 'P1 the full Firebase link parses to a synthetic sign-in URL carrying its code');
    const extra = 'https://la-liga-del-desayuno.firebaseapp.com/__/auth/action?mode=signIn&apiKey=X&oobCode=ZZZ999888777&continueUrl=https%3A%2F%2Fexample.com';
    const pExtra = T4.paste.parse(extra);
    s.check(!!pExtra && pExtra.includes('oobCode=ZZZ999888777'), 'P2 a link with extra parameters still yields its code');
    const pBare = T4.paste.parse('AbC_123-xyzLongCode99');
    s.check(!!pBare && pBare.includes('oobCode=AbC_123-xyzLongCode99'), 'P3 a bare code is accepted');
    s.eq(T4.paste.parse('hola que tal'), null, 'P4 prose is not a link');
    s.eq(T4.paste.parse(''), null, 'P5 an empty paste is not a link');
    s.eq(T4.paste.parse('https://example.com/?foo=bar'), null, 'P6 a link without a code is not a sign-in link');
    s.eq(T4.paste.parse('mailto:someone@example.com'), null, 'P7 an address is not a link');

    /* The corner surface binds too, with GIS at hand. (Checked
       BEFORE the mail send: once a link is on its way the corner
       gate mirrors the sent state instead — Phase 21's design.) */
    const stub4 = gisStub();
    h4.win.google = stub4.google;
    const charId = (CAMP.characters || [])[0].id;
    T419.cn.pick(charId);
    await h4.tick(60);
    s.check(!!h4.doc.querySelector('#cnSlot #cnGis'), 'P10 the corner gate binds after load: its GIS slot is in the DOM');
    s.check(stub4.log.render.some(r => r.id === 'cnGis'), 'P11 Google\u2019s button mounts on the corner surface too');

    T421.mail.send('jugadora@example.com');
    await h4.tick(60);
    s.eq(T421.mail.state().sentTo, 'jugadora@example.com', 'P8 the link is sent (the Phase 21 state, unchanged)');
    s.check(!!h4.doc.querySelector('#acctSlot #mailPaste') && !!h4.doc.querySelector('#acctSlot #mailPasteGo'),
      'P9 the sent state carries the paste field and its button');

    const pasteInp = h4.doc.querySelector('#acctSlot #mailPaste');
    pasteInp.value = 'https://citoria11.github.io/la-liga-del-desayuno/?mode=signIn&oobCode=PASTECODE123&apiKey=AIzaSyFake';
    h4.doc.querySelector('#acctSlot #mailPasteGo').click();
    await h4.tick(80);
    const sil = h4.fbLog.find(e => e.op === 'signInWithEmailLink');
    s.check(!!sil && sil.email === 'jugadora@example.com', 'P12 the paste completes with the stored address');
    s.check(!!sil && sil.url.includes('oobCode=PASTECODE123') && sil.url !== h4.win.location.href,
      'P13 …against the synthetic URL — the session is minted in THIS app, not in a browser');
    const last4 = T4.diag.last();
    s.check(!!last4 && last4.m === 'mail' && last4.ok === true, 'P14 the diagnostics line records the mail door\u2019s success');

    /* A bad paste: friendly error, nothing breaks, the state survives. */
    const h5 = await boot({ firebaseFactory: authFakeFactory({}) });
    const T5 = h5.win.__p52Test, T519 = h5.win.__p19Test, T521 = h5.win.__p21Test, T551 = h5.win.__p51Test;
    await h5.until(() => T519.auth.state().uid, 8000).catch(() => {});
    await h5.tick(60);
    h5.win.goTab('comunidad');
    await h5.tick(60);
    T521.mail.send('jugadora@example.com');
    await h5.tick(60);
    T5.paste.finish('esto no es un enlace');
    await h5.tick(40);
    const err5 = T521.mail.state().err;
    s.check(!!err5 && err5.code === 'auth/invalid-paste' && err5.method === 'mailpaste', 'P15 a bad paste lands as its own failure (auth/invalid-paste, mailpaste)');
    s.check(T551.msg('auth/invalid-paste', 'mailpaste').includes('no parece un enlace'), 'P16 the bad paste gets its own plain sentence');
    const errBox5 = h5.doc.querySelector('#acctSlot .aerr');
    s.check(!!errBox5 && errBox5.textContent.includes('no parece un enlace'), 'P17 the rendered error speaks it');
    s.eq(T521.mail.state().sentTo, 'jugadora@example.com', 'P18 the sent state survives a bad paste — the emailed link still works the old way');

    /* The click path, byte-for-byte the Phase 21 completion. */
    T521.mail.finish('jugadora@example.com');
    await h5.tick(60);
    const sil5 = h5.fbLog.find(e => e.op === 'signInWithEmailLink');
    s.check(!!sil5 && sil5.url === h5.win.location.href, 'P19 the clicked-link completion still passes the page URL itself to signInWithEmailLink');
  }

  /* ---------- D: the diagnostics line ---------- */
  {
    const h6 = await boot({ firebaseFactory: authFakeFactory({}) });
    const T6 = h6.win.__p52Test, T619 = h6.win.__p19Test;
    await h6.until(() => T619.auth.state().uid, 8000).catch(() => {});
    await h6.tick(60);
    h6.win.goTab('comunidad');
    await h6.tick(60);
    s.eq(T6.diag.html(), '', 'D1 no attempts yet: the line does not exist');
    s.eq(T6.diag.last(), null, 'D2 …and nothing is stored');
    T6.diag.note('popup', false, 'auth/popup-blocked');
    s.check(T6.diag.html().includes('Último intento: Google (ventana) · auth/popup-blocked'), 'D3 a failure reads method + code, in the player\u2019s language');
    let stored = null;
    try { stored = JSON.parse(h6.win.localStorage.getItem('liga-auth-last')); } catch (e) {}
    s.check(!!stored && stored.m === 'popup' && stored.ok === false && stored.code === 'auth/popup-blocked',
      'D4 the record persists locally (it must survive the reloads the old handshakes died on)');
    s.check(!/@|uid/.test(T6.diag.html()), 'D5 the line names a method and an outcome — never a person');
    T6.diag.note('token', true, null);
    s.check(T6.diag.html().includes('Google (token) · ok'), 'D6 a success reads method + ok');
    h6.win.setLang('en');
    s.check(T6.diag.html().includes('Last try: Google (token) · ok'), 'D7 the line speaks English too');
    h6.win.setLang('es');
    T619.acct.render();
    await h6.tick(40);
    const line = h6.doc.querySelector('#acctSlot .alast');
    s.check(!!line && line.textContent.includes('Último intento: Google (token) · ok'), 'D8 the line renders in the account panel, in small type');
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.log('test52 crashed: ' + (e && e.stack || e)); console.log('test52: 0 pass / 1 fail'); process.exit(1); });
