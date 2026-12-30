# Knowledge Base Changelog

Tracks changes to all files in `memory/` and top-level project docs.

Format: DATE | FILE | TYPE | SUMMARY

---

## 2026-12-28

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-28 | memory/decisions.md | decision | Added ADR-033 through ADR-045 (grouping integrity, Christian purpose split, Season midterm, per-attempt capture, Names/Places as repeatable measuring sticks, weekly rotation, cycle size, volume scoring, immutable standard, +5 suggestion and its supersession, last-time-summary-only simplification, Free/Pro tiers) |
| 2026-12-28 | FEATURE-REQUESTS.md | status | Canonical taxonomy entry updated with research notes (Girls vs Heroes, CrossFit immutability, rotation cadence), product model recap, ADR-033..044 settlements; new "Monetization / paid tiers" → "Feature gating by paid tier" canonical item with ADR-045 and deferred payment mechanics |
| 2026-12-28 | docs/release-day-vision.md | created | Release-day product picture: Free/Pro, three capabilities, program side, in/out of scope, nuances |
| 2026-12-28 | docs/hiit-exercise-audit.md, docs/hiit-usable-exercises.csv | created | Audit of 1,384 exercises: 516 circuit-usable, 9 conditioning-only, gaps and tag fixes |
| 2026-12-28 | memory-index.md | updated | last_verified 2026-12-28; new "Standard documents (maintained going forward)" table (one home per idea), map entries, archive section, verified dead routes |
| 2026-12-28 | TODO.md, README.md, Askeo.md, CODE-REVIEW.md | updated | Stale headers and claims refreshed; standard-doc pointers; completed-status header on CODE-REVIEW.md |
| 2026-12-28 | docs/archive/legacy/ | archive | Moved dead/misleading artifacts: roadmap.html, home.html.bak, todo.html.bak, questionnaire-miro-spec.md, workout-generation-design.md, WORKOUT_STRUCTURES.md. Archived, not deleted |
| 2026-12-28 | backend/main.py, backend/home.html, backend/dashboard.html | code / archive | Removed unused public HTML routes (`/`, `/home`, `/dashboard`, `/flowchart`, `/roadmap`, `/architecture`, `/todo`); archived home.html and dashboard.html. `/healthz`, `/readyz`, `/api/version` remain; 164 backend tests pass. Real public web pages deferred (canonical item in FEATURE-REQUESTS.md → "Public web pages") |
| 2026-12-28 | Askeo.md, PROJECT.md, memory-index.md | updated | Retired-route and dead-link notes; public-web-pages pointer |
| 2026-12-28 | backend/models.py, backend/main.py, backend/migrations/versions/0004_program_foundation.py, scripts/benchmark_curator.* | code | Program-side foundation slice (ADR-034/036/040/041/045): significance column, per-attempt conditions/atmosphere/tags on results, volume score for Places, `type=strength` instantiation with fixed prescriptions, no phase engine on benchmark templates, SetLog-based result binding at end_session, entitlement seam with `pro` on the track endpoint, curation form significance/sets fields. 171 backend tests pass; Alembic 0004 verified on local SQLite, idempotent |
| 2026-12-28 | frontend/src/App.tsx, frontend/src/pages/HIITPreWorkoutScreen.tsx, frontend/src/pages/HIITPostWorkoutScreen.tsx, frontend/src/api.ts, frontend/src/types.ts, frontend/tests | code | ADR-032 HIIT pre/post summary modules routed by template track; last-time summary (significance, conditions, atmosphere, tags, score/delta) and HIIT result + ADR-036 capture. Updated the ADR-030 instantiation contract for strength Places; added hiit-summary-contract tests. 41 frontend unit tests pass, `tsc --noEmit` clean, `npm run build` succeeds (`index-CgA0gQc7.js`) |
| 2026-12-29 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md | decision | ADR-046: curated standards editable during the build, locked at paid release (refines ADR-041); significance stays correctable, results always writable. No code; lock is a shared curation rule, not an enforcement mechanism — the lock-mechanism question is closed |
| 2026-12-29 | FEATURE-REQUESTS.md, TODO.md | status | Incremental curation settled: owner inserts workouts one at a time; step 9 rotation must read whatever rows exist with empty/partial states; insertion is an admin data write, not an app build. Production needs the next deploy for the columns |
| 2026-12-29 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md | decision | ADR-047: composition focus tags upper/lower/cardio with equal catalogue counts, weekly coverage of all three, 2:1 Name/Place as a separate axis, same rotation for all users. No code; tag shape open |
| 2026-12-29 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md | decision | ADR-048: focus tags are weighted vectors; catalogue balance = equal summed weight per tag, weekly coverage = weighted threshold; resolves ADR-047's tag-shape question. No code; weight representation and weekly threshold open |
| 2026-12-29 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md | decision | ADR-049: focus weights are percentages summing to 100, three curation-form inputs with validation; coverage totals an advisory aid, no auto-rebalance or hard gate. No code; only the weekly coverage threshold remains open |
| 2026-12-29 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md | decision | ADR-050: weekly coverage threshold = each focus tag ≥ 100 across the 3 slots with graceful fallback for a partial pool; composition rule fully specified, implementation is next |
| 2026-12-29 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, docs/release-day-vision.md | decision | ADR-051: one classification per exercise (upper/lower/cardio), mapped from existing exercise-library fields — exercise-layer simplification only; weighted workout-level focus vectors and the ≥100 weekly threshold stay as a separate layer. No code |
| 2026-12-29 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md | decision | ADR-052: four focus classes upper/lower/cardio/core with an advisory 30/30/30/10 catalogue ratio; ~10% weekly tolerance intent, rotation algorithm and weekly threshold deferred (ADR-050's ≥100 rule suspended). No code |
| 2026-12-29 | backend/models.py, backend/main.py, backend/migrations/versions/0005_focus_weights.py, backend/tests/test_focus_tags.py, scripts/benchmark_curator.*, frontend/src/types.ts, frontend/tests | code | ADR-049/052 slice: 4-key `focus_weights` column (Alembic 0005 + SQLite guard), server validation (4 classes, non-negative, sum 100), four curation-form inputs with sum indicator, `/api/coverage` advisory 30/30/30/10 ratio display, frontend typing. 182 backend tests, 42 frontend tests, `tsc --noEmit` clean, build OK; migration verified idempotent on local SQLite. No rotation solver |
| 2026-12-29 | scripts/deploy.py, backend/build-info.json | deploy | Full pipeline completed (`deploy.py` exit 0): fly deploy, health + smoke OK, `/api/version` = `c7e9967` (2026-12-29T04:35:14Z), production Postgres has significance/focus_weights/conditions/atmosphere/tags with 0 curated workouts, `/openapi.json` exposes focus_weights, iOS public synced with `index-CRBepMo5.js`. Fixed cap sync to use Node 22 on PATH. No new TestFlight archive/upload |
| 2026-12-29 | CONTEXT.md, TODO.md, memory-index.md, memory/session-log.md, memory/changelog.md | docs | End-of-night checkpoint: rewrote the live task doc, refreshed build/TestFlight and deploy state, added the 2026-12-29 session-log entry. ASC re-queried: newest build is still 1.0 (16), `VALID`, internal/external `IN_BETA_TESTING`, `APPROVED` — no newer upload. Next session curates the first workouts |
| 2026-12-29 | scripts/benchmark_curator.html, TODO.md, FEATURE-REQUESTS.md | docs/tooling | Added a "HIIT format reference" card to the curation page: 12 formats with definitions, score axes and built/reserved/not-built badges (AMRAP + For Rounds built; EMOM, Tabata, Intervals, Skill reserved; For Time, Chipper, Ladder, Max-effort, Partner, Buy-in/out not built). Recorded the user's build requirement as open scoping — no new format is selectable or executed; each needs curation fields, a timer-driven screen, a result shape and a score/delta rule |
| 2026-12-29 | scripts/benchmark_curator.html, CONTEXT.md, FEATURE-REQUESTS.md | tooling | Added a live "App preview" to the curation page: three switchable views (Benchmarks list, Ready / pre-workout, Result entry) rendering typed values in the app's own copy/layout, escaped against HTML injection; fixed narrow-viewport horizontal overflow with `minmax(0,1fr)` grid columns. Verified in browser: all three views update live, no overflow, `/api/coverage` still works. Static mock only — nothing saved or executed |
| 2026-12-29 | backend/models.py, backend/main.py, backend/migrations/versions/0006_commentary.py, scripts/benchmark_curator.*, frontend/src/types.ts, frontend/src/pages/HIITPreWorkoutScreen.tsx, tests | code | ADR-053: significance split into verse/passage + owner `commentary` column (`0006` + SQLite guard), schema propagation, two curation-form textareas, two blocks in the live app preview and the HIIT pre-workout module, frontend typing, 1 new backend + 1 new frontend contract test. 183 backend tests, 43 frontend tests, `tsc --noEmit` clean, build OK; migration idempotent on local SQLite. Both fields are attached content — no scoring/delta effect |
| 2026-12-29 | backend/build-info.json | deploy | Full `deploy.py` pipeline completed (exit 0) after the ADR-053 commit: `/api/version` = `0d01936` (2026-12-29T20:17:55Z), health/smoke OK, production Postgres has significance/commentary/focus_weights/conditions/atmosphere/tags with 0 curated workouts, `/openapi.json` exposes commentary on both schemas, iOS public synced with `index-CDT2bfTn.js`. No new TestFlight archive/upload |
| 2026-12-29 | backend/main.py, scripts/benchmark_curator.*, tests | code | Query-time `_exercise_focus_class` (4 classes from the audit mapping) + `focus_class` filter on GET /api/exercise-library, All/Upper/Lower/Cardio/Core filter buttons and class badges on the curation page. Fixed "Failed to fetch": cached the admin token (login per request tripped the 10/60s auth rate limit → 429 → unhandled exception), 401 refresh retry, JSON error response instead of a dropped connection, stale-search race guard. Production counts: 818 upper / 285 lower / 203 core / 95 cardio (1 unmapped of 1402) |
| 2026-12-29 | scripts/benchmark_curator.py, backend/main.py, tests | code | Distance-only movements: `build_payload` accepts reps=0 when a distance is supplied (Farmers Walk), `instantiate` keeps `reps_target=0` for distance movements instead of falling back to 10. 187 backend tests, 44 frontend tests, `tsc --noEmit` clean. `/api/version` = `493d0e8` (2026-12-29T21:34:41Z) |
| 2026-12-29 | memory/decisions.md | decision | ADR-054: no prescribed attempt weight in the Rx standard, users lift what's comfortable (captured per attempt), and the leaderboard metric is most-improved delta rather than absolute load. Season social board still deferred; Places/ADR-040 volume-score tension left open |
| 2026-12-29 | production catalogue | curation | First real workout curated: **John** (id 1, `name`, AMRAP 20:00, 4 movements incl. Farmers Walk as a distance movement, 1 John 4:18 NLT verse + commentary). Later corrected to Rx standards with `Farmers Walk 15m`, `reps: 0`, and focus `5/70/20/5`; catalogue still 1 row |
| 2026-12-29 | backend/main.py, backend/models.py, backend/migrations/versions/0007_auth_tokens.py, backend/tests/test_auth_token_sessions.py, frontend/src/api.ts, frontend/tests/auth-token-contract.test.mjs | code | Fixed intermittent "401 Invalid token" after Google sign-in. Root cause: single `users.token_hash` rotated by every login/refresh, plus commit `91b6fda` changing `isAuthPath` to `/api/auth/` (never matches `/auth/...`), so auth 401s recursed into more rotations. Added `auth_tokens` (one row per session, migration 0007 backfills 29 existing tokens), rotate-only-presented-token refresh, own-row-only logout; restored `isAuthPath` and deduped refreshes. 191 backend tests, 48 frontend tests, `tsc` clean, build OK; production smoke test: two logins + refresh + logout leave the other session valid. `/api/version` = `c2edd8e` (2026-12-29T22:06:04Z) |
| 2026-12-29 | frontend/ios/App/App.xcodeproj/project.pbxproj, RELEASE-NOTES.md, BUILD-NOTES.md | release | Bumped `CURRENT_PROJECT_VERSION` 16 -> 17, headless `xcodebuild archive` + `scripts/upload-testflight.sh` shipped TestFlight build 1.0 (17): `Askeo-1.0-17.xcarchive`, `index-DZI6hpP3.js`, ASC `c294a268-22a8-4210-be47-a77e3916ed41`, internal + external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in Askeo External group. Bundle verified to contain the `/auth/` fix. On-device test pending |
| 2026-12-29 | frontend/src/pages/HIITPreWorkoutScreen.tsx, frontend/tests/hiit-summary-contract.test.mjs, scripts/benchmark_curator.html | code | HIIT Ready screen now shows the curated `rx_standards` block next to verse/passage + commentary and offers **Start Warmup** via the shared `WarmupScreen` before starting the session; curation page's Ready preview mirrors both. `rx_standards` was already on the benchmark schemas — frontend-only change. 191 backend tests, 49 frontend tests, `tsc` clean, build OK |
| 2026-12-29 | frontend/ios/App/App.xcodeproj/project.pbxproj, RELEASE-NOTES.md, BUILD-NOTES.md | release | Bumped `CURRENT_PROJECT_VERSION` 17 -> 18, headless `xcodebuild archive` + `scripts/upload-testflight.sh` shipped TestFlight build 1.0 (18): `Askeo-1.0-18.xcarchive`, `index-la41nmy_.js`, ASC `269f7923-1ce1-457d-9cc3-563d8c35d320`, internal + external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in Askeo External group. Archive bundle verified to contain `Rx standards`/`Start Warmup`. On-device test pending |
| 2026-12-29 | backend/main.py, backend/tests/test_advancement_hiit_gate.py, frontend/src/pages/ActiveWorkoutScreen.tsx, frontend/tests/hiit-summary-contract.test.mjs, frontend/tests/two-track-contract.test.mjs | code | Fixed the strength-phase "last week in the Foundation phase" popup firing after a HIIT benchmark completion. `check_advancement` gated on user-level `training_style` with no template; now takes `session_id` and resolves `_session_progression_enabled` from the session's template (ADR-026/041), and the frontend skips the check for `type=hiit`. Also added a GIF tile beside the exercise name in the HIIT live-workout tiles (`ex.gif_url` + `resolveMediaUrl`, already populated by `list_template_exercises`). 193 backend tests, 51 frontend tests, `tsc` clean, build OK |
| 2026-12-30 | frontend/ios/App/App.xcodeproj/project.pbxproj, RELEASE-NOTES.md, BUILD-NOTES.md | release | Bumped `CURRENT_PROJECT_VERSION` 18 -> 19, headless `xcodebuild archive` + `scripts/upload-testflight.sh` shipped TestFlight build 1.0 (19): `Askeo-1.0-19.xcarchive`, `index-Qn7_zv1W.js`, ASC `8e10c439-34d5-4776-8f23-5c9b50495526`, internal + external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in Askeo External group. Archive bundle verified to contain `?session_id=` and gif tile classes; production smoke of the new endpoint path passed. On-device test pending |
| 2026-12-30 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, backend/main.py, backend/tests/test_volume_score_adr055.py, backend/tests/test_program_foundation.py, backend/tests/test_benchmark_taxonomy.py, frontend/src/pages/HIITPostWorkoutScreen.tsx, frontend/src/pages/HIITPreWorkoutScreen.tsx, frontend/tests/hiit-summary-contract.test.mjs | code | ADR-055: one volume score for all program workouts (amends ADR-040/054) with required per-round weight; 0 = bodyweight scored as 1 lb nominal; delta stays derived; bodyweight recap labels + user-unit formatting; version rows settled as option A (separate curated rows, per-version history, profile flag selects one). 197 backend tests, 52 frontend tests, `tsc` clean, build OK. Production has 0 `benchmark_results` rows, so no old reps-mode scores needed recompute |
| 2026-12-30 | frontend/ios/App/App.xcodeproj/project.pbxproj, RELEASE-NOTES.md, BUILD-NOTES.md | release | Bumped `CURRENT_PROJECT_VERSION` 19 -> 20, headless `xcodebuild archive` + `scripts/upload-testflight.sh` shipped TestFlight build 1.0 (20): `Askeo-1.0-20.xcarchive`, `index-p9z8nqxQ.js`, ASC `3636bd68-604c-4764-9eb6-cb7b3b1736ab`, internal + external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in Askeo External group. Archive bundle verified to contain the required-weight strings; deployed-code probe in the container confirmed the volume formula and validation. On-device test pending |
| 2026-12-30 | frontend/src/pages/HIITPostWorkoutScreen.tsx, frontend/tests/hiit-summary-contract.test.mjs, scripts/benchmark_curator.html | code | Fix: ADR-055 weight field was only rendered inside the per-round expansion gated on `count > 0`, so no weight input appeared on the result screen until a Rounds value was entered. Weight is now a required **per-exercise** "Weight used" field visible immediately beside Rounds; its value is written onto every round row on save, and round rows capture only reps/distance. Curation Result preview mirrors the two-column layout and the volume score note. 197 backend tests, 52 frontend tests, `tsc` clean, build OK |
| 2026-12-30 | frontend/ios/App/App.xcodeproj/project.pbxproj, RELEASE-NOTES.md, BUILD-NOTES.md | release | Bumped `CURRENT_PROJECT_VERSION` 20 -> 21, headless `xcodebuild archive` + `scripts/upload-testflight.sh` shipped TestFlight build 1.0 (21): `Askeo-1.0-21.xcarchive`, `index-BypEKQgk.js`, ASC `2fc97339-cb31-4122-ba8a-ebb210f30b63`, internal + external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in Askeo External group. Archive bundle verified to contain `Weight used` / `Weight is required` / `Enter a weight for every exercise`; curation Result preview browser-checked. On-device test pending |
| 2026-12-30 | frontend/src/pages/HIITPostWorkoutScreen.tsx, frontend/src/pages/ActiveWorkoutScreen.tsx, frontend/tests/hiit-summary-contract.test.mjs | code | Fix: the HIIT result screen and live-workout tile converted fixed prescription distances with the imperial units helpers, so `Farmers Walk 15m` displayed as `0.01 mi` and its distance input expected miles. Program-side distances now stay in canonical meters (ADR-041 fixed standard) on those surfaces — no conversion on load, display or save; label `Distance (m)`, placeholder `Meters`. Shared units helpers and strength/cardio distance logging untouched. 197 backend tests, 53 frontend tests, `tsc` clean, build OK |
| 2026-12-30 | frontend/ios/App/App.xcodeproj/project.pbxproj, RELEASE-NOTES.md, BUILD-NOTES.md | release | Bumped `CURRENT_PROJECT_VERSION` 21 -> 22, headless `xcodebuild archive` + `scripts/upload-testflight.sh` shipped TestFlight build 1.0 (22): `Askeo-1.0-22.xcarchive`, `index-BO0_Bg8k.js`, ASC `bc3b7921-b6c0-4fc1-a02f-84322e9dc395`, internal + external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in Askeo External group. First upload succeeded locally but no ASC row after a full poll window; recovered with one `ASC_SKIP_DISTRIBUTE=1` re-export then manual group-add + beta submission. On-device test pending |
| 2026-12-30 | CONTEXT.md, TODO.md, FEATURE-REQUESTS.md, docs/release-day-vision.md, memory/changelog.md | docs | End-of-day doc checkpoint: refreshed the canonical backlog status (ADR-055, builds 20/21/22, 197/53 gates), corrected stale TestFlight build references and ADR range (through ADR-055), updated release-day-vision with a Current state section, and closed the ADR-054 open-tension note in CONTEXT.md |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md | docs | New canonical item "Strength template for a Place" (under discussion): grounded inventory of the Place `type="strength"` instantiation path, traditional SetLog flow, ADR-041/044 progression-off gate, `_bind_place_result` volume scoring, HIIT-only curated content surfaces and the curation form's definition shape; open questions on how far "works just like my traditional templates" goes. Docs only at this checkpoint; ADR-056 added later the same day. |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, memory-index.md | decision | ADR-056: user chose option A for Places (fixed standard/no phase engine stays, curated Ready/Result surfaces move onto the strength path, template-editor authoring rejected), scoped "this program" to the owner-only curation form, and narrowed the open question to how that form expresses a traditional template (`HIIT_FORMATS`, `formatLine()`, "Sets (Places)" input, free-form `definition` JSON — no migration). Grounded curation-form inventory added to the canonical entry; ADR log range in memory-index.md refreshed to 026..056. No code |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | decision | ADR-057: user chose option A again and specified the exact shape — "just like in the traditional template I already have", exercises with Set 1/2/3 rows of weight/reps/effort/form quality and rest timers (Dumbbell Goblet Squat, Dumbbell Deadlift). Grounded mapping: `TemplateEditorScreen` per-set weight+reps with Add/Remove Set and exercise-level rest override; effort/form_quality are `SetLog` fields captured by `SortableExerciseCard`; rest from `ExerciseEntry.rest_seconds` / `global_rest_seconds` — none authored in a definition. Place `movement` gets a per-set array, non-Place `sets` int unchanged, no Alembic revision, traditional App preview views. Design settled; implementation authorization still gated. No code |
| 2026-12-31 | memory/decisions.md, backend/main.py, backend/tests/test_benchmark_taxonomy.py, scripts/benchmark_curator.py, scripts/benchmark_curator.html, frontend/src/pages/PreWorkoutScreen.tsx, frontend/src/types.ts, frontend/package.json, frontend/tests/place-template-contract.test.mjs, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | code | ADR-058 + authorized slice A: Places are not time based (`hiit_format`/rounds/time cap null, `rest_seconds=0`, user-controlled rest, supersedes ADR-057's rest override); the only benchmark is weight × reps; effort/form quality/pre-post notes are history data shown on the Place pre-workout summary ("Last time — full picture") with curated Rx/verse/commentary and no phase vocabulary or duration. Curation form derives a traditional set grid from `group_type="place"` with Add/Remove Set and traditional App previews; `build_payload` writes a per-set array; `instantiate_benchmark_workout` reads it into `ExerciseEntry.per_set_data`. New backend instantiation test + registered frontend contract gate; 198 backend / 57 frontend tests, `tsc --noEmit`, `npm run build` green. No schema/migration. Still unbuilt: Place scaling → `BenchmarkResult.scaling`, Place post-workout atmosphere/tag capture |
| 2026-12-31 | CONTEXT.md, FEATURE-REQUESTS.md, TODO.md | docs | Deploy checkpoint for the Place strength-template slice: full `scripts/deploy.py` pipeline (198 backend / 57 frontend tests, `tsc`, build, health + smoke), `/api/version` `a896d77` on `smartlift-api.fly.dev` and `askeo.fit`, read-only container probe confirmed the per-set array and `rest_seconds=0` in the deployed `instantiate_benchmark_workout`. Local iOS public synced with `index-BdI3rRgS.js`; no TestFlight archive/upload, so the new pre-workout summary is local-only until a build ships. Refreshed stale gates/ADR ranges and the live curation instructions in CONTEXT.md |
| 2026-12-31 | scripts/benchmark_curator.html | fix | Curation-form discoverability: the traditional strength template is switched by the Group type selector (ADR-057), so on open the form still showed only AMRAP / For Rounds. Added a "Place = traditional strength template" hint under Group type, renamed the format label to "HIIT format (Names / Seasons)", rewrote both hints to point at the Place set grid, and clarified the format-reference note. No product decision change, no backend/app code change, no deploy: 57 frontend tests, `node --check` on the form script and build green; browser-verified default view, Place switch and previews |
| 2026-12-31 | memory/decisions.md, scripts/benchmark_curator.py, scripts/benchmark_curator.html, backend/main.py, backend/tests/test_benchmark_taxonomy.py, frontend/src/utils/units.ts, frontend/src/pages/PreWorkoutScreen.tsx, frontend/tests/place-template-contract.test.mjs, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | code | ADR-059: distance-based movements in a Place (e.g. Run, `measurement_type="distance"`) now use Time + Distance instead of weight/reps — curation form keeps `measurement_type`, shows Distance (m) and Time (min:sec) with derived avg speed, blank set rows ignored; `build_payload` writes `{distance, time_seconds}`; instantiate shapes `per_set_data` from the authoritative library field; `formatAvgSpeed`/`formatDuration` in units.ts drive the pre-workout "Last time — full picture" lines; volume excludes distance sets. 199 backend / 58 frontend tests, `tsc`, build, `node --check`, browser-verified payload and previews. No schema/migration. Open: reconcile distance rows (meters × seconds) with `_bind_place_result`'s volume sum |
| 2026-12-31 | CONTEXT.md, FEATURE-REQUESTS.md, TODO.md | docs | ADR-059 deploy checkpoint: full `scripts/deploy.py` pipeline, `/api/version` `fe22561` on both domains, health/smoke OK, read-only container probe confirmed the distance branch and `time_seconds` in the deployed `instantiate_benchmark_workout`. Local iOS public synced with `index-DwvHUYo7.js`; no TestFlight archive/upload. Refreshed gates/version/bundle values and ADR ranges in the live docs |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md, CONTEXT.md | docs | New canonical item "Coach notes box for curated workouts" (under discussion): owner's "personal touch" note sample, grounded inventory (no notes column on `BenchmarkWorkout`, `CoachMessage` is per-session, `significance`/`commentary` attached-content precedent, new-column cost with Alembic + SQLite guard, display surfaces), and the two tensions (ADR-044 progression suggestion; sample benchmark wording vs volume/avg-speed score). No code, no ADR |
| 2026-12-31 | memory/decisions.md, backend/models.py, backend/main.py, backend/migrations/versions/0008_coach_notes.py, backend/tests/test_benchmark_taxonomy.py, frontend/src/types.ts, frontend/src/pages/HIITPreWorkoutScreen.tsx, frontend/src/pages/PreWorkoutScreen.tsx, frontend/tests/coach-notes-contract.test.mjs, frontend/package.json, scripts/benchmark_curator.py, scripts/benchmark_curator.html, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | code | ADR-060: `coach_notes` attached-content column (Alembic `0008_coach_notes` + SQLite guard, both Pydantic schemas, types.ts, curation textarea + payload, App preview, both Ready screens) — a personal touch that also explains what the benchmark measures; correctable, never in score/delta. Ready/preview/form order Verse → Commentary → Coach Notes → Rx → history; Coach Recap moved below curated content on the Place Ready screen. ADR-044 clarified as computed vs curated advice. New backend round-trip test + registered frontend contract gate; 200 backend / 61 frontend tests, `tsc`, build, `node --check`, Alembic idempotency + downgrade/upgrade on throwaway SQLite, browser-verified order and payload. No production row changes |
| 2026-12-31 | CONTEXT.md, FEATURE-REQUESTS.md, TODO.md | docs | ADR-060 deploy checkpoint: `/api/version` `013aee4` on both domains, `/openapi.json` exposes `coach_notes` in `BenchmarkWorkoutOut`/`Create`, `fly logs` shows `Running upgrade 0007_auth_tokens -> 0008_coach_notes`, and production `information_schema` confirms the `text` column with 1 workout row. Local iOS public synced with `index-C6_XT5ZT.js`; no TestFlight archive/upload. Refreshed gates/version/bundle values and ADR range |
| 2026-12-31 | memory/decisions.md, scripts/benchmark_curator.py, scripts/benchmark_curator.html, backend/main.py, backend/tests/test_benchmark_taxonomy.py, frontend/tests/place-template-contract.test.mjs, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | code | ADR-061: a sprint's Time is the curated standard and distance is not authored — `build_payload` accepts `{"time_seconds": N}` with no distance, `instantiate_benchmark_workout` omits `distance` from `per_set_data` when absent, form label says "Distance (m) — optional, user logs it" and the preview shows "Time 1:00 · distance logged by user". Avg speed stays derived from logged SetLog values (ADR-059). Hold honored: volume score, finisher flag, score/delta and minutes-only time input unchanged. New backend instantiation test + contract gate; 201 backend / 62 frontend tests, `tsc`, build, `node --check`, browser-verified time-only payload and preview |
| 2026-12-31 | CONTEXT.md | docs | Production catalogue verified at 2 curated workouts: the owner saved **Jericho** (id 2, place) through the curation form. Read-only `GET /api/benchmark-workouts` confirmed `coach_notes`, Rx standards, verse, 2028-char commentary, `focus_weights` summing to 100, null definition flags, 7 movements with exact library ids, and 1:00 ×3 time-only sprint sets with no curated distance. No Hermes write to production |
| 2026-12-31 | frontend/ios/App/App.xcodeproj/project.pbxproj, RELEASE-NOTES.md, BUILD-NOTES.md, CONTEXT.md, memory-index.md | ship | TestFlight build 1.0 (23): `CURRENT_PROJECT_VERSION` 22 -> 23, `scripts/deploy.py` full pipeline, `Askeo-1.0-23.xcarchive` with `index-nTE_iysE.js`, headless `scripts/upload-testflight.sh` upload + distribution. ASC `fb8ab3fb-d349-48e1-805a-c22c3e048161` `VALID`, internal + external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group. Ships the Place strength template, Coach Notes + Ready layout order, distance/time avg speed and time-only sprint standards (ADR-056..061); Jericho's first device test pending |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | docs | Device test of build 1.0 (23): Ready screen good, four live-workout follow-ups investigated and logged for tomorrow (no code, no ADR, no deploy): auto-expand the first exercise (session-targets returns `[]` for benchmark templates), 45 lbs / 8 reps defaults (`/api/progression/calculate` lacks a template gate so foundation no-history estimates bleed into Places), FOUNDATION banner (ungated `getBlockState()` + block pill in ActiveWorkoutScreen), and John's missing `coach_notes` (no PATCH/PUT route or curation edit mode). New canonical section "Program-side live-workout follow-ups", "Pick up tomorrow" list in TODO.md, refreshed Current State and Next Actions |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md, CONTEXT.md | docs | Logged the double-progression autofill idea as **under discussion** (no code, no ADR): user wants +5 lb autofill of the next attempt for strength models built mainly from compounds. Grounded inventory of `BLOCK_REP_TARGETS` increments (5 foundation/strength_a/b/peak, 3 hypertrophy, 0 maintenance), `FoundationModel.compute()` double progression with `reps >= rep_cap` gate, `_progression_enabled` benchmark exclusion, ADR-041/044 no-progression rule, and ADR-042/043's superseded +5 compound-only suggestion. Canonical taxonomy entry patched in place with six open questions; TODO.md "Future work (unbuilt)" pointer and CONTEXT.md Next Actions line |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | docs | **ADR-062 accepted:** program-side Places use a dedicated, non-rotating double progression model — no `model_picker`, `BlockState` or rotation; +5 lb, tunable separately from `FoundationModel` / `BLOCK_REP_TARGETS`; auto-expand, session target and set target logic like the traditional side. Supersedes ADR-044 in part, amends ADR-056 decision 1 / ADR-041's no-+5 clause and ADR-060's ADR-044 clarification; immutable standard, volume score, ADR-058 rest rule and ADR-061 hold unchanged. Canonical taxonomy entry updated in place (open questions closed: scope, increment, shape, last-attempt source), device-test follow-up fix direction changed for items 1 and 2, TODO/CONTEXT/memory-index ADR range refreshed to 062. No code, no deploy — implementation not authorized |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md | docs | Settled ADR-062's rep-cap question (user, option A): **curated `per_set_data` reps are the rep cap** — hold the weight until all sets of the last attempt hit their curated reps (Jericho: 10 × 3), then +5 lb for the next attempt. No model-defined rep range, no per-workout `progression` block; the immutable definition stays authoritative. Implementation constraint: the gate reads the full last-attempt `SetLog` set list for that exercise, not `_get_top_set`. Closed the open question in the canonical taxonomy entry and refreshed the TODO/CONTEXT pointers. No code |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md | docs | Settled ADR-062's applicability question (user, option A): **all strength movements in a Place**, no tag-derived applicability rule and no exception list; distance/sprint rows excluded via ADR-059/061. The owner's caveat that +5 lb doesn't fit certain isolation exercises is logged as a new open **per-exercise increment** question (e.g. 2.5 lb), not a revival of ADR-043's compound-only machinery. Also logged the owner's history-scope question (place-scoped vs exercise-global) as an open question in the canonical entry. No code |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md, CONTEXT.md | docs | Logged the owner's **exercise-global history** preference (avoids out-of-sync per-Place arcs) and proposed **7-day increment gate** (`>= 7 calendar days since that exercise was last done` -> increment, `< 7` -> hold) as **under discussion** in the canonical taxonomy entry — retired the lettered scope menu, no ADR or code. Grounded feasibility: session-targets / calculate history is already keyed by `ExerciseLibrary.id` across all templates with `completed_at` on each record; only time gates today are the >180-day foundation reset and the derived phase week clock; a 7-day elapsed-days gate is not a `workout_week_start` boundary. Seven open questions on gate combination, carry-forward, day semantics, first attempt, distance rows, tunable constant and mid-session path |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md | docs | Confirmed option A's gate semantics in ADR-062 and the canonical entry: **+5 lb requires two AND conditions** — all sets of the most recent prior attempt of that exercise hit the curated `per_set_data` reps (10 for Jericho, per-exercise cap from the definition, not global 10), AND >= 7 calendar days elapsed since that exercise's last completed set; otherwise hold. Exercise-global history, full `SetLog` set list (not `_get_top_set`), no stored earned-increment flag — recomputed each attempt. UTC-normalized `completed_at`, not a `workout_week_start` boundary. Closes the gate-combination and carry-forward questions; no code |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md | docs | Added a **third AND gate** to ADR-062 / canonical entry (owner: "Also form quality. If the form is anything but good, no go up in weight"): form quality must be good on the last attempt, alongside the curated-reps cap and >= 7 calendar days. Grounded `SetLog.form_quality` 0=Clean / 1=Struggled / 2=Broke nullable, `FoundationModel`'s existing 1/2 hold gates and the recap's `Math.max` over an attempt's sets. Open: null-as-not-good vs ignored, and exercise-wide vs per-set scope. No code |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md | docs | Settled ADR-062's form-quality gate (user, option A): **exercise-wide, strict** — every set of the last attempt must be `form_quality == 0` (Clean); any `1`, `2` or missing value holds the weight. Matches "anything but good" and the recap's `Math.max` worst-set pattern; no top-set-only scope and no FoundationModel-style null skip. No code |
| 2026-12-31 | RELEASE-NOTES.md, BUILD-NOTES.md, BUGS.md, CONTEXT.md, memory-index.md | ship | **Distribution-only TestFlight ship of ASC build 1.0 (24)** (`3dc79625-9068-45fa-80ad-1656dfd1fc9d`): group-add 204 + beta review submission 201, verified external `IN_BETA_TESTING`, review `APPROVED`, `autoNotifyEnabled=true`, 24 first in the Askeo External group (2 testers). Root cause of the wife's FOUNDATION block on the Place Ready screen: `scripts/upload-testflight.sh:64,71` polls `filter[version]=` with the archive's `CFBundleVersion` (23) and distributed the older `VALID` build 23 (`fb8ab3fb`) instead of the freshly uploaded build (ASC version 24, uploaded 37s after the local archive mtime). Corrected the "Build 1.0 (23)" release/build/context/memory-index notes, logged the script bug in BUGS.md with a deferred fix. Bundle `index-nTE_iysE.js` inferred from `Askeo-1.0-23.xcarchive` by timing, not read from the ASC binary. No code, no backend deploy |
| 2026-12-31 | FEATURE-REQUESTS.md, memory/decisions.md, TODO.md, CONTEXT.md | docs | Cleaned up stale ADR-062 backlog wording (fix direction, duplicate Status lines, closed gate questions) and settled the isolation-increment question (user, option A): **+5 lb for all strength movements** as one tunable constant in the dedicated model (e.g. `PROGRAM_INCREMENT_LBS = 5`); per-exercise overrides for isolations are later tuning, not tag-derived rules or a new definition field. ADR-043's compound/exception machinery stays superseded. No code |
| 2026-12-31 | backend/progression.py, backend/main.py, backend/tests/test_program_place_progression.py, frontend/tests/program-place-contract.test.mjs, frontend/package.json, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md | code | **ADR-062 batch 1 implemented:** `program_place_prescription` — dedicated non-rotating program-side double progression (`PROGRAM_INCREMENT_LBS=5`, `PROGRAM_MIN_DAYS_BETWEEN_INCREASE=7`), exercise-global `SetLog` history with `session_id`, AND gates on curated `per_set_data` reps cap / >=7 calendar days / `form_quality==0` on every set, no mid-session increase. `_program_place_targets` and `_program_place_calculate` + `_program_place_history` wire `/api/coach/session-targets` and `/api/progression/calculate` (new optional `session_id`) to it for `benchmark_workout_id` templates, with `block_mode=""`, `rest_seconds=0` and no distance targets. 11 new backend tests and a registered 4-test frontend contract gate; 212 backend / 66 frontend tests, `npm run build` OK |
| 2026-12-31 | backend/main.py, backend/tests/test_benchmark_taxonomy.py, frontend/src/pages/ActiveWorkoutScreen.tsx, scripts/benchmark_curator.py, scripts/benchmark_curator.html, scripts/upload-testflight.sh, frontend/tests/program-place-contract.test.mjs, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, BUGS.md, memory-index.md | code | **ADR-062 batch 2 implemented:** admin-only `PATCH /api/benchmark-workouts/{id}` with attached-content-only schema (`significance`/`commentary`/`coach_notes`, `extra=forbid`) + curation-form edit mode (`/api/attached` proxy, workout picker, load/update buttons); `ActiveWorkoutScreen` gates the `getBlockState()` fetch and block pill on `template.benchmark_workout_id == null`; `scripts/upload-testflight.sh` fixed to match the build by `uploadedDate` window instead of `filter[version]=CFBundleVersion`; BUGS.md entry marked fixed. Four device-test follow-ups closed, John's `coach_notes` prose still owner-curated. New backend PATCH test and contract asserts; 213 backend / 69 frontend tests, `npm run build` OK |
| 2026-12-31 | RELEASE-NOTES.md, BUILD-NOTES.md, CONTEXT.md, TODO.md, memory-index.md, frontend/ios/App/App.xcodeproj/project.pbxproj | ship | **TestFlight build 1.0 (25) shipped** — ASC `cd62438b-e524-44ab-984f-770d5a8b24cd`, `Askeo-1.0-26.xcarchive` (`CFBundleVersion=26`, ASC label 25), `index-D6DA0JGk.js`, external `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group. Full `scripts/deploy.py` pipeline twice; `/api/version` `78df689`, `/healthz` 200, `/openapi.json` exposes the PATCH; deployed-code and live session-target probes verified. First `Askeo-1.0-25.xcarchive` upload succeeded locally but produced no ASC row (redundant-binary on re-export), so CFBundleVersion was bumped to 26; the fixed upload-time matching selected the correct build with no blind re-run. |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md | docs | Logged the owner's **"The Exodus"** program-navigation idea as **under discussion** (no code, no ADR, no deploy): move the program to the Workouts tab and name it "The Exodus", symbolic to the journey to a better life. Grounded inventory: `BenchmarkScreen` renders as `view==="benchmarks"` (`App.tsx:631`), `viewToTab` already maps it to the Workouts tab (`:90`), the only entry point is a Home tile (`HomeScreen.tsx:453-458`), and `WorkoutsScreen` has no link to it. Naming blast radius separated from data-shape terms (`/api/benchmark-workouts`, `group_type`, ADR-027..062 vocabulary). Seven open questions on placement, Home tile, rename scope, symbolism copy, docs vocabulary, ordering and ADR-045 entitlement; TODO.md pointer added |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md | docs | Refined the "The Exodus" canonical entry in place with the owner's Home-tile idea: a **benchmark tile showing the user's progression through The Exodus** instead of a plain navigation shortcut. Grounded `GET /api/benchmark-workouts` + `/{id}/results` read surfaces, `BenchmarkScreen.tsx:186-225` retest history, the HomeScreen volume/phase tile precedent (read-only summary endpoint), the absence of any order/stage column on `BenchmarkWorkout` (`backend/models.py:394-419`), and deferred ADR-038/052 rotation. Named the vocabulary split: journey/coverage vs ADR-062's +5 lb double progression. Open questions on metric, ordered journey vs coverage, tile behavior, summary endpoint, ADR-045 and phase-tile reuse. No code, no ADR |
| 2026-12-31 | FEATURE-REQUESTS.md, TODO.md | docs | Refined the "The Exodus" canonical entry in place with the owner's product vocabulary and Home-tile purpose: **Exodus = the program**, **Daily Bread = the WOD**, Home benchmark tile is a high-level easy-to-read **progress graph and never a start-workout entry point** (that belongs in the Workouts tab), History stays a plain log, and Home-page leaderboards are a deferred "come back to" cross-linked to the existing "Season social board" entry (ADR-054 most-improved delta). Graph semantics explicitly deferred ("not even sure what that means or looks like yet"), with grounded candidate ingredients: `BenchmarkResult` score/delta/scaling, `/api/exercise-names/progress` being SetLog-only, no order/stage column on `BenchmarkWorkout`, and the volume/phase tile read-only-summary-endpoint precedent. Named the vocabulary split vs ADR-062's +5 lb progression and the phase clock; open questions on what Daily Bread labels, exact article in the program name, and leaderboard coexistence. No code, no ADR |
| 2026-12-31 | memory/decisions.md, FEATURE-REQUESTS.md, TODO.md, CONTEXT.md, memory-index.md | docs | **ADR-063 accepted:** "The Exodus" is the program (article confirmed), **Daily Bread** is display vocabulary for the workout of the day (user option A — John today, Jericho tomorrow; no new entity, table, scheduling, migration or curation), the Home benchmark tile is a high-level easy-to-read progress graph that never starts a workout, starting workouts belongs in the Workouts tab, and History stays a plain log. Closed the Daily Bread scoping and article open questions in the canonical entry; refreshed the ADR range to 063 in CONTEXT.md / memory-index.md and the TODO pointer. Still undecided: exact Workouts-tab placement, graph semantics/data source, and deferred Home leaderboards. No code |

---

## 2026-12-25

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-25 | memory/decisions.md | decision | ADR-019 (4-question first-run Quick Setup, forced once, server-side `survey_state` gate) and ADR-020 (Foundation effort ≤7 gate before a weight increase) |
| 2026-12-25 | FEATURE-REQUESTS.md | status | Onboarding survey audit, short-survey grounding and settled ADR-019 design; HIIT of the Day logged under discussion |
| 2026-12-25 | BUGS.md | removal | Retired Natalie's 2026-12-12 testing section (all three first-impression bugs fixed) |
| 2026-12-25 | RELEASE-NOTES.md / BUILD-NOTES.md / CONTEXT.md | release | Build 1.0 (5): Quick Setup + Foundation effort gate; 121 backend tests, 7 frontend unit tests |
| 2026-12-25 | backend/progression.py, backend/rules.py | code | Foundation effort gate and no-history coach recommendation guard |
| 2026-12-25 | frontend/src | code | Quick Setup config/screen, server-side gate in App.tsx, "Take Survey" in ProfileScreen, units toggle fix, equipment presets, block-state URL fix |

## 2026-12-26

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-26 | memory/decisions.md | decision | ADR-021 (elapsed calendar weeks since phase start) and ADR-022 (user-controlled phase transition prompt at the week threshold, replacing automatic escape valves) |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md | status | Closed the load-gate escape-valve question; logged the existing advancement check/confirm + popup as the wiring points; linked the volume tile to ADR-022 |
| 2026-12-26 | memory/decisions.md | decision | ADR-022 refined: auto-advance only triggers the prompt, user has final say; no silent phase change in `calculate` |
| 2026-12-26 | backend/progression.py, backend/main.py | code | ADR-021 `weeks_in_phase`, derived week in block state, no silent auto-advance, ADR-022 check/confirm actions, `/api/stats/volume` |
| 2026-12-26 | frontend/src | code | Phase-transition popup with two messages + all choices, "Take Survey" hidden once done/skipped |
| 2026-12-26 | backend/tests, frontend/tests | tests | 9 new backend tests, 4 new frontend contract tests |
| 2026-12-26 | RELEASE-NOTES.md / BUILD-NOTES.md / CONTEXT.md / TODO.md / FEATURE-REQUESTS.md / memory-index.md | status | Build 1.0 (6) ship details; phase-week + popup backlog items closed; volume tile backend noted done |
| 2026-12-26 | frontend/src/types.ts, frontend/src/api.ts, frontend/src/pages/HomeScreen.tsx | code | Home volume tile (4 values + delta), `VolumeStats` type, `getVolumeStats`, units-correct volume formatting |
| 2026-12-26 | frontend/tests/volume-tile-contract.test.mjs | tests | 3 new frontend contract tests wired into `test:units` |
| 2026-12-26 | RELEASE-NOTES.md / BUILD-NOTES.md / CONTEXT.md / TODO.md / FEATURE-REQUESTS.md / memory-index.md | status | Build 1.0 (7) ship details; volume tile backlog closed |
| 2026-12-26 | frontend/src, backend/main.py, backend/tests, frontend/tests | code | Build 1.0 (8) polish: standalone all-time tile removed, plain lbs/kg labels on all surfaces, backend metric-aware congrats message, 1 new backend test |
| 2026-12-26 | RELEASE-NOTES.md / BUILD-NOTES.md / CONTEXT.md / FEATURE-REQUESTS.md / memory-index.md | status | Build 1.0 (8) ship details |
| 2026-12-26 | frontend/src/pages/PostWorkoutScreen.tsx, frontend/tests | code | Optional post-workout notes + quick tags (build 1.0 (9)) |
| 2026-12-26 | memory/decisions.md | decision | ADR-023 (configurable workout-week start day in Settings + Quick Setup) |
| 2026-12-26 | memory/decisions.md | decision | ADR-024 (phase anchor at first completed workout; in-app last-week prompt, iOS notifications deferred) |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md | status | Closed the Foundation-start anchor and notification questions; design settled, implementation gated on the build 1.0 (9) popup test |
| 2026-12-26 | backend/main.py, frontend/src, backend/tests, frontend/tests | code | Build 1.0 (10): `workout_week_start` setting + Settings/Quick Setup controls, first-workout anchor, pending phase change, last-week prompt, week-boundary application, volume grouping; 7 backend + 3 frontend tests |
| 2026-12-26 | RELEASE-NOTES.md / BUILD-NOTES.md / CONTEXT.md / TODO.md / FEATURE-REQUESTS.md / memory-index.md | status | Build 1.0 (10) ship details; week-boundary backlog closed |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md | status | Logged "surface current phase status" under discussion; corrected stale volume-tile backend note |
| 2026-12-26 | memory/decisions.md | decision | ADR-025 (Home phase-status tile, read-only endpoint, date semantics) |
| 2026-12-26 | backend/main.py, frontend/src, backend/tests, frontend/tests | code | Build 1.0 (11): `/progression/phase-status`, `PhaseStatus` type + helper, Home tile; 3 backend + 2 frontend tests |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md | status | Logged modality-aware progression / kettlebell users under discussion with open questions |
| 2026-12-26 | docs/two-track-progression-plan.md, CONTEXT.md, TODO.md | plan | Wrote the two-track progression implementation plan (9 steps, grounded inventory, decisions, open questions); settled the onboarding explainer as option A and the no-equipment-restriction decision; implementation hold still in effect |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md / docs/two-track-progression-plan.md | status | Logged benchmark workout taxonomy / workout-definition foundation (Girls/Heroes/Open) as a user-flagged come-back-to item; made it a prerequisite of plan steps 3 and 9 |
| 2026-12-26 | CONTEXT.md / TODO.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | status | Lifted the two-track implementation hold, authorized and prioritized step 1 over the ordered plan and pending device test; swept stale gate wording; marked the step-1 storage decision as blocking |
| 2026-12-26 | CONTEXT.md / BUILD-NOTES.md / memory-index.md | status | Reconciled the ASC build discrepancy via the ASC API: build 1.0 (12) is VALID but internal-only (external READY_FOR_BETA_SUBMISSION, no beta-review submission), so 1.0 (11) remains the current external build; no distribution or re-upload performed |
| 2026-12-26 | CONTEXT.md / BUILD-NOTES.md / RELEASE-NOTES.md / memory-index.md / docs/two-track-progression-plan.md | release | Distributed TestFlight build 1.0 (12) to external testers on user go-ahead: group-add 204, beta-review submission 201 (APPROVED), externalBuildState=IN_BETA_TESTING, autoNotify enabled; no re-upload, no new archive, no two-track code shipped |
| 2026-12-26 | scripts/upload-testflight.sh / frontend/ios/App/App.xcodeproj/project.pbxproj | fixed | Hardened headless TestFlight distribution: poll for VALID, group-add, beta-review submission, fail unless externalBuildState=IN_BETA_TESTING; bumped CURRENT_PROJECT_VERSION 11 -> 13 (12 already held by ASC) |
| 2026-12-26 | CONTEXT.md / BUILD-NOTES.md / RELEASE-NOTES.md / memory-index.md / TODO.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | release | Shipped TestFlight build 1.0 (13) as a verified re-baseline on user direction to skip 1.0 (12) forensics: archive `Askeo-1.0-13.xcarchive`, `index-DKfCsjDZ.js` verified inside it, ASC `24f32729-d5c3-4c0f-bba1-95ac97fc2919`, external IN_BETA_TESTING, beta review APPROVED; no frontend source change since 1.0 (11) |
| 2026-12-26 | memory/decisions.md / CONTEXT.md / TODO.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | decision | Recorded ADR-026 (option A): `WorkoutTemplate.type` + `hiit_format` is the template track, `training_style` is a user-level AppSetting accompanying `coach_progression`; closed the step-1 open question; implemented plan steps 1, 2 and 7 |
| 2026-12-26 | backend/track.py / backend/main.py / backend/tests/test_progression_track.py / frontend/src / frontend/tests / frontend/package.json | added | Two-track foundation: derived progression track, `GET /api/progression/track`, phase-surface gating, `equipment`/`category` on ExerciseEntryOut, Quick Setup intro explainer and Settings entry; 16 backend + 5 frontend contract tests |
| 2026-12-26 | CONTEXT.md / BUILD-NOTES.md / RELEASE-NOTES.md / memory-index.md / TODO.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | release | Shipped TestFlight build 1.0 (14) with two-track steps 1/2/7: `Askeo-1.0-14.xcarchive`, `index-BDmW2wPM.js` verified in archive, ASC `ddf6bb51-e680-4f8a-904d-6798b0e411b4`, external IN_BETA_TESTING, beta review APPROVED, `/api/version`=`8bb3c96` |
| 2026-12-26 | CONTEXT.md / RELEASE-NOTES.md / memory-index.md / TODO.md / FEATURE-REQUESTS.md | status | Recorded the build 1.0 (14) on-device test result (looks OK; Settings "How progression works" visible; no issues reported); cleared stale device-test gate wording and marked the benchmark taxonomy as the next decision before plan step 3 |
| 2026-12-26 | memory/decisions.md / FEATURE-REQUESTS.md / TODO.md / docs/two-track-progression-plan.md | decision | Recorded ADR-027 (option A): canonical benchmark workouts are a new global owner-curated `BenchmarkWorkout` table; templates reference `benchmark_workout_id` and results bind to it; closed the "template vs global entity" open question; no code yet |
| 2026-12-26 | FEATURE-REQUESTS.md | status | Logged the user's "built off the bible (Places/Names/Seasons)" grouping direction on the benchmark taxonomy as under discussion; it supersedes the flat Girls/Heroes/Open framing; exact representation and the source of "the bible" remain open |
| 2026-12-26 | FEATURE-REQUESTS.md | status | Recorded the intent refinement: Places/Names are repeatable HIIT workouts for retest measurement, Seasons are quarterly benchmarks (a cadence, not another family); Season-as-tag vs Season-as-container remains open |
| 2026-12-26 | memory/decisions.md / FEATURE-REQUESTS.md / TODO.md / docs/two-track-progression-plan.md | decision | Recorded ADR-028 (option A): `group_type` place/name/season + nullable quarter; Season is a per-user cadence label not a container; closed the Season-representation open question; logged the deferred "Season social board / cross-user competition" as a canonical backlog item with a TODO pointer |
| 2026-12-26 | memory/decisions.md / FEATURE-REQUESTS.md / TODO.md / docs/two-track-progression-plan.md | decision | Recorded ADR-029 (option A): `rx_standards` + named `scaling_options` chosen at result time; retest deltas grouped by scaling; closed the Rx/scaling open question; data model now fully settled for the schema |
| 2026-12-26 | FEATURE-REQUESTS.md / memory/decisions.md / docs/two-track-progression-plan.md | status | Closed the "bible" question: it is the user's naming-standard source for all HIIT workouts, not a dataset to ingest; only the structured-routine interaction (step 5) remains open |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md | plan | Logged the user's separate workout-building session (pick Places/Names, add exercises, define workouts) as owner curation through the admin path; `benchmark_workouts` ships empty, no names or loads invented |
| 2026-12-26 | backend/models.py / backend/main.py / backend/migrations/versions/0003_benchmark_taxonomy.py / backend/tests/test_benchmark_taxonomy.py / frontend/src / frontend/tests / frontend/package.json | added | Two-track plan step 3: global `BenchmarkWorkout` + per-user `BenchmarkResult`, template link, Alembic revision + SQLite guard, admin curation endpoint, catalogue/read endpoints, scaling-validated result logging, retest deltas grouped by scaling, Benchmark screen with filters/history/log form; 4 backend + 5 frontend contract tests |
| 2026-12-26 | CONTEXT.md / BUILD-NOTES.md / RELEASE-NOTES.md / memory-index.md / TODO.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | release | Shipped TestFlight build 1.0 (15) with step 3: `Askeo-1.0-15.xcarchive`, `index-BCG1yjbd.js` verified in archive, ASC `328c5f1d-e057-4afb-924e-0cb29e319035`, external IN_BETA_TESTING, beta review APPROVED, `/api/version`=`39a1d17`, production Alembic 0003 upgrade confirmed in fly logs |
| 2026-12-26 | CONTEXT.md / RELEASE-NOTES.md / memory-index.md / TODO.md / FEATURE-REQUESTS.md | status | Recorded the build 1.0 (15) on-device test result (Benchmarks visible, "looks good", no issues); cleared stale device-test gate wording; retest logging remains unexercised until the workout-building session |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md | status | Settled the global HIIT library as owner-only (users view/do, never contribute); logged the open "user-created exercises / HIIT workouts outside the benchmark standard" discussion with grounded inventory (custom exercises already ship, no benchmark binding, `types.ts` template-link gap) and a TODO pointer; no code |
| 2026-12-26 | FEATURE-REQUESTS.md | status | Recorded the capability check for user-built HIIT history: History tab renders `amrap_result`, but the Ready-screen last-session recap and Home progress graph read `SetLog` only and show nothing for HIIT; this is unbuilt plan step 6 |
| 2026-12-26 | memory/decisions.md / FEATURE-REQUESTS.md | decision | Recorded ADR-030 (option B): curation means building actual doable workouts; curated definitions instantiate into per-user HIIT templates with real exercise entries, a start-workout action, and results bound to the definition; catalogue stays owner-only |
| 2026-12-26 | backend/main.py / backend/tests/test_benchmark_taxonomy.py / frontend/src / frontend/tests / frontend/package.json / CONTEXT.md / TODO.md / docs/two-track-progression-plan.md | added | ADR-030 instantiation path: idempotent per-user HIIT template from a curated definition with real exercise entries, start-workout action, scaling picker in PostWorkout, and benchmark results bound to the definition from `amrap_result`; 3 backend + 4 frontend contract tests |
| 2026-12-26 | CONTEXT.md / BUILD-NOTES.md / RELEASE-NOTES.md / memory-index.md / TODO.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | release | Shipped TestFlight build 1.0 (16) with the ADR-030 instantiation path: `Askeo-1.0-16.xcarchive`, `index-mhZcs7iw.js` verified in archive, ASC `bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d`, external IN_BETA_TESTING, beta review APPROVED, `/api/version`=`4aff700` |
| 2026-12-26 | FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | status | Recorded the user's reframing of plan step 4: the HIIT "strength day" is a skill/practice session on a specific movement, not time or rounds; supersedes the linear-weight / max-load direction; progression shape remains under discussion |
| 2026-12-26 | memory/decisions.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md / TODO.md | decision | Recorded ADR-031: HIIT skill session is a practice log (form quality, tags, effort, weight, reps, free-text notes) with a full last-attempt recap on the Ready screen and no progression model; closed the step-4 open question; added an executable TODO item |
| 2026-12-26 | memory/decisions.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md / TODO.md | status | Patched ADR-031 in place to add **sets** to the skill-session practice log; logged the user's "separate HIIT summary side / two-sided app structure" question as a new under-discussion backlog item with grounded inventory and open questions; no code |
| 2026-12-26 | memory/decisions.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md / TODO.md | decision | Recorded ADR-032 (option A): HIIT-specific pre/post summary modules routed by template track, no complete separation; closed the "separate HIIT summary side" open question; strength screens stay unchanged; overlap with step 6 noted; replaced the TODO item with an executable task |
| 2026-12-26 | scripts/benchmark_curator.py / scripts/benchmark_curator.html / CONTEXT.md | added | Local owner-only benchmark curation web form on localhost:8787: structured fields, exercise-library search with exact IDs, movement rows, live JSON preview, validation and one-click admin API write; credentials read from LastPass per request, no secrets in the browser or repo; verified form/search/preview/validation, catalogue still empty |
| 2026-12-26 | FEATURE-REQUESTS.md / TODO.md | status | Closed the week-definition question; logged Foundation-start anchor and skipped-workout notification as open questions |
| 2026-12-26 | production `block_state` (user 2) | data | Targeted test edit: `start_date` set to 2026-11-07 (49 days back), `week_number` 8, so derived week is 8 and the ADR-022 prompt fires on the next workout end. One row, narrow predicate (`user_id=2 AND block_mode='foundation'`). Pre-edit snapshot + restore SQL in gitignored `backups/block_state_user2_before_phase_prompt_test_20261226.json`. No other rows changed. |
| 2026-12-26 | CONTEXT.md / TODO.md / memory-index.md / FEATURE-REQUESTS.md / docs/two-track-progression-plan.md | status | End-of-night checkpoint: refreshed stale Current State / Current Task sections to build 1.0 (16) + `885a357`, corrected six stale "under discussion" backlog headings plus the settled-but-unbuilt ADR-032 heading, recorded the curation web form in the workout-building item and the plan's Implemented list; no code changed |
| 2026-12-26 | ASC API / production API (read-only) | verification | Re-verified the newest TestFlight build: ASC 16 `bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d` VALID, external and internal IN_BETA_TESTING, beta review APPROVED, autoNotify enabled, in the external group; no newer build on the app. `/healthz` ok, `/api/version`=`4aff700`, `GET /api/benchmark-workouts` = 0 rows, curation form 200 |
| 2026-12-26 | memory/session-log.md | status | Added the end-of-night session entry with the pickup point: user curates one AMRAP and one For Rounds, then step 4 + ADR-032 modules |


## 2026-12-24

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-24 | `CODE-REVIEW.md` | created | Four independent reviews, ordered 6-item fix plan, per-batch progress and verification notes. Items 1-4 complete. |
| 2026-12-24 | `CONTEXT.md`, `TODO.md`, `memory-index.md` | updated | Live task/code-review remediation state; 103 tests, CI green, `/api/version` `9f36142`, next actions = item 5 then item 6. |
| 2026-12-24 | `memory/decisions.md` | updated | ADR-016 (retire AI coach tab), ADR-017 (no bundled AI; MCP is the only AI path), ADR-018 (1-10 effort bands). |
| 2026-12-24 | `memory/session-log.md` | updated | Added 2026-12-24 code-review remediation entry. |
| 2026-12-24 | `backend/`, `frontend/src/`, `.github/workflows/`, `scripts/deploy.py`, `fly.toml` | changed | Security fixes, Alembic, CI/deploy gates, 1-10 effort bands, progression state/picker consolidation, dead-code retirement across 8 committed/deployed batches. |
| 2026-12-24 | `CODE-REVIEW.md`, `CONTEXT.md`, `TODO.md`, `memory-index.md`, `CODE-REVIEW.md` | updated | Item 5 marked complete with three verified batches; live task/docs now point at the TestFlight build then item 6. 108 backend + 4 frontend units tests pass, `/api/version` `1bab317`, synced bundle `index-BjjZDs2a.js`. |
| 2026-12-24 | `frontend/src/utils/units.ts`, `frontend/src/types.ts`, `frontend/src/api.ts`, `frontend/tests/` | changed | Single units conversion contract (canonical lbs/meters), typed API responses, 4-test `npm run test:units` gate wired into CI and deploy preflight. |
| 2026-12-24 | `backend/migrations/versions/0002_is_warmup.py`, `backend/tests/test_item5_backend_contract.py` | created | Persist `is_warmup`; regression tests for warmup exclusion and real `sets_target`/`rest_seconds`. |
| 2026-12-24 | `RELEASE-NOTES.md`, `BUILD-NOTES.md`, `CODE-REVIEW.md`, `CONTEXT.md`, `TODO.md`, `CODE-REVIEW.md` | updated | TestFlight build 1.0 (3) shipped with the item 5 bundle; blocker resolved via Admin ASC API key in LastPass + headless upload script. |
| 2026-12-24 | `scripts/upload-testflight.sh` | created | Vault-driven headless TestFlight upload + external-group distribution; no credentials in the script. |
| 2026-12-24 | `memory/session-log.md` | updated | Added TestFlight/ASC-key setup entry. |
| 2026-12-24 | `scripts/upload-testflight.sh`, LastPass `Askeo/App Store Connect Hermes API` | updated | Active Admin `.p8` attached (`att-4443843193097268278-69922`), note text records it, script default restore path tested byte-identical. |
| 2026-12-24 | `SECRETS-INVENTORY.md`, `memory-index.md`, `CONTEXT.md`, `TODO.md` | created/updated | Names-only secret inventory; `Askeo/Fly ... Secrets` LastPass items backfilled from `fly ssh console -C env` (5 + 7 keys, readback verified), temp captures deleted. |
| 2026-12-24 | `SECRETS-INVENTORY.md`, `CONTEXT.md`, `TODO.md`, `CODE-REVIEW.md`, `memory/session-log.md`, LastPass ASC note | updated | Retired Developer ASC key `B9HJ58PBRZ` revoked (ASC 401), local copies deleted; Admin `X4CVUC5G52` is the only active key. |
| 2026-12-24 | `CODE-REVIEW.md`, `CONTEXT.md`, `TODO.md`, `FEATURE-REQUESTS.md`, `SECRETS-INVENTORY.md` | updated | Item 6 batch 1: ADR-016/017 bundled-AI removal recorded; MCP still under discussion; `NOUS_API_KEY` retired. |
| 2026-12-24 | `RELEASE-NOTES.md`, `BUILD-NOTES.md`, `memory-index.md`, `CONTEXT.md`, `TODO.md`, `CODE-REVIEW.md` | updated | TestFlight build 1.0 (4) shipped the AI-removal bundle `index-Bkk8GfC4.js`; IN_BETA_TESTING for both groups; MCP deferred. User confirmed the app looks good on device after updating; `CONTEXT.md` on-device check closed. |
| 2026-12-24 | `backend/main.py`, `frontend/App.tsx`, `frontend/api.ts`, `memory/ai-coach-capabilities.md`, `CODE-REVIEW.md`, `CONTEXT.md` | changed | Startup crash fixed by dropping the orphan `coach_usage_logs` migration guard; deleted dead root-level frontend duplicates (1,209 lines); retired the AI-coach capabilities doc; recorded the incident and verification. |
| 2026-12-24 | `backend/main.py`, `backend/models.py`, `frontend/src`, `backend/tests/test_ai_removal.py`, Fly secrets | changed | Removed ~1,650 lines of LLM-backed AI surface (endpoints, schemas, models, UI, tab); added keep-list regression tests; unset `NOUS_API_KEY`. |
| 2026-12-24 | `SECRETS-INVENTORY.md`, `trading-bot` git history | changed | Purged `.env` (Alpaca keys) from all 5 local commits via filter-branch + prune; user's uncommitted work restored byte-for-byte; remote unreachable so no force-push. Paper key regenerated, saved in LastPass `Alpaca/Alpaca API key`, verified HTTP 200 against the paper account endpoint. |

---

## 2026-12-23

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-23 | `CONTEXT.md`, `MEMORY-INDEX.md`, `TODO.md` | updated | Current state refreshed: TestFlight build 1.0 (2) "Testing", backend `edfe366`, bundle `index-BBvjcpGP.js`, head convention changed to "master HEAD (see git log -1)". |
| 2026-12-23 | `RELEASE-NOTES.md` | corrected | Cardio logging / distance / measurement_type / elapsed timer work correctly attributed to `b9116e8` and `b52ecc7`, shipped in build 1.0 (2); `8b2e015` was only a deploy/version-info commit. |
| 2026-12-23 | `BUGS.md` | updated | Shipped cardio/distance items removed from active bugs; only Assisted Pull-Up `inverted_weight_reps` remains. |
| 2026-12-23 | `BUILD-NOTES.md` | updated | Added build `BBvjcpGP` entry with commit, bundle, changes and verification. |
| 2026-12-23 | `memory/session-log.md` | updated | Added 2026-12-23 TestFlight distribution entry. |

---

## 2026-12-21

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-21 | `memory-index.md` | rewritten | Replaced the 21KB knowledge dump with a 78-line map: current state, roles, bootstrap order, file purposes, sources of truth, gotchas, process, archive list. |
| 2026-12-21 | `PHASE_2_BLUEPRINT.md`, `AskeoWorking.txt`, `ReleaseNotes/` | moved | Archived to `docs/archive/`. |
| 2026-12-21 | `check_run_details.py`, `check_run_exercises.py` | moved | Moved to `scripts/`. |
| 2026-12-21 | `workout.db` | replaced | Root copy replaced with a symlink to `backend/workout.db` (single source). |
| 2026-12-21 | `TODO.md` | updated | Current State refreshed to HEAD 0410b52 / build index-Co7Yv1Qg.js / release 8b2e015; removed the 2026-11-02 accomplishments log (moved to session-log.md). |
| 2026-12-21 | `memory/session-log.md` | updated | Added 2026-11-02 credentials/WireGuard/DB/backup entry. |
| 2026-12-21 | `memory/session-lifecycle.md` | updated | Repointed to memory-index.md; local single-machine sync audit; removed macbook/Linux rows. |
| 2026-12-21 | `PERSONA.md`, `CONTEXT.md`, `Askeo.md`, `BUGS.md`, `FEATURE-REQUESTS.md`, `RELEASE-NOTES.md` | updated | Added purpose lines; Askeo retitled as architecture reference; CONTEXT refreshed. |
| 2026-12-21 | `memory/README.md` | updated | Added session-lifecycle and session-log to catalog; repointed to memory-index.md. |

---

## 2026-10-07

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-10-07 | `MEMORY-INDEX.md` | updated | Status line → `439c55f` (was `49bef68`). |
| 2026-10-07 | `TODO.md` | updated | HEAD → `439c55f`. Marked prebuilt template redesign items done. Clarified "Remove automatic workout builder" still open (endpoint live for AI coach). |
| 2026-10-07 | `Askeo.md` | updated | Fixed exercise library source: `backend/exercisedb_data.json` (was `backend/dist/exercises-hasan.json`). Fixed count: 1384 (was 1318). Added `last_updated: 2026-10-07`. Updated `/api/trainer/generate` description with retirement note. |
| 2026-10-07 | `memory/ai-coach-capabilities.md` | updated | Added `last_updated: 2026-10-07`. Added note clarifying `generate_workout` tool status post-retirement of automatic builder. |
| 2026-10-07 | `memory/prebuilt-templates.md` | created | New file documenting the prebuilt template selection flow that replaced the automatic builder in `439c55f`. Covers Training Profile, template library, AI coach tools, and what changed vs old flow. |
|| 2026-10-07 | `memory/README.md` | updated | Added `prebuilt-templates.md` to file catalog. Marked `trainer.md` as archived. |

## 2026-10-15

||||| File | Type | Summary |
|||||---|---|---|
||||| 2026-10-15 || `ReleaseNotes/progression_tasks.md` | updated | Added "MODEL SWITCHING & CONDITIONAL INCREMENT LOGIC" section documenting the model switching problem, root causes fixed, current behavior, desired behavior, and implementation questions. Covers: calculate endpoint not passing reps_target/increment to model_picker (fixed), _get_top_set returning wrong history index (fixed), session targets using model logic for Set 1, and conditional logic needed when switching models. |
|| 2026-10-15 || `memory/progression-glossary.md` | created | New glossary documenting the progression system architecture: model_picker function vs model classes (logical separation despite physical co-location in progression.py), endpoint flows (calculate, session-targets), key concepts (block_mode, history, BLOCK_REP_TARGETS, reps_target, increment), architecture diagram, and common points of confusion. Created to clarify confusion about model_picker and models serving separate functions but existing in one file. |

## 2026-09-27

|||| File | Type | Summary |
||||---|---|---|
|||| 2026-09-27 || `frontend/src/rules.ts` (workout-logger) | fixed | Effort persistence: `expandExercise` now reads effort from latest log instead of defaulting to unselected (`f1c0c14`). No set target after last set: suggestion UI hides when all sets complete (`14cef4f`). Rest timer persistence across navigation: `startRest()` saves end time to localStorage, restored on mount (`10ac957`). All three part of `633f4d6` push. |
|||| 2026-09-27 || `MEMORY-INDEX.md` (smartlift-cleanup) | updated | Rollback point labeled at `aef3fbc` + fix commit `82aeb3c`. Status line updated to reflect synced state. Tagged as most recent rollback (`9787e7d`). |
|||| 2026-09-27 || `TODO.md` (workout-logger) | updated | Marked effort persistence, no-set-target-after-last-set, and rest timer persistence as fixed with commit references. |

---

## 2026-09-18

|||| File | Type | Summary |
||||---|---|---|
|||| 2026-09-18 || `MEMORY-INDEX.md` | rewritten | Complete rewrite: added current state section (HEAD both machines c338626, backend deployed 60019a7, frontend .env, sync definition, sync workflow, audit trail table, known stale artifacts cleaned up from prior session), expanded pre-build check with verification commands, added ownership flow. |
|||| 2026-09-18 || `memory/` (Hermes) | updated | Updated `~/.hermes/memories/MEMORY.md` with full project pointer including current state, backend URL alias fact (askeo.fit = smartlift-api.fly.dev same Fly app), sync process definition, exercise classification duplication flag (backend progression.py + frontend rules.ts), and audit trail of 5 uncommitted files resolution (2 committed, 3 reverted). |

---

## 2026-09-10

|||| File | Type | Summary |
||||---|---|---|
|||| 2026-09-10 || `backend/main.py` | updated | Added `/todo` route serving TODO.md as plain text/markdown (same pattern as `/roadmap`); `/roadmap` route preserved ||
|||| 2026-09-10 || `CONTEXT.md` | rewritten | Replaced stale Phase 4 custom builder entry with current inline set editor + history effort fix + backend parity deploy ||
|||| 2026-09-10 || `TODO.md` | restructured | Added "Current — what's happening now" section at top with shipped bug fixes + current bugs to fix; marked error-surface-in-UI as done; moved kg/lbs bugs to current bugs section; trimmed Phase 2 wishlist ||
|||| 2026-09-10 || `Askeo.md` | updated | Fixed stale machine ID (80e9614f60d108 → 2862102a31e718); added `/todo` endpoint to Key Endpoints; reordered endpoint list ||
|||| 2026-09-10 || `PROJECT.md` | updated | Added `/todo` URL to Domain & DNS section; Deploy section already updated by sibling subagent ||
|||| 2026-09-10 || `memory/deploy.md` | updated | Rewrote Step 4 with SSH-to-MacBook deploy as primary command; corrected health URL; added IPv6 dedicated-IP note; updated frontmatter date ||
|||| 2026-09-10 || `backend/roadmap.html` | updated | Updated "Last updated" from 2026-08-02 to 2026-09-10 ||
||||| 2026-09-10 || `MEMORY-INDEX.md` | updated | Rewrote bootstrap order (CONTEXT → PROJECT → TODO → memory file; PERSONA/Askeo/changelog moved to reference); added "Current state" section; removed broken `sync-check.sh` reference and replaced with manual pre-build check; updated usage rules; updated frontmatter date ||

---

## 2026-11-24

|| File | Type | Summary |
|---|---|---|
|| `backend/main.py` | added | Custom exercise image upload endpoints: POST /api/exercise-library/{id}/image (multipart upload, saves to exercisedb_gifs/custom/, updates image_url) and GET /api/exercise-library/images/{filename} (serves images). Added UploadFile, File, shutil imports. Added image_url to ExerciseLibraryCreate schema. |
|| `frontend/src/api.ts` | added | uploadExerciseImage function: multipart form data upload to /api/exercise-library/{id}/image. |
|| `frontend/src/pages/CustomExerciseCreateScreen.tsx` | updated | Added image upload UI: file input with JPEG validation, 5MB size cap, image preview with remove button. After exercise creation, uploads image if selected. Shows "Image uploaded successfully" confirmation. |
|| `TODO.md` | updated | Added Exercise Library Enhancements section with Clone Exercise, Image Upload, and HIIT/Template Structure features. |
|| `MEMORY-INDEX.md` | updated | Added image upload feature to status line. |

---

## 2026-08-06

| File | Type | Summary |
|---|---|---|
| memory/ai-coach-capabilities.md | created | AI coach capabilities reference with tool definitions, validation rules, and domain guardrails |
| MEMORY-INDEX.md | updated | Added ai-coach-capabilities.md to knowledge map |
| memory/README.md | updated | Added ai-coach-capabilities.md to catalog |
| `MEMORY.md` (Hermes) | pruned | Trimmed to 1-line pointer to workout-logger/MEMORY-INDEX.md |
| `USER.md` (Hermes) | trimmed | Removed project state, kept Phillip's profile/preferences only |
| `.MEMORY.md.bak.*` | deleted | 73 stale backups containing old MacBook IP 192.168.1.234 |
| `PROJECT.md` | updated | Added agent ownership rule, macbook alias enforcement, removed role contradiction |
| `PERSONA.md` | updated | Resolved contradiction with PROJECT.md; agent now owns all terminal operations |
| `MEMORY-INDEX.md` | updated | Added PERSONA.md and Askeo.md/PROJECT.md to bootstrap; added role enforcement rule |
| `Askeo.md` | updated | Added iOS bundle ID; added PERSONA.md to knowledge hierarchy |
| `memory/trainer.md` | updated | Added workout naming rules, slot details, cardio_preference, experience, reverse exercise rules, draft persistence, ExerciseDB source |
| `memory/debugging.md` | updated | Added device verification pattern, IP management rules, SecureCRT log reference |
| `memory/decisions.md` | updated | Added ADR-015: agent owns deploy/sync/device operations |
| `memory/README.md` | unchanged | No structural changes |
| `memory/deploy.md` | unchanged | No changes needed |
| `memory/auth.md` | unchanged | No changes needed |
| `memory/frontend-fetch.md` | unchanged | No changes needed |
| `memory/backend-db.md` | unchanged | No changes needed |

---

## 2026-08-05

| File | Type | Summary |
|---|---|---|
| memory/ai-coach-capabilities.md | created | AI coach capabilities reference with tool definitions, validation rules, and domain guardrails |
| MEMORY-INDEX.md | updated | Added ai-coach-capabilities.md to knowledge map |
| memory/README.md | updated | Added ai-coach-capabilities.md to catalog |
| `frontend/src/pages/CustomWorkoutBuilderScreen.tsx` | created | Guided custom workout builder: split selection, day tabs, exercise picker, manual reorder, save to backend |
| `frontend/src/config/questionnaire.ts` | updated | Added `build_mode` question; custom mode skips `focus` |
| `frontend/src/pages/QuestionnaireScreen.tsx` | updated | Conditional `focus` skip in custom mode |
| `frontend/src/App.tsx` | updated | Custom mode routes to `custom_builder` view with questionnaire answers |
| `memory/trainer.md` | updated | Added Custom Builder Flow section; updated `last_updated` |
| `memory/deploy.md` | updated | New deploy flow: rsync Linux `dist/` to MacBook `dist/`, then `cap sync ios` |
| `PROJECT.md` | updated | Deploy instructions now use `macbook` SSH alias instead of raw IP |
| `README.md` | updated | Environment section uses `macbook` SSH alias |
| `backend/README.md` | updated | MacBook SSH reference uses `macbook` alias |
| `TODO.md` | updated | Sync target updated to `macbook:~/...` |

---

## 2026-08-04

| File | Type | Summary |
|---|---|---|
| memory/ai-coach-capabilities.md | created | AI coach capabilities reference with tool definitions, validation rules, and domain guardrails |
| MEMORY-INDEX.md | updated | Added ai-coach-capabilities.md to knowledge map |
| memory/README.md | updated | Added ai-coach-capabilities.md to catalog |
| `memory/trainer.md` | updated | Questionnaire redesign: removed nutrition and age_range, added training_history and progression_type, documented modality_mix semantics and body_part_split rotation |
| `frontend/src/config/questionnaire.ts` | updated | 13 questions: removed nutrition section, added Training History + Starting Progression Method, renamed Split Style, made Workout Location optional |
| `backend/intake.py` | updated | Removed nutrition/age fields from UserProfile; added training_history and progression_type |
| `backend/progression.py` | updated | Uses explicit progression_type from profile; body_part_split handler rotates through chest/tris→back/bis→legs→shoulders→arms; generate_meal_plan returns None |
| `backend/services/generation.py` | updated | Meal plan always returns None until nutrition flow is built |
| `backend/main.py` | updated | FitnessProfileIn and TrainerGenerateIn Pydantic models updated with new fields |
| `backend/flowchart.html` | created | Visual flowchart mapping questionnaire questions through to backend effects |
| `backend/architecture.html` | created | Four-layer system architecture document |

---

## 2026-08-01

| File | Type | Summary |
|---|---|---|
| memory/ai-coach-capabilities.md | created | AI coach capabilities reference with tool definitions, validation rules, and domain guardrails |
| MEMORY-INDEX.md | updated | Added ai-coach-capabilities.md to knowledge map |
| memory/README.md | updated | Added ai-coach-capabilities.md to catalog |
| `backend/models.py` | updated | Added missing `__tablename__ = "app_settings"` to `AppSetting` which caused 502 on startup |
| `CONTEXT.md` | updated | Phase 1 backend complete; validation blocked on user RIR data |
| `TODO.md` | updated | Phase 1 renamed to Linear Progression; backend/frontend tasks marked complete |
| `Askeo.md` | updated | Added `/api/rules/next-prescription`, `/api/rules/algorithm-state/{id}`, `/api/rules/transitions` endpoints |
| `backend/models.py` | created | Added `ProgressionTransition` model; extended `AlgorithmState` with `exercise_entry_id` and progression fields |
| `backend/main.py` | updated | Next prescription persists state + transitions; added 2 new GET endpoints |
| `frontend/src/api.ts` | updated | Added `nextPrescription`, `getAlgorithmState`, `listProgressionTransitions` helpers |
| `frontend/src/pages/ActiveWorkoutScreen.tsx` | updated | Backend prescription integration in `ai_trainer` mode with local fallback |
| `backend/roadmap.html` | updated | Added explicit per-phase dependency mapping |

---

## 2026-07-31

| File | Type | Summary |
|---|---|---|
| memory/ai-coach-capabilities.md | created | AI coach capabilities reference with tool definitions, validation rules, and domain guardrails |
| MEMORY-INDEX.md | updated | Added ai-coach-capabilities.md to knowledge map |
| memory/README.md | updated | Added ai-coach-capabilities.md to catalog |
| `memory/README.md` | created | Directory index with file catalog and usage rules |
| `memory/deploy.md` | created | Frontend rsync/cap sync pipeline, bundle hash validation, backend deploy, checklist |
| `memory/debugging.md` | created | iOS WKWebView/CORS/Capacitor lessons, Network tab triage, cache invalidation |
| `memory/backend-db.md` | created | Fly Postgres migration pattern, schema drift warning, known columns |
| `memory/auth.md` | created | Token persistence, refresh flow, 401 triage, CORS/auth interaction |
| `memory/frontend-fetch.md` | created | api.ts request flow, 30s timeout rule, error handling, WKWebView gotcha |
| `memory/decisions.md` | normalized | All entries reformatted as ADRs with status/tags/consequence |
| `Askeo.md` | updated | Added iOS debugging/cache gotchas, CORS origins list, knowledge hierarchy section |
| `PROJECT.md` | updated | Replaced stale rsync command; added `--no-cache`; reference to memory/deploy.md |
| `TODO.md` | updated | Marked health/schema/rolls as complete |
| `CONTEXT.md` | updated | Recorded Workouts tab fix, knowledge hierarchy creation, next actions |
| `~/.hermes/projects.md` | created | Global project registry mapping all projects to paths/entries |
| Hermes memory | updated | Project registry path + Askeo knowledge hierarchy reference |
| `memory/README.md` | updated | Added lesson quality checklist, merge/rename lifecycle, tagging conventions, example tags |
| `MEMORY-INDEX.md` | updated | Added decision checklist, tagging rules, contributor flow, global registry maintenance guide |
| `memory/changelog.md` | updated | What counts as material change, ownership model |
| `memory/trainer.md` | created | Trainer questionnaire schema, workout/meal generation rules, backend endpoint design |
| `TODO.md` | updated | Trainer workflow split into Section 1 body metrics, Section 2 training profile, Section 3 nutrition opt-in |

---

## 2026-11-22

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-11-22 | `TODO.md` | updated | Marked bug #4 (Incline at 6 reps) investigated and fixed. Marked bug #5 (edit set save) partially addressed. Added validation error messages in SortableExerciseCard commitEditSet. |
| 2026-11-22 | `backend/progression.py` | updated | Fixed rep target bug: form_quality/effort gates now keep `next_reps = reps_target_val` instead of overriding with last session's reps. Applied across Foundation, Hypertrophy, Strength A, B, C models. |
| 2026-11-22 | `frontend/src/pages/SortableExerciseCard.tsx` | updated | Added validation error alerts in commitEditSet for weight (non-negative), reps (>=1), effort (1-10). Previously silently returned without feedback. |
| 2026-11-22 | `frontend/src/pages/ActiveWorkoutScreen.tsx` | updated | Warmup sets are now UI-only: no logging, no backend call, no progression impact. When Complete Warmup is tapped, just restore draft to target weight and clear warmup state. |
| 2026-11-22 | `MEMORY-INDEX.md` | updated | Status line → `7b14209`. |
| 2026-11-22 | `backend/models.py` | updated | Added `user_id` and `is_custom` fields to `ExerciseLibrary` model for custom exercise support. |
| 2026-11-22 | `backend/main.py` | updated | Added DB migration for `user_id` and `is_custom` columns. Added `ExerciseLibraryCreate` model and `POST /api/exercise-library` endpoint for creating custom exercises. Updated `search_exercise_library` to include `is_custom` and `user_id` in response. Fixed Python 3.9 type hints (`User | None` → `Optional[User]`). |
| 2026-11-22 | `TODO.md` | updated | Added custom exercise creation item to bug list (backend done, frontend pending). |

---

## 2026-12-12

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-12 | `BUGS.md` | added | Three bugs from Natalie's user testing: (1) coach recommendation "switch from linear to linear" on empty account, (2) questionnaire re-trigger on app reopen, (3) units settings pounds highlighted but kilograms not clickable. |
| 2026-12-12 | `FEATURE-REQUESTS.md` | added | Phase Recommendation Banner (User-Controlled Mode): deferred feature to show progression model suggestions only when coach_progression is OFF and recommendations are sensible. |
| 2026-12-12 | `TODO.md` | cleaned | Removed bugs and feature request that were temporarily added here — moved to BUGS.md and FEATURE-REQUESTS.md respectively. |
| 2026-12-12 | `RELEASE-NOTES.md` | updated | Added validation note for elapsed timer fix (b52ecc7) — user tested on device, confirmed working. |

---

## 2026-12-09

| Date | File | Type | Summary |
|---|---|---|---|
| 2026-12-09 | `frontend/src/pages/ActiveWorkoutScreen.tsx` | fixed | Elapsed timer stuck at 0 for non-AMRAP workouts (b52ecc7). Tick effect required timerStarted=true, but only AMRAP sets it via Start button. Regular workouts never started. Fixed: only require timerStarted for AMRAP; regular workouts use workoutStart.getTime() as base. |
| 2026-12-09 | `TODO.md` | updated | Added elapsed timer bug to bugs list (fixed) and previous bugs resolved. |
| 2026-12-09 | `MEMORY-INDEX.md` | updated | Status line → `26cb548`. Expanded AMRAP timer details. |

---

## 2026-07-29

| File | Type | Summary |
|---|---|---|
| memory/ai-coach-capabilities.md | created | AI coach capabilities reference with tool definitions, validation rules, and domain guardrails |
| MEMORY-INDEX.md | updated | Added ai-coach-capabilities.md to knowledge map |
| memory/README.md | updated | Added ai-coach-capabilities.md to catalog |
| `TODO.md` | updated | Phase 2 coaching UX items marked implemented via coach settings/save/override endpoints |
