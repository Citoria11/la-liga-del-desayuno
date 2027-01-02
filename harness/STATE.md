# STATE — La Liga del Desayuno · Biblioteca (brief-starter, Phase 47)

Facts only. Every phase brief starts here; if a brief has to
re-teach what this file should say, fix this file.

## Now

- **Shell 73**. The number lives ONLY in `version.json`;
  stamp it, never hand-edit the faces (below).
- **Shell 73 (hotfix — the Hour Four hum, removed):**
  data-only swap riding the corrected EN audio (commit
  `f1cc944`). The scene-break block `Narrator: ---` in the
  synthesis script had rendered as a 5.1 s voiced hum in
  «The Snail Race» (43.3–48.4 s); the corrected master
  (821.04 s) was surgically edited and its read-along
  regenerated from it — never reused. Package segments.en
  ch.4 duration 825 → 821 (single-leaf diff); the per-book
  read-along diff is confined to `en["4"]`; library.json
  regenerated ([4,1,825] → [4,1,821]); changelog v73. No
  code changed. Rig 1,873/0 across 29 suites. Pushes:
  content `1eb1f9f`, stamp `3937f15`; deploy-verify 73 —
  Firebase 111 s, GitHub 173 s, both doors live, all
  served-byte checks pass on both doors (hour-04 exactly
  13,137,837 B; ES untouched). Fingerprint row 88 owes
  the real-phone listen across the repaired window.
  Prevention: the boundary-audit gate (production log,
  incident entry 2027-01-01).
- **Shell 72 (rooms follow the host's speed):** Victor's
  ruling of 2027-01-01, reversing Phase 26's rate-free room
  that shell 71 preserved. The host publishes its playback
  rate in the room state (`ltState`/`ltPublish`); a synced
  guest plays at it, projects with it (`ltExpected`), and
  drifts around it (`ltBase`, shelfx — beside the Phase 57
  kit: `ltRateOf` validates the published rate against
  SPEED_RATES; an absent/off-list rate reads as 1×).
  Stepping out, the room ending, and leaving each restore
  the listener's own speed; a guest's stored S.speed is
  never written by the room. Shell 71's watchdog + clamp
  stand. test40's R23 was rewritten to assert the new rule
  (R23b keeps the data-rate protection: the room never
  hears about Calidad/Ligera); test57's L7 asserts it too;
  new suite test58 (26 checks). Rig 1,873/0 across 29
  suites; index.html 534,976 B (pin 535,000). Pushes:
  content `f595b7b`, stamp `ba15318`; deploy-verify 72 —
  Firebase 111 s, GitHub 173 s, both doors live, 11/11
  served checks on both doors. Fingerprint row 87 owes
  the two-device pass (host at 1.25× + guest: follows,
  follows a change, restores on leave).
- **Shell 71 (the reader's feet, the Guide's numbers, a
  narration that recovers):** three audited fixes + one
  cosmetic ruling. (1) Reader navigation follows the map's
  rule: the `bkChap` dropdown disables + tags unreleased
  chapters via `chSoon()` (it keyed on a `soon` key no
  package uses), and `bkPrev`/`bkNext` step to the nearest
  RELEASED chapter, vanishing at the released range's ends.
  (2) The stall watchdog (Split Step 5 — the narration
  resilience kit lives in shelfx.js with LT's moved helpers
  `ltAtMs`/`ltRoomLink` and the new `ltClamp`): a mid-stream
  hang fires neither `error` nor `ended`, so a 2 s tick
  watches for 7 s without progress while playing and
  re-runs the source walk at the frozen position, ≤3
  consecutive recoveries per segment — an LT host no longer
  freezes its room. Guests' targets are clamped to the
  segment's declared duration in apply + drift (no more
  seek-past-the-end churn). The audit's host-rate proposal
  was NOT adopted: Phase 26 pinned the room rate-free
  (test40 R23) — each device's speed is its own; see
  BUILD-NOTES shell 71 for the reasoning Victor may
  overrule. (3) Guía header numbering is display-only: a
  «Prólogo»/"Prologue" chapter stands unnumbered, content
  chapters carry their own number over the content count
  («Capítulo 1 de 5» / "Chapter 1 of 5"); prologue-less
  books render as before; no data renumbered. Plus La
  Torre's ES segment titles for ch. 4–6 restored to the
  package's full chapter titles (structural diff: exactly
  three title leaves; library.json regenerated
  byte-identical — titles are outside the summary
  contract). index.html 534,888 B (pin 535,000). Rig
  1,846/0 across 28 suites (new: test57, 39 checks).
  Pushes: content `38de6e0`, stamp `6e7d191`;
  deploy-verify 71 — Firebase 112 s, GitHub 173 s, both
  doors live, 13/13 served checks on both doors.
  Fingerprint rows 83–86 owe the real-device pass (reader
  feet + dropdown, Guía header ES/EN, the two-phone LT
  repro of La Torre EN ch.5).
