# Release Notes

Purpose: shipped release notes, newest first. Testers check this before testing a new build to see what changed.

Each release section lists the fixes and changes included in that build.
Testers: check this before testing a new build to see what changed.

---

## Build 1.0 (4) — 2026-12-24 (TestFlight)
Removes the bundled AI coach (`CODE-REVIEW.md` item 6, ADR-016/ADR-017).
Frontend bundle `index-Bkk8GfC4.js`; backend deployed at `9596db1`.

### Removed
- **AI Trainer / "Coach" tab** (`AiTrainerScreen`) and its `ai_trainer` view/tab
  mappings; suggested questions and offline-coach fallback.
- **"Ask the Coach"** chat box on the Ready screen.
- Backend LLM endpoints `/api/coach/chat`, `/api/coach/health`,
  `/api/ai-coach/*`, `/api/admin/coach-costs*`; the AI conversation/usage-log
  models and `NOUS_API_KEY` / `COACH_MODEL`.
- Dead root-level `frontend/App.tsx` / `frontend/api.ts` duplicates.

### Kept (deterministic, not AI)
- Session targets, FOUNDATION pill, `get_coach_state`, `coaching_message`,
  `/api/coach/session-targets`, `/api/coach/state`, `/api/coach/override`,
  `/api/coach/phase-recommendation`, `/api/trainer/generate`,
  `/api/coach-messages`, and the legacy `ai_*` tuning knobs. Guarded by
  `backend/tests/test_ai_removal.py`.

### Build
- `CURRENT_PROJECT_VERSION` 3 -> 4; `MARKETING_VERSION` stays 1.0, so no full
  Beta App Review.
- Uploaded headlessly with `scripts/upload-testflight.sh` (Admin ASC API key in
  LastPass); 113 backend + 4 frontend units tests pass, CI green.
- **Verified:** `Upload succeeded` / `** EXPORT SUCCEEDED **`; build 4 VALID and
  `IN_BETA_TESTING` for both Askeo Internal and Askeo External groups.
- **Note:** the first deploy of this batch crash-looped production via an
  orphaned `coach_usage_logs` migration guard; fixed in `9596db1` before the
  archive. No data loss.

---

## Build 1.0 (3) — 2026-12-24 (TestFlight)
First build to carry the `CODE-REVIEW.md` item 5 work. Frontend bundle
`index-BjjZDs2a.js`; backend deployed at `1bab317` (`/api/version`). Uploaded
headlessly with an App Store Connect API key, so no Xcode Apple ID session is
needed.

### Fixes (code review item 5)
- **One units conversion contract** (`frontend/src/utils/units.ts`): canonical
  lbs + meters at rest, conversion only at the display/input boundary via
  `toDisplay*`/`fromDisplay*`. Fixes the metric weight shrink on template
  edit/save, the `next_weight` double conversions in the active workout, inline
  set editing in the workout card and history, AMRAP round distance, and
  `formatDistance`/placeholder labels.
- **Typed API responses**: `api.ts` `request<T>` is generic and re-exports the
  canonical `types.ts` shapes; `getSessionTargets` returns `SessionTarget[]`.
  `SessionTargetResponse` now returns real `sets_target`/`rest_seconds`
  (template override -> global setting -> 90s).
- **`is_warmup`** is a persisted `SetLog` column (Alembic `0002_is_warmup`),
  echoed by the API and excluded from progression/load/history queries.
- **Effect deps** corrected; the block-advancement popup is now reachable
  (advancement check runs before `onEnd()` unmounts the screen).

### Engineering
- `npm run test:units` (4 units-contract tests) added to CI and deploy preflight;
  108 backend tests pass.
- `scripts/upload-testflight.sh` performs the whole archive upload and external
  TestFlight distribution using the Admin ASC API key stored in LastPass
  (`Askeo/App Store Connect Hermes API`) plus the `.p8` in
  `~/.appstoreconnect/private_keys/`. `xcrun altool --generate-jwt` drives the
  ASC API calls; no interactive sign-in.
- `CURRENT_PROJECT_VERSION` 2 -> 3; `MARKETING_VERSION` stays 1.0, so this
  subsequent build skipped full Beta App Review.
- **Verified:** `** EXPORT SUCCEEDED **`, `UPLOAD SUCCEEDED with no errors`,
  build 3 `VALID` and `IN_BETA_TESTING` for both the Askeo Internal and Askeo
  External groups.

---

## Build 1.0 (2) — 2026-12-23 (TestFlight)
Brings TestFlight up to the code previously only running on the Xcode-connected
device. Landed in `b9116e8` ("wip: backend measurement_type and frontend
distance/cardio changes"); backend deployed at `edfe366`.

### New Feature: Cardio Logging
- `/api/cardio` endpoints (POST, GET, DELETE); pace auto-calculated when both
  duration and distance are set
- CardioScreen UI: log form with type/duration/distance/notes, Recent Logs view
- Home screen: "Cardio" quick-access button
- `measurement_type='distance'` auto-set for distance-based cardio exercises on
  sync; `backend/migration_measurement_type.py` updates existing entries
- Workout screen: "Distance for this round/set" input; template editor and
  history updated for distance/cardio

### Fixes
- Elapsed timer stuck at 0 for non-AMRAP workouts (`b52ecc7`) — the tick effect
  required `timerStarted`, which only AMRAP sets; regular workouts now use
  `workoutStart` as the base while AMRAP still waits for Start
- Running/Walking exercises now properly tagged as distance-based cardio

### Build
- Frontend bundle `index-BBvjcpGP.js`; `scripts/deploy.py` pipeline green
- `CURRENT_PROJECT_VERSION` bumped 1 -> 2; `ITSAppUsesNonExemptEncryption=false`
  added to avoid repeat export-compliance prompts
- Headless Release archive + `xcodebuild -exportArchive` upload succeeded; as a
  subsequent build of version 1.0 it went straight to "Testing" without another
  Beta App Review

## Release 8b2e015 — 2026-12-13
Deploy/version-info checkpoint (`backend/build-info.json` only). The cardio
logging, distance/measurement_type, and elapsed timer work listed above landed
later and shipped in build 1.0 (2).

---

## Release 29fc608 — 2026-12-09

- Elapsed timer stuck at 0 for non-AMRAP workouts (b52ecc7)
  - Timer now runs normally for regular workouts
  - AMRAP workouts still wait for user to tap Start button
  - Root cause: tick effect required timerStarted=true, but only AMRAP sets it
  - **Validated:** 2026-12-12 — user tested on device, timer counts up correctly for regular workouts

---

_Add new releases above this line_
