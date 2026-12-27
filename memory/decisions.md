---
last_updated: 2026-08-06
created: 2026-07-31
tags: [decisions, adr]
related: memory/ directory
---

# Decision Records (ADRs)

Format per entry: ADR-NNN, Title, Status, Date, Context, Options, Decision, Consequence.

---

## ADR-001 — Allow both capacitor://localhost and ionic://localhost in CORS

Status: accepted
Date: 2026-07-31
Tags: [cors, ios, backend]

**Context:** iOS Workouts tab failed with "Load failed". Network inspection showed the device sends `ionic://localhost` as Origin, but backend only allowed `capacitor://localhost`.

**Options considered:**
1. Ask user to force `capacitor://localhost` in WebView
2. Add `ionic://localhost` to allowed origins
3. Use regex to allow all custom schemes

**Decision:** Add `ionic://localhost` to explicit allow_origins list.

**Consequence:** Both Capacitor origins work. If future WebView versions change origin, we can add more.

---

## ADR-002 — Inspect backend logs for 500 root cause

Status: accepted
Date: 2026-07-31
Tags: [debugging, backend, database, postgres]

**Context:** Backend `/api/contexts` returned 500 after deployment. Local dev (SQLite) worked. Device WKWebView reported it as CORS error.

**Options considered:**
1. Add more CORS debugging in frontend
2. Check production DB schema vs model

**Decision:** Inspect Fly logs for backend traceback.

**Consequence:** Found `column contexts.order does not exist`. Added column via `fly ssh console` + SQLAlchemy migration. Pattern saved under `memory/backend-db.md` (never rely on `create_all()` for production).

---

## ADR-003 — Use curl with device Origin headers before user debugging

Status: adopted
Date: 2026-07-31
Tags: [debugging, process, ios]

**Context:** Device-side debugging is slow and noisy; Safari Web Inspector requires a Mac cable.

**Options considered:**
1. Require user to use Safari Web Inspector for every issue
2. Inspect network failures via curl from Linux first

**Decision:** Use curl with device Origin headers to eliminate variables before asking user to debug.

**Consequence:** Confirmed CORS headers returned correctly before contacting user. Reduced noise.

---

## ADR-004 — project-context skill as canonical knowledge loader

Status: adopted
Date: 2026-07-10
Tags: [process, memory, skills]

**Context:** Session history suggested I didn't know project context, causing repeated questions.

**Options considered:**
1. Load files at every session start
2. Create memory/index system

**Decision:** Created `project-context` skill that loads PROJECT.md, PERSONA.md, CONTEXT.md, TODO.md at startup. User later added Askeo.md.

**Consequence:** Still missed new `Askeo.md` on 2026-07-31, leading to MEMORY-INDEX.md / memory/ directory design.

---

## ADR-005 — Slot-based structured error capture

Status: accepted
Date: 2026-07-31
Tags: [backend, frontend, logging]

**Context:** Want production stability without `print()` in request handlers.

**Options considered:**
1. Standard Python logging
2. Structured JSON slots with request correlation IDs
3. Console capture for WKWebView debugging

**Decision:** Use structured log slots + console capture interceptor in `main.tsx` for client-side errors.

**Consequence:** Backend logs become searchable for request path/status/latency. Frontend errors persist to `localStorage['askeo_error_log']`.

---

## ADR-006 — Coach settings UI in SettingsScreen

Status: accepted
Date: 2026-07-29
Tags: [frontend, ux, coach]

**Context:** Need user-facing coach settings editor.

**Options considered:**
1. Dedicated Settings tab
2. Popover modal
3. Settings section inside SettingsScreen

**Decision:** `CoachSettingsSection` inside existing SettingsScreen.

**Consequence:** Global settings consolidation; avoids navigation sprawl.

---

## ADR-007 — Coach settings persistence via existing settings endpoint

Status: accepted
Date: 2026-07-29
Tags: [backend, coach, persistence]

**Context:** User-level coach settings need to survive app reinstalls.

**Options considered:**
1. New `/api/coach/settings` table
2. Store as JSON in existing `settings` table by key

**Decision:** Use existing `settings.key/value` payload pattern.

**Consequence:** Coach settings survive app reinstall and are addressable per-user.

---

## ADR-008 — Backend override endpoints for coach settings

Status: accepted
Date: 2026-07-29
Tags: [backend, coach, api]

**Context:** Coach settings need backend persistence across devices.

**Options considered:**
1. Client-only state
2. Backend override endpoints

**Decision:** Backend `POST /api/coach/override` + `GET /api/coach/state`.

**Consequence:** Changes persist across devices and reinstalls.

---

## ADR-009 — Coach state persistence on workout end

Status: accepted
Date: 2026-07-29
Tags: [backend, coach, persistence]

**Context:** Coach state needs to persist across sessions.

**Options considered:**
1. Immediate backend write on every change
2. Batch save on workout end

**Decision:** Save coach state via existing `settings` save on workout end.

**Consequence:** Coach state survives app reinstall; reduced write load.

---

## ADR-010 — AI coach is pure interface layer

Status: accepted
Date: 2026-08-04
Tags: [ai, coach, architecture, backend]

**Context:** Need to define AI coach's role in workout generation.

**Options considered:**
1. AI generates workouts directly
2. AI is pure interface: explains, reconciles, recommends; backend generates

**Decision:** AI coach is pure interface layer. It explains questions, reconciles form/voice inputs into structured data, builds `week_schedule`, and recommends split/progression switches. Backend `generate_workout()` is the only workout generator.

**Consequence:** Backend stays deterministic; AI sets strategy, backend handles tactics. `week_schedule` is the only structured data the AI contributes beyond the questionnaire.

---

## ADR-011 — Body Part Split as focus option

Status: accepted
Date: 2026-08-04
Tags: [trainer, templates, backend]

**Context:** User wants classic bodybuilding split (chest/tris, back/bis, legs, shoulders, arms). Existing options didn't cover it.

