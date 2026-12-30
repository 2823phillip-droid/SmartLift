# Build Notes

Each entry records what a build did, so we know what each one contains without digging through Slack.

## Build Notes Format

- **Build ID:** auto-generated hash from filename (e.g. `Nmg6VaBi` from `index-Nmg6VaBi.js`)
- **Date:** when built
- **Commit:** git commit at build time
- **Minified:** yes/no
- **What changed:** what this build includes/fixes

---

## Build Log

### Build `Nmg6VaBi` — 2026-09-22
- **Commit:** `aef3fbc` (feat: restore AI Coach tab with chat functionality) + `82aeb3c` (fix: global regex for {increment})
- **Minified:** NO (unminified, 1.9MB — larger than normal but preserves the fix)
- **What changed:**
  - `rules.ts`: Replaced chained `.replace()` calls with global regex `replace(/\{[^}]+\}/g, ...)` in both `fill()` functions — fixes double `{increment}` bug where second occurrence stayed literal
  - `rules.ts`: Replaced `linearMessage(prev, nextWeight)` call with inline template literal — function was undefined (removed in a later commit but call remained), which would crash at runtime
  - Source at `aef3fbc` (Sep 18 known-good) — Coach tab + linear progression working
- **Verified:** Coaching message reads "progress your weight by 5 lbs." — both `{increment}` occurrences filled correctly

### Build `C-6oBpx6` — 2026-09-21
- **Commit:** `ef1280e` (fix: coaching message placeholders)
- **Minified:** YES (856KB)
- **Status:** BROKEN — still showed literal `{increment}` in coaching message
- **Why broken:** Vite's minifier converted global regex back to chained `.replace()` calls, undoing the fix
- **Deleted:** Removed from iOS public path after `Nmg6VaBi` was built

### Build `Ciq0Nx1U` — 2026-09-16
- **Commit:** pre-Coach-tab state
- **Minified:** YES (882KB)
- **Status:** Working but predates Coach tab (`aef3fbc`)
- **Deleted:** Removed from iOS public path after `Nmg6VaBi` was built

### Build `Bfjda9_y` — ~2026-09-20
- **Commit:** unknown (intermediate)
- **Minified:** YES (843KB)
- **Status:** Working — correct "progress your weight by 5 lbs." output
- **Location:** `frontend/public/assets/` (decoy — Xcode ignores this path)
- **Note:** This was the build the user referenced as "working" but it's not in the Xcode path

---

## Build Rules Going Forward

1. **Always record:** commit hash, minified or not, what changed
2. **Verify after build:** grep for known coaching message strings to confirm fix survived
3. **Check index.html:** confirm it references the right JS chunk
4. **Clean old builds:** remove stale index-*.js files from iOS public path before copying new ones
5. **If minified build breaks a fix:** try unminified first to confirm fix works, then investigate minifier behavior

---

## Build Log

### Build 1.0 (11) — 2026-12-26 (Home phase-status tile, ADR-025)
- **What changed:** read-only `GET /api/progression/phase-status`, `PhaseStatus`
  type + `api.getPhaseStatus()`, Home tile with week/progress bar/date line.
- **Verified:** 141 backend tests pass, 23 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green.
- **Minified:** YES (`index-DKfCsjDZ.js`, synced to iOS public path).
- **Deploy:** `5606382` + `661fd13` (deploy version-info), `/api/version` =
  `5606382`, CI green on both, `/healthz` 200.
- **Release:** `Askeo-1.0-11.xcarchive`, `CFBundleVersion=11`,
  `-exportArchive` -> `Upload succeeded`. ASC build
  `386d8e67-9b56-4b6d-8560-2ad744ed41d3`, added to Askeo External, beta review
  submission `APPROVED`, `externalBuildState=IN_BETA_TESTING`. First ASC poll
  timed out (build not visible after 6 min); a second export/upload registered
  it, then distribution succeeded.

### Build 1.0 (10) — 2026-12-26 (ADR-023 + ADR-024)
- **What changed:** `workout_week_start` setting + Settings selector + Quick
  Setup question; week-boundary helpers (`week_start_day`, `week_start_for`,
  `next_week_start`, `phase_weeks`); first-workout anchor in `end_session`;
  `phase_anchor_pending` / `pending_phase_change` durable settings;
  last-week prompt with effective date; `week_boundary` transition applied on
  the boundary; `volume_stats` grouping follows the configured week.
- **Verified:** 138 backend tests pass, 21 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green.
- **Minified:** YES (`index-CjNq_qNQ.js`, synced to iOS public path).
- **Deploy:** `d23d2d1` + `daa2935` (deploy version-info), `/api/version` =
  `d23d2d1`, CI green on both, `/healthz` 200.
