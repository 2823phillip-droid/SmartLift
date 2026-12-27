# Two-track progression implementation plan

Status: design settled 2026-12-26; **steps 1, 2, 3 and 7 implemented
2026-12-26 (ADR-026 option A, ADR-027/028/029); steps 4-6/8/9 unbuilt**.
ADR-031 (skill session, step 4) and ADR-032 (HIIT pre/post summary modules)
are settled 2026-12-26 but unbuilt. **End-of-night checkpoint 2026-12-26:**
owner-only curation web form shipped as a local admin tool (`885a357`,
`http://localhost:8787`); catalogue still 0 rows; the user curates the first
AMRAP and For Rounds before step 4 can be exercised. Build 1.0 (16) is the
newest and current external TestFlight build (ASC re-verified: VALID,
external/internal `IN_BETA_TESTING`, beta review `APPROVED`). Doc checkpoint
for a fresh session. See also `FEATURE-REQUESTS.md` → "Modality-aware progression /
kettlebell users", "Onboarding explainer for the two tracks", "Global HIIT
workout library + HIIT of the Day", and `memory/decisions.md` ADR-019..025.

**Gate status 2026-12-26:** the user lifted the implementation hold and
authorized step 1, explicitly prioritizing this plan over the original ordered
plan (step 2 UI bug sweep, step 3 create & clone, step 4 exercise image upload,
step 5 HIIT of the Day) and over the pending on-device test. Those remain open
but do not block step 1; this plan overlaps step 5.

**Build reconciliation (resolved 2026-12-26):** ASC build 1.0 (12) (`VALID`,
uploaded 11:51 local) was an Xcode Organizer upload left internal-only at
`READY_FOR_BETA_SUBMISSION`; docs listing 11 as current were correct for
external distribution. Per the user's go-ahead, group-add + beta-review
submission were run and 12 now has `externalBuildState=IN_BETA_TESTING` with
`betaReviewState=APPROVED`. No two-track code was shipped with it. On user
direction the unresolved contents of 12 were skipped; build 1.0 (13) is a
verified re-baseline (`index-DKfCsjDZ.js`, ASC
`24f32729-d5c3-4c0f-bba1-95ac97fc2919`) shipped through the hardened headless
pipeline. No two-track code shipped with 13 either. Steps 1, 2 and 7 shipped
in TestFlight build 1.0 (14) (`index-BDmW2wPM.js`, ASC
`ddf6bb51-e680-4f8a-904d-6798b0e411b4`). Step 3 shipped in 1.0 (15)
(`index-BCG1yjbd.js`, ASC `328c5f1d-e057-4afb-924e-0cb29e319035`). The
ADR-030 instantiation path shipped in 1.0 (16) (`index-mhZcs7iw.js`, ASC
`bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d`).

## The decision in one paragraph

The app is a **progression tool, not a workout logger**. Split training into
two tracks: `type="strength"` templates for traditional gym-goers use block
periodization (Foundation → Hypertrophy → Strength A/B/Peak → Deload,
weight/reps prescriptions, phases); `type="hiit"` templates use HIIT-style
progression (benchmark retest / score-over-time) and are **separate from the
phases altogether** — no phase clock, no phase vocabulary, no +5 lb
prescriptions. CrossFit has strength days too, so a HIIT strength-day format
lives under `type="hiit"` with HIIT-specific strength progression (linear
weight/reps or max-load benchmark), no Foundation/Hypertrophy phases, no shared
`BlockState`. Kettlebell exercises are **not** restricted to HIIT templates:
the track decides the progression behavior, not the exercise picker. HIIT
templates must be **structured routines** (fixed exercises, loads, reps,
rounds, standards) so retests are comparable — random/free-form kettlebell
workouts are explicitly out of scope. Onboarding must explain this.

## Grounded inventory (verified 2026-12-26)

- `WorkoutTemplate.type` is `Enum(RoutineType)` = `strength | hiit |
  active_rest`; a new top-level value needs an enum change + Alembic + SQLite
  guard. `hiit_format` is a free String (`amrap | for_rounds | intervals`
  reserved; `intervals` unbuilt) — a `strength_day` format needs no migration.
- `TemplateEditorScreen` offers only AMRAP and For Rounds; `ActiveWorkoutScreen`
  uses `isAmrap`/`isForRounds` and renders the traditional set grid for
  `!isAmrap && !isForRounds`; `PostWorkoutScreen` branches on the same flags;
  `HistoryScreen` renders `amrap_result` rounds.
- `BLOCK_REP_TARGETS` / `BLOCK_EFFORT_TARGETS` are keyed only by phase (5/3/5/
  5/5/0 lb increments). `model_picker`, `calculate_progression`,
  `_do_session_targets` never check `hiit_format`, `equipment` or `category`;
  the only exclusion is `measurement_type == "distance"`.
