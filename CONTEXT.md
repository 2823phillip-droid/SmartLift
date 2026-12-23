# Active Context
last_updated: 2026-12-23

Purpose: the live task and next actions for the current session. Rewrite this file when the task changes; if the Current Task below does not match what you are doing right now, the latest user message wins.

Updated when work in progress changes.

## Current Task
TestFlight distribution of the current local build. The Xcode-run device had newer code than the TestFlight build (1.0 (1), `index-C31xOAIx.js`). Deployed the latest backend, rebuilt the frontend, synced iOS, bumped to build 1.0 (2), and uploaded a Release archive to App Store Connect (`Askeo-1.0-2.xcarchive`, bundle `index-BBvjcpGP.js`). User now adds build 1.0 (2) to TestFlight groups.

## Completed
- Full documentation audit and rewrite (PROJECT.md, deploy.md, MEMORY-INDEX.md)
- All references to Linux server / MacBook SSH removed from docs
- `scripts/deploy.py` confirmed as full local 7-stage pipeline
- iOS bundle verified in `frontend/ios/App/App/public/assets/` — current

## Next Actions
- In App Store Connect: wait for build 1.0 (2) to finish processing, then add it to the TestFlight internal group (instant) or external group (Beta App Review if required). Notify testers so the second device gets the new bundle.
- After testing: address any bugs found, continue the app

## Notes
- Knowledge hierarchy documented in `MEMORY-INDEX.md`; always read it before starting work.
- All domain-specific lessons are in `memory/<topic>.md`.
- Never fall back to local backend; production is `https://askeo.fit/api`.
- Health endpoint is `/healthz` (NOT `/api/healthz`).
- Everything runs locally on the Mac Studio now.