- **Release:** `Askeo-1.0-10.xcarchive`, `CFBundleVersion=10`,
  `-exportArchive` -> `Upload succeeded`. ASC build
  `f71b1e17-1262-4432-a39c-1e9ddf538791`, added to Askeo External, beta review
  submission `APPROVED`, `externalBuildState=IN_BETA_TESTING`.

### Build 1.0 (9) — 2026-12-26 (Optional post-workout notes)
- **What changed:** `PostWorkoutScreen` no longer disables the send/skip button
  on empty feedback; quick tag tiles added; `feedbackText` combines typed notes
  and tags, and no coach messages are written when it is empty.
- **Verified:** 131 backend tests pass, 18 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green.
- **Minified:** YES (`index-CkTn12qG.js`, synced to iOS public path).
- **Deploy:** `56e1660` + `d0d0148` (deploy version-info), `/api/version` =
  `56e1660`, CI green on both, `/healthz` 200.
- **Release:** `Askeo-1.0-9.xcarchive`, `CFBundleVersion=9`,
  `-exportArchive` -> `Upload succeeded`. ASC build
  `4d1b5c51-ef5a-4255-8506-6fdb85605fc3`, added to Askeo External, beta review
  submission `APPROVED`, `externalBuildState=IN_BETA_TESTING`.

### Build 1.0 (8) — 2026-12-26 (Volume tile polish)
- **What changed:** removed the standalone all-time volume tile (row now
  `grid-cols-2`), plain `lbs`/`kg` labels on Home tile + popup + backend
  congrats message, backend units awareness via `units_preference`, removed
  `api.getTotalVolume()` and its Home state.
- **Verified:** 131 backend tests pass, 15 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green.
- **Minified:** YES (912.80 kB, `index-DAqmw3Y4.js`, synced to iOS public path).
- **Deploy:** `2ea9323` + `dff5293` (deploy version-info), `/api/version` =
  `2ea9323`, CI green on both, `/healthz` 200.
- **Release:** `Askeo-1.0-8.xcarchive`, `CFBundleVersion=8`,
  `-exportArchive` -> `Upload succeeded`. ASC build
  `600b4c71-142b-4605-8f56-cf4479c93c64`, added to Askeo External, beta review
  submission `APPROVED`, `externalBuildState=IN_BETA_TESTING`.

### Build 1.0 (7) — 2026-12-26 (Home volume tile)
- **What changed:** `VolumeStats` type, `api.getVolumeStats()`, wide Home
  "Volume" card with this week / previous week / average / total + delta,
  all-time volume tile relabeled and converted through `formatVolume`.
- **Verified:** 130 backend tests pass, 14 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green.
- **Minified:** YES (913.26 kB, `index-DPFrGcrE.js`, synced to iOS public path).
- **Deploy:** `a812d2d` + `1327112` (deploy version-info), `/api/version` =
  `a812d2d`, CI green on both, `/healthz` 200.
- **Release:** `Askeo-1.0-7.xcarchive`, `CFBundleVersion=7`,
  `-exportArchive` -> `Upload succeeded`. ASC build
  `46fb9c19-9cbc-4757-a885-586be3ec4beb`, added to Askeo External, beta review
  submission `APPROVED`, `externalBuildState=IN_BETA_TESTING`.

### Build 1.0 (6) — 2026-12-26 (ADR-021 + ADR-022)
- **What changed:** `weeks_in_phase` elapsed-calendar-week derivation;
  `get_block_state` caches/returns derived week; silent auto-advance removed
  from `calculate`; `advancement/check` prompts at the week threshold with
  load-met/load-not-met messages; `advancement/confirm` takes
  `advance`/`extend_1`/`extend_2`/`restart`; `GET /api/stats/volume` added;
  popup shows Load Meter + volume with all choices; "Take Survey" hidden once
  done/skipped.
- **Verified:** 130 backend tests pass, 11 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green.
- **Minified:** YES (911.98 kB, `index-DIa9NlPQ.js`, synced to iOS public path).
- **Deploy:** `9f7b084` + `6e72da4` (deploy version-info), `/api/version` =
  `9f7b084`, CI green on both, `/healthz` 200.
- **Release:** `Askeo-1.0-6.xcarchive`, `CFBundleVersion=6`,
  `-exportArchive` -> `Upload succeeded`. ASC build
  `f97d3660-c9fd-43c9-b251-6d929091da96`, added to Askeo External, beta review
  submission `APPROVED`, `externalBuildState=IN_BETA_TESTING`.

