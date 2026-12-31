# Active Context
last_updated: 2026-12-31

Purpose: the live task and next actions for the current session. Rewrite this file when the task changes; if the Current Task below does not match what you are doing right now, the latest user message wins.

## Current Task
**ADR-062 implemented in two batches 2026-12-31** (batch 1 deployed, batch 2
in flight): dedicated non-rotating program-side double progression model plus
the four device-test follow-ups. ADR-056..064 settle the design;
canonical backlog entry is `FEATURE-REQUESTS.md` → "Strength template for a
Place". Jericho (id 2, place) is curated and live. Ready screen looks good on
device; the live workout has issues (auto-expand, 45 lbs / 8 reps defaults,
FOUNDATION banner), plus John's missing coach notes. Investigated and logged,
no code work in flight — owner is done for the night.

**Built and deployed 2026-12-31:** the curation form's `group_type`-derived
traditional set grid (per-set weight/reps, Add/Remove Set, traditional
Ready/Result App previews), `build_payload`'s per-set Place definition shape
(`hiit_format`/`round_count`/`time_limit_seconds` all null),
`instantiate_benchmark_workout` reading that array into
`ExerciseEntry.per_set_data` with `rest_seconds=0`, and `PreWorkoutScreen`'s
"Last time — full picture" (per-set weight/reps, effort, form quality, pre/post
notes, curated Rx/verse/commentary; no phase vocabulary or duration).
`SessionHistory` type propagation, a backend instantiation test and a
registered frontend contract gate. No schema/migration.

**Gates verified:** 218 backend tests, 83 frontend tests, `tsc --noEmit` clean,
`npm run build` OK, `scripts/deploy.py` full pipeline (health + smoke OK),
`/api/version` = `9825242` on both `smartlift-api.fly.dev` and `askeo.fit`,
`/openapi.json` exposes `coach_notes` and production `information_schema`
confirms the column; deployed-code probe confirms the time-only sprint branch.
`index-nTE_iysE.js` is embedded in `Askeo-1.0-23.xcarchive` and shipped to
the Askeo External group.

The doc set is standardized and current (ADR-026..064 in
`memory/decisions.md`, canonical backlog in `FEATURE-REQUESTS.md`, ordered plan
in `TODO.md`, release picture in `docs/release-day-vision.md`). Stale artifacts
live in `docs/archive/legacy/`.

**Built and deployed 2026-12-29:** the program-side foundation slice
(`significance`, per-attempt conditions/atmosphere/tags, volume scoring for
Places, `type=strength` instantiation with fixed prescriptions, entitlement
seam), the ADR-032 HIIT pre/post summary modules routed by template track, and
the ADR-049/052 4-key `focus_weights` tag system with server validation,
curation-form inputs and an advisory 30/30/30/10 coverage display, plus the
ADR-053 verse/passage + commentary split, the 12-format definitions reference
and the live three-view App preview on the curation page, plus the 4-class
exercise filters, the distance-only movement fix and ADR-054. Full
`scripts/deploy.py` pipeline completed: `/api/version` = `5018187`
(2026-12-30T02:02:55Z), health/smoke OK, production Postgres confirmed with
significance/commentary/focus_weights/conditions/atmosphere/tags + the new
`auth_tokens` session table and **1 curated workout (John)**, `/openapi.json`
exposing `commentary` and `focus_class`. Local iOS `public/` synced with the
latest `index-*.js` bundle by the deploy pipeline (gitignored, not shipped).

**TestFlight:** build 1.0 (35) is the newest external build as of 2026-12-31 —
ASC `6671425a-6bbb-4d88-bf50-c04ea5ed6925`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.
Ships ADR-067 (two read-only Home sections with invitations);
`Askeo-1.0-35.xcarchive`, `index-TqoKEeco.js`.
Previous external build 29 `3483b68f` added bulleted Rx standards. Previous external build 28
`a782a765` made the tiles name + Rx only (`index-D4GAHSgd.js`). Previous external
build 27 `decba19f` moved "The Exodus" to the Workouts tab, removed the Home
benchmark tile and titled the list "Daily Bread" (`index-DDQ3Fo_3.js`). Previous external build 25 `cd62438b` carried the ADR-062
program-side double progression model and the four live-workout follow-ups
(`Askeo-1.0-26.xcarchive`, `CFBundleVersion=26`, ASC label 25),
`index-D6DA0JGk.js`. Previous external build 24 `3dc79625` carried the Place
strength template, Coach Notes, Ready-screen layout order and time-only sprint
standards (inferred bundle `index-nTE_iysE.js` from `Askeo-1.0-23.xcarchive`,
archive `CFBundleVersion=23`, ASC version label 24).
**Correction:** the earlier "build 23" ship note was wrong — `fb8ab3fb` is an
older build distributed by a version-filter bug in
`scripts/upload-testflight.sh`; external testers on it saw a FOUNDATION block on
the Place Ready screen. 24 was distributed 2026-12-31 with a distribution-only
group-add + beta review submission. Device-tested 2026-12-31 on 24: Ready
screen good; live-workout follow-ups logged for tomorrow. Build 1.0 (22) carried
the canonical-meters fix (`index-BO0_Bg8k.js`), 1.0 (21) the always-visible weight
field, 1.0 (20) the ADR-055 volume score, 1.0 (19) GIF tiles + phase-prompt
fix, 1.0 (18) Rx standards + Start Warmup, 1.0 (17) the auth fix, 1.0 (16)
(`index-mhZcs7iw.js`) the ADR-030 instantiation path.

