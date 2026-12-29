# Session Log — Askeo / Workout-Logger

last_updated: 2026-12-29 (updated at end of each session)
purpose: chronological record of Hermes sessions that changed project state. Read this to catch up on recent work before starting a new session.

This file is the curated index. Full session transcripts are in the Hermes session DB and can be searched via `session_search(query="...")`. Individual session notes for debugging sessions are in `../.hermes/skills/software-development/smartlift-deploy-debug/references/` (97 session reference files as of 2026-09-18).

## Format

Each entry: DATE — goal (one line) → outcome, HEAD at end of session, key files touched, known issues left for next session.

---

## 2026-12-29 — Program-side design (ADR-033..052), foundation + focus weights, full deploy, docs checkpoint

**Goal:** Design the Christian benchmark program side, build the framework so
workouts can be inserted incrementally, and leave docs/git/deploy current.

**Outcome:** Two-track program design settled through ADR-052 (Names = HIIT,
Places = traditional, Season = quarterly midterm; fixed standards editable
during build, shared lock rule at paid release; Free/Pro with payment deferred;
incremental curation; weighted 4-key focus tags `upper/lower/cardio/core` at a
30/30/30/10 advisory catalogue ratio; rotation algorithm deferred). Built the
program foundation slice (`0004`), ADR-032 HIIT pre/post summary modules, and
the focus-weight slice (`0005`) with curation-form inputs and coverage display.
`scripts/deploy.py` completed end-to-end; production has the columns and 0
curated workouts. **No new TestFlight build** — ASC newest remains 1.0 (16).
Git clean, local == origin/master. User picks up tomorrow to curate workouts.

**What happened:**
- Doc standardization: one home per idea, stale artifacts `git mv`'d to
  `docs/archive/legacy/`, added `docs/release-day-vision.md` and
  `docs/hiit-exercise-audit.md` (+ usable-exercises CSV).
- Simulation only: placeholder "John AMRAP exercise 1/2/3" and "Bible
  passage / verse here" workouts run through the real curation payload builder
  and endpoints in-memory; no rows written to local or production DBs.
- Code: `focus_weights` column + Alembic `0005` + SQLite guard, server
  validation (4 keys, non-negative, sum 100), four form inputs, `/api/coverage`,
  frontend typing; 11 new backend tests and 1 frontend contract test.
- Deploy: fixed cap sync to use Node 22 on PATH (Capacitor CLI requires ≥22);
  `/api/version` = `c7e9967`, health/smoke OK, local iOS `public/` synced with
  `index-CRBepMo5.js`. Curation server restarted with `/api/coverage` working.
- Verification: 182 backend tests, 42 frontend tests, `tsc --noEmit` clean,
  build OK, production Postgres columns + 0 workouts, `/openapi.json` exposes
  `focus_weights`, ASC re-queried for newest build.