### Build `D-NQtIJH` — 2026-12-25 (Quick Setup + Foundation effort gate)
- **Minified:** YES (910.64 kB, `index-D-NQtIJH.js`, synced to iOS public path)
- **Backend:** deployed `78009d1`; `/api/version` reports that commit
- **ASC build:** `e76ee626-97d1-4691-bac0-cee01df718d5` (external group,
  `IN_BETA_TESTING`, `betaReviewState=APPROVED`)
- **What changed:**
  - ADR-019: 4-question Quick Setup (units, coach progression, gym/equipment
    preset, informative Foundation choice), forced once via server-side
    `survey_state` AppSetting; skip/cancel recorded; "Take Survey" in Profile.
    Equipment presets use the 17 singular `EQUIPMENT_CATEGORIES` keys.
    Block-state POST fixed to `/progression/block-state`.
  - ADR-020: `FOUNDATION_MAX_EFFORT_FOR_INCREASE = 7` in `progression.py`;
    `FoundationModel.compute()` holds weight when any set in the most recent
    session was effort 8-10, even at the rep cap.
  - BUGS.md Natalie #1/#2/#3 fixed: no-history coach recommendation guard in
    `rules.py`, `saving` cleared in `SettingsScreen.save()`, server-side gate.
  - `test:units` now runs `tests/quick-setup-contract.test.mjs` too.
- **Verified:** 121 backend tests pass, 7 frontend unit tests pass,
  `npx tsc --noEmit` exit 0, `npm run build` exit 0, `scripts/deploy.py` green.

### Build `DICzOLs5` — 2026-11-23
- **Commit:** `9e3d9b7` (remove: debug logging from resolveRest() that was flooding console)
- **Minified:** YES (890KB)
- **What changed:**
  - Rest timer override system complete
  - Global rest timer setting in Settings UI
  - Template editor: per-exercise toggle (ON=override, OFF=use global), shows DB value for overridden exercises
  - Active workout: resolves rest time per exercise using is_overridden flag + global setting
  - Exercise list displays resolved rest time (not DB value)
  - Debug logging removed from resolveRest()
- **Verified:** Exercise list shows correct rest times (override=75, global=30) when global timer changed

### Build `BBvjcpGP` — 2026-12-23
- **Commit:** `edfe366` (backend deployed) / `a932a11` (build-info); source delta
  mostly `b9116e8` (measurement_type + distance/cardio) and `b52ecc7` (elapsed
  timer fix)
