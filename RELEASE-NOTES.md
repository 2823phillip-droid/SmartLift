# Release Notes

Purpose: shipped release notes, newest first. Testers check this before testing a new build to see what changed.

Each release section lists the fixes and changes included in that build.
Testers: check this before testing a new build to see what changed.

---

## Build 1.0 (35) — 2026-12-31 (TestFlight)
ADR-067: Home is two read-only sections.
ASC `6671425a-6bbb-4d88-bf50-c04ea5ed6925`, `Askeo-1.0-35.xcarchive`
(`CFBundleVersion=35`), `index-TqoKEeco.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- Home now has a global band ("Your training at a glance": Streak, Load,
  Volume) and two labeled sections: **The Exodus** and **Coach Progression**.
  Both sections are **read-only** — no start-workout or result-logging actions.
- **No program flag.** Section state is derived from live, read-only data:
  benchmark results for The Exodus (`GET /api/benchmark-workouts` +
  per-workout `/results`), and personal templates for Coach Progression
  (`GET /api/templates`, already lane-filtered by ADR-065). No profile field,
  no entitlement gate, no new endpoint or schema change.
- Each section shows a read-only tile when there's data (Exodus: "Your last
  Daily Bread" with latest score + result count; Coach: "Current Phase" /
  Foundation tile + Coach Recommendation), and an **invitation** when empty,
  using the owner's copy.
- Streak, load meter and volume stay global (all sessions/all sets), unchanged.

**What to test:** open Home; the global band should be at the top, then The
Exodus and Coach Progression sections. Neither section should have a button
that starts a workout or logs a result.

**Device-tested 2026-12-31:** owner confirmed "Yes that looks good" — the
two-section layout stands as the current Home design.

---

## Build 1.0 (34) — 2026-12-31 (TestFlight)
ADR-066: Daily Bread tiles go straight to the Ready screen.
ASC `26b57682-7f8b-4584-83b3-105b0c2248b9`, `Askeo-1.0-34.xcarchive`
(`CFBundleVersion=34`), `index-DWoQxqjs.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- Tapping John or Jericho now instantiates the workout and opens the Ready
  screen (verse, commentary, coach notes, Rx, last time) directly — no bottom
  panel, no second tap.
- Removed the legacy "Log a result" form, "Save result" button, "Retest
  history" panel and "Start this workout" button, plus the stale "log a result,
  then retest" copy. Results are still captured automatically from the finished
  workout (ADR-030/036/055); `POST .../results` stays an admin/backfill-only
  path with no app UI.
- Owner curation preview matches: "Daily Bread" header, no history panel, note
  explains the tap-to-Ready flow and automatic capture.
- No backend, schema, migration, scoring or ADR-029 delta-rule change.

**What to test:** Workouts → The Exodus → Daily Bread; one tap on John or
Jericho should open the Ready screen with the curated content, and finishing
the workout should still add a result to the "Last time" block next time.

---