**Gates verified:** 218 backend tests, 83 frontend tests, `tsc --noEmit` clean,
`npm run build` OK, Alembic head `0008_coach_notes`. `/api/version` =
`9825242` (deployed_at 2026-12-30T07:53:01Z). Production catalogue has **2 curated
workouts: John** (id 1, name) and **Jericho** (id 2, place — 6 strength lifts
× 3×10 plus a Run with 3 × 1:00 time-only sprint sets, curated 2026-12-31).
Git clean, local == origin/master.

## Next Actions
- **Under discussion, no code (2026-12-31):** quick external-cardio log that
  writes into the normal session/history path (template-less `WorkoutSession`
  already counts for the streak) and retires the standalone `/api/cardio`
  backend. Reframes ADR-068's "retire everything" direction, which is paused.
  Canonical entry in `FEATURE-REQUESTS.md` → "Cardio quick-log: external cardio
  into History/streak, retire standalone backend", pointer in `TODO.md` →
  "Future work (unbuilt)". **Keep-list:** `measurement_type='distance'` work,
  `_get_measurement_type` cardio keywords, distance inputs, `formatAvgSpeed`,
  `FOCUS_CLASSES` "cardio", `FitnessProfileIn` `cardio_*` fields. Implementation
  is **not authorized**; where the cardio-specific fields live and whether a
  Home logging entry fits ADR-067's read-only rule are open. **Refinement
  2026-12-31:** provisional label "External Cardio", with run/walk/bike logged
  under one "External Cardio" section in History; `HistoryScreen`'s
  `groupedByWorkout` keys on `template_name`, so grouping needs a label/subtype
  field.
- **Shipped (2026-12-31, ADR-067, build 1.0 (35)):** Home is two read-only
  labeled sections ("The Exodus" / "Coach Progression") under a global stats
  band, with no program flag on the profile; streak, load meter and volume stay
  global; empty sections show the owner's invitation copy. Section state is
  derived from live read-only data (benchmark results / personal templates).
  Canonical entry in `FEATURE-REQUESTS.md`, `TODO.md` checkbox closed. Layout
  Device-tested 2026-12-31: owner confirmed "Yes that looks good", so the
  two-section layout stands as the current Home design.
- **Settled (2026-12-31, ADR-062, no code):** program-side Places use a
  dedicated, non-rotating double progression model — no `model_picker`, no
  `BlockState`, +5 lb, separately tunable — with auto-expand, session target
  and set target logic like the traditional side. Supersedes ADR-044 in part,
  amends ADR-056 decision 1 / ADR-041's no-+5 clause; immutable standard,
  volume score and ADR-061 hold unchanged. Canonical entry in
  `FEATURE-REQUESTS.md` → "Benchmark workout taxonomy / workout-definition
  foundation", pointer in `TODO.md` → "Future work (unbuilt)". Design open
  questions (distance rows, ADR-045 boundary, implementation details of the
  exercise-global history + 7-day increment gate) remain; implementation is not
  authorized. Applicability settled (user, option A): all strength movements,
  no tag-derived rule. Increment settled (user, option A): +5 lb for all, one
  tunable constant in the new model, per-exercise overrides deferred. **Settled (user, 2026-12-31,
  option A):** curated `per_set_data` reps are the rep cap — hold the weight
  until all sets hit them, then +5 lb next attempt.
- **Pick up tomorrow (2026-12-31, owner done for the night):** fix the four
  items in `TODO.md` → "Pick up tomorrow" and `FEATURE-REQUESTS.md` →
  "Program-side live-workout follow-ups (device test, 2026-12-31)":
  (1) auto-expand the first exercise in a Place live workout — the auto-expand
  path depends on `/api/coach/session-targets`, which returns `[]` for
  `benchmark_workout_id` templates; (2) stop 45 lbs / 8 reps defaults —
  `fetchExerciseProgression` → `/api/progression/calculate` has no template
  gate, so foundation no-history estimates bleed into Places;
  (3) remove the FOUNDATION banner — `getBlockState()` + block pill are ungated
  in `ActiveWorkoutScreen.tsx:149-168`, `:1468-1475`; (4) add coach notes to
  John (id 1), which has `coach_notes = null` and no PATCH/PUT update path.
  Grounded findings and open questions are in the canonical items. No code,
  ADR or deploy from the investigation.
- **Curated and live (2026-12-31):** Jericho (id 2, place), verified through
  `GET /api/benchmark-workouts` — `coach_notes`, Rx standards, verse and 2028-char
  commentary landed; definition flags null, 7 movements, focus 100, sprint sets
  `{"time_seconds": 60}` ×3 with no curated distance. First owner-curated Place.
