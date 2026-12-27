# Active Context
last_updated: 2026-12-26

Purpose: the live task and next actions for the current session. Rewrite this file when the task changes; if the Current Task below does not match what you are doing right now, the latest user message wins.

Updated when work in progress changes.

## Current Task
Two-track progression work, **paused for the night 2026-12-26**. Checkpoint
state: two-track plan steps 1, 2, 3 and 7 are implemented and shipped in
TestFlight builds 1.0 (14)/(15)/(16), with ADR-030's instantiation path in
1.0 (16). ADR-031 (HIIT skill session) and ADR-032 (HIIT pre/post summary
modules) are settled but unbuilt; steps 4-6, 8, 9 remain unbuilt. The plan is
`docs/two-track-progression-plan.md`.

**Build 1.0 (16) is both the current and newest TestFlight build** — ASC
`bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d`, `VALID`, external and internal
`IN_BETA_TESTING`, `betaReviewState=APPROVED`, `autoNotifyEnabled=true`, in the
external group; re-verified through the ASC API 2026-12-26. No app code has
changed since that archive (only the owner-only curation tool), so no new
TestFlight build is needed. Tree clean at `885a357`, local == origin/master;
`/healthz` ok, `/api/version` = `4aff700`.

**Active gate:** the owner-only `benchmark_workouts` catalogue still ships empty
(0 rows). The user fills in one AMRAP and one For Rounds in the local curation
web form (`http://localhost:8787`), Hermes verifies each through the admin API,
the user tests "Start this workout" on build 16, and only then does step 4 +
ADR-032's HIIT pre/post modules get built. The original ordered plan (step 2 UI
bug sweep, step 3 create & clone, step 4 exercise image upload, step 5 HIIT of
the Day) and the full account reset remain open but deprioritized.

## Completed (2026-12-25, step 1 of the ordered plan)
- **ADR-019 Quick Setup:** 22-question questionnaire replaced by 4 questions
  (units, coach progression, gym/equipment preset, informative Foundation
  choice). Forced once on first login via a server-side `survey_state`
  `AppSetting`; skip/cancel recorded; "Take Survey" in Profile for retakes.
  Equipment presets map to the 17 singular `EQUIPMENT_CATEGORIES` keys;
  block-state POST fixed (`/progression/block-state`, descriptive phases).
- **ADR-020 Foundation effort gate:** `FOUNDATION_MAX_EFFORT_FOR_INCREASE = 7`;
  weight held when any recent-session set was effort 8-10, even at rep cap.
- **Natalie first-impression bugs:** no-history coach banner guard in `rules.py`,
  `saving` cleared in `SettingsScreen.save()`, questionnaire re-trigger removed
  (BUGS.md section retired).
- **Tests:** `backend/tests/test_foundation_effort_gate.py` (8 tests) and
  `frontend/tests/quick-setup-contract.test.mjs` wired into `test:units`.
- **Verification:** 121 backend tests pass, 7 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green
  (`/healthz` 200, smoke 401), `/api/version` = `78009d1`, archive upload and
  ASC beta review green, tree clean, local == origin/master.

## Completed (2026-12-24)
- Four independent reviews (progression engine, FastAPI layer, frontend, engineering posture) written up in `CODE-REVIEW.md` with an ordered 6-item fix plan and per-batch verification notes.
- **Item 1-2 (security):** removed the committed `DEBUG_SECRET` from `fly.toml`, unset the Fly secret, blanked the production machine env; Google login verifies `aud`/`iss`/`email_verified`; deleted the shadowed duplicate `/api/coach/override` stub; enforced ownership on writes and per-user filters on reads; `/api/exercise-library/sync` admin-only; explicit `ALLOWED_ORIGINS` CORS allowlist; no password material in login logs.
- **Item 3 (safety net):** pytest declared, `test_security_fixes.py` + progression-engine tests; `scripts/deploy.py` refuses a dirty tree, runs pytest + `npm run build`, fails on commit errors and verifies TLS; GitHub Actions CI; `_run_migrations()` fails loudly; Alembic baseline + `alembic upgrade head` in the entrypoint.
- **Item 4 (progression):** eight batches — deload cycles back to hypertrophy; `strength_peak` → StrengthCModel, `deload` → MaintenanceModel; `normalize_phase` single source; 1-10 effort bands (ADR-018, `backend/effort.py`); picker authoritative; retired the dead frontend `rules.ts` port, `_model_prescription()` single 14-key contract with a 36-case baseline, and the second-engine endpoints.
- **Item 5 (frontend contract, three batches):**
  - Backend: `SetLog.is_warmup` persisted (Alembic `0002_is_warmup` + SQLite guard) and echoed by all set-log schemas; warmups excluded from every progression/load/history query; `SessionTargetResponse` returns real `sets_target`/`rest_seconds` (template override → global setting → 90).
  - Frontend: `utils/units.ts` is the single conversion contract (canonical lbs + meters at rest; display lbs/kg and miles/meters only at the boundary). Fixed the TemplateEditor metric load/save shrink, all `ActiveWorkoutScreen` `next_weight` double conversions, inline set editing in `SortableExerciseCard`/`HistoryScreen`, AMRAP round distance in `PostWorkoutScreen`, and `formatDistance`/placeholders. `api.ts` `request<T>` is generic and re-exports canonical `types.ts` shapes; `getSessionTargets` returns `SessionTarget[]`.
  - Effects + popup: deps now list only values read (with `useCallback` for draft helpers), AMRAP effects include `isAmrap`/`timerStarted`; `endWorkout` awaits `checkAdvancement()` before `onEnd()` and defers navigation until the popup is confirmed/skipped, so it is reachable.
  - New test gate: `npm run test:units` (4 tests) wired into CI and deploy preflight.
