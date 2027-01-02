'use strict';
/* Phase 58 suite — shell 72: Listen Together rooms follow the
   HOST's speed (Victor's ruling, 2027-01-01 — a deliberate
   reversal of Phase 26's rate-free room, which shell 71 had
   preserved; test40's R23 and test57's L7 were rewritten to
   assert the new rule, never silently dropped).
   R the host publishes its playback rate in the room state,
     and a mid-session speed change rides the next publish.
   V the published rate is validated against the house list —
     a room cannot invent speeds; a pre-72 doc (no rate) reads
     as 1×, the rate the old projection silently assumed.
   G a guest follows: on apply the element takes the host's
     rate (its own stored speed untouched); the projection
     (ltExpected) advances at the host's rate; the drift tick
     settles around the host's rate as its base; a later
     snapshot at a new host rate moves the guest again.
   X the exits restore: stepping out hands the working base
     back to the guest's own speed, rejoining hands it to the
     host again, and leaving the room restores the guest's
     own speed on the element.
   C shell 71's clamp still bounds the target with a host
     rate in play (the overshoot that churned La Torre EN
     chapter 5's tail). */
const { boot, suite } = require('./boot');
const TORRE = 'la-torre-que-quiso-celebrar';

(async () => {
  const s = suite('test58');

  /* ---------- R + V: the host publishes, the rate is validated ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const LT = win.__p17Test.lt, B = win.__p58Test;
    win.__p29Test.play.start(TORRE, 0);
    await h.tick(300);
    LT.host();
    await h.tick(120);
    LT.publish(); /* read the publish itself, not the presence touch that follows it in the log */
    const writes = () => h.fbLog.filter(e => e.path.indexOf('rooms/') === 0);
    let last = writes().pop();
    s.check(last && last.data && last.data.rate === 1, 'R1 a fresh host publishes its rate (1× by default)');
    win.__p26Test.speed.set(1.25);
    LT.publish();
    last = writes().pop();
    s.eq(last && last.data && last.data.rate, 1.25, 'R2 the host\'s chosen speed (1.25×) rides the publish');
    win.__p26Test.speed.set(1.5);
    LT.publish();
    last = writes().pop();
    s.eq(last && last.data && last.data.rate, 1.5, 'R3 a mid-session speed change rides the next publish');
    s.eq(B.rateOf({ rate: 1.75 }), 1.75, 'V1 a published rate on the house list reads as itself');
    s.eq(B.rateOf({ rate: 3 }), 1, 'V2 an off-list rate reads as 1× — the room cannot invent speeds');
    s.eq(B.rateOf({}), 1, 'V3 a doc with no rate (a pre-72 room) reads as 1×');
    s.eq(B.rateOf(null), 1, 'V4 no doc, 1×');
    LT.end();
    h.dom.window.close();
  }

  /* ---------- G: the guest follows ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const LT = win.__p17Test.lt, SP = win.__p26Test.speed, B = win.__p58Test;
    win.__p29Test.play.start(TORRE, 0);
    await h.tick(300);
    LT.join('SALA58');
    await h.tick(150);
    s.eq(B.base(), 1, 'G1 before any snapshot the working base is the guest\'s own (1×)');
    const snap = { book: TORRE, lang: 'en', seg: 4, chapter: 5, pos: 100, playing: true, at: Date.now(), closed: false, hostName: 'Victor (DM)', rate: 1.25 };
    LT.apply(snap);
    await h.tick(250);
    s.eq(win.__p29Test.play.state().ch, 5, 'G2 the guest stands on EN chapter 5');
    s.eq(h.audio.playbackRate, 1.25, 'G3 the element takes the host\'s rate on apply');
    s.eq(SP.value(), 1, 'G4 ...while the guest\'s own stored speed stays 1× — following is not choosing');
    s.eq(B.base(), 1.25, 'G5 the working base inside the room is the host\'s rate');
    const e = LT.expected({ pos: 100, playing: true, at: Date.now() - 10000, rate: 1.25 });
    s.check(e > 111.5 && e < 113.5, 'G6 the projection advances at the host\'s rate (100 + 10 s × 1.25 ≈ 112.5, got ' + e + ')');
    const eOld = LT.expected({ pos: 100, playing: true, at: Date.now() - 10000 });
    s.check(eOld > 109 && eOld < 111, 'G7 a snapshot with no rate projects at 1×, as the old code silently did');
    LT.apply(Object.assign({}, snap, { pos: 200, at: Date.now(), rate: 1.5 }));
    await h.tick(150);
    s.eq(h.audio.playbackRate, 1.5, 'G8 a new host rate moves the guest on the next snapshot');
    h.audio.currentTime = 0;
    LT.drift();
    s.eq(h.audio.playbackRate, 1.5, 'G9 a hard drift seek re-settles the element at the host\'s rate');
    s.check(Math.abs(h.audio.currentTime - 200) < 3, 'G10 ...and lands on the projected place (got ' + h.audio.currentTime + ')');
    LT.leave();
    h.dom.window.close();
  }

  /* ---------- X: the exits restore ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const LT = win.__p17Test.lt, SP = win.__p26Test.speed, B = win.__p58Test;
    SP.set(0.75); /* the guest's own choice, made before the room */
    win.__p29Test.play.start(TORRE, 0);
    await h.tick(300);
    LT.join('SALA58');
    await h.tick(150);
    LT.apply({ book: TORRE, lang: 'en', seg: 4, chapter: 5, pos: 100, playing: true, at: Date.now(), closed: false, hostName: 'Victor (DM)', rate: 1.25 });
    await h.tick(250);
    s.eq(h.audio.playbackRate, 1.25, 'X1 in the room the element runs at the host\'s 1.25×, not the guest\'s 0.75×');
    s.eq(SP.value(), 0.75, 'X2 the guest\'s stored speed is still their own 0.75×');
    LT.press(); /* playing → steps out */
    s.eq(B.base(), 0.75, 'X3 stepped out, the working base is the guest\'s own again');
    LT.rejoin();
    await h.tick(150);
    s.eq(h.audio.playbackRate, 1.25, 'X4 rejoining hands the element back to the host\'s rate');
    LT.leave();
    s.eq(h.audio.playbackRate, 0.75, 'X5 leaving the room restores the guest\'s own speed on the element');
    s.eq(B.base(), 0.75, 'X6 outside a room the working base is the listener\'s own');
    h.dom.window.close();
  }

  /* ---------- C: the clamp still bounds, rate in play ---------- */
  {
    const h = await boot({ firebase: true });
    const { win } = h;
    const LT = win.__p17Test.lt;
    win.__p29Test.play.start(TORRE, 0);
    await h.tick(300);
    LT.join('SALA58');
    await h.tick(150);
    /* EN ch.5 declares 1376 s; at the host's 1.25× the raw
       projection (1370 + 20 s × 1.25 = 1395) overshoots by 19 s. */
    LT.apply({ book: TORRE, lang: 'en', seg: 4, chapter: 5, pos: 1370, playing: true, at: Date.now() - 20000, closed: false, hostName: 'Victor (DM)', rate: 1.25 });
    await h.tick(250);
    s.eq(win.__p29Test.play.state().ch, 5, 'C1 the guest stands on EN chapter 5');
    h.audio.currentTime = 1000;
    LT.drift();
    s.eq(h.audio.currentTime, 1376, 'C2 with a host rate in play the drift seek still stops at the segment end');
    s.eq(h.audio.playbackRate, 1.25, 'C3 ...at the host\'s rate');
    LT.leave();
    h.dom.window.close();
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
