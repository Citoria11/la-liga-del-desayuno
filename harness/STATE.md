# STATE — La Liga del Desayuno · Biblioteca (brief-starter, Phase 47)

Facts only. Every phase brief starts here; if a brief has to
re-teach what this file should say, fix this file.

## Now

- **Shell 53** (Phase 46). The number lives ONLY in `version.json`;
  stamp it, never hand-edit the faces (below).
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
  hand-written number; `SHELL_VERSION` (index.html) and the CACHE
  name (sw.js) are stamped from it. Suites read the version from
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
- `node harness/stamp-version.js` — stamps version.json's number
  into index.html + sw.js (idempotent at the current number).
- `harness/deploy-verify.sh [shell] [timeout]` — polls both
  doors' version.json until they serve the shell or time out.
- `harness/FINGERPRINT-LEDGER.md` — owed real-device checks.
  **A phase is not done until its new owed checks are entered.**
- Suites: `harness/test29.js` … `test46.js` + `sw-sim.js`, all
  booting the real app through `harness/boot.js` (jsdom).

## File map (repo root unless noted)

- `index.html` — the whole app (one file, by design; the split
  is Horizon 3). `sw.js` — the worker. `version.json` — the one
  number. `campaign.json` — campaign data + changelog.
  `library.json` — the shelf list. `*.book.json` — book packages.
  `readalong.json` + `readalong-words/` — timings. `voices.json`
  + `voices/` — cast clips. `img/`, `music/` — pictures, tracks.
- `firebase-config.js` — public web identifiers (safe to ship).
  `firestore.rules` — repo copy only; publishing happens in the
  Firebase console, by hand, every time.
- `firebase.json` — the Firebase door's hosting config (public =
  repo root, with its ignore list).
- `BUILD-NOTES.md` — the phase record (history lives here,
  never as comments in the shipped file).
  `ROADMAP-PROFESSIONAL.md` — the plan and its done-marks.

## Pointers

- Audits: `~/workspace/app-audit/` (debt audit + forward audit,
  2026-12-30). Playbook: the `app_building_playbook` skill.
- Book pipeline: the novel production log + `novel/BRIEF.md`
  (outside this repo). DM diagnosis: `~/workspace/dnd/`.
