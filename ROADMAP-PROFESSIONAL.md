# ROADMAP — From Feature-Packed to Professional

**La Liga del Desayuno · Biblioteca** — internal planning document for Victor and K.
Written 2026-12-30, against shell v35 / Phase 28. Every "where we stand" claim below was
verified in the code (`index.html`, `sw.js`, `campaign.json`, `BUILD-NOTES.md`), not assumed.
Benchmark claims cite their sources inline.

---

## 1. Where we stand

### What this app genuinely is

In eight days the biblioteca went from a blocked Muse Space to a bilingual, self-hosted,
self-updating PWA with: multi-voice audiobooks with **word-level read-along sync** in two
languages, a synced group-listening room (Listen Together), private player corners with real
Google sign-in, a PIN-gated DM corner, polls, a predictions game, a guestbook, a campaign
diary, a living pixel-tavern, a per-version What's New system, and a weekly machine that
turns a Discord recording into next week's book. That is not a toy feature list. Parts of it
are ahead of the commercial field: Audible's standard player does not offer word-by-word
read-along to ordinary listeners, and no mainstream audiobook app offers a
conductor-and-guests synced room at all.

### Genuine strengths (keep, protect)

- **Read-along is the crown jewel.** Real forced-alignment word timings (96–98% direct
  match), two modes, soft washes, correct at any playback speed. This is the feature a
  professional reviewer would stop and stare at.
- **Degradation discipline.** The site works 100% with Firebase unreachable; anonymous
  browsing never blocks reading/listening; every failure this week got a designed fallback,
  not an error page.
- **The update machine.** Network-first shell + content data, a version probe, a changelog
  with a standing "no entry, no ship" rule. Most small-team PWAs never solve updates this
  cleanly (and Phase 28 shows we learned the failure mode the hard way, then fixed the class).
- **Regression culture.** Every phase ships with a local harness suite (296 checks on the
  last combined run) and a written phase chapter. The *process* is already professional.
- **Spoiler quarantine and source-of-truth rules** are product design, not accidents — the
  app knows what it must never say, and to whom.

### The honest gap

The app was built **feature-first, at sprint speed, by adding rooms to a tavern**. A
professional reviewer would not complain about what's missing from the feature list — they
would complain that several *basics of the core job* (listening to a book, on a phone, in
the real world) are thinner than the exotic features around them, that the audio itself is
unmastered, and that the operation is **blind**: every defect this week — the blinking
chrome, the stale What's New data, the dead sign-in button, the desynced reader — was
discovered by Victor, on his phone, after shipping. The app has a world-class feature
surface and a hobbyist's feedback loop.

### The three most damaging gaps

