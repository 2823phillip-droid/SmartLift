# Askeo — Index

last_verified: 2026-12-30
head: master HEAD (see git log -1); last doc checkpoint 2026-12-31 (ADR-033..068, program-side foundation + Place strength template + Coach Notes + time-only sprint standards; John and Jericho curated; 0008_coach_notes deployed; TestFlight build 1.0 (35) is newest external (ADR-067 two-section Home), device-tested — Ready screen good, four live-workout follow-ups logged for tomorrow; ADR-062/063/064 implemented: program-side double progression + four follow-ups, "The Exodus" on the Workouts tab with a Daily Bread list, Home tile removed; ADR-052 rotation deferred)
release: TestFlight build 1.0 (35), 2026-12-31 (`index-TqoKEeco.js`, ASC `6671425a-6bbb-4d88-bf50-c04ea5ed6925`, external IN_BETA_TESTING, beta review APPROVED; ADR-067 two read-only Home sections with invitations, no program flag); previous TestFlight build 1.0 (34), 2026-12-31 (`index-DWoQxqjs.js`, ASC `26b57682-7f8b-4584-83b3-105b0c2248b9`, external IN_BETA_TESTING, beta review APPROVED; ADR-066 Daily Bread tiles go straight to Ready, manual result logging retired); previous TestFlight build 1.0 (33), 2026-12-31 (`index-xiFKflE8.js`, ASC `c57c9fab-59eb-456b-bb0b-784184db6109`, external IN_BETA_TESTING, beta review APPROVED; ADR-065 The Exodus separate from personal templates); previous TestFlight build 1.0 (32), 2026-12-31 (`index-D-bNdLPf.js`, ASC `51232015-779a-4fd8-9a33-18252cd54f54`, external IN_BETA_TESTING, beta review APPROVED; Daily Bread tiles read name -> type -> bulleted Rx); previous TestFlight build 1.0 (31), 2026-12-31 (`index-B3DEUmgY.js`, ASC `ab6053a9-9336-4e4a-a4f4-ee5fe11b8184`, external IN_BETA_TESTING, beta review APPROVED; workout-type kicker "AMRAP 20m" / "Traditional Strength"); previous TestFlight build 1.0 (29), 2026-12-31 (`index-CXwEvsUO.js`, ASC `3483b68f-a9ad-49fd-b749-868266c9016e`, external IN_BETA_TESTING, beta review APPROVED; bulleted Rx standards, one exercise per line); previous TestFlight build 1.0 (28), 2026-12-31 (`index-D4GAHSgd.js`, ASC `a782a765-01c6-4ff2-97fe-5632e140ff08`, external IN_BETA_TESTING, beta review APPROVED; Daily Bread tiles show only name + Rx standards); previous TestFlight build 1.0 (27), 2026-12-31 (`index-DDQ3Fo_3.js`, ASC `decba19f-2804-4dc8-84ca-8dddb376b37c`, external IN_BETA_TESTING, beta review APPROVED; ADR-064 "The Exodus" on the Workouts tab, Home tile removed, "Daily Bread" list); previous TestFlight build 1.0 (25), 2026-12-31 (`index-D6DA0JGk.js`, ASC `cd62438b-e524-44ab-984f-770d5a8b24cd`, external IN_BETA_TESTING, beta review APPROVED; ADR-062 program-side double progression + four live-workout follow-ups, archive `Askeo-1.0-26.xcarchive` CFBundleVersion 26); previous TestFlight build 1.0 (24), 2026-12-31 (inferred `index-nTE_iysE.js`, ASC `3dc79625-9068-45fa-80ad-1656dfd1fc9d`, external IN_BETA_TESTING, beta review APPROVED, distribution-only group-add + beta submission after an upload-version mismatch; Place strength template + Coach Notes + Ready layout order + time-only sprint standards; device-tested 2026-12-31 — Ready screen good, live-workout follow-ups logged for tomorrow); previous external 1.0 (23) `fb8ab3fb-d349-48e1-805a-c22c3e048161` was the older bundle (FOUNDATION block on Place Ready screen), 1.0 (22), 2026-12-30 (canonical-meters distance fix, `index-BO0_Bg8k.js`, ASC `bc3b7921-b6c0-4fc1-a02f-84322e9dc395`, external IN_BETA_TESTING, beta review APPROVED), 1.0 (21), 2026-12-30 (always-visible weight field, `index-BypEKQgk.js`), 1.0 (20), 2026-12-30 (ADR-055 volume score + required weight, `index-p9z8nqxQ.js`), 1.0 (19), 2026-12-30 (GIF tiles + phase-prompt fix, `index-Qn7_zv1W.js`), 1.0 (18), 2026-12-29 (Rx standards + Start Warmup, `index-la41nmy_.js`), 1.0 (17), 2026-12-29 (auth token-session fix, `index-DZI6hpP3.js`, external IN_BETA_TESTING, beta review APPROVED), 1.0 (16), 2026-12-26 (ADR-030 instantiation path, `index-mhZcs7iw.js`, external IN_BETA_TESTING, beta review APPROVED), 1.0 (15) (benchmark taxonomy + retest model, `index-BCG1yjbd.js`, device-tested 2026-12-26), 1.0 (14) (two-track steps 1/2/7, `index-BDmW2wPM.js`, device-tested 2026-12-26), 1.0 (13) (verified re-baseline, `index-DKfCsjDZ.js`), 1.0 (12) (Xcode-side upload, contents unverified, skipped), 1.0 (11) (Home phase-status tile), 1.0 (10) (configurable workout week + phase boundary), 1.0 (9) (optional post-workout notes), 1.0 (8) (volume tile polish), 1.0 (7) (Home volume tile), 1.0 (6) (elapsed calendar weeks + phase transition prompt), 1.0 (5) `index-D-NQtIJH.js` (Quick Setup + Foundation effort gate), 1.0 (4) `index-Bkk8GfC4.js` (AI removal), 1.0 (3) `index-BjjZDs2a.js`; first build 1.0 (2) `index-BBvjcpGP.js`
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

