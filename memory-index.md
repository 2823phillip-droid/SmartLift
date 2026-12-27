# Askeo — Index

last_verified: 2026-12-26
head: master HEAD (see git log -1); last doc checkpoint 2026-12-26 (end-of-night: benchmark curation web form `885a357`, ADR-031/032 settled, ASC build 16 re-verified)
release: TestFlight build 1.0 (16), 2026-12-26 (ADR-030 instantiation path, `index-mhZcs7iw.js`, external IN_BETA_TESTING, beta review APPROVED, headless upload+distribution; on-device test pending); previous 1.0 (15) (benchmark taxonomy + retest model, `index-BCG1yjbd.js`, device-tested 2026-12-26), 1.0 (14) (two-track steps 1/2/7, `index-BDmW2wPM.js`, device-tested 2026-12-26), 1.0 (13) (verified re-baseline, `index-DKfCsjDZ.js`), 1.0 (12) (Xcode-side upload, contents unverified, skipped), 1.0 (11) (Home phase-status tile), 1.0 (10) (configurable workout week + phase boundary), 1.0 (9) (optional post-workout notes), 1.0 (8) (volume tile polish), 1.0 (7) (Home volume tile), 1.0 (6) (elapsed calendar weeks + phase transition prompt), 1.0 (5) `index-D-NQtIJH.js` (Quick Setup + Foundation effort gate), 1.0 (4) `index-Bkk8GfC4.js` (AI removal), 1.0 (3) `index-BjjZDs2a.js`; first build 1.0 (2) `index-BBvjcpGP.js`
deploy: Fly app smartlift-api — verify with curl -s https://smartlift-api.fly.dev/healthz
stack: FastAPI + SQLAlchemy backend, Vite + React + TypeScript frontend, Capacitor iOS

## What this is
Workout logging app: mobile-first web wrapped in Capacitor, with deterministic progression/coaching, workout history, templates, and an exercise library. The bundled AI coach was removed (ADR-016/017); MCP is a deferred future AI path. Production API: https://askeo.fit/api.

## Roles and preferences
- Phillip: director and product decisions; tests on device or simulator and validates fixes. He does not run terminal, build, or deploy commands.
- Hermes: engineering and all terminal operations — builds, commits, pushes, deploys, syncs, debugging, docs. Owns those end to end.
- Preferences: keep only stable preferences here; the live task belongs in CONTEXT.md.
- Hard rules: never modify backend/exercisedb_data.json; backend/workout.db is the local source of truth; back up before production data changes; do not commit secrets.
- Current focus: CONTEXT.md. If it looks stale, treat the latest user message as authoritative.

## Bootstrap order
1. This file.
2. CONTEXT.md — current task, completed, next actions (volatile; update as work changes).
3. PROJECT.md — paths, network, domain, deploy, auth, rules (stable).
4. PERSONA.md — roles and task ownership.
5. Askeo.md — architecture, stack, endpoints, gotchas, backups (reference).
6. memory/README.md — catalog of domain files, then the specific topic file for the task.
7. TODO.md for planning, BUGS.md/FEATURE-REQUESTS.md for triage, RELEASE-NOTES.md for shipping.

## Map
| Path | Purpose | Authority | Read when |
|---|---|---|---|
| README.md | Project overview, stack, quick start | Human/agent orientation | New to the repo |
| memory-index.md | This map: current state, roles, bootstrap order, sources of truth | Entry point | Every session |
| CONTEXT.md | Live task, completed, next actions | Volatile; last write wins | Start of work |
| SECRETS-INVENTORY.md | Names-only map of secret locations (LastPass vault, `.env` files, keychain) | Names only, no values | Secrets, recovery, rotation |
| PROJECT.md | Paths, network, domain, deploy, auth, rules | Stable | Paths, deploy, network, auth |
| PERSONA.md | Roles and task ownership | Stable | Deciding who does what |
| Askeo.md | Architecture, stack, endpoints, gotchas, backups | Reference | Working on code or integrations |
| TODO.md | Roadmap, phase plan, priorities, and progression reference notes | Plan / reference | Planning and prioritizing |
| BUGS.md | Active bugs only | Active | Debugging and triage |
| FEATURE-REQUESTS.md | Requested features, with status | Backlog | Prioritizing |
| RELEASE-NOTES.md | Release entries, newest first | Shipped | Testing and release |
| BUILD-NOTES.md | Build log: commit, bundle, what changed | Build artifacts | Inspecting a build |
| GYM-NOTES.md | Raw gym observations from the user (inbox) | Raw input | Triaging feedback |
| docs/archive/PHASE_2_BLUEPRINT.md | Historical schema and questionnaire blueprint | Superseded history | Tracing old work only |
| docs/archive/AskeoWorking.txt | Scratch diagram and notes | Not a document | Archive only |
| scripts/check_run_details.py, scripts/check_run_exercises.py | One-off debug scripts | Tools | Rarely used; delete when done |
| workout.db | Symlink to backend/workout.db (local convenience) | Not authoritative | Never edit directly; source is backend/workout.db |
| docs/archive/ReleaseNotes/ | Archive: old docx and progression task list | History | Tracing old work |
| docs/ | Design specs: questionnaire Miro, workout generation | Design reference | Designing features |
| scripts/ | deploy.py, sync-check.sh, build-version.py, check_run_*.py | Tooling | Deploy, build, sync |
| logs/ | Runtime logs | Diagnostics | Debugging |
| memory/ | Domain knowledge files; catalog in memory/README.md | Lessons | Task touches that domain |

## Sources of truth
- Code: this git repo, master.
- Local database: backend/workout.db (source for local dev); production is Postgres on Fly. Root workout.db is a symlink to it — do not edit either copy directly.
- Exercise seed: backend/exercisedb_data.json — never modify; re-seed through /api/exercise-library/sync.
- Deploy: Fly app smartlift-api; production API https://askeo.fit/api; health https://smartlift-api.fly.dev/healthz.
- Releases and shipping: RELEASE-NOTES.md plus commits; build artifacts in BUILD-NOTES.md.
- Sessions: ~/.hermes/state.db (outside the repo).
- Knowledge: this file -> memory/README.md -> topic file.

## Gotchas
- backend/workout.db is the local source; root workout.db is a symlink to it. Sync changes to backend/workout.db before deploy.
- backend/exercisedb_data.json is the immutable seed; re-seed through the sync endpoint.
- After a JS bundle change, do a clean Xcode build (Shift+Cmd+K); the user runs the app on device or simulator.
- Rest timer: global setting versus per-template override; the UI shows the resolved value (see Askeo.md or memory/debugging.md).
- Recent features such as cardio and AMRAP/HIIT templates may not appear in older notes; check TODO.md, RELEASE-NOTES.md, and memory/changelog.md.
- TODO.md is a plan, not a changelog; history belongs in memory/session-log.md and memory/changelog.md.

## Process
- Session lifecycle: memory/session-lifecycle.md (mandatory envelope).
- Release: validate, add the RELEASE-NOTES.md entry, remove the item from BUGS.md or FEATURE-REQUESTS.md, update memory/changelog.md, and update this index if HEAD changed.
- Knowledge changes: update memory/changelog.md; record decisions in memory/decisions.md.
- GYM-NOTES.md is an inbox: triage items into BUGS.md or TODO.md, then clear or archive the file.

## Archive / not for active use
- docs/archive/PHASE_2_BLUEPRINT.md — historical blueprint; superseded.
- docs/archive/ReleaseNotes/ — old docx and progression task list; history only.
- docs/archive/AskeoWorking.txt — scratch; not a document.