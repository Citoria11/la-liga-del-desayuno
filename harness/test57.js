'use strict';
/* Phase 57 suite — shell 71: the reader's feet, the Guide's
   numbers, and a narration that recovers.
   Three audited defects, one cosmetic ruling:
   N the reader navigation — the chapter select keyed its
     disabled state on a `soon` key no package uses (unreleased
     chapters stood selectable, unlabelled), and Prev/Next
     stepped onto «En camino» placeholders one press at a time.
     Both now follow the map's rule (chSoon): the select
     disables + tags what is unreleased, and the feet step to
     the nearest RELEASED chapter, vanishing at the released
     range's ends.
   H the reader header — the Guide counts its Prologue as
     chapter 1, so «Capítulo Uno» wore "Capítulo 2 de 6". The
     header now agrees with the titles: a prologue stands
     unnumbered, content chapters carry their own number over
     the content count («Capítulo 1 de 5» / "Chapter 1 of 5").
     Books without a prologue read exactly as before.
   L Listen Together — a guest's target is clamped to the
     segment's own duration, so an overshooting snapshot can
     no longer seek past the end and churn. (The audit's
     host-rate publishing was NOT adopted: Phase 26 pinned
     the room rate-free — each device's speed is its own —
     and test40's R23 guards it; the clamp plus the watchdog
     carry the audit's confirmed mechanisms.)
   W the stall watchdog (shelfx.js, Split Step 5) — a
     mid-stream hang fires neither `error` nor `ended`; the
     watchdog re-runs the source walk at the frozen position
     after 7 s without progress, at most 3 consecutive times
     per segment, re-armed by any progress.
   T La Torre's ES segment titles for chapters 4–6 carry their
     chapter prefixes, matching the package's chapter titles. */
const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const SITE = path.join(__dirname, '..', 'docs');
const TORRE = 'la-torre-que-quiso-celebrar';
const GUIA = 'la-guia-de-prismeer';
const CARN = 'carnival-stories';

async function openReader(h, id) {
  const { doc, win } = h;
  win.goTab('libro');
  await h.tick(150);
  const open = doc.querySelector('button[data-act="read"][data-id="' + id + '"]');
  if (open) open.click();
  await h.tick(350);
}
function progText(doc) { const el = doc.querySelector('.readerprog'); return el ? el.textContent : ''; }
function pickChapter(h, n) {
  const sel = h.doc.getElementById('bkChap');
  sel.value = String(n);
  sel.dispatchEvent(new h.win.Event('change', { bubbles: true }));
}

