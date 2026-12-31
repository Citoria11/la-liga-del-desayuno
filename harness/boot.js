'use strict';
/* Harness foundation for the campaign-library suites.
   Boots the REAL index.html in jsdom the way the phase suites
   always have: same-origin fetches served from the repo files
   on disk, stubbed media elements (jsdom cannot play), a fake
   Cache Storage, and — only when a suite asks — a fake firebase
   whose Firestore writes are recorded. Kept under
   ~/workspace/campaign-library/harness/ (never /tmp: it is
   wiped between sessions, which is how the Phase 29/30 harness
   sources were lost; these are their rebuilt equivalents). */
const fs = require('fs');
const path = require('path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
/* Phase 49 (Stage 1): the site lives in docs/ now — the served
   tree is docs/ and docs/ alone, so the harness boots and reads
   the app from there. readRepo() reads SITE files (docs/);
   readRoot() is the rare exception for files that stay at the
   repo root by design (firebase.json, the mirror workflow).
   The root copies of the site files are the frozen v54
   fallback until Stage 2 removes them — nothing may boot them. */
const SITE = path.join(ROOT, 'docs');
const PAGE_URL = 'https://citoria11.github.io/la-liga-del-desayuno/';

function readRepo(rel) {
  try { return fs.readFileSync(path.join(SITE, rel)); } catch (e) { return null; }
}
function readRoot(rel) {
  try { return fs.readFileSync(path.join(ROOT, rel)); } catch (e) { return null; }
}

function fetchStub(input) {
  const url = typeof input === 'string' ? input : (input && input.url) || '';
  let rel;
  try {
    const u = new URL(url, PAGE_URL);
    rel = decodeURIComponent(u.pathname.replace(/^\/la-liga-del-desayuno\//, ''));
    /* Phase 43: an absolute URL at the Firebase door (no path
       prefix there) resolves to the same repo file. */
    if (rel.startsWith('/')) rel = rel.slice(1);
  } catch (e) { rel = String(url); }
  if (!rel || rel.endsWith('/')) rel = 'index.html';
  const buf = readRepo(rel);
  if (buf == null && rel.endsWith('.mp3')) {
    /* Fallback only: since Phase 49 the real chapter MP3s live
       in docs/ beside everything else, so this stand-in (the
       chapter's true 128 kbps size, duration × 16,000) answers
       only for a file the tree somehow lacks. */
    for (const bj of ['la-torre.book.json', 'bienvenida.book.json']) {
      try {
        const book = JSON.parse(readRepo(bj).toString('utf8'));
        for (const lang of Object.keys(book.segments || {})) {
          const seg = (book.segments[lang] || []).find((x) => x.src === rel);
          if (seg) {
            const bytes = Buffer.alloc(Math.round((seg.duration || 0) * 16000), 0x2a);
            return Promise.resolve(new Response(bytes, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } }));
          }
        }
      } catch (e) {}
    }
  }
  if (buf == null) return Promise.resolve(new Response('not found', { status: 404 }));
  const type = rel.endsWith('.json') ? 'application/json'
    : rel.endsWith('.mp3') ? 'audio/mpeg'
    : rel.endsWith('.js') ? 'text/javascript' : 'text/html';
  return Promise.resolve(new Response(buf, { status: 200, headers: { 'Content-Type': type } }));
}

class FakeCache {
  constructor(fail) { this.store = new Map(); this.fail = fail || {}; }
  _url(key) {
    const raw = typeof key === 'string' ? key : key.url;
    try { return new URL(raw, PAGE_URL).href; } catch (e) { return raw; }
  }
  async put(key, res) {
    if (this.fail.put) { const e = new Error('quota exceeded'); e.name = 'QuotaExceededError'; throw e; }
    const buf = Buffer.from(await res.arrayBuffer());
    const type = (res.headers && res.headers.get && res.headers.get('content-type')) || 'audio/mpeg';
    this.store.set(this._url(key), { bytes: buf, type });
  }
  async match(key) {
    const e = this.store.get(this._url(key));
    if (!e) return undefined;
    return new Response(e.bytes, { status: 200, headers: { 'Content-Type': e.type } });
  }
  async keys() { return [...this.store.keys()].map(u => ({ url: u })); }
  async delete(key) { return this.store.delete(this._url(key)); }
  /* Synchronous seed (Phase 39): place a copy in the store
     before the page's scripts run, as if an earlier shell had
     cached it — put() is async, the boot path is not. */
  seed(url, body, type) {
    this.store.set(this._url(url), { bytes: Buffer.from(body), type: type || 'application/json' });
  }
}
class FakeCaches {
  constructor(fail) { this.byName = new Map(); this.fail = fail; }
  async open(name) {
    if (!this.byName.has(name)) this.byName.set(name, new FakeCache(this.fail));
    return this.byName.get(name);
  }
  async keys() { return [...this.byName.keys()]; }
  async delete(name) { return this.byName.delete(name); }
  async has(name) { return this.byName.has(name); }
  async match(key) {
    for (const c of this.byName.values()) { const r = await c.match(key); if (r) return r; }
    return undefined;
  }
}

/* A recording fake Firestore + Auth, permissive enough for the
   whole FB surface: reads resolve empty, writes are logged. */
function makeFakeFirebase(log) {
  class DocRef {
    constructor(p) { this.path = p; this.id = p.split('/').pop(); }
    collection(name) { return new CollRef(this.path + '/' + name); }
    set(data, opts) { log.push({ op: 'set', path: this.path, data }); return Promise.resolve(); }
    update(data) { log.push({ op: 'update', path: this.path, data }); return Promise.resolve(); }
    get() { return Promise.resolve({ exists: false, id: this.id, data: () => undefined }); }
    onSnapshot() { return () => {}; }
    delete() { log.push({ op: 'delete', path: this.path }); return Promise.resolve(); }
  }
  class CollRef {
    constructor(p) { this.path = p; }
    doc(id) { return new DocRef(this.path + '/' + (id || ('auto' + Math.random().toString(36).slice(2, 9)))); }
    add(data) { log.push({ op: 'add', path: this.path, data }); return Promise.resolve({ id: 'newdoc' }); }
    where() { return this; } orderBy() { return this; } limit() { return this; }
    get() { return Promise.resolve({ docs: [], empty: true, size: 0, forEach() {} }); }
    onSnapshot() { return () => {}; }
  }
  const db = { collection: (n) => new CollRef(n) };
  const authTarget = {
    currentUser: null,
    onAuthStateChanged(cb) {
      const u = { uid: 'fake-uid-1', isAnonymous: true, displayName: null, email: null, photoURL: null };
      authTarget.currentUser = u;
      setTimeout(() => cb(u), 0);
      return () => {};
    },
    signInAnonymously() { return Promise.resolve({ user: authTarget.currentUser }); },
    signOut() { return Promise.resolve(); },
  };
  const auth = new Proxy(authTarget, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'then') return undefined;
      return () => Promise.resolve(undefined);
    },
  });
  function authFn() { return auth; }
  authFn.GoogleAuthProvider = class { addScope() {} };
  authFn.EmailAuthProvider = { PROVIDER_ID: 'password' };
  const firestoreFn = () => db;
  firestoreFn.FieldValue = {
    serverTimestamp: () => 'TS',
    increment: (n) => ({ __inc: n }),
    arrayUnion: (x) => ({ __union: x }),
    arrayRemove: (x) => ({ __remove: x }),
  };
  return { initializeApp: () => ({}), auth: authFn, firestore: firestoreFn };
}

