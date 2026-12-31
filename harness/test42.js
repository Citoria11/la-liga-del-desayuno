'use strict';
/* Phase 42 suite — the second door (2026-12-30).
   The tavern lived on one road only: GitHub Pages. Dec 30
   proved what that costs — one carrier's route to one host
   black-holed (Phase 41) while every other road stood, and the
   owner's own phone could not reach his books on mobile data.
   Phase 42 stands a second door on Firebase Hosting (Google's
   network): the same repo, mirrored by a keyless GitHub
   Actions workflow (Workload Identity Federation — no
   service-account key exists), plus a small block in Comunidad
   beside the install kit that offers whichever door you did
   NOT arrive through. Behind both doors: the same books, the
   same Firebase home — one account, one progress.
   Groups: F the firebase.json contract (site, public root,
   the ignore fence, the cache headers that keep shells and
   data fresh, and NO firestore section — the rules are not
   this config's business) · W the workflow (the exact WIF
   provider and deployer account, both triggers, the deploy
   command — and no key material anywhere) · D the door block
   (the host chooses the OTHER door, in both directions and
   from the firebaseapp twin; an unknown host gets no block;
   the rendered block stands in Comunidad immediately after
   the install kit, in both languages) · V the trio (version read from version.json).
   The console-side facts (Hosting site created, authorized
   domains added, deployer account + WIF pool granted) were
   done in the Firebase/Google consoles and are recorded in
   BUILD-NOTES; this suite pins everything that ships in the
   repo. The first real deploy is triggered centrally — the
   suite proves the workflow FILE, not the run. */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo, readRoot } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const GH_DOOR = 'https://citoria11.github.io/la-liga-del-desayuno/';
const FB_DOOR = 'https://la-liga-del-desayuno.web.app';