1. **The listening basics are incomplete, and "offline" is a polite fiction.**
   There is **no sleep timer** and **no ±30-second skip** — verified: zero matches in
   7,666 lines. Prev/Next jump whole segments; inside a 25-minute chapter the only
   fine control is dragging a slider on a phone screen. Meanwhile the service worker
   **deliberately never caches audio** (`destination === 'audio'` returns early in
   `sw.js`), so the book streams or it doesn't play: a dead zone, a plane, a metro tunnel
   ends the chapter. For an app whose marquee scenes are a walk, a commute, and two people
   listening in bed, these are not niceties — they are the job. Audible ships all three
   (sleep timer with end-of-chapter option, 30 s skips adjustable 10 s–5 min, downloads)
   as table stakes ([App Store feature story](https://apps.apple.com/gb/iphone/story/id1618801335);
   [player anatomy](https://readtm.com/in-app-player-interface-explained/)).

2. **The audio is unmastered.** Nothing in the pipeline measures loudness. The TTS renders
   go out as they come; the only "loudness" work in 28 phases is a *playback* gain node
   (default 1.35×, Phase 10) — a volume knob compensating for unmeasured files. The
   professional standard is a per-file spec: ACX (Audible's own production arm) requires
   every file at −23 to −18 dB RMS, peaks ≤ −3 dB, noise floor ≤ −60 dB, precisely so
   "listeners don't have to change the volume between chapters"
   ([ACX mastering guide](https://www.acx.com/mp/blog/mastering-audiobooks-with-alex-the-audio-scientist);
   [requirements explained](https://audiobook.tools/guides/acx-requirements)). Our chapters
   have never been measured against any of those numbers, in either language, and v4's
   re-renders re-rolled the same dice.

3. **We are blind and the house is one room.** There is **no error telemetry and no usage
   signal of any kind** (no `window.onerror` handler ships; the only `onerror`s are an
   audio-element listener and an image fallback). K cannot answer "did anyone open their
   corner this week?" or "what broke on Arlet's phone?" — and the privacy-respecting
   choice to keep Firebase Analytics off was never replaced with anything. Structurally,
   everything lives in **one 437 KB, 7,666-line `index.html`** with no module split: every
   phase edits the same file, and the harness suites are the only thing between an edit
   and a party-wide outage. Add the small tells a reviewer spots in minutes — a leftover
   `test.html` in the production repo, manifest icons hot-linked to Google Drive
   thumbnails, zero `<h1>` elements — and the picture is consistent: *the experience was
   QA'd; the operation wasn't.*

A close fourth, developed in Route 5: **light-theme gold text (#a87c22 on #e9d8b4)
measures 2.68:1 contrast** — below even the 3:1 large-text floor, let alone the 4.5:1
WCAG AA requires for normal text. The tavern's signature color is, in daylight mode,
quietly illegible for labels and links.

---

## 2. Improvement routes

Effort key: **S** = one phase / hours. **M** = several phases / a focused day.
**L** = a project of its own. Impact is judged for *this* app's actual users:
five players, one DM, two languages, phones first.

---

### Route 1 — Listening craft: finish the player

**What the best do.** Audible's player is the reference: ±30 s skip buttons flanking play
(intervals adjustable 10 s–5 min), a sleep timer with presets *and* an end-of-chapter
option that fades out gently, a chapter list one tap away, speed from 0.5×–3.5× in fine
steps, bookmarks/clips, and full Media Session integration so lock-screen and car controls
are first-class ([Audible manual, checked against Audible Help](https://billshometech.com/manuals/audible-and-audiobooks/);
[skip-interval settings](https://www.solveyourtech.com/how-to-change-rewind-and-fast-forward-intervals-in-the-iphone-audible-app/)).
Libby and Libro.fm match the same skeleton — it is the genre's grammar, not one app's flair.

**Where we stand.** Better than expected in places: Media Session metadata, position
state and action handlers are wired; prev/next segment with the >8 s restart convention;
speed 0.75–2× (Phase 26) with LT-aware drift math; next-segment prefetch; position resume
and cross-device progress sync; auto-unmute on deliberate play. Missing: **sleep timer,
±30 s skip, in-player chapter list, end-of-chapter stop**. The orb panel has a chapter
`<select>`, but the player itself can't show you the book's shape.

**Moves**
| Move | Impact | Effort |
|---|---|---|
| Sleep timer: presets (10/20/30/45/60 min) + **end of chapter**, gentle fade over the last ~10 s, state shown on the LT-style status line pattern; Media Session untouched | High — bedtime listening is a headline use case (the Chs 1–3 date) | S |
| ±30 s skip buttons flanking play in the full player (and seek actions on Media Session: `seekbackward`/`seekforward` handlers), interval fixed at 30 s v1 | High — the most-touched missing control | S |
| Chapter sheet in the player: list with durations, per-chapter progress, tap-to-jump (reuse the LT sheet pattern — it exists and is proven) | Medium-high — long chapters (24 min) are currently opaque | M |
| "Up next" line + auto-advance polish: when a chapter ends, the mini player names the next one | Low-medium | S |
| Car/big-button mode | Low for six known users — **skip** (see anti-goals) | — |

**Done looks like:** a listener in bed can start Ch. 4, set "end of chapter," rewind a
missed line with one tap, and never open the reader. Every Audible-muscle-memory control
is where the hand expects it.

---

### Route 2 — Sound craft: master the audio, then guard it in the pipeline

**What the best do.** Every professional audiobook is mastered to a loudness spec before
anyone hears it: ACX's −23…−18 dB RMS window, −3 dB peak ceiling, −60 dB noise floor,
consistent format across the title, room tone at head/tail
([ACX](https://www.acx.com/mp/blog/mastering-audiobooks-with-alex-the-audio-scientist)).
Podcasters use the LUFS cousin of the same idea (−16 LUFS stereo). The point isn't the
exact yardstick — it's that **loudness is measured per file, at production time, and a
file out of spec doesn't ship**.

**Where we stand.** Unmeasured end to end. TTS output levels vary by voice and chapter;
Phase 10's gain node (1.35× default, up to 1.6×) is a listener-side patch that also
*risks silence*: the notes themselves record that a MediaElementSource fed by a
cross-origin Drive alt source can mute a segment — the fallback path and the loudness
path fight each other. Chapter-boundary volume jumps are currently discovered by ear,
by Victor, at night.

**Moves**
| Move | Impact | Effort |
|---|---|---|
| Measure everything that exists: run RMS/peak/noise analysis (ffmpeg `astats`/`loudnorm` print) over all 12 La Torre v4 files + voice clips; publish the table in the production log | High — converts a suspicion into a spec sheet | S |
| Add a **mastering step to the pipeline**: normalize each render to a house spec (target ≈ −20 dB RMS, true peak ≤ −3 dB, two-pass loudnorm or RMS-normalize + limiter), *before* read-along alignment, so timings are computed on final files | High — every future book inherits it | M |
| Retro-master La Torre v4 files to the same spec and re-verify alignment offsets still hold (normalization doesn't change timing; prove it per chapter) | Medium-high | M |
| Retire the gain hack to a plain volume (keep the control, drop the 1.35 compensation once files are mastered); resolve the Drive-alt/WebAudio silence caveat by keeping gain on same-origin sources only | Medium | S |
| Chapter-head/tail consistency: consistent short room-tone/silence padding convention in renders | Low-medium | S |

**Done looks like:** the production log for every book carries a loudness table with all
files inside the house window; nobody touches volume between chapters, languages, or
voices; "the narrator is quieter than Groto" stops being a sentence anyone says.

---

### Route 3 — Reading craft: the book deserves the same finish as the player

**What the best do.** Kindle/Apple Books/Readwise Reader compete on typography and
place-keeping: a proper chapter list with progress per chapter, book-level % read,
margin notes attached to passages, themes that hold up in daylight, and position sync
that makes "where was I" a non-question (Whispersync is Audible/Kindle's flagship
promise — [App Store story](https://apps.apple.com/gb/iphone/story/id1618801335)).

**Where we stand.** Quietly strong: comfort pack (three fonts incl. a dyslexia stack,
three line spacings, night parchment), bookmarks with margin notes synced per-owner,
Ask the Chronicler search, per-language position memory, seamless mid-paragraph language
switching, "Previously" epigraphs, progress ring per book. Gaps: **no chapter list with
per-chapter state** in the reader (the orb select is a dropdown, not a map of the book);
**no book-level % read anywhere in the reader** (the ring lives on Inicio); margin notes
are paragraph-anchored but there's no single "my notes" view across a book; the light
theme's gold fails contrast (Route 5).

**Moves**
| Move | Impact | Effort |
|---|---|---|
| Reader chapter map: a sheet listing chapters with read state, current marker, and % — same data the player chapter sheet (Route 1) uses; build once, use in both | High | M |
| Book progress in the reader chrome: slim % + chapter x of y, always visible without opening the orb | Medium | S |
| "My bookmarks & notes" view per book (owner's own, from the corner data) | Medium | S |
| Reading-position confidence: when cloud and local disagree, the newer wins *visibly* ("Picked up from your other device") instead of silently | Low-medium | S |
| Typographic audit: measure (line length) on wide screens, hyphenation for justified ES text, widows in chapter openings | Low | S |

**Done looks like:** opening any book answers three questions at a glance — where am I,
how much is left, what did I mark — without opening a single panel.

---

### Route 4 — Performance, offline & install: make the PWA promise true

**What the best do.** web.dev's PWA checklist is the yardstick: fast at the 75th
percentile (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1), a custom offline experience,
installability with proper icons (192/512 + maskable), and caching strategies matched to
content type ([web.dev PWA checklist](https://web.dev/articles/pwa-checklist)). On iOS
specifically: push exists only for Home-Screen installs (16.4+), Safari-tab storage can
be evicted after ~7 days of non-use, and there is no `beforeinstallprompt` — install
must be *taught*, in-app, per platform
([iOS PWA status, Oct 2026](https://new.benhalpern.com/wavx_solutions_1c671328ad/pwas-on-iphone-what-works-and-what-does-not-october-2026-5cgf);
[limitations deep-dive](https://docs.bswen.com/blog/2026-03-12-safari-pwa-limitations-ios/)).

**Where we stand.** The update/cache architecture is genuinely good (Phase 15/28). But:
- **Audio is never cached** — offline listening does not exist (see Gap 1).
- **First load is heavy**: CORE precache ≈ 730 KB uncompressed (index.html 437 KB +
  readalong.json 254 KB + campaign.json 32 KB + …), plus the Firebase compat SDK from CDN,
  plus Google Fonts CSS. readalong.json is precached whole although it's per-book data.
- **Images are unoptimized**: covers at 822–855 KB, portraits 440–603 KB each, **zero
  WebP/AVIF, zero `srcset`** anywhere in the file.
- **Install is fragile and untaught**: manifest icons and the favicon point at Google
  Drive thumbnail URLs (a third party's cache stands between the party and their home
  screen icon); no maskable icon; **no install guidance in the app at all** (0 matches
  for any install wording); no `navigator.storage.persist()` call, so the
  progress/bookmarks of a Safari-tab user live under the 7-day eviction clock.
- No `apple-mobile-web-app-capable` meta; no Open Graph tags (shared links preview as
  bare URLs — for an app spread by WhatsApp link, the preview *is* the invitation).

**Moves**
| Move | Impact | Effort |
|---|---|---|
| **Offline chapters**: a Download control per book (and per chapter) that fetches segments into a dedicated runtime cache the SW *does* serve for audio; storage meter + delete; `navigator.storage.persist()` requested on first download. Cap the cache (~150 MB) with LRU | High — makes the PWA promise true for the core job | M |
| Self-host all icons (the repo already has `img/icon-512.jpg`): manifest 192/512 + maskable variant, local favicon + apple-touch-icon; delete the Drive URLs | Medium-high — removes a silent single point of failure | S |
| Install kit: an "Instala la taberna" card in Comunidad — Android: capture `beforeinstallprompt`; iOS: illustrated Share → Add to Home Screen steps; shown once, dismissible, in What's New style | Medium-high — install is also the *storage-safety* fix on iOS | M |
| Image diet: WebP (with JPG fallback) for covers/portraits/quote art at 2 sizes + `srcset`; covers ~850 KB → ~120 KB | Medium — first paint on mobile data | M |
| Split the precache: move readalong.json out of CORE (it's content data; network-first already covers it); lazy-load per-chapter word files only (already done); defer Firebase SDK until first social feature is touched | Medium | M |
| OG/Twitter meta with the ES cover + bilingual description | Low-medium — every WhatsApp share gets a face | S |
| A real-device pass: one mid-range Android + one iPhone, cold load on throttled 4G, timed; write the numbers down as the budget (LCP ≤ 2.5 s on Moto-class hardware) | Medium | S |

**Done looks like:** a player on a plane finishes the book; a new member installs from
an in-app guide in under a minute on either platform; cold start on a mid-range phone
beats the web.dev bars; the icon on the home screen is ours, served by us.

---

### Route 5 — Accessibility: the tavern door is wide, the step is high

**What the best do.** WCAG 2.2 AA is the professional floor: 4.5:1 text contrast
(3:1 large), 3:1 non-text contrast for controls and focus indicators, visible focus
(2.4.7), focus never obscured (2.4.11), targets ≥ 24×24 CSS px minimum with 44 px as
the touch design aim (2.5.8), status messages announced via live regions (4.1.3),
transcripts for prerecorded audio (1.2.1), and motion that can be paused or reduced
([WCAG 2.2 player checklist](https://ottcompliance.com/accessibility/wcag-for-streaming-apps);
[2.2 quick reference](https://designers.allthepossibles.com/docs/resources/reference--wcag-22-quick-reference)).

**Where we stand.** A better base than most hobby apps: 43 `aria-label`s, switches and
radiogroups done properly, `aria-live` regions exist, dialogs carry `role="dialog"` +
`aria-modal`, the tavern honors `prefers-reduced-motion`, tap targets were audited to
40–48 px in Phase 8, and — uniquely — **the entire book is its own transcript**, which
is more than 1.2.1 asks for. The failures are specific:
- **Contrast**: light-theme gold on parchment = **2.68:1** (fails AA for text at any
  size); gold is the label/link/accent color. Dark theme passes easily (7.27:1) — this
  is a light-mode token problem, not a palette problem.
- **Focus management**: dialogs/sheets (welcome, lightbox, LT sheet) have **no focus
  trap and no focus return** (2 programmatic `.focus()` calls in the whole app);
  focus-visible styling is one gold outline rule.
- **Structure**: **zero `<h1>`** (17 h2, 15 h3); `<html lang="es">` is static while the
  UI switches languages (it is corrected in 2 places in JS — verify it always tracks).
- **Targets**: several controls still sit at 26–38 px min-height (below the 44 px aim,
  some near the 24 px floor).
- **Announcements**: player state changes (chapter advanced, LT guest joined/left,
  speed changed) are visual-only; the 2 live regions aren't wired to them.

**Moves**
| Move | Impact | Effort |
|---|---|---|
| Fix the gold token in light mode: darken the *text-grade* gold to ≥ 4.5:1 on parchment (keep the decorative gold for borders/art); add a contrast assertion to the harness for every text token pair in both themes | High — affects every label, every day, in daylight | S |
| Focus discipline for the three overlays: initial focus, trap while open, return focus on close, Esc everywhere (welcome already has Esc; make it uniform) | Medium-high | M |
| Landmarks + headings: one h1 per window, skip-link, `<main>`/`<nav>` landmarks; lang attribute follows UI language | Medium | S |
| Wire live announcements: chapter changes, LT events, download completion, grade submitted — polite live region, bilingual | Medium | S |
| Target sweep: everything interactive ≥ 40 px, player controls ≥ 44 px | Medium | S |
| One screen-reader pass (TalkBack + VoiceOver) over the five core flows, findings logged as a phase | Medium | S |

**Done looks like:** an automated contrast gate in the harness, a keyboard-only user
can run the whole tavern, and a VoiceOver user hears the chapter change. AA on the core
flows, honestly scoped — not a badge, a checklist with names crossed off.

---

### Route 6 — The party layer: five friends, one weekly heartbeat

**What the best do.** Book-club apps retain on *rhythm and recognition*, not features:
Fable's engine is spoiler-safe, progress-gated chapter rooms (discussion appears when
*you* reach it), prompts placed at checkpoints, streaks, and shareable monthly "Wraps"
([Fable on the App Store](https://apps.apple.com/jp/app/fable-track-discuss-books/id1488170618?l=en-US&platform=watch);
[independent review](https://rankeno.com/apps/fable-book-club-tracker)). The transferable
insight for a group of six: **conversation attached to the exact passage, revealed at
each reader's own pace** — and a periodic recap that makes members feel seen.

**Where we stand.** The raw materials are unusually rich: quote wall with verified
quotes and art, chapter ❤ reactions, guestbook, polls, a prediction with a verdict,
in-character diary, DM grading with private unlocks, Listen Together. What's missing is
*connection between them*: reactions are anonymous aggregates; the diary lives in
corners nobody may visit; nothing notifies anyone about anything (no push — see
Route 4); the prediction's reveal depends on K remembering to set the verdict;
discoverability is carried by the guided first visit and What's New, but a returning
player gets no "since you've been gone" thread. Also honest: **we cannot currently
tell whether any of this is used** (Route 7).

**Moves**
| Move | Impact | Effort |
|---|---|---|
| **Passage-anchored reactions/comments**: extend the existing ❤ to optional one-line comments pinned to a paragraph, **revealed to each reader only when their progress passes that paragraph** (Fable's one great idea, at tavern scale; spoiler quarantine preserved by construction) | High — turns solitary reading into the club | L |
| "Since your last visit" strip on Inicio: new book/chapter, prediction result, guestbook signatures, a party member's diary entry flagged public — composed from data that already exists | High — the return-visit hook | M |
| Web push for exactly three events: new book published, prediction verdict, session-day reminder (opt-in per corner, installed-app only, honest iOS caveats surfaced in the copy) | Medium-high | M |
| Season wrap: after each book, an auto-composed shareable card per player — chapters heard, quotes on the wall, grade given, prediction record (the data all exists; it's a rendering) | Medium | M |
| Prediction lifecycle automation: verdict prompt lands in K's DM corner checklist the morning after a session (pipeline, not memory) | Low-medium | S |

**Done looks like:** a player who opens the app on a Tuesday finds the tavern *has been
alive without them* — a comment waiting at the paragraph they just reached, a verdict
settled, a signature in the book — and Sunday's session starts from the app, not from
zero.

---

### Route 7 — Foundations: see clearly, ship safely

**What the best do.** Professional teams instrument before they optimize: a lightweight
error beacon, a handful of product events, real-user performance numbers, and a deploy
pipeline where a bad build can't reach everyone at once (staged rollout, instant
rollback). None of this needs a vendor or a dashboard empire — it needs the *habit*.

**Where we stand.** Zero telemetry (Gap 3). The regression harnesses are excellent but
run on jsdom — **no real-browser or real-device gate exists**, which is exactly how a
phone-only blink, a webview sign-in failure, and a stale-cache changelog all shipped
in one week and were caught by the owner. The single-file architecture (437 KB,
7,666 lines) makes every edit global-risk; deploys are one connector push straight to
100% of the party; `test.html` sits in the production tree; the sync-snapshot JSON is
the only release ledger.

**Moves**
| Move | Impact | Effort |
|---|---|---|
| Error beacon: `window.onerror` + `unhandledrejection` → one Firestore doc per day (message, shell version, window, UA family; no personal data, no content), read from the DM corner | High — ends the era of Victor-as-QA | S |
| Five product events, counted not tracked: app opened, chapter finished, LT room joined, corner claimed, grade submitted — aggregate counters in Firestore, shown in the DM corner as "the tavern this week" | High — makes Routes 1–6 plannable on evidence | S |
| Pre-push device gate: the existing suites + one scripted real-browser pass at phone width (the fingerprint routine K already performs by hand, codified as a checklist in BUILD-NOTES) before any push is called "live" | High | S |
| Repo hygiene: remove `test.html` and stray check PNGs from the deployed tree; a `CHANGELOG` link from the footer already exists — add a one-line release note to the sync record per push (already the habit; formalize it) | Low | S |
| Split `index.html` by window into a small number of files with a tiny build/concat step (or ES modules), keeping the no-framework rule — *only after* the beacon exists, so the refactor is observable | Medium | L |
| Rollback drill: document (and rehearse once) the "revert to previous shell" path — the version trio makes this cheap; an unrehearsed rollback is a rumor | Medium | S |

**Done looks like:** when something breaks at the table, K already knows; when Victor
asks "is anyone using the corners?", the answer is a number; and a bad Tuesday build
is a drill, not an incident.

---

## 3. Proposed sequence

### Horizon 1 — NOW (the next 2–3 phases): stop failing at the core job
1. **Route 1 essentials**: sleep timer (with end-of-chapter) + ±30 s skips. *(S+S)*
2. **Route 2 measurement + mastering gate**: loudness table for the existing catalogue;
   mastering step wired into the book pipeline before the next book is produced. *(S+M)*
3. **Route 4 offline chapters + self-hosted icons + `storage.persist()`**. *(M+S)*
4. **Route 7 error beacon + five counters**. *(S)* — deliberately in Horizon 1, so every
   later route is planned with eyes open.

### Horizon 2 — NEXT (the professional layer)
5. **Route 5 accessibility pass**: contrast gate, focus discipline, headings/landmarks,
   live announcements, target sweep, one screen-reader pass. *(M)*
6. **Route 4 performance diet**: image WebP/srcset, precache split, install kit,
   OG meta, real-device budget numbers. *(M)*
7. **Routes 1+3 chapter map**: one chapter-list component serving player and reader,
   with per-chapter progress; book % in the reader chrome. *(M)*
   — **DONE: Phase 44, shell v51, 2026-12-30** (one derived component, two doors —
   player pill + reader chrome; the orb's select takes the same shared jump).
8. **Route 6 "since your last visit" strip + push for the three events.** *(M+M)*
   — **STRIP DONE: Phase 45, shell v52, 2026-12-30** (Inicio only, returning
   visitors, derived from local state alone: newer changelog entries by short
   title + the furthest-advanced book's progress; silence when nothing
   changed). The push half still waits on its Firebase console groundwork.

### Horizon 3 — LATER (distinction, only once the floor is solid)
9. **Route 6 passage-anchored comments** with progress-gated reveal. *(L)*
10. **Route 6 season wraps** per player, per book. *(M)*
11. **Route 7 index.html split**, with the beacon watching. *(L)*
12. The campaign-film screening room (already its own project — it slots here as a
    *presentation* of finished work, not a new system).

### Forward-audit moves (2026-12-30 evening — Victor approved the sequence whole)

1. **One-command phase pipeline** (Lens 2.1/2.2/2.7b): suite runner ×2 with diff,
   single-source version, size-pin check, deploy-verify for both doors, the
   fingerprint ledger, STATE.md. — **DONE: Phase 47, 2026-12-30** (rig phase, no
   shell bump; the app stays v53. Runner/stamper/deploy-verify in `harness/`,
   33 owed device checks ledgered, suites migrated to read version.json —
   proven by a scratch 53→54 bump the rig followed with zero suite edits.)
2. **The end-of-book moment** (Lens 1.1): completion surface + grade invitation
   at the finish, `chapter_finished`/`book_finished` counters. *(S — next.)*
3. **Served-root restructure** (Lens 2.5): site files only in the served tree. *(S–M)*
4. **Push for the three events** (Lens 1.2): console groundwork, opt-in after
   value, deep links. *(M)*
5. **Listen Together's session-day doorway** (Lens 1.3): one action on Inicio on
   session day + a shareable join link. *(S–M)*

**Phase 50 — the animation starter pack (Victor-approved 2026-12-31, shipped
same day, shell v55):** hearth life (embers + dust in the tavern canvas, the
cast breathing and stretching), the end-of-book ember rain over the Phase 48
sheet, and the shelf→reader cover morph (View Transitions, guarded). NOT one
of the five moves above — moves 4 and 5 remain the sequence's next work; the
weekly professional pass should not re-take this pack.

**Phase 51 — the Google sign-in fix (Victor-directed 2026-12-31, shipped
same day, shell v56):** popup-first sign-in in real browsers (redirect-first
survives only for standalone + webviews), the webview escape card where the
Google button used to dead-end, friendly known-code error copy, and the
authfail_* failure counters at the FB.stat seam. NOT one of the five moves
above — moves 4 and 5 remain the sequence's next work; the weekly
professional pass should not re-take this fix. index.html headroom is now
59 B: the Horizon 3 split conversation comes before the next feature phase.

**Phase 52 — the elegant sign-in fix (Victor-directed 2026-12-31, shipped
same day, shell v57):** Phase 51's doors all complete OUTSIDE the installed
app's storage room, so the downloaded app never saw the result. Google now
signs in by token (GIS renders its official button in-page; the ID token is
exchanged via signInWithCredential, session minted in-app; Phase 51's chain
is the fallback; webviews keep the escape card), the email door completes
in-app by pasting the link into the sent state, and a small diagnostics line
(last attempt's method + outcome, local only) rides both surfaces so the
next failure report is data. **Split Step 1 shipped with it:** the sign-in
module moved to `docs/authx.js` (deferred, precached, stamped) — index.html
headroom is back to 14,931 B, but CORE margin is 243 B, so Split Step 2 is
the next conversation. NOT one of the five moves above — moves 4 and 5
remain the sequence's next work. This phase's real proof is Victor's
installed app (ledger rows 46–49), not the rig.

**Phase 53 — La Estantería Verdadera (Victor-directed 2026-12-31, shipped
same night, shells v58+v59 in one release):** the Libro tab is a real
bookcase — wings by campaign, boards by kind with brass plaques, books
standing spine-out with lettered titles and tomo numerals; lore wears a
wax seal and its one-line explanation, chronicles none. Split Step 2
shipped inside it (campaign.json out of CORE; the shelf window extracted
to `docs/shelfx.js`, deferred and unprecached) — index.html 534,149 B,
CORE margin restored to ~28 KB. With it: the three growth rules
(editions replace into an Archivo drawer; installment books re-earn
their finish as they grow), the «Sigue donde ibas» rail (chapter-level
resume), the catalog view (search + wing/kind/character/state filters
over the same data), and serialized publication as the standing model
(`coming:true` index entries, «En camino» rendering, «Publicándose por
entregas», per-entrega «Nueva entrega» greetings). The Guía de Prismeer
landed as the shelf's first lore book mid-phase (changelog v59). The
rig: 24 suites twice, identical, 1,585/0. Real-phone proof is ledger
rows 50–58. NOT one of the five moves above — moves 4 and 5 remain
the sequence's next work.

### Start here: Route 1 + the Route 2 measurement, together, first
The player is where every user, every session, spends the irreplaceable minutes — and
it's the only route whose absence is *felt* rather than noticed. A sleep timer and a
skip button are each a single phase; the loudness measurement is a single command run
over twelve files. Together they convert the app's most-used surface from
"feature-adjacent" to *finished*, and the measurement tells us whether Route 2's
retro-mastering is a polish or an emergency. Everything else in this document gets
easier to justify — and to sequence — once the core job stops leaking.

---

## 3.4 Working cadence (Victor, 2026-12-30)

Two gears. **While Victor is actively working on the project** (a live session like the night this roadmap was written), K keeps shipping: one phase lands and pushes, the next chunk starts — down the horizons in order — without waiting for permission between chunks and without stopping at one-per-session. The chain runs until the roadmap's improvements are exhausted; only then does K stop, re-audit, and research the next round. **While he is not driving**, the weekly professional pass (Wednesdays ~19:00, cron biblioteca-professional-pass) is the floor: one chunk per week, with the monthly audit variant. In both gears the discipline is identical — verify before claiming, changelog with every version, report as each piece lands.

## 3.5 Long-term direction — a real app, eventually (Victor, 2026-12-30)

Victor's stated horizon: this becomes a **real app** one day. The route there is a WRAPPER, not a rewrite — the web app stays the single codebase, and a future native shell (Capacitor or a trusted web activity) carries it into the stores. Until then the constraint is explicit: **it has to work well for the table now, without investing much and without waiting on store approvals.** Every phase from here is judged against both horizons:

- **Wrapper-ready by default.** Everything stays same-origin and static, the backend stays Firebase (app-agnostic), media stays standard files at stable URLs, and the app's identity (name, icons, colors) is self-hosted and consistent — the roadmap's icon fix is now doubly motivated: those same assets are the store listing's face.
- **No web-only traps.** Avoid features that only work in a browser tab and would silently break inside a native shell (exotic storage, browser-chrome assumptions); prefer standard APIs with native equivalents (Media Session, Web Share, IndexedDB/localStorage discipline, push via FCM when it comes).
- **Data portability is sacred.** Books as JSON, audio as MP3, progress in Firestore — a native client could read all of it tomorrow. Nothing new gets stored in a shape only this page can read.
- **Store groundwork that costs nothing now:** stable app name and identity, owned content (Victor's own books, voices, music — no licensing exposure), accounts that are optional rather than required, and no third-party hot-links in anything user-facing.
- **What we are NOT doing yet:** no store accounts, no submission pipeline, no native-only features, no spend. When the table is happy and the floor is solid (Horizons 1–2), wrapping is a project of days, not a rebuild — that is the point of building this way.

## 4. Anti-goals — what a top-level version of THIS app refuses to add

The biblioteca's job is narrow and sacred: **a private tavern where five friends and
their DM relive the campaign they are playing together.** Professionalism here means
defending that scope, not escaping it.

- **No public anything.** No discovery, no public profiles, no follower graph, no
  share-to-the-world defaults. The audience is six people; growth features are
  anti-features. (Quote cards share *outward* only when a member deliberately exports
  one — that door already exists and is enough.)
- **No accounts-for-strangers, no onboarding funnel.** Sign-in exists to give each
  player a private corner, not to build a user base. No email capture, no marketing
  push, no re-engagement campaigns. The three push events in Route 6 are a ceiling,
  not a starting point.
- **No guilt mechanics.** No streaks that break, no red badges, no "Braunduril hasn't
  listened in 9 days." Fable can afford streak-shame at a million users; a table of
  friends cannot. The prediction and the grading work because they're play, not
  pressure.
- **No algorithmic feed and no infinite anything.** Inicio is a room with a mantel,
  not a timeline. Nothing in this app should ever be "for you"-ranked.
- **No chat.** The party already has WhatsApp and Discord. In-app messaging would
  split the conversation, add a moderation burden to Victor, and duplicate tools
  that work. Comments (Route 6) are *anchored to passages and asynchronous by
  design* — the moment they become a chat room, they've failed.
- **No framework migration, no native rewrite.** The no-build, vanilla architecture
  is why one agent can maintain this alone. React/Vite/Capacitor would buy
  respectability and cost the weekly machine its maintainer. Route 7's split keeps
  the stack and removes the risk.
- **No AI presence in the tavern.** No chatbot chronicler, no generated "banter"
  in the bubbles, no synthetic party members. Every word in this app was said by
  someone at the table or written from the record; that provenance is the product.
- **No feature that weakens the spoiler quarantine** — including analytics that
  record *what* a player read before they should have, or comments visible ahead
  of progress. Route 6's gating is the rule, not a preference.
- **No monetization surface.** No store, no tips jar, no premium tier. The moment
  money appears, the tavern becomes a business and every design decision gets a
  second, worse motive.

---

## Appendix — evidence base

**In the code (verified 2026-12-30):** sleep timer 0 hits; ±skip controls absent
(player has segment prev/next + slider only); `sw.js` returns early for
`destination === 'audio'` (audio never cached); no `window.onerror`/telemetry;
manifest icons + favicon = Google Drive thumbnail URLs; `test.html` in repo root;
`<h1>` count 0; light-gold contrast computed at 2.68:1 (#a87c22 on #e9d8b4),
dark-gold 7.27:1 (#c9973a on #170d07); CORE precache ≈ 730 KB uncompressed;
covers 822–855 KB, portraits 441–603 KB, `srcset`/WebP/AVIF 0 hits; no install
guidance copy; `navigator.storage.persist()` never called; loudness addressed only
as playback gain (BUILD-NOTES Phase 10, Part B), no per-file measurement anywhere
in the pipeline or production logs.

**On the web:** Audible player grammar — sleep timer w/ end-of-chapter, adjustable
30 s skips, chapter list, Whispersync
([apps.apple.com](https://apps.apple.com/gb/iphone/story/id1618801335),
[readtm.com](https://readtm.com/in-app-player-interface-explained/),
[billshometech.com](https://billshometech.com/manuals/audible-and-audiobooks/),
[solveyourtech.com](https://www.solveyourtech.com/how-to-change-rewind-and-fast-forward-intervals-in-the-iphone-audible-app/)).
ACX mastering spec
([acx.com](https://www.acx.com/mp/blog/mastering-audiobooks-with-alex-the-audio-scientist),
[audiobook.tools](https://audiobook.tools/guides/acx-requirements)).
PWA bar ([web.dev checklist](https://web.dev/articles/pwa-checklist)).
iOS realities
([benhalpern.com](https://new.benhalpern.com/wavx_solutions_1c671328ad/pwas-on-iphone-what-works-and-what-does-not-october-2026-5cgf),
[docs.bswen.com](https://docs.bswen.com/blog/2026-03-12-safari-pwa-limitations-ios/)).
WCAG 2.2 AA specifics
([ottcompliance.com](https://ottcompliance.com/accessibility/wcag-for-streaming-apps),
[designers.allthepossibles.com](https://designers.allthepossibles.com/docs/resources/reference--wcag-22-quick-reference)).
Book-club retention patterns
([apps.apple.com — Fable](https://apps.apple.com/jp/app/fable-track-discuss-books/id1488170618?l=en-US&platform=watch),
[rankeno.com](https://rankeno.com/apps/fable-book-club-tracker)).