**Options considered:**
1. Add as new template variant of push_pull_legs
2. Add as independent `focus` value with own rotation logic
3. Leave it to AI coach to build custom schedule

**Decision:** Add `body_part_split` as independent `focus` value. Backend rotates through chest/tris→back/bis→legs→shoulders→arms templates.

**Consequence:** Body part split generates correct day templates without AI intervention. AI coach can still recommend switching away from it after N months.

---

## ADR-012 — Progression type as explicit questionnaire field

Status: accepted
Date: 2026-08-04
Tags: [trainer, questionnaire, progression]

**Context:** User wants control over progression method, not inference from experience.

**Options considered:**
1. Infer from experience (beginner=linear, intermediate=double, advanced=percentage)
2. Add explicit progression_type question
3. Let AI coach set progression based on history

**Decision:** Add explicit `progression_type` question (linear/double/percentage). Backend uses it if present, falls back to experience-based default otherwise.

**Consequence:** User has direct control. AI coach can recommend progression switches as part of periodization later.

---

## ADR-013 — Nutrition removed from current scope

Status: accepted
Date: 2026-08-04
Tags: [nutrition, scope, backend]

**Context:** Nutrition questionnaire and meal plan generation were in scope but competed with core workout features.

**Options considered:**
1. Keep nutrition in current build
2. Remove now, build separately later
3. Stub it out with placeholders

**Decision:** Remove nutrition from questionnaire. Stub `generate_meal_plan()` to return `None`. Preserve commented code for re-enable.

**Consequence:** Cleaner questionnaire (13 questions). Meal plan always null in response. Nutrition is a separate future flow.

---

## ADR-014 — Frontend deploy via git instead of rsync

Status: adopted
Date: 2026-08-04
Tags: [deploy, frontend, process]

**Context:** rsync pipeline was fragile. Mac's `dist/` folder frequently stale.

**Options considered:**
1. Continue rsync with hash verification
2. Switch to git-based deploy: commit on Linux, pull on Mac
3. Build entirely on Mac from source

**Decision:** Git-based deploy: `git commit + push` on Linux, `git pull + npm run build + npx cap sync ios` on Mac.

**Consequence:** Single source of truth (git). Mac always has latest source. Build happens on Mac with correct Node version.

---

## ADR-015 — Agent owns all deploy/sync/device operations

Status: accepted
Date: 2026-08-06
Tags: [process, deploy, ios, ssh]

**Context:** User repeatedly had to remind the agent to execute MacBook operations instead of asking. PERSONA.md and PROJECT.md contained contradictory instructions about who runs terminal commands.

**Options considered:**
1. Ask user every time (current broken state)
2. Agent executes via SSH, user only sets goals and validates
3. Hybrid: agent asks for approval before each operation

**Decision:** Agent owns full deploy/sync/Xcode end-to-end. Use `macbook` SSH alias for all MacBook operations. Never ask user to run manual terminal commands for deploy.

**Consequence:** Eliminates repeated "that's your job" corrections. Single source of truth: `macbook` SSH alias with DHCP-reserved IP 192.168.1.112. IP changes only require updating `~/.ssh/config`.

---

## ADR-016 — Retire the in-app AI coach tab in favor of MCP

Status: accepted
Date: 2026-12-23
Tags: [ai, mcp, ios, ui, architecture]

**Context:** Askeo Fitness ships an `AiTrainerScreen` with an `ai_trainer` tab,
`/api/coach/chat`, `/api/ai-coach/conversations`, and `/api/admin/coach-costs`.
Users increasingly have their own AI (Claude, Grok, local models). A bundled
chat tab means owning the chat UI, LLM spend, prompts, and model upkeep with
no differentiating value; the app's differentiator is the progression engine.

**Options considered:**
1. Keep the AI tab and add MCP alongside it
2. Keep the AI tab, add MCP later
3. Pull the AI tab; make MCP the AI integration path

**Decision:** Pull the AI coach tab from Askeo Fitness. No in-app AI chat is to
be built for the meal planner either. Expose an MCP server per product instead
so the user's own AI is the client (see FEATURE-REQUESTS.md → AI / Integrations
and the meal planner backlog).

**Consequence:** Removes LLM billing (`/api/admin/coach-costs` becomes moot)
and chat/prompt maintenance. The AI chooses strategy and narrates; the
deterministic backend still owns generation (ADR-010). **Scope caution:** this
is the chat tab, NOT the deterministic coaching layer — session targets,
FOUNDATION pill, `get_coach_state`, and `coaching_message` fields are
progression features and stay. Whether to also retire the `/api/coach/chat`
and `/api/ai-coach/*` endpoints (vs leave them dormant) is a follow-up.
Execution is gated until the TestFlight build is approved.

---

## ADR-017 — No bundled AI: remove all LLM-backed features, hand reasoning to the user's AI

Status: accepted
Date: 2026-12-23
Tags: [ai, mcp, architecture, backend, ios]

**Context:** ADR-016 retired the AI coach tab, leaving open whether to also
remove the chat endpoints. The decision is broader: there is no reason to
ship any AI feature inside either app. Users already have a personal AI
(Claude, Grok, local models); the apps should expose tools to it via MCP and
stop owning chat UI, prompts, model choice, and LLM spend.

**Options considered:**
1. Keep AI features but stop developing them
2. Remove the tab only, leave endpoints dormant
3. Remove the entire bundled-AI surface and make MCP the only AI path

**Decision:** Option 3. Remove the complete LLM-backed AI surface from Askeo
Fitness; build no AI features in the meal planner. MCP is the single AI
integration path for both products. Confirmed scope: the progression engine
**is** the logic of the app and stays intact — what goes is only the AI chat
layer where the user opens the AI Trainer tab and talks to an AI agent.