## Build 1.0 (33) — 2026-12-31 (TestFlight)
ADR-065: The Exodus and user-built templates/workouts are separate lanes.
ASC `c57c9fab-59eb-456b-bb0b-784184db6109`, `Askeo-1.0-33.xcarchive`
(`CFBundleVersion=33`), `index-xiFKflE8.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- Fixes the "John and Jericho in my YMCA Nashville template" bleed-over.
  Program instances now go into a system-managed "The Exodus" context instead
  of the user's oldest gym context, and are filtered out of the personal
  template/context lists (plus a defensive filter in the Workouts tab).
- Personal template/context/exercise writes cannot rename, delete or edit
  program instances (403); deleting a personal context relocates strays
  instead of cascading.
- Existing John/Jericho instances were **relocated, not deleted** — they remain
  available in The Exodus, and "Start this workout" still works.
- No schema, migration or ADR vocabulary change. ADR-062 program progression,
  ADR-045 entitlement seam and ADR-063/064 navigation unchanged.

**What to test:** Workouts tab should show only your own contexts/templates
(YMCA Nashville clean); The Exodus → Daily Bread still lists John and Jericho
and starts a workout; personal template editing is unaffected.

---

## Build 1.0 (32) — 2026-12-31 (TestFlight)
Daily Bread tile order: name, type, Rx.
ASC `51232015-779a-4fd8-9a33-18252cd54f54`, `Askeo-1.0-32.xcarchive`
(`CFBundleVersion=32`), `index-D-bNdLPf.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- Each Daily Bread tile now reads **name → workout type → bulleted Rx**
  (John: "John / AMRAP 20m / Rx lines"; Jericho: "Jericho / Traditional
  Strength / Rx lines"). The type kicker moved below the name.
- The owner curation form's App preview now shows the same order, and its
  leftover `group_type` badge and quarter line were removed so the preview
  matches the real screen copy.
- No backend, schema, migration or ADR vocabulary change; filters, retest
  history and "Start this workout" unchanged.

**What to test:** Workouts → The Exodus → Daily Bread; both tiles should read
name on top, type underneath, then one bullet per exercise Rx line.

---

## Build 1.0 (31) — 2026-12-31 (TestFlight)
Workout-type kicker on Daily Bread tiles.
ASC `ab6053a9-9336-4e4a-a4f4-ee5fe11b8184`, `Askeo-1.0-31.xcarchive`
(`CFBundleVersion=31`), `index-B3DEUmgY.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- Each Daily Bread tile now starts with a short **workout type** label above
  the name: **"AMRAP 20m"** for John, **"Traditional Strength"** for Jericho.
  Derived from the existing `definition` JSON (`hiit_format`,
  `time_limit_seconds`, `round_count`) and `group_type`, with `For Rounds · N`,
  Season and Benchmark fallbacks — no new column, entity or curation field.
- The owner curation form's App preview shows the same kicker.
- Bulleted Rx (one exercise per line) from build 29 remains; filters, retest
  history and "Start this workout" unchanged.

**What to test:** Workouts → The Exodus → Daily Bread; John should read
"AMRAP 20m / John / bulleted Rx", Jericho "Traditional Strength / Jericho /
bulleted Rx".

---

## Build 1.0 (29) — 2026-12-31 (TestFlight)
Bulleted Rx standards on Daily Bread tiles.
ASC `3483b68f-a9ad-49fd-b749-868266c9016e`, `Askeo-1.0-29.xcarchive`
(`CFBundleVersion=29`), `index-CXwEvsUO.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- The Rx standards on each Daily Bread tile are now **one bullet per exercise
  line** instead of one strung-together string. `rx_standards` is
  newline-separated in the curated data, so the tile splits it and drops blank
  lines; the workout name stays on top (ADR-064 refinement).
- The owner curation form's App preview renders the same bullets, so the
  preview matches the real screen copy.
- No backend, schema, migration or ADR vocabulary change; filters, retest
  history and "Start this workout" are unchanged.

**What to test:** Workouts → The Exodus → Daily Bread; each tile should show the
workout name then a bulleted list with one exercise Rx per line (Jericho: six
lifts plus the sprints).

---

## Build 1.0 (28) — 2026-12-31 (TestFlight)
Daily Bread tiles show only the name and Rx standards.
ASC `a782a765-01c6-4ff2-97fe-5632e140ff08`, `Askeo-1.0-28.xcarchive`
(`CFBundleVersion=28`), `index-D4GAHSgd.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- Under "Daily Bread", each workout tile now shows the workout name and its
  **Rx standards** only — the `group_type` badge and quarter line are gone
  (ADR-064 refinement). All workouts and the All / Places / Names / Seasons
  filter chips still work; tapping a tile still opens retest history and
  "Start this workout".
- Frontend-only; no backend, schema, migration or ADR vocabulary change.

**What to test:** Workouts → The Exodus → Daily Bread; each tile should read
just the workout name and its Rx text, with no group badge or quarter. Filters
and Start this workout still work.

---

## Build 1.0 (27) — 2026-12-31 (TestFlight)
"The Exodus" moves to the Workouts tab; Home benchmark tile removed; Daily Bread layout.
ASC `decba19f-2804-4dc8-84ca-8dddb376b37c`, `Askeo-1.0-27.xcarchive`
(`CFBundleVersion=27`), `index-DDQ3Fo_3.js`, external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External group.

- **Home:** the "Benchmarks" tile is gone ("just noise at this point"). The
  Home progress graph and leaderboards stay deferred future ideas.
- **Workouts tab:** a **"The Exodus"** card at the top is now the program entry
  and the place workouts are started (ADR-064, placement option A).
- **Inside the program screen:** kicker "The Exodus", heading **"Daily Bread"**,
  with all curated workout tiles below. All / Places / Names / Seasons filters
  remain; a later mode will show only the Daily Bread (ADR-063/064).
- Frontend-only: no backend, schema, migration or ADR vocabulary change;
  "Daily Bread" is a label for the workout of the day (John today, Jericho
  tomorrow), not a new entity. The 3-test `exodus-navigation-contract` gate is
  registered.

**What to test:** open Home — no Benchmarks tile. Go to Workouts — "The Exodus"
card at the top; tap it and confirm the title reads "Daily Bread" with John and
Jericho tiles below and working filters. Start Jericho from there and confirm
the live workout still auto-expands with 10-rep targets and no FOUNDATION
banner.

---

## Build 1.0 (25) — 2026-12-31 (TestFlight)
ADR-062 program-side double progression + the four live-workout follow-ups.
ASC `cd62438b-e524-44ab-984f-770d5a8b24cd`; archive
`Askeo-1.0-26.xcarchive` (`CFBundleVersion=26`, ASC version label 25),
`index-D6DA0JGk.js`, external `IN_BETA_TESTING`, beta review `APPROVED`,
`autoNotifyEnabled=true`, first in the Askeo External group.

- **Places now have their own progression logic:** a dedicated, non-rotating
  double progression model (+5 lb, tunable separately from `FoundationModel`),
  never `model_picker`, `BlockState` or a rotating phase (ADR-062). +5 lb needs
  all three gates on the last attempt of that exercise: every set hit the
  curated `per_set_data` reps (10 x 3 for Jericho), at least 7 calendar days
  since the last completed set, and clean form (`form_quality == 0`) on every
  set. History is exercise-global; weight never increases mid-session.
- **First exercise auto-expands** and the live workout shows **session and set
  targets** for Places, from the traditional-side surfaces routed to the new
  model. No more **45 lbs / 8 reps** defaults: Places no longer inherit the
  foundation no-history estimate. Place targets carry no `block_mode`, no
  phase vocabulary and `rest_seconds=0`.
- **FOUNDATION banner removed** from Place live workouts.
- **Attached content is now editable:** admin-only PATCH plus an edit mode in
  the owner curation form (verse / commentary / coach notes). The immutable
  standard never changes; John's coach notes prose is still owner-curated.
- `scripts/upload-testflight.sh` now matches the uploaded build by upload time
  rather than `CFBundleVersion`, so the right build reaches external testers.

**What to test:** open Jericho's live workout — the first exercise should be
expanded, targets should read 10 reps (no 45 lbs / 8 reps), no FOUNDATION
banner, no rest timer. Log three clean 10-rep sets with the same weight, wait 7
days, retest and expect +5 lb. For John, use the curation form's "Edit attached
content" to add coach notes, then check the Ready screen order.

---

## Build 1.0 (24) — 2026-12-31 (TestFlight)
Place strength template, Coach Notes, Ready-screen layout order, and time-only sprint standards.
ASC `3dc79625-9068-45fa-80ad-1656dfd1fc9d`, inferred bundle
`index-nTE_iysE.js` (see BUILD-NOTES.md), external `IN_BETA_TESTING`, beta
review `APPROVED`, `autoNotifyEnabled=true`, first in the Askeo External
group. Distributed 2026-12-31 by a **distribution-only** run: group-add +
`POST /betaAppReviewSubmissions`, no second binary upload.

**Correction (2026-12-31):** the earlier note called this "Build 1.0 (23)" with
ASC `fb8ab3fb-d349-48e1-805a-c22c3e048161`. That ASC id is an **older** build —
external testers on it saw a FOUNDATION block on the Place Ready screen instead
of the verse and commentary. `scripts/upload-testflight.sh` polled
`filter[version]=` with the archive's `CFBundleVersion` (23) and distributed
that older `VALID` build, while the freshly uploaded build registered in ASC as
version 24. Testers on 23 should now see an update to 24; build 24's curated
Ready screen is the one that was device-tested and reported good.

- Places now curate as a **traditional strength template** (ADR-056/057/058):
  a per-set weight/reps grid, no time cap, rounds or rest timer, and a
  "Last time — full picture" pre-workout summary carrying effort, form quality
  and all pre/post notes.
- **Coach Notes** — a personal touch that also explains what the benchmark
  measures — is curated per workout and shown on both Ready screens in the
  order Verse → Commentary → Coach Notes → Rx standards → history (ADR-060).
- Distance-based movements log Time + Distance with derived avg speed
  (ADR-059); sprint sets curate only a **Time** standard, with distance logged
  by the user (ADR-061).
- Backend: `coach_notes` column (Alembic `0008_coach_notes`), time-only
  `per_set_data`, and curation-validator relaxations. The production catalogue
  now has 2 workouts: John (id 1) and **Jericho** (id 2, place).

**What to test:** open Jericho from Places — the Ready screen should show verse,
commentary, Coach Notes, Rx standards, then the last-time history, in that
order. Start it and confirm 6 lifts × 3 sets of 10 with no clock or rest timer,
plus 3 × 1:00 sprints where you log the distance; avg speed should appear in
the next pre-workout summary.

---

## Build 1.0 (22) — 2026-12-30 (TestFlight)
Fix: short program-side distances no longer get converted to miles.
`Askeo-1.0-22.xcarchive`, ASC
`bc3b7921-b6c0-4fc1-a02f-84322e9dc395`, `index-BO0_Bg8k.js`, external
`IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true` in the
Askeo External group.

- John's `Farmers Walk 15m` was rendered with the imperial units helpers:
  `15 m → 0.0093 mi → "0.01 mi"`, and the distance input expected miles.
  Program-side distances are fixed prescriptions (ADR-041), so the HIIT
  result screen and live-workout tile now display and store **canonical
  meters** — label `Distance (m)`, placeholder `Meters`, no conversion on
  load, display or save. This matches the curation page, which already showed
  "Planned: 15 m per round".
- Shared units helpers and strength/cardio distance logging are untouched;
  the unit preference still applies there. Weight fields and volume scoring
  are unchanged.

**What to test:** open John's live workout and the result screen — the carry
should read `15 m` (or `15` in the Meters input), not `0.01 mi`, for both
imperial and metric users.

---

## Build 1.0 (21) — 2026-12-30 (TestFlight)
Fix: the required weight field now appears immediately on the result screen.
`Askeo-1.0-21.xcarchive`, ASC
`2fc97339-cb31-4122-ba8a-ebb210f30b63`, `index-BypEKQgk.js`, external
`IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true` in the
Askeo External group.

- In build 20 the ADR-055 weight input lived inside the per-round expansion,
  which only renders once a Rounds count is entered — so after tapping Complete
  the result screen showed only "Rounds" fields. Weight is now a **per-exercise
  "Weight used"** field shown beside Rounds from the start, with the hint
  "Weight is required · 0 = bodyweight / no added load".
- Its value is written onto every round row on save; the per-round rows now
  capture only reps (or distance). Scoring is unchanged: volume with 0 → 1 lb
  nominal, delta derived.
- The curation page's Result preview mirrors the two-column layout and its
  score note now says "N volume" for every program workout.

**What to test:** complete John and look at the Workout Summary — each exercise
should show Rounds and Weight used side by side with no typing required. Save
with a weight blank to see the block, then enter 0 on one exercise and a real
load on another and save.

---

## Build 1.0 (20) — 2026-12-30 (TestFlight)
Program-side score is now volume-based and weight is required. ADR-055.
`Askeo-1.0-20.xcarchive`, ASC
`3636bd68-604c-4764-9eb6-cb7b3b1736ab`, `index-p9z8nqxQ.js`, external
`IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true` in the
Askeo External group.

- **Required weight:** every round row on the HIIT result screen now has a
  weight field with unit-aware labels and conversion. Enter **0** for
  bodyweight / no added load; the backend scores that as a 1 lb nominal so it
  can never collide with a real load. Saving with any weight blank is blocked
  with "Enter a weight for every round (0 = bodyweight / no added load)".
- **Volume score:** one rule for all program workouts — Σ effective weight ×
  reps, or × distance (meters) for carries. A weight increase now moves the
  retest delta; delta stays derived from the score, never folded into it.
- **History:** the Last time recap labels 0-weight rows "bodyweight" instead
  of a fabricated lb figure, and formats real weights in the user's units
  instead of hardcoded lbs.
- **Settled design (not built here):** workout versions are separate curated
  rows (body-weight / geriatric) with the same verse and commentary, different
  exercises, per-version history and a profile flag selecting which one.
  Switching versions starts a new baseline with no history. The flag and
  version-aware selection are a later build; the version rows themselves are
  owner curation writes.

**What to test:** complete John, enter a weight for every round (try 0 on one
round and a real load on another), save, then start John again — the Last time
block should show bodyweight for the 0 row and the real weight for the loaded
row. Redo with a heavier weight and confirm the delta moves. Trying to save
with a blank weight should be blocked.

---

## Build 1.0 (19) — 2026-12-30 (TestFlight)
GIF tiles on the live HIIT workout page and a fix for the strength-phase
message appearing after a benchmark completion. `Askeo-1.0-19.xcarchive`, ASC
`8e10c439-34d5-4776-8f23-5c9b50495526`, `index-Qn7_zv1W.js`, external
`IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true` in the
Askeo External group.

- **GIF tile:** each HIIT exercise tile now shows the exercise gif beside its
  name (`ex.gif_url` through `resolveMediaUrl`, hiding on load error). The
  backend already populated `gif_url` from `ExerciseLibrary` in
  `list_template_exercises`, so no data change.
- **Phase-prompt fix:** finishing a program-side HIIT benchmark no longer shows
  the "Phase Complete / Phase Check-in" popup with the Foundation-phase prose.
  `GET /api/progression/advancement/check` gated only on the user-level
  `training_style`, so a strength/mixed-style user got the prompt on a HIIT
  session. It now takes `session_id` and resolves the session's actual template
  track via `_session_progression_enabled` (ADR-026/041); the frontend passes
  the session id and skips the check for `type=hiit`. Strength-track phase
  prompts are unchanged.

**What to test:** open Home → Benchmarks → John → "Start this workout" → Start
Workout. Confirm a gif appears beside each exercise name on the live workout
page. Mark John complete; you should go straight to the result screen with no
"Phase Complete" popup. Repeat on a strength-style account (e.g. your wife's)
that previously showed the Foundation message.

---

## Build 1.0 (18) — 2026-12-29 (TestFlight)
HIIT Ready screen now shows the workout's Rx standards and offers a warmup
before the session. `Askeo-1.0-18.xcarchive`, ASC
`269f7923-1ce1-457d-9cc3-563d8c35d320`, `index-la41nmy_.js`, external
`IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true` in the
Askeo External group.

- **Rx standards:** the Ready screen renders the curated `rx_standards` text
  (e.g. John's four movements with `Farmers Walk 15m`) in its own block above
  the Verse / Passage and Commentary. It was already on the benchmark schemas
  and the Benchmarks list card — this was a missing read site on the HIIT
  pre-workout module.
- **Start Warmup:** a "Start Warmup" button opens the shared `WarmupScreen`
  (dynamic warmup + stretches) and returns to the Ready screen on completion.
  Same flow the strength-track `PreWorkoutScreen` already uses; no new
  warmup data or endpoints.
- **Curation preview:** the Ready view on the curation page now mirrors both
  the Rx standards block and the Start Warmup button.

**What to test:** open Home → Benchmarks → John → "Start this workout". The
Ready screen should show Rx standards, Verse / Passage and Commentary, plus
both "Start Warmup" and "Start Workout". Tap Start Warmup, complete/skip the
warmup, and confirm you land back on Ready with Start Workout still available.

---

## Build 1.0 (17) — 2026-12-29 (TestFlight)
Fixes the intermittent `401 {"detail":"Invalid token"}` after Google sign-in.
`Askeo-1.0-17.xcarchive`, ASC `c294a268-22a8-4210-be47-a77e3916ed41`,
`index-DZI6hpP3.js`, external `IN_BETA_TESTING`, beta review `APPROVED`,
`autoNotifyEnabled=true` in the Askeo External group.

- **Backend:** one token per session. The old `users.token_hash` held a single
  token per user, so every login, Google login and `/auth/refresh` rotated it
  and invalidated other in-flight requests and devices. New `auth_tokens` table
  (Alembic `0007_auth_tokens`) backfills existing tokens; refresh rotates only
  the presented token, logout deletes only its own row.
- **Frontend:** restored `isAuthPath` to `path.startsWith("/auth/")` (a
  `91b6fda` regression had made it `/api/auth/`, which never matches), so auth
  401s fail cleanly instead of recursing into more rotations; refresh calls are
  deduped behind one in-flight promise.
- Also in this build since 1.0 (16): ADR-032 HIIT pre/post summary modules,
  the verse/passage + commentary split (ADR-053), and the 4-key focus-weight
  typing. These were backend/bundle changes with no prior TestFlight ship.
- **Catalogue:** John is the first curated workout (1 row). The curation tool's
  format reference, 4-class exercise filters and App preview are local tooling,
  not app UI.

**What to test:** open the app, sign in with Google, then close and reopen it a
few times. Login should stick without the 401 or a second login. Log in on the
web app (or the curation tool) while the phone is signed in — the phone session
should stay valid. Then check Home → Benchmarks shows John.

---

## Build 1.0 (16) — 2026-12-26 (TestFlight)
Curated benchmark workouts become real, doable HIIT workouts (ADR-030, option
B). `Askeo-1.0-16.xcarchive`, ASC `bda9b4a8-f60c-4c2f-b8fe-3e6c691b077d`,
`index-mhZcs7iw.js`, external `IN_BETA_TESTING`, beta review `APPROVED`.

- **"Start this workout"** on the Benchmarks screen instantiates a curated
  definition into that user's own HIIT template (fixed exercises, loads, reps,
  rounds, time cap), then hands off to the normal pre-workout flow. Idempotent
  per user; users never write to the owner-only `benchmark_workouts` catalogue.
- **Scaling picker** in PostWorkout for benchmark templates; saving a HIIT
  result writes a `BenchmarkResult` bound to the definition and the session,
  with the chosen scaling and a deterministic score (total logged reps).
  Re-saving is idempotent and unknown scaling options are rejected.
- `frontend/src/types.ts` now declares `benchmark_workout_id` on
  `WorkoutTemplate`/`WorkoutTemplateUpdate` (closes the propagation gap).
- **Catalogue still ships empty.** The workout-building session supplies the
  Places/Names, exercises and definitions; no names or loads are invented.
  No auto-prescription — HIIT progression is score-over-time.

**What to test:** until curation lands, the Benchmarks screen still shows the
empty state, so "Start this workout" can't be exercised yet. Once the first
definition is curated, start it, complete a HIIT session, pick a scaling, and
check the result appears in Benchmarks with a delta only against the same
scaling. Strength templates should be unchanged.

## Build 1.0 (15) — 2026-12-26 (TestFlight)
Benchmark taxonomy and retest model (ADR-027/028/029, two-track plan step 3).
`Askeo-1.0-15.xcarchive`, ASC `328c5f1d-e057-4afb-924e-0cb29e319035`,
`index-BCG1yjbd.js`, external `IN_BETA_TESTING`, beta review `APPROVED`.

- **Benchmarks screen** (Home → Benchmarks): group filters for Places / Names /
  Seasons, the owner-curated catalogue, retest history with the delta vs the
  previous attempt, and a log-result form with a scaling picker.
- **Backend:** global owner-curated `BenchmarkWorkout` table, per-user
  `BenchmarkResult`, `WorkoutTemplate.benchmark_workout_id` link, Alembic
  `0003_benchmark_taxonomy` + SQLite guard, admin-only curation endpoint,
  read catalogue, scaling-validated result logging, and a retest-history
  endpoint whose deltas never cross scaling options (ADR-029).
- **Catalogue ships empty on purpose.** Workout names, loads and definitions
  are curated in a separate workout-building session — the app does not invent
  them. Until then the Benchmarks screen shows the empty-state explainer.
- No auto-prescription: HIIT progression is score-over-time, not +5 lb advice.
  Steps 4-6, 8, 9 of the two-track plan remain unbuilt.

**What to test:** open Home → Benchmarks, confirm the empty state explains the
separate curation session, and that the four group filters work. Once a
definition is curated, log results under different scalings and check the
delta only compares the same scaling. Strength templates should be unchanged.

**Validated on device 2026-12-26:** user updated to build 1.0 (15) and
confirmed the Benchmarks screen is visible and "looks good". No issues
reported. Retest logging and scaling deltas are not yet exercisable because
the catalogue ships empty until the workout-building session.

## Build 1.0 (14) — 2026-12-26 (TestFlight)
Two-track progression foundation (ADR-026, option A), plan steps 1, 2 and 7.
`Askeo-1.0-14.xcarchive`, ASC `ddf6bb51-e680-4f8a-904d-6798b0e411b4`,
`index-BDmW2wPM.js`, external `IN_BETA_TESTING`, beta review `APPROVED`.

- **The split is by template.** `WorkoutTemplate.type` + `hiit_format` is the
  template track; `training_style` is a user-level setting (`strength` / `hiit`
  / `mixed`) that accompanies `coach_progression`. No new DB column or
  migration, and no equipment restriction in the exercise picker.
- **Strength surfaces are gated.** `GET /api/progression/track` returns the
  server-authoritative `progression_enabled` flag. `phase-status`,
  `advancement/check`, `end_session` phase anchoring, session targets and
  `progression/calculate` all read it, so HIIT sessions don't anchor the phase
  clock or trigger the phase prompt, and a hiit-only style sees no Home phase
  tile. `ExerciseEntryOut` now forwards `equipment`/`category`.
- **The app explains the two tracks.** Quick Setup opens with "How Askeo
  Progresses Your Training" (an intro section, no new question), the coach and
  Foundation prefaces were reworded, and Settings has a revisitable "How
  progression works" entry.
- **Not in this build:** HIIT benchmark retesting, the HIIT strength-day
  format, structured-routine builder, HIIT history/graph, per-exercise
  progression preferences, and the global HIIT library / HIIT of the Day
  (plan steps 3-6, 8, 9).

**What to test:** strength templates should look unchanged (phase tile, coach
targets, phase prompt). Quick Setup should show the new intro page first and
still ask only the five behavior-changing questions; "How progression works"
should be reachable in Settings. For a HIIT template (AMRAP / For Rounds), the
Ready screen should show no Foundation pill and ending the session should not
advance the phase clock. Report anything that reads as mixed vocabulary.

**Validated on device 2026-12-26:** user updated to build 1.0 (14), reported it
looks OK and confirmed the "How progression works" instructions are visible in
Settings. No issues reported. The HIIT-specific checks (no Foundation pill, no
phase-clock anchor) and the Quick Setup intro page are not yet explicitly
confirmed on device.

## Build 1.0 (13) — 2026-12-26 (TestFlight)
Verified re-baseline after the undocumented Xcode-side build 1.0 (12).
`Askeo-1.0-13.xcarchive`, ASC `24f32729-d5c3-4c0f-bba1-95ac97fc2919`,
`index-DKfCsjDZ.js` (confirmed inside the archive), external
`IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`.

- **No app code changed since 1.0 (11)**: the frontend bundle hash is identical
  (`index-DKfCsjDZ.js`). Changes in `2e1158e` are build tooling only —
  `scripts/upload-testflight.sh` now polls for `VALID`, adds the build to the
  external group, submits beta review, and refuses to exit 0 until
  `externalBuildState=IN_BETA_TESTING`; `CURRENT_PROJECT_VERSION` bumped to 13.
- **Why:** 1.0 (12) was uploaded from Xcode Organizer without the two
  distribution calls and has no local archive, so its contents could not be
  verified. The user chose to skip that forensics and ship a clean, documented
  build instead. 1.0 (12)'s contents remain unverified and are not asserted
  here.
- **What to test:** regression check only — Home phase-status tile, Home volume
  tile (this week / previous / average / total), and Quick Setup appearing once.

## Build 1.0 (12) — 2026-12-26 (TestFlight)
Follow-up build uploaded from Xcode Organizer and distributed to external
testers 2026-12-26. External `IN_BETA_TESTING`, beta review `APPROVED`,
`autoNotifyEnabled=true`. No local `Askeo-1.0-12.xcarchive`, so the bundled
`index-*.js` hash and the source delta are **unverified** — no change list is
asserted here. Git record: the last source commit before the 11:51 PST upload
was `5606382` (Home phase-status tile, build 11's feature); no `feat`/`fix`
commit occurred between build 11's code and build 12's upload. The Home volume
tile (this week / previous week / average / total) shipped in **1.0 (7)**
(`a812d2d`) and was polished in **1.0 (8)** (`2ea9323`), so it is present in 12
but is not 12's change. Confirm what changed in 12 on device before writing
test steps.

## Build 1.0 (11) — 2026-12-26 (TestFlight)
Home phase-status tile (ADR-025). `Askeo-1.0-11.xcarchive`,
`index-DKfCsjDZ.js`; external group `IN_BETA_TESTING`, beta review approved.

- New read-only `GET /api/progression/phase-status` returns block, phase,
  derived week, minimum weeks, next block, configured week-start day, anchored
  / last-week / pending flags, `earliest_transition` and the confirmed
  `phase_change_effective`. It writes nothing; `get_block_state` and the
  advancement paths remain the only writers.
- Home tile above the stats row shows the block name, "Week N of M", a progress
  bar, and a date line: "Complete your first workout to start the phase clock"
  before anchoring, "Earliest next phase: <weekday> <date>" normally,
  "Last week — <next> can start <date>", and "<next> starts <date>" once a
  change is pending.
- Typed `PhaseStatus` interface + `api.getPhaseStatus()`.
- Tests: 3 new backend phase-status tests and 2 frontend contract tests.

## Build 1.0 (10) — 2026-12-26 (TestFlight)
Configurable workout week + week-boundary phase changes (ADR-023, ADR-024).
`Askeo-1.0-10.xcarchive`, `index-CjNq_qNQ.js`; external group
`IN_BETA_TESTING`, beta review approved.

- **`workout_week_start` setting** (monday…sunday, default monday): new
  "Workout Week Starts" selector in Settings and a 5th Quick Setup question.
  Drives the volume tile's week grouping, phase-week derivation, and the
  phase-change boundary.
- **Phase anchor is the first completed workout** (ADR-024): Quick Setup and
  `GET /progression/block-state` no longer start the 6-week clock; the first
  ended session anchors `start_date` to that week's configured start day.
  No prompt before the first workout; `ensure_phase_anchor()` self-heals.
- **Last-week in-app prompt**: during the last week of a phase, the popup says
  "This week is your last week in the Foundation phase — Hypertrophy will
  start Monday <date>", with the two load variants from ADR-022. Choices
  (Yes / Not Now / +1 week / +2 weeks / Start Foundation over again) remain;
  "Yes" now *schedules* the change in a durable `pending_phase_change` setting
  instead of changing the phase immediately.
- **Week-boundary application**: `get_block_state`, `check_advancement` and
  `end_session` apply the pending change on the effective date, keep
  `block_mode`/`phase`/`week_number`/`start_date` in sync, and record a
  `week_boundary` transition. `volume_stats` reads `workout_week_start`.
- iOS notifications explicitly deferred; the prompt stays in-app.

**Tests:** `backend/tests/test_workout_week_and_phase_boundary.py` (7 tests) and
`frontend/tests/week-boundary-contract.test.mjs` (3 tests).

## Build 1.0 (9) — 2026-12-26 (TestFlight)
Post-workout notes are optional. `Askeo-1.0-9.xcarchive`,
`index-CkTn12qG.js`; external group `IN_BETA_TESTING`, beta review approved.

- "Great Session" no longer blocks you behind "Send to Coach": with no notes
  the button reads **Skip & view summary** and advances immediately.
- Added **Quick Tags** tiles (tired / good / sore / strong / off day) matching
  the pre-workout session summary; tags combine with typed notes into one
  optional feedback string. Empty feedback writes no coach messages.
- `frontend/tests/post-workout-notes-contract.test.mjs` wired into
  `test:units` (18 frontend unit tests now).

## Build 1.0 (8) — 2026-12-26 (TestFlight)
Volume tile polish. `Askeo-1.0-8.xcarchive`, `index-DAqmw3Y4.js`; external
group `IN_BETA_TESTING`, beta review approved.

- Removed the standalone "All-time volume" tile between Streak and Load; the
  stats row is now two tiles, and the lifetime total lives in the Volume card.
- Volume labels are now plain **lbs** (or **kg** for metric users) instead of
  `lbs·reps` / `kg·reps`, on the Home tile, the phase-transition popup's
  "Volume this week" row, and the backend "Congrats" message. Values are still
  weight × reps, converted once at the display boundary.
- Backend congrats message reads `units_preference` so metric users get a kg
  value with a kg label.
- Removed the now-unused `api.getTotalVolume()` helper and its Home state.

## Build 1.0 (7) — 2026-12-26 (TestFlight)
Home volume tile. `Askeo-1.0-7.xcarchive`, `index-DPFrGcrE.js`; external
group `IN_BETA_TESTING`, beta review approved.

- Wide "Volume" card below the Streak / All-time volume / Load stats row shows
  four values: **this week, previous week, average week, total**, plus a
  `±% vs last week` delta when there is a previous week to compare.
- Uses the `GET /api/stats/volume` endpoint shipped in build 1.0 (6)
  (Monday-start calendar weeks, warmups/seeds excluded, average over all logged
  weeks). Typed `VolumeStats` interface + `api.getVolumeStats()` helper.
- Volume is canonical lbs·reps and converted once at the display boundary via
  `toDisplayWeight`; labels are `lbs·reps` / `kg·reps`, with `k` compaction.
  The old lifetime "Total volume" tile is now "All-time volume" and no longer
  renders through `formatWeight` (which made it look like a giant weight).
- `frontend/tests/volume-tile-contract.test.mjs` wired into `test:units` (14
  frontend unit tests now).

## Build 1.0 (6) — 2026-12-26 (TestFlight)
Elapsed calendar weeks + user-controlled phase transition (ADR-021, ADR-022).
`Askeo-1.0-6.xcarchive`, `index-DIa9NlPQ.js`; external group
`IN_BETA_TESTING`, beta review approved.

### Progression (ADR-021)
- `weeks_in_phase(start_date)` derives the phase week from elapsed calendar
  time; rest counts. `GET /api/progression/block-state` returns (and caches)
  the derived week, so "Week N" on the Ready screen is truthful.
- `/api/progression/calculate` no longer changes the phase silently — it uses
  the derived week for prescriptions only. No more frozen `week_number = 1`.

### Phase transition prompt (ADR-022)
- `/api/progression/advancement/check` now prompts at the week threshold
  regardless of load. `coach_progression` OFF suppresses the prompt (manual
  phase selector in Settings). Response adds `load_met` and `weekly_volume`.
- Two coaching messages: a "Congrats" variant with Load Meter % and volume,
  and a low-activity variant that reminds why the lower-intensity phase matters.
  Popup shows Load Meter %, weeks, and volume, with choices Yes (advance),
  Not Now, +1 week, +2 weeks, and Start Foundation over again. Recurs at
  workout ends until Yes.
- `/api/progression/advancement/confirm` takes `action`: `advance`,
  `extend_1`, `extend_2`, `restart`. Extensions move `start_date` so the
  derived-week threshold is reached later; advance/restart keep phase,
  block_mode, week and `start_date` in sync and record a
  `user_confirmed_advance` transition.
- New `GET /api/stats/volume` returns this week / previous week / average /
  total volume (Monday-start calendar weeks, warmups/seeds excluded); feeds the
  prompt and the future Home volume tile.

### Also
- "Take Survey" in Profile is hidden once `survey_state` is done/skipped.

### Tests
- `backend/tests/test_phase_weeks_and_prompt.py` (9 tests): week derivation,
  derived week in block state, both message variants, pre-threshold,
  coach-OFF suppression, advance/restart, extensions postponing the prompt,
  volume stats endpoint.
- `frontend/tests/phase-prompt-contract.test.mjs` wired into `test:units`.

## Build 1.0 (5) — 2026-12-25 (TestFlight)
First-run Quick Setup and the Foundation effort gate (ADR-019, ADR-020).
Frontend bundle `index-D-NQtIJH.js`; backend deployed at `78009d1`
(version-info commit `46ff6cd`); ASC build
`e76ee626-97d1-4691-bac0-cee01df718d5`, added to the external TestFlight group
and submitted to beta review (`IN_BETA_TESTING`, `betaReviewState=APPROVED`).

### Onboarding (ADR-019)
- Replaced the 22-question questionnaire with a 4-question Quick Setup:
  units, coach-controlled phase advancement, gym/equipment preset, and an
  informative choice to start in the Foundation phase (explains double
  progression, lower intensity, and the effort-8 hold).
- Forced once on first login, gated by a durable server-side `survey_state`
  `AppSetting`; "Skip for now" and "Cancel" record `skipped`, "Take Survey"
  in Profile allows retakes. No more device-local `askeo_questionnaire_done`
  flag, and `CustomWorkoutBuilderScreen` no longer deletes it.
- Quick Setup writes real settings (`units_preference`, `coach_progression`,
  `equipment_enabled`) using the 17 singular `EQUIPMENT_CATEGORIES` keys via
  full-gym / home-gym / bodyweight-only presets — previously plural keys meant
  most equipment boxes were never selected.
- Fixed the block-state POST (was a doubled `/api/api/...` URL); the starting
  phase is now the user's explicit choice sent as descriptive phase strings.

### First-impression fixes (BUGS.md, Natalie's 2026-12-12 testing)
- No "switch from linear to linear" coach banner on an empty account:
  `evaluate_phase_effectiveness()` returns `should_switch=False` with no history.
- Kilograms button clickable in Settings → Units: `save()` now clears `saving`
  in `finally` and updates local settings state on success.
- Questionnaire no longer re-triggers on app reopen.

### Progression (ADR-020)
- Foundation is now meaningfully gentler than ordinary double progression:
  `FOUNDATION_MAX_EFFORT_FOR_INCREASE = 7`. If any set in the most recent
  session was logged at effort 8-10, the weight is held even at the 10-rep
  cap. ADR-018's canonical effort bands and all other models unchanged.

### Tests
- Backend: `test_foundation_effort_gate.py` (8 tests) — effort 8/9/10 block,
  effort 7 permits, older-session sets ignored, missing effort neutral,
  no-history coach recommendation guard.
- Frontend: `tests/quick-setup-contract.test.mjs` wired into `test:units` —
  4-question config, informative Foundation copy, equipment preset keys match
  `SettingsScreen` categories, settings/gate writes present, no doubled API
  prefix or legacy localStorage flag.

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
