# Feature Requests

Purpose: requested features and their status. Use BUGS.md for active defects.

Last updated: 2026-12-30

## AI / Integrations

### MCP server for bring-your-own AI (under discussion)

**Idea:** skip building a bundled AI chat UI in the apps; expose an MCP
server per product so the user's own AI (Claude, Grok, a local model, …)
connects as the client. No in-app AI tab for the meal planner; Askeo
Askeo Fitness had `AiTrainerScreen` + `/api/coach/chat`,
`/api/ai-coach/conversations`, and `/api/admin/coach-costs`; **ADR-016/017
removed that tab and the whole bundled-AI surface (shipped 2026-12-24 in
build 1.0 (4))**, so MCP replaces it rather than sitting alongside it. Consistent with ADR-010 (AI is a pure interface layer; the
backend stays deterministic and owns generation).

**Sketch:**
- Remote MCP over Streamable HTTP at `/mcp` on each existing Fly app
  (`askeo.fit`, `mealplanner.askeo.fit`), official Python `mcp` SDK /
  FastMCP mounted alongside FastAPI — no new database or LLM billing.
- Auth is the crux: start with a per-user, revocable, scope-limited
  personal access token issued in Settings ("Connect your AI"), passed as
  `Authorization: Bearer`; reuse `get_current_user_dep` so every tool call
  is stamped with `user_id`. Add OAuth 2.1 + PKCE / dynamic client
  registration later if a client requires it.
- Tools are thin, task-shaped wrappers over existing endpoints, not a 1:1
  mirror: e.g. `get_workout_history`, `get_session_detail`,
  `get_progression_state`, `list_exercises`, `create_template` for Askeo;
  `list_recipes`, `get_recipe_nutrition`, `get_meal_plan`,
  `get_shopping_list`, `apply_tag` for the meal planner.
- Read-only tools first; writes explicit and typed, with a per-token audit
  log, rate limits, and no destructive bulk tools.

**Example requests:** "how have I been progressing?", "what kind of routine
should I do for X?", "build me a routine", "modify a routine". Tool mapping:
`get_progression_state` (block mode, week, load%) +
`get_workout_history` / `get_exercise_progress` (backend-computed trends,
the AI narrates them) for the first question; `list_exercises`,
`get_profile`, `list_templates`, `get_progression_state` for advice; and
`create_template` / `update_template` for building or modifying a routine.
Consistent with ADR-010: the AI chooses structure and explains, while the
backend's deterministic generator and template endpoints do the actual
work — no second generator behind MCP.

**Open questions:** OAuth vs token first; one server per app vs a shared
gateway; how far write tools go. **Decided (ADR-017):** the entire bundled
LLM-backed AI surface is removed — endpoints, models, secrets, and UI — so
MCP is the only AI path. Removal inventory in `memory/decisions.md`.

**Status:** Build 1.0 (4) approved and shipped, so the implementation gate
is lifted; the bundled-AI removal (ADR-016 + ADR-017) is complete and confirmed
on device. **MCP is deferred by the user.** It remains
under discussion — open questions: OAuth vs token first, one server per app vs
a shared gateway, how far write tools go. Scope caution: session targets, the
FOUNDATION pill, `get_coach_state`, and `coaching_message` are deterministic
progression features and stay.

### Google Cloud console access for Hermes (agent tooling, 2026-12-25)

**Problem:** the agent cannot inspect Google Cloud project state without a GUI
handoff. On 2026-12-25 a `403: access_denied` on the meal planner's calendar
connect had to be diagnosed from docs because the consent screen's publishing
status and Test users list weren't queryable from the repo or any installed CLI.

**Goal:** read-only access to OAuth consent screen publish state, test users,
branding / home page / privacy-policy URLs, client IDs and redirect URIs,
enabled APIs and verification state — for both this project (client
`257512152576-…`) and `meal-prep-organizer` (client `816795621114-…`).

**Constraint (verified 2026-12-25):** Google exposes **no API and no `gcloud`
command** for the OAuth consent screen; it is Console-web-UI only. `gcloud`
covers projects/IAM/enabling APIs. So the realistic setup is authenticated
Console automation (Playwright / browser tool with the user's signed-in Google
session, or a CLI such as `google-oauth-cli`), not a service-account key.
Testing mode is also capped at 100 test users for the project's lifetime.