**Removal inventory (verified against code; implemented 2026-12-24 in build 1.0 (4), `9596db1`):**
- Frontend: `AiTrainerScreen.tsx` and its `ai_trainer` tab/view mappings in
  `App.tsx` + `TabBar.tsx`; `coachChat`, `getCoachHealth`,
  `listAiCoachConversations`, `createAiCoachConversation`,
  `getAiCoachMessages` in `api.ts`; the offline-coach fallback and suggested
  questions.
- Backend: `/api/coach/chat` (Nous API via httpx, `COACH_MODEL`
  default `deepseek/deepseek-chat`, `NOUS_API_KEY`, prompt/context assembly
  and tool-call handling), `/api/coach/health`,
  `/api/ai-coach/conversations*`, `/api/admin/coach-costs` and
  `/api/admin/coach-costs/top-talkers`, `_estimate_coach_cost`, and the
  `CoachUsageLog` / `AiCoachConversation` / `AiCoachMessage` models.
- Config/secrets: `NOUS_API_KEY` and `COACH_MODEL` can be dropped.

**Explicitly NOT AI — keep:**
- Deterministic progression and coaching layer: `/api/coach/state`,
  `/api/coach/phase-recommendation`, `/api/coach/override`,
  `/api/coach/session-targets`, `get_coach_state`, `coaching_message`,
  session targets, FOUNDATION pill (ADR-010: backend owns tactics).
- `/api/trainer/generate` and `build_full_draft()` — deterministic profile-
  based draft generation, no LLM call.
- `/api/coach-messages` + `CoachMessage` — pre/post-workout feedback notes,
  not chat; they back the "more prominent notes" feature request.
- Legacy `ai_*` field names in `RuleRequestIn` (`ai_progression_sensitivity`,
  `ai_calibrated_1rm`, …) and `deload_mode="ai_driven"` are deterministic
  tuning knobs despite the name; `AITrainerAdjustment` likewise. Rename
  later if desired, but do not delete on the strength of the prefix alone.

**Consequence:** No LLM billing, no API keys, no prompt maintenance. The
user's AI supplies reasoning and narration over small, typed MCP tools; app
behavior stays deterministic. Execution is gated until the TestFlight build
is approved; removal should happen as one reviewed change (backend + UI +
secrets) rather than piecemeal.

---

## ADR-018 — Effort uses a 1-10 scale with easy 1-4 / moderate 5-8 / hard 9-10

Status: accepted
Date: 2026-12-24
Tags: [progression, effort, rules, backend]

