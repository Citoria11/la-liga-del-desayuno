'use strict';
/* Phase 43 suite — the connection chooses the door (2026-12-30).
   Phase 42 stood the tavern behind two doors; this phase makes
   the CHAPTER AUDIO travel by the road that suits the listener's
   connection. The fact underneath: GitHub Pages is IPv4-only,
   and on mobile data (IPv6-first carriers, a NAT64 translator
   between) its road black-holes for the party in Mexico, while
   Google's network is reached directly. Victor's design: Wi-Fi
   draws chapters from the GitHub shelf (no daily allowance
   there), data draws them from the Firebase shelf — so the
   free tier's daily transfer is spent only where it is needed.
   Groups: M the resolver matrix (door × connection × rate →
   the exact URL, and the exact fallback walk) · F the session
   failure memory, driven through the REAL audio error path (a
   cross-door base that fails once is marked down and never
   asked again tonight; the walk steps over it) · C the CORS
   discipline (crossOrigin is set exactly when the resolved URL
   crosses origins — the loudness graph plays a cross-origin
   file silent without it) · D the downloads stay local (keyed
   and fetched from the door the listener stands at, even when
   playback itself is crossing) · L Listen Together still
   publishes no URLs · V the trio (version read from version.json).
   The connection is driven through boot's opts.connection
   ({type:'wifi'|'cellular'|'ethernet'}), the doors through
   opts.pageUrl. A real phone's A/B of the switch — Wi-Fi vs
   data on the live doors — remains Victor's witness; jsdom
   proves the resolver, the walk and the memory against the
   real shipped files. */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const BOOKJ = JSON.parse(readRepo('la-torre.book.json').toString('utf8'));
const SEG = BOOKJ.segments.es[0];
const SEG2 = BOOKJ.segments.es[1];
const FB_URL = 'https://la-liga-del-desayuno.web.app/';
const GH_BASE = 'https://citoria11.github.io/la-liga-del-desayuno/';
const FB_BASE = 'https://la-liga-del-desayuno.web.app/';
const lite = (f) => f.replace(/\.mp3$/, '-64.mp3');
const urls = (list) => list.map(x => x.url);
const corss = (list) => list.map(x => x.cors);