function stubMedia(win, el) {
  let paused = true, cur = 0, dur = NaN, rate = 1, endedFlag = false;
  Object.defineProperties(el, {
    paused: { get: () => paused, configurable: true },
    ended: { get: () => endedFlag, configurable: true },
    currentTime: { get: () => cur, set: (v) => { cur = +v || 0; }, configurable: true },
    duration: { get: () => dur, set: (v) => { dur = v; }, configurable: true },
    playbackRate: { get: () => rate, set: (v) => { rate = v; }, configurable: true },
    readyState: { get: () => 4, configurable: true },
  });
  el.play = () => {
    if (paused) { paused = false; endedFlag = false; el.dispatchEvent(new win.Event('play')); }
    return Promise.resolve();
  };
  el.pause = () => {
    if (!paused) { paused = true; el.dispatchEvent(new win.Event('pause')); }
  };
  el.load = () => {};
  el.__media = {
    setPaused: (v) => { paused = v; },
    setEnded: (v) => { endedFlag = v; },
    fireEnded: () => { endedFlag = true; paused = true; el.dispatchEvent(new win.Event('ended')); },
  };
}

class LocalOnly extends ResourceLoader {
  fetch(url) {
    /* Phase 43: the same shelf stands behind both doors — a
       suite booting on the Firebase door (opts.pageUrl) gets
       its subresources from the same repo files. */
    for (const base of [PAGE_URL, 'https://la-liga-del-desayuno.web.app/']) {
      if (url.startsWith(base)) {
        const rel = decodeURIComponent(url.slice(base.length).split('?')[0]);
        const buf = readRepo(rel);
        if (buf != null) return Promise.resolve(buf);
      }
    }
    return Promise.resolve(Buffer.from(''));
  }
}

