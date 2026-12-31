# STATE — La Liga del Desayuno · Biblioteca (brief-starter, Phase 47)

Facts only. Every phase brief starts here; if a brief has to
re-teach what this file should say, fix this file.

## Now

- **Shell 57** (Phase 52). The number lives ONLY in `version.json`;
  stamp it, never hand-edit the faces (below).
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
  state if it is missing. index.html headroom is **14,931 B**;
  CORE total 584,757 B of 585,000 (243 B margin — Split Step 2
  is the next conversation).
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
  Phase 52). `authx.js` — the sign-in module (sign-in surfaces,
  the GIS loader, the email-link door's FB methods; deferred,
  CORE-precached, stamped). `sw.js` — the worker. `version.json` — the one number.
  `campaign.json` — campaign data + changelog. `library.json` —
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