**Status:** backlog, under discussion, no setup started. Canonical item is in
`meal-prep-organizer/FEATURE-REQUESTS.md` ("Google Cloud console access for
Hermes") with its `TODO.md` pointer; this entry mirrors it for Askeo Fitness.

## Monetization / paid tiers

### Feature gating by paid tier (under discussion, 2026-12-28)

**Idea (user):** a free app with **no progression model** and **no pre-workout
summary** of last time; History tab still shows what was logged, so progress
is visible but less convenient. A paid tier unlocks the **progression model**
and the **pre-workout summary**, possibly **MCP server access**. Another tier,
maybe separate from the freestyle side, unlocks the **program workouts**.

**Grounded inventory (verified 2026-12-28):**
- `User` (`backend/models.py`) has only `role` (user/admin) — **no tier,
  subscription, or entitlement column**. No StoreKit/receipt/entitlement code
  in the repo; `README.md` lists "[ ] Stripe subscriptions" as future work.
  Tier gating needs a new column + Alembic revision + SQLite `cols()` guard
  and server-side entitlement/receipt validation, not just hidden UI.
- The progression model already has **one server-authoritative lever**:
  `backend/track.py` `strength_progression_enabled(style, track)` →
  `_progression_enabled` / `_session_progression_enabled` gating
  `calculate_progression`, `_do_session_targets`, `check_advancement`,
  `phase_status`, `end_session` phase anchoring, and the Home phase tile,
  exposed read-only by `GET /api/progression/track`. A tier check belongs
  there.
- Pre-workout recap today: `PreWorkoutScreen` builds it from
  `api.getSessionSetLogs(last.id)` and `GET /api/exercise-names/last-session`
  (`SetLog` only). The program-side last-time summary (ADR-036 capture +
  ADR-032 HIIT pre-workout module) is **settled but unbuilt**, so gating it
  means building it gated from the start rather than taking a shipped feature
  away from free users.
- History tab stays free: `HistoryScreen` renders `amrap_result` and set logs.
- MCP: cross-reference "MCP server for bring-your-own AI" above (deferred,
  with its own revocable scope-limited PAT auth sketch via
  `get_current_user_dep`). Entitlement check on token issuance/tool calls;
  no second MCP entry.
- Program side: `GET /api/benchmark-workouts` is a read-only authenticated
  catalogue (401 unauthenticated), `POST /api/benchmark-workouts` is
  admin-only, `POST /api/benchmark-workouts/{id}/instantiate` and
  `BenchmarkResult` endpoints are per-user. Gating needs server-side checks
  on these endpoints; hiding the Benchmarks screen alone is bypassable.
- Shipping context: TestFlight 1.0 (16) is IN_BETA_TESTING; ASC creds are in
  LastPass, but no purchase/entitlement code exists yet.

**Settled 2026-12-28 (ADR-045, option A):** **two tiers, Free and Pro** —
no third tier, no separate program tier, no per-feature add-ons. **Free** =
logging, History tab, and freestyle template building (traditional strength
and HIIT with custom exercises); no progression model, no pre-workout /
last-time summary. **Pro unlocks everything**: the `model_picker` progression
model and coach/phase surfaces, the pre-workout last-time summary (ADR-036
capture + ADR-032 HIIT module plus the `SetLog` recap for `type="strength"`
Places), **MCP access when built**, and the **program workouts** (curated
Names/Places/Seasons catalogue, instantiation, `BenchmarkResult` retest
deltas and significance). Some users will use the program, some the
freestyle side. Gating must be **server-authoritative** — the `track.py`
progression flag chain, catalogue/instantiate/result endpoints, and MCP
token issuance/tool calls all check the entitlement;
`GET /api/progression/track` should be able to report it.

**Deferred 2026-12-28 (user):** how payment actually works is **not to be
decided now** — "we can discuss that part later. Not really relevant at this
point. We have a lot of work to do." The tier idea was raised so the build
includes **the right separation to add payment later**. Build constraint:
one server-authoritative entitlement seam (e.g. a single `_is_pro(user)` /
`requires_pro` check) used by the `track.py` progression flag chain, the
catalogue/instantiate/result endpoints, and MCP token issuance/tool calls;
UI hides Pro surfaces but never enforces them; `GET /api/progression/track`
reports `progression_enabled` and can later report the tier. With no purchase
code yet, that seam can default to allowing everything internally so feature
work isn't blocked, then be wired to a real entitlement later. No payment
integration, tier column, or receipt validation is in scope now.
**Implemented 2026-12-28:** the seam exists as `_is_pro` / `requires_pro` in
`backend/main.py`, used by the progression flag chain,
catalogue/instantiate/result endpoints, and reported as `pro` on
`GET /api/progression/track`; it defaults to allow-everything.

**Open questions (deferred, not blocking):** entitlement representation and
receipt validation (App Store vs Stripe; `User.role` only today, README lists
"[ ] Stripe subscriptions" as future work); whether
`GET /api/progression/track` reports tier alongside `progression_enabled`;
grandfathering/TestFlight testers (build 1.0 (16) is IN_BETA_TESTING, ASC
creds in LastPass); how the free tier's strength-side coach/phase vocabulary
is suppressed; and web-app purchase path (askeo.fit is also live on the web).

**Status:** tier structure settled 2026-12-28 (ADR-045); **payment mechanics
deferred 2026-12-28** — build only the server-authoritative entitlement seam,
no purchase code or entitlement schema yet. One canonical item here; MCP
cross-reference only.

## Onboarding / First impression

### Survey entry point and first-login gate (implemented 2026-12-25, ADR-019 / build 1.0 (5))

**Problem (user):** the questionnaire appears "random and annoying" on first
setup (observed on Natalie's app). First impression matters. Either force it
once on first login, or add a "Take Survey" button in Profile plus a login
pop-up telling the user to complete it there.

**Live behavior (verified 2026-12-25):**
- `App.tsx:176` shows the questionnaire when `GET /api/profile/fitness` returns
  `{}` AND `localStorage["askeo_questionnaire_done"]` is unset.
- The flag is set only in `App.tsx` `onComplete` after successful completion.
  `QuestionnaireScreen` `onBack` goes to home without setting it, so backing
  out re-triggers on the next open (BUGS.md Natalie #2).
- `CustomWorkoutBuilderScreen.tsx:366` **removes** the flag on a successful
  workout save — an unrelated action re-arms the questionnaire. This is the
  "random" part beyond the re-trigger bug.
- `GET /api/profile/fitness` returns `user.fitness_profile or {}`; the
  questionnaire writes that same server-side profile, so the server already
  has a durable completion signal. The gate currently ignores it in favor of
  localStorage.
- `viewToTab.questionnaire = null` and `profile = null` (full-screen views, no
  tab bar). `ProfileScreen` is reachable from Settings and has an editable
  goals section; it is the natural home for a "Take Survey" control.
- Related active bugs: BUGS.md Natalie #1 ("switch from linear to linear"
  banner on empty account) and #3 (kilograms not clickable in Units).

**Survey value audit (verified 2026-12-25):** 22 questions across 6 sections
(`frontend/src/config/questionnaire.ts`). On submit, `QuestionnaireScreen`
saves `PUT /api/profile/fitness`, plus two settings and one block-state call:
- **Actually changes behavior:** `units_preference` → `/api/settings` (drives
  `utils/units.ts` everywhere); `equipment` → `/api/settings/equipment_enabled`
  + localStorage (filters exercises in `TemplateEditorScreen` and
  `CustomWorkoutBuilderScreen`).
- **Silently dropped:** `FitnessProfileIn` uses `extra="ignore"`, so
  `cardio_session_minutes`, `cardio_distance_goal`, `build_mode` are discarded
  on save; they never appear outside `QuestionnaireScreen`.
- **Stored but unread by the app:** everything else in `fitness_profile`.
  `App.tsx:175` only checks whether it is empty; `ProfileScreen` reads `goal`
  for display. The `normalize_questionnaire` → `generate_workout` →
  `/api/trainer/generate` pipeline is intact on the backend, but
  `api.generateTrainer` has **zero call sites** after the ADR-016/017 AI
  removal, so no tailored plan is ever generated from the answers.
- **Broken side effect:** the experience-based block-state POST uses
  `${getApiBase()}/api/progression/block-state`; `getApiBase()` already ends in
  `/api`, so the URL is `/api/api/progression/block-state` (404, swallowed by a
  non-fatal try/catch). Beginner → Foundation / else → Hypertrophy never lands.
- **Key mismatches in the dormant generation path:** `intake.py` reads
  `height`/`weight` while the form keys are `height_cm`/`weight_kg`;
  `cardio_type` is a multi-select joined with ", " but the normalizer takes the
  first comma token.

Net: the survey currently buys two real settings and a stored JSON blob,
while costing a 22-question first impression. That is the technical reason the
"random and annoying" complaint matters.

**Proposed short survey (user, under discussion 2026-12-25):** keep only the
questions that change behavior — (1) units of measurement, (2) whether to use
the coach progression system, (3) gym access + equipment types so the app can
pre-select the equipment boxes in Settings. Grounding for each:
- (1) `units_preference` is a real setting and already has a Settings toggle
  (BUGS.md Natalie #3: kg not clickable). The survey question is a first-run
  shortcut to an existing control.
- (2) `coach_progression` is a boolean setting, default ON ("Coach
  Controlled"). Nuance: it gates **auto-advance of the block/phase**
  (`main.py:2730` `can_advance_phase` + 21-day load check), not the model
  picker. `model_picker` is always called by the session-targets endpoints and
  delegates to the model class for the current `block_mode`; `advance_block`
  rotates `BLOCK_SEQUENCE`. When OFF, Settings shows a manual phase selector.
  `BlockState` defaults to `foundation` / `foundation_1` when none exists.
- (3) **Currently broken.** `QuestionnaireScreen` writes its own plural keys
  (`dumbbells`, `machines`, `resistance_bands`, `kettlebells`) straight into
  `equipment_enabled`; `SettingsScreen.EQUIPMENT_CATEGORIES` uses singular
  keys (`dumbbell`, `machine`, `resistance_band`, `kettlebell`) and 18
  categories total. Only `barbell`, `cable`, `bodyweight` match, so most boxes
  are never selected. Needs an explicit mapping; a "gym access" answer could
  map to a preset category set (full gym / home gym / bodyweight only).
- **`experience` becomes question 4, reframed to inform (user, 2026-12-25):**
  explain that there is a **Foundation phase** — double progression with lower
  intensity to prepare the body — and let the user choose whether to start
  there, rather than asking them to self-rate. Grounding in
  `backend/progression.py`: `FoundationModel` is 8-10 reps, +5 lb only after
  hitting 10 with good form, RPE 4-6 / target effort 6, "no max effort", form /
  slow eccentrics / connective tissue / motor-learning focus, and
  `PHASE_ADVANCEMENT_THRESHOLDS["foundation_1"] = 6` weeks. **Nuance:** the
  model-picker section states all blocks use double progression with their own
  rep ranges and increments, so double progression is not unique to Foundation;
  the informative part is the lower intensity and preparatory purpose. Existing
  user-facing copy already says this (`get_phase_description_for_ready_screen`,
  `FoundationModel.coaching_message`), so the question can reuse that voice.
  `is_reentry_to_foundation` also returns people after a break with a 15%
  weight reduction, so "prepare the body" fits returners too. The current
  `beginner` → Foundation / else → Hypertrophy mapping should become an
  explicit choice to start in Foundation.
- **Also:** `goal` is the only `fitness_profile` field with a visible consumer
  (`ProfileScreen` goals editor) and stays editable there. `days_per_week`,
  `minutes_per_session`, `focus`, `limitations` and the cardio block are
  consumed only by the dormant generation path. BUGS.md #1 (empty-account
  "switch from linear to linear" banner) is a separate first-impression bug to
  fix regardless.

Framing: all three proposed answers already have Settings equivalents, so a
short survey is a first-run shortcut into Settings, not data acquisition.
That makes a forced 4-question first-login screen reasonable (ADR-019).

**Settled (2026-12-25, ADR-019):** entry model is a forced-once 4-question
Quick Setup with a server-side `AppSetting` gate, skippable, with "Take Survey"
in Profile for retakes; `experience` is question 4 framed as an informative
Foundation-phase choice; equipment answers map to preset sets of the 18
singular `EQUIPMENT_CATEGORIES` keys (full gym / home gym / bodyweight only).
Foundation effort gate is ADR-020. Remaining open: exact wording of the
Foundation option and whether it is a "start in Foundation?" choice; exact
category list for each equipment preset.

**Status:** implemented 2026-12-25 as step 1 of the ordered plan (ADR-019,
ADR-020); shipped in TestFlight build 1.0 (5). "Take Survey" is now hidden once
`survey_state` is `done`/`skipped` (build 1.0 (6)); retesting is via Settings or
a targeted `survey_state` reset. Awaiting the user's on-device test; open only
for adjustments after testing.

### Onboarding explainer for the two tracks (implemented 2026-12-26, plan step 7 / build 1.0 (14))

**Idea:** explain in-app (maybe during Quick Setup) that the app is a
progression tool, not just a workout logger, and teach which template to use
and how — so a kettlebell/CrossFit-style user knows to build a structured HIIT
routine with benchmark retesting, while a traditional lifter uses a Strength
template with block periodization. This follows the settled two-track
direction (see Progression → "Modality-aware progression / kettlebell users").

**What ships today (verified 2026-12-26):** `questionnaireSections` has 5
sections (units, coach, equipment, week, foundation); `QuestionnaireScreen`
renders `section.preface`, `question.preface` and option `description` text, so
explanatory prose already has a delivery mechanism with no new screen. ADR-019
keeps Quick Setup forced-once with a server-side `survey_state` gate; "Take
Survey" is hidden once done (build 1.0 (6)), so anything shown only there is
one-shot and not revisitable. `HomeScreen`'s hero says "Track progress at a
glance. Add widgets below." — an existing surface for a one-line explanation.

**Open questions:** explainer as a new Quick Setup section vs rewording the
existing `coach` / `foundation` prefaces vs a separate help/About screen
reachable from Settings; how to keep it short (ADR-019 cut the survey to
behavior-changing questions); what to say about HIIT strength days and the
benchmark-retest model; and how to make it revisitable after Quick Setup.
**Closed 2026-12-26 (ADR-026):** the track is stored at template level in
`WorkoutTemplate.type` + `hiit_format`, with a user-level `training_style`
`AppSetting` accompanying `coach_progression`. No new question in Quick Setup
(settled option A).

**Settled (user, 2026-12-26, option A):** no new question — a short "How Askeo
progresses your training" intro section in Quick Setup (two-track explanation,
structured HIIT routines, benchmark retests vs Strength phases), reworded
`coach` / `foundation` prefaces to match, and a "How progression works" entry
in Settings so it stays revisitable. No code until the implementation hold is
lifted.

**Status:** implemented 2026-12-26 (plan step 7, ADR-026 option A) — Quick
Setup intro section with no new question, reworded prefaces, Settings "How
progression works" entry. Validated on device on build 1.0 (14), 2026-12-26
(looks OK, Settings explainer visible); build 1.0 (15) also validated on device 2026-12-26 (Benchmarks visible, looks good); build 1.0 (16) test pending.

## Progression

### Derive phase week from elapsed calendar weeks (implemented, ADR-021/022)

**Problem:** `block_state.week_number` has no producer, so the 6-week
Foundation → Hypertrophy auto-advance gate never fires. Verified in production:
337 set logs over 12 distinct training weeks, zero `auto_advance` transitions,
`week_number = 1` throughout.

**Decided (ADR-021):** derive `weeks_in_phase` from `block_state.start_date`
(elapsed calendar weeks; rest counts), feed `can_advance_phase()`, return the
derived week from `GET /api/progression/block-state`, reset `start_date` on
auto-advance. Keep `compute_load(window_days=21)` and
`BLOCK_ADVANCEMENT_THRESHOLDS` (foundation 60%, … peak 80%) unchanged.

**Settled (ADR-022, 2026-12-26): escape valve is a user-controlled phase
transition prompt, not an automatic cap. At the derived week threshold, show
the advancement popup with a "load met" vs "load not met" message, and choices
Yes / No (Not now) / +1 week / +2 weeks / Start Foundation over again. Popup
recurs until Yes; extensions postpone it. Requires a new extend/restart action
on the backend and the volume stat from the Home volume tile item.**

**Also unbuilt but grounded (2026-12-26):** the popup infrastructure already
exists — `GET /api/progression/advancement/check` computes
`ready = (current_week >= min_weeks) AND (load_pct >= load_threshold)`;
`POST /api/progression/advancement/confirm` advances and resets `start_date`;
`ActiveWorkoutScreen.checkAdvancement()` shows the "Block Advancement" popup at
workout end with Load Meter %, weeks completed, "Not Now" and "Continue to X".
It only fires when both gates pass and uses the stale `week_number`, so today
it never appears. This is mostly a wiring change plus the new branches/options,
not a new popup component.

**Conflict resolved (user, 2026-12-26):** auto-advance is not a separate
phase-change path. Reaching the threshold only triggers the prompt; the user
has the final say. Disable the silent auto-advance in
`/api/progression/calculate`; `coach_progression` ON/OFF governs whether the
threshold check (and thus the prompt) is offered. ADR-022 updated accordingly.

**Status:** implemented 2026-12-26 (ADR-021 + ADR-022), shipped in TestFlight
build 1.0 (6); on-device test pending.

### Phase changes wait for the start of the training week (implemented 2026-12-26, ADR-023/024 / build 1.0 (10))

**Idea:** a phase must never switch midweek. If the user's workout week is
Monday–Friday, finishing the 6-week threshold on a Wednesday should show the
prompt but not change the phase until the following Monday, so the current week
finishes in the old phase and the new one starts on day 1 of the next week.
The user's reason: people like consistency.

**What ships today (ADR-022):** the prompt is shown at the derived week
threshold via `/api/progression/advancement/check` on workout end; picking
"Yes" calls `/api/progression/advancement/confirm`, which advances
`block_mode` + `phase`, sets `week_number=1` and `start_date=now()`
immediately. There is no week-boundary concept in `BlockState`; the week is
derived as `(now − start_date).days // 7 + 1` (ADR-021) and `volume_stats`
groups by Monday-start calendar weeks. No code reads a "training week" setting.

**What's missing:** a definition of the user's training week (fixed Mon–Fri vs
a configurable start day / days trained), a "pending phase change" state that
survives app restarts, and a Monday-boundary application point (on workout end,
on app open, or via the prescription endpoint). If `start_date` is set to the
future Monday, `weeks_in_phase` currently clamps to 1 (`max(1, ...)`), so the
derived week would fall back to week 1 during the pending window — that needs
a deliberate rule.

**Settled (ADR-023, 2026-12-26):** the week start is a user setting
`workout_week_start` (monday…sunday, default monday), exposed in Settings and
Quick Setup. It becomes the source of truth for `volume_stats` week grouping,
`weeks_in_phase`, the phase-change boundary, and prompt timing. Option B from
the "what defines the training week" question; fixed-Monday and inferred-day
options rejected.

**Settled (ADR-024, 2026-12-26):** both open questions closed.
1. **Anchor at first completed workout** (option C): `start_date` is set to the
   configured week-start day of that workout's week. The 6-week clock starts
   when the user actually trains, not on app open or Quick Setup completion —
   someone may spend a week or two setting up the app before training. Rest
   still counts (ADR-021). `GET /progression/block-state` and Quick Setup's
   `POST /progression/block-state` must no longer create/anchor the clock.
2. **In-app popup only for now**, shown during the last week of the phase:
   "This week is your last week in the Foundation phase; Hypertrophy will start
   on <week-start day>." Keep the ADR-022 choices (accept / another week /
   start over) so the user finishes the week in the old phase and begins the
   new one prepared on the configured week-start day. IOS local and remote
   notifications are explicitly deferred.

**Implementation notes:** `POST /sessions/{id}/end` (main.py:2080) and
`create_set_log` (main.py:2174, which already reads `BlockState`) are the
first-workout hook candidates; a pending-phase-change state must survive
restarts and be applied on the week-start day; the last-week trigger is
distinct from the current threshold-reached trigger. A future `start_date`
cannot represent the pending change because `weeks_in_phase` clamps to week 1.

**Status:** implemented 2026-12-26 (ADR-023 + ADR-024), shipped in TestFlight
build 1.0 (10). On-device test pending. iOS local/remote notifications remain
deferred; the phase-change prompt is in-app only.

### Modality-aware progression / kettlebell users (under discussion, 2026-12-26)

**Concern:** a prospective user does mostly kettlebell work. Block-periodization
(Foundation → Hypertrophy → Strength A/B/Peak → Deload) and its weight/reps
prescriptions don't fit ballistic or skill-based modalities, and showing them
would be confusing. The user wants the app to stay understandable for people
who aren't traditional lifters.

**Inventory (verified 2026-12-26):**
- `ExerciseLibrary` carries `equipment`, `category`, `measurement_type`;
  `EQUIPMENT_CATEGORIES` includes `kettlebell` (42 exercises), the `home_gym`
  Quick Setup preset ticks it, and `_EQUIPMENT_ALLOWED` allowlists include it.
  `_HIIT_PATTERNS` classifies "kettlebell swing" as HIIT by name.
- `BLOCK_REP_TARGETS` / `BLOCK_EFFORT_TARGETS` are keyed only by block mode,
  with fixed lb increments (foundation 8-10/+5, hypertrophy 10-12/+3, strength
  peak 3-5/+5, maintenance no increment). `model_picker`,
  `calculate_progression` and `_do_session_targets` do not inspect
  `equipment`/`category`; the only modality exclusion is
  `measurement_type == "distance"` (early return with `suggested_weight=0`).
- `coach_progression` is a single per-user ON/OFF setting governing phase
  auto-advance; `BlockState` is one row per user. `phase_status`,
  `check_advancement`, `volume_stats`, `compute_load` are all global per user,
  with no modality filter.
- Quick Setup asks `gym_access` (full_gym / home_gym / bodyweight_only) and
  `start_foundation`; there is no "mostly kettlebells" option and no way to
  opt out of strength-phase vocabulary.

**Superseded / direction (user, 2026-12-26):** the earlier "Free Style HIIT"
refinement is dropped — "a freestyle template of you just doing some random
kettlebell exercises isn't going to help you". The point of the app is
progression, not just workout logging; what helps is building a **structured
HIIT routine** with the user's kettlebells so progress is measurable and the
HIIT progression system can drive it. Proposed taxonomy:
- `type="strength"` — traditional gym-goer templates → block periodization
  (Foundation / Hypertrophy / Strength A/B/Peak / Deload)
- `type="hiit"` — HIIT/CrossFit-style templates → HIIT progression
  (benchmark retest), with formats including AMRAP, For Rounds, and a
  **HIIT strength day** for form/weight work (CrossFit strength days are not
  always AMRAP/HIIT)

Grounding: `WorkoutTemplate.type` is `Enum(RoutineType)` with exactly
`strength | hiit | active_rest`, so a new top-level value needs an enum change
(Alembic + SQLite guard for Postgres enums); `hiit_format` is a free String
column, so adding a `strength_day` format needs no schema change.

**Refinement (user, 2026-12-26):** add a **Free Style HIIT** template format
alongside AMRAP and For Rounds, so someone can build a "strength-style"
template that lives under HIIT and therefore doesn't trigger the traditional
progression model. This would make `WorkoutTemplate.type` / `hiit_format` the
switch instead of (or in addition to) a user-level training-style setting.

**Grounding for that path (verified 2026-12-26):** `hiit_format` is a plain
String column with no backend validation, so a new value needs no schema
change. `TemplateEditorScreen` offers only `amrap` and `for_rounds` (the time
limit / round count selector is `amrap ? ... : ...`). `ActiveWorkoutScreen`
uses `isAmrap` / `isForRounds`; the traditional set grid renders for
`!isAmrap && !isForRounds`, so a new format would **fall through to strength
set logging** unless explicitly handled. `PostWorkoutScreen` likewise branches
on those two flags, and `HistoryScreen` renders `amrap_result` rounds.
`calculate_progression` and `_do_session_targets` never check `hiit_format`;
only `measurement_type == "distance"` is excluded. `end_session` still anchors
the phase clock and can run the advancement prompt for any template type.

**Open questions:** what "traditional" means for this app (barbell/dumbbell
only, or all loaded weight exercises); whether kettlebell work gets no
prescriptions, different prescriptions (density/reps/bell-weight jumps), or a
separate progression track; whether the phase clock/tile/prompt should be
hidden for such users or shown with different wording; whether this is decided
per user (Quick Setup question / setting), per exercise (auto tag), or per
template — **closed 2026-12-26 (ADR-026): decided per template via
`WorkoutTemplate.type`, with a user-level `training_style` setting for surfaces
that have no template**; how to avoid a "half-on" state where the phase advances but no
prescriptions are shown; and how this interacts with the planned global HIIT
library / HIIT of the Day and the `amrap_result` (set-log-free) path.
New: does Free Style log anything (set logs, `amrap_result`, or nothing), does
it still show a timer, and does ending one still count toward the phase clock
and Load Meter.

**Settled (user, 2026-12-26, option A):** no equipment restriction — kettlebell
exercises stay available in any template; the template track decides which
progression system applies, with an optional per-exercise applicability tag.
HIIT strength day uses HIIT-specific strength progression (linear weight/reps
or a max-load benchmark) with **no** Foundation/Hypertrophy phases and no
shared `BlockState` — the two tracks stay cleanly separated. Note `equipment`
(kettlebell) is not the same as modality (ballistic/skill vs grind): swings are
ballistic, but goblet squats / presses are legitimately loaded strength
movements, and `_HIIT_PATTERNS` already classifies "kettlebell swing" by name.

**Refinement 2026-12-26 (user — supersedes the "strength day" framing):**
"The strength day that I'm really referring to in the HIIT is more like a
skill session, not a strength session. Days that are not about time or rounds,
but work on a specific movement." So step 4 is a **skill/practice session**
format, not HIIT-specific linear weight progression or a max-load benchmark;
the earlier "linear weight/reps or max-load benchmark" direction no longer
describes it.

**Settled 2026-12-26 (ADR-031):** no progression model for skill sessions. Log
**sets**, form quality, easily attachable tags, effort level, weight, reps and
a free-text area for anything else (sets added 2026-12-26); on the
Ready/preview screen before the next attempt at the same skill, show
everything from the last time. Reuse `SetLog.effort`,
`SetLog.form_quality`, `actual_weight`/`actual_reps` and the PostWorkout
quick-tag pattern. The recap must learn to read that log — today it reads
`SetLog` only (see the capability note under "User-created exercises / HIIT
workouts outside the benchmark standard").

**Status:** under discussion, 2026-12-26. No code until scoped; implementation
hold lifted 2026-12-26 (two-track plan step 1); build 1.0 (14) validated on
device 2026-12-26; build 1.0 (15) validated on device 2026-12-26; build 1.0 (16) test pending. **User direction 2026-12-26:** anything built
under HIIT templates is separate from the phases altogether; history is still
tracked and the Home graph can still show an exercise's own progress. Note the
graph (`/api/exercise-names/progress`) and last-session recap
(`/api/exercise-names/last-session`) read `SetLog` only, while AMRAP/For Rounds
write `amrap_result` JSON — so HIIT history needs either non-progression set
logs or extensions to those endpoints.

### Phase Recommendation Banner (User-Controlled Mode)

**Problem:** The coach recommendation banner on the home screen currently shows nonsensical suggestions (e.g., "switch from linear to linear" for new accounts with no history). It's currently disabled.

**Desired behavior:**
- When `coach_progression` is ON (auto-advance): no banner needed — the coach handles transitions silently.
- When `coach_progression` is OFF (user-controlled): if the app detects a plateau or pattern that suggests a different progression model would work better, show a sensible recommendation.
- Must handle edge cases: no history, very limited history, already in the recommended phase.

**Status:** Deferred. Needs proper implementation before re-enabling.

### Per-exercise progression toggle
- Add a toggle per exercise to disable progression logic
- Use case: exercises like lateral raises where there's not much progression to be done
- User may decide 15 lbs feels light and move to 20 lbs manually
- If they log 20 lbs, next week should just use the same weight as previous week (no auto-progression)

### Per-exercise progression rate
- Default progression is 5 lbs (3 lbs in Hypertrophy, 0 in Maintenance —
  `BLOCK_REP_TARGETS` per phase)
- Allow changing progression rate per exercise (e.g., 2.5 lbs for exercises
  that need smaller increments)
- **User restated 2026-12-26:** "certain exercises I may want to progress 5
  pounds, but maybe certain ones, 2.5 is more accurate" — same canonical item,
  part of the wish to let users determine progression logic. `ExerciseEntry.
  progression_type` and `coach_rules` (`{"muscle_group": "progression_type"}`)
  are existing per-exercise/per-muscle-group precedents; the
  `ProgressionPreferences` architecture below is the intended home.

### Adjustable progression parameters (user-tunable knobs)
**Problem:** All progression parameters are hard-coded per block mode. Users ride whatever the coach decides with no ability to tune how progression works for their preferences.

**Desired behavior:** Let users adjust how progression works via configurable parameters. Initially via global presets ("Conservative", "Aggressive", "Custom"), eventually with per-block sliders.

**Parameters to expose (in order of priority):**
1. **Weight increment** — override the default 3/5 lb increment per block (e.g., 2.5 lbs for smaller jumps, 10 lbs for aggressive)
2. **Rep range** — override rep_floor/rep_cap per block (e.g., 6-8 throughout instead of block-specific ranges)
3. **Progression style** — linear vs double vs undulating, as a user preference that affects how the model computes targets
4. **Block duration** — how many weeks before auto-advance triggers (shorter/longer than defaults)
5. **Load meter threshold** — user-adjustable auto-advance threshold per block (already exists as `coach_load_pct`, make it per-block and user-settable)
6. **Starting weight offset** — tune the `_estimate_starting_weight` fallback (45/10 lb defaults)
7. **Deload settings** — frequency (every N blocks) and severity (10%/20%/30% reduction)

**Architecture:** A `ProgressionPreferences` model holding user overrides. `get_block_targets()` checks preferences before falling back to `BLOCK_REP_TARGETS`. Model_picker and auto-advance logic read from the same preferences. UI: presets first, per-block sliders later.

**Status:** Backlog. Discuss scope before implementation.

## HIIT / Conditioning

### Benchmark workout taxonomy / workout-definition foundation (implemented 2026-12-26, plan step 3 / build 1.0 (15))

**Idea (user, "one thing I will need to come back to"):** the way CrossFit
workouts are built and organized — named benchmark families (Girls, Heroes,
The Open) — needs a **foundation to build workouts on top of** before the
global HIIT library and HIIT progression can be meaningful. This is the data
model / taxonomy layer, not a UI feature.

**Inventory (verified 2026-12-26):** CrossFit benchmarks are named, fixed tests
whose reps, loads and movement standards stay identical; results are logged
with date, score, Rx/scaling and standards, then compared like-for-like on
retest (see the research note under "Global HIIT workout library"). In this
codebase, `WorkoutTemplate` is per-user (`user_id`, `context_id`) with only
`type`, `hiit_format`, `time_limit_seconds`, `round_count`; `ExerciseEntry`
holds per-exercise sets/reps/weight; `amrap_result` is free-form JSON with
rounds and weight/reps/distance per round. There is no workout-family/category
field, no global/curated workout table, no Rx/scaling field, and no movement
standards. `docs/two-track-progression-plan.md` steps 3 (fixed-test
representation) and 9 (global HIIT library) both depend on this foundation.

**Settled 2026-12-26 (ADR-027, option A):** canonical definitions are a new
global owner-curated `BenchmarkWorkout` table (name, family/benchmark group,
movements, loads, reps, rounds, time cap, standards, Rx/scaling options).
Templates reference it via `benchmark_workout_id` and results bind to that id
so retests are comparable; per-user templates stay untouched. ADR-026's
`type`/`hiit_format` track switch is unchanged.

**User direction 2026-12-26 (under discussion, not settled):** the
owner-curated library will be built off "the bible", organized as
**Places / Names / Seasons**. This supersedes the earlier flat Girls/Heroes/Open
framing and answers the grouping question with a custom three-way taxonomy
rather than the options offered. **Intent refinement:** this copies CrossFit's
intent — Places and Names are *repeatable HIIT workouts* whose fixed form makes
progress measurable (retest), and Seasons are *quarterly benchmarks* (a
time-bound testing block), not just another named family. So Places/Names feed
the benchmark-retest model in plan step 3, while Seasons carry a cadence that a
plain grouping label does not express. Exact representation in
`BenchmarkWorkout` is open: Places and Names behave like workout families,
Seasons is time-bound, so a single `family` enum is probably insufficient.
**Closed 2026-12-26 (user):** "the bible" is simply the source of the **naming
standard** for all workouts in the user's HIIT structure. It is the user's
curation reference, not a machine-readable dataset for the agent to ingest,
parse or seed from; no import path is implied. Season representation was later
settled by ADR-028 (cadence label, not a container).

**Settled 2026-12-26 (ADR-028, option A):** `group_type` (`place` | `name` |
`season`) plus nullable `season_label` / `event_label` and `quarter` on
`BenchmarkWorkout`; no Season container entity. A Season is a cadence label
logged per user, and step 9's rotation reads `quarter`. Places/Names feed
step 3's retest model. A cross-user social/competition board over Season
results is deferred (see the "Season social board" entry below).

**Settled 2026-12-26 (ADR-029, option A):** `BenchmarkWorkout` carries
`rx_standards` and named `scaling_options`; the user picks an option when
logging a result, which stores `scaling` alongside score/date/
`benchmark_workout_id`. Step 3 computes deltas only within the same scaling
option, so scaled and Rx results never silently compete. Scaling is
user-selected from curated options, not free text.

**Open questions:** how definitions interact with the structured-routine
requirement (plan step 5). Does not block the schema. "The bible" is closed
above: the user's naming-standard source, not an importable dataset.

**Refinement 2026-12-28 (user — under discussion, no code):** Places/Names/Seasons
must *do* something, not just label rows. As more workouts are curated, the
grouping has to preserve the integrity of what each workout is, and workouts
must make sense and work the whole body. Grounded gap: ADR-028 made
`group_type` a label only — `BenchmarkWorkout` has unique `name`,
`group_type`, `season_label`, `event_label`, `quarter`, `rx_standards`,
`scaling_options` and `definition` JSON, with no parent/child relation, no
immutability or versioning of a fixed test once `BenchmarkResult` rows bind
to it, and no movement-coverage validation in the admin curation path.
`ExerciseLibrary.movement_pattern` is populated (push_flat_compound,
push_vertical_compound, pull_horizontal_compound, pull_vertical_compound,
squat_compound, hinge_compound, core_flexion, cardio_plio, …), so a
deterministic whole-body coverage check needs no new tag schema.

**Settled 2026-12-28 (ADR-033, option A):** Places and Names are fixed
repeatable benchmark workouts; Season is a quarterly cadence that selects
which Place/Name workouts to test, not a standalone workout. `group_type="season"`
rows must not be instantiated as doable workouts. ADR-028's "no Season
container" rule holds; no schema change implied by this decision alone.

**Exercise inventory (2026-12-28):** `docs/hiit-exercise-audit.md` +
`docs/hiit-usable-exercises.csv` audited all 1384 `exercise_library` rows:
516 circuit-usable, 9 conditioning-only, 859 not HIIT-usable. The stored
`hitt_worthy` flag (585 positives) is unused by code and includes 202
machine/cable/band rows, so it is not a usable HIIT gate. Missing benchmark
movements to add: wall ball, battle rope, toes to bar, hollow hold/rock,
manmaker, devil press, burpee box jump/over, standard box jump, barbell
push jerk, sled push/pull, rowing machine/row erg, assault bike; plus tag
fixes for `air bike` (3), `reverse grip pull-up` (1090) and `scapular
pull-up` (1112).

**Research note (2026-12-28) — CrossFit Girls vs Heroes:** grounded in
CrossFit's own sources. Greg Glassman's "Benchmark Workouts" (CrossFit
Journal Issue 13, Sep 2003, `https://games.crossfit.com/article/benchmark-workouts`,
`https://library.crossfit.com/free/pdf/13_03_Benchmark_Workouts.pdf`) states
"Only by repeating workouts can we confidently measure our progress" and
introduces six fixed workouts labeled with women's names as a memorable
shorthand modeled on storm naming — built as standardized, repeatable
measuring sticks combining multiple general physical skills (first three pure
calisthenics: Angie/Barbara/Chelsea; second three weightlifting +
calisthenic couplets: Diane/Elizabeth/Fran). Later "New Girls" (Annie,
Nicole, Eva) were named after top female trainers. CrossFit's FAQ
(`https://www.crossfit.com/faq`): "Since 2005, CrossFit has posted workouts
meant to honor CrossFit soldiers and first responders who made the ultimate
sacrifice." Hero WODs are memorials to a specific fallen person, built to
reflect their story, typically longer/heavier and tied to commemorative dates;
community sources note they are not primarily designed for regular retest
(`https://www.verywellfit.com/crossfit-hero-wods-4137777`), though the
CrossFit Level 2 Training Guide (`https://assets.crossfit.com/pdfs/seminars/CFJ_level2_trainingguide.pdf`)
includes Heroes in benchmark selection (e.g. "1 Girl; 2 Heroes"). **Bottom
line:** the Girls/Heroes difference is *purpose and naming origin*
(measuring stick vs memorial), not scoring mechanics or venue/equipment
scope — so it maps better to a purpose-based split than to ADR-033's
earlier "venue-bound vs canonical anywhere" candidate model. Candidate models
for Place vs Name: (a) purpose/commemoration split (one group retested as a
measuring stick, the other performed as a commemorative/event test),
(b) naming-origin-only split with identical benchmarking, (c) venue/equipment
comparability-scope split (the earlier recommendation A), (d) container split.

**Research note (2026-12-28) — how CrossFit keeps benchmarks from drifting:**
CrossFit's answer is that the **definition is fixed and never edited**, while
variation is recorded on the *result* side. "Benchmark workouts are named,
fixed tests that never change… same scaling, ideally same time of day and
similar rest… If any of those changed, you are comparing two different
workouts" (`https://crossfitfortress.com/a-practical-guide-to-benchmark-workouts.html`,
which also cites the CrossFit Level 1 Training Guide's framing that on the
same work "the work quantity cancels and the difference in time is the
difference in power produced"). Rx (as prescribed) and named scaled
variants are chosen per attempt and tracked as separate series — a scaled
Fran and an Rx Fran are different tests, and moving from scaled to Rx is
its own milestone (`https://blog.vo2wod.com/blog/benchmark-workout-tracking`,
`https://www.ritfitsports.com/blogs/article/the-ultimate-guide-to-crossfit-benchmark-workouts-standards-progress-and-performance`).
New or revised tests are published as **new named benchmarks** (e.g. the
"New Girls", or each CrossFit Open workout becoming a benchmark after
introduction), not as edits to an existing one
(`https://pmc.ncbi.nlm.nih.gov/articles/PMC9960888/`). **Candidate models
for Askeo:** (a) freeze the definition once results exist; a revised test
becomes a new `BenchmarkWorkout` row (matches CrossFit, no new schema);
(b) versioned definitions with `BenchmarkResult` bound to a version
(supports in-place edits, needs new columns + Alembic/SQLite guard);
(c) no guard, owner discipline only. The app's existing ADR-029 named
scaling options already cover most legitimate per-attempt variation without
touching the definition.

**Research note (2026-12-28) — benchmark rotation and cycle size:** domain
guidance converges on retesting a specific benchmark about every **8–12 weeks**
(some sources say 3–6 months) with deliberate training blocks in between —
"testing every 2–3 weeks does not produce progress, it just measures the same
fitness repeatedly" (`https://www.wodbuilders.com/en/guides/crossfit-workout-plan`,
`https://www.getevox.fit/crossfit-benchmark-guide`,
`https://www.ritfitsports.com/blogs/article/the-ultimate-guide-to-crossfit-benchmark-workouts-standards-progress-and-performance`).
A well-programmed week touches all three metabolic pathways, rotates
movement families, balances push/pull/squat/hinge, and includes skill and
easier days; the CrossFit Level 1 guide rotates monostructural / gymnastics
/ weightlifting through single-element, couplet and triplet days
(`https://crossfitfortress.com/a-practical-guide-to-wod-programming.html`).
**Frequency grounding (2026-12-28):** a survey of CrossFit practitioners
found the typical athlete trains **3–4 days/week** (~1 hour/session; 54.8%
at 3–4 days) (`https://www.mdpi.com/2413-4155/8/1/21/pdf`); beginners do
well at 3 days with rest between hard sessions, regular athletes 4–5,
competitive 5+ (`https://athleterx.com/sports/crossfit/training/`,
`https://www.amrapantics.com/post/how-many-times-a-week-crossfit`).
CrossFit's own theoretical template uses a 3-days-on/1-day-off rhythm and
includes dedicated single-modality **skill-practice** days ("practice of a
single skill… not yet suitable for inclusion in a timed workout")
(`https://games.crossfit.com/article/theoretical-template-crossfits-programming`),
which maps to ADR-031's `hiit_format="skill"` practice session.
**Implication for Askeo's cycle:** with 3 sessions/week and 1 skill day,
there are ~2 benchmark slots/week; an 8–12 week retest window then implies
~16–24 distinct benchmark workouts (or ~8–12 if only 1 benchmark day/week).
Candidate models: (a) ~10–12 per quarter (6–8 Names + 2–3 Places + 1 freshly
built Season midterm), (b) ~16–20 (12 Names + 4 Places + quarterly Season),
(c) small starter cycle of 4–6 to unblock device testing first. Content
(names, movements, loads, verses) is owner-curated; no seeded entries.

**Settled 2026-12-28 (ADR-034, Christian version of the Girls/Heroes split):**
**Names** = repeatable measuring stick (fixed definition, retest deltas within
the same scaling, compared over time); **Places** = commemorative test with
its own intent (logged with date, scaling, score/notes, no retest-delta
expectation). **Every workout** — Name (e.g. John) or Place (e.g. Jericho) —
carries a summary, verse, or passage about the significance of that person or
place, as part of the canonical definition and surfaced wherever the workout
is presented. ADR-033's Season cadence still holds. Implementation needs a
significance column on `BenchmarkWorkout` (Alembic revision + SQLite guard),
propagation through `BenchmarkWorkoutOut`/`Create`, the curation form, and
the Benchmarks/pre-workout screens; retest deltas scoped to `name` workouts.

**Settled 2026-12-28 (ADR-035, quiz / test / midterm metaphor):** Names and
Places are quizzes and tests; **Season is the midterm** — an owner-built,
standalone workout for that quarter that is a little bit tougher, bound to
`quarter`, doable and scored on its own. This supersedes ADR-028/033/034's
"Season is a cadence label, not a standalone workout / must not be
instantiated" rule; no `group_type` schema change is needed, but admin
validation and instantiation must allow `season` rows. "A little bit tougher"
is an owner curation guideline, not an enforced difficulty score. Every
workout, including a Season midterm, carries the ADR-034 significance field
(summary, verse, or passage) unless explicitly exempted.

**Settled 2026-12-28 (ADR-036, per-attempt capture and recap):** the canonical
`BenchmarkWorkout` holds the standard (standard weight, reps, time cap,
standards), while the user defines their own weights, reps, and times per
attempt. Each `BenchmarkResult` captures the **actual conditions used** plus
a free-text field for atmosphere, how they felt, and any injuries, and
**quick-tap tags** that build a mental picture over time (reusing the
`PreWorkoutScreen` quick-tag chip pattern). The next time that workout
appears as the WOD, all of it plus the ADR-034 significance field is
presented on the **pre-workout summary** (the ADR-032 HIIT pre-workout
module; `PreWorkoutScreen` reads `SetLog` only). Needs new `BenchmarkResult`
columns (Alembic revision + SQLite guard), schema/endpoint propagation, and
the HIIT pre-workout module.

**Settled 2026-12-28 (ADR-037 — supersedes ADR-034's commemorative Places
rule and ADR-035's standalone Season rule):** both **Names** and **Places**
are repeatable measuring sticks, differing by modality — **Names = HIIT**
(e.g. John), **Places = traditional strength** (e.g. Jericho = 7×7 bench,
deadlift, back squat; Nineveh = bench, incline press, DB overhead tricep
extensions). Both get retest deltas within the same scaling, and both carry
the ADR-034 significance field (summary/verse/passage) and ADR-036
per-attempt conditions, atmosphere/feel/injury notes, and quick tags.
**Season** is now the quarterly midterm that **ties a Name and a Place
together into a single HIIT/Traditional workout**, bound to `quarter`.
Alongside the program side, the app also supports a **freestyle side** (see
"User-created exercises / HIIT workouts outside the benchmark standard"):
user-built traditional strength templates (mainly compound lifts, few
isolations, traditional cardio like 10 min stair stepper or walk/run) and
user-built HIIT templates.

**Settled 2026-12-28 (ADR-038 — weekly program rotation):** every week has
**exactly 3 benchmark workouts plus a skill day**. The 3 slots split
**2:1 between the groups, alternating which group gets two**: a week is
either **2 Names + 1 Place** or **1 Name + 2 Places**. The skill day is
optional for the individual — rest, or the ADR-031 `hiit_format="skill"`
practice log — consistent with "everyone doesn't have to do all of the
workouts". This supersedes the earlier 5-session and 2-benchmark-slot
shapes and expresses the mix-and-match week idea as a deterministic rule.
Whole-body balance is a **week-level** curation concern (leg-heavy HIIT
paired with upper-body traditional, full-body traditional paired with
multiple HIITs), not a per-workout gate.

**Cycle consequence (2026-12-28, settled as ADR-039):** the target cycle is
**~24–30 workouts** (~12–15 Names + ~12–15 Places). At 3 benchmark slots/
week, 30 workouts = a 10-week full rotation and 36 = 12 weeks, matching the
grounded 8–12 week retest window; the earlier ~16–20 target would give a
~5–7 week full rotation and is dropped. **Names and Places are identified
first**, then a couple of workouts are built, growing in phases toward
**30–40 workouts** (40 = ~13 weeks, slightly beyond the window). Content
is owner-curated; the catalogue stays empty until the user builds it. The
first built pair unblocks build 1.0 (16) on-device testing.

**Grounded implementation gap (2026-12-28):** `list_benchmark_results`
already computes deltas for any workout within the same scaling, so both
Names and Places get deltas with no endpoint change. But
`_score_from_amrap_result` derives `score_value` as total logged reps,
ignoring load (7×7 at 135 lb and 185 lb both score 147 reps), and
`instantiate_benchmark_workout` always creates `type=hiit` templates
(ADR-026 gates `model_picker` / `BlockState` phases OFF for `type=hiit`).
A traditional strength score metric and `type=strength` instantiation for
Places are needed before building Place workouts.

**Settled 2026-12-28 (ADR-040 — strength score):** a `place` workout's
`score_value` is **total volume**, Σ (weight × reps) over every logged
set/round; sets are inherently included. Deltas compare volume within the
same `scaling` (no endpoint change needed). Names keep the existing
total-reps HIIT score. No new score columns are needed — `amrap_result`
already carries `actual_weight`/`actual_reps` per `rounds_data` row, and
the Σ weight×reps formula already exists in `HistoryScreen`,
`PreWorkoutScreen` and `PostWorkoutScreen`. Work left: volume branch in
`_score_from_amrap_result`, display string, and `type="strength"`
instantiation for Places. Caveat: changing the exercise list or set count
between retests changes the comparison, so the fixed definition must stay
unchanged.

**Settled 2026-12-28 (ADR-042 — simple +5 suggestion, reverses ADR-041's
no-progression rule):** on a program-side Name or Place, the pre-workout
summary shows the last attempt's recorded conditions (ADR-036) and suggests
**last weight + 5 lb per exercise** as the next attempt's starting weight.
No phase clock, no `BLOCK_REP_TARGETS` phase increments, no `model_picker`
rep-cap triggers. The suggestion is **advisory and user-overridable** — an
attempt starting value, not a change to the immutable standard (ADR-041);
ADR-040's volume score reflects whatever the user actually lifted.
Increments stay per-exercise. Grounding: `backend/track.py`'s
`strength_progression_enabled` still gates `calculate_progression` and
`_do_session_targets` to the strength track, so this is a separate
read-only path from `BenchmarkResult` conditions rather than turning on
the phase engine for `type="hiit"` Names. The last-time summary works for
`type="strength"` Places via `SetLog`; Names need the ADR-032/036 HIIT
pre-workout module. Open question remaining: the exception mechanism for
ballistic compounds (ADR-043 above).

**Settled 2026-12-28 (ADR-043 — compound-only):** the +5 applies to
**compound weighted movements derived from existing tags** (no new
per-workout curation field): `movement_pattern` ending `_compound`,
`is_compound`, `equipment`, and the ADR-036 `actual_weight` from the last
attempt. Bodyweight, cardio/distance, conditioning, isolation and
non-compound movements show last time's value with no bump. **Verified
gap:** `kettlebell swing` (904) is `hinge_compound`, `is_compound=1`,
`equipment=kettlebell`, so "compound only" by tag *includes* it and the
other kettlebell cleans/jerks/snatches; an explicit exception mechanism is
still open. `is_compound` splits 553/831, and compound patterns span 90
body weight, 84 barbell, 72 dumbbell, 50 cable, 37 leverage machine, 34
kettlebell, 32 smith machine — so one column check is insufficient, and
`measurement_type` is empty for these rows.

**Settled 2026-12-28 (ADR-044 — simplification, supersedes ADR-042/043):**
**no progression suggestion on the program side**. No +5 lb suggestion, no
per-exercise increment logic, no applicability or ballistic-exception rules
for Names, Places or Season. ADR-041's no-progression rule and immutable
standard are restored in full. The program-side pre-workout experience is
**the last-time summary only** — ADR-036 conditions (actual weights/reps/
time), atmosphere/feel/injury text, quick tags, and ADR-034 significance —
and the user chooses their own weights from there. ADR-040 volume scoring
and ADR-029 like-for-like deltas stay; the user's own load choices move the
score. The separate read-only path ADR-042 needed for Names is no longer
required, only the recap read (ADR-032 HIIT module for Names, `SetLog`
recap for `type="strength"` Places). The ballistic-exception question is
retired.

**Settled 2026-12-31 (ADR-062 — dedicated, non-rotating program-side double
progression):** "I want the program side places to not use the model picker,
only double progression. It never rotates. I think double progression is the
correct progression logic for this program. We could build a program side
double progression model so we can tune that logic different than the
traditional side, but on the program side, I want places to use double
progression with auto expand, session target, and set target logic, just like
we already have on the traditional side." Places get a **separate double
progression model** (+5 lb, own rep targets, tunable independently of
`FoundationModel` / `BLOCK_REP_TARGETS`), never `model_picker`, `BlockState`
or phase rotation, and gain auto-expand, session targets and set targets from
the traditional-side surfaces. The immutable standard, volume score and
ADR-061 hold stay. **Supersedes ADR-044 in part**, amends ADR-056 decision 1
and ADR-041's no-+5 clause; ADR-042/043's flat +5 compound-tag suggestion
stays superseded. **Batch 1 implemented 2026-12-31** (backend
`program_place_prescription` + `_program_place_targets` /
`_program_place_calculate` wiring in `_do_session_targets` and
`calculate_progression`); batch 2 (device-test follow-ups) is next.

Grounded inventory of what exists today:
- `BLOCK_REP_TARGETS` (`backend/progression.py:2431-2438`) sets
  `increment: 5` for foundation, strength_a, strength_b and strength_peak,
  `3` for hypertrophy and `0` for maintenance. Increments are **per block
  mode**, not a flat +5 everywhere.
- `FoundationModel.compute()` (`:3041-3114`) is double progression: 8-10 reps,
  `next_weight = weight + inc` only when `reps >= rep_cap`, gated by effort
  (`is_hard`, ADR-020's ≤7 tuning), form quality and `should_increase`.
  Session-targets autofills the next session's weight through `model_picker`.
- `_progression_enabled` (`backend/main.py:3287-3304`) gates
  `calculate_progression`, `_do_session_targets`, `check_advancement`,
  `phase_status` and end-session anchoring to the strength track; templates
  with `benchmark_workout_id` are explicitly excluded (`:3291-3292`, ADR-041).
  ADR-044 adds no progression suggestion on the program side; ADR-061 holds
  the score/delta and finisher design unchanged.
- The 45 lbs / 8 reps defaults reported 2026-12-31 are exactly this engine
  bleeding into a Place: `/api/progression/calculate` (`main.py:2991`) omits
  the template, so foundation's no-history estimate (`rep_floor: 8`,
  `_estimate_starting_weight` 45.0) leaks into curated `per_set_data` rows.
  ADR-062 changed that fix direction: the program-side model supplies the
  prescriptions instead of the engine being gated off for Places.

**Closed by ADR-062:** scope is program-side Places; the increment is +5 lb
with a dedicated model's own tuning (not `BLOCK_REP_TARGETS`); the shape is
double progression via auto-expand / session target / set target logic (not a
flat advisory suggestion); the last-attempt source is the `SetLog` recap, not
`BenchmarkResult` conditions. **Settled (user, 2026-12-31, option A): the
curated `per_set_data` reps are the rep cap** — hold the weight until all sets
of the last attempt hit their curated reps (Jericho: 10 × 3), then +5 lb for
the next attempt; the immutable definition stays authoritative, no
model-defined rep range and no per-workout `progression` block. The gate must
read the full last-attempt `SetLog` set list for that exercise, not
`_get_top_set`.

**Settled (user, 2026-12-31, option A): applicability is all strength
movements in a Place** — no tag-derived applicability rule and no exception
list; distance/sprint rows are excluded and handled by ADR-059/061. The owner
added a caveat: "there may be certain exercises that 5 lb progression doesn't
make sense like certain isolation exercises" — that is an open **per-exercise
increment** question (e.g. 2.5 lb for some movements), not a return to
ADR-043's compound-only applicability machinery.

**Settled (user, 2026-12-31, option A confirmed): AND gates for +5 lb** —
on the *last time this exercise was done*, all sets hit the curated
`per_set_data` reps (10 for Jericho; the cap is per-exercise from the
definition, not a global 10), AND >= 7 calendar days have elapsed since that
exercise's last completed set, AND **form quality is good** ("If the form is
anything but good, no go up in weight"); otherwise hold. `SetLog.form_quality`
is 0=Clean / 1=Struggled / 2=Broke, nullable (`backend/models.py:218`);
`FoundationModel` already holds at 1 and 2 (`progression.py:3085-3093`) and
the recap uses `Math.max` over an attempt's sets
(`PreWorkoutScreen.tsx:214-216`). **Settled (user, 2026-12-31, option A):
exercise-wide, strict** — every set of the last attempt must be
`form_quality == 0` (Clean); any `1`, `2` or missing value holds. No per-set
top-set scope, no null skip. History is exercise-global
("any"), read from the full `SetLog` set list of the most recent prior attempt,
not `_get_top_set`. No stored earned-increment flag — recomputed each attempt,
so a <7-day attempt that hit the cap lets +5 fire at the next >=7-day attempt,
and one that missed the cap does not. `completed_at` UTC-normalized; not a
`workout_week_start` week boundary. Closes the gate-combination and
carry-forward questions; no ADR change beyond ADR-062's clarification, no code.

**Settled (user, 2026-12-31, option A): the increment stays +5 lb for all
strength movements** — one tunable constant in the dedicated model (e.g.
`PROGRAM_INCREMENT_LBS = 5`); per-exercise overrides for isolation exercises
are later tuning, not a tag-derived rule or a new definition field. ADR-043's
compound/exception machinery stays superseded. Closes the per-exercise
increment question.

**Open questions:** (1) how distance/sprint rows are handled; (2) the ADR-045
entitlement boundary for the new surfaces; (3) interaction with the
device-test fixes' draft-seeding decision and the ADR-061 hold;
(4) calendar-day difference vs elapsed 7×24 h, no-history first attempt and
the mid-session set-target path (implementation details).


**Implementation decisions (2026-12-31, delegated):** calendar days are a date
difference on UTC-normalized `completed_at`, not a 7x24 h window or a
`workout_week_start` boundary; a no-history first attempt starts at 0 lbs with
the curated rep target; distance/sprint rows emit no weight/reps targets and
stay under the ADR-061 hold; the mid-session set-target path never increases
weight; the increment and day threshold are the model's two tunable constants;
the ADR-045 entitlement seam is unchanged. These close the remaining
implementation-detail questions above.

**Under discussion 2026-12-31 — exercise-global history + a 7-day increment
gate (settled by the confirmed AND gates above; no new ADR, no code):** the owner prefers
**exercise-global ("any")** history for individual-exercise progression —
"I think we want it to be any though right, when it comes to tracking the
individual exercises progress. Doing it separately, they could get way out of
sync" — and proposes a **second gate** on time since that exercise was last
done: `>= 7 calendar days` → increment, `< 7 days` → stay the same. The
lettered place-scoped / exercise-global / hybrid menu was retired and the
preference plus gates were settled in ADR-062. Grounded feasibility:
`_do_session_targets` (`main.py:4050-4064`) and `calculate_progression`
(`:3065-3081`) already gather all `ExerciseEntry.id`s for an
`exercise_library_id` across all templates and all completed non-warmup
`SetLog`s (20 most recent, `completed_at.desc()`), with no `template_id` /
`benchmark_workout_id` filter, and each history record already carries
`completed_at` (`:4076`, `:3091`). Progression state is per exercise via
`SetLog`, not per session (ADR-062 / model-picker design). No existing 7-day
increment gate: the only time gates are a `> 180` day gap forcing foundation
(`main.py:3984-3991`) and the derived phase week clock (`weeks_in_phase`,
`week_start_for`, `workout_week_start`). A 7-day elapsed-calendar-day gate is
**not** a week boundary, so `workout_week_start` (ADR-023/024) does not apply.
The recap (`PreWorkoutScreen.tsx:126`) and score/delta
(`BenchmarkResult.benchmark_workout_id`, `main.py:5182`) stay place-scoped.

**Closed here:** the 7-day gate combines with the rep-cap gate (AND), and no
earned-increment flag is stored (recomputed from the most recent attempt).

**Remaining implementation details:** calendar-day difference vs elapsed
7×24 h and UTC normalization of `completed_at`; no-history first attempt
behavior; distance/sprint rows under the ADR-061 hold; whether 7 is a tunable
constant in the new model (e.g. `PROGRAM_MIN_DAYS_BETWEEN_INCREASE`); how the
set-target / mid-session path avoids bumping weight.

**Status:** settled (ADR-062), 2026-12-31; design open questions remain in the
section above. No code until implementation is authorized; canonical entry
here, pointer in `TODO.md` → "Future work (unbuilt)".

**Settled 2026-12-28 (ADR-041 — fixed standard):** program-side Places
instantiate as `type="strength"` with **fixed benchmark prescriptions** (no
`model_picker` / `BlockState` phases or +5 lb auto-progression), and a
curated `BenchmarkWorkout`'s **standard is immutable once named** —
`name`, `definition`, `rx_standards`, `scaling_options`, `group_type`
never change; only `BenchmarkResult` rows accumulate. **The significance
(summary/verse/passage) is attached content, NOT part of the standard** —
it never enters the score or delta and stays correctable. A different test
is a new named workout (CrossFit "New Girls" precedent).
ADR-029 scaling options and ADR-036 per-attempt capture are the sanctioned
per-attempt variation. Freestyle templates are outside this rule. No
Alembic revision needed for immutability; the admin path already only
creates definitions, so this is mostly a rule to preserve, and the local
curation form must not offer an edit-definition flow. Adding the
significance column is a normal additive migration that changes no
workout's standard.

**Open questions:** (1) tag vocabulary for quick tags (the significance
field shape settled as a single free-text `significance` column in the
2026-12-28 implementation); (2) week-level whole-body balance rule (required
movement-pattern coverage, duplicate-movement and `definition`/`rx_standards`
consistency checks) and whether it is a hard curation gate or advisory;
(3) whether these rules live in the admin curation API, the local curation
form, or both. All are secondary and additive — none requires changing a
named workout's standard (ADR-041).

**Settled 2026-12-29 (ADR-046 — phased lock, refines ADR-041):** curated
standards are **editable during the build** and **locked at paid release**
(no edits and no recreation under the same identity). Placeholder/simulation
rows are build-phase data only and must not be curated into production under
the real Names/Places. Significance is attached content and stays correctable
after the lock; results, scaling and per-attempt capture always stay writable.
Grounded gap: there is currently **no edit or delete endpoint** for
`benchmark_workouts`, so build-phase modification means creating fresh rows
(the catalogue is empty, no results exist). **Settled 2026-12-29:** no
enforcement mechanism, lock flag, admin edit path or guard will be built —
the shared rule is the constraint. The lock-mechanism question is closed.

**Implementation status (2026-12-28):** the backend foundation slice is built
— `BenchmarkWorkout.significance`, `BenchmarkResult` conditions/atmosphere/
tags (Alembic `0004_program_foundation` + SQLite guards), volume score for
Places, `type="strength"` instantiation with fixed prescriptions, no phase
engine on benchmark templates, SetLog-based result binding at `end_session`,
curation form significance/sets fields, and the ADR-045 entitlement seam.
**Built 2026-12-29 (ADR-053):** significance splits into a verse/passage
`significance` field and a new `commentary` column (`0006_commentary` +
SQLite guard), propagated through the schemas, two curation-form textareas,
two blocks in the live app preview's Ready view, the HIIT pre-workout module
and the frontend typing. Both are attached content, never in scoring/deltas.
**Built 2026-12-29:** the "HIIT format reference" (12 formats with
definitions, score axes and status badges) and the live three-view App preview
on the curation page; the extra HIIT formats remain open scoping, not built.
**Built 2026-12-29 (later):** a query-time 4-class exercise filter
(`_exercise_focus_class`, `focus_class` on GET /api/exercise-library) with
All/Upper/Lower/Cardio/Core buttons and class badges on the curation page;
distance-only movements (reps=0 with a distance) now curate and instantiate
correctly; the curator caches its admin token so the 10/60s auth rate limit no
longer produces "Failed to fetch". **Settled 2026-12-29 (ADR-054):** no
prescribed attempt weight in the Rx standard — users lift what's comfortable,
captured per attempt — and the competitive metric is **most-improved delta**,
not absolute load; the Season social board stays deferred, and the
Places/ADR-040 volume-score tension is open. **Built 2026-12-29 (later,
shipped in TestFlight 1.0 (18)):** the HIIT Ready screen now shows the curated
**Rx standards** block alongside the verse/passage and commentary, and offers
**Start Warmup** using the shared `WarmupScreen` before starting the session;
the curation page's Ready preview mirrors both. Frontend-only change;
`rx_standards` was already on `BenchmarkWorkoutOut`/`BenchmarkResultsOut`.
**Built 2026-12-29 (shipped in TestFlight 1.0 (19)):** GIF tile beside the
exercise name in the HIIT live-workout tiles; and the strength-phase prompt no
longer fires after a HIIT benchmark completion (`check_advancement` now takes
`session_id` and resolves the session's template track, ADR-026/041).
**Built 2026-12-30 (end of day, through TestFlight 1.0 (22)):** ADR-055 volume
score with required per-exercise weight (0 = bodyweight, 1 lb nominal),
always-visible "Weight used" field on the result screen, and canonical meters
for program-side distances (`Farmers Walk 15m` no longer shows `0.01 mi`).
Version rows settled as option A (separate curated rows, per-version history,
profile flag selects one); profile flag + version-aware selection unbuilt.
**First real workout curated:** John (id 1, `name`, AMRAP 20:00, 1 John 4:18
NLT + commentary), later corrected to `Farmers Walk 15m` Rx, `reps: 0` and
focus `5/70/20/5`. 197 backend tests, 53 frontend tests, `tsc --noEmit`
clean; newest build 1.0 (22), `/api/version` `5018187`. No rotation solver
or weekly threshold (ADR-052 deferred). Still unbuilt: ADR-031 skill format,
the deferred step 9 rotation/weekly threshold, and the profile version flag.

**Product model recap (user, 2026-12-28 — consolidation, no new decision):**
one app, three capabilities plus a product split:
- **Traditional progression side (freestyle):** user builds `type="strength"`
  templates (`TemplateEditorScreen` / `CustomWorkoutBuilderScreen` with
  `ExerciseEntry` rows); `model_picker` and `BLOCK_REP_TARGETS` /
  `BlockState` phases drive prescriptions, gated by `backend/track.py`'s
  `strength_progression_enabled` and `_progression_enabled`. This is the
  "coach guides them through progression models" surface.
- **HIIT templates (freestyle):** user builds `type="hiit"` templates
  (`hiit_format` amrap/for_rounds, time cap, round count). **No progression
  model** (ADR-026 gates strength progression off for the hiit track;
  ADR-044 leaves no progression suggestion on the program side either).
  History is tracked via `amrap_result` JSON on `WorkoutSession` and rendered
  by `HistoryScreen`, so the user can see their own progress.
- **Program side (curated):** owner-built Names/Places of the Bible as
  standardized benchmarks whose standard never changes (ADR-041), for users
  who want a program to follow rather than build their own. Here Names = HIIT
  measuring stick, Places = traditional strength measuring stick, Season =
  quarterly HIIT/Traditional hybrid (ADR-037/038), ~24–30 workouts growing
  toward 30–40 (ADR-039), volume score for Places and total reps for Names
  (ADR-040), per-attempt conditions/notes/tags and significance on the
  pre-workout summary (ADR-036/044).
- The freestyle and program sides coexist; the "other side of the app" is
  for users who just want to build and do their own thing.

**Nuances to preserve:** the catalogue is **read-only for users**
(`POST /api/benchmark-workouts` is admin-only, `GET` is a read-only
catalogue, instantiation gives each user their own doable template); the
immutable standard is the definition, while results, per-attempt weights,
notes, tags and significance content can vary; `PreWorkoutScreen` and the
Home progress graph read `SetLog` only, so user-built HIIT history shows
what was logged but has no Ready-screen recap, Home graph or comparable
retest delta until plan step 6 / ADR-032 modules are built; and the
catalogue ships empty (0 rows) — owner curation is the active gate.

**Status:** data model and naming source settled 2026-12-26 (ADR-027 option A,
ADR-028 option A, ADR-029 option A; "the bible" is the user's naming-standard
source). **Schema and retest path implemented 2026-12-26 (plan step 3).**
Structured-routine interaction (plan step 5) and the grouping-integrity /
whole-body semantics above are under discussion; no code until scoped. Gates
cleared: implementation hold lifted 2026-12-26, build 1.0 (14) device-tested
2026-12-26, two-track plan steps 1/2/3/7 shipped (build 1.0 (15),
device-tested 2026-12-26; build 1.0 (16) test pending). Step 9 depends on
this.

**Next workout-building session (user direction 2026-12-26):** a separate
session to identify which **Places** and **Names** to use, then add the
exercises to those workouts and define the workouts. Curation writes
`benchmark_workouts` through the admin-only API; the table ships empty by
design and no workout names or loads are invented by the agent. **Settled 2026-12-26 (ADR-030, option B):** curation means building actual
doable workouts, so definitions instantiate into per-user HIIT templates with
real exercise entries and a start-workout action; completed sessions bind a
`BenchmarkResult` to the definition. **Implemented 2026-12-26** — the
instantiation path, start-workout action, scaling picker and result binding are
shipped; the workout-building session now only supplies content.
**Scope (user, 2026-12-26):** owner-only — users see and do curated workouts,
they cannot create or add to this database. There is **no way to accurately
track progression for user-created HIIT workouts** outside this standard; see
"User-created exercises / HIIT workouts outside the benchmark standard" below
for the open discussion. **Curation tool built 2026-12-26 (`885a357`):** a
local owner-only web form at `http://localhost:8787`
(`scripts/benchmark_curator.py` + `.html`) writes definitions through the
admin-only API using LastPass credentials per request; verified form/search/
preview/validation, catalogue still 0 rows. No in-app admin screen, no secrets
in the browser or repo; no new TestFlight build was needed.

### Separate HIIT summary side / two-sided app structure (settled 2026-12-26, ADR-032; unbuilt)

**Question (user, 2026-12-26):** "Could we create a separate summary screen
for the HIIT side? It seems this app is turning into two sides. Traditional and
HIIT. So would it be easier to separate the HIIT side completely so it has its
own summary page?" Asked while settling the skill-session recap (ADR-031).

**Inventory (verified 2026-12-26):**
- Behavior/prescription layer is **already separated** by ADR-026:
  `WorkoutTemplate.type` + `hiit_format` is the track switch; strength surfaces
  are gated on `progression_enabled`; HIIT sessions never anchor the phase
  clock.
- Result layer is **partially separated**: strength writes `SetLog`; HIIT
  formats write `amrap_result` JSON (plus `BenchmarkResult` for curated
  definitions). `HistoryScreen` has exactly one `if (s.amrap_result)` block
  that renders HIIT rounds inside the otherwise shared screen.
- UI layer is **shared with format branches**: `HistoryScreen`,
  `PostWorkoutScreen` (`(isAmrap || isForRounds)`), `PreWorkoutScreen` (recap
  built from `api.getSessionSetLogs(last.id)`, `SetLog`-only) and `HomeScreen`
  (phase tile gated). `BenchmarkScreen` is the first HIIT-only surface.
  `App.tsx` has one `View` union and a `viewToTab` mapping — there is no
  separate HIIT tab or navigation tree.

**Open questions:** what "summary page" means (pre-workout preview,
post-workout summary, or History detail); whether it replaces the History tab's
`amrap_result` block; whether the tab bar gets a HIIT tab; what mixed users
see; whether "separate completely" means duplicating shared screens or just
routing to a HIIT-specific summary component; and how this interacts with step
6 (HIIT history/graph) and the ADR-031 last-attempt recap.

**Settled 2026-12-26 (ADR-032, option A):** not a complete separation — just
**pre- and post-workout summary modules built specifically for the HIIT
section**, routed by the loaded template's track. Shared Home, History,
tab bar, auth and the single `View` union stay. The HIIT pre-workout module
owns the ADR-031 last-attempt recap; the HIIT post-workout module owns HIIT
result/practice logging. `HistoryScreen`'s `amrap_result` block stays for now.
Open questions about which summary / HIIT tab / mixed users are closed by this
choice; step 6 (HIIT history/graph) remains a separate unbuilt item.

**Status:** settled 2026-12-26 (ADR-032), not implemented. No code yet.

### User-created exercises / HIIT workouts outside the benchmark standard (under discussion, 2026-12-26)

**User direction 2026-12-26:** "We will have to talk through allowing users to
still create their own exercises outside of this standard. There will be no
way to accurately track progression for users that are creating their own HIIT
workouts." The owner-only benchmark library is settled (see the taxonomy and
global-library entries); what user-built work gets is **not** settled.

**Inventory (verified 2026-12-26):** custom exercises already ship —
`ExerciseLibrary.is_custom`, `POST /api/exercise-library` (sets
`is_custom=True`), `DELETE /api/exercise-library/{id}` restricted to custom
rows, and `CustomExerciseCreateScreen`. Users can also already build their own
HIIT templates via `TemplateEditorScreen` (`type=hiit`, `hiit_format` amrap /
for_rounds). `POST /api/benchmark-workouts` is admin-only. The
`WorkoutTemplate.benchmark_workout_id` link exists in the backend schemas and
`_template_out()`, but `frontend/src/types.ts`' `WorkoutTemplate` /
`WorkoutTemplateUpdate` interfaces do **not** declare it — a small type
propagation gap, not a capability gap. User-built templates therefore have no
`benchmark_workout_id` and no `BenchmarkResult` path; they still write
`amrap_result` JSON, so history renders but no comparable retest delta exists.

**Capability check (verified 2026-12-26, user question "could they see what
they logged last time?"):** yes for the **History tab** — `PostWorkoutScreen`
saves `amrap_result` on the session and `HistoryScreen` parses it into
per-exercise rounds and per-round weight/reps/distance. No for the
**Ready-screen "last time" recap**: `PreWorkoutScreen` builds it from
`api.getSessionSetLogs(last.id)` and
`GET /api/exercise-names/last-session` reads `SetLog` only, so a HIIT session
(with no set logs) yields an empty recap. The Home progress graph
(`GET /api/exercise-names/progress`) has the same `SetLog`-only limitation.
This is two-track plan step 6 (HIIT history and graph), still unbuilt — do not
claim the recap works for user-built HIIT workouts.

**Refinement 2026-12-28 (user — under discussion, no code):** the user is
building Askeo primarily for himself and wants it usable **freestyle**: users
can build their own **traditional strength** or **HIIT** workouts and "do
their own thing," with a separate **program side** for people who want to
follow along without building their own workouts. This reframes the earlier
"no way to accurately track progression for user-created HIIT workouts"
concern into a product split:
- **Freestyle side:** user-built `type="strength"` (mainly compound lifts,
  few isolations, plus traditional cardio like 10 min stair stepper or
  10 min walk/run) and user-built `type="hiit"`. Traditional strength
  templates already get `model_picker` / `BlockState` progression for free;
  user-built HIIT templates write `amrap_result` and have no retest delta.
- **Program side:** the owner-curated `BenchmarkWorkout` catalogue +
  `BenchmarkResult` + instantiation path (ADR-027..030), i.e. the
  Names/Places/Seasons structure with significance and per-attempt recap.
  This is the "follow along" track, not a restriction on the rest of the app.

Grounded inventory (verified 2026-12-28): custom exercises and user-built
strength/HIIT templates already ship; `measurement_type="distance"` handles
distance cardio with a last-session summary and no weight prescription;
`CardioLog` endpoints exist. What is missing for the freestyle vision:
HIIT history/recap/graph (step 6), explicit freestyle-vs-program framing in
the UI, and per-attempt notes/tags for freestyle sessions if the user wants
the same mental picture there. Cross-reference: "Benchmark workout taxonomy /
workout-definition foundation" — ADR-037 settled the program side as Names =
HIIT measuring stick, Places = traditional strength measuring stick, Season =
quarterly HIIT/Traditional hybrid; freestyle covers user-built traditional
compound + traditional-cardio days and user-built HIIT.

**Open questions:** whether user-created HIIT workouts stay log-only (no
progression claims) or get an explicit "not tracked / no progression" label;
whether custom exercises remain available inside curated benchmark workouts
(which would break fixed-definition comparability) or are restricted to
user-built templates; whether the template editor should hide or warn about
the HIIT track for user-built workouts; and whether this changes the settled
"no equipment restriction" direction (ADR-026).

**Status:** under discussion, 2026-12-26. No code. Related: the superseded
"Free Style HIIT" refinement under "Modality-aware progression / kettlebell
users" and the settled structured-routine requirement.

### Season social board / cross-user competition (under discussion, 2026-12-26)

**Idea (user, "eventually in the future"):** once Seasons are logged per user,
each user doing the benchmark and logging it posts to a social board, creating
a competition among all users. Explicitly a future feature, not part of the
current benchmark-taxonomy or HIIT-library build.

**What exists today:** ADR-028 keeps Season results per-user; there is no
social, feed, leaderboard, sharing or cross-user read path of any kind. The
global HIIT library entry's "whether scoring/leaderboard is in scope" open
question is now owned by this entry. `GET /api/exercise-names/progress` and
`/api/exercise-names/last-session` are per-user and read `SetLog` only.

**Open questions:** what exactly gets posted (score, Rx/scaling, timestamp,
workout name); privacy and opt-in defaults; whether the board is global or
per-season/per-workout; ranking rules across scaled vs Rx results; moderation
and deletion; and whether it needs a new feed table or can aggregate existing
per-user results.

**Status:** under discussion, 2026-12-26. Deferred future feature; no code.

### Program-side volume score, required attempt weight and workout variants (settled 2026-12-30, ADR-055; scoring implemented)

**Idea (user):** weight is a required value for every exercise/round on the
program-side result screen; entering 0 (bodyweight / no added load) is scored
as **1 lb nominal** — nobody lifts a 1 lb weight, so 0 can never collide with
a real load. A weight increase must be visible in the retest delta, and the
weight used must be visible in the user's history.

**Settled direction in discussion (not yet coded):**
- One volume score for every program workout, amending ADR-040 ("Names keep
  total reps") and ADR-054: `Σ (effective_weight × actual_reps)` for rep rows
  and `Σ (effective_weight × actual_distance_m)` for distance rows, with
  `effective_weight = actual_weight if > 0 else 1`.
- Delta stays derived: `score_value − previous score_value` within the same
  workout and scaling (ADR-029). Do not fold delta into the score — that makes
  a score depend on history and breaks like-for-like retests and idempotent
  re-saves.
- No `BodyWeightLog` lookup, no blocked save, no bodyweight snapshot. 0 is a
  label ("Bodyweight" / "no added load") in capture and history only. Reason:
  substituting ~200 lb would display as a 200 lb lift and drop a score when a
  user loses bodyweight without changing their workout.
- `conditions` keeps the raw 0 plus reps/distance so the Last time recap shows
  "Bodyweight" rather than a fake lb figure.

**Settled 2026-12-30 (option A):** a body-weight version and a geriatric
version of each workout are **separate curated `BenchmarkWorkout` rows**, each
with its own fixed `definition` (ADR-041 stays clean). They share the same
verse/passage (`significance`) and `commentary`, but use different exercises.
A **flag in the user's profile** decides which version they get. Owner will
curate `John (body weight)` for people without equipment and a geriatric
`John` version. The 0→1 lb rule stays necessary: someone can still do 0 on a
last round or on one exercise.

**What exists today:** `_score_from_amrap_result` uses `mode="reps"` for Names
and `mode="volume"` for Places; `HIITPostWorkoutScreen` renders a per-round
weight input only when `ex.start_weight` is non-zero, so John (no prescribed
weight, ADR-054) never shows one; `_conditions_from_amrap_result` stores
per-round weight/reps/distance and the Last time recap shows `topWeight` in
hardcoded `lbs`. `BodyWeightLog` (`weight_lbs`, `logged_at`) is a Settings
body-composition tracker, unrelated to scoring. ADR-041/046 keep standards
fixed once released.

**Implementation details (technical, no product decision pending):** the
profile flag's storage (new AppSetting vs user column) and who can change it;
version-aware rotation/selection; whether the 1 lb nominal applies to distance
rows too; how the recap labels a 0-weight row for metric users. Version rows
themselves are owner curation writes, not an app build.

**Status:** scoring half implemented 2026-12-30 (ADR-055, hold lifted);
version rows are owner curation writes and the profile flag + version-aware
selection remain a later build. The earlier A/B/C/D bodyweight-substitution
menu is retired. The 0→1 lb rule and per-version history are settled, not open.

### Strength template for a Place (under discussion, 2026-12-31)

**Idea (user):** "we need to talk about how we are going to build template for a
place. I need a strength template like in this program that works just like my
traditional templates already do". A Place is the program side's **traditional
strength measuring stick** (ADR-037, e.g. Jericho 7×7 bench/deadlift/back
squat). The user wants its strength template to behave like the freestyle
`type="strength"` templates built in `TemplateEditorScreen` /
`CustomWorkoutBuilderScreen`. Which layer "works just like" refers to was open;
**closed 2026-12-31** (see Settled below).
**Scoping note (user, 2026-12-31):** "in this program" means the **local
owner-only curation form** (`scripts/benchmark_curator.html` at
`http://localhost:8787`, served by `scripts/benchmark_curator.py`) used to
build the exercises. Its Format dropdown offers only AMRAP and For Rounds —
there is no traditional template option. No matching named source existed in
`session_search` or the repo.

**Grounded inventory (verified 2026-12-31 against live code):**
- **Instantiation already produces a traditional-shaped template.**
  `POST /api/benchmark-workouts/{id}/instantiate` (`backend/main.py:5385`)
  sets `type=RoutineType.strength`, `hiit_format=None`,
  `time_limit_seconds=None`, `round_count=None` and
  `benchmark_workout_id=<id>` for `group_type="place"`, then writes real
  `ExerciseEntry` rows (`sets_target`, `reps_target`, `start_weight`,
  `per_set_data`, `rest_seconds=90`, `order`) resolved from the curated
  `definition.movements`. Idempotent per user, one link per definition.
- **The logging path is already the traditional one.** `App.tsx` resolves
  `selectedTemplateType` from `GET /api/templates/{id}`; anything not `"hiit"`
  goes `PreWorkoutScreen` → `ActiveWorkoutScreen` (set grid, `SetLog` with
  effort/form quality/warmups) → `PostWorkoutScreen` → `HistoryScreen`.
- **The coach/progression path is deliberately off.** `_progression_enabled`
  (`backend/main.py:3283`) returns `False` for any template carrying
  `benchmark_workout_id`, so no session targets, no `calculate` prescriptions,
  no FOUNDATION pill, no phase clock anchoring or advancement prompt. This is
  ADR-041/044 (fixed benchmark prescriptions, no progression suggestion,
  immutable standard); ADR-045 Pro gating is a separate seam.
- **Scoring is Place-specific.** `end_session` calls `_bind_place_result`
  (`backend/main.py:5295`) for a `type="strength"` benchmark template: Σ
  `actual_weight × actual_reps` over non-warmup `SetLog`s, idempotent on
  `session_id`, `scaling="rx"` hardcoded, `conditions` grouped by
  `exercise_entry_id`. `PostWorkoutScreen` renders a scaling picker for
  benchmark templates, but the Place binder never consumes it. Names bind via
  `PATCH /api/sessions/{id}/amrap-result` instead.
- **Program content lives on the HIIT screens only.** Verse/passage +
  commentary, Rx standards, Start Warmup, GIF tiles and the last-time benchmark
  recap (ADR-032/034/036/053) are in `HIITPreWorkoutScreen` /
  `HIITPostWorkoutScreen`. `PreWorkoutScreen` builds its recap from
  `api.getSessionSetLogs(last.id)` and `/api/exercise-names/last-session`
  (`SetLog` only), so a Place gets the ordinary last-set recap but none of the
  curated significance or per-attempt conditions/tags. `BenchmarkScreen` still
  describes the catalogue as "Repeatable HIIT workouts" under "HIIT
  Progression".
- **Curation shape is HIIT-shaped.** `scripts/benchmark_curator.py` +
  `.html` allow `group_type="place"` but always build a `definition` with
  `hiit_format` (amrap/for_rounds), `time_limit_seconds`, `round_count` and
  `movements` of `{exercise_library_id, reps, weight, sets?, distance?}` plus
  `rx_standards` free text, `scaling_options`, `significance`, `commentary`
  and 4-key `focus_weights`. For a Place, instantiate ignores the format/time/
  round fields except `rounds = definition.round_count or 1` as each movement's
  **default set count** — so a 7×7 Place needs `sets: 7` per movement, with
  `hiit_format="for_rounds"` and `round_count: 7` if that default is wanted.
  `POST /api/benchmark-workouts` is admin-only; there is no edit/delete
  endpoint (ADR-046 phased lock, fresh rows during the build).
- **Narrowed to the form (verified 2026-12-31):** `HIIT_FORMATS =
  ("amrap", "for_rounds")` in `benchmark_curator.py:23` and
  `build_payload()` rejects anything else at line 122; the `<select
  id="hiit_format">` in `benchmark_curator.html:109` has exactly those two
  options. `collect()` sends `hiit_format` regardless of `group_type`, and
  `formatLine()` renders only "AMRAP N:00" / "For Rounds — N rounds" into the
  live App preview; the preview's Ready and Result views are HIIT-shaped
  (Rounds, "Weight used (lbs)", Start Warmup, "N volume" score note). The
  movement row already has a **"Sets (Places)"** input (`html:453`), so a Place
  can carry `sets` per movement today, but nothing in the form surfaces a
  traditional template shape. `BenchmarkWorkoutCreate` / `create_benchmark_workout`
  (`main.py:5028,5107`) validate only `group_type` and `focus_weights` —
  `definition` is free-form JSON, so no backend schema change or Alembic
  revision is implied by a new format value.
- **Live state:** `/healthz` 200, `/api/version` `5018187`
  (2026-12-30T02:02:55Z), clean tree. Production catalogue has 1 curated
  workout (John, a **Name**); zero Place rows exist to test against.

**Settled (user, 2026-12-31, option A → ADR-056):** the earlier A/B/C menu is
retired. A Place keeps the fixed standard and no phase engine (ADR-041/044;
option B rejected), the curated Ready/Result surfaces move onto the
`type="strength"` path, and **option C's template-editor authoring path is not
the direction** — definitions stay owner-curated through the admin-only API
(ADR-027/030/046). The gap is specifically that the curation form cannot
express a traditional strength template. **Closed open questions:** (1) what
"works just like" means and (5) what "this program" refers to. ADR-056 records
the settled decision; the form's shape is still under discussion.

**Settled (user, 2026-12-31, option A → ADR-057):** the form-shape menu is
retired too — derive the traditional template from `group_type="place"`,
"just like in the traditional template I already have": named exercises, each
with `Set 1/2/3` rows of `[weight] [reps] [effort] [form quality]` and rest
timers between sets (example given: Dumbbell Goblet Squat, Dumbbell Deadlift,
3 sets each). **Field mapping (grounded, no code):** `TemplateEditorScreen`'s
set rows are weight + reps with Add/Remove Set and an exercise-level rest
override (`TemplateEditorScreen.tsx:1146-1189`, `:833-853`); effort (1-10)
and `form_quality` are `SetLog` columns captured by `SortableExerciseCard`
during execution, and the rest timer reads `ExerciseEntry.rest_seconds` /
`global_rest_seconds` — none of these are authored in a definition, so the
Place gets them for free via the traditional path it already uses. ADR-057
settles the per-set array in `definition`, the App preview's traditional
views, and that no migration is needed. **Closed narrowed questions:** (1)
form expression, (2) required `sets` / hidden HIIT inputs, (3) traditional
preview views, and (4) module vs branches (deferred to the implementation
sequence).

**Settled (user, 2026-12-31, option A → ADR-058; slice A authorized and
built):** Places are **not time based** — no format, time cap, rounds, clock or
rest timer; users take as much rest as they need. `instantiate_benchmark_workout`
writes `rest_seconds=0` for Places (the rest timer only starts when `rest > 0`
and gates exercise expansion while running). **The only benchmark is weight and
reps** (Σ weight × reps volume, ADR-040/055). Effort, form quality and all
pre/post notes are **history data, not authored**, and must all appear on the
Place pre-workout summary so the user sees a clear picture of how the last
workout went; curated Rx standards / verse / commentary also move onto the
strength Ready screen (ADR-056 part 2). No phase vocabulary or duration on a
Place Ready screen. ADR-058 supersedes ADR-057's rest-seconds override.

**Implementation status (2026-12-31, slice A):** built and locally verified —
curation form's `group_type`-derived traditional set grid with Add/Remove Set,
traditional Ready/Result App previews, `build_payload` per-set definition shape
(`hiit_format`/rounds/time cap null), `instantiate_benchmark_workout` per-set
array + `rest_seconds=0`, `PreWorkoutScreen` "Last time — full picture" with
per-set weight/reps, effort, form quality and all pre/post notes, curated
content block, `SessionHistory` type propagation, a backend instantiation test
and a registered frontend contract gate. 200 backend / 61 frontend tests,
`tsc --noEmit` clean, build OK. **Deployed 2026-12-31:** `scripts/deploy.py`
full pipeline, `/api/version` `013aee4` on both domains, health/smoke OK,
Alembic `0008_coach_notes` applied in production. **Shipped to TestFlight
2026-12-31:** build 1.0 (23), `Askeo-1.0-23.xcarchive`, `index-nTE_iysE.js`,
ASC `fb8ab3fb-d349-48e1-805a-c22c3e048161`, external `IN_BETA_TESTING`,
beta review `APPROVED`. On-device test of the Ready screen pending.

**Open questions:** (1) whether a Place result's scaling picker feeds
`BenchmarkResult.scaling` (ADR-029 like-for-like deltas; ADR-056 assumes yes,
`_bind_place_result` still hardcodes `"rx"`); (2) Place post-workout capture of
atmosphere / quick tags into `BenchmarkResult` (unwired); (3) whether the
in-app curated surfaces stay as `PreWorkoutScreen` branches or become a
Place-specific module.

**Status:** design settled (ADR-056/057/058/059/061); slice A implemented, tested and
deployed to the backend 2026-12-31, with the ADR-059 distance/time fix and the
ADR-061 time-only sprint standard following, and build 1.0 (23) shipped the
web bundle to TestFlight 2026-12-31. Canonical item here;
one-line pointer in `TODO.md` →
"Future work (unbuilt)".
Cross-references:
"Benchmark workout taxonomy / workout-definition foundation" (ADR-037..041),
"Program-side volume score" (ADR-055), "Separate HIIT summary side"
(ADR-032). ADR-056/057/058/059/061 hold the settled direction, the traditional
set-grid shape, the not-time-based / last-attempt-summary rules, and the
distance/time treatment (ADR-061: sprint sets need only a Time standard —
distance is logged by the user). Place scaling + post-workout capture remains
open; the sprint scoring / finisher design questions are on hold.

### Coach notes box for curated workouts (under discussion, 2026-12-31)

**Idea (user):** "Maybe just a coach notes box. Just a little personal touch."
Sample voice, verbatim: "Today we have a Traditional Strength day that includes 6
strength exercises and 1 cardio exercise. The benchmark of this workout is
weight increase for the strength exercises, and avg time for the sprints. The
benchmark is not based on time of how fast you complete this workout, so take
the rest as needed and focus on your form. My advice to you is to stick with the
same weight for all 3 sets of each exercise so you will have a easy progression
model to base on every time you do Jericho." Applies to curated workouts
(Names / Places / Seasons), not just Places; "maybe" — not settled intent.

**Grounded inventory (verified 2026-12-31):**
- `BenchmarkWorkout` has **no notes column**: `name`, `group_type`,
  `season_label`, `event_label`, `quarter`, `rx_standards`, `scaling_options`,
  `definition`, `significance`, `commentary`, `focus_weights`, timestamps.
  `CoachMessage` is a different thing — per-session generated coach messages
  (`role`, `content`, `session_id` FK), not curated workout content.
- **Attached-content precedent (ADR-041/046/053):** `significance`
  (verse/passage) and `commentary` (owner's commentary) are correctable after the
  release lock, never enter scoring/deltas. Curated in two textareas, sent by
  `build_payload`, and rendered as separate blocks on `HIITPreWorkoutScreen`
  (`:131-141`) and `PreWorkoutScreen` (`:427-446`), with the App preview's Ready
  view mirroring both. A "Coach Notes" box would follow this exact pattern.
- **Code cost of a new column:** numbered Alembic revision after `0007_auth_tokens`
  plus the SQLite `cols()` guard in `main._run_migrations()` (the `commentary`
  guard is at `main.py:412`), `BenchmarkWorkoutOut` / `BenchmarkWorkoutCreate`,
  a curation-form textarea + `collect()` + `build_payload()`, a preview block,
  `BenchmarkResultsOut.workout` propagation, and a block on both Ready screens.
  No code today.
- **Display surfaces available:** Ready / pre-workout (both tracks), Benchmarks
  list card (only `rx_standards` renders there today, `BenchmarkScreen.tsx:183`),
  result screen, curation App preview.
- **Two tensions in the sample:** (1) ADR-044 says "no progression suggestion on
  the program side; last-time summary only". Owner-written editorial prose is not
  a computed +5 suggestion, but "My advice to you is to stick with the same
  weight..." is prescriptive, so this is either a clarification of ADR-044 (static
  curated voice) or a revision. (2) The settled score is Σ weight × reps volume
  (ADR-040/055/058) with avg speed for distance sets (ADR-059); the sample's
  "weight increase ... and avg time for the sprints" describes a different
  benchmark. Free prose can say anything, but it may contradict the score the
  user sees.

**Open questions (closed 2026-12-31 by ADR-060):** attached content (not the
immutable standard); shown on both Ready screens and the curation preview, not
the Benchmarks card; ADR-044 clarified as *computed* advice vs static curated
prose, note is free prose with no score validation; per-workout curated text;
field name `coach_notes`, complementing (not replacing) `commentary`. The
sample's "weight increase … avg time for the sprints" wording is stored
verbatim; aligning it with the settled volume/avg-speed score is a content
edit, not a code change.

**Status:** settled (ADR-060) and implemented 2026-12-31. `coach_notes` is an
attached-content column (Alembic `0008_coach_notes` + SQLite guard), curated in
the form as "Coach Notes (personal touch + what this benchmark measures)" and
shown in the settled order on both Ready screens and the App preview:
Verse → Commentary → Coach Notes → Rx → history. No change to the immutable
standard, score or ADR-044's no-computed-suggestion rule. No open questions
left on this item. Canonical item here; one-line pointer in `TODO.md` →
"Future work (unbuilt)". Related: "Strength
template for a Place" (ADR-056..059), "Benchmark workout taxonomy /
workout-definition foundation" (ADR-041/044/053).

### Global HIIT workout library + HIIT of the Day (under discussion, 2026-12-25)

**Idea:** a CrossFit-style competitor surface: an owner-curated HIIT workout
database available to all users, with the app cycling through a "HIIT of the
Day" workout. The traditional strength/block-periodization progression model
stays as-is.

**What already ships (verified 2026-12-25):**
- `WorkoutTemplate.type` accepts `strength` / `hiit` / `active_rest`;
  `hiit_format`, `time_limit_seconds`, `round_count` columns exist.
- `TemplateEditorScreen` offers HIIT with AMRAP (time limit) and For Rounds
  (round count); `ActiveWorkoutScreen` has countdown / count-up timers,
  `PostWorkoutScreen` saves `amrap_result`, `HistoryScreen` renders rounds.
- `HomeScreen.getDailyQuote()` already does deterministic date-hash rotation —
  a precedent for daily selection.
- TODO.md "HIIT / Workout Template Structure" is a **separate**, unbuilt item
  about gym-specific template folders; this item is about a shared global
  library, and its "build a couple HIIT workouts" intent belongs here.

**Settled 2026-12-29 (user — composition rule):** the rotation is
deterministic and the **same for all users** (answers the step 9
"same workout for all users each day vs per-user rotation" open question).
Beyond scheduling, the owner wants a **formula for how workouts are built**:
each Name and Place is deliberately catered to be "a piece of the pie", so
that all workouts together represent a full, well-rounded exercise system
with balance across the whole program. Grounded inputs: the HIIT exercise
audit's `movement_pattern` / `equipment` / `category` distributions and the
already-settled week-level whole-body balance concern (ADR-038/039).
**Open question:** whether balance is enforced per workout (every workout
covers the full body) or across the whole set (each workout has an assigned
emphasis, and the catalogue's distribution is the balance target). No code
until scoped; canonical item for this idea is here.

**What is missing (no code today):**
- **Depends on "Benchmark workout taxonomy / workout-definition foundation"
  above** — the global library needs a canonical workout definition (family,
  fixed loads/reps/standards, Rx/scaling) before any curated workout can be
  built or retested.
- Templates are per-user (`user_id`, `context_id`); there is no global/curated
  workout table, admin curation endpoint, or seeding path.
- No daily-rotation logic, "of the Day" UI, or endpoint.
- `intervals` exists in the model/comment/types but has no editor or execution
  branch; "For Time" / fixed-workout is also unbuilt.
- No HIIT progression or scoring; the progression engine is strength-only.

**Format inventory / build requirement (user, 2026-12-29 — open scoping):** the
owner asked to see the other HIIT formats with definitions on the curation
tool, and wants the app built to *use them properly*, not just display them. A
"HIIT format reference" card now ships in `scripts/benchmark_curator.html`
covering AMRAP and For Rounds (built), EMOM, Tabata, Intervals (reserved
`intervals`), For Time/RFT, Chipper, Ladder, Max-effort test, Skill/Practice
(ADR-031 reserved `skill`), Partner/relay and Buy-in/buy-out — each with its
clock, work/rest structure and score axis. A separate live **App preview**
card on the same page renders the typed definition as it will appear in the
app (three switchable views: Benchmarks list, Ready / pre-workout, Result
entry), mirroring the real screen copy. It is a static mock — nothing is
executed or saved there. **No new format is selectable or built.** Adding one
is not a dropdown change: `hiit_format` is a free String
(no migration), but every format needs curation fields (work/rest seconds,
interval count, ladder structure or time cap), a timer-driven execution screen,
a result shape, and a score + retest-delta rule. `_score_from_amrap_result`
only computes total reps (Names) and Σ weight×reps (Places); an unhandled
`hiit_format` falls through to strength set logging. **Open, one at a time:**
which format family to build first, what each one's score axis is, and whether
`intervals` is one parameterized format or several distinct values. Record each
settled answer as an ADR before building (no code until scoped).

**Settled 2026-12-26 (user):** the library is **owner-only**. "Us building
these workouts and adding them to the app and people just being able to see it
and do the workout. No one will be able to create and add to this database."
Users are viewers/performers of curated workouts, never contributors.

**Settled 2026-12-29 (user — incremental curation):** the owner will
produce Names, Places, verses and passages gradually ("not going to be able
to produce 30-40 of them in a day or even in a week"). **The framework must
be built around a partial, growing catalogue** and workouts inserted as each
is ready. This is already the ADR-039 direction ("identified first, then a
couple built, phased toward 30-40"). Grounded facts: each `BenchmarkWorkout`
is an independent row (unique name, self-contained `definition`) with no
cross-references or ordering dependency, so insertion works in any order at
any time; the local curation form writes via admin-only
`POST /api/benchmark-workouts` and the Benchmarks screen reads the catalogue
dynamically, so **inserting a workout is a data write, not an app build or
TestFlight upload**. Prerequisite: production Postgres needs the next deploy
for the `significance` / result-capture columns. The step 9 rotation must
select from whatever rows exist, with empty/partial states and no assumption
of a full 24-40 workout cycle; `BenchmarkScreen` already shows an empty
state. ADR-038's 2:1 weekly emphasis will repeat the few available workouts
early on, which is fine during the build — retest cadence only becomes
meaningful as the pool grows.

**Settled 2026-12-29 (ADR-047 — composition rule):** every week must cover
**upper body, lower body and cardio**; an even number of workouts should
represent each group equally, with a **tagged system** to accomplish it, so
the rotation can vary combinations while always hitting all three. Focus
tags (`upper` / `lower` / `cardio`) live on `BenchmarkWorkout` alongside
`group_type`; the 3 weekly slots must cover all three while honouring ADR-038's
2:1 Name/Place emphasis (two independent axes: modality vs body focus).
Counts by tag should be visible during incremental curation.
**Settled 2026-12-29 (ADR-048 — weighted tags):** the tag shape question is
resolved by a **weighted focus vector** across upper/lower/cardio, so a
workout like Jericho can be mostly lower body while still contributing upper.
Catalogue balance becomes **equal summed weight per tag** (not equal row
counts), and weekly coverage becomes a weighted threshold on the 3 slots'
combined weights. Weighted totals should be visible in the curation tool so
the owner can see which group is underweight while inserting workouts
incrementally. **Settled 2026-12-29 (user):** that coverage display is an
**advisory curation aid** — as workouts are built, the owner sees if the
catalogue is heavy on lower, upper or cardio and adjusts by choosing what to
build next. No automatic rebalancing, no hard curation gate, no enforcement
(consistent with ADR-046's shared-rule approach).
**Settled 2026-12-29 (ADR-049):** weight representation is **percentages
summing to 100** (`{"upper": 30, "lower": 60, "cardio": 10}`), entered as
three numeric curation-form inputs with validation; catalogue balance is the
equal summed percentage per tag. **Settled 2026-12-29 (ADR-050):** the weekly
coverage threshold is **each tag ≥ 100** across the 3 slots (300 points/week,
a proportional third per focus), with the graceful fallback picking the best
available combination when the partial pool can't satisfy it. The composition
rule is fully specified; no focus column or rotation code exists yet.
**Settled 2026-12-29 (ADR-051 — exercise-layer simplification only):**
**one classification per exercise** (`upper` / `lower` / `cardio`), no
multi-tag or weighting at the exercise level, mapped from the library's
existing single-valued `movement_pattern` / `muscle_group` / `category`
fields (jump rope = `cardio`, not also lower). **The workout-level weighted
tag system stays**: `focus_weights` percentages summing to 100, equal summed
percentage per tag, weekly ≥100 per tag with graceful fallback. Two distinct
layers — an exercise has one class, a workout has a weighted vector. The
`focus_weights` column, migration, percentage curation inputs, coverage
totals and weighted rotation logic are still part of the build.

**Grounding 2026-12-29 (how to get the exercise classification):** audited
all 1384 `exercise_library` rows. `muscle_group` alone gives 855 upper,
316 lower, 37 cardio, 176 unmapped (all `waist`). `movement_pattern` alone
gives 722 upper, 249 lower, 89 cardio, 324 unmapped (mostly `core_*` /
`mobility_*`). Preferring `muscle_group` then falling back to
`movement_pattern` gives 874 upper, 323 lower, 42 cardio, **145 still
unmapped** (core/mobility) and **86 conflicts** where the two disagree (e.g.
`band straight leg deadlift` is `back` + `hinge_compound`; stretches tagged
`cardio_plio`). `category` adds cardio (43) and plyometrics (24). The
HIIT-usable subset (525 rows) is 459 strength / 42 cardio / 24 plyometrics.
**Under discussion:** add an explicit single classification column to the
exercise database (authoritative, needs a backfill), or derive it from
`category` / `muscle_group` / `movement_pattern` with an override list for
the ambiguous core/mobility cases. No code until scoped.

**Grounding 2026-12-29 (filter vs backfill, and core):** a **query-time
filter** over `category` / `muscle_group` / `movement_pattern` needs no
backfill. Tested a 4-class mapping (`upper` / `lower` / `core` / `cardio`):
it classifies **all 1384 rows with 0 unmapped** — 814 upper, 275 lower,
202 core, 93 cardio. Adding `core` is what resolves the previously unmapped
`waist` (176) and `core_*` rows. On the 516 circuit-usable exercises the
pool is 229 upper, 120 lower, 104 core, 63 cardio (upper-heavy, ~20% core),
which is a different distribution from the intended workout-level mix.
**Settled 2026-12-29 (ADR-052):** four focus classes `upper` / `lower` /
`cardio` / `core`, with a **catalogue ratio target of 30/30/30/10** of summed
`focus_weights` across all workouts (advisory, no gate). `focus_weights` is a
4-key vector summing to 100; individual workouts and weeks may vary. The
**~10% weekly tolerance, the rotation algorithm and the weekly threshold are
deferred** to the step 9 build; ADR-050's ≥100-per-tag rule is suspended (not
deleted) until then. For now the owner curates against the 30/30/30/10 total
by hand, with the coverage/ratio display as the aid. No code until scoped.

**Open questions:** home-screen card vs replacing workout selection; which
HIIT formats to ship first; how "competitor to CrossFit" bounds the product
scope; and **what "progression" means for HIIT** (see below).
Scoring/leaderboard scope is now owned by the separate "Season social board / cross-user competition" entry
below (deferred future feature).

**HIIT progression research (2026-12-26, web):** CrossFit-style training does
not use linear/double progression for WODs. It uses **benchmark / retest
workouts** — named, fixed tests (Girls, Heroes, The Open) whose reps, loads and
movement standards stay identical — and logs date, score (time for RFT,
rounds+reps for AMRAP, max load), Rx/scaling, standards and subjective notes,
then compares like-for-like retests. CrossFit's own coaching guidance says
improvements should be measurable (workout times, weights lifted, repetitions),
with weekly/biweekly repeats or quarterly testing blocks, tracked in SugarWOD,
Beyond the Whiteboard, Wodify or a spreadsheet. Strength work inside CrossFit
*does* use linear progression (weight for a given rep count), and skills use
progression ladders. So the analogue for HIIT is **benchmark retesting /
score-over-time**, not +5 lb increments. Candidate models to discuss: (A)
benchmark retest with delta display, (B) a density/intensity ladder (more
rounds/reps, less rest when a score improves), or (C) user-defined rules per
workout/exercise. **User agreed 2026-12-26** that HIIT-style workouts should
use HIIT-style progression.

**Structured-routine requirement (user, 2026-12-26):** to make retests
comparable, HIIT templates must be structured routines (defined exercises,
reps, rounds, loads, standards) — this matches the benchmark requirement that
the test stays identical. Random/free-form kettlebell workouts are explicitly
not the goal. CrossFit also has strength days (form work, pushing weight), so a
**HIIT strength-day format** is proposed under `type="hiit"` rather than a
second top-level `strength` type; whether that day uses block periodization or
its own benchmark (e.g. max load) is open.

**Status:** under discussion, 2026-12-25. No code until these are settled and
the ordered plan is approved. The user wants the questionnaire / UI-bug /
clone / image-upload cleanup first.

## Cardio quick-log: external cardio into History/streak, retire standalone backend (under discussion, 2026-12-31)

**Status:** **under discussion** (reframed 2026-12-31), **implementation not
authorized** — no code. ADR-068's "retire everything" direction is paused
pending this re-evaluation; this is the single canonical entry for the idea.

**Question (owner):** "Can you look at that cardio tile on the home page. What
is that, just a freestyle log of a cardio session?"

**Grounded inventory (verified 2026-12-31):** `HomeScreen.tsx:540` tile ->
`App.tsx:631` `view === "cardio"` -> `CardioScreen.tsx` (preset type chips,
required minutes, optional miles, notes, live estimated pace, "Recent Logs"),
`viewToTab` maps it to the History tab (`App.tsx:89`). Backend: `cardio_logs`
table (`models.py:244-260`), `CardioLogCreate` / `CardioLogOut`
(`main.py:858-885`) and `GET`/`POST`/`DELETE /api/cardio` (`main.py:5164-5257`);
`pace_min_per_mile` derived on read; `DELETE` has no UI control. Debug session
output carries a `cardio` array (`DebugCardioItem`, `main.py:4576-4593`,
`:4651-4653`). No session, SetLog, template, progression, score or retest link;
does not feed streak/load/volume. `session_id` never set by the UI; **0
production rows**. Screen is light-themed in a dark app, hardcoded miles,
`alert()` feedback, no Back button. Shipped in build 1.0 (2) as "Cardio
Logging". No backend tests reference the cardio log endpoints.

**Reframed direction (owner, 2026-12-31, verbatim):** "I guess this time could
serve as someone who does external cardio from the app and wants to add it here
for logging purposes, but doesn't want to create a workout in a template just
to put a run. Can we use this to log a history and tie that into the streak,
then get rid of the current backend." Interpretation: keep a lightweight
"log a run without building a template" entry point, write it into the normal
session/history path so it counts toward the streak, and retire the standalone
`/api/cardio` backend. This is a hedged direction, not a settled decision.

**Grounded feasibility (verified 2026-12-31):** `SessionCreate.template_id` is
already optional (`main.py:724-728`), `WorkoutSession.template_id` is nullable
(`models.py:185`), `POST /api/sessions` + `POST /api/sessions/{id}/end` work
without a template (no phase clock / result binding — `end_session` guards on
`template_id`), `GET /api/sessions` returns `template_name=None`, and
`HistoryScreen` falls back to `Session #<id>` (`:238`, `:283`, `:356`).
`GET /api/stats/streak` (`main.py:2633-2659`) counts **any** completed
`WorkoutSession` (`ended_at is not null`) by distinct `started_at` date, with
no template check — so a template-less session already extends the streak.
No migration is needed for the streak tie-in. **Gap:** `HistoryScreen` does not
render `pre_workout_notes` / `post_workout_notes`, so cardio details placed in
session notes would not show up in History; no `SetLog` rows means the quick
log contributes nothing to volume or the load meter (consistent with ADR-067's
global stats).

**Explicit keep-list (do NOT remove):** `measurement_type='distance'` in
`sync_exercise_library`, `_get_measurement_type()` cardio keywords,
`backend/migration_measurement_type.py`, distance inputs in
`ActiveWorkoutScreen` / `TemplateEditorScreen` / `HistoryScreen`,
`formatAvgSpeed` + units contract, `FOCUS_CLASSES` "cardio" /
`FOCUS_RATIO_TARGET`, and `FitnessProfileIn` `cardio_*` fields. These carry the
ADR-059/061 program-side distance/sprint work.

**Refinement 2026-12-31 (owner, verbatim):** "Yes let's call it external cardio
maybe? Then log run walk bike etc under that section in history". Reading:
provisional feature/section label **"External Cardio"**, with run / walk / bike
(and the other `CARDIO_TYPES`) logged as entries under one "External Cardio"
section in History, rather than each quick log becoming its own `Session #N`
group. This is a hedged naming preference plus a concrete grouping requirement,
not yet a settled ADR or implementation authorization.

**Grounded History mechanics (verified 2026-12-31):** `HistoryScreen` has three
view modes (`by_workout`, `by_date`, `by_exercise`); `groupedByWorkout`
(`:280-290`) keys on `s.template_name || templates[s.id] || "Session ${id}"`,
so a template-less session currently gets its own `Session N` group.
`SessionHistoryOut.template_name` is derived in `list_sessions` from
`s.template.name` (`main.py:2293-2300`) — there is no label field for a
non-template session. `sessionTitle()` (`:355-367`) and `HistoryScreen`'s
session cards would need a label/subtype to show "Run / Walk / Bike" inside an
"External Cardio" group; notes are not rendered in History.

**Open questions:** where the cardio-specific fields (type, duration, distance,
pace) live once `cardio_logs` is retired — session notes (no schema change but
not shown in History), a new `WorkoutSession` column (migration), or nothing
structured at all; whether History needs to label these sessions "Cardio" rather
than "Session #N"; whether the quick log should write `SetLog`s and therefore
feed volume/load; whether a Home tile that opens a logging screen fits ADR-067's
read-only Home rule; removal scope for the old backend (frontend-only vs
endpoints/model/schemas/debug field/relationships); whether Timer/Reminders
stay in the utility shortcut grid; whether "External Cardio" is a History
group name (with subtypes as card titles) or a fourth view mode; what field
carries the label/subtype on `SessionHistoryOut` (a derived virtual
`template_name`, a new session column, or session notes); and whether ADR-068 is
superseded or amended once a direction is chosen.

---

## Daily Bread tile → Ready screen; retire manual "Log a result" (ADR-066, shipped 2026-12-31)

**Owner's question:** "In the exodus, when I click on John or Jericho, it pops a
screen at the bottom of the page that has 'log a result' why do we have that?
Instead of clicking on the daily bread tile takes you straight to the ready
screen. Why would we let a user log a result instead of just capture the result
from a finished workout".

**Root cause:** legacy ADR-029 UI. Before ADR-030 built instantiation, the
catalogue was read-only and `POST /api/benchmark-workouts/{id}/results` was the
only way to create a `BenchmarkResult`; the manual form seeded retest history.
ADR-030/036/055 made results bind automatically from finished sessions (Names
via the amrap-result PATCH, Places via `_bind_place_result` on session end), and
ADR-060 put "Last time" history on the Ready screens. ADR-064 renamed the screen
but left the old panel. Manual logging could write a result with no session and
a typed score, polluting ADR-029's like-for-like deltas.

**Shipped (option A):** tile click instantiates and hands off straight to the
Ready screen; the selection panel, "Log a result" form, "Save result" and
"Start this workout" buttons are gone; copy updated. `POST .../results` remains
as an admin/backfill-only path with no app UI. Curation preview matches
("Daily Bread" header, no history panel, note explains automatic capture).

**Deferred:** separate read-only retest-history view (discussion option C);
server-side hardening of the admin/backfill POST path.

---

## The Exodus vs user-built templates — two separate lanes (ADR-065, shipped 2026-12-31)

**Idea (owner, verbatim):** "I want the exodus program completely separate from a
user that builds their own templates and workouts. I want the user to be able to
do both, but I want them separate from each other. This way everyone can
participate in the exodus and some people will be satisfied with that. Some may
want to also create their own templates to add additional weight training or
their own flavor of HIIT, but they need to be completely separate things."

**Reported defect that prompted it:** John and Jericho appeared in the owner's
"YMCA Nashville" template group. Root cause: `instantiate_benchmark_workout`
picked `Context` by `.order_by(Context.id).first()` (oldest gym context), so
program instances landed in a personal context and `GET /api/templates` +
`WorkoutsScreen`'s context grouping rendered them as editable personal
templates. No cross-user leak; all queries are `user_id`-scoped.

**Shipped (option A):** a system-managed "The Exodus" context for program
instances, a startup guard relocating existing instances, personal-lane filters
on `/api/templates`, `/api/contexts/{id}/templates`, `/api/contexts` and
`WorkoutsScreen`, 403 write guards on templates/contexts/exercises, and stray
relocation on personal-context deletion. `GET /api/templates/{id}` stays for the
start-workout handoff. No schema/migration/ADR vocabulary change.

**Owner's data question:** no deletion needed — John and Jericho are hidden from
the personal lane, relocated into the system context, and remain available in
The Exodus. Deleting them through `/api/templates/{id}` is now blocked (403).

**Deferred:** fully separate execution objects (option B/C); real entitlement
wiring so "everyone can participate" survives `_is_pro` becoming a real check —
do not Pro-gate the program lane.

---

## Program-side live-workout follow-ups (device test, 2026-12-31)

Owner tested TestFlight build 1.0 (23) on device: "The ready screen looks good,
but the live workout has some issues." Four items to pick up tomorrow (user:
"we will fix it tomorrow"). Investigated 2026-12-31; **no code, no deploy**.
**Fix direction changed later the same night by ADR-062:** a dedicated,
non-rotating program-side double progression model supplies auto-expand,
session targets and set targets for Places. Items 1 and 2 are therefore no
longer fixed by gating progression off; items 3 (FOUNDATION banner) and 4
(John's coach notes) are unaffected. The grounded root causes below remain
accurate. Cross-references: "Strength template for a Place" (ADR-056..059/061),
"Coach notes box for curated workouts" (ADR-060), ADR-041 fixed standard and
ADR-044 no progression suggestion on the program side.

### Auto-expand the first exercise in a Place live workout

**Reported:** "I want the first exercise to auto expand".

**Grounded findings:** `ActiveWorkoutScreen.tsx:83` starts
`expandedExerciseId` at `null`. The auto-expand `useEffect`
(`:384-518`) only calls `setExpandedExerciseId` inside the session-targets loop
(`:479-510`, specifically `:507`), which iterates `sessionTargetsData` from
`api.getSessionTargets(sessionId)` (`:457`). For a Place,
`POST /api/coach/session-targets` returns `[]`: `_do_session_targets` gates on
`_session_progression_enabled` (`main.py:3956`), which resolves through
`_progression_enabled` (`main.py:3287-3304`) and returns `False` for templates
with `benchmark_workout_id` (`:3291-3292`, ADR-041). Empty targets means no
prescriptions and no expansion. The `targets.length === 0` branch (`:401-438`)
does set the first exercise, but only when every exercise already has its full
set count logged. `expandTimeoutRef` (`:133`) is cleared at `:391-394` and
`:523-525` but never assigned a timeout — no fallback. Curated
`ExerciseEntry.per_set_data` is read only by `parseSetSuggestions` (`:567-576`)
inside `logSet` (`:924-928`) for `suggested_weight`/`suggested_reps` metadata;
`getNextSetTarget` (`:578-590`) prefers `prescriptions` and returns
`{weight: 0, reps: 0}` when empty, so the curated set grid never seeds drafts
or expansion.

**Open questions:** expand from `per_set_data` / the template's first exercise
rather than session targets; should the gate be `benchmark_workout_id` in the
frontend, a session-targets branch for Places, or a change to
`_session_progression_enabled`; and what draft values the expanded card should
show (curated `weight: 0, reps: 10` for Jericho).

**Status:** fixed 2026-12-31 (ADR-062 batch 1): `/api/coach/session-targets`
now returns targets for `benchmark_workout_id` templates, so the existing
auto-expand loop fires. Verified in production on Place session 647 (7 targets).
Canonical item here; pointer in `TODO.md` → "Pick up tomorrow".

### Live workout shows 45 lbs / 8 reps on every set of every exercise

**Reported:** "all of the sets in all of the exercises are defaulting at 45lbs
and 8reps" (Jericho's curated rows are `weight: 0, reps: 10`; the sprints are
`{"time_seconds": 60}` ×3).

**Grounded findings:** `fetchExerciseProgression` (`ActiveWorkoutScreen.tsx:305-339`)
POSTs `/api/progression/calculate` for every exercise, called unconditionally at
`:223`. That endpoint (`main.py:2978-2996`) calls
`_progression_enabled(db, current_user.id)` **without a template**, so the
benchmark-template exclusion (`main.py:3291-3292`) does not apply. It proceeds
to `model_picker` (`:3154-3162`) with the foundation preset
(`BLOCK_REP_TARGETS["foundation"]` = `rep_floor: 8, rep_cap: 10, increment: 5`;
`progression.py:2432`, `:2615`). With no history, the foundation branch
(`progression.py:3048-3065`) returns `_estimate_starting_weight` = **45.0** for
compound exercises (`progression.py:3840-3857`) and `next_reps=reps_target or 8`
(`:3059`). The frontend writes those into `draftWeight` / `draftReps` at
`ActiveWorkoutScreen.tsx:324-330` and into `exerciseProgression` state, which
`logSet` falls back to (`:876-878`, `:989`) and `SortableExerciseCard` receives
as `repFloor` / `repCap` / `shouldIncrease` (`:1816-1818`). In short, the
phase engine's no-history defaults bleed into a Place whose prescriptions
should be fixed and curated (ADR-041/044/056).

**Open questions:** gate the progression fetch on `benchmark_workout_id`, or
have `/api/progression/calculate` resolve the session template; and whether
Place drafts should come from `per_set_data` (with `weight: 0` meaning "user
picks the weight", ADR-054) instead of any progression fallback. Distance rows
need separate handling (`main.py` already skips them in session-targets at
`:4020-4025`, and `/api/progression/calculate` returns a fixed
`rep_floor: 8, rep_cap: 10, next_reps: 10, suggested_weight: 0` distance
branch at `:3046-3061`).

**Status:** fixed 2026-12-31 (ADR-062 batch 1): `/api/progression/calculate`
and session targets route Places to `program_place_prescription`, so the 45 lb /
8 rep foundation defaults no longer reach a Place. Verified in production:
curated reps 10, no `block_mode`, `rest_seconds=0`, distance rows zeroed.
Canonical item here; pointer in `TODO.md` → "Pick up tomorrow".

### FOUNDATION banner at the top of the live workout

**Reported:** "At the top of the live workout, I see a FOUNDATION banner, so it
seems that some of that is bleeding over".

**Grounded findings:** `ActiveWorkoutScreen.tsx:149-168` fetches
`api.getBlockState()` on mount unconditionally, and the header's block pill
(`:1468-1475`) renders whenever `blockState` is set, showing
`block_mode` title-cased (e.g. "Foundation"). There is no
`benchmark_workout_id` / program-side gate on either the fetch or the render.
`PreWorkoutScreen.tsx:112` describes the FOUNDATION pill as "freestyle strength
only", so the pre-workout side is scoped while the live workout is not. ADR-044
(no progression suggestion on the program side) and ADR-058 (no phase
vocabulary on a Place) point the same way; the standing UI preference puts the
FOUNDATION pill on the Ready screen, not the live workout.

**Open questions:** hide the block pill for benchmark templates (and skip its
fetch), or show program-specific wording; whether this is a frontend-only gate
or needs a server-side `block-state` gate for benchmark sessions.

**Status:** fixed 2026-12-31 (batch 2): `ActiveWorkoutScreen` skips the
`api.getBlockState()` fetch and the block pill when
`template.benchmark_workout_id != null`. Canonical item here; pointer in
`TODO.md` → "Pick up tomorrow".

### Add coach notes to John (id 1)

**Reported:** "we will also need to go fix John to have the coach notes too".

**Grounded findings:** John's live row has `coach_notes = null` (verified via
`GET /api/benchmark-workouts`); `significance`, `commentary` and
`rx_standards` are populated. There is **no PATCH/PUT endpoint** for benchmark
workouts — the routes are GET list (`main.py:5096`), POST create (`:5113`),
POST/GET results (`:5135`, `:5168`) and instantiate (`:5391`). The curation
form only POSTs new rows (`scripts/benchmark_curator.py:315-319`) and has no
load/edit-existing-workout flow. ADR-060 declares `coach_notes` attached
content that stays correctable after the release lock, but no endpoint
implements that correction yet. ADR-041/046 keep the standard immutable; a
name with `coach_notes` already set cannot be re-created under the same name
(409 duplicate).

**Open questions:** add a narrow attached-content update endpoint (e.g. PATCH
for `significance`/`commentary`/`coach_notes`) plus a curation-form edit mode,
or do a one-off controlled production DB update with a backup; and whether the
same path should later serve the John body-weight / geriatric versions (ADR-055).

**Status:** fix shipped 2026-12-31 (batch 2): admin-only
`PATCH /api/benchmark-workouts/{id}` with `BenchmarkWorkoutAttachedContentUpdate`
(`significance` / `commentary` / `coach_notes` only, `extra="forbid"`), plus a
curation-form edit mode (`/api/attached` proxy, workout picker, load and update
buttons) so the owner can set John's notes. **The prose itself is owner-curated
and has not been written** — John's `coach_notes` is still null until the owner
enters it. Canonical item here; pointer in `TODO.md` → "Pick up tomorrow".

## Program navigation and branding (under discussion, 2026-12-31)

### Move the program to the Workouts tab; name it "The Exodus"

**Idea:** "Can we move the program to the work outs tab. I want to call the
program 'The Exodus', symbolic to the journey to a better life." The program
name **The Exodus** is settled owner intent; *where* it lives on the Workouts
tab and how far the rename goes are under discussion.

**Grounded inventory (2026-12-31):**
- The program is `BenchmarkScreen.tsx` — kicker "HIIT Progression", heading
  "Benchmark Workouts", filter chips All / Places / Names / Seasons
  (`GROUP_LABELS` at `:5-9`), catalogue from `GET /api/benchmark-workouts`.
- It renders as a **separate view** `view === "benchmarks"` (`App.tsx:631-638`),
  mapped to the Workouts tab in `viewToTab` (`App.tsx:90`), so the tab is
  already highlighted while the screen is open. `App.tsx` View type (`:57`) and
  `HomeScreen.tsx` local View type (`:149`) both include `"benchmarks"`.
- The **only entry point** is a Home tile "Benchmarks / HIIT retests and
  scores" (`HomeScreen.tsx:453-458`). Nothing on the Workouts tab opens it.
- `WorkoutsScreen.tsx` is the Workouts tab content (`App.tsx:595-612`): heading
  "Workouts" (`:252`), empty-state cards Start a Workout / Build a Workout /
  Prebuilt Workouts (`:276-320`), then context/template groups.
- **Naming blast radius:** user-facing "Benchmarks", "Benchmark Workouts",
  "HIIT Progression" strings in HomeScreen / BenchmarkScreen, plus group
  labels Places / Names / Seasons and the catalogue ratio vocabulary. The
  ADRs (ADR-027..062) use "benchmark workout", "program side" and `group_type`
  as **data-shape terms** (22 "program side"/"program-side" mentions); the API
  is `/api/benchmark-workouts` with `BenchmarkWorkout` model and
  `group_type` values place/name/season. Renaming user-facing labels to
  "The Exodus" implies **no** backend, schema, migration or ADR-vocabulary
  change.

**Feasibility:** frontend-only. Add an entry card/section on `WorkoutsScreen`
that navigates to `"benchmarks"`, relabel the screen and Home tile; optional
removal of the Home tile. No new endpoint, view, type or migration is needed —
the view, tab mapping and navigation types already exist.

**Refinement 2026-12-31 (under discussion): the Home tile could become a
"benchmark" tile showing the user's progression through The Exodus**, rather
than a plain navigation shortcut. Owner: "Should the home screen tile be more
of a benchmark tile that shows the users progression through the exodus?"
Grounded inventory of what such a tile could read today:
- `GET /api/benchmark-workouts` returns the catalogue (John, Jericho today;
  ADR-039 plans ~24-30 curated workouts); `GET /api/benchmark-workouts/{id}/results`
  returns per-user `BenchmarkResult` rows with `score`, `score_value`, `delta`
  (never across scaling options, ADR-029), `scaling` and `completed_at`.
- `BenchmarkScreen.tsx:186-225` already renders that retest history per
  selected workout; `HomeScreen.tsx` has a phase-status tile (read-only,
  `progression_enabled` gated) and a volume tile (`/api/volume-stats`) with
  weekly/previous/average/total plus a delta — precedent for a computed Home
  tile backed by a **read-only summary endpoint**.
- **No ordered journey exists in the data.** `BenchmarkWorkout`
  (`backend/models.py:394-419`) has no order, stage, sequence or completion
  column; only `name`, `group_type`, `season_label`, `event_label`, `quarter`,
  `rx_standards`, `scaling_options`, `definition`, attached content and
  `focus_weights`. ADR-038's weekly rotation (3 benchmarks + skill day, 2:1
  Name/Place) and ADR-052's rotation algorithm are deferred, so there is no
  "position in the program" to display. Coverage (attempted / retested /
  delta) is derivable; an ordered Exodus journey would need a new concept.
- "Progression" here means journey/coverage and score-over-time, **not** the
  ADR-062 +5 lb double-progression model; the two vocabularies must not be
  conflated in the tile copy.
- N+1 concern: a Home tile reading results per workout would fan out over the
  whole catalogue; a single read-only summary endpoint is the established
  pattern (see the volume tile) and keeps the Home load from a render path
  that does not write state.

**Open questions for the refinement:** what "progression" means concretely
(workouts attempted / retested, best or latest delta, coverage of Places vs
Names, a score-over-time sparkline); whether an ordered journey/stage concept
is actually wanted (new column + migration + owner curation) or just coverage;
whether the tile replaces the plain navigation shortcut or stays tappable into
The Exodus; where the summary endpoint lives and what it returns; interaction
with ADR-045 entitlement (`requires_pro`) and the empty catalogue state; and
whether the phase-status tile (gated off for program-side users) is the natural
slot to reuse.

**Open questions:** (1) where on the Workouts tab — a top card, a section above
the context groups, or an inline catalogue replacing the separate screen;
(2) whether the Home tile stays as a shortcut, is relabeled, or is removed;
(3) how far the rename goes — just the program-facing labels, or also the
kicker/subtitle, filter chips and empty states; (4) whether the "journey to a
better life" symbolism gets a short explanatory line on the screen or in the
significance/verse content; (5) whether "The Exodus" replaces "Benchmarks" in
release notes / docs vocabulary or only in the app UI; (6) ordering relative
to the freestyle template groups; (7) entitlement (ADR-045) — the catalogue
still calls `requires_pro` today.

**Refinement 2026-12-31 — product vocabulary and Home tile purpose (owner):**
"My thought is the exodus benchmark would be the user being able to see their
progress, we would have to build that out, I'm not even sure what that means or
looks like yet, but I don't want that tile to be where someone goes to start a
workout, that belongs in the workouts tab. The history tab would still be there
but it's really just a log. The benchmark tile would be a higher level graph
that's easy to read. I have some other ideas about leader boards in the future
that will be on the home page, but for now. Exodus is the program, and the WOD
we will [call] the Daily Bread."

Settled intent from this refinement:
- **Exodus is the program** (earlier phrased "The Exodus"; exact article to
  confirm). The **Daily Bread** is the name for the WOD.
- The Home **benchmark tile is a high-level, easy-to-read progress graph**,
  **not** an entry point to start a workout. Starting workouts belongs in the
  **Workouts tab** — this constrains option A/B above (the tile may still be
  tappable for detail, but no Start Workout action).
- The **History tab stays** as a plain session log; no change implied.
- **Leaderboards on the Home page are a deferred "come back to" idea**, not
  current scope. Cross-reference: the existing "Season social board /
  cross-user competition" entry owns leaderboard scope (ADR-028 keeps results
  per-user, ADR-054's intended metric is the most-improved delta, ranking
  across scaled vs Rx is open). Do not fold this into the benchmark tile item;
  it gates a later Home-page step.

**Explicitly deferred ("I'm not even sure what that means or looks like yet"):**
what "progress through Exodus" means and what the graph looks like. Recorded as
an open design question with candidate ingredients, not a decision:
- `BenchmarkResult` rows (`score`, `score_value`, `delta`, `scaling`,
  `completed_at`) — deltas never cross scaling (ADR-029); Places bind volume
  through `_bind_place_result`.
- `/api/exercise-names/progress` is per-user and reads `SetLog` only, so it
  does not see HIIT `amrap_result` JSON or `BenchmarkResult` rows; a single
  graph over the whole program needs a source decision.
- `BenchmarkWorkout` has no order/stage/completion column (ADR-038 rotation and
  ADR-052's rotation algorithm are deferred), so there is no "position in the
  program" to plot.
- Precedent for a computed Home surface: the volume tile
  (`/api/volume-stats`) and phase-status tile (`/api/progression/phase-status`)
  are read-only summary endpoints. A graph tile should get its own read-only
  summary endpoint rather than N result calls from a render path.
- "Progress" here means journey / score-over-time, **not** ADR-062's +5 lb
  double progression and not the `weeks_in_phase` phase clock.

**Settled 2026-12-31 (ADR-063, user option A):** "Daily bread is just I'm
referring to as the WoD. If John is up, John is the Daily Bread, tomorrow,
Jericho is the Daily Bread. Just a name for the workout of the day. And I want
it to the 'The Exodus'." So **Daily Bread** is display vocabulary for whichever
curated workout is the WOD that day — **no new entity, table, scheduling,
migration or owner curation**; `group_type` place/name/season and the
`/api/benchmark-workouts` / `BenchmarkWorkout` data shape stay. The exact
program name is **"The Exodus"** (article confirmed). Closes the Daily Bread
scoping question and the article question. Consequence: the Home progress graph
and the Workouts-tab program entry are **two distinct surfaces**, since the
Home tile must never start a workout.

**Settled 2026-12-31 (ADR-064, user option A):** remove the Home benchmark
tile entirely ("just noise at this point") — **supersedes ADR-063's Home graph
decision**; the Home progress graph and Home-page leaderboards become deferred
"come back to" items. **"The Exodus"** goes at the top of the Workouts tab as
the program entry, and inside that screen the **title says "Daily Bread"** with
the actual workout tiles below. **List all curated workouts for now** (existing
All / Places / Names / Seasons chips stay); a later mode shows only the Daily
Bread. "Daily Bread" now also serves as a section title (vocabulary extension
of ADR-063's WOD label, still no new entity). Closes the placement question
and retires its lettered menu.

**Deferred "come back to" (owner, explicitly future, cross-linked as
prerequisites of the later Daily-Bread-only mode):** (a) post the Daily Bread
the night before so people can see it, or (b) on Sunday post the three
benchmarks + skill work for the week. Both are rotation-disclosure /
scheduling questions tied to ADR-038's weekly rotation (3 benchmarks + skill
day) and ADR-052's deferred rotation algorithm. Open questions: which cadence
(or both), what "posted" means (notification, schedule endpoint, Home
surface), who/what selects the workouts, and how the Daily-Bread-only mode
picks one.

**Still open:** exact card wording/icon and whether "The Exodus" is a card or
section header; whether the "HIIT Progression" kicker is removed; whether the
separate `benchmarks` view stays as-is; what the Home progress graph would show
if it returns (explicitly deferred: "not even sure what that means or looks
like yet"); and whether future Home leaderboard tiles sit alongside or replace
that graph.

**Implemented 2026-12-31 (owner authorized option A):** Home "Benchmarks" tile
and its `"benchmarks"` View entry removed; "The Exodus" card added at the top of
`WorkoutsScreen` via `onOpenExodus` → `navigate("benchmarks")`; `BenchmarkScreen`
kicker "The Exodus" and heading "Daily Bread"; all curated workouts and the
All / Places / Names / Seasons chips retained. Registered frontend contract
gate (3 tests). **Still under discussion:** graph semantics, rotation
disclosure and Home leaderboards. Pointer in `TODO.md` → "Future work
(unbuilt)".

## Home / Stats

### Home layout: two read-only sections with invitations (shipped 2026-12-31, ADR-067, build 1.0 (35))

**Status:** shipped 2026-12-31 in TestFlight build 1.0 (35) (`c856d84`).
ADR-067 is canonical for the decision; implementation decisions that settled
the open questions are recorded there.

**Idea (owner):** "We need to brainstorm on the homepage and the layout. I have
a foundation tracker, the streak, and the load meter. These are all the
traditional program right. Do we make a flag on the profile of what program the
user is doing? If they want to do exodus, they have different items on the home
page, if they are doing the coach progression model, they get the coach
progression tiles like Foundation and load meter. If they're doing both, do we
have some kind of separation on the home page".

**Grounded inventory (verified 2026-12-31):** `HomeScreen.tsx` "Current Phase"
tile <- `/api/progression/phase-status` (`BlockState`,
`strength_progression_enabled(_training_style)`); Streak <- `/api/stats/streak`
(all completed `WorkoutSession` rows); Load <- `/api/progression/coach-state`
`coach_load_pct` (all non-warmup `SetLog` rows); Volume <- `/api/stats/volume`
(all sets, weight x reps). Only the phase tile is coach-progression-specific;
the other three already mix both lanes. No program flag exists: `training_style`
AppSetting (ADR-026) is a progression-track summary, `coach_progression` gates
phase prompts, `fitness_profile` is goals/equipment/modality JSON. ADR-065's
lane boundary is `benchmark_workout_id`.

**Settled decisions:**
1. **No profile flag.** Both programs available to everyone; no capability or
   entitlement gate, no derived stored label.
2. **Global stats stay global** (decision 3): streak, load meter and volume are
   not lane-scoped; no backend stats changes.
3. **Two labeled Home sections** ("The Exodus" / "Coach Progression"), global
   tiles shared up top (decision 4, option A, "at least for now" — owner may
   change after device test).
4. **First-run empty state shows both sections' tiles as invitations**, using
   owner copy: "Want to try Exodus? A workout Program built and designed to
   combine your spiritual and physical fitness journey." and "Looking for
   something more Traditional? Build your own workouts and let our digital
   Coach help you progress using various progression models." (dictation typo
   cleaned). Invitations are content, not a flag or forced onboarding.
5. **Home tiles stay read-only** (decision 6): no start-workout or result
   logging on Home (ADR-063/064/066); History stays a plain log.

**Implemented:** global band ("Your training at a glance": Streak / Load /
Volume) above two labeled read-only sections. The Exodus section shows a
"Your last Daily Bread" summary from `GET /api/benchmark-workouts` + per-workout
`/results`, or the invitation; the Coach Progression section shows the existing
"Current Phase" tile + Coach Recommendation from `GET /api/templates`
(personal-only after ADR-065), or the invitation. No flag, no new endpoint, no
backend change. Contract gate `frontend/tests/home-sections-contract.test.mjs`.

**Device-tested 2026-12-31:** owner confirmed "Yes that looks good" — the
two-section layout stands as the current Home design.

**Remaining:** section headings/order/copy polish (owner may still change the
layout later). ADR-063 progress graph and Home leaderboards stay deferred.

---

### Volume tile with weekly / previous / average / total (implemented, 2026-12-26)

**Idea:** the Home stats row's "Total volume" tile is a lifetime cumulative
number formatted as a weight and shows little. Replace or supplement with a
volume tile showing four values: **this week's volume, previous week's volume,
average weekly volume, total volume**. The user's reasoning: if the Load meter
and the auto-advance gate are about weekly consistency, the volume readout
should be weekly and comparative too.

**Inventory (verified 2026-12-26):**
- `HomeScreen.tsx` stats row is `grid-cols-3`: Streak, Total volume, Load
  (bar + deload mode). Data loaded in one `Promise.all` from
  `api.getTotalVolume()`, `api.getStreak()`, `api.getCoachState()`,
  `api.getPhaseRecommendation()`.
- Backend has only two stats endpoints: `GET /api/stats/total-volume`
  (`sum(actual_weight * actual_reps)` over ALL user logs, no time window) and
  `GET /api/stats/streak`. `api.ts` helpers `getTotalVolume`/`getStreak` exist
  with the HomeScreen as sole call site.
- No weekly volume endpoint, no weekly aggregation, no comparison data.
  `compute_load` uses *set count* as its volume proxy, not weight×reps — so a
  weekly volume tile complements the Load meter rather than duplicating it.
- `formatWeight(totalVolume, getUnitsPreference())` currently renders the
  lifetime volume through the weight formatter (lbs/kg), which is why it reads
  as a meaningless big weight. Units contract is `utils/units.ts`; canonical
  weight at rest is lbs.

**What's needed:** one backend stats endpoint returning the four values
(weekly windows defined by the week convention in use, warmup/seeded sets
excluded), a typed `api.ts` helper, and the HomeScreen tile. This is new code
plus a wiring change, not just a UI tweak.

**Open questions:** week boundary (calendar week vs rolling 7 days; the app's
weekday convention is 0=Sun … 6=Sat); whether "average" is over all logged
weeks or a recent window; whether to replace the Total volume tile or add a
fourth tile / expand the row; how to label volume so it isn't mistaken for
weight (lbs·reps vs formatted weight); whether to show a delta/trend vs
previous week.

**Status:** implemented 2026-12-26 in TestFlight build 1.0 (7); on-device test
pending. Week boundary, average window, layout, and units are settled as above
(Monday-start calendar weeks, all logged weeks, a wide card below the 3-tile
stats row, `kg·reps`/`lbs·reps` via `toDisplayWeight`). **Polished in 1.0 (8):
the standalone all-time tile was removed and labels are plain `lbs`/`kg`.**
**Dependency:** ADR-022's phase-transition popup needs the same volume value
("…a Load Meter of X% and a volume of Y"), so `GET /api/stats/volume` feeds
both the Home tile and that popup. **Settled in 1.0 (10):** volume weeks now
follow `workout_week_start` (ADR-023), not a hardcoded Monday.

### Surface current phase status (implemented 2026-12-26, ADR-025 / build 1.0 (11))

**Idea:** show the user's current block status somewhere persistent — phase,
week number, and a phase-end / phase-transition date. Suggested homes: a Home
tile or a Settings row.

**Inventory (verified 2026-12-26):**
- `GET /api/progression/block-state` already returns `block_mode`, `week_number`,
  `phase`, `start_date`, `phase_description`, `created_at`, `updated_at`.
- `PreWorkoutScreen` (Ready screen) already renders a phase-context pill with
  the block name, "Week N" and `phase_description`. `ActiveWorkoutScreen`'s
  header shows `block_mode` only. `SettingsScreen` calls `getBlockState()` only
  when `coach_progression` is OFF, to populate the manual phase selector.
  `HomeScreen` fetches no block state at all.
- `GET /api/progression/advancement/check` returns `is_last_week`,
  `phase_change_effective` (the next configured week-start day),
  `pending_phase_change`, `current_week`, `min_weeks`, `load_pct`. It also calls
  `ensure_phase_anchor()` and `apply_pending_phase_change()`, so it is not
  read-only. `get_block_state` already applies a pending change on app open.
- `PHASE_ADVANCEMENT_THRESHOLDS` / `BLOCK_ADVANCEMENT_THRESHOLDS` hold the
  per-phase minimum weeks; the `pending_phase_change` setting holds the
  effective date once the user accepts.

**Open questions:** "phase end date" is ambiguous — the date the minimum weeks
are reached (start of the last week), the last day of the phase, or the
effective date of an accepted transition; whether to show a computed countdown
when nothing is pending, and what it should say ("Week 4 of 6", "Phase ends
Monday <date>", or "On track to change <date>"); Home tile vs Settings row vs
extending the existing Ready-screen pill; whether the Home tile is allowed to
call the (write-capable) advancement check, or should use a new read-only
summary endpoint; how it behaves before the first workout (unanchored, no clock
running), for `coach_progression` OFF (manual phases), and while a change is
pending.

**Status:** implemented 2026-12-26 (ADR-025), shipped in TestFlight build
1.0 (11). Date semantics settled: a read-only `/api/progression/phase-status`
endpoint feeds a Home tile with block name, "Week N of M", progress bar, and a
date line that is explicitly "earliest next phase" until a change is pending,
then the confirmed effective date. On-device test pending.

## History / UI

### More prominent pre/post workout notes in history
- Make the notes given pre and post workout more visible in workout history
- Currently they may be easy to miss

## Reminders

### Reminders send actual notifications
- The reminders button on the home screen needs to send actual local notifications
- Use case: remind to take supplements at specific times
- Currently reminders appear to be UI-only without notification delivery
- Need to implement iOS local notifications (UNUserNotificationCenter)

## Measurements

### Log measurements section on home screen
- Add a section next to reminders and timer to log measurements
- First measurement type: blood pressure
- Should store readings with date/time for tracking over time
- Consider other measurements: weight, heart rate, etc.

## Public web pages

### Real public web pages for askeo.fit (deferred, under discussion 2026-12-28)

**Idea (user):** the old served HTML pages (home, dashboard, roadmap,
architecture, todo, flowchart) were an early attempt to see architecture and
roadmap on askeo.fit and turned out to be "a waste of time" — unused. Once
the product is more solid, the user wants to build **real web pages**. For
now there is no reason to keep them.

**What was done 2026-12-28:** `/`, `/home`, `/dashboard`, `/flowchart`,
`/roadmap`, `/architecture`, `/todo` routes removed from `backend/main.py`;
`home.html` and `dashboard.html` archived to `docs/archive/legacy/` with the
other dead HTML artifacts. `/healthz` (Fly health check), `/readyz` and
`/api/version` remain. Production serves the old build until the next deploy.

**Open questions:** what pages are actually wanted (marketing/landing,
privacy policy, account deletion, support, public programme catalogue);
whether they are static or tied to the product/auth; hosting (askeo.fit on
Fly vs separate static site); whether any need to exist before App Store
submission (the archived roadmap flagged **privacy policy URL, account
deletion flow, data export, dedicated IPv4** as App Store blockers — none
re-verified, need checking before release); and design/content ownership.
No code until scoped.

**Status:** deferred future feature, under discussion 2026-12-28. Canonical
item here; old artifacts kept under `docs/archive/legacy/` for reference
only. No ADR.

## Settings / UX

### Keep Screen Awake toggle
- **Problem:** Work phone locks after 1 minute and user can't change the device settings. During workouts the screen keeps locking.
- **Desired behavior:** A toggle in Settings ("Keep Screen Awake") that prevents the screen from sleeping while the app is in use. When enabled, the app uses the Screen Wake Lock API (or Capacitor native equivalent) to keep the display on.
- **Platform:** iOS (Capacitor WebView) — use `navigator.wakeLock.request('screen')` with fallback handling.
- **Persistence:** Save as a user setting (`keep_screen_awake`) so it survives app restarts.
- **Status:** Backlog.