- ADR-016/017 (retire in-app AI tab / LLM-backed features in favor of MCP) implemented and shipped in TestFlight build 1.0 (4); MCP integration is the deferred follow-on. ADR-018 (1-10 effort bands) recorded in `memory/decisions.md`.
- **Verification at build 1.0 (4):** 113 backend tests pass, 4 frontend units tests pass, frontend build exit 0, deploy health + smoke OK, `/api/version` shows `9596db1`, CI green, tree clean, local == origin/master. Deploy version-info commit `47f65c3`; synced web bundle `index-Bkk8GfC4.js`.

## Next Actions
- **Checkpoint 2026-12-26 (end of night):** user done for the night. The final
  request of the previous Slack thread ("update all the documentation and commit
  everything") was never processed because the included Hermes usage ran out —
  this checkpoint fulfills it. Verified live: git clean at `885a357`, local ==
  origin/master; `/healthz` ok, `/api/version` = `4aff700`;
  `GET /api/benchmark-workouts` = 0 rows; curation form 200 on localhost:8787;
  ASC newest build 16 `IN_BETA_TESTING` / `APPROVED`. No new TestFlight build
  needed: no app code changed since 1.0 (16), only the admin curation tool.
- **Next session (user-owned first step):** fill in one AMRAP and one For Rounds
  in `http://localhost:8787`, then tell Hermes to verify each through the admin
  API and test "Start this workout" on build 16. After that, build plan step 4
  (HIIT skill session, ADR-031) and the ADR-032 HIIT pre/post summary modules.
- **Curation tool running 2026-12-26:** `scripts/benchmark_curator.py` +
  `scripts/benchmark_curator.html` serve a local form at
  `http://localhost:8787` with structured fields, exercise-library search
  (exact IDs), movement rows with sets/reps/weight/distance, live JSON preview
  and a one-click write to the admin-only `POST /api/benchmark-workouts`.
  Credentials come from LastPass on each request; nothing secret is in the
  browser or the repo. Start with `python3 scripts/benchmark_curator.py 8787`.
  Verified: form 200, exercise search 2 hits for "thruster", preview builds
  the exact payload, validation rejects missing names/IDs, catalogue still 0
  rows (no definitions written by the agent — the user fills the form).
- **Build 1.0 (16) shipped 2026-12-26:** ADR-030 instantiation path in
  `Askeo-1.0-16.xcarchive`, `index-mhZcs7iw.js` (verified in archive), ASC
  `bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d`, external `IN_BETA_TESTING`, beta
  review `APPROVED`. `scripts/deploy.py` green (`/api/version` = `4aff700`,
  health 200, smoke 401), CI green. Full headless archive + upload +
  distribution. On-device test pending; the catalogue is still empty until the
  workout-building session.
- **ADR-030 / instantiation path implemented 2026-12-26:** curated definitions
  now instantiate into per-user doable HIIT templates with real `ExerciseEntry`
  rows, a "Start this workout" action on the Benchmarks screen, and
  `BenchmarkResult` rows bound to the definition when a session's HIIT result
  is saved (user-selected scaling, deterministic rep-total score, idempotent
  on `session_id`). `frontend/src/types.ts` now declares
  `benchmark_workout_id` on `WorkoutTemplate`/`WorkoutTemplateUpdate`. 164
  backend tests, 37 frontend tests, `tsc --noEmit` clean. The catalogue stays
  owner-only; the workout-building session can now produce workouts users
  actually do. Steps 4-6, 8, 9 remain unbuilt.
- **Build 1.0 (15) device test (2026-12-26, user):** on 15, "I see benchmarks,
  looks good". No issues reported. Retest logging / scaling deltas not yet
  exercised because the catalogue ships empty until the workout-building
  session; no fixes requested. Gate cleared for the next step.
- **Build 1.0 (15) shipped 2026-12-26:** benchmark taxonomy + retest model in
  `Askeo-1.0-15.xcarchive`, `index-BCG1yjbd.js` (verified in archive), ASC
  `328c5f1d-e057-4afb-924e-0cb29e319035`, external `IN_BETA_TESTING`, beta
  review `APPROVED`. `scripts/deploy.py` green (`/api/version` = `39a1d17`,
  health 200, smoke 401), `fly logs` confirms the 0003 Alembic upgrade on
  production Postgres, CI green. Full headless archive + upload + distribution.
- **Step 3 implemented 2026-12-26 (two-track plan):** `BenchmarkWorkout` +
  `BenchmarkResult` models, `0003_benchmark_taxonomy` Alembic revision +
  SQLite `cols()` guard, `WorkoutTemplate.benchmark_workout_id`, admin-only
  curation endpoint, read catalogue, result logging with scaling validation,
  retest-delta endpoint (deltas grouped by scaling), and a Benchmark screen
  with group filters, history, deltas and a log form. 161 backend tests, 33
  frontend tests, `tsc --noEmit` clean. **The catalogue ships empty on
  purpose** — a separate workout-building session will pick the Places and
  Names, add the exercises, and define the workouts; no names or loads are
  invented by the agent. Steps 4-6, 8, 9 remain unbuilt.
- **Build 1.0 (14) device test (2026-12-26, user):** on 14, "it looks ok", and
  the "How progression works" instructions are visible in Settings. No issues
  reported. Quick Setup intro page and HIIT-specific gating (no Foundation
  pill, no phase-clock anchor) not explicitly confirmed on device yet; no
  fixes requested. Gate cleared for moving on to the next plan step.
- **Build 1.0 (14) shipped 2026-12-26:** two-track steps 1/2/7 in
  `Askeo-1.0-14.xcarchive`, `index-BDmW2wPM.js` (verified in archive), ASC
  `ddf6bb51-e680-4f8a-904d-6798b0e411b4`, external `IN_BETA_TESTING`, beta
  review `APPROVED`. `scripts/deploy.py` green (`/api/version` = `8bb3c96`,
  health 200, smoke 401), CI green, `GET /api/progression/track` returns 401
  unauthenticated (endpoint present). Full headless archive + upload +
  distribution via `scripts/upload-testflight.sh`.
- **Two-track steps 1/2/7 implemented (2026-12-26, ADR-026 option A):**
  `backend/track.py` + 16 backend tests; `GET /api/progression/track`,
  `training_style`/`progression_enabled` on phase-status, and
  `equipment`/`category` on `ExerciseEntryOut`; `check_advancement`,
  `end_session` anchoring, session-targets and calculate gated on the derived
  flag; Home phase tile gated, Quick Setup "How Askeo Progresses Your
  Training" intro section (no new question) and Settings "How progression
  works" entry. 157 backend tests, 28 frontend tests, `tsc --noEmit` clean.
  Steps 3-6, 8, 9 (HIIT benchmark model, strength-day format, structured
  builder, HIIT history/graph, progression preferences, global HIIT library)
  are unbuilt — do not test those workflows yet.
- **Priority (user, 2026-12-26):** two-track plan step 1 over the original
  ordered plan (step 2 UI bug sweep, step 3 create & clone, step 4 exercise
  image upload, step 5 HIIT of the Day) and over the pending on-device test;
  those remain open but do not block step 1.
- **Build discrepancy reconciled and resolved 2026-12-26 (ASC API):** build
  1.0 (12), ASC `56287c98-afb3-426f-8ab6-5f6d6f170311`, `VALID`, uploaded
  11:51 local, had been internal-only (`externalBuildState=
  READY_FOR_BETA_SUBMISSION`, no `betaAppReviewSubmission` row) — an Xcode
  Organizer upload with no group-add or review submission, no local archive.
  Docs listing 1.0 (11) as current were correct for external distribution, not
  stale. Per the user's go-ahead the two distribution calls were run: group-add
  (204), `POST /betaAppReviewSubmissions` (201), and
  `externalBuildState=IN_BETA_TESTING` with `betaReviewState=APPROVED`.
  `autoNotifyEnabled=true`, so external testers were notified. 1.0 (12) became
  the current external build. No re-upload and no new archive. Its contents were
  never verified; the user chose to skip that forensics and move to a clean,
  documented 1.0 (13).
- **Build 1.0 (13) shipped 2026-12-26 (agent-owned pipeline):** skipped the
  unresolved 1.0 (12) contents on user direction. Hardened
  `scripts/upload-testflight.sh` (poll for `VALID`, group-add, beta-review
  submission, require `externalBuildState=IN_BETA_TESTING` before exit 0) and
  bumped `CURRENT_PROJECT_VERSION` 11 -> 13 (`2e1158e`). `npm run build` +
  `npx cap sync ios`, headless archive `Askeo-1.0-13.xcarchive`
  (`CFBundleVersion=13`, `index-DKfCsjDZ.js`, encryption false), then
  `scripts/upload-testflight.sh`: upload succeeded, 7 polls to `VALID`, ASC
  `24f32729-d5c3-4c0f-bba1-95ac97fc2919`, external `IN_BETA_TESTING`,
  `betaReviewState=APPROVED`. No frontend source change since 1.0 (11), so 13
  is a verified re-baseline carrying the same JS bundle.
- **Popup test setup (done 2026-12-26):** on the main account (user 2),
  `block_state.start_date` was set to 2026-11-07 so the derived week is 8;
  `coach_progression=true`, `units_preference=imperial`, load 51% (<60%) so the
  low-activity message variant will show. One row only; snapshot + restore SQL
  in gitignored `backups/block_state_user2_before_phase_prompt_test_20261226.json`.
  On build 1.0 (8), end a workout (the check runs in `endWorkout`) to see the
  popup. Restore the snapshot afterwards if the account is to be reused.
- **On-device test (build 1.0 (16) pending; earlier checklist retained):**
  update to TestFlight build 1.0 (16), or Xcode
  Product → Clean Build Folder (Shift+Cmd+K) then Run. Verify the Quick Setup
  appears exactly once, skip/cancel sticks, "Take Survey" is hidden after
  completion, equipment boxes are ticked, units toggle works, and Foundation
  holds weight after an effort-8 set. At the 6-week mark verify the phase
  prompt's two messages and the Yes / +1 / +2 / restart choices. The user
  plans a full account reset to test end-to-end. Report any adjustments.
- Step 2: UI bug sweep (remaining `BUGS.md` items).
- Step 3: create & clone workout; step 4: exercise image upload (incl. the
  5MB/HEIC issue and volume-vs-Tigris decision); step 5: HIIT of the Day.
- **TestFlight (current, external):** build 1.0 (16), ASC
  `bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d`, external `IN_BETA_TESTING`, beta
  review `APPROVED`; archive `Askeo-1.0-16.xcarchive`, bundle
  `index-mhZcs7iw.js` (verified in the archive). Fully headless upload +
  distribution via `scripts/upload-testflight.sh`. Previous: 1.0 (15)
  `328c5f1d-e057-4afb-924e-0cb29e319035` (benchmark taxonomy,
  `index-BCG1yjbd.js`, device-tested); 1.0 (14)
  `ddf6bb51-e680-4f8a-904d-6798b0e411b4` (two-track steps 1/2/7,
  `index-BDmW2wPM.js`, device-tested); 1.0 (13)
  `24f32729-d5c3-4c0f-bba1-95ac97fc2919` (verified re-baseline,
  `index-DKfCsjDZ.js`); 1.0 (12)
  `56287c98-afb3-426f-8ab6-5f6d6f170311` (Xcode-side upload, contents
  unverified, skipped); 1.0 (11)
  `386d8e67-9b56-4b6d-8560-2ad744ed41d3` (`Askeo-1.0-11.xcarchive`,
  `index-DKfCsjDZ.js`) and 1.0 (10) `f71b1e17-1262-4432-a39c-1e9ddf538791`.
- Fly secrets are backfilled into LastPass (`Askeo/Fly ... Secrets`) with a names-only inventory in `SECRETS-INVENTORY.md`. Admin ASC key `X4CVUC5G52` is the only active key; retired Developer key `B9HJ58PBRZ` revoked. `trading-bot/.env` purged from local history and the Alpaca paper key regenerated, stored in LastPass `Alpaca/Alpaca API key`, and verified HTTP 200.
- **TestFlight:** build 1.0 (4) uploaded and `IN_BETA_TESTING` for internal and external groups; user confirmed good on device. Durable headless path now in place: Admin ASC API key `X4CVUC5G52` (Issuer `5f1aef38-a400-40a9-9e00-9e8991468e33`), `.p8` in `~/.appstoreconnect/private_keys/`, identifiers + attachment in LastPass note `Askeo/App Store Connect Hermes API`, automation in `scripts/upload-testflight.sh`.
- Address any bugs found in device testing.

## Notes
- Knowledge hierarchy documented in `memory-index.md`; always read it before starting work.
- All domain-specific lessons are in `memory/<topic>.md`.
- Never fall back to local backend; production is `https://askeo.fit/api`.
- Health endpoint is `/healthz` (NOT `/api/healthz`).
- Everything runs locally on the Mac Studio now.
- `fly ssh console` was unavailable (tunnel timeout) during this session; production schema state is inferred from the successful `alembic upgrade head` in the entrypoint plus health/smoke checks.