(async () => {
  const s = suite('test57');

  /* ---------- T: the package's own titles ---------- */
  {
    const pkg = JSON.parse(readRepo('la-torre.book.json').toString('utf8'));
    const chap = {}; pkg.chapters.es.forEach(c => { chap[c.n] = c.title; });
    s.check(pkg.segments.es.every(sg => sg.title === chap[sg.chapter]),
      'T1 every ES segment title matches its chapter title');
    s.eq(pkg.segments.es[3].title, 'Capítulo Cuatro — Una torre de amigos', 'T2 ch.4 segment carries its prefix');
    s.eq(pkg.segments.es[4].title, 'Capítulo Cinco — La caza de la estrella', 'T3 ch.5 segment carries its prefix');
    s.eq(pkg.segments.es[5].title, 'Capítulo Seis — Nadie come solo', 'T4 ch.6 segment carries its prefix');
  }

  /* ---------- N: Carnival — the feet skip the unreleased ---------- */
  {
    const h = await boot({});
    const { doc } = h;
    await openReader(h, CARN);
    s.check(progText(doc).includes('Capítulo 1 de 7'), 'N1 Carnival opens at Hora Uno (1 de 7): ' + progText(doc).trim());
    s.check(!doc.getElementById('bkPrev'), 'N2 no Prev at the first released chapter');
    const nx = doc.getElementById('bkNext');
    s.check(!!nx, 'N3 Next stands at Hora Uno');
    const sel = doc.getElementById('bkChap');
    const opt = v => [...sel.options].find(o => o.value === String(v));
    s.check(opt(2).disabled && opt(2).textContent.includes('En camino'), 'N4 Hora Dos stands disabled + tagged in the select');
    s.check(opt(3).disabled && opt(3).textContent.includes('En camino'), 'N5 Hora Tres stands disabled + tagged in the select');
    s.check(!opt(4).disabled, 'N6 Hora Cuatro stands selectable');
    nx.click();
    await h.tick(250);
    s.check(progText(doc).includes('Capítulo 4 de 7'), 'N7 one Next press lands on Hora Cuatro, over the gap: ' + progText(doc).trim());
    s.check(!doc.getElementById('bkNext'), 'N8 no Next past the last released chapter (5–7 en camino)');
    const pv = doc.getElementById('bkPrev');
    s.check(!!pv, 'N9 Prev stands at Hora Cuatro');
    pv.click();
    await h.tick(250);
    s.check(progText(doc).includes('Capítulo 1 de 7'), 'N10 one Prev press returns to Hora Uno');
    h.dom.window.close();
  }

  /* ---------- H: the Guide's header agrees with its titles ---------- */
  {
    const h = await boot({});
    const { doc } = h;
    await openReader(h, GUIA);
    s.check(progText(doc).includes('Prólogo') && !progText(doc).includes('de 6'),
      'H1 the Prologue stands unnumbered: ' + progText(doc).trim());
    pickChapter(h, 2);
    await h.tick(250);
    s.check(progText(doc).includes('Capítulo 1 de 5'), 'H2 «Capítulo Uno» reads Capítulo 1 de 5: ' + progText(doc).trim());
    h.dom.window.close();
  }
  {
    const h = await boot({});
    const { doc, win } = h;
    if (win.setLang) win.setLang('en'); else doc.getElementById('langEn').click();
    await h.tick(200);
    await openReader(h, GUIA);
    s.check(progText(doc).includes('Prologue') && !progText(doc).includes('of 6'),
      'H3 the Prologue stands unnumbered in EN: ' + progText(doc).trim());
    pickChapter(h, 2);
    await h.tick(250);
    s.check(progText(doc).includes('Chapter 1 of 5'), 'H4 "Chapter One" reads Chapter 1 of 5: ' + progText(doc).trim());
    h.dom.window.close();
  }
  {
    const h = await boot({});
    const { doc } = h;
    await openReader(h, TORRE);
    s.check(progText(doc).includes('Capítulo 1 de 6'), 'H5 a prologue-less book reads as before: ' + progText(doc).trim());
    h.dom.window.close();
  }

  /* ---------- L: Listen Together — rate + clamp ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const LT = win.__p17Test.lt, W = win.__p57Test;
    const e1 = LT.expected({ pos: 100, playing: true, at: Date.now() - 10000 });
    s.check(e1 > 108.5 && e1 < 111.5, 'L1 the guest projects a playing snapshot forward with the clock (100 + 10 s, got ' + e1 + ')');
    const e2 = LT.expected({ pos: 100, playing: false, at: Date.now() - 10000 });
    s.eq(e2, 100, 'L2 a paused snapshot projects nowhere');
    s.eq(W.clamp(1500, { duration: 1376 }), 1376, 'L3 the clamp holds a target at the segment end');
    s.eq(W.clamp(-5, { duration: 10 }), 0, 'L4 ...and at zero below');
    s.eq(W.clamp(50, {}), 50, 'L5 no declared duration, no clamp');
    s.eq(W.clamp(50, null), 50, 'L6 no segment, no clamp');
    /* Phase 26's pin, reaffirmed in 57: the room stays
       rate-free — each device's speed is its own choice, and
       the heartbeat + drift nudges bound the divergence. The
       audit's host-rate proposal was weighed and not adopted;
       the clamp and the watchdog carry its confirmed fixes. */
    win.__p29Test.play.start(TORRE, 0);
    await h.tick(300);
    LT.host();
    await h.tick(120);
    h.audio.playbackRate = 1.25;
    LT.publish();
    const writes = h.fbLog.filter(e => e.path.indexOf('rooms/') === 0);
    const last = writes[writes.length - 1];
    s.check(last && last.data && !('rate' in last.data), 'L7 the room carries no rate — the choice stays this device\'s alone');
    LT.end();
    h.dom.window.close();
  }
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const LT = win.__p17Test.lt;
    win.__p29Test.play.start(TORRE, 0);
    await h.tick(300);
    LT.join('SALA57');
    await h.tick(150);
    /* EN ch.5 declares 1376 s; the snapshot's raw projection
       (1370 + 20 s) overshoots the end by 14 s. */
    LT.apply({ book: TORRE, lang: 'en', seg: 4, chapter: 5, pos: 1370, playing: true, at: Date.now() - 20000, closed: false, hostName: 'Victor (DM)' });
    await h.tick(250);
    s.eq(win.__p29Test.play.state().ch, 5, 'L8 the guest stands on EN chapter 5');
    h.audio.currentTime = 1000;
    LT.drift();
    s.eq(h.audio.currentTime, 1376, 'L9 the drift seek stops at the segment end, never past it');
    LT.leave();
    h.dom.window.close();
  }

  /* ---------- W: the stall watchdog ---------- */
  {
    const h = await boot({});
    const { win } = h;
    const W = win.__p57Test.stall;
    win.__p29Test.play.start(TORRE, 0);
    await h.tick(300);
    if (h.audio.paused) await h.audio.play();
    s.eq(win.__p29Test.play.state().book, TORRE, 'W1 playback stands on La Torre');
    h.audio.currentTime = 42;
    const t0 = Date.now();
    W.tick(t0);
    s.eq(W.state().last, 42, 'W2 the first sight arms the watch');
    s.eq(W.state().tries, 0, 'W3 ...with no recovery yet');
    W.tick(t0 + 3000);
    s.eq(W.state().tries, 0, 'W4 three frozen seconds are still just a breath');
    W.tick(t0 + 8000);
    s.eq(W.state().tries, 1, 'W5 seven frozen seconds run the source walk');
    W.tick(t0 + 16000);
    s.eq(W.state().tries, 2, 'W6 a still-frozen stream recovers again');
    W.tick(t0 + 24000);
    s.eq(W.state().tries, 3, 'W7 ...and a third time');
    W.tick(t0 + 32000);
    s.eq(W.state().tries, 3, 'W8 the cap holds: no fourth hammering');
    h.audio.currentTime = 90;
    W.tick(t0 + 33000);
    s.eq(W.state().tries, 0, 'W9 progress re-arms the watch');
    s.eq(W.state().last, 90, 'W10 ...at the new position');
    h.audio.pause();
    W.tick(t0 + 41000);
    s.eq(W.state().last, -1, 'W11 a pause stands the watch down');
    h.dom.window.close();
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
