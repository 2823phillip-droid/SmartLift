# Release Notes

Purpose: shipped release notes, newest first. Testers check this before testing a new build to see what changed.

Each release section lists the fixes and changes included in that build.
Testers: check this before testing a new build to see what changed.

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