**Context:** The app originally recorded effort on a 1-5 scale, then switched
to 1-10 (the UI's 1-10 effort buttons), but 1-5-era thresholds survived across
`rules.py`, `progression.py` and `main.py` — e.g. `hard_effort_threshold=4`,
`easy_effort_threshold=2`, `effort / 4 * 50`, `effort <= 3` gates. The same
column was read on different scales by the two engines. Target effort ~6 is a
Foundation-phase parameter, not an app-wide constant.

**Options considered:**
1. Keep 1-5 and convert UI input
2. Keep the scattered 1-10 comparisons but tune them by hand
3. Centralize one non-overlapping 1-10 band definition and use it everywhere

**Decision:** Option 3. Canonical bands for logic: easy 1-4, moderate 5-8,
hard 9-10. "Too easy" (1-3) and "too hard" (10) are messaging-only extremes,
not separate classifications — overlapping labels are fine in prose but
ambiguous in `if/elif` chains. `backend/effort.py` owns `effort_band`,
`is_easy`/`is_moderate`/`is_hard`, the extremes, `normalize_effort` (missing
values become neutral 5), and the threshold constants. Decisions still combine
effort with reps and form quality; RPE subjectivity is not encoded in finer
bands. Per-block target effort lives in `progression.BLOCK_EFFORT_TARGETS`;
Foundation stays 6 and other blocks are explicit knobs, unchanged until tuned.

**Consequence:** One place to retune effort semantics; no more divergent
scales. Legacy 1-5 test fixtures were updated to 9 (hard). Rule-engine
defaults become `hard_effort_threshold=8` (used as "not hard") and
`easy_effort_threshold=4`; `compute_load` scores effort out of 10 and a
missing effort no longer down-weights a set by 7x.

---

## ADR-019 — First-run Quick Setup replaces the 22-question questionnaire

Status: accepted
Date: 2026-12-25
Tags: [onboarding, questionnaire, settings, progression]

**Context:** The onboarding questionnaire appeared "random and annoying" on a
new account (`App.tsx:176` gated on an empty `fitness_profile` plus a
localStorage flag; the flag was never set on back-out and was removed by
`CustomWorkoutBuilderScreen.tsx:366` on a workout save). A value audit showed
only `units_preference` and `equipment_enabled` change behavior; the
`normalize_questionnaire` → `generate_workout` → `/api/trainer/generate`
pipeline has no frontend caller, and three answers are dropped by
`FitnessProfileIn(extra="ignore")`. A 22-question first impression was buying
two settings.

**Options considered:**
1. Force the survey once on first login (option A in the discussion)
2. "Take Survey" in Profile + one-time login nudge
3. "Take Survey" in Profile + nudge on every login until completed

**Decision:** Option 1, refined: a short 4-question "Quick Setup" forced once
on first login, gated by a durable server-side flag (`AppSetting`), skippable,
with a "Take Survey" button in Profile for retakes. Questions: (1) units of
measurement, (2) whether the coach progression system should auto-advance
phases, (3) gym access + equipment types, (4) an **informative** Foundation
phase choice explaining double progression with lower intensity to prepare the
body. The `beginner` → Foundation / else → Hypertrophy inference becomes the
user's explicit choice. Equipment answers map to the 18 singular
`EQUIPMENT_CATEGORIES` keys via preset sets (full gym / home gym / bodyweight
only); the current plural keys never selected most checkboxes. The broken
`${getApiBase()}/api/progression/block-state` POST is fixed to
`${getApiBase()}/progression/block-state`. Empty-account coach banner
(BUGS.md #1) and kilograms-not-clickable (#3) are fixed in the same step.

**Consequence:** The survey is a first-run shortcut into existing Settings,
not data acquisition. No generation pipeline is wired up; dropped questions
are removed rather than preserved. A server-side flag removes device-local
randomness and survives reinstalls. See FEATURE-REQUESTS.md → "Onboarding /
First impression" for the full inventory.

---

## ADR-020 — Foundation adds an effort ≤7 gate before a weight increase

Status: accepted
Date: 2026-12-25
Tags: [progression, effort, foundation, algorithm]

**Context:** Foundation was otherwise identical to ordinary double
progression. `FoundationModel.compute()` currently holds weight only on
`is_hard(effort)` (9-10 per `backend/effort.py`), form quality, or reps below
cap. The user wants Foundation to be meaningfully gentler: an additional gate
at effort ≤7 before moving weight up next week — if effort 8-10 is logged,
the load was too heavy to progress.

**Options considered:**
1. Lower the global hard-band threshold from 9 to 8 in `backend/effort.py`
2. Add a Foundation-specific effort ceiling for increases
3. Add a new effort band for all blocks

**Decision:** Option 2. Foundation-specific constant
`FOUNDATION_MAX_EFFORT_FOR_INCREASE = 7`; `FoundationModel.compute()` refuses
a weight increase when the logged effort is 8-10, even if the rep cap was
hit. ADR-018's canonical bands (easy 1-4 / moderate 5-8 / hard 9-10) and the
other models stay unchanged; this does not reinterpret the scale app-wide.
Missing effort stays neutral (5) via `normalize_effort`. This is the sole
behavioral difference from ordinary double progression in Foundation.

**Consequence:** Foundation progresses more conservatively than other blocks,
matching the "lower intensity to prepare the body" promise made in the Quick
Setup question. Tracked as algorithm tuning in `TODO.md` → "Any tuning".

---

## ADR-021 — Phase weeks are elapsed calendar weeks, not a stored counter

Status: accepted
Date: 2026-12-26
Tags: [progression, block-state, phase, auto-advance]

**Context:** Production `block_state.week_number` was 1 for user 2 despite
337 set logs over 12 distinct training weeks (Aug–Dec 2026). The only
increment is `PATCH /api/progression/block-state/advance` with
`advance_week=true`, which has no caller; auto-advance in
`/api/progression/calculate` reads the counter via `can_advance_phase()` but
never advances it. `start_date` is written in three places and never read.
Foundation therefore never rotated to Hypertrophy — the "6 weeks consistent
effort" design never ran. The Quick Setup block-state POST re-anchors
`start_date` but that had no functional effect.

**Options considered:**
1. Derive weeks from elapsed calendar time since `start_date`
2. Derive weeks from distinct calendar weeks containing logged sets
3. Add a producer that increments `week_number` when a session completes

**Decision:** Option 1. `weeks_in_phase = max(1, (now − start_date).days // 7
+ 1)`, fed into `can_advance_phase()`; `GET /api/progression/block-state`
returns the derived week so the Ready screen's "Week N" is truthful;
`week_number` becomes a cached display value. Auto-advance must also reset
`start_date = now()` when the phase changes (it currently does not). Rest is
part of the process, so a week with no logged sets still counts as a week.
`PHASE_ADVANCEMENT_THRESHOLDS`, `compute_load(window_days=21)` and
`BLOCK_ADVANCEMENT_THRESHOLDS` load thresholds stay unchanged.

**Consequence:** The 6-week Foundation → Hypertrophy rotation becomes
reachable without any new writer or user action. The load meter gate remains
the "did the user actually show up" check: both weeks AND load ≥ threshold
(60% for foundation) are required. **Open:** the user wants to make sure the
gate is not so strict that a user never leaves a phase — an escape valve
(max-weeks cap, decaying threshold, or softer threshold) is not yet designed.

---

## ADR-022 — User-controlled phase transition prompt at the week threshold

Status: accepted
Date: 2026-12-26
Tags: [progression, phase, auto-advance, ui, popup]

**Context:** ADR-021 derives weeks from elapsed calendar time, but the load
meter gate (foundation 60%) could still trap a user in a phase forever — the
user's live load is 51%. Automatic escape valves (max-weeks cap, decaying
threshold) were considered and rejected: the phase change should be an explicit
user decision, with coaching context, not a silent backend event.

**Options considered:**
1. Max-weeks cap — advance automatically after N weeks regardless of load
2. Load threshold decaying with extra weeks
3. Prompt the user at the week threshold and let them choose (advance, extend,
   restart); keep prompting until they advance

**Decision:** Option 3. At `weeks_in_phase >= min_weeks` (6 for foundation_1),
show the existing advancement popup with two message variants:
- **Load met:** "Congrats — you completed the Foundation phase with a Load
  Meter of X% and a volume of Y. Are you ready to move to <next phase>?"
- **Load not met:** state that the 6-week threshold was reached but the Load
  Meter (X%) suggests low activity; remind why Foundation's lower-intensity
  prep matters (avoid getting hurt); then offer the same choices.
Choices: **Yes (advance)**, **No / Not now**, **+1 week**, **+2 weeks**, and
(when the phase is Foundation) **Start Foundation over again**. The popup
reappears at subsequent workout ends until the user picks Yes; an extension
postpones it for that duration. Yes calls `/api/progression/advancement/confirm`;
extend/restart need a new action parameter or endpoint that resets `start_date`
and `week_number` accordingly. ADR-021's `start_date` reset on phase change
applies here too. **The automatic auto-advance in
`/api/progression/calculate` no longer changes the phase on its own — reaching
the threshold only triggers the prompt. The user has the final say.**

**Consequence:** The load meter becomes advisory rather than a hard gate, so
no one is stuck. The user sees their own consistency data (load % and volume)
at the decision point, which requires the volume stat from the Home volume
tile backlog item. `coach_progression` ON/OFF governs whether the threshold
check runs (so whether the prompt is offered); there is no silent phase change
left in `calculate`.

---

## ADR-023 — Configurable workout-week start day

Status: accepted
Date: 2026-12-26
Tags: [progression, settings, questionnaire, phase, week]

**Context:** ADR-021 derives phase weeks from elapsed calendar time and
`volume_stats` groups by Monday-start calendar weeks. ADR-022 lets the user
choose when to change phase. The user wants no midweek phase switch and does
not want everyone assumed to be on a Monday start; the week start should also
drive when phases begin and when the prompt fires.

**Options considered:**
1. Fixed Monday–Sunday week (matches the existing volume grouping)
2. User-configurable week start day, exposed in Settings and Quick Setup
3. Infer the week from the questionnaire's `days_per_week` / equipment answers

**Decision:** Option 2. Add a `workout_week_start` user setting (one of
`monday`…`sunday`, default `monday`) in Settings and as a Quick Setup question.
It becomes the single source of truth for: the week boundary used by
`volume_stats`, the anchor for `weeks_in_phase`, the date a phase change takes
effect, and when the ADR-022 prompt is offered. Until implemented, callers
must not assume Monday.

**Consequence:** `_week_start()` in `main.py` is currently hardcoded to
`d.weekday()` (Monday) and must read the setting; `get_block_state`,
`check_advancement` and `confirm_advancement` need the same. `volume_stats`'s
"this week / previous week" then follows the user's week rather than the
calendar default. **Open (not decided):** when Foundation's phase 1 actually
starts (app open vs first workout, and whether to back-date `start_date` to the
configured week start), and whether a scheduled local notification can trigger
the phase-change event independent of a completed workout.

---

## ADR-024 — Phase anchor at first completed workout; in-app last-week prompt

Status: accepted
Date: 2026-12-26
Tags: [progression, phase, onboarding, week, popup, notifications]

**Context:** ADR-023 made the workout-week start configurable. ADR-021 derives
phase weeks from `block_state.start_date`; ADR-022 lets the user decide when to
change phase. Two questions remained: when Foundation phase 1 actually starts,
and whether a phone notification can trigger the phase change independent of a
completed workout. The user observed that someone may download the app, set
Monday as their week start in the questionnaire, and spend the current week
(or up to two weeks) setting the app up before training.

**Options considered (anchor):** back-date at Quick Setup; back-date at first
completed workout; create block state only at first completed workout.
**Options considered (notification):** scheduled local notification; remote
push (APNs); in-app popup only.

**Decision:**
1. **Anchor at the first completed workout, not at app open or setup.**
   `start_date` is set to the configured week-start day of the week containing
   that first workout (so a Monday-start user who first trains Monday is
   anchored to that Monday; a first workout on Tuesday is back-dated to Monday).
   The 6-week clock therefore begins when they actually train. Rest still
   counts (ADR-021). Neither `GET /progression/block-state` nor Quick Setup's
   `POST /progression/block-state` should create/anchor the clock anymore.
2. **In-app popup for now, not phone notifications.** During the last week of
   the phase, show a prompt of the form "This week is your last week in the
   Foundation phase; Hypertrophy will start on <week-start day>." Keep the
   existing ADR-022 choices (accept the change, extend another week, start
   over) so the user finishes the current week in the old phase and starts the
   next phase mentally prepared on the configured week-start day. IOS local /
   remote notifications are explicitly deferred to later.

**Consequence:** Phase changes never land midweek and never fire before the
user has trained. Implementation needs: a first-workout hook (the
`POST /sessions/{id}/end` or `create_set_log` path, where `BlockState` is
already read) that anchors `start_date`; a pending-phase-change state that
survives restarts and is applied on the week-start day; a last-week prompt
trigger distinct from the current threshold-reached trigger; and
`volume_stats._week_start()` to read `workout_week_start` (ADR-023). The
`weeks_in_phase` `max(1, ...)` clamp means a future `start_date` must not be
used to represent the pending change.

---

## ADR-025 — Home phase-status tile and its date semantics

Status: accepted
Date: 2026-12-26
Tags: [progression, home, ui, phase-status]

**Context:** The user wanted current block status (phase, week, and a phase-end
or transition date) somewhere persistent, and chose a Home tile over a Settings
row. The date was ambiguous: minimum-weeks date, last day of phase, or the
accepted transition date. This was a delegated technical decision.

**Decision:** Add a read-only `GET /api/progression/phase-status` endpoint (no
writes; `get_block_state` and the advancement paths remain the only writers)
and a Home tile showing the block name, "Week N of M", a progress bar, and one
date line:
- unanchored: "Complete your first workout to start the phase clock"
- pending change: "<next phase> starts <weekday> <effective date>"
- last week: "Last week — <next phase> can start <weekday> <date>"
- otherwise: "Earliest next phase: <weekday> <date>" where the date is
  `start_date + min_weeks × 7` aligned to `workout_week_start`.

No fabricated "phase end" label: the projected date is explicitly earliest,
and the confirmed date comes only from `pending_phase_change`.

**Consequence:** The tile can be fetched on app open without side effects; the
Ready-screen pill and active-workout header stay unchanged. `coach_progression`
OFF still shows the status (phases are manual but visible).

---

## ADR-026 — Progression track is the template's `type` plus a user-level `training_style` setting

Status: accepted
Date: 2026-12-26
Tags: [progression, two-track, data-model, onboarding]

**Context:** The two-track design splits training into `type="strength"`
templates (block periodization: Foundation -> Hypertrophy -> Strength A/B/Peak
-> Deload, weight/reps prescriptions, phases) and `type="hiit"` templates (HIIT
progression: benchmark retest / score over time, no phase vocabulary). The user
restated the product intent: the app is a progression tool; progression and
tracking differ by workout style; the app tells the user how this works;
traditional bodybuilding work uses Strength templates and the five-phase model,
HIIT work uses HIIT templates so it can be progressed properly, and both are
allowed; building HIIT-style work inside a Strength template produces a
progression path over time that makes no sense. Step 1 of
`docs/two-track-progression-plan.md` needs an explicit track concept, and its
open question was whether to reuse `WorkoutTemplate.type` + `hiit_format` or add
a `progression_track` column (Alembic + SQLite guard). The user chose option A.

**Options:** A) reuse `type`/`hiit_format` for the template track plus a
`training_style` AppSetting; B) add a `progression_track` column on
`WorkoutTemplate` plus `training_style`; C) add the column and make it
authoritative over `type`, backfilled from `type`.