## Standard documents (maintained going forward)

Settled 2026-12-28: these are the only files updated as the product is built.
Everything else is reference, history, or archive. Update the matching file
at the trigger shown; do not create parallel copies of any of them.

| File | Owns | Update when |
|---|---|---|
| memory-index.md | Map, current state, bootstrap, sources of truth, standard-doc list | Head/build/release changes, doc-set changes |
| CONTEXT.md | Live task, completed, next actions | Work changes (volatile, last write wins) |
| TODO.md | Roadmap, ordered plan, priorities, progression reference notes | Planning, prioritizing, scoping a build |
| FEATURE-REQUESTS.md | Canonical backlog: one item per idea, status, open questions | A feature is proposed, settled, or shipped |
| BUGS.md | Active bugs only | Bug found or fixed (remove when shipped) |
| GYM-NOTES.md | Raw gym observations (inbox) | User feedback arrives; triage into BUGS/TODO, then clear |
| memory/decisions.md | ADR log (ADR-026..064) | A decision is settled |
| memory/changelog.md | Knowledge/change log | Knowledge or docs change |
| memory/session-log.md | Session history | End of each session |
| memory/README.md + memory/*.md | Durable lessons catalog and topic files | A lesson is learned |
| RELEASE-NOTES.md | Shipped release entries, newest first | A build ships |
| BUILD-NOTES.md | Build log: commit, bundle, what changed | Inspecting a build |
| Askeo.md | Architecture, stack, endpoints, gotchas | Working on code or integrations |
| PROJECT.md / PERSONA.md / SECRETS-INVENTORY.md / README.md | Stable references (paths/roles/secret names/orientation) | Those facts change |
| docs/two-track-progression-plan.md | Ordered 9-step two-track plan and its dependency detail | Plan steps are implemented or rescoped |
| docs/release-day-vision.md | What ships on release day: Free/Pro, three capabilities, in/out of scope | Product scope changes |
| docs/hiit-exercise-audit.md + .csv | Grounded HIIT-usable exercise inventory and gaps | Exercise library changes |

Rule: one home per idea. ADRs hold decisions, `FEATURE-REQUESTS.md` holds the
backlog entry, `TODO.md` holds the ordered plan, `docs/` holds design
reference. Archive, never delete, anything historical.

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
| docs/two-track-progression-plan.md | Ordered 9-step two-track plan | Plan / reference | Implementing or rescoping steps |
| docs/release-day-vision.md | Release-day product picture (Free/Pro, program side, in/out) | Design reference | Product scope decisions |
| docs/hiit-exercise-audit.md, docs/hiit-usable-exercises.csv | HIIT-usable exercise inventory (516) and gaps | Reference | Curating workouts |
| docs/archive/ | Historical blueprints, old design specs, dead HTML artifacts | History | Tracing old work only |
| scripts/check_run_details.py, scripts/check_run_exercises.py | One-off debug scripts | Tools | Rarely used; delete when done |
| workout.db | Symlink to backend/workout.db (local convenience) | Not authoritative | Never edit directly; source is backend/workout.db |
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
- Product scope: docs/release-day-vision.md; decisions: memory/decisions.md; backlog: FEATURE-REQUESTS.md; ordered plan: TODO.md.

## Gotchas
- backend/workout.db is the local source; root workout.db is a symlink to it. Sync changes to backend/workout.db before deploy.
- backend/exercisedb_data.json is the immutable seed; re-seed through the sync endpoint.
- After a JS bundle change, do a clean Xcode build (Shift+Cmd+K); the user runs the app on device or simulator.
- Rest timer: global setting versus per-template override; the UI shows the resolved value (see Askeo.md or memory/debugging.md).
- Recent features such as cardio and AMRAP/HIIT templates may not appear in older notes; check TODO.md, RELEASE-NOTES.md, and memory/changelog.md.
- TODO.md is a plan, not a changelog; history belongs in memory/session-log.md and memory/changelog.md.
- Old public HTML pages retired 2026-12-28 (`/`, `/home`, `/dashboard`,
  `/flowchart`, `/roadmap`, `/architecture`, `/todo`): routes removed from
  `backend/main.py`, files in `docs/archive/legacy/`. Production serves the
  old build until next deploy; `/healthz`, `/readyz`, `/api/version` remain
  (Fly health check uses `/healthz`). Real public web pages are a deferred
  future item in FEATURE-REQUESTS.md.

## Process
- Session lifecycle: memory/session-lifecycle.md (mandatory envelope).
- Release: validate, add the RELEASE-NOTES.md entry, remove the item from BUGS.md or FEATURE-REQUESTS.md, update memory/changelog.md, and update this index if HEAD changed.
- Knowledge changes: update memory/changelog.md; record decisions in memory/decisions.md.
- GYM-NOTES.md is an inbox: triage items into BUGS.md or TODO.md, then clear or archive the file.
- Doc hygiene: keep the Standard documents list above current; archive superseded material into docs/archive/ rather than leaving it in active folders.

## Archive / not for active use
Everything here is history only. Archived 2026-12-28 because the product
vision changed and the old surfaces were misleading; kept for reference.
- docs/archive/PHASE_2_BLUEPRINT.md — historical blueprint; superseded.
- docs/archive/ReleaseNotes/ — old docx and progression task list.
- docs/archive/AskeoWorking.txt — scratch; not a document.
- docs/archive/legacy/ — old design specs (`questionnaire-miro-spec.md`,
  `workout-generation-design.md`, `WORKOUT_STRUCTURES.md`) and unused HTML
  pages/artifacts (`home.html`, `dashboard.html`, `roadmap.html`,
  `home.html.bak`, `todo.html.bak`). Nothing serves these; their routes were
  removed 2026-12-28.
- `CODE-REVIEW.md` **stays in place** rather than being archived: test
  docstrings and the changelog/session-log reference it by path. It carries a
  completed-status header; its only remaining item (MCP integration) is
  tracked canonically in FEATURE-REQUESTS.md → "AI / Integrations".
