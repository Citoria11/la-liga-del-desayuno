'use strict';
/* Phase 51 suite — the Google sign-in, fixed (Victor, 2026-12-31:
   "it only works with the email link, and thats bothersome").
   Four parts: (1) POPUP FIRST in every real browser — redirect
   keeps first place only for the standalone app and true
   webviews (authPrefersRedirect shrinks to that core); (2) the
   WEBVIEW ESCAPE CARD where Google's button used to dead-end —
   a Chrome intent on Android, a copy-the-link row elsewhere,
   the email door badged right below; (3) FRIENDLY KNOWN-CODE
   COPY in authErrHTML, one plain sentence per known failure;
   (4) the AUTH FAILURE BEACON at the house's one counter seam
   (FB.stat): {method, code, door, webview?} as aggregate counts
   whose written doc is {count} and nothing else. The email
   door's behavior is pinned unchanged throughout.
   Groups: V trio + changelog + markers · S strategy matrix ·
   W the escape card · E code→copy · B the beacon · M mail pins.
   The fake is the Phase 35 stateful mould: a bare Proxy auth
   makes isSignInWithEmailLink() truthy (a Promise), which would
   strand the strip in the cross-device mail state — the mould
   answers it honestly, false. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const CAMP = JSON.parse(readRepo('campaign.json').toString('utf8'));
const SHELL = JSON.parse(readRepo('version.json').toString('utf8')).shell;
const PAGE = 'https://citoria11.github.io/la-liga-del-desayuno/';

function authFakeFactory() {
  return function (log) {
    const store = new Map();
    const clone = (o) => JSON.parse(JSON.stringify(o));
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
      currentUser,
      onAuthStateChanged(cb) { cbs.push(cb); setTimeout(() => cb(currentUser), 0); return () => {}; },
      signInAnonymously() { return Promise.resolve({ user: currentUser }); },
      signOut() { return Promise.resolve(); },
      isSignInWithEmailLink() { return false; },
      getRedirectResult() { return Promise.resolve(null); },
      sendSignInLinkToEmail() { return Promise.resolve(); },
      signInWithEmailLink() { return Promise.resolve({ user: currentUser }); },
      signInWithPopup() { return Promise.resolve({ user: currentUser }); },
      signInWithRedirect() { return Promise.resolve(); },
    };
    const auth = new Proxy(authTarget, {
      get(t, k) { if (k in t) return t[k]; if (k === 'then') return undefined; return () => Promise.resolve(undefined); },
    });
    function authFn() { return auth; }
    authFn.GoogleAuthProvider = class { addScope() {} };
    authFn.EmailAuthProvider = { PROVIDER_ID: 'password' };
    const firestoreFn = () => db;
    firestoreFn.FieldValue = { serverTimestamp: () => 'TS', increment: (n) => ({ __inc: n }), arrayUnion: (x) => ({ __union: x }), arrayRemove: (x) => ({ __remove: x }) };
    return { initializeApp: () => ({}), auth: authFn, firestore: firestoreFn };
  };
}

const UA = {
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
  whatsapp: 'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36 WhatsApp/2.24.25.78',
  whatsappPlain: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 WhatsApp/2.24.25.78',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 312.0.0.0 (iPhone15,2; iOS 17_2; en_US; en-US; scale=3.00; 1179x2556; 546087562)',
  fban: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 [FBAN/MessengerLite;FBAV/437.0.0.0.0;]',
  genericWv: 'Mozilla/5.0 (Linux; Android 12; SM-G991B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/110.0.5481.153 Mobile Safari/537.36',
  tiktok: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240705.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.6367.82 Mobile Safari/537.36 musical_ly_2023409030 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/32.4.3',
  messengerTok: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Messenger 437.0',
};
function setUA(win, ua) {
  Object.defineProperty(win.navigator, 'userAgent', { value: ua, configurable: true });
}
function setStandalone(win, on) {
  win.matchMedia = (q) => ({
    matches: on && /display-mode:\s*standalone/.test(q),
    media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  });
}
const statSets = (h, prefix) => h.fbLog.filter(e => e.op === 'set' && e.path.indexOf('stats/' + prefix) === 0);

(async () => {
  const s = suite('test51');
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
    for (const [mark, label] of [['function authWebview', 'webview detection'], ['function authStandalone', 'standalone detection'],
        ['function wvCardHTML', 'the escape card'], ['authFailBeacon', 'the failure beacon'], ['function authErrMsgFor', 'the code→copy mapping'],
        ['window.__p51Test', 'the test hooks'], ['acctWvChrome', 'the escape strings']]) {
      s.check(html.includes(mark), 'V6 the fix is in the file: ' + label);
    }
    s.check(!html.includes('if(/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;'),
      'V7 the Phase 20 all-mobile redirect-first rule is GONE');
    s.check(html.includes('if(authPrefersRedirect()) goRedirect(); else goPopup(false);'),
      'V8 the mutual-fallback dispatch in signInGoogle is untouched');
    s.check(html.includes("this.stat('authfail_'+method+'_'+slug);"), 'V9 failures are counted at the FB.stat seam');
  }

  const h = await boot({ firebaseFactory: authFakeFactory() });
  const T = h.win.__p51Test, T19 = h.win.__p19Test, T21 = h.win.__p21Test;
  await h.until(() => T19.auth.state().uid, 8000).catch(() => {});
  await h.tick(80);
  h.win.goTab('comunidad'); /* the account board is composed with this tab */
  await h.tick(80);

  /* ---------- S: the strategy matrix (UA × display-mode → first method) ---------- */
  {
    const cases = [
      ['desktop', UA.desktop, false, 'popup', false],
      ['androidChrome', UA.androidChrome, false, 'popup', false],
      ['iphoneSafari', UA.iphoneSafari, false, 'popup', false],
      ['androidChrome+standalone', UA.androidChrome, true, 'redirect', false],
      ['whatsapp', UA.whatsapp, false, 'redirect', true],
      ['whatsappPlain', UA.whatsappPlain, false, 'redirect', true],
      ['instagram', UA.instagram, false, 'redirect', true],
      ['fban', UA.fban, false, 'redirect', true],
      ['genericWv', UA.genericWv, false, 'redirect', true],
      ['tiktok', UA.tiktok, false, 'redirect', true],
      ['messengerTok', UA.messengerTok, false, 'redirect', true],
    ];
    for (const [name, ua, standalone, first, wv] of cases) {
      setUA(h.win, ua); setStandalone(h.win, standalone);
      const e = T.env();
      s.eq(e.first, first, 'S ' + name + ': first method is ' + first);
      s.eq(e.wv, wv, 'S ' + name + ': webview reads ' + wv);
      s.eq(e.standalone, standalone, 'S ' + name + ': standalone reads ' + standalone);
      s.eq(T19.auth.mode(), first, 'S ' + name + ': the Phase 19 mode() hook agrees');
    }
    setUA(h.win, UA.desktop); setStandalone(h.win, false);
  }

  /* ---------- W: the webview escape card ---------- */
  {
    setUA(h.win, UA.whatsapp); setStandalone(h.win, false);
    const mA = T.methods('acct');
    s.check(mA.includes('wvcard'), 'W1 a webview gets the escape card, not the Google button');
    s.check(!mA.includes('id="acctGoogle"'), 'W2 no Google button is rendered inside a webview');
    const wantIntent = 'intent://citoria11.github.io/la-liga-del-desayuno/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='
      + encodeURIComponent(PAGE) + ';end';
    s.check(mA.includes(wantIntent), 'W3 the Android card carries the Chrome intent for the CURRENT door URL, fallback = the same URL');
    s.check(mA.includes('id="acctMail"') && mA.includes('Recomendado aquí'), 'W4 the email door stays right there, badged recommended');
    T19.acct.render(); await h.tick(40);
    s.check(!!h.doc.querySelector('#acctSlot .wvcard'), 'W5 the card renders into the live account strip');
    s.check(!h.doc.querySelector('#acctSlot #acctGoogle'), 'W6 the live strip has no Google button to dead-end on');
    s.check(!!h.doc.querySelector('#acctSlot #acctMailSend'), 'W7 the live strip keeps its working email door');

    setUA(h.win, UA.instagram);
    const mI = T.methods('cn');
    s.check(mI.includes('id="cnWvCopy"') && mI.includes('id="cnWvLink"'), 'W8 iOS/other webviews get the copy button and the link field (corner prefix)');
    s.check(mI.includes('value="' + PAGE + '"'), 'W9 the field carries the current door URL for manual copy');
    s.check(!mI.includes('intent://'), 'W10 no Chrome intent off Android');
    T19.acct.render(); await h.tick(40);
    const cp = h.doc.querySelector('#acctSlot #acctWvCopy');
    s.check(!!cp, 'W11 the copy button renders in the live strip');
    let threw = false;
    try { cp.click(); await h.tick(30); } catch (e) { threw = true; }
    s.check(!threw, 'W12 tapping copy never throws (clipboard or manual-select fallback)');

    setUA(h.win, UA.desktop);
    const mD = T.methods('acct');
    s.check(mD.includes('id="acctGoogle"') && !mD.includes('wvcard'), 'W13 a real browser keeps its Google button and no card');
    s.check(mD.indexOf('id="acctGoogle"') < mD.indexOf('id="acctMail"'), 'W14 in a real browser Google (popup-first) leads, the mail door follows');
    setUA(h.win, UA.androidChrome); setStandalone(h.win, true);
    const mS = T.methods('acct');
    s.check(mS.indexOf('id="acctMail"') < mS.indexOf('id="acctGoogle"'), 'W15 standalone keeps the honest order: mail first (redirect territory), Google behind it');
    setStandalone(h.win, false); setUA(h.win, UA.desktop);
    T19.acct.render(); await h.tick(40);
  }

  /* ---------- E: friendly known-code copy ---------- */
  {
    s.check(T.msg('auth/missing-initial-state', 'redirect').includes('se interrumpió'), 'E1 missing-initial-state → the interrupted sentence');
    s.check(T.msg('auth/invalid-credential', 'redirect').includes('se interrumpió'), 'E2 a return-leg credential failure → the interrupted sentence');
    s.check(T.msg('auth/unauthorized-domain', 'popup').includes('avísale al DM'), 'E3 unauthorized-domain → tell-the-DM sentence');
    s.check(T.msg('auth/network-request-failed', 'popup').includes('conexión falló'), 'E4 network-request-failed → the connection sentence');
    s.check(T.msg('auth/popup-closed-by-user', 'popup').includes('se cerró antes de terminar'), 'E5 popup-closed-by-user → the closed sentence');
    s.check(T.msg('auth/internal-error', 'popup').includes('No pudimos completar la entrada con Google'), 'E6 an unknown code keeps the generic sentence');
    s.check(T.msg('auth/invalid-email', 'mail').includes('no parece válida'), 'E7 the mail door keeps its own invalid-address sentence');
    s.check(T.msg('auth/expired-action-code', 'mail').includes('ya no sirve'), 'E8 a dead mail link still says so plainly');
    T.fail('redirect', 'auth/missing-initial-state');
    await h.tick(40);
    const errBox = h.doc.querySelector('#acctSlot .aerr');
    s.check(!!errBox && errBox.textContent.includes('se interrumpió'), 'E9 the rendered error box speaks the friendly sentence');
    const codeEl = h.doc.querySelector('#acctSlot .aerrcode');
    s.check(!!codeEl && codeEl.textContent.trim() === 'auth/missing-initial-state', 'E10 the raw code still rides in small type for K');
    h.win.setLang('en');
    s.check(T.msg('auth/missing-initial-state', 'redirect').includes('got interrupted'), 'E11 the mapping speaks English too');
    s.check(T.msg('auth/unauthorized-domain', 'popup').includes('let the DM know'), 'E12 the domain sentence in English');
    h.win.setLang('es');
  }

  /* ---------- B: the auth failure beacon ---------- */
  {
    const before = statSets(h, 'authfail').length;
    T.fail('popup', 'auth/popup-blocked');
    const paths = statSets(h, 'authfail').map(e => e.path);
    s.check(paths.includes('stats/authfail_popup_popup_blocked'), 'B1 a popup failure counts under method+code');
    s.check(paths.includes('stats/authfail_door_gh'), 'B2 the door is counted (GitHub door here)');
    s.check(!paths.includes('stats/authfail_wv'), 'B3 no webview count from a real browser');
    s.check(statSets(h, 'authfail').length > before, 'B4 the counters moved');
    const allStats = h.fbLog.filter(e => e.op === 'set' && e.path.indexOf('stats/') === 0);
    s.check(allStats.every(e => Object.keys(e.data || {}).join(',') === 'count'),
      'B5 every stats doc written is {count} and nothing else — the payload shape carries no PII fields');
    s.check(allStats.every(e => !/@|uid/.test(e.path)), 'B6 no stat path names a person');
    setUA(h.win, UA.whatsapp);
    T.fail('redirect', 'auth/missing-initial-state');
    const paths2 = statSets(h, 'authfail').map(e => e.path);
    s.check(paths2.includes('stats/authfail_redirect_missing_initial_state'), 'B7 a webview redirect failure counts under its own method+code');
    s.check(paths2.includes('stats/authfail_wv'), 'B8 …and the webview flag is counted');
    setUA(h.win, UA.desktop);
    T.mailFail('auth/invalid-email');
    s.check(statSets(h, 'authfail').map(e => e.path).includes('stats/authfail_mail_invalid_email'), 'B9 a mail-door failure counts under method mail');

    const h2 = await boot({ firebaseFactory: authFakeFactory(), pageUrl: 'https://la-liga-del-desayuno.web.app/' });
    const T2 = h2.win.__p51Test, T219 = h2.win.__p19Test;
    await h2.until(() => T219.auth.state().uid, 8000).catch(() => {});
    await h2.tick(80);
    T2.fail('popup', 'auth/network-request-failed');
    s.check(statSets(h2, 'authfail').map(e => e.path).includes('stats/authfail_door_fb'), 'B10 at the Firebase door the count names door fb');
  }

  /* ---------- M: the email door, behaviorally unchanged ---------- */
  {
    T21.mail.send('not-an-email');
    s.eq(T21.mail.state().err && T21.mail.state().err.code, 'auth/invalid-email', 'M1 a bad address is refused with its own code');
    T21.mail.send('jugadora@example.com');
    await h.tick(60);
    s.eq(T21.mail.state().sentTo, 'jugadora@example.com', 'M2 a good address sends and the sent state names it');
    s.eq(T21.mail.state().stored, 'jugadora@example.com', 'M3 the address is stored for the return leg, as always');
    s.check(T21.mail.state().resendAt > Date.now(), 'M4 the resend cooldown is armed');
    const rs = T21.mail.state().resendAt;
    T21.mail.resend();
    s.eq(T21.mail.state().resendAt, rs, 'M5 a resend inside the cooldown is a no-op');
    T21.mail.another();
    s.eq(T21.mail.state().sentTo, null, 'M6 "use another email" clears the sent state');
    s.eq(T21.mail.state().stored, null, 'M7 …and forgets the stored address');
    const mD = T.methods('acct');
    s.check(mD.includes('id="acctMailSend"') && mD.includes('Sin contraseña'), 'M8 the mail door markup and its note are the Phase 21 ones');
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.log('test51 crashed: ' + (e && e.stack || e)); console.log('test51: 0 pass / 1 fail'); process.exit(1); });