- `BlockState` is one row per user; `phase_status`, `check_advancement`,
  `volume_stats`, `compute_load`, `end_session` are global per user. Any ended
  session anchors the phase clock (ADR-024) and can run the advancement prompt.
- `GET /api/exercise-names/progress` and `/api/exercise-names/last-session` read
  `SetLog` only; AMRAP/For Rounds write `amrap_result` JSON with no set logs.
  `amrap_result` has no Rx/scaling or movement-standards fields.
- `equipment_enabled` (17 keys incl. `kettlebell`) filters the picker in
  `TemplateEditorScreen`/`CustomWorkoutBuilderScreen`; `ExerciseEntryOut` does
  not forward `equipment`/`category`. `ExerciseEntry.progression_type` and
  `coach_rules` (`{"muscle_group": "progression_type"}`) are existing
  per-exercise/per-muscle-group knobs. `_HIIT_PATTERNS` classifies "kettlebell
  swing" by name.
- Quick Setup has 5 sections; `QuestionnaireScreen` renders `section.preface`,
  `question.preface` and option `description`. ADR-019: forced-once,
  server-side `survey_state`, skippable, only behavior-changing questions;
  "Take Survey" hidden once done (build 1.0 (6)).

**ADR-032 (2026-12-26, settled, not built):** HIIT-specific pre- and
post-workout summary modules routed by the loaded template's track; no
complete separation of Home/History/nav. The pre-workout module owns the
ADR-031 last-attempt recap and the post-workout module owns HIIT result
logging. Overlaps step 6; `HistoryScreen`'s `amrap_result` block stays.

## Implemented (2026-12-26)

- **Step 1 (ADR-026 option A):** `backend/track.py` derives the template track
  from `WorkoutTemplate.type` and the user style from the `training_style`
  `AppSetting`; `GET /api/progression/track` returns the server-authoritative
  `progression_enabled` flag; `ExerciseEntryOut` now forwards
  `equipment`/`category`; no new column, Alembic revision, SQLite guard or
  backfill.
- **Step 2:** `phase-status`, `check_advancement`, `end_session` anchoring,
  `_do_session_targets` and `calculate_progression` gate on one derived flag;
  HIIT sessions no longer anchor the phase clock or trigger the prompt; the
  Home phase tile is gated. `volume_stats`/`compute_load` stay global pending
  the open question on what HIIT contributes to Load/volume.
- **Step 7 (settled option A):** Quick Setup "How Askeo Progresses Your
  Training" intro section with zero questions, reworded `coach`/`foundation`
  prefaces, and a revisitable "How progression works" entry in Settings.

- **Step 3 (ADR-027/028/029):** `BenchmarkWorkout` (global, owner-curated)
  and `BenchmarkResult` (per-user) tables, `WorkoutTemplate.benchmark_workout_id`
  link, Alembic `0003_benchmark_taxonomy` + SQLite guard, admin-only curation
  endpoint, read catalogue, result logging with scaling validation, and a
  retest-history endpoint whose deltas never cross scaling options. Frontend:
  a Benchmark screen with group filters, retest history, delta display and a
  log-result form. The catalogue ships empty: naming and workout definitions
  are owned by a separate workout-building session.

- **ADR-030 (option B):** instantiation path — `POST
  /api/benchmark-workouts/{id}/instantiate` builds an idempotent per-user HIIT
  template from the curated definition, with real exercise entries; the
  Benchmarks screen starts it through the normal pre-workout flow; and
  `update_session_amrap_result` binds a `BenchmarkResult` (scaling + derived
  score) to the definition. Catalogue remains owner-only.

- **Owner-only curation tool (`885a357`, 2026-12-26):** local web form at
  `http://localhost:8787` with exercise-library ID search, movement rows, live
  JSON preview, validation and a one-click admin API write; credentials read
  from LastPass per request, no secrets in the browser or repo. This is the
  tool for the separate workout-building session, not app code — no new
  TestFlight build was needed. Verified form/search/preview/validation;
  catalogue still 0 rows.

## Implementation steps

Each step: code + tests → docs/progress notes → commit → push →
`python3 scripts/deploy.py` → verify (`/api/version`, `gh run list`, health +
smoke) → next step. Ship a TestFlight build at the end of each deployable step.

1. **Track foundation (backend).** Introduce an explicit progression-track
   concept and a user-level `training_style`/track setting; decide storage
   (reuse `WorkoutTemplate.type` as the track + `hiit_format` for sub-formats,
   or add a `progression_track` column with Alembic + SQLite guard). Extend
   `ExerciseEntryOut` with `equipment`/`category` so the frontend can see
   modality. Add a server-authoritative `progression_enabled`/track flag to the
   read endpoints.
2. **Gate the strength surfaces on the track.** `phase_status`,
   `check_advancement`, `volume_stats`, `compute_load`, `session-targets`,
   `calculate`, `end_session` anchoring, Ready-screen pill, active-workout
   header, Home phase tile and last-week popup all read one flag so changing
   training style immediately updates every surface. HIIT sessions no longer
   anchor the phase clock or trigger the phase prompt. Mixed users see only the
   strength-track phase information.