- **Settled (2026-12-31, ADR-060):** the "coach notes box" is built —
  `BenchmarkWorkout.coach_notes` attached content (personal touch + benchmark
  explanation), curated in the curation form and shown on both Ready screens
  in the order Verse → Commentary → Coach Notes → Rx → history. Canonical
  entry in `FEATURE-REQUESTS.md` → "Coach notes box for curated workouts".
  ADR-044 clarified: computed advice stays off, curated prose is fine;
  ADR-062 later adds a dedicated program-side double progression model for
  Places (not the phase engine).
- **Current task (2026-12-31):** Place strength template + Coach Notes shipped —
  backend live (`/api/version` `9825242`), curation tool usable at
  `localhost:8787`, TestFlight build 1.0 (23) with `index-nTE_iysE.js`
  distributed to the Askeo External group; Ready screen verified good on
  device, live-workout fixes pending.
  ADR-056/057/058/059/060/061 settled the direction (fixed standard/no phase
  engine, `group_type`-derived traditional set grid, not time based, weight &
  reps only, distance sets use time + distance, full last-attempt pre-workout
  summary). Canonical backlog entry in
  `FEATURE-REQUESTS.md` → "Strength template for a Place". **Still unbuilt:**
  Place result scaling → `BenchmarkResult.scaling` and Place post-workout
  atmosphere / quick-tag capture.
- **Settled (2026-12-30, ADR-055):** the scoring hold is lifted. Volume score
  with required weight (0 = bodyweight, 1 lb nominal) is implemented; the
  version-isolation shape is option A (separate curated rows, same
  verse/commentary, different exercises, per-version history, profile flag
  selects which version — flag and version-aware selection are a later build).
  Owner will curate the John body-weight and geriatric versions.
- **Next (user-owned):** curate the next workouts in the local
  owner-only curation form (`http://localhost:8787`, started with
  `python3 scripts/benchmark_curator.py 8787`). The form has four focus
  percentage inputs (upper/lower/cardio/core, sum 100), a Focus coverage
  card showing the running ratio vs 30/30/30/10, and a live **App preview**
  with three views (Benchmarks list, Ready / pre-workout, Result entry) that
  renders what has been typed as it will appear in the app. The Verse / passage
  and Commentary textareas (ADR-053) show up as two blocks on the Ready view.
  Selecting **Place** in the Group type dropdown now switches the form to a
  traditional strength set grid
  (per-set weight/reps, Add/Remove Set) with traditional Ready/Result previews;
  distance-based movements (e.g. Run) get Time + Distance and derived avg speed
  instead (ADR-059). Names/Seasons keep AMRAP / For Rounds. Insert workouts one at a time
  as they are ready — insertion is an admin data write, not an app build.
  Hermes can insert content sent over Slack. Do NOT curate the placeholder
  "John AMRAP exercise 1/2/3" simulation rows into production.
- **Open decisions:** John's `focus_weights` are `5/70/20/5` and its Rx
  standards end with `Farmers Walk 15m` (both corrected with a production
  backup). ADR-055 closed ADR-054's Places/ADR-040 volume-score tension (one
  volume rule for all program workouts). Still open: the clarification that
  `focus_weights.cardio` includes HIIT-format conditioning (not just
  cardio-classed exercises) is not yet recorded as an ADR. Auto-deriving
  focus weights from movement classes is rejected (it zeroes cardio for
  Names).
- **Before on-device testing:** install TestFlight build 1.0 (22) — already
  shipped (see Current Task) — then do Product → Clean Build Folder (Shift+Cmd+K)
  and Run in Xcode if testing a local build.
- **Deferred by ADR-052:** the deterministic rotation algorithm, weekly
  coverage threshold (~10% tolerance) and ADR-050's suspended ≥100 rule — build
  with step 9 when the pool is larger.
- **Still unbuilt:** ADR-031 skill session; two-track plan steps 4-6, 8, 9;
  exercise-library gaps noted in `docs/hiit-exercise-audit.md`.
- Rotation context that still stands (ADR-038): 3 benchmark workouts + skill
  day per week, 2:1 Name/Place emphasis alternating, same rotation for all
  users, `quarter` for Season midterms.

## Standing Notes
- Knowledge hierarchy is in `memory-index.md`; read it before starting work.
- History lives in `memory/changelog.md` (chronological table, newest rows at
  the bottom) and `memory/session-log.md`; this file is current-state only.
- Never fall back to a local backend; production is `https://askeo.fit/api`.
- Health endpoint is `/healthz` (NOT `/api/healthz`).
- `fly ssh console` works for read-only production DB queries; use it to verify
  schema/columns rather than inferring from health checks.
- `scripts/deploy.py` owns the full pipeline (clean tree, pytest, frontend
  units/build, ORM validation, fly deploy, health + smoke, npm build, cap sync).
  Cap sync runs with Node 22 on PATH; the npm gates stay on Node 20.
- After a JS bundle change the user does Product → Clean Build Folder
  (Shift+Cmd+K) then Run in Xcode. The local `public/` sync is not a shipped
  build.