(async () => {
  const s = suite('test43');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- M: the resolver matrix ---------- */
  {
    const h = await boot({});
    const T = h.win.__p43Test;
    s.check(!!T, 'M1 __p43Test hooks present');
    s.eq(T.door(), 'gh', 'M2 the harness stands at the GitHub door');
    s.eq(T.src(SEG), SEG.src, 'M3 at the GitHub door a segment means its local file');
    s.eq(JSON.stringify(urls(T.sources(SEG))), JSON.stringify([SEG.src, FB_BASE + SEG.src, SEG.alt, SEG.alt]),
      'M4 the GitHub walk: local file, the Firebase shelf’s same file, the alternate ×2');
    s.eq(JSON.stringify(corss(T.sources(SEG))), JSON.stringify([false, true, true, false]),
      'M5 …with CORS asked exactly on the crossing entries');
    h.win.__p40Test.rate.set('lite');
    s.eq(T.src(SEG), lite(SEG.src), 'M6 at Ligera the GitHub door still pours the local light file');
    s.eq(JSON.stringify(urls(T.sources(SEG))), JSON.stringify([lite(SEG.src), SEG.src, FB_BASE + lite(SEG.src), FB_BASE + SEG.src, SEG.alt, SEG.alt]),
      'M7 the Ligera walk: both weights at home, then both at the other door, then the alternate');
    h.win.__p40Test.rate.set('full');
    h.dom.window.close();
  }
  {
    const h = await boot({ pageUrl: FB_URL, connection: { type: 'wifi' } });
    const T = h.win.__p43Test;
    s.eq(T.door(), 'fb', 'M8 …and this boot stands at the Firebase door');
    s.eq(T.wifi(), true, 'M9 a wifi link is a wifi link');
    s.eq(T.src(SEG), GH_BASE + SEG.src, 'M10 on Wi-Fi the Firebase door draws the chapter from the GitHub shelf');
    s.eq(T.cross(T.src(SEG)), true, 'M11 …a crossing URL, by the resolver’s own measure');
    const srcs = T.sources(SEG);
    s.eq(srcs[0].url, GH_BASE + SEG.src, 'M12 the walk is headed by the GitHub file');
    s.eq(srcs[1].url, SEG.src, 'M13 …and the home shelf stands right behind it');
    s.eq(srcs[0].cors, true, 'M14 the crossing head asks for CORS');
    s.eq(srcs[1].cors, false, 'M15 the home file does not');
    h.win.__p40Test.rate.set('lite');
    s.eq(T.src(SEG), GH_BASE + lite(SEG.src), 'M16 on Wi-Fi at Ligera, the light file crosses from GitHub');
    h.dom.window.close();
  }
  {
    const h = await boot({ pageUrl: FB_URL, connection: { type: 'ethernet' } });
    s.eq(h.win.__p43Test.src(SEG), GH_BASE + SEG.src, 'M17 a wired link draws from GitHub too');
    h.dom.window.close();
  }
  {
    const h = await boot({ pageUrl: FB_URL, connection: { type: 'cellular' } });
    const T = h.win.__p43Test;
    s.eq(T.wifi(), false, 'M18 cellular is not wifi');
    s.eq(T.src(SEG), SEG.src, 'M19 on data the Firebase door pours its own shelf — the road that answers');
    s.eq(JSON.stringify(urls(T.sources(SEG))), JSON.stringify([SEG.src, GH_BASE + SEG.src, SEG.alt, SEG.alt]),
      'M20 …with the GitHub shelf held in the walk, behind home');
    h.dom.window.close();
  }
  {
    const h = await boot({ pageUrl: FB_URL });
    const T = h.win.__p43Test;
    s.eq(T.door(), 'fb', 'M21 the Firebase door, with no connection API at all (the iPhone case)');
    s.eq(T.src(SEG), SEG.src, 'M22 an unreported link pours the home shelf — never a guess at the far road');
    h.dom.window.close();
  }
  {
    const h = await boot({ pageUrl: 'http://localhost:8000/' });
    const T = h.win.__p43Test;
    s.eq(T.door(), 'local', 'M23 any other host is no door at all');
    s.eq(T.src(SEG), SEG.src, 'M24 …and resolves exactly as the tavern always did');
    s.check(T.sources(SEG).every(x => !x.url.includes('github.io') && !x.url.includes('web.app')),
      'M25 the local walk names no door');
    h.dom.window.close();
  }

  /* ---------- F + C: the failure memory, through the real error path ---------- */
  {
    const h = await boot({ pageUrl: FB_URL, connection: { type: 'wifi' } });
    const { win } = h;
    const T = win.__p43Test;
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(120);
    s.eq(T.audio().src, GH_BASE + SEG.src, 'F1 Wi-Fi playback opens on the GitHub file');
    s.eq(T.audio().cross, 'anonymous', 'C1 …with CORS asked, so the loudness graph can hear it');
    s.eq(T.prefetch().src, GH_BASE + SEG2.src, 'F2 the next chapter is warmed at the same door');
    s.eq(T.prefetch().cross, 'anonymous', 'C2 …and the warm-up asks for CORS too');
    h.audio.dispatchEvent(new win.Event('error'));
    await h.tick(60);
    s.eq(T.down()[GH_BASE], 1, 'F3 one failure marks the GitHub base down for the session');
    s.eq(T.audio().src, SEG.src, 'F4 the walk steps home to the Firebase shelf');
    s.eq(T.audio().cross, null, 'C3 …and the home file carries no CORS ask');
    win.__p29Test.play.start(BOOK, 1);
    await h.tick(80);
    s.eq(T.audio().src, SEG2.src, 'F5 the next chapter opens at home — the downed door is not asked again');
    s.eq(T.src(SEG), SEG.src, 'F6 the resolver itself remembers');
    h.dom.window.close();
  }
  {
    const h = await boot({});
    const { win } = h;
    const T = win.__p43Test;
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(120);
    s.eq(T.audio().src, SEG.src, 'F7 the GitHub door opens at home, as it always has');
    s.eq(T.audio().cross, null, 'C4 a home file asks for no CORS');
    h.audio.dispatchEvent(new win.Event('error'));
    await h.tick(60);
    s.eq(T.audio().src, FB_BASE + SEG.src, 'F8 the walk crosses to the Firebase shelf before Drive');
    s.eq(T.audio().cross, 'anonymous', 'C5 …asking for CORS on the crossing');
    s.eq(T.down()[FB_BASE], undefined, 'F9 nothing is marked down yet — the crossing has not failed');
    h.audio.dispatchEvent(new win.Event('error'));
    await h.tick(60);
    s.eq(T.down()[FB_BASE], 1, 'F10 the crossing’s failure marks the Firebase base down');
    s.eq(T.audio().src, SEG.alt, 'F11 …and the walk moves on to the Drive alternate');
    win.__p29Test.play.start(BOOK, 1);
    await h.tick(80);
    s.eq(T.audio().src, SEG2.src, 'F12 the next chapter opens at home');
    h.audio.dispatchEvent(new win.Event('error'));
    await h.tick(60);
    s.eq(T.audio().src, SEG2.alt, 'F13 …and its walk steps OVER the downed door, straight to the alternate');
    h.dom.window.close();
  }

  /* ---------- D: downloads stay local ---------- */
  {
    const h = await boot({ pageUrl: FB_URL, connection: { type: 'wifi' } });
    const { win } = h;
    const dl = win.__p31Test.dl;
    s.eq(dl.key(SEG), FB_BASE + SEG.src, 'D1 at the Firebase door a download keys on the home shelf');
    s.check(!dl.key(SEG).includes('github.io'), 'D2 …never on the door playback is crossing to');
    await dl.scan(BOOKJ);
    await dl.get(SEG);
    const map = dl.map();
    const keys = Object.keys(map);
    s.eq(keys.length, 1, 'D3 the chapter landed on the device');
    s.eq(keys[0], FB_BASE + SEG.src, 'D4 …under its home URL');
    s.eq(map[keys[0]], readRepo(SEG.src).length, 'D5 at its true size, fetched from home');
    win.__p40Test.rate.set('lite');
    s.eq(dl.key(SEG), FB_BASE + lite(SEG.src), 'D6 at Ligera the key is the light file — still at home');
    h.dom.window.close();
  }

  /* ---------- L: a room still publishes no road ---------- */
  {
    const region = html.slice(html.indexOf('function ltState(){'), html.indexOf('function ltOnSegment()'));
    s.check(region.length > 100, 'L1 the room’s state region is found');
    s.check(!region.includes('DOOR_GH_BASE') && !region.includes('DOOR_FB_BASE') && !region.includes('doorDown'),
      'L2 …and carries no door machinery');
    s.check(!region.includes('github.io') && !region.includes('web.app') && !region.includes('segSrc'),
      'L3 no URL, no resolver — each side of the room resolves its own road');
  }

  /* ---------- V: the trio (version read from version.json) ---------- */
  {
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    s.check(Number.isInteger(vj.shell) && vj.shell > 0, 'V1 version.json carries the shell number (v' + vj.shell + ')');
    s.check(new RegExp('const SHELL_VERSION=' + vj.shell + ';').test(html), 'V2 SHELL_VERSION matches version.json');
    s.check(sw.includes('liga-biblioteca-v' + vj.shell), 'V3 the SW cache matches version.json');
    const camp = JSON.parse(fs.readFileSync(path.join(SITE, 'campaign.json'), 'utf8'));
    s.eq(camp.changelog[0].v, vj.shell, 'V4 the changelog head matches the shell');
    s.check(Array.isArray(camp.changelog[0].notes.es) && Array.isArray(camp.changelog[0].notes.en)
      && camp.changelog[0].notes.es.length > 0 && camp.changelog[0].notes.en.length > 0
      && camp.changelog[0].notes.es.every(n => typeof n === 'string' && n.length > 20)
      && camp.changelog[0].notes.en.every(n => typeof n === 'string' && n.length > 20),
      'V5 the head entry carries real notes in both languages (structure pinned, wording never)')
  }

  const r = s.done();
  if (typeof process !== 'undefined') process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