- **Minified:** YES (932KB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 1 -> 2; TestFlight build 1.0 (2)
- **What changed:**
  - Cardio Log feature: `/api/cardio` endpoints, CardioScreen, Home "Cardio"
    button, pace calculation, Recent Logs
  - `measurement_type='distance'` for distance-based cardio exercises;
    `backend/migration_measurement_type.py`; distance input on workout cards,
    template editor and history
  - Elapsed timer fix for non-AMRAP workouts
  - `ITSAppUsesNonExemptEncryption=false` in Info.plist
- **Verified:** `scripts/deploy.py` pipeline green, simulator BUILD SUCCEEDED,
  release archive + `xcodebuild -exportArchive` upload succeeded, build 1.0 (2)
  reached "Testing" in TestFlight without another Beta App Review

### Build `BjjZDs2a` — 2026-12-24
- **Commit:** `1bab317` (item 5 batch 3) / `3012bff` (units + typed API) /
  `230ab7b` (backend contract); deploy version-info `8688274`
- **Minified:** YES (932.58 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 2 -> 3; TestFlight build 1.0 (3)
- **What changed:** CODE-REVIEW item 5 — units conversion contract, typed API
  responses, persisted `is_warmup`, real `sets_target`/`rest_seconds`, effect
  deps, reachable advancement popup, units-contract test gate
- **Verified:** 108 backend + 4 frontend units tests pass, frontend build exit 0,
  deploy health + smoke OK, CI green; archive carries `index-BjjZDs2a.js`;
  headless `xcodebuild -exportArchive` with Admin ASC API key -> `Upload
  succeeded`, build 3 VALID and IN_BETA_TESTING for both TestFlight groups

### Build `Bkk8GfC4` — 2026-12-24
- **Commit:** `9596db1` (AI removal + startup-guard fix); docs `2b3a217`
- **Minified:** YES (917.31 kB, down from 932.58 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 3 -> 4; TestFlight build 1.0 (4)
- **What changed:** ADR-016/017 bundled-AI removal (AI Trainer tab, Ask the
  Coach box, LLM endpoints, models, secrets); deterministic coaching kept
- **Verified:** 113 backend + 4 frontend units tests pass, frontend build exit 0,
  deploy health + smoke OK, CI green; `scripts/upload-testflight.sh` -> `Upload
  succeeded`, build 4 VALID and IN_BETA_TESTING for both TestFlight groups

### TestFlight build 1.0 (12) — 2026-12-26 (distributed to external testers)
- **ASC id:** `56287c98-afb3-426f-8ab6-5f6d6f170311`; `processingState=VALID`,
  `uploadedDate=2026-12-26T11:51:06-08:00`, minOs 17.0.
- **Delivery (2026-12-26, after user go-ahead):** `POST
  /betaGroups/3b336bf1-.../relationships/builds` (204), `POST
  /betaAppReviewSubmissions` (201, `WAITING_FOR_REVIEW` -> `APPROVED`), then
  `externalBuildState=IN_BETA_TESTING`; `autoNotifyEnabled=true`. 1.0 (12) is
  the current external build. Beta review for version 1.0 was already approved
  on 1.0 (11), so no new review cycle.
- **Reconciliation:** repo docs listing 1.0 (11) as current were correct for
  external distribution, not stale: 12 was an Xcode Organizer upload that never
  ran the two distribution calls, so it sat `READY_FOR_BETA_SUBMISSION`. No
  local `Askeo-1.0-12.xcarchive` and no `/tmp/askeo_export_out`; no re-upload
  was needed. Bundle hash and source delta for 12 remain unverified because
  there is no local archive to inspect. No source commit separates 12's upload
  from build 11's phase-status tile code (`5606382`), and the repo's
  `CURRENT_PROJECT_VERSION` is still 11, so 12's version bump was Xcode-side.

### Build `mhZcs7iw` — 2026-12-26
- **Commit:** `4aff700` (feature) / `337c2e2` (deploy version-info) /
  `3119cc4` (version bump)
- **Minified:** YES (928.81 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 15 -> 16; TestFlight build 1.0 (16),
  ASC `bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d`
- **Archive:** `Askeo-1.0-16.xcarchive`; `CFBundleVersion=16`,
  `index-mhZcs7iw.js` in `Products/Applications/App.app/public/assets/`,
  local `public/index.html` references the same hash.
- **What changed:** ADR-030 instantiation path — `POST
  /api/benchmark-workouts/{id}/instantiate`, per-user HIIT template with real
  `ExerciseEntry` rows, start-workout action, scaling picker in PostWorkout,
  `BenchmarkResult` binding from `amrap_result`, and frontend type propagation.
  3 backend + 4 frontend contract tests.
- **Verified:** 164 backend tests, 37 frontend tests, `npx tsc --noEmit` and
  `npm run build` exit 0, `scripts/deploy.py` green (`/api/version` =
  `4aff700`, health 200, smoke 401), new endpoint 401 unauthenticated, CI
  green. Headless archive **ARCHIVE SUCCEEDED**;
  `scripts/upload-testflight.sh` -> 5 polls to VALID, group-add, beta
  submission, final `external=IN_BETA_TESTING betaReview=APPROVED`.

### Build `BCG1yjbd` — 2026-12-26
- **Commit:** `39a1d17` (feature) / `d0d24a1` (deploy version-info) /
  `9b599a1` (version bump)
- **Minified:** YES (927.23 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 14 -> 15; TestFlight build 1.0 (15),
  ASC `328c5f1d-e057-4afb-924e-0cb29e319035`
- **Archive:** `Askeo-1.0-15.xcarchive`; `CFBundleVersion=15`,
  `index-BCG1yjbd.js` in `Products/Applications/App.app/public/assets/`,
  local `public/index.html` references the same hash.
- **What changed:** two-track plan step 3 — `BenchmarkWorkout` +
  `BenchmarkResult` models, `WorkoutTemplate.benchmark_workout_id`, Alembic
  `0003_benchmark_taxonomy` + SQLite guard, admin curation path, catalogue and
  retest-delta endpoints, and the Benchmarks screen. 4 backend + 5 frontend
  contract tests.
- **Verified:** 161 backend tests, 33 frontend tests, `npx tsc --noEmit` and
  `npm run build` exit 0; `alembic upgrade head` twice on a throwaway SQLite
  DB (second a no-op) with both tables + column present; `scripts/deploy.py`
  green (`/api/version` = `39a1d17`, health 200, smoke 401), `fly logs` shows
  `Running upgrade 0002_is_warmup -> 0003_benchmark_taxonomy` on production
  Postgres; new endpoints return 401 unauthenticated; CI green. Headless
  archive **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh` -> 6 polls to
  VALID, group-add, beta submission, final `external=IN_BETA_TESTING
  betaReview=APPROVED`.

### Build `BDmW2wPM` — 2026-12-26
- **Commit:** `8bb3c96` (feature) / `a48f990` (deploy version-info) /
  `891ef37` (version bump)
- **Minified:** YES (919.82 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 13 -> 14; TestFlight build 1.0 (14),
  ASC `ddf6bb51-e680-4f8a-904d-6798b0e411b4`
- **Archive:** `Askeo-1.0-14.xcarchive`; `CFBundleVersion=14`,
  `index-BDmW2wPM.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`; local `public/index.html` references
  the same hash.
- **What changed:** two-track progression foundation (ADR-026 option A) —
  `backend/track.py`, `GET /api/progression/track`, strength-surface gating,
  `equipment`/`category` on `ExerciseEntryOut`, Quick Setup intro explainer and
  Settings entry; 16 backend + 5 frontend contract tests.
- **Verified:** 157 backend tests, 28 frontend unit tests, `npx tsc --noEmit`
  exit 0, `npm run build` exit 0, `scripts/deploy.py` green (health 200, smoke
  401, `/api/version` = `8bb3c96`), CI green; `GET /api/progression/track` ->
  401 unauthenticated (endpoint present). Headless `xcodebuild ... archive`
  **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh` -> `Upload succeeded`,
  9 polls to VALID, group-add, beta submission, final
  `external=IN_BETA_TESTING betaReview=APPROVED`.

### Build `DKfCsjDZ` — 2026-12-26
- **Commit:** `2e1158e` (upload-script hardening + version bump); no frontend
  source change since 1.0 (11), so the bundle is unchanged.
- **Minified:** YES (917.02 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 11 -> 13 (skipping 12, which ASC
  already holds); TestFlight build 1.0 (13), ASC
  `24f32729-d5c3-4c0f-bba1-95ac97fc2919`
- **Archive:** `Askeo-1.0-13.xcarchive`; `CFBundleVersion=13`,
  `index-DKfCsjDZ.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed (tooling only):** `scripts/upload-testflight.sh` now polls
  `GET /builds?filter[version]=N` for `processingState=VALID` (24 x 15s), does
  group-add, submits `POST /betaAppReviewSubmissions`, and exits non-zero unless
  `externalBuildState=IN_BETA_TESTING`. Closes the gap that left 1.0 (12)
  `READY_FOR_BETA_SUBMISSION`.
- **Verified:** `sh -n` clean; `npm run build` + `npx cap sync ios` green and
  both `dist/assets` and `ios/App/App/public/assets` hold
  `index-DKfCsjDZ.js`; headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**;
  `scripts/upload-testflight.sh` -> `Upload succeeded`, 7 polls until VALID,
  group-add, beta submission, final `external=IN_BETA_TESTING
  betaReview=APPROVED`. Full pipeline in one command, no Xcode Organizer step.
- **Note:** 1.0 (12)'s contents were left unverified and skipped on user
  direction; 13 re-establishes a known baseline.

### Build `DZI6hpP3` — 2026-12-29
- **Commit:** `0823827` (version bump 16 -> 17) on top of `c2edd8e`
  (auth token-session fix).
- **Minified:** YES (942.05 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 16 -> 17; TestFlight build 1.0 (17),
  ASC `c294a268-22a8-4210-be47-a77e3916ed41`.
- **Archive:** `Askeo-1.0-17.xcarchive`; `CFBundleVersion=17`,
  `index-DZI6hpP3.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** restores `isAuthPath` to `/auth/` and dedupes refreshes in
  `api.ts`; backend `auth_tokens` session table (Alembic `0007_auth_tokens`)
  deployed separately at `c2edd8e`. Fixes the intermittent 401 Invalid token
  after Google sign-in; see RELEASE-NOTES.md build 1.0 (17).
- **Verified:** `npm run build` + `npx cap sync ios` green (bundle in both
  `dist/assets` and `ios/App/App/public/assets`); bundle contains
  `startsWith("/auth/")` and no `startsWith("/api/auth/")`; headless
  `xcodebuild ... archive` **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh`
  -> `Upload succeeded`, 6 polls until VALID, beta submission, final
  `external=IN_BETA_TESTING betaReview=APPROVED`; ASC newest build is 17 and
  the Askeo External group lists it first.

### Build `la41nmy_` — 2026-12-29
- **Commit:** `646c680` (version bump 17 -> 18) on top of `b5fccd9`
  (Rx standards + Start Warmup on the HIIT Ready screen).
- **Minified:** YES (942.68 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 17 -> 18; TestFlight build 1.0 (18),
  ASC `269f7923-1ce1-457d-9cc3-563d8c35d320`.
- **Archive:** `Askeo-1.0-18.xcarchive`; `CFBundleVersion=18`,
  `index-la41nmy_.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** `HIITPreWorkoutScreen` renders `rx_standards` and offers
  the shared `WarmupScreen`; curation Ready preview mirrors both. Frontend-only,
  no backend deploy needed. See RELEASE-NOTES.md build 1.0 (18).
- **Verified:** `npm run build` + `npx cap sync ios` green; bundle and archive
  contain `Rx standards`, `Start Warmup` and `WarmupScreen`; headless
  `xcodebuild ... archive` **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh`
  -> `Upload succeeded`, 7 polls until VALID, beta submission, final
  `external=IN_BETA_TESTING betaReview=APPROVED`; ASC newest build is 18 and
  the Askeo External group lists it first.

### Build `Qn7_zv1W` — 2026-12-30
- **Commit:** `7179f17` (version bump 18 -> 19) on top of `dc7850f`
  (GIF tile + phase-prompt fix) and `55570ea` (deploy version-info).
- **Minified:** YES (943.03 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 18 -> 19; TestFlight build 1.0 (19),
  ASC `8e10c439-34d5-4776-8f23-5c9b50495526`.
- **Archive:** `Askeo-1.0-19.xcarchive`; `CFBundleVersion=19`,
  `index-Qn7_zv1W.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** gif tile beside the exercise name in the HIIT live-workout
  tiles (`ex.gif_url` + `resolveMediaUrl`), and `check_advancement` now takes
  `session_id` so a HIIT/benchmark completion never opens the strength-phase
  prompt (ADR-026/041). See RELEASE-NOTES.md build 1.0 (19).
- **Verified:** `npm run build` + `npx cap sync ios` green; bundle and archive
  contain `?session_id=` and the gif tile classes; production smoke test of
  `/api/progression/advancement/check?session_id=...` returns the off response
  while the no-session path still reports `Week 1 of 6 minimum`; headless
  `xcodebuild ... archive` **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh`
  -> `Upload succeeded`, 10 polls until VALID, beta submission, final
  `external=IN_BETA_TESTING betaReview=APPROVED`; ASC newest build is 19 and
  the Askeo External group lists it first.

### Build `p9z8nqxQ` — 2026-12-30
- **Commit:** `e9ca72f` (version bump 19 -> 20) on top of `ed1e5dd`
  (ADR-055 volume score + required weight) and `cafa477` (deploy version-info).
- **Minified:** YES (944.01 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 19 -> 20; TestFlight build 1.0 (20),
  ASC `3636bd68-604c-4764-9eb6-cb7b3b1736ab`.
- **Archive:** `Askeo-1.0-20.xcarchive`; `CFBundleVersion=20`,
  `index-p9z8nqxQ.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** one volume score for all program workouts, required
  per-round weight (0 = bodyweight, scored as 1 lb nominal), bodyweight recap
  labels and unit-aware formatting. See RELEASE-NOTES.md build 1.0 (20).
- **Verified:** `npm run build` + `npx cap sync ios` green; bundle and archive
  contain `0 = bodyweight / no added load` and `Enter a weight for every round`;
  deployed-code probe in the Fly container returned `950 volume`, `10 volume`
  for a 0 row, `900 volume` for a carry, and the missing-weight validation
  error; production has 0 `benchmark_results` rows so no old scores needed
  recompute; headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**;
  `scripts/upload-testflight.sh` -> `Upload succeeded`, 7 polls until VALID,
  beta submission, final `external=IN_BETA_TESTING betaReview=APPROVED`;
  ASC newest build is 20 and the Askeo External group lists it first.

### Build `BypEKQgk` — 2026-12-30
- **Commit:** `7bc1634` (version bump 20 -> 21) on top of `b97bd27`
  (always-visible weight field) and `d9d56f4` (deploy version-info).
- **Minified:** YES (944.13 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 20 -> 21; TestFlight build 1.0 (21),
  ASC `2fc97339-cb31-4122-ba8a-ebb210f30b63`.
- **Archive:** `Askeo-1.0-21.xcarchive`; `CFBundleVersion=21`,
  `index-BypEKQgk.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** the ADR-055 weight input was hidden inside the
  `count > 0` per-round expansion; it is now a required per-exercise "Weight
  used" field beside Rounds, written onto each round row on save. Curation
  Result preview mirrors it. See RELEASE-NOTES.md build 1.0 (21).
- **Verified:** `npm run build` + `npx cap sync ios` green; bundle and archive
  contain `Weight used`, `Weight is required` and
  `Enter a weight for every exercise`; curation Result preview browser-checked
  with a movement added (Rounds + Weight used visible before any rounds entry);
  headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**;
  `scripts/upload-testflight.sh` -> `Upload succeeded`, 8 polls until VALID,
  beta submission, final `external=IN_BETA_TESTING betaReview=APPROVED`;
  ASC newest build is 21 and the Askeo External group lists it first.

### Build `BO0_Bg8k` — 2026-12-30
- **Commit:** `a810753` (version bump 21 -> 22) on top of `5018187`
  (canonical meters fix) and `a0f7e37` (deploy version-info).
- **Minified:** YES (944.18 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 21 -> 22; TestFlight build 1.0 (22),
  ASC `bc3b7921-b6c0-4fc1-a02f-84322e9dc395`.
- **Archive:** `Askeo-1.0-22.xcarchive`; `CFBundleVersion=22`,
  `index-BO0_Bg8k.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** the HIIT result screen and live-workout tile no longer
  convert fixed prescription distances to miles; canonical meters on load,
  display and save. See RELEASE-NOTES.md build 1.0 (22).
- **Verified:** `npm run build` + `npx cap sync ios` green; bundle and archive
  contain `Distance (m)` and `Meters`; headless `xcodebuild ... archive`
  **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh` -> `Upload succeeded`
  but build 22 never appeared in ASC after a full 22-poll window (foreground
  command hit its 600s timeout). Recovery: one re-export with
  `ASC_SKIP_DISTRIBUTE=1` (`Upload succeeded` / `EXPORT SUCCEEDED`), then build
  22 showed `VALID` on the 5th manual poll. Distribution done separately:
  group-add 204, beta review submission 201, final
  `external=IN_BETA_TESTING betaReview=APPROVED`; ASC group lists build 22
  first. No release docs were written off the failed first pass.

### Build `nTE_iysE` — 2026-12-31
- **Commit:** `f2781cd` (version bump 22 -> 23) on top of `eb94e58` (deploy
  version-info) and `9825242` (Jericho catalogue verification).
- **Minified:** YES (949.51 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 22 -> 23; ASC reports this upload
  as **TestFlight build 1.0 (24)**, `3dc79625-9068-45fa-80ad-1656dfd1fc9d`.
  The archive's `CFBundleVersion` is 23, so the ASC version label and the
  archive label differ by one.
- **Archive:** `Askeo-1.0-23.xcarchive`; `CFBundleVersion=23`,
  `index-nTE_iysE.js` in `Products/Applications/App.app/public/assets/`,
  `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** Place traditional strength template (ADR-056/057/058),
  `coach_notes` attached content + Ready layout order (ADR-060), distance/time
  sets with derived avg speed (ADR-059), time-only sprint standards (ADR-061).
  See RELEASE-NOTES.md build 1.0 (23).
- **Verified:** `scripts/deploy.py` full pipeline (201 backend / 62 frontend
  tests, `tsc`, build, `cap sync ios`); archive bundle hash matches local
  `frontend/ios/App/App/public/index.html`; bundled JS contains `Coach Notes`
  and `coach_notes`; headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**;
  `scripts/upload-testflight.sh` -> `Upload succeeded`; archive mtime
  2026-12-30T07:57:32Z, ASC build 24 `uploadedDate` 07:58:09Z (37s later).
  **Correction (2026-12-31):** that script distributed the WRONG build. Its
  poll uses `filter%5Bversion%5D=$version` with the archive's
  `CFBundleVersion` (23), so it found the older `VALID` build 23
  (`fb8ab3fb-d349-48e1-805a-c22c3e048161`) and group-added / submitted that
  one; external testers therefore got the older bundle and saw a FOUNDATION
  block on the Place Ready screen. Build 24 stayed
  `READY_FOR_BETA_SUBMISSION`. A distribution-only run on 2026-12-31 added 24
  to the Askeo External group (204) and submitted beta review (201);
  independent read-only ASC probe then confirmed build 24 internal + external
  `IN_BETA_TESTING`, `autoNotifyEnabled=true`, `betaReviewState=APPROVED`, and
  24 first in the group's builds. The bundle hash `index-nTE_iysE.js` is
  **inferred from the local archive by upload timing**, not read from the ASC
  binary; the ASC-side version label is unverified against the archive.

### Build `D6DA0JGk` — 2026-12-31
- **Commits:** `b4d8844` (ADR-062 batch 1), `78df689` (batch 2), `0a8b8af` (deploy version-info), `db7b058` (CFBundleVersion 25), plus the 26 bump.
- **Minified:** YES (949.57 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 23 -> 25 -> **26**. ASC reports this upload as **TestFlight build 1.0 (25)**, `cd62438b-e524-44ab-984f-770d5a8b24cd`; the archive's `CFBundleVersion=26` (ASC label off by one again).
- **Archive:** `Askeo-1.0-26.xcarchive`; `index-D6DA0JGk.js` in `Products/Applications/App.app/public/assets/`, `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** ADR-062 program-side double progression model + gates, program-side session/set target wiring, auto-expand fix, 45/8 default fix, FOUNDATION banner gate, attached-content PATCH + curation edit mode, upload-script version-filter fix. See RELEASE-NOTES.md build 1.0 (25).
- **Verified:** `scripts/deploy.py` full pipeline twice (213 backend / 69 frontend tests, `tsc -b`, build, `cap sync ios`); `/api/version` `78df689`, `/healthz` 200, `/openapi.json` exposes the PATCH; deployed-code probe found the model and branches; live probe of `_do_session_targets` on Place session 647 returned 7 targets with curated reps 10, no `block_mode`, `rest_seconds=0`. Archive bundle matches local synced `index.html`; shipped bundle contains the `benchmark_workout_id` gate on the block-state fetch. Headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh` -> `EXPORT SUCCEEDED`, build `VALID`, beta submission, final `external=IN_BETA_TESTING betaReview=APPROVED`, first in the Askeo External group.
- **ASC quirk:** the first `Askeo-1.0-25.xcarchive` upload succeeded locally but produced no ASC build row after a full poll window; a re-export was rejected as a redundant binary (build 25 already uploaded). Bumped to `CFBundleVersion=26` and uploaded once more; the fixed upload-time matching selected the correct new build with no re-run.

### Build `DDQ3Fo_3` — 2026-12-31
- **Commits:** `6b373af` (ADR-064 implementation), `6a96f65` (deploy version-info), plus the 27 bump.
- **Minified:** YES (949.72 kB); CSS `index-C92Q8UW_.css`.
- **iOS build:** `CURRENT_PROJECT_VERSION` 26 -> 27; ASC reports **TestFlight build 1.0 (27)**, `decba19f-2804-4dc8-84ca-8dddb376b37c` (archive CFBundleVersion 27 matches this time).
- **Archive:** `Askeo-1.0-27.xcarchive`; `index-DDQ3Fo_3.js` in `Products/Applications/App.app/public/assets/`, `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** ADR-064 — removed the Home "Benchmarks" tile and its `"benchmarks"` View entry, added the "The Exodus" card on `WorkoutsScreen` (`onOpenExodus` -> `navigate("benchmarks")` in `App.tsx`), retitled `BenchmarkScreen` to kicker "The Exodus" / heading "Daily Bread"; all curated workouts and group filters retained. Registered a 3-test frontend contract gate. See RELEASE-NOTES.md build 1.0 (27).
- **Verified:** 213 backend / 72 frontend tests, `tsc -b`, `npm run build`, `scripts/deploy.py` full pipeline (`/api/version` `6b373af`, `/healthz` 200, `cap sync ios`); shipped bundle contains "The Exodus", "Daily Bread" and `onOpenExodus`; archive bundle matches local synced `index.html`; headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh` -> `EXPORT SUCCEEDED`, build `VALID`, beta submission, final `external=IN_BETA_TESTING betaReview=APPROVED`, build 27 first in the Askeo External group.
- **ASC note:** an unrelated internal-only build 26 (`12c1a4f0`) sits at `READY_FOR_BETA_SUBMISSION`; it is not in the external group. The fixed upload-time matching selected the newly uploaded build 27 correctly.

### Build `D4GAHSgd` — 2026-12-31
- **Commits:** `17cf329` (ADR-064 Rx-only tile refinement), deploy version-info, plus the 28 bump.
- **Minified:** YES (949.44 kB)
- **iOS build:** `CURRENT_PROJECT_VERSION` 27 -> 28; ASC reports **TestFlight build 1.0 (28)**, `a782a765-01c6-4ff2-97fe-5632e140ff08` (archive CFBundleVersion 28 matches).
- **Archive:** `Askeo-1.0-28.xcarchive`; `index-D4GAHSgd.js` in `Products/Applications/App.app/public/assets/`, `ITSAppUsesNonExemptEncryption=false`.
- **What changed:** Daily Bread catalogue tile shows only the workout name + Rx standards; removed the `group_type` badge and quarter line. ADR-064 decision 3 patched; contract gate asserts the tile shape. See RELEASE-NOTES.md build 1.0 (28).
- **Verified:** 213 backend / 73 frontend tests, `tsc -b`, `npm run build`, `scripts/deploy.py` full pipeline (`/api/version` `17cf329`, `/healthz` 200, `cap sync ios`); archive bundle matches local synced `index.html`; headless `xcodebuild ... archive` **ARCHIVE SUCCEEDED**; `scripts/upload-testflight.sh` -> export + upload-time-matched build `VALID`, beta submission, final `external=IN_BETA_TESTING betaReview=APPROVED`, build 28 first in the Askeo External group.