**Decision:**
1. The template-level track is `WorkoutTemplate.type` (`strength` | `hiit` |
   `active_rest`), with `hiit_format` naming the HIIT sub-format. No new column,
   no Alembic revision, no SQLite guard, no backfill; existing rows already
   carry the correct value.
2. A user-level `training_style` AppSetting (`strength` | `hiit` | `mixed`,
   default `strength`) is the server-authoritative summary for surfaces with no
   template in view (Home, Settings, Quick Setup). It **accompanies**
   `coach_progression` rather than replacing it: `coach_progression` still gates
   whether the phase prompt is offered; `training_style` gates whether phase
   vocabulary appears at all.
3. `active_rest` resolves to no progression track (no prescriptions, no phase
   clock contribution) until a dedicated behavior is designed.
4. The split is by template, not by equipment or exercise. Kettlebell and
   HIIT-style exercises remain available in any template; the guardrail is the
   onboarding explainer (plan step 7) and the user's template choice, not a
   restricted picker.

**Consequence:** Step 2 derives one flag from these two layers and gates
`phase_status`, `check_advancement`, `volume_stats`, `compute_load`,
session-targets, calculate, `end_session` anchoring and the frontend surfaces.
HIIT sessions no longer anchor the phase clock or trigger the prompt; mixed
users see strength-phase information only in strength contexts. No second
writer can drift from `type`, and no production data migration is needed. The
"HIIT work inside a strength template" case is addressed by explanation, not
validation — a warning or template validation remains a separate decision.