(async () => {
  const s = suite('test42');
  const html = readRepo('index.html').toString('utf8');
  const sw = readRepo('sw.js').toString('utf8');

  /* ---------- F: firebase.json ---------- */
  {
    let cfg = null;
    try { cfg = JSON.parse(readRoot('firebase.json').toString('utf8')); } catch (e) {}
    s.check(!!cfg, 'F1 firebase.json parses');
    const h = (cfg && cfg.hosting) || {};
    s.eq(h.site, 'la-liga-del-desayuno', 'F2 the hosting site is the tavern’s own');
    s.eq(h.public, 'docs', 'F3 the public root is docs/ — the same tree Pages serves (Phase 49 Stage 2)');
    const ignore = h.ignore || [];
    for (const need of ['firebase.json', '.github/**', 'harness/**', 'v4-staging/**', 'space-bodies/**',
                        '**/*.md', '**/*.py', 'insights-seed.json', 'firestore.rules', '.git/**', '.firebase/**']) {
      s.check(ignore.includes(need), 'F4 the ignore fence keeps out: ' + need);
    }
    const headers = {};
    for (const rule of (h.headers || [])) {
      for (const kv of (rule.headers || [])) headers[rule.source + '|' + kv.key] = kv.value;
    }
    s.eq(headers['/version.json|Cache-Control'], 'no-cache, no-store, must-revalidate',
      'F5 version.json is never cached — the update probe stays honest');
    s.eq(headers['/sw.js|Cache-Control'], 'no-cache, no-store, must-revalidate',
      'F6 sw.js is never cached — a new worker is seen at once');
    for (const data of ['/library.json', '/campaign.json', '/*.book.json', '/voices.json', '/readalong.json']) {
      s.eq(headers[data + '|Cache-Control'], 'no-cache', 'F7 data stays revalidating: ' + data);
    }
    s.check(!('firestore' in (cfg || {})), 'F8 no firestore section — this config never deploys the rules');
  }

  /* ---------- W: the mirror workflow ---------- */
  {
    const wf = readRoot('.github/workflows/firebase-mirror.yml');
    s.check(!!wf, 'W1 the workflow file exists');
    const y = wf ? wf.toString('utf8') : '';
    s.check(y.includes('name: Mirror to Firebase Hosting'), 'W2 the workflow carries its name');
    s.check(y.includes('workflow_dispatch'), 'W3 …and a manual trigger');
    s.check(/push:[\s\S]*?paths:\s*\["docs\/version\.json"\]/.test(y), 'W4 …and a push trigger on docs/version.json alone');
    s.check(y.includes('actions/checkout@v4'), 'W5 checkout v4');
    s.check(y.includes('google-github-actions/auth@v2'), 'W6 the keyless auth step');
    s.check(y.includes('projects/416060125869/locations/global/workloadIdentityPools/github-pool/providers/github-provider'),
      'W7 the exact Workload Identity provider');
    s.check(y.includes('github-hosting-deployer@la-liga-del-desayuno.iam.gserviceaccount.com'),
      'W8 the exact deployer service account');
    s.check(y.includes('actions/setup-node@v4') && y.includes('node-version: 20'), 'W9 Node 20 is set up');
    s.check(y.includes('npm install -g firebase-tools'), 'W10 firebase-tools is installed');
    s.check(y.includes('firebase deploy --only hosting --project la-liga-del-desayuno --non-interactive'),
      'W11 the deploy command, hosting only');
    s.check(!/BEGIN [A-Z ]*PRIVATE KEY/.test(y) && !y.includes('private_key') && !y.includes('secrets.'),
      'W12 no key material, no secrets — the deploy is keyless by design');
  }

  /* ---------- D: the other door ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const T = win.__p42Test;
    s.check(!!T, 'D1 __p42Test hooks present');
    s.eq(T.other('citoria11.github.io'), FB_DOOR, 'D2 from the GitHub door, the other door is Firebase');
    s.eq(T.other('la-liga-del-desayuno.web.app'), GH_DOOR, 'D3 from the Firebase door, the other door is GitHub');
    s.eq(T.other('la-liga-del-desayuno.firebaseapp.com'), GH_DOOR, 'D4 …and the firebaseapp twin points home too');
    s.eq(T.other('example.org'), null, 'D5 an unknown host is offered no door');
    s.eq(T.other(), FB_DOOR, 'D6 the live host (the harness boots on github.io) agrees');
    s.check(T.html('la-liga-del-desayuno.web.app').includes('href="' + GH_DOOR + '"'),
      'D7 the block rendered for a Firebase arrival links to GitHub');
    s.check(T.html('citoria11.github.io').includes('href="' + FB_DOOR + '"'),
      'D8 …and for a GitHub arrival links to Firebase');
    s.eq(T.html('example.org'), '', 'D9 no block at all for an unknown host');

    win.goTab('comunidad');
    await h.tick(150);
    const door = doc.getElementById('doorBoard');
    s.check(!!door, 'D10 the door block stands in Comunidad');
    const link = door && door.querySelector('a.btn');
    s.eq(link && link.getAttribute('href'), FB_DOOR, 'D11 …linking to the Firebase door from here');
    s.check(!!door && door.textContent.includes('La otra puerta'), 'D12 …titled in the house tongue');
    const inst = doc.getElementById('instBoard');
    s.check(!!inst, 'D13 the install kit stands beside it');
    s.check(!!inst && !!door && !!(inst.compareDocumentPosition(door) & win.Node.DOCUMENT_POSITION_FOLLOWING),
      'D14 the door stands immediately in the install kit’s wake');
    win.setLang('en');
    await h.tick(120);
    const doorEn = doc.getElementById('doorBoard');
    s.check(!!doorEn && doorEn.textContent.includes('The other door'), 'D15 …and in English when the house speaks English');
    s.eq(doorEn && doorEn.querySelector('a.btn') && doorEn.querySelector('a.btn').getAttribute('href'), FB_DOOR,
      'D16 the link survives the language switch');
    h.dom.window.close();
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