**Known issues left:** catalogue empty (tomorrow's curation); no installable
build containing the new HIIT modules; rotation/weekly threshold deferred;
ADR-031 skill session and plan steps 4-6/8/9 unbuilt.

---

## 2026-12-26 — Two-track steps 1/2/3/7, builds 1.0 (14)-(16), curation tool, end-of-night checkpoint

**Goal:** Implement the two-track progression plan through step 3, settle the
HIIT skill/summary design, and give the user a way to curate benchmark
workouts; end the night with docs, git and TestFlight all current.

**Outcome:** Steps 1/2/7 shipped in 1.0 (14), step 3 (benchmark taxonomy) in
1.0 (15), ADR-030 instantiation in 1.0 (16) — 14 and 15 device-tested, 16's
on-device test pending. ADR-031 (skill session) and ADR-032 (HIIT pre/post
summary modules) settled, not built. Local owner-only curation web form shipped
(`885a357`, `http://localhost:8787`); catalogue still empty on purpose. Build
1.0 (16) re-verified as the newest and current external TestFlight build
(`IN_BETA_TESTING`, beta review `APPROVED`). Clean tree at master HEAD,
local == origin/master.

**What happened:**
- Design: two tracks (strength block periodization vs HIIT benchmark retesting),
  ADR-026..032 recorded in `memory/decisions.md`.
- Code: derived progression track + strength-surface gating, benchmark
  taxonomy + Alembic `0003_benchmark_taxonomy`, Benchmarks screen,
  instantiation path with `BenchmarkResult` binding; 164 backend and 37
  frontend tests at the 1.0 (16) ship.
- The previous Slack thread's last request ("update all the documentation on
  commit everything") was never processed because the included Hermes usage
  ran out; the end-of-night docs checkpoint fulfills it.
- Verified live at the checkpoint: `/healthz` ok, `/api/version`=`4aff700`,
  `GET /api/benchmark-workouts` 0 rows, curation form 200, ASC newest build 16
  `VALID` / `IN_BETA_TESTING` / `APPROVED`. No new build needed — no app code
  changed since 1.0 (16).

**Known issues left / next session:** catalogue 0 rows — user fills one AMRAP
and one For Rounds in the curation form, Hermes verifies each via the admin
API, user tests "Start this workout" on build 16. Then build plan step 4
(ADR-031 skill session) and ADR-032's HIIT pre/post modules. Steps 4-6, 8, 9
unbuilt; the original ordered plan and full account reset remain open; build
1.0 (16) on-device test pending.

---

## 2026-12-24 — Items 1-5 closeout, item 6 AI removal, TestFlight build 1.0 (4)

**Goal:** Finish the `CODE-REVIEW.md` remediation, retire the bundled-AI
surface (ADR-016/017), secure credential storage, and ship a fresh TestFlight
build for on-device testing.

**Outcome:** Items 1-5 and item 6 batch 1 are complete, deployed and verified.
TestFlight build 1.0 (4) (`index-Bkk8GfC4.js`, 917.31 kB) is IN_BETA_TESTING
for both internal and external groups and the user confirmed the app looks
good after updating. MCP integration is deferred by the user.

**What happened:**
- Item 5 shipped in three commit/push/deploy/verify batches: `utils/units.ts`
  single conversion contract + `npm run test:units` (4 tests, wired into CI and
  deploy preflight), typed API responses, `SetLog.is_warmup` with query
  exclusions, real `sets_target`/`rest_seconds`, effect deps, reachable
  advancement popup. Build 1.0 (3) shipped that bundle; user clicked through
  the tabs and confirmed.
- Item 6 batch 1 removed ~3,000 lines of LLM-backed AI: `/api/coach/chat`,
  `/api/coach/health`, `/api/ai-coach/*`, `/api/admin/coach-costs*`, AI
  models, `COACH_MODEL`, `AiTrainerScreen`, the `ai_trainer` tab, the "Ask the
  Coach" box, five API helpers, and dead root-level `frontend/App.tsx` /
  `frontend/api.ts` duplicates. Deterministic coaching keep-list guarded by
  `backend/tests/test_ai_removal.py`. `NOUS_API_KEY` unset from Fly.
- Incident: the first deploy crash-looped production via an orphaned
  `coach_usage_logs` migration guard (`KeyError`); fixed in `9596db1` and
  redeployed. No data loss.
- Credentials: `Askeo/Fly ... Secrets` LastPass items backfilled (5 + 7 keys,
  readback verified); `SECRETS-INVENTORY.md` names-only map created; retired
  ASC Developer key `B9HJ58PBRZ` revoked (ASC 401); Admin `X4CVUC5G52` is the
  only active key; `trading-bot/.env` purged from local history with the user's
  uncommitted work preserved; Alpaca paper key regenerated, stored in LastPass
  `Alpaca/Alpaca API key`, verified HTTP 200.
- Build 1.0 (4) uploaded headlessly via `scripts/upload-testflight.sh`; ASC
  processing was still pending when the script distributed, so the group
  assignment and beta review were completed via the ASC API afterwards.

**HEAD at end of session:** see `git log -1`.

**Known issues left:** MCP integration (deferred; open questions in
`FEATURE-REQUESTS.md`). Optional tidy-ups: make `scripts/upload-testflight.sh`
wait for ASC processing automatically, scrub the app's remaining dead
root-level frontend files, and optionally backfill local-only `.env` keys and
Google OAuth client-secret files into LastPass. `CODE-REVIEW.md` item 6 remains
unchecked until MCP is built; all cleanup/defect remediation is done.

---

## 2026-12-24 — TestFlight build 1.0 (3) + LastPass/ASC API key setup

**Goal:** Unblock the item 5 web bundle for on-device testing, and stop depending on an interactive Xcode Apple ID session.

**Outcome:** Build 1.0 (3) (`index-BjjZDs2a.js`) uploaded and `IN_BETA_TESTING` for both Askeo Internal and Askeo External groups. Headless path now durable; the user only had to create the key and attach the file in the LastPass UI.

**What happened:**
- Root cause of the earlier failure: Xcode's account store had no signed-in Apple ID (`DVTDeveloperAccountManagerAppleIDLists["IDE.Identifiers.Prod"]` empty); signing still worked because the local Apple Development certificate is in the keychain, but `IDEDistributionUploadAccountStep` needs ASC access.
- LastPass established as the canonical vault: `lpass login` via an `LPASS_ASKPASS` osascript hidden-answer dialog (master password never entered chat), `LPASS_AGENT_TIMEOUT=0`; askpass helper at `~/.config/lpass/askpass.sh`. Existing `Askeo/` group confirmed (3 items incl. production DATABASE_URL), so TODO.md's "set up LastPass" block was stale.
- ASC API key: Developer-role key `B9HJ58PBRZ` authenticated fine (ASC API 200) but cloud signing was denied — Apple requires Admin for cloud-managed distribution certificates. New Admin key `X4CVUC5G52` (Issuer `5f1aef38-a400-40a9-9e00-9e8991468e33`) succeeded.
- `.p8` stored at `~/.appstoreconnect/private_keys/AuthKey_X4CVUC5G52.p8`; byte-identical `.txt` copy attached to LastPass note `Askeo/App Store Connect Hermes API` (CLI reads attachments, UI must upload them). Note records Key ID, Issuer ID, Team ID, purpose and the retired key.
- `xcodebuild -exportArchive -authenticationKey*` -> `** EXPORT SUCCEEDED **`, `UPLOAD SUCCEEDED with no errors`; build 3 VALID. `xcrun altool --generate-jwt` + ASC API added the build to the external group (204) and submitted beta review (201) -> external state IN_BETA_TESTING.
- `scripts/upload-testflight.sh` automates upload + distribution with identifiers read from LastPass; RELEASE-NOTES.md / BUILD-NOTES.md / CODE-REVIEW.md / CONTEXT.md / TODO.md updated.

**HEAD at end of session:** see `git log -1`.

**Known issues left:** then item 6 (AI removal + MCP). Retired key `B9HJ58PBRZ` was revoked by the user (ASC 401 confirmed) and its local copies removed; Admin `X4CVUC5G52` is the only active key. `trading-bot/.env` was also purged from local history with the user's uncommitted changes preserved; Alpaca keys still need rotation. Fly secrets were backfilled into `Askeo/Fly ... Secrets` via `fly ssh console -C env` (works now, unlike the earlier tunnel timeout), verified by readback, and `SECRETS-INVENTORY.md` records the names-only map. The active Admin key's `.txt` is now attached as `att-4443843193097268278-69922`, byte-identical to the working `.p8`, and the note records it; `scripts/upload-testflight.sh` defaults `ASC_ATTACHMENT_ID` to it and the restore path was tested.

---

## 2026-12-24 — Code review item 5 (frontend units, typed API, effects, popup)

**Goal:** Start item 5 of `CODE-REVIEW.md` and work through it in commit → push → deploy → verify batches.

**Outcome:** Item 5 complete and deployed in three batches; 108 backend tests and 4 new frontend units-contract tests pass, CI green, `/api/version` `1bab317`, tree clean, local == origin/master. A fresh TestFlight build is still needed before on-device testing because the web bundle changed.

**What happened:**
- Batch 1 (backend contract): `SetLog.is_warmup` persisted via Alembic `0002_is_warmup` + SQLite guard, echoed by all set-log schemas; warmups excluded from every progression/load/history query; `SessionTargetResponse` returns real `sets_target`/`rest_seconds`. 5 new backend regression tests.
- Batch 2: `utils/units.ts` became the single conversion contract (canonical lbs/meters, `toDisplay*`/`fromDisplay*`); fixed the TemplateEditor metric load/save shrink, `ActiveWorkoutScreen` double conversions, inline set editing, AMRAP round distance, `formatDistance` and labels. Removed the second type universe (`api.ts` generic `request<T>` + canonical `types.ts` re-exports). Added `npm run test:units` (4 tests) to CI and deploy preflight.
- Batch 3: effect deps corrected (including `useCallback` for draft helpers), AMRAP timer/auto-end effects, and the advancement popup made reachable by awaiting `checkAdvancement()` before `onEnd()` with a deferred-navigation ref.

**HEAD at end of session:** `8688274` (deploy version info); code commit `1bab317`.

**Key files touched:** `CODE-REVIEW.md`, `CONTEXT.md`, `TODO.md`, `memory-index.md`, `memory/changelog.md`, `memory/session-log.md`, `backend/main.py`, `backend/models.py`, `backend/migrations/versions/0002_is_warmup.py`, `backend/tests/test_item5_backend_contract.py`, `frontend/src/utils/units.ts`, `frontend/src/types.ts`, `frontend/src/api.ts`, `frontend/src/pages/*.tsx`, `frontend/tests/units-contract.test.mjs`, `frontend/package.json`, `frontend/.gitignore`, `.github/workflows/ci.yml`, `scripts/deploy.py`.

**Known issues left for next session:** build 1.0 (3) archived locally with the correct bundle, but `xcodebuild -exportArchive` failed with "Failed to Use Accounts — App Store Connect access for Z754V7H9QR is required". Needs the user to re-sign into Xcode's Apple account (or an ASC API key); nothing was uploaded. Then item 6 (AI removal + MCP).

---

## 2026-12-24 — Code review and remediation (items 1-4)

**Goal:** Review the Askeo Fitness codebase (the app was originally built by a different AI) and work through the findings in commit → push → deploy → verify batches.

**Outcome:** Items 1-4 of `CODE-REVIEW.md` complete and deployed; 103 backend tests pass, CI green, `/api/version` `9f36142`, tree clean, local == origin/master. Session ended for the night at the user's request; item 5 is next.

**What happened:**
- Four independent reviews (progression engine, FastAPI layer, frontend, engineering posture) written up in the new `CODE-REVIEW.md` with an ordered 6-item fix plan. Key findings: committed `DEBUG_SECRET`, no Google token audience check, duplicate `/api/coach/override` stub, IDOR/leaks, ~40 hand-written startup ALTERs, one test file, and a progression engine whose picker output was overridden by `FOUNDATION_PARAMS`.
- Security batch: revoked the secret from `fly.toml`, Fly secrets and the machine env; fixed Google login; removed the duplicate stub; added ownership checks and an explicit CORS allowlist; stopped logging password material.
- Safety net: declared pytest, added regression/characterization tests, added deploy preflight gates and GitHub Actions CI, adopted Alembic with `alembic upgrade head` in `backend/entrypoint.sh`.
- Progression (8 batches): unified phase normalization and 1-10 effort bands (ADR-018), completed the transition matrix, removed double-deload, made the model picker authoritative, deleted ~2,000 lines of dead code (frontend `rules.ts` port, orphaned models, unreachable `is_set_target` branches, second engine endpoint), centralized the 14-key prescription contract with a 36-case exact-output baseline.
- Decisions: ADR-016/017 retire the in-app AI coach tab and all LLM-backed features in favor of MCP; ADR-018 fixes effort bands. Meal-planner backlog mirrors the MCP direction; recipe nutrition filter + bulk tag and MCP items are spec-only, gated on the earlier build approval which was later lifted for code work.

**HEAD at end of session:** `22a87ec` (docs checkpoint), local and `origin/master` in sync.

**Key files touched:** `CODE-REVIEW.md`, `CONTEXT.md`, `TODO.md`, `memory-index.md`, `memory/changelog.md`, `memory/decisions.md`, `memory/session-log.md`, `backend/main.py`, `backend/progression.py`, `backend/rules.py`, `backend/effort.py`, `backend/models.py`, `backend/alembic.ini`, `backend/migrations/`, `backend/entrypoint.sh`, `backend/Dockerfile`, `backend/requirements*.txt`, `backend/tests/`, `frontend/src/rules.ts`, `frontend/src/api.ts`, `frontend/src/pages/ActiveWorkoutScreen.tsx`, `scripts/deploy.py`, `scripts/build-version.py`, `fly.toml`, `.github/workflows/ci.yml`.

**Known issues left for next session:** `CODE-REVIEW.md` item 5 (frontend units, typed API, `is_warmup`, `sets_target`/`rest_seconds`, effect deps, unreachable popup) and item 6 (ADR-016/017 AI removal + MCP). Item 5 needs a fresh TestFlight build for on-device testing. `fly ssh console` was unavailable (tunnel timeout), so production Alembic revision wasn't checked directly.

---

## 2026-12-23 — TestFlight distribution of current local build

**Goal:** Bring the TestFlight build up to the code running on the Xcode-connected device.

**Outcome:** Done. TestFlight build 1.0 (2) reached "Testing" and went straight to testers without another Beta App Review; both devices now run the same bundle.

**What happened:**
- `scripts/deploy.py` pipeline green: backend deployed at `edfe366` (was `27c9e1c`), frontend rebuilt to `index-BBvjcpGP.js`, `npx cap sync ios` run.
- `CURRENT_PROJECT_VERSION` 1 -> 2 and `ITSAppUsesNonExemptEncryption=false` in Info.plist; no repeat export-compliance prompt.
- Headless Release archive (`Askeo-1.0-2.xcarchive`) + `xcodebuild -exportArchive` upload succeeded; simulator build green.
- Build 1.0 (2) added to the external TestFlight group -> "Testing" (subsequent build of version 1.0, no full review).
- Documentation audit and checkpoint: CONTEXT.md, MEMORY-INDEX.md, TODO.md, RELEASE-NOTES.md, BUGS.md, BUILD-NOTES.md.

**Known issues left:** Active bugs listed in BUGS.md (including Assisted Pull-Up `inverted_weight_reps`); no build blockers.

---

## 2026-09-18 — Project cleanup + sync process definition (HEAD: 95b47a7)

**Goal:** Clean project state, define session lifecycle process, resolve 5 uncommitted files with unclear provenance.

**Outcome:** Done. Both machines at 95b47a7, clean working trees, no untracked files.

**What happened:**
- Read "Last Session" logs from Mac Downloads folder — found stale root ActiveWorkoutScreen.tsx was being compiled by Xcode instead of patched frontend version (already fixed in prior session), simulator 500s on /rules/next-prescription
- Audited Linux: 11 commits behind origin/master, 5 uncommitted files (api.ts, HistoryScreen.tsx, SettingsScreen.tsx, vite.config.ts, backend/Dockerfile) with no record of why they existed
- Audited Mac: clean, at d2e4013, stale root files already cleaned
- Backend URL audit: askeo.fit and smartlift-api.fly.dev are aliases — same Fly app (server 57f2b87, IP 66.241.124.80). .env sets runtime URL on both machines, making hardcoded defaults in api.ts irrelevant
- Resolved 5 files: 2 real fixes committed (api.ts token recovery from localStorage on 401/403, HistoryScreen.tsx JSX closing brace), 3 drift reverted (Dockerfile BUILD_TIMESTAMP — never used, SettingsScreen placeholder — cosmetic only, vite.config __API_BASE_URL__ — redundant with .env)
- Rewrote MEMORY-INDEX.md with current state, sync definition, sync workflow, pre-build check, Session Lifecycle process
- Created session-lifecycle.md skill reference with full process detail + known issues this process caught
- Added Recent sessions section to ~/.hermes/memories/MEMORY.md for future session catch-up
- Both machines pulled to origin/master, verified clean

**Known issues left:** Backend deployed at 60019a7 (behind frontend HEAD 95b47a7). POST /api/rules/next-prescription returns 500 — app falls back to local rules. This is the progression bug we were investigating before cleanup.

**Files touched:** MEMORY-INDEX.md, memory/changelog.md, memory/session-log.md (this file), ~/.hermes/memories/MEMORY.md, memory/session-lifecycle.md (new — copied from .hermes/skills/project-context/references/), .hermes/skills/project-context/references/session-lifecycle.md (updated to point to repo copy), .hermes/skills/software-development/smartlift-deploy-debug/references/session-2026-09-18-project-cleanup-and-sync-process.md (created)

---

## 2026-09-17 — Stale file discovery + simulator log capture (HEAD: d2e4013)

**Goal:** Investigate why Xcode Run wasn't picking up the ActiveWorkoutScreen.tsx fix, capture iOS simulator logs.

**Outcome:** Found root cause (stale duplicate file), fixed it, captured simulator logs showing 500s. Session interrupted before full cleanup.

**What happened:**
- Found two copies of ActiveWorkoutScreen.tsx: stale root copy (62582 bytes, Sep 17, pre-fix, NOT in git) and patched frontend copy (62879 bytes, Sep 18, commit d2e4013). Xcode was compiling the root copy — that's why Run didn't help
- Replaced root copy with patched frontend version, verified MD5 match
- Captured iOS simulator logs from "Last Session" in Downloads folder — repeating 500 errors on /api/rules/next-prescription, 401 errors, app falling back to local rules
- Diagnosed: backend /rules/next-prescription endpoint returning 500 (internal_server_error) — need to check Fly logs for actual traceback
- User interrupted: "we need to clean and organize the project as a whole" — session stopped before committing cleanup

**Known issues left at session end:** 5 uncommitted files on Linux (still there at start of Sept 18 session), Linux 11 commits behind origin/master, no documented sync process, no session log

**Files touched:** ActiveWorkoutScreen.tsx (root, replaced with patched version), frontend/src/pages/ActiveWorkoutScreen.tsx (patched in commit d2e4013)

---

## 2026-09-18 — Documentation reorganization: session log in repo, MEMORY.md trimmed to pointer (HEAD: 1ec2e16)

**Goal:** Move session history out of ~/.hermes/memories/MEMORY.md (which fills up fast) into a versioned repo file that MEMORY.md points to. Future sessions read MEMORY.md → get pointed to session-log.md → read recent entries to catch up.

**Outcome:** Done. Both machines at 1ec2e16, clean working trees.

**What happened:**
- Created `memory/session-log.md` in repo — chronological record of sessions that changed project state, versioned alongside the code
- Created `memory/session-lifecycle.md` in repo — copies the Session Lifecycle process from .hermes/skills/ into the repo where it's versioned and referenced by MEMORY-INDEX.md
- Trimmed ~/.hermes/memories/MEMORY.md from 5715 bytes to 4247 bytes — removed the inline "Recent sessions" section, now it's a pure pointer to `memory/session-log.md`
- Added `.hermes/` to `.gitignore` — Hermes local config stays out of the repo cleanly
- Updated session-lifecycle.md to point to repo copy of session-log.md
- Both machines verified clean at HEAD 1ec2e16

**Known issues left:** Backend deployed at 60019a7 (behind frontend HEAD 1ec2e16). POST /api/rules/next-prescription returns 500 — app falls back to local rules. This is the progression bug we were investigating before cleanup.

**Files touched:** memory/session-log.md, memory/session-lifecycle.md, .gitignore, MEMORY-INDEX.md, ~/.hermes/memories/MEMORY.md

- One entry per session that changed project state meaningfully (code, config, process, docs)
- Investigation-only sessions ("look at logs", "read the code") get a brief entry if they surfaced something important
- HEAD at end of session is recorded so future sessions can diff against it
- Known issues left for next session are called out explicitly
- Full transcripts: `session_search(query="...")` in Hermes DB
- Debug session notes: `.hermes/skills/software-development/smartlift-deploy-debug/references/session-YYYY-MM-DD-*.md`

## How to use this at session start

1. Read `MEMORY.md` (auto-injected — has pointer to this file)
2. Read the most recent entry here to understand current state + what's pending
3. If you need more detail on a specific past session, search the session DB or read the reference file
4. Before starting work, run the sync audit (memory-index.md §Session Lifecycle) — don't assume state from this log is current
5. When a session gets compacted (context compression), update this log with what was lost before the new session starts

---

## 2026-09-18 — AI trainer mode removal + local prescription refactor (HEAD: 0b98162, session compacted)

**Goal:** Remove the `ai_trainer`/`manual` mode toggle from the app. The app now runs in a single mode where prescriptions are computed locally from last-session data — no backend call needed for progression. Also rebrand from "Coach — AI Trainer" to "Askeo — Workout Logger".

**Outcome:** Code changes done and synced to both machines at `0b98162`. Build pipeline fixed (Vite → public/ → Xcode). Mac build succeeds but **doesn't work on device yet** — app still spins on workout start, weights/reps don't load.

**What happened:**

1. **Read "Last Session" logs from Mac Downloads** — found the app was running old cached build despite code being correct. The logs showed `workout_mode=manual` and `auto-expand expandedExerciseId` which don't match the new code.

2. **Root cause identified — three layers of stale build:**
   - Xcode DerivedData had old `index-C8YdHIly.js` with `workout_mode` references
   - Xcode project (`App.xcodeproj`) has no Vite build step — it just copies `public/` folder as-is into the app bundle
   - Node not in PATH on Mac — needed nvm path (`/Users/phillipwalters/.nvm/versions/node/v22.23.2/bin/node`)

3. **Fixed the build pipeline:**
   - Updated `frontend/index.html`: title "Askeo — Workout Logger", app name "Askeo"
   - Set up Vite build: `nvm node → vite build --outDir dist → copy dist/* to public/`
   - Verified new JS has zero `workout_mode`, correct `auto-expand` log format, local prescription logic

4. **Multiple Xcode build attempts failed/stalled:**
   - First attempts timed out — `xcodebuild` requires Xcode CLI tools pointed at `/Applications/Xcode.app` (was pointing at command-line tools)
   - Build would get stuck at 332 object files (all SPM dependencies compiled, CapApp-SPM not building)
   - Final successful build: killed stuck build, deleted DerivedData, resolved SPM packages fresh, built with `generic/platform=iOS Simulator` destination → **BUILD SUCCEEDED**

5. **Build output had wrong JS:** Xcode cached old `public/` content. Fixed by:
   - Deleting stale `public/assets/` and `public/index.html` from DerivedData build output
   - Copying fresh Vite output directly into built `App.app/public/`
   - Removing old unreferenced files (`index-C8YdHIly.js`, `index-NwG2PYyC.css`)
   - Final verified: `index-frJq0BiK.js` (843,227 bytes, binary-identical to dist), `index-BkMjE_7v.css`, correct title, zero `workout_mode`

**Key files touched:**
- `frontend/index.html` — title + app name rebrand
- `frontend/src/pages/SettingsScreen.tsx` — removed ai_trainer/manual toggle
- `frontend/src/pages/ActiveWorkoutScreen.tsx` — local prescription logic, removed backendPrescriptions, auto-expand rewrite
- `frontend/src/rules.ts` — trimmed (computeCoachState, computeProgression kept; RIR references removed)
- `frontend/src/api.ts` — (verified no ai_trainer refs remain)
- Mac DerivedData + built App.app/public/ — stale files cleaned, fresh Vite build in place

**Remaining issues (NOT fixed, carry to next session):**
1. **App still doesn't work on device** — workout starts, spinner spins forever, no weights/reps load. Built app is correct (verified in bundle) but device hasn't been updated with new build. User needs to Run from Xcode.
2. **Coaching message wording** — user wants to redesign the "Session Target" box text. Set 1 message should say "In your last [routine] session, for [exercise], you did [weight] lbs, effort [level]..." instead of current wording. Set 2+ should show "Set Target" not "Session Target" with different logic (pull from previous set in current session, not last session).
3. **Set 2+ progression algorithm** — needs to pull from the previous set of the current session (not last session), hold weight if reps missed or form not clean.
4. **SVG parsing error in logs** — `Error: Problem parsing d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 0 0118 0z"` appears in both old and new builds. Looks like an SVG path parsing issue, possibly in a button icon. Not investigated yet.
5. **401 errors on API calls** — seen in logs, could be token issue or backend not matching frontend expectations.
6. **Mac uncommitted changes** — `frontend/index.html` and `frontend/public/` changes not committed. Should be committed before next session starts.

**Mac build state:** DerivedData at `/Users/phillipwalters/Library/Developer/Xcode/DerivedData/App-dwvmsmzetlrqcmcjblihbhkhvmnm/`. Built app at `.../Build/Products/Debug-iphonesimulator/App.app/`. `public/` in built app has correct fresh JS. User needs to Run from Xcode to install on device/simulator.

**Build commands (for future reference):**
```bash
# Vite build (nvm node required):
cd ~/workout-logger/frontend
/Users/phillipwalters/.nvm/versions/node/v22.23.2/bin/node node_modules/.bin/vite build --outDir dist
rm -rf public/assets public/index.html
mkdir -p public/assets
cp dist/assets/index-*.js public/assets/
cp dist/assets/*.css public/assets/
cp dist/index.html public/index.html

# Xcode build:
/Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild -project frontend/ios/App/App.xcodeproj -scheme App -configuration Debug -destination 'generic/platform=iOS Simulator' build
```

**Sync state:** Both machines at `0b98162`. Linux clean. Mac dirty (uncommitted index.html + public/). Origin/master at `0b98162`.

**Files touched:** frontend/index.html, frontend/src/pages/SettingsScreen.tsx, frontend/src/pages/ActiveWorkoutScreen.tsx, frontend/src/rules.ts, frontend/ios/App/App.xcodeproj/project.pbxproj (read-only audit), Mac DerivedData (cleaned + rebuilt)

---

## 2026-11-02 — Credentials, WireGuard, production database, backups

**Goal:** Set up production access and backup/security basics while continuing exercise-library work.

**Outcome:** Setup items completed; DNS/Fly tunnel and direct Postgres connectivity issues remained at the time of the note.

**What happened:**
- LastPass set up with the production DATABASE_URL; lpass CLI installed at `/opt/homebrew/bin/lpass`.
- WireGuard tunnel reset on the Mac Studio (new peer); Fly.io logged in with Google OAuth; `FLY_ACCESS_TOKEN` unset.
- DNS did not resolve Fly.io hostnames (system DNS pointed at the router, 192.168.1.1); SSH to Fly via the tunnel worked; direct Postgres connections from the Mac Studio failed.
- Confirmed 15 exercises with NULL auto-tag fields (stretching + squat variations); started the classification script.
- Confirmed ability to query production logs; added a manual pg_dump backup process to `~/Projects/askeo/backups/`; `.gitignore` excludes `backups/`.
- TODO.md updated with the backup process and dynamic warmup plan.

**Known issues left:** DNS not resolving Fly.io hostnames; direct Postgres connections from the Mac Studio failing; classification in progress; dynamic warmup not started.