---

## ADR-027 — Canonical benchmark workouts are a global table, not templates

Status: accepted
Date: 2026-12-26
Tags: [progression, two-track, hiit, data-model, benchmark-taxonomy]

**Context:** The "Benchmark workout taxonomy / workout-definition foundation"
backlog item is a user-flagged come-back-to prerequisite for two-track plan
steps 3 (fixed-test representation / benchmark retesting) and 9 (global HIIT
library + HIIT of the Day). CrossFit benchmarks are named, fixed tests whose
reps, loads and movement standards stay identical; results are logged with
date, score, Rx/scaling and standards, then compared like-for-like on retest.
Today `WorkoutTemplate` is per-user (`user_id`, `context_id`) with only
`type`, `hiit_format`, `time_limit_seconds`, `round_count`; `ExerciseEntry`
holds per-exercise sets/reps/weight; `amrap_result` is free-form JSON. There
is no family/category field, no global/curated workout table, no Rx/scaling
field and no movement standards, so two "identical" workouts cannot be bound
together for a comparable retest. The user chose option A.

**Options:** A) new global `BenchmarkWorkout` table with owner-curated
canonical definitions, templates referencing it and results bound to
`benchmark_workout_id`; B) extend `WorkoutTemplate` with family/category,
`is_global`/owner, standards and Rx fields so templates are the definitions;
C) curated JSON/code seed with results bound to a stable string key.

**Decision:**
1. Canonical workout definitions live in a new global `BenchmarkWorkout`
   table, owner-curated. A definition carries name, family/benchmark group,
   movements, loads, reps, rounds, time cap, standards and Rx/scaling options.
2. Per-user `WorkoutTemplate` rows are **not** the definitions. A template may
   reference a `benchmark_workout_id`; existing templates are untouched — no
   silent migration, backfill or deletion of production rows.
3. Results bind to `benchmark_workout_id` so retests are comparable. This is
   the foundation step 3's fixed-test representation and step 9's global
   library are built on.
4. ADR-026 still holds: `WorkoutTemplate.type` + `hiit_format` remains the
   progression-track switch. This taxonomy is a layer above the template, not
   a replacement for it, and does not change the equipment picker.

**Consequence:** Implementation needs a numbered Alembic revision plus the
SQLite `cols()` guard, Pydantic schemas and read/admin endpoints for
definitions, and a binding from results to `benchmark_workout_id`. Owner
curation is a data/admin path rather than a deploy-time seed. Still open: the
exact family/grouping shape (including whether "The Open" is a season/event
grouping), whether scaling is user-entered, and how definitions interact with
the structured-routine requirement. No code until those are settled.

---

## ADR-028 — Benchmark grouping: Places / Names / Seasons as a cadence label

Status: accepted
Date: 2026-12-26
Tags: [progression, two-track, hiit, benchmark-taxonomy, data-model]

**Context:** ADR-027 settled canonical benchmark workouts as a global
owner-curated `BenchmarkWorkout` table. The remaining grouping decision came
from the user's "built off the bible (Places/Names/Seasons)" direction: it
copies CrossFit's intent — Places and Names are repeatable HIIT workouts whose
fixed form makes progress measurable on retest, while Seasons are quarterly
benchmarks (a time-bound testing cadence), not just another named family.
Options offered were A) `group_type` plus a nullable quarter, B) a Season
container entity, C) label only with cadence deferred. The user chose A and
described a future social-competition board that is not part of this build.

**Decision:**
1. `BenchmarkWorkout` carries `group_type` (`place` | `name` | `season`) plus
   nullable `season_label` / `event_label` and a nullable `quarter` (year +
   Q1-Q4). No extra grouping table and no parent/child Season container.
2. Places and Names are repeatable fixed workouts. Step 3's retest model
   measures them through results bound to `benchmark_workout_id`; the grouping
   columns only label them.
3. A Season is a **cadence label logged per user**, not a container of
   workouts. Step 9's rotation reads `quarter` to schedule quarterly
   benchmarks.
