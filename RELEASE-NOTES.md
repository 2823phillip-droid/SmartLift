# Release Notes

Purpose: shipped release notes, newest first. Testers check this before testing a new build to see what changed.

Each release section lists the fixes and changes included in that build.
Testers: check this before testing a new build to see what changed.

---

## Build 1.0 (2) — 2026-12-23 (TestFlight)
- Brings TestFlight up to the code previously only running on the Xcode-connected
  device: distance/cardio and `measurement_type` backend changes, plus the
  current frontend bundle (`index-BBvjcpGP.js`).
- Backend deployed at commit `edfe366`; `scripts/deploy.py` pipeline green.
- `CURRENT_PROJECT_VERSION` bumped 1 -> 2; `ITSAppUsesNonExemptEncryption=false`
  added to avoid repeat export-compliance prompts.
- Headless Release archive + `xcodebuild -exportArchive` upload succeeded.

## Release 8b2e015 — 2026-12-14

### New Feature: Cardio Logging
- Added `/api/cardio` endpoints (POST, GET, DELETE) for logging cardio workouts
- Auto-calculates pace (min/mile) when both duration and distance are provided
- CardioScreen UI: log form with type/duration/distance/notes, history view
- Home screen: added "Cardio" quick-access button
- measurement_type='distance' now auto-set for cardio exercises on sync

### Fixes
- Running/Walking exercises now properly tagged as distance-based cardio

---

## Release 29fc608 — 2026-12-09

- Elapsed timer stuck at 0 for non-AMRAP workouts (b52ecc7)
  - Timer now runs normally for regular workouts
  - AMRAP workouts still wait for user to tap Start button
  - Root cause: tick effect required timerStarted=true, but only AMRAP sets it
  - **Validated:** 2026-12-12 — user tested on device, timer counts up correctly for regular workouts

---

_Add new releases above this line_
