'use strict';
/* Phase 40 suite — the road diet.
   Victor, traveling (2026-12-30): the v46 hotfix healed the
   empty shelf, but on his road connection the app still "takes
   ages to load, if at all", and chapter audio at 128 kbps
   (10–23 MB a chapter) is the heaviest thing the tavern serves.
   This phase cuts the two weights that matter: the pictures
   (WebP twins at a third to a half of the bytes, the JPG always
   behind them) and the chapters themselves (a Ligera weight at
   64 kbps, half the data, chosen in the orb's new Datos row —
   or chosen FOR the session by a slow link).
   Groups: W the weights themselves, measured off the repo
   files (the budget pins: Phase 38's ceilings hold, the covers
   fit the first-paint budget, the twins and the light chapters
   are really on disk at the promised sizes) · I the pictures,
   live (a WebP-capable house paints .webp, an incapable one
   paints .jpg, and a WebP that fails is handed back to its JPG
   exactly once) · R the rate (Calidad by default; Ligera by
   choice, persisted; Ligera by road, for the session only,
   when the link reports slow; an explicit choice outranks the
   road; a mid-chapter switch keeps the second and the play
   state; the fallback walk and the downloads follow the rate;
   a room never hears about it; the read-along never notices) ·
   V the trio at 47.
   jsdom cannot decode WebP (its canvas has no encoder), so the
   probe's verdict is driven through the app's own seam
   (__p40Test.img.setOk) — the same surface a real browser's
   canvas answers. The link is driven through boot's
   opts.connection. Real decoders and real throttled roads
   remain the parent's live fingerprint. */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const BOOKJ = JSON.parse(readRepo('la-torre.book.json').toString('utf8'));
const SEG = BOOKJ.segments.es[0];

async function openPanel(h) {
  const { doc, win } = h;
  if (win.__p29Test.play.state().book !== BOOK || !doc.getElementById('bkChap')) {
    win.goTab('libro');
    await h.tick(150);
    const open = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
    if (open) open.click();
    await h.tick(200);
  }
  const orb = doc.getElementById('ctlOrb');
  if (orb) orb.click();
  await h.tick(150);
  return doc.getElementById('ctlPanel');
}