- **Shell 70 (Carnival Stories — Hour Four in English):**
  `chapters.en[3]` live ("Hour Four — The Snail Race", 28
  paragraphs via the house converter), `segments.en` gains
  the Chronicler's 825 s master (`carnival-stories-hour-04.mp3`)
  + its Ligera twin, the per-book read-along gains EN ch. "4"
  (paragraph 99.75%, word-level 97.81% base int8), the
  library summary regenerated (`chaps.en[3]` 1→0, `segs.en`
  [[1,0,965],[4,1,825]]), changelog v70. The EN narration
  was synthesized for this release (script provenance
  1,960 == 1,960 words, verified before synthesis) after
  Victor's seal waiver released it. ES side identical to
  post-69. Pushes: binaries `2c602a6` (browser), content
  `f0693c6`, stamp `ebdd4a4`; deploy-verify 70 — Firebase
  127 s, GitHub 143 s, both doors live, served bytes checked
  on both doors (hour-04 exactly 13,219,940 B; ES
  untouched). Fingerprint rows 80–82 owe the real-phone
  EN pass.
- **Shell 69 (Carnival Stories — Hora Cuatro in Spanish):**
  `chapters.es[3]` live («La carrera de caracoles», 28
  paragraphs via the house converter), `segments.es` gains
  the Chronicler's 868 s master (`carnival-stories-hora-04.mp3`)
  + its Ligera twin, the per-book read-along gains ES ch. "4"
  (paragraph 99.69%, word-level 97.35% base int8), the
  library summary regenerated (`chaps.es[3]` 1→0, `segs.es`
  [[1,0,975],[4,1,868]]), the test56 Z4 pin moved to "2 of 7",
  changelog v69. Horas 2–3 stand `coming:true`; the EN side
  is byte-identical. Victor pulled the release forward from
  Jan 27 with his seal waived (pull-down clause) and ruled
  the Hora Cuatro slot at 20:00. Pushes: binaries `a50c528`
  (browser), content `62c1b91`, stamp `3f40d82`;
  deploy-verify 69 — Firebase 111 s, GitHub 158 s, both
  doors live, served bytes checked on both doors (hora-04
  exactly 13,903,460 B). Fingerprint rows 77–79 owe the
  real-phone ES pass.
- **Shell 68 (Carnival Stories — Hour One in English):**
  the English side of Carnival Stories opens: `chapters.en[0]`
  live (80 paragraphs via the house converter), `segments.en`
  gains the Chronicler's 965 s master (`carnival-stories-hour-01.mp3`)
  + its Ligera twin, the per-book read-along gains its `en`
  section (paragraph 99.79%, word-level 97.55% base int8),
  the library summary regenerated from the package
  (`chaps.en[0]` 1→0, `segs.en` [[1,0,965]]), changelog v68.
  ES byte-identical throughout. The flip pushed in two halves:
  content first (commit `e924383`, verified on the GitHub
  door), then the `version.json` stamp — the Firebase mirror's
  only trigger — in the completion push with these records,
  after its first attempt met an expired approval card.
  Fingerprint rows 74–76 owe the real-phone EN pass.