4. A cross-user social board / competition over logged Season results is a
   **deferred future feature**, explicitly out of scope for steps 3 and 9. No
   social, feed, leaderboard or sharing code is written now.

**Consequence:** one table, one Alembic revision plus the SQLite guard for the
grouping columns. Quarterly cadence is data plus rotation logic rather than a
new entity. Season results stay per-user, so a future social board needs an
explicit aggregation/read path over those results plus its own scope decisions
(privacy, opt-in, what gets posted); it is recorded as a canonical backlog
item rather than folded into this schema.

---

## ADR-029 — Rx/scaling is a named option chosen at result time

Status: accepted
Date: 2026-12-26
Tags: [progression, two-track, hiit, benchmark-taxonomy, data-model]

**Context:** ADR-027 and ADR-028 established the global owner-curated
`BenchmarkWorkout` table and the Places / Names / Seasons grouping. A fixed
test is only comparable if the result says which variant was performed. The
plan's remaining open question was whether scaling is user-entered. Options
were A) `rx_standards` plus named `scaling_options`, chosen when logging, with
deltas grouped by scaling; B) free-text `scaling` on the result; C) Rx-only
for now. The user chose A.

**Decision:**
1. `BenchmarkWorkout` carries `rx_standards` (loads, reps, movement standards)
   and a set of named `scaling_options`.
2. A result stores the chosen `scaling` alongside the score, date and
   `benchmark_workout_id`. The user picks an option when logging — scaling is
   user-selected from curated options, not free text.
3. Step 3 computes retest deltas **only within the same scaling option**. A
   scaled result never silently competes with an Rx result, so every displayed
   delta is like-for-like.
4. Consequence for the deferred social board (ADR-028): ranking across scaled
   vs Rx results needs its own explicit rule; there is no implicit
   cross-scaling comparison to inherit.

**Consequence:** one table with grouping, standards and scaling columns; one
Alembic revision plus the SQLite guard; Pydantic schemas and read/admin
endpoints; and a result-side `scaling` field. The user later clarified that
"the bible" is only their naming-standard source for HIIT workouts — a
curation reference, not a dataset to ingest — so no import path is implied.
Only the structured-routine interaction (step 5) remains open and does not
block this schema.

---

## ADR-030 — Curated definitions instantiate into real, doable workouts

Status: accepted
Date: 2026-12-26
Tags: [progression, two-track, hiit, benchmark-taxonomy, data-model]

**Context:** ADR-027/028/029 shipped a global owner-curated `BenchmarkWorkout`
table, but curation produced *definition records* only: four endpoints, a
read-only catalogue screen with no start-workout action, and no path from a
definition to a `WorkoutTemplate` with real `ExerciseEntry` rows. The user
confirmed that the workout-building session means building **actual workouts**
(Places/Names selection, exercises added to workouts, workouts defined), not
just a catalogue. Options: A) definitions only, B) build the instantiation path
first then curate, C) curate now and add B later. The user chose B.

**Decision:**
1. A curated definition is instantiated into a **per-user** HIIT template
   (`type=hiit`, `hiit_format`/time cap/round count from the definition,
   `benchmark_workout_id` set) with real `ExerciseEntry` rows resolved from the
   definition's movements against `ExerciseLibrary`. Instantiation is
   idempotent per user.
2. Users can start that template through the normal pre-workout / active-workout
   flow; the Benchmarks screen exposes a start-workout action.
3. Completing a session whose template has `benchmark_workout_id` writes a
   `BenchmarkResult` bound to that definition and the session, with the
   user-selected scaling (ADR-029) and a deterministically derived score from
   `amrap_result`. No auto-prescription.
4. The definition catalogue stays **owner-only** (ADR-027, and the settled
   "no one will be able to create and add to this database" direction).
   Instantiation creates user-owned *templates*, not catalogue rows; users
   still cannot write to `benchmark_workouts`.
5. The `frontend/src/types.ts` `WorkoutTemplate` / `WorkoutTemplateUpdate`
   propagation gap for `benchmark_workout_id` is closed in the same change.

**Consequence:** the workout-building session becomes content curation through
the admin-only API, and users can see and do those workouts. Custom exercises
and user-built HIIT templates outside this standard remain a separate open
discussion with no accurate progression (see the canonical backlog item).
Structured-routine builder (step 5) and HIIT history/graph (step 6) remain
unbuilt.

---

## ADR-031 — HIIT skill session: a practice log, not a progression model

Status: accepted
Date: 2026-12-26
Tags: [progression, two-track, hiit, skill-session, data-model]

**Context:** Two-track plan step 4 was reframed (2026-12-26) from a "HIIT
strength day" to a skill/practice session: days that are not about time or
rounds, but working on a specific movement. The shipped code has no such
`hiit_format`; `amrap_result`/`BenchmarkResult` are time-, rounds- and
score-based. Options offered for what "progression" means were (A) skill
progression ladders, (B) practice log only, (C) a measurable max test. The
user chose a B-shaped answer with an explicit last-session recap: no
progression model, but a rich practice log surfaced on the next attempt.

**Decision:**
1. A skill session has **no progression model** — no phases, no +5 lb
   prescriptions, no score-over-time, no `BenchmarkResult` delta. It lives
   under `type="hiit"` with a new `hiit_format="skill"` (no schema change to
   the enum, since `hiit_format` is a free String column).
2. The practice log captures **sets, form quality, easily attachable tags,
   effort level, weight, reps, and a free-text area for anything else**
   (sets added by the user 2026-12-26). Reuse the existing shapes where they
   fit: `SetLog.effort` (1-10),
   `SetLog.form_quality` (0=clean / 1=struggled_held / 2=broke),
   `actual_weight`/`actual_reps`, and the PostWorkout quick-tag pattern.
3. On the **preview/Ready screen** before starting the same skill again, show
   **everything from the last attempt** — form quality, tags, effort, weight,
   reps and the text notes. This is the "see what I logged last time" surface
   for the skill track, not a progression comparison.
