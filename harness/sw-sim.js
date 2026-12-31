'use strict';
/* Service-worker simulation (rebuilt — the Phase 28/30 original
   lived in /tmp and was wiped). Runs the REAL sw.js in a vm with
   a fake Cache Storage and a counting network stub, and proves:
   the version trio moves together; install precaches the shell;
   activate sweeps old shells but NEVER the downloads cache;
   content data is network-first with an offline fallback;
   version.json is never intercepted; and Phase 31's audio
   branch — a downloaded chapter serves from cache (whole and
   in true 206 Range slices, seeking included) while an
   uncached chapter passes straight to the network, exactly
   the streaming behavior the house has always had. Phase 41
   adds the black-hole road: a network that HANGS (never
   settles) — a navigation must fall to the cached shell at
   the race cap, and a downloaded chapter must serve without
   the network being asked at all. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { suite, readRepo, FakeCaches, PAGE_URL } = require('./boot');
const ROOT = path.join(__dirname, '..');

(async () => {
  const s = suite('sw-sim');

  /* ---------- the version trio ---------- */
  const html = readRepo('index.html').toString('utf8');
  const swSrc = readRepo('sw.js').toString('utf8');
  const shellMatch = /const SHELL_VERSION=(\d+)/.exec(html);
  const cacheMatch = /const CACHE = 'liga-biblioteca-v(\d+)'/.exec(swSrc);
  const version = JSON.parse(readRepo('version.json').toString('utf8'));
  s.eq(+shellMatch[1], version.shell, 'V1 SHELL_VERSION matches version.json');
  s.eq(+cacheMatch[1], version.shell, 'V2 sw CACHE matches version.json');
  s.check(Number.isInteger(version.shell) && version.shell > 0, 'V3 version.json carries the one shell number — the trio has a single source');
  s.check(/const AUDIO_CACHE = 'liga-audio-v1'/.test(swSrc), 'V4 the downloads cache is named and unversioned');

  /* ---------- boot the worker ---------- */
  const caches = new FakeCaches();
  let netCalls = 0, netDown = false, netHang = false;
  const netFetch = (input) => {
    netCalls++;
    if (netHang) return new Promise(() => {}); /* Phase 41: the black hole — never settles */
    if (netDown) return Promise.reject(new Error('offline'));
    const url = typeof input === 'string' ? input : input.url;
    const u = new URL(url, PAGE_URL);
    let rel = decodeURIComponent(u.pathname.replace(/^\/la-liga-del-desayuno\//, ''));
    if (!rel || rel.endsWith('/')) rel = 'index.html';
    const buf = readRepo(rel);
    if (buf == null && rel.endsWith('.mp3')) {
      /* chapter MP3s live only in the GitHub repo; the network
         stub serves stand-in bytes (the page-level harness does
         the same, at true size) */
      return Promise.resolve(new Response(Buffer.alloc(2048, 0x2a), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } }));
    }
    if (buf == null) return Promise.resolve(new Response('nf', { status: 404 }));
    return Promise.resolve(new Response(buf, { status: 200 }));
  };
  const listeners = {};
  const selfObj = {
    addEventListener: (name, fn) => { listeners[name] = fn; },
    skipWaiting: () => {},
    clients: { claim: () => Promise.resolve() },
    location: { origin: 'https://citoria11.github.io' },
    caches, fetch: netFetch,
  };
  /* In a real worker, relative Requests resolve against the
     scope; undici needs the base made explicit. */
  class SimRequest extends Request {
    constructor(input, init) {
      if (typeof input === 'string' && !/^[a-z]+:/i.test(input)) input = new URL(input, PAGE_URL).href;
      super(input, init);
    }
  }
  const sandbox = {
    self: selfObj, caches, fetch: netFetch,
    Request: SimRequest, Response, Headers, URL, console, Promise, setTimeout, clearTimeout,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(swSrc, sandbox);

  const fire = async (name, ev) => {
    let p = null;
    ev.waitUntil = (q) => { p = q; };
    listeners[name](ev);
    if (p) await p;
  };
  const fireFetch = (req) => {
    let out = null;
    const ev = { request: req, respondWith: (p) => { out = p; } };
    listeners.fetch(ev);
    return out; /* null = not intercepted */
  };

  /* seed an old shell + a downloaded chapter, then install */
  const oldShell = await caches.open('liga-biblioteca-v37');
  await oldShell.put(PAGE_URL + 'index.html', new Response('old'));
  const audioCache = await caches.open('liga-audio-v1');
  const chapterBytes = Buffer.alloc(1000);
  for (let i = 0; i < 1000; i++) chapterBytes[i] = i % 251;
  await audioCache.put(PAGE_URL + 'la-torre-capitulo-01.mp3', new Response(chapterBytes, { headers: { 'Content-Type': 'audio/mpeg' } }));

  await fire('install', {});
  const names = await caches.keys();
  s.check(names.includes('liga-biblioteca-v' + version.shell), 'I1 install opens the running shell cache');
  const shell = await caches.open('liga-biblioteca-v' + version.shell);
  const idx = await shell.match(PAGE_URL);
  s.check(!!idx && (await idx.text()).includes('SHELL_VERSION=' + version.shell), 'I2 the precached shell is the running page');

  await fire('activate', {});
  const names2 = await caches.keys();
  s.check(!names2.includes('liga-biblioteca-v37'), 'I3 activate sweeps the old shell');
  s.check(names2.includes('liga-audio-v1'), 'I4 activate PRESERVES the downloads cache');
  const kept = await (await caches.open('liga-audio-v1')).match(PAGE_URL + 'la-torre-capitulo-01.mp3');
  s.check(!!kept && (await kept.arrayBuffer()).byteLength === 1000, 'I5 the downloaded chapter survives the shell update');

  /* ---------- fetch discipline ---------- */
  /* undici will not construct a navigate-mode Request; the
     worker only reads url/method/mode/headers, so a plain
     facsimile serves for the navigation case. */
  const navReq = { url: PAGE_URL, method: 'GET', mode: 'navigate', destination: 'document', headers: new Headers() };
  const nav = await fireFetch(navReq);
  s.check(!!nav && (await nav).status === 200, 'F1 navigations are answered (network-first)');

  const dataUrl = PAGE_URL + 'campaign.json';
  const d1 = await fireFetch(new Request(dataUrl));
  s.check(!!d1 && (await d1).status === 200, 'F2 campaign.json answered network-first');
  netDown = true;
  const d2 = await fireFetch(new Request(dataUrl));
  const d2res = d2 && await d2;
  s.check(!!d2res && d2res.status === 200 && (await d2res.text()).includes('"changelog"'), 'F3 offline, campaign.json falls back to the cached copy');
  netDown = false;

  const vOut = fireFetch(new Request(PAGE_URL + 'version.json'));
  s.eq(vOut, null, 'F4 version.json is never intercepted');

  /* Phase 31 audio: uncached passes through; cached serves */
  const mp3 = PAGE_URL + 'la-torre-capitulo-02.mp3';
  const beforeMiss = netCalls;
  const miss = await fireFetch(new Request(mp3));
  const missRes = miss && await miss;
  s.check(!!missRes && missRes.status === 200, 'A1 an uncached chapter is answered');
  s.check(netCalls > beforeMiss, 'A2 …by the network — streaming exactly as before');

  const hitUrl = PAGE_URL + 'la-torre-capitulo-01.mp3';
  const beforeHit = netCalls;
  const hit = await fireFetch(new Request(hitUrl));
  const hitRes = hit && await hit;
  s.check(!!hitRes && hitRes.status === 200, 'A3 a downloaded chapter serves from cache');
  s.eq(netCalls, beforeHit, 'A4 …without touching the network');
  s.eq((await hitRes.arrayBuffer()).byteLength, 1000, 'A5 the whole file, byte for byte');

  const r1 = await fireFetch(new Request(hitUrl, { headers: { Range: 'bytes=100-199' } }));
  const r1res = r1 && await r1;
  s.eq(r1res && r1res.status, 206, 'A6 a Range request gets a true 206');
  s.eq(r1res && r1res.headers.get('Content-Range'), 'bytes 100-199/1000', 'A7 Content-Range names the slice');
  const slice = Buffer.from(await r1res.arrayBuffer());
  s.check(slice.length === 100 && slice.equals(chapterBytes.slice(100, 200)), 'A8 the slice is the right bytes — seeking works offline');

  const r2 = await fireFetch(new Request(hitUrl, { headers: { Range: 'bytes=-50' } }));
  const r2res = r2 && await r2;
  s.eq(r2res && r2res.headers.get('Content-Range'), 'bytes 950-999/1000', 'A9 suffix ranges resolve');

  const r3 = await fireFetch(new Request(hitUrl, { headers: { Range: 'bytes=5000-' } }));
  const r3res = r3 && await r3;
  s.eq(r3res && r3res.status, 416, 'A10 an impossible range is a clean 416');

  const other = fireFetch(new Request(PAGE_URL + 'sound.ogg', { headers: { Range: 'bytes=0-10' } }));
  s.eq(other, null, 'A11 non-MP3 media keeps the old hands-off rule');

  /* ---------- Phase 41: the black-hole road ----------
     The network now HANGS: every fetch is a promise that
     never settles. A navigation must still be answered —
     by the cached shell, once the worker's race cap passes —
     and a downloaded chapter must still serve, because its
     branch never calls the network on a hit. */
  netHang = true;
  const tick = (ms) => new Promise((r) => setTimeout(r, ms));
  const navHung = fireFetch(navReq);
  const navHungRes = navHung && await Promise.race([navHung, tick(9000).then(() => null)]);
  s.check(!!navHungRes && navHungRes.status === 200, 'N1 a navigation under a hanging network is answered, not white-screened');
  s.check(!!navHungRes && (await navHungRes.text()).includes('SHELL_VERSION=' + version.shell),
    'N2 …by the cached shell itself, after the race cap');

  const beforeHangHit = netCalls;
  const hitH = fireFetch(new Request(hitUrl));
  const hitHRes = hitH && await Promise.race([hitH, tick(3000).then(() => null)]);
  s.check(!!hitHRes && hitHRes.status === 200, 'A12 a downloaded chapter serves while the network hangs');
  s.eq(netCalls, beforeHangHit, 'A13 …without a single network call — the cache answers alone');
  s.check(!!hitHRes && (await hitHRes.arrayBuffer()).byteLength === 1000, 'A14 the whole file, byte for byte, mid-blackout');
  const rH = fireFetch(new Request(hitUrl, { headers: { Range: 'bytes=100-199' } }));
  const rHres = rH && await Promise.race([rH, tick(3000).then(() => null)]);
  s.eq(rHres && rHres.status, 206, 'A15 …and a Range slice still seeks under the hang');
  netHang = false;

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