- **Shell 67 (Phase 56 — lazy loading):** the boot carries
  the shelf only. library.json entries carry a SUMMARY of
  their book (title, subtitle, cover, coverUrl, `chaps`
  flags per language, `segs` [chapter, index, duration]
  triples per language, ambience/soundtrack where declared);
  `loadData` builds shelf stubs (`stubBook`) from them and
  fetches NO package at boot. A book's package + its own
  read-along file (`readalong/<id>.json`; the merged
  readalong.json is retired — `gen_readalong.py` writes
  per-book files now) load at first open through
  `ensureBookLoaded` (fetchJSON discipline: cache answers,
  6 s cap, parse-or-nothing; one flight per book; failure
  leaves the shelf standing). Gates: `openReader`,
  `startPlayback`, `ltApplyRoom`. Loaded packages survive
  loadData rebuilds. Cold boot: **617,735 B raw** (CORE
  561,351 + campaign.json; test40 W3 green under the
  un-raised 805,000 ceiling; the old all-packages definition
  reads 808,689 B on this tree). Split Step 4: the install
  kit lives in shelfx.js (doors `installSectionHTML` /
  `renderInstall` in index.html; tests reach it via
  `window.__instKit`); index.html 534,910 B. sw.js CORE no
  longer precaches any package; the content branch matches
  `/readalong/`. The retired remote `readalong.json` was
  deleted via the connector's `delete_file` (commit
  `92a4937`, parented on the shell-67 push `877179b`).
  Fingerprint rows 71–73 owe the real-phone lazy checks.
  New suite: test56 (94 checks — summary integrity, the
  lazy path's four roads).
- **Shell 66 (Carnival Stories Push 1):** the second lore
  book joins the shelf — `carnival-stories` (kind lore,
  witchlight wing, spine `#4e2a4e`), opening with the one
  Victor-sealed tale, «La flor gratuita» (Hora Uno, the
  Chronicler, ES live: text + 975 s master + Ligera twin +
  paragraph and word-level read-along; its own covers,
  ES/EN). ES hours 2–7 and ALL EN hours stand `coming:true`
  — the serial state shown, never an empty book; the
  unsealed stories (La carrera, La polizonte) uploaded
  nothing. The book's ambience default is its own
  `luces-del-carnaval` set (Victor's waltz, shared file with
  the Guía's slot, keyed by its own book — the registry now
  holds five sets; test54's pins moved one-for-one). test39
  P1 and test41's seedAll grew with the shelf. **test40 W3
  stands red by instruction: cold boot 806,678 B vs the
  805,000 B ceiling (+1,678 B) — ceiling untouched, numbers
  reported for the pending boot-architecture decision.**
- **Shell 65 (Guía antithesis re-flip):** Entrega 1 of the
  Guide was re-edited under the antithesis check (the "not X,
  it's Y" family — now a named Anti-Slop hunt item) and
  re-voiced: the 4 E1 chapter HTMLs (ES/EN Prólogo + Cap. 1)
  and the 4 E1 segment durations changed (ES 486/824, EN
  462/808), the narration re-synthesized from the corrected
  text (Tinsel, both tongues) and the E1 read-along
  regenerated; everything else in the package — ambience
  block included, all three sets lit — is byte-identical to
  shell 64's. Entregas 2–3 carry the same rewrites at the
  producer stage, so their flips ship clean.
- **Shell 62 (Guía EN Entrega 1 flip):** the English Guide
  opened — Prologue + Chapter One live in English with
  Tinsel's EN narration and full read-along; ES byte-untouched.
- **Shell 63 (the Guide's three atmospheres light):** Victor's
  three composed beds landed in `docs/music/` (guia-pantano,
  guia-carnaval, guia-torre — the torre and carnaval in their
  Long Editions) and the package's three `coming` flags
  flipped off, exactly the data-only lighting Phase 54
  designed. No code change; test54's production-data pins
  (D5/A7/B/P) now assert the lit world, and its fetch seam
  re-seals the Carnival slot so the «En camino» refusal still
  has a world to live in.
- **Phase 55 (one pause silences everything):** the
  narration's pause now takes the ambience bed down with it.
  The coupling lives at `#audio`'s own play/pause listeners
  (every surface drives that one element: `#pPlay` in all
  three folds, the Media Session handlers, `#pClose`): a
  `pause` that is neither a natural end nor the soundtrack's
  mutual-exclusion pause records an `ambHold` debt and
  pauses a sounding bed; the next `play` pays it back only
  while `ambOn` stands and the house is unmuted.
  `engageAmbience` stands down while the debt stands, so no
  engagement point or book retarget resurrects a held bed;
  deliberate bed presses (pick, deck tap, toggle) clear it.
  Chapter-mode sleep holds the bed from its `ended` branch.
  The master mute is untouched (its remembered set rules its
  own round-trips; over a held pause it resurrects nothing
  and the debt survives). Listen Together needed no change:
  the room mirrors transport at the same seam, so a host
  pause holds each guest's bed as that guest's own debt.
  Suite: harness/test55.js (60 checks).
- **Phase 54 (Ambiente por Libro — per-book ambience):** a book
  package may declare `ambience: {default, sets:[{id,
  name:{es,en}, src, src64?, coming?}]}`; the shell builds the
  library's set registry from LIB (the tavern bed
  `music/reading.mp3` first — the fallback, and the default of
  any book that declares none, La Torre included). Opening a
  book (renderReader) calls `applyBookAmbience`: the bed
  retargets to the book's default set — unless `S.ambPick`
  stands (the reader's own pick, made in the orb panel's
  picker, which lists every set labelled by its book; a
  `coming:true` slot shows «En camino», disabled, never
  loadable). The master mute and the `ambOn` preference still
  rule whether anything sounds (engageAmbience untouched); a
  switch only retargets #amb's src (the loop restarts — no
  crossfade exists). The Guía declares three slots, default
  `pantano-de-hither`: `music/guia-pantano.mp3`,
  `music/guia-carnaval.mp3`, `music/guia-torre.mp3` — all
  three files landed and their `coming` flags flipped off at
  shell 63, so the slots stand lit with no code change (the
  mechanism working as designed). **Split Step 3:** the
  jukebox deck moved from
  index.html into shelfx.js (the doors deckHTML / bindDeck /
  refreshDeck delegate to shelfxDeckHTML / shelfxBindDeck /
  shelfxRefreshDeck; shelfx's tail hook repaints Inicio on a
  late landing); the deck's ambience row now names the
  current bed set. index.html 533,889 B (pin 535,000).
- **Phase 53 (La Estantería Verdadera — the library at scale +
  serialized publication):** the Libro tab is a real BOOKCASE
  now. The shelf window lives in `docs/shelfx.js` (deferred,
  NOT precached — runtime-cached with its shell generation;
  index.html degrades to the Phase 39 empty state + retry if
  it is missing, and shelfx repaints once if it lands after
  the first paint). **Split Step 2 is done, two cuts:**
  campaign.json left CORE (content data, network-first with
  parse-before-cache; offline boots read the runtime cache),
  and the shelf moved out of index.html into shelfx.js.
  index.html is 534,056 B (pin 535,000 — 944 B headroom);
  CORE ≈ 556,844 B of 585,000 (~28 KB margin restored).
  Data model (library.json): each entry carries `kind`
  ('cronica' | 'lore' | 'casa'), `wing`, `tomo` (chronicles,
  ordered by it), `work` + `edition` (the highest edition
  stands; superseded editions live in LIBARC and open from
  the current edition's Archivo drawer), `spine` (cloth
  color) and optional `author`. Wings come from
  library.json's `wings` list. Lore wears a wax seal (spine
  + detail + catalog) and the one-line explanation; chronicles
  wear none. Above the case: the «Sigue donde ibas» rail
  (existing progress, chapter-level resume). A catalog view
  (search + filters: wing · kind · character from quote
  speakers · unread/unfinished) shares the same LIB — no
  second fetch. **Serialized publication is the standing
  model:** a chapter entry is released (content present) or
  en-camino (`coming:true` — index entry only, no content);
  progress/finish count RELEASED chapters only; a serializing
  book wears the «Publicándose por entregas» marker (spine
  ribbon + detail chip) and earns no finish until whole; the
  since-last-visit record snapshots released counts and
  greets a grown book with «Nueva entrega». The Guía de
  Prismeer (kind lore, author Tinsel) landed as the first
  citizen of the new shelf DURING the phase — its Stage-H
  publication rides this same release as changelog v59 (its
  first entrega live: Prólogo + Capítulo Uno with audio;
  chapters 3–6 `coming:true`; EN edition not yet published).
- **Phase 52 (the elegant sign-in fix):** the installed PWA is a
  separate storage room from the browser, so every handshake
  that completes outside it (popup, redirect, email-link click)
  never reaches it. Google now signs in BY TOKEN in-app: GIS
  renders Google's official button inside the page on both
  surfaces, and the ID token is exchanged via
  `signInWithCredential` — the session is minted in the app.
  GIS loads lazily, button only (no One Tap prompt); any GIS
  failure falls back to the Phase 51 popup→redirect chain;
  webviews keep the escape card, no GIS. Email completes
  IN-APP too: the sent state takes a pasted link (or bare
  code) and completes against a synthetic URL; the click path
  is unchanged. The account panel + corner gate carry a small
  diagnostics line (last attempt's method + outcome, local
  only). **Split Step 1 is done:** the sign-in module lives in
  `docs/authx.js` (deferred, CORE-precached, third stamped
  face `AUTHX_SHELL`); index.html degrades to the "connecting"
  state if it is missing. (Phase 53 later relieved the size
  pressure this paragraph recorded — Split Step 2, above.)
- **Phase 51 (sign-in fix):** Google sign-in is popup-first in
  real browsers; redirect-first survives only for standalone +
  true webviews, where the Google button is replaced by the
  webview escape card. Sign-in failures count at the FB.stat
  seam as `authfail_*` (aggregate, {count} only). (Phase 52
  above supersedes the standalone strategy: token-first
  everywhere GIS can render.)
- **Phase 49 DONE (both stages):** **`docs/` is the served tree
  on both doors** — all rig tooling reads/stamps `docs/`. The
  root copies of the site files remain in the repo as unserved
  duplicates (hygiene follow-up); NO app change may be made
  to a root copy.
- **Doors (same bytes, two networks):**
  GitHub Pages — https://citoria11.github.io/la-liga-del-desayuno/
  Firebase Hosting — https://la-liga-del-desayuno.web.app
  (the version.json push auto-mirrors GitHub → Firebase via
  `.github/workflows/firebase-mirror.yml`, keyless WIF).
- **Repo:** `Citoria11/la-liga-del-desayuno` (local: this folder).
  Text pushes via the github CLI; binaries and workflow files go
  through the GitHub web UI (the connector's App lacks those
  permissions).

## Invariants (breaking one is a phase, not an accident)

- **Fold law:** anything persistent folds at the user's will;
  a manual choice beats every automatic behavior, forever.
- **Spoiler quarantine:** DM-only facts (hag holders, thieves,
  hiding places, recovered items) never appear in any shipped
  file — data, comments, or notes. Swept by grep every phase.
- **Size pin:** `index.html` ≤ 535,000 B, enforced by the rig.
- **Version trio, single-sourced:** `version.json` is the only
  hand-written number; `SHELL_VERSION` (index.html), the CACHE
  name (sw.js) and `AUTHX_SHELL` (authx.js, since Split Step 1)
  are stamped from it. Suites read the version from
  version.json and pin structure, never changelog wording.
- **Changelog law:** every shell bump ships a bilingual,
  player-facing entry in `campaign.json` (head `v` = the shell).
  A version without notes does not ship.
- **DM-blind counters:** the Phase 35 counters never increment
  for the config/dm account (judged at the single `FB.stat` seam).
- **Adaptive audio:** segment sources resolve by door ×
  connection (Phase 43 matrix); downloads always key on the
  LOCAL door; Listen Together rooms publish no URLs.
- **Downloads cache** (`liga-audio-v1`) is unversioned and is
  never swept by a shell update.
- **The version probe is never worker-intercepted**; data is
  stale-while-revalidate behind a 6 s cap; navigations race a
  5 s cap to the cached shell (Phases 39/41).

## The rig (harness/)

- `node harness/run-phases.js` — **run the rig**: all suites
  twice, runs diffed, pin checked, one verdict block.
- `node harness/stamp-version.js` — stamps docs/version.json's
  number into docs/index.html + docs/sw.js + docs/authx.js
  (idempotent at the current number).
- `harness/deploy-verify.sh [shell] [timeout]` — polls both
  doors' version.json until they serve the shell or time out.
- `harness/FINGERPRINT-LEDGER.md` — owed real-device checks.
  **A phase is not done until its new owed checks are entered.**
- Suites: `harness/test29.js` … `test52.js` + `sw-sim.js`, all
  booting the real app through `harness/boot.js` (jsdom).

## File map

- **The served site lives in `docs/`** (Phase 49): `index.html`
  — the app (the Horizon 3 split has BEGUN: Split Step 1,
  Phase 52; Split Step 2, Phase 53). `authx.js` — the sign-in module (sign-in surfaces,
  the GIS loader, the email-link door's FB methods; deferred,
  CORE-precached, stamped). `shelfx.js` — the shelf window
  (bookcase, reading table, continue rail, catalog; deferred,
  NOT precached — runtime-cached with its shell generation,
  unstamped; Split Step 2, Phase 53) plus the jukebox deck
  (Split Step 3, Phase 54). `sw.js` — the worker. `version.json` — the one number.
  `campaign.json` — campaign data + changelog (content data
  since Phase 53: no longer in CORE). `library.json` —
  the shelf list. `*.book.json` — book packages. The chapter
  MP3s (full + `-64`). `readalong.json` + `readalong-words/` —
  timings. `voices.json` + `voices/` — cast clips. `img/`,
  `music/` — pictures, tracks. `firebase-config.js` — public
  web identifiers (safe to ship).
- **Repo root holds the workshop, not the site:**
  `firebase.json` — the Firebase door's hosting config (public
  "docs" since Stage 2; its ignore list fences the workshop
  out of that door meanwhile). `firestore.rules` — repo copy
  only; publishing happens in the Firebase console, by hand,
  every time. `gen_readalong.py`, `crop_portraits.py`,
  `build_pdf_v3.py` — generators (their site paths point into
  docs/). `.github/` — the mirror workflow (repo root, always).
- `BUILD-NOTES.md` — the phase record (history lives here,
  never as comments in the shipped file).
  `ROADMAP-PROFESSIONAL.md` — the plan and its done-marks.

## Pointers

- Audits: `~/workspace/app-audit/` (debt audit + forward audit,
  2026-12-30). Playbook: the `app_building_playbook` skill.
- Book pipeline: the novel production log + `novel/BRIEF.md`
  (outside this repo). DM diagnosis: `~/workspace/dnd/`.
