# Release-day vision — Askeo

Date: 2026-12-28
Purpose: the product picture for what ships on release day. Design reference,
not the ordered build plan (that is `TODO.md` and
`docs/two-track-progression-plan.md`) and not the decision log
(`memory/decisions.md`). Decisions live in ADR-026 through ADR-045; the
canonical backlog is `FEATURE-REQUESTS.md`.

## One app, three capabilities, two tiers

The app is a workout tool with a **freestyle side** (users build their own
workouts) and a **program side** (owner-curated workouts for users who want
something to follow). Both coexist; neither replaces the other.

### Freestyle: traditional progression side

- User builds `type="strength"` templates (`TemplateEditorScreen` /
  `CustomWorkoutBuilderScreen` with `ExerciseEntry` rows and custom
  exercises).
- `model_picker`, `BLOCK_REP_TARGETS` and `BlockState` phases drive
  prescriptions; the coach guides the user through the progression models.
- Gated by `backend/track.py`'s `strength_progression_enabled` and
  `_progression_enabled` (ADR-026).

### Freestyle: HIIT templates

- User builds `type="hiit"` templates (`hiit_format` amrap/for_rounds, time
  cap, round count).
- **No progression model** on this side (ADR-026, ADR-044).
- History is tracked via `amrap_result` JSON on `WorkoutSession`, rendered by
  `HistoryScreen`, so the user can see their own progress.

### Program side: Names / Places / Seasons

Owner-curated, standardized benchmarks whose **standard never changes** once
a workout is named; only `BenchmarkResult` rows vary (ADR-041). For users who
want a program to follow rather than build their own.

- **Names** = repeatable HIIT measuring stick (e.g. John). Score: total
  logged reps; retest deltas within the same scaling.
- **Places** = repeatable traditional strength measuring stick (e.g. Jericho
  7×7 bench/deadlift/back squat; Nineveh upper-body day). Score: total volume
  Σ weight × reps over sets (ADR-040), instantiated as `type="strength"`
  templates with fixed prescriptions.
- **Season** = quarterly midterm tying a Name and a Place together into one
  HIIT/Traditional workout, bound to `quarter`, intentionally tougher
  (ADR-037/038).
- Every workout carries **significance** — a summary, verse, or passage about
  that person or place — as attached content, not part of the standard
  (ADR-034/041).
- Each attempt captures actual weights/reps/time, atmosphere/feel/injury text
  and quick tags; the **pre-workout summary shows the last time** and the user
  chooses their own weights from there. No progression suggestion (ADR-036/044).
- Rotation: **3 benchmark workouts + a skill day per week**, 2:1 Name/Place
  emphasis alternating weekly; skill day is optional rest or ADR-031 practice
  (ADR-038). Target cycle ~24–30 workouts, identified first, built in phases
  toward 30–40 (ADR-039). Whole-body balance is a week-level curation concern:
  workouts carry weighted `upper` / `lower` / `cardio` / `core` focus
  percentages targeting a 30/30/30/10 catalogue ratio (ADR-048/049/052),
  while each exercise has one library-derived classification (ADR-051).
  The weekly rotation threshold and algorithm are deferred (ADR-052).
- Users never write to the catalogue: `POST /api/benchmark-workouts` is
  admin-only, `GET` is a read-only catalogue, `instantiate` gives each user
  their own doable template (ADR-027/030).

### Free and Pro (ADR-045)

- **Free:** workout logging, History tab, freestyle template building
  (traditional strength + HIIT with custom exercises). No progression model,
  no pre-workout/last-time summary, no program workouts.
- **Pro unlocks everything:** the `model_picker` progression model and
  coach/phase surfaces; the pre-workout last-time summary (ADR-036 capture +
  ADR-032 HIIT pre/post modules and the `SetLog` recap for `type="strength"`
  Places); **MCP server access when built** (deferred, ADR-017); and the
  **program workouts** (curated catalogue, instantiation, retest deltas and
  significance).
- Gating must be **server-authoritative**: one entitlement seam
  (`_is_pro`/`requires_pro`) used by the `track.py` flag chain,
  catalogue/instantiate/result endpoints and MCP token issuance; UI hides Pro
  surfaces but never enforces them.
- **Payment mechanics are deferred** (2026-12-28): no purchase code, tier
  column or receipt validation now. The seam can default to allowing
  everything internally so feature work isn't blocked, then be wired to a
  real entitlement later.

## Explicitly not in day-one scope

- Purchase/receipt integration (App Store vs Stripe), entitlement schema and
  TestFlight grandfathering — deferred.
- MCP server (deferred; canonical item in `FEATURE-REQUESTS.md` →
  "AI / Integrations").
- Curated workout **content**: the catalogue ships empty (0 rows) by design;
  the owner identifies Names/Places, loads, movements and verses in a
  curation session. No names or loads are invented by the agent.
- Two-track plan steps 5, 6, 8, 9 (structured routine builder, HIIT
  history/graph/Load, user progression preferences, global HIIT library /
  rotation) are unbuilt; whether each is in v1 is a scope decision tracked in
  `TODO.md`.
- ADR-031 skill-session format and ADR-032 HIIT pre/post summary modules are
  settled but unbuilt and are part of the Pro pre-workout experience.

## Nuances that must survive the build

- The immutable standard is the **definition** (`name`, `definition`,
  `rx_standards`, `scaling_options`, `group_type`). ADR-046 phases this:
  editable during the build, **locked at paid release**; results, per-attempt
  weights, notes, tags and significance content can vary or be corrected
  (significance is attached content, not part of the standard).
  Adding the significance column is a normal additive migration that changes
  no workout's standard (built 2026-12-28 as Alembic
  `0004_program_foundation`). The backend foundation slice, the ADR-032
  pre/post summary modules and the ADR-049/052 focus-weight slice are built;
  the ADR-031 skill format and the deferred rotation algorithm are still
  unbuilt, production Postgres needs the next deploy for the columns, and a
  fresh iOS bundle must be synced for device testing.
- `PreWorkoutScreen` and the Home progress graph read `SetLog` only, so
  user-built HIIT history shows what was logged but has no Ready-screen recap,
  Home graph or comparable retest delta until step 6 / ADR-032 modules land.
- "The bible" is the user's naming-standard source, not an importable dataset
  (ADR-027).
- Weekly whole-body balance, significance field shape/tag vocabulary and where
  curation validation lives are secondary open questions in the canonical
  backlog entry; none changes a named workout's standard.