async function boot(opts = {}) {
  const html = readRepo('index.html').toString('utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && e.message || e)));
  vc.on('error', (m) => errors.push(String(m)));
  const fbLog = [];
  let firebaseFake;
  const caches = opts.noCaches ? undefined : new FakeCaches(opts.cacheFail);
  if (caches && opts.seedCache) {
    /* Phase 39: pre-seed Cache Storage synchronously-ish (before
       the JSDOM exists, so before any page script can fetch):
       { cacheName: { relOrUrl: bodyString } }. */
    for (const [name, entries] of Object.entries(opts.seedCache)) {
      const c = await caches.open(name);
      for (const [url, body] of Object.entries(entries)) c.seed(url, body);
    }
  }
  const dom = new JSDOM(html, {
    url: opts.pageUrl || (PAGE_URL + (opts.urlSuffix || '')),
    runScripts: 'dangerously',
    resources: new LocalOnly(),
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(win) {
      /* Phase 39: a suite may wrap the repo-serving stub with its
         own network (failure injection, an outage that lifts) via
         opts.fetchFactory — it receives the default stub and
         returns the fetch the page will see. */
      win.fetch = opts.fetchFactory ? opts.fetchFactory(fetchStub) : fetchStub;
      if (caches) win.caches = caches;
      win.matchMedia = win.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
      win.Element.prototype.scrollIntoView = function () {};
      win.scrollTo = () => {};
      try { win.URL.createObjectURL = () => 'blob:fake'; win.URL.revokeObjectURL = () => {}; } catch (e) {}
      if (opts.firebaseFactory) { firebaseFake = opts.firebaseFactory(fbLog); win.firebase = firebaseFake; }
      else if (opts.firebase) win.firebase = makeFakeFirebase(fbLog);
      if (opts.webAudio) {
        const gains = [];
        win.AudioContext = class {
          constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
          createMediaElementSource() { return { connect() {} }; }
          createGain() {
            const g = { gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {} }, connect() {} };
            gains.push(g); return g;
          }
          resume() { return Promise.resolve(); }
        };
        win.__gains = gains;
      }
      if (opts.storage) {
        try { win.localStorage.setItem('liga-biblio-v1', JSON.stringify(opts.storage)); } catch (e) {}
      }
      /* Phase 40: opts.connection stands in for the Network
         Information API — jsdom has no navigator.connection at
         all, so a suite that wants a slow (or fast) road hands
         the shape in: {effectiveType:'3g'} / {saveData:true}. */
      if (opts.connection) {
        try { Object.defineProperty(win.navigator, 'connection', { value: opts.connection, configurable: true }); } catch (e) {}
      }
    },
  });
  const win = dom.window;
  for (const id of ['audio', 'music', 'amb']) {
    const el = win.document.getElementById(id);
    if (el) stubMedia(win, el);
  }
  const tick = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, timeout = 8000, step = 25) {
    const t0 = Date.now();
    for (;;) {
      let v = false;
      try { v = fn(); } catch (e) {}
      if (v) return v;
      if (Date.now() - t0 > timeout) throw new Error('until() timed out');
      await tick(step);
    }
  }
  // The app boots when its data lands: LIB is internal, so wait
  // for the shelf to render (book cards exist) as the boot sign.
  await until(() => win.document.getElementById('tavernCv') || win.document.querySelector('.mantel'), 10000).catch(() => {});
  await tick(60);
  return { dom, win, doc: win.document, errors, fbLog, firebaseFake, caches, tick, until,
           audio: win.document.getElementById('audio'),
           music: win.document.getElementById('music'),
           amb: win.document.getElementById('amb') };
}

function suite(name) {
  let pass = 0, fail = 0; const failures = [];
  return {
    check(cond, label) {
      if (cond) { pass++; }
      else { fail++; failures.push(label); console.log('  FAIL: ' + label); }
    },
    eq(a, b, label) { this.check(a === b, label + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); },
    done() { console.log(name + ': ' + pass + ' pass / ' + fail + ' fail'); return { pass, fail, failures }; },
  };
}

module.exports = { boot, suite, readRepo, readRoot, ROOT, SITE, PAGE_URL, FakeCaches, fetchStub };