3. **HIIT benchmark-retest model.** Define a fixed-test representation
   (exercises, loads, reps, rounds, standards, Rx/scaling), store results
   (extend `amrap_result` or a new result table), compute the delta against the
   previous identical workout, and expose an endpoint + UI (PostWorkout,
   History, Home tile). Deterministic score-over-time, no auto-prescription.
   **Prerequisite flagged by the user (come-back-to item):** the "Benchmark
   workout taxonomy / workout-definition foundation" entry in
   `FEATURE-REQUESTS.md` → HIIT / Conditioning — the Girls/Heroes/Open-style
   organization layer (named families, canonical workout definitions) that
   workouts are built on top of.   **Data model settled 2026-12-26 (ADR-027 option A, ADR-028 option A):** a
   global owner-curated `BenchmarkWorkout` table; templates reference
   `benchmark_workout_id` and results bind to it; `group_type`
   (place/name/season) + optional `quarter` express Places/Names as repeatable
   workouts and Seasons as quarterly benchmarks. ADR-029 adds `rx_standards` +
   named `scaling_options` chosen at result time, with retest deltas grouped by
   scaling. "The bible" is the user's naming-standard source (not an importable
   dataset); only the structured-routine interaction (step 5) remains open. A
   cross-user social board is a deferred future feature. Step 9 depends on it
   too.
4. **HIIT skill-session format** (reframed 2026-12-26, shape settled by
   ADR-031; not built). Formerly "HIIT strength-day format": the user clarified
   it is "more like a skill session, not a strength session. Days that are not
   about time or rounds, but work on a specific movement." That supersedes the
   earlier linear-weight / max-load direction. **Settled:** `hiit_format="skill"`
   under `type="hiit"` (no enum schema change), **no progression model**; a
   practice log of sets, form quality, tags, effort, weight, reps and
   free-text notes, with everything from the last attempt shown on the
   Ready/preview
   screen the next time. No Foundation/Hypertrophy phases, no shared
   `BlockState`, no `BenchmarkResult` delta. The recap must learn to read the
   skill log (overlaps step 6). No skill branch exists yet in
   `ActiveWorkoutScreen`, `PostWorkoutScreen` or `TemplateEditorScreen`.
5. **Structured HIIT routine builder.** Make HIIT templates comparable by
   construction — fixed exercises/loads/reps/rounds/standards, scaling capture
   and template validation in `TemplateEditorScreen` + backend. Do not build
   the dropped "Free Style" format.
6. **HIIT history and graph.** Make `/api/exercise-names/progress`,
   `/api/exercise-names/last-session`, `volume_stats` and `compute_load` handle
   HIIT results (non-progression set logs or endpoint extensions), so "last time
   you did this workout, this much weight for this many reps" and the Home graph
   work for HIIT users. Decide what HIIT contributes to Load/volume.
7. **Onboarding explainer (settled option A).** No new question: add a short
   "How Askeo progresses your training" intro section to Quick Setup
   (progression tool, two tracks, structured HIIT routines, benchmark retests
   vs Strength phases), reword the `coach`/`foundation` prefaces to match, and
   add a "How progression works" entry in Settings so it stays revisitable.
   Tie in the `training_style` question from step 1.
8. **User-determined progression logic.** Implement the existing backlog items
   "Per-exercise progression rate" (2.5 lb vs 5 lb), "Per-exercise progression
   toggle", and "Adjustable progression parameters" via the proposed
   `ProgressionPreferences` model overriding `BLOCK_REP_TARGETS` before
   `get_block_targets()` falls back to defaults.
9. **Global HIIT library + HIIT of the Day** (existing backlog item): owner-
   curated HIIT workouts available to all users with daily rotation, using the
   benchmark-retest model from step 3.

## Open questions / deferred

- **Settled 2026-12-26 (ADR-026, option A, user "go with A"):** exact storage
  for the track is `WorkoutTemplate.type` + `hiit_format` at template level and
  a user-level `training_style` `AppSetting` (`strength` | `hiit` | `mixed`,
  default `strength`) that **accompanies** `coach_progression`. No new column,
  Alembic revision, SQLite guard, or backfill. `active_rest` resolves to no
  progression track.
- How to classify ballistic vs grind kettlebell exercises (name pattern vs
  persisted tag) for an optional per-exercise applicability tag.
- What HIIT sessions contribute to Load Meter / volume / week eligibility.
- Rx/scaling and movement standards representation; whether scaling is
  user-entered.
- What happens to existing strength templates that already contain HIIT or
  kettlebell exercises (no silent migration or deletion of production rows).
- `intervals` / For Time sub-format, and templates' `active_rest` behavior.
- iOS local/remote notifications for phase changes (ADR-024: deferred).
- `ProgressionPreferences` scope: global presets first, per-block sliders later.