4. ADR-026/030 still hold: the track switch is `WorkoutTemplate.type` +
   `hiit_format`, curated definitions instantiate into per-user templates,
   and HIIT sessions never anchor the strength phase clock.

**Consequence:** the Ready-screen recap currently builds from
`api.getSessionSetLogs(last.id)` and `GET /api/exercise-names/last-session`
reads `SetLog` only, which is why HIIT history shows nothing there today.
Step 4 must teach that recap to read the skill-session log (or write
non-progression `SetLog` rows for skill sessions) and render the extra fields.
This overlaps two-track plan step 6 (HIIT history and graph); implement the
recap narrowly for skill sessions and do not claim HIIT graphs work. No
migration is needed for `hiit_format`, but any new result fields need the
Alembic revision + SQLite guard.

---

## ADR-032 — HIIT-specific pre- and post-workout summary modules

Status: accepted
Date: 2026-12-26
Tags: [progression, two-track, hiit, ui, summary, navigation]

**Context:** The user observed that the app is turning into two sides
(Traditional and HIIT) and asked whether the HIIT side should have its own
summary page, and whether a complete separation would be easier. Grounding:
ADR-026 already separates behavior by `WorkoutTemplate.type` + `hiit_format`;
result shapes differ (`SetLog` vs `amrap_result` / `BenchmarkResult`), but
`HistoryScreen`, `PreWorkoutScreen`, `PostWorkoutScreen` and `HomeScreen` are
shared with format branches, and `App.tsx` has one `View` union and one
`viewToTab` mapping. The Ready recap reads `SetLog` only, which is why it
cannot show the ADR-031 skill-session log (sets, form quality, tags, effort,
weight, reps, notes). Options: A) a dedicated HIIT summary screen routed by
track with shared Home/History/nav, B) a complete split with a HIIT tab and
duplicated screens, C) extend the existing shared recap (step 6). The user
chose A and clarified: "Not a complete separation, just the pre and post
summary module built specifically for the HIIT section."

**Decision:**
1. Add **HIIT-only pre-workout (Ready/preview) and post-workout summary
   modules** — e.g. `HiitPreWorkoutScreen` / `HiitPostWorkoutScreen` — as new
   `View` values in `App.tsx`, mapped to the existing `workouts` tab. They read
   HIIT result shapes directly instead of `SetLog`.
2. **No complete separation**: keep the shared Home screen, History list/tab,
   tab bar, auth, and the single `View` union / `viewToTab` mapping. Do not
   duplicate those screens or add a HIIT tab.
3. Route to the HIIT modules by the **loaded template's track**
   (`type === "hiit"` and its `hiit_format`), consistent with ADR-026 — not by
   the user-level `training_style`. Strength templates keep the existing
   `PreWorkoutScreen` / `PostWorkoutScreen` unchanged.
4. The HIIT pre-workout module owns the ADR-031 last-attempt recap: show
   everything from the previous attempt of the same workout (sets, form
   quality, tags, effort, weight, reps, text notes). The HIIT post-workout
   module owns the practice/result logging for `amrap`, `for_rounds` and
   `skill` formats, including the scaling picker for curated benchmarks
   (ADR-029/030).
5. Existing `HistoryScreen`'s `if (s.amrap_result)` block stays for now; this
   decision does not replace it. It overlaps two-track plan step 6 (HIIT
   history/graph) — implement the pre/post modules narrowly and do not claim
   HIIT graphs work.

**Consequence:** the strength surfaces stay untouched and regression risk is
bounded to the HIIT branch. The ADR-031 skill recap becomes implementable
without teaching a `SetLog`-only screen three HIIT result shapes. `App.tsx`
needs to know the selected template's track before choosing the pre-workout
view, so the routing decision is a small change there. No new DB schema is
implied by this ADR.

---

## Change Log

- 2026-07-31 — Normalized all entries to ADR format with status/tags/consequence
- 2026-08-04 — Added ADR-010 through ADR-014
- 2026-08-06 — Added ADR-015 (agent deploy ownership)
- 2026-12-23 — Added ADR-016 (retire in-app AI coach tab in favor of MCP)
- 2026-12-23 — Added ADR-017 (no bundled AI; full removal inventory, MCP is the only AI path)
- 2026-12-24 — Added ADR-018 (1-10 effort bands: easy 1-4 / moderate 5-8 / hard 9-10)
- 2026-12-25 — Added ADR-019 (4-question first-run Quick Setup, forced once, server-side gate) and ADR-020 (Foundation effort ≤7 gate before weight increase)
- 2026-12-26 — Added ADR-021 (phase weeks derived from elapsed calendar weeks since phase start) and ADR-022 (user-controlled phase transition prompt at the week threshold)
- 2026-12-26 — Added ADR-023 (configurable workout-week start day in Settings + Quick Setup) and ADR-024 (anchor at first completed workout; in-app last-week prompt, notifications deferred)
- 2026-12-26 — Added ADR-025 (Home phase-status tile, read-only endpoint and date semantics)
- 2026-12-26 — Added ADR-026 (progression track = `WorkoutTemplate.type` + `hiit_format`, user-level `training_style` AppSetting; option A)
- 2026-12-26 — Added ADR-027 (canonical benchmark workouts as a global `BenchmarkWorkout` table; option A)
- 2026-12-26 — Added ADR-028 (`group_type` place/name/season + quarter; Season is a per-user cadence label, social board deferred)
- 2026-12-26 — Added ADR-029 (`rx_standards` + named `scaling_options`; deltas grouped by scaling, option A)
- 2026-12-26 — Added ADR-030 (curated definitions instantiate into per-user doable HIIT templates with bound results; option B)
- 2026-12-26 — Added ADR-031 (HIIT skill session = practice log with form quality, tags, effort, weight, reps and notes; last-attempt recap on the Ready screen; no progression model)
- 2026-12-26 — Added ADR-032 (HIIT-specific pre/post summary modules routed by template track; no complete separation; option A)
