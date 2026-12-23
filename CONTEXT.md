# Active Context
last_updated: 2026-12-23

Purpose: the live task and next actions for the current session. Rewrite this file when the task changes; if the Current Task below does not match what you are doing right now, the latest user message wins.

Updated when work in progress changes.

## Current Task
TestFlight distribution is current. The Xcode-run device had newer code than the TestFlight build (1.0 (1), `index-C31xOAIx.js`); deployed the latest backend, rebuilt the frontend, synced iOS, bumped to build 1.0 (2), and uploaded a Release archive (`Askeo-1.0-2.xcarchive`, bundle `index-BBvjcpGP.js`). Build 1.0 (2) was added to the external group and went straight to **Testing** without a new review; the second device now has the update.

## Completed
- `scripts/deploy.py` pipeline green: backend deployed at `edfe366`, frontend rebuilt, `npx cap sync ios` run.
- `CURRENT_PROJECT_VERSION` 1 -> 2; `ITSAppUsesNonExemptEncryption=false` added to Info.plist.
- Headless Release archive + `xcodebuild -exportArchive` upload succeeded; simulator build green.
- Build 1.0 (2) reached "Testing" in TestFlight; testers notified / second device updated.
- Docs checkpointed and pushed; working tree clean.

## Next Actions
- Address any bugs found in device testing.
- For the next update, keep `MARKETING_VERSION` at 1.0 and bump only `CURRENT_PROJECT_VERSION`; subsequent builds of this version skip Beta App Review.

## Notes
- Knowledge hierarchy documented in `MEMORY-INDEX.md`; always read it before starting work.
- All domain-specific lessons are in `memory/<topic>.md`.
- Never fall back to local backend; production is `https://askeo.fit/api`.
- Health endpoint is `/healthz` (NOT `/api/healthz`).
- Everything runs locally on the Mac Studio now.