(async () => {
  const s = suite('test40');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- W: the weights, off the repo files ---------- */
  {
    const coreMatch = /const CORE = \[([^\]]*)\];/.exec(sw);
    const core = coreMatch ? [...coreMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
    const seen = new Set(); let coreBytes = 0;
    for (const entry of core) {
      const rel = entry === './' ? 'index.html' : entry;
      if (seen.has(rel)) continue;
      seen.add(rel);
      coreBytes += readRepo(rel).length;
    }
    s.check(coreBytes <= 585000, 'W1 Phase 38\'s CORE ceiling holds (' + coreBytes + ' B ≤ 585,000)');
    const idxBytes = readRepo('index.html').length;
    s.check(idxBytes <= 535000, 'W2 Phase 38\'s index ceiling holds (' + idxBytes + ' B ≤ 535,000)');

    /* the whole cold boot, re-derived at Phase 56: the boot
       fetches the CORE set plus campaign.json (library.json and
       voices.json ride inside CORE; the shelf summaries ride
       inside library.json). Book packages and the per-book
       read-along files NO LONGER travel at boot — they load when
       a book first opens — so the boot's weight stops growing
       with the library. The old definition (CORE + every package)
       is still computed and printed for the record: at the shell
       66 tree it read 806,678 B against this same ceiling.
       The ceilings were NOT raised: W3/W4/W9 keep the numbers
       shell 62 re-based, and the new boot lands well under them. */
    const lib = JSON.parse(readRepo('library.json').toString('utf8'));
    let bootRaw = coreBytes, bootGz = 0, oldBootRaw = coreBytes;
    for (const rel of seen) bootGz += zlib.gzipSync(readRepo(rel), { level: 9 }).length;
    const campBuf = readRepo('campaign.json');
    bootRaw += campBuf.length;
    bootGz += zlib.gzipSync(campBuf, { level: 9 }).length;
    for (const b of lib.books) oldBootRaw += readRepo(b.data).length;
    s.check(bootRaw <= 805000, 'W3 the cold boot (shell + boot data) fits its budget (' + bootRaw + ' B ≤ 805,000 raw; the old all-packages definition reads ' + oldBootRaw + ' B)');
    s.check(bootGz <= 260000, 'W4 …and gzipped (' + bootGz + ' B ≤ 260,000)');

    /* every converted picture: the twin exists and is lighter */
    const imgDir = path.join(SITE, 'img');
    const jpgs = [];
    for (const f of fs.readdirSync(imgDir)) if (f.endsWith('.jpg') && f !== 'icon-512.jpg') jpgs.push('img/' + f);
    for (const f of fs.readdirSync(path.join(imgDir, 'quotes'))) if (f.endsWith('.jpg')) jpgs.push('img/quotes/' + f);
    let jpgTot = 0, webpTot = 0, allLighter = true;
    for (const rel of jpgs) {
      const j = readRepo(rel), w = readRepo(rel.replace(/\.jpg$/, '.webp'));
      if (!w || w.length >= j.length) allLighter = false;
      jpgTot += j.length; if (w) webpTot += w.length;
    }
    s.check(jpgs.length >= 26, 'W5 the conversion set is the whole gallery (' + jpgs.length + ' pictures)');
    s.check(allLighter, 'W6 every WebP twin exists on disk and is lighter than its JPG');
    s.check(webpTot <= jpgTot * 0.55, 'W7 the gallery\'s WebP weight is ' + webpTot + ' B against ' + jpgTot + ' B of JPG (≤ 55%)');

    /* the first-paint budget: the one picture a view paints
       first is a book cover — it must fit, alone, in 150 KB */
    const covEs = readRepo('img/cover-es.webp').length, covEn = readRepo('img/cover-en.webp').length;
    s.check(Math.max(covEs, covEn) <= 150000, 'W8 a cover\'s WebP fits the first-paint budget (worst ' + Math.max(covEs, covEn) + ' B ≤ 150,000)');
    s.check(bootRaw + Math.max(covEs, covEn) <= 955000, 'W9 boot + first paint, all in (' + (bootRaw + Math.max(covEs, covEn)) + ' B ≤ 955,000)');

    /* the light chapters: on disk, half the data, same durations.
       (The full chapters are weighed by their durations at
       128 kbps — the yardstick dlApproxBytes uses — because the
       local tree carries the masters' staging, not the repo's
       uploaded 128k files; the harness synthesizes those.) */
    let liteOk = true, liteCount = 0, liteTot = 0, fullTot = 0;
    for (const lang of ['es', 'en']) {
      for (const seg of BOOKJ.segments[lang]) {
        const lite = readRepo(seg.src.replace(/\.mp3$/, '-64.mp3'));
        if (!lite) { liteOk = false; continue; }
        liteCount++;
        const ratio = lite.length / ((seg.duration || 0) * 8000);
        if (ratio < 0.93 || ratio > 1.07) liteOk = false;
        liteTot += lite.length; fullTot += (seg.duration || 0) * 16000;
      }
    }
    s.check(liteOk && liteCount === 12, 'W10 all twelve Ligera chapters exist on disk at 64 kbps of their stated durations');
    s.check(liteTot <= fullTot * 0.55, 'W11 the Ligera shelf weighs ' + liteTot + ' B against ' + fullTot + ' B at Calidad (≤ 55%)');
  }

  /* ---------- I: the pictures, live ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p40Test;
    s.check(!!T, 'I0 __p40Test hooks present');
    s.eq(T.img.w('img/cover-es.jpg'), 'img/cover-es.jpg', 'I1 jsdom\'s canvas cannot make WebP: imgW leaves the JPG (the honest default)');
    T.img.setOk(true);
    s.eq(T.img.w('img/cover-es.jpg'), 'img/cover-es.webp', 'I2 a WebP-capable house rewrites the path to the twin');
    s.eq(T.img.w(null), null, 'I3 a missing picture stays missing (no crash, no invention)');
    s.eq(T.img.w('img/art-groto.jpg'), 'img/art-groto.webp', 'I4 character art rewrites too');

    win.goTab('libro'); await h.tick(200);
    const cover = doc.querySelector('.card img.cover');
    s.check(!!cover && /\.webp$/.test(cover.getAttribute('src') || ''), 'I5 the shelf cover paints the WebP');
    win.goTab('partida'); await h.tick(200);
    const art = doc.querySelector('.charcard img.portrait');
    s.check(!!art && /\.webp$/.test(art.getAttribute('src') || ''), 'I6 the character cards paint the WebP art');
    win.goTab('cronica'); await h.tick(200);
    const thumb = doc.querySelector('.qthumb img');
    s.check(!!thumb && /\.webp$/.test(thumb.getAttribute('src') || ''), 'I7 the quote illustrations paint the WebP');

    /* a WebP that cannot load hands the picture back to its JPG — once */
    const img = doc.createElement('img');
    img.setAttribute('src', 'img/cover-es.webp');
    doc.body.appendChild(img);
    img.dispatchEvent(new win.Event('error'));
    s.eq(img.getAttribute('src'), 'img/cover-es.jpg', 'I8 a failed WebP falls back to its JPG');
    img.dispatchEvent(new win.Event('error'));
    s.eq(img.getAttribute('src'), 'img/cover-es.jpg', 'I9 …and never loops (the fallback is flagged, once)');

    T.img.setOk(false);
    win.goTab('libro'); await h.tick(200);
    const cover2 = doc.querySelector('.card img.cover');
    s.check(!!cover2 && /\.jpg$/.test(cover2.getAttribute('src') || ''), 'I10 an incapable house paints the JPG, exactly as before the diet');
  }

  /* ---------- R: the rate ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p40Test;
    s.eq(T.rate.mode(), 'full', 'R1 a fresh house on an unreported link pours Calidad');
    s.eq(T.seg.src(SEG), SEG.src, 'R2 at Calidad a segment means its own file');
    const srcs = T.seg.sources(SEG);
    s.eq(srcs.length, 4, 'R3 the Calidad walk: the local file, the other door’s same file, the alternate ×2');
    s.eq(srcs[0].url, SEG.src, 'R4 …headed by the chapter file itself');

    const panel = await openPanel(h);
    s.check(!!panel, 'R5 the orb panel opens');
    const pills = panel ? [...panel.querySelectorAll('[data-rate]')] : [];
    s.eq(pills.length, 2, 'R6 the Datos row offers exactly two weights');
    s.check(pills.some(p => p.getAttribute('data-rate') === 'full' && p.classList.contains('on')), 'R7 Calidad starts lit');
    s.check(pills.some(p => p.getAttribute('data-rate') === 'lite' && !p.classList.contains('on')), 'R8 Ligera starts dark');

    const litePill = pills.find(p => p.getAttribute('data-rate') === 'lite');
    litePill.click();
    await h.tick(60);
    s.eq(T.rate.mode(), 'lite', 'R9 one tap chooses Ligera');
    const stored = JSON.parse(win.localStorage.getItem('liga-biblio-v1') || '{}');
    s.eq(stored.rate, 'lite', 'R10 the choice is persisted');
    s.eq(stored.rateSet, true, 'R11 …as an explicit choice');
    s.eq(T.seg.src(SEG), SEG.src.replace(/\.mp3$/, '-64.mp3'), 'R12 at Ligera a segment means its -64 twin');
    const lsrcs = T.seg.sources(SEG);
    s.eq(lsrcs[0].url, SEG.src.replace(/\.mp3$/, '-64.mp3'), 'R13 the Ligera walk is headed by the light file');
    s.eq(lsrcs[1].url, SEG.src, 'R14 …and the full twin stands right behind it, before any other door');
    s.check(litePill.classList.contains('on'), 'R15 the Ligera pill lights');

    /* downloads follow the rate: the key is the file the player asks for */
    const dl = win.__p31Test.dl;
    s.check(dl.key(SEG).endsWith('-64.mp3'), 'R16 a Ligera download lives under the -64 name');
    const liteApprox = dl.approx(SEG);
    T.rate.set('full');
    s.eq(dl.approx(SEG), liteApprox * 2, 'R17 the honest ≈ halves with the rate (and doubles back)');
    s.check(dl.key(SEG).endsWith('capitulo-01.mp3'), 'R18 a Calidad download lives under the full name');

    /* a mid-chapter switch keeps the second and the play state */
    win.__p29Test.play.start(BOOK, 0);
    await h.tick(150);
    h.audio.currentTime = 123;
    T.rate.set('lite');
    await h.tick(80);
    s.check((h.audio.getAttribute('src') || h.audio.src || '').includes('-64.mp3'), 'R19 the loaded chapter swaps to its light twin');
    h.audio.dispatchEvent(new win.Event('loadedmetadata'));
    await h.tick(40);
    const st = win.__p29Test.play.state();
    s.eq(st.t, 123, 'R20 …at the same second the listener left');
    s.eq(st.paused, false, 'R21 …still playing, as it was');

    /* the read-along never notices: same maps, same paragraph */
    const paraFull = win.__p29Test.find.para(0, 100);
    T.rate.set('full');
    await h.tick(60);
    const paraBack = win.__p29Test.find.para(0, 100);
    s.eq(paraBack, paraFull, 'R22 the paragraph under a given second is the same at either weight');

    /* R23 REVERSED in part (Victor's ruling, 2027-01-01 — shell
       72): the room now DOES hear about the host's playback
       speed — ltState publishes it, ltPublish carries it, and
       guests follow it; Phase 26's rate-free room is gone.
       What the room still never hears about is the DATA rate:
       Calidad/Ligera stays this device's alone, and the LT
       source never touches S.rate. */
    const ltRegion = html.slice(html.indexOf('function ltState(){'), html.indexOf('function ltOnSegment()'));
    s.check(ltRegion.length > 100 && /rate:speedBase\(\)/.test(ltRegion) && /rate:st\.rate/.test(ltRegion),
      'R23 ltState publishes the host\'s playback rate and ltPublish carries it — rooms follow the host\'s speed (Victor\'s ruling, 2027-01-01)');
    s.check(!/S\.rate\b/.test(ltRegion), 'R23b the room still never hears about the data rate — Calidad/Ligera stays this device\'s alone');
  }

  /* the road chooses for the session — and only for the session */
  {
    const h = await boot({ connection: { effectiveType: '3g' } });
    const T = h.win.__p40Test;
    s.eq(T.rate.mode(), 'lite', 'R24 a 3g road defaults the session to Ligera');
    s.eq(T.rate.state().rateSet, false, 'R25 …without pretending the listener chose');
    s.eq(T.seg.src(SEG), SEG.src.replace(/\.mp3$/, '-64.mp3'), 'R26 the light file is what plays');
  }
  {
    const h = await boot({ connection: { saveData: true } });
    s.eq(h.win.__p40Test.rate.mode(), 'lite', 'R27 the data-saver defaults to Ligera too');
  }
  {
    const h = await boot({ connection: { effectiveType: '4g' } });
    s.eq(h.win.__p40Test.rate.mode(), 'full', 'R28 a fast road pours Calidad');
  }
  {
    const h = await boot({ connection: { effectiveType: '2g' }, storage: { rate: 'full', rateSet: true } });
    s.eq(h.win.__p40Test.rate.mode(), 'full', 'R29 an explicit Calidad outranks even a 2g road');
  }
  {
    const h = await boot({ storage: { rate: 'lite', rateSet: true } });
    s.eq(h.win.__p40Test.rate.mode(), 'lite', 'R30 a stored Ligera holds on any link');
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
})();
