---
last_updated: 2026-12-28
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

## ADR-033 — Places and Names are fixed workouts; Season is a quarterly cadence that selects them

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, grouping]

**Context:** ADR-028 made `group_type` (`place` | `name` | `season`) a label
only, with no parent/child container. As the owner-curated benchmark library
grows, the user needs the grouping to preserve the integrity of what each
workout is and to keep workouts whole-body and comparable on retest. Options
were (A) Places/Names are fixed repeatable workouts and Season is a quarterly
cadence selecting which workouts to test, (B) all three are fixed workouts with
Season as a label, (C) Season is a container of workouts. The user chose A.

**Decision:**
1. `place` and `name` rows are fixed, repeatable benchmark workouts. Each is a
   canonical definition whose movements, loads, reps, rounds, time cap and
   standards stay identical so `BenchmarkResult` deltas are comparable.
2. `season` is a **quarterly cadence**, not a standalone workout: it selects
   which Place/Name workouts to test in a given `quarter` (step 9's rotation
   reads `quarter`). `group_type="season"` rows must not be instantiated as
   doable workouts; the exact representation of the cadence (a selection rule
   on Place/Name rows vs a separate season-definition row) remains open.
3. All three groups are benchmarked in their own way, but the distinction
   between a Place workout and a Name workout, and the Season's own benchmark
   semantics, are **not yet settled** — they are the next design questions.
4. Whole-body integrity is grounded in `ExerciseLibrary.movement_pattern`
   (already populated); see `docs/hiit-exercise-audit.md` for the 525
   HIIT-usable movements and the gaps to add before curating benchmarks.

**Consequence:** no schema change is implied by this decision alone; admin
curation validation must stop Season rows from being instantiated as workouts.
ADR-028's "no Season container" rule holds. Open questions carried in
`FEATURE-REQUESTS.md`: Place vs Name distinction, Season's benchmark
semantics, definition immutability/versioning, and whole-body coverage rules.

---

## ADR-034 — Christian purpose split: Names are measuring sticks, Places are commemorative tests, and every workout carries significance

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, grouping, significance]

**Context:** ADR-033 settled Places/Names as fixed workouts and Season as a
quarterly cadence. Grounded in CrossFit's Girls vs Heroes distinction
(purpose and naming origin, not scoring mechanics — see the research note in
`FEATURE-REQUESTS.md`), the user settled on mirroring that split in a
Christian version: **Names = repeatable measuring stick** (Girls analogue),
**Places = commemorative test with its own intent** (Heroes analogue). Every
workout, whether a Name (e.g. John) or a Place (e.g. Jericho), should give
a summary, verse, or passage about the significance of that person or place.

**Decision:**
1. `group_type="name"` is a **repeatable measuring stick**: fixed definition,
   retest deltas computed within the same scaling option (ADR-029), compared
   over time.
2. `group_type="place"` is a **commemorative test with its own intent**:
   performed and logged with date, scaling, score/notes, but with no
   retest-delta expectation — the significance of the place is the point, not
   repeated improvement against a prior score.
3. **Every `BenchmarkWorkout`** (both `name` and `place`) carries a
   significance field: a summary, verse, or passage about the significance of
   that person or place. This is part of the canonical definition, surfaced
   wherever the workout is presented (Benchmarks screen, pre-workout preview /
   ADR-032 HIIT module, and the instantiated template).
4. ADR-033's Season cadence holds: `season` is not a standalone workout.
   Season's own benchmark semantics remain open.

**Consequence:** `name` and `place` now have different result semantics, so
the retest-delta path should be scoped to measuring-stick (`name`) workouts
and `place` results shown without a delta. `BenchmarkWorkout` has no
significance/summary/verse/passage column today — adding it needs an Alembic
revision + SQLite `cols()` guard, propagation through
`BenchmarkWorkoutOut`/`Create`, the local curation form, and the frontend
screens. No code until the remaining open questions are scoped.

---

## ADR-035 — Season is the quarterly midterm: an owner-built, tougher standalone workout

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, grouping, season]

**Context:** ADR-028/033/034 defined `season` as a quarterly cadence label,
not a standalone workout, and `group_type="season"` rows were not to be
instantiated. The user now settles the Season's own benchmark semantics in a
quiz / test / midterm metaphor: **Names and Places are quizzes and tests;
the Season is the midterm** — a workout the owner builds for that quarter
that is a little bit tougher, rather than a label over a set of other workouts.
This supersedes ADR-028 decision 3, ADR-033 decision 2's "not a standalone
workout / must not be instantiated" rule, and ADR-034 decision 4.

**Decision:**
1. `group_type="season"` is a **doable, standalone quarterly midterm
   workout** built and curated by the owner for its `quarter`, intentionally a
   little tougher than the Names (quizzes / repeatable measuring sticks) and
   Places (commemorative tests).
2. A Season benchmark is scored on its own like any other fixed workout;
   it is not a container of other workouts and does not aggregate their
   results. Step 9's rotation reads `quarter` to surface that quarter's
   midterm.
3. "A little bit tougher" is an owner curation guideline, not an enforced
   difficulty score — no automated toughness gate is implied.
4. No enum or `group_type` schema change is needed (the column already
   accepts `season`), but admin curation validation and the instantiation
   path must stop rejecting `season` rows as non-doable.

**Consequence:** the three groups now have distinct benchmark semantics:
Names = repeatable measuring stick / quiz (retest deltas within scaling),
Places = commemorative test (no retest-delta expectation), Season = tougher
quarterly midterm (doable, bound to `quarter`). Every workout, including a
Season midterm, carries the ADR-034 significance field (summary, verse, or
passage) unless the user explicitly exempts it. Open questions carried in
`FEATURE-REQUESTS.md`: definition immutability/versioning, whole-body
coverage rules, significance field shape, and where validation lives.

---

## ADR-036 — Per-attempt conditions, atmosphere/feel/injury notes, and quick tags feed the next pre-workout summary

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, result-capture, recap]

**Context:** The user settled that the canonical `BenchmarkWorkout` holds the
standard (standard weight, reps, time cap, standards), while the user
defines their own weights, reps, and times per attempt. To keep retests
honest and build a mental picture of each workout, the user wants every
attempt to capture what they actually used plus how it felt, and to see
all of it the next time that workout (e.g. "John") comes up as the WOD.

**Decision:**
1. `BenchmarkResult` captures the **actual conditions of the attempt**:
   user-defined weights, reps, and time used, alongside the existing
   `scaling`, `score`, `score_value`, and `completed_at`. Deltas compare only
   attempts with comparable conditions (at minimum the same scaling, and
   with the recorded conditions available so the user can see what changed).
2. Each attempt also captures a **free-text field for atmosphere, how they
   felt, and any injuries**, plus **quick-tap tags** that accumulate a mental
   picture of the workout over time. Reuse the existing quick-tag chip pattern
   from `PreWorkoutScreen.tsx` (`quickTags` / `toggleTag`) and the
   `WorkoutSession.pre_workout_mood` / `pre_workout_tags` precedent, but
   store these on the attempt/result so they are tied to that benchmark
   definition rather than to an unrelated session check-in.
3. When a workout next appears as the WOD, the **pre-workout summary
   presents all of this** — last attempt's actual weights/reps/time,
   atmosphere/feel/injury notes, quick tags, and the ADR-034 significance
   field (summary, verse, or passage) — for that definition. This is the
   HIIT pre-workout module settled in ADR-032; the existing
   `PreWorkoutScreen` recap reads `SetLog` only and cannot show it.

**Consequence:** `BenchmarkResult` needs new columns for actual conditions,
notes/atmosphere, and tags (Alembic revision + SQLite `cols()` guard),
plus propagation through `BenchmarkResultCreate`/`Out`, the session result
binding in `update_session_amrap_result` (`main.py` ~2034), and the new
HIIT pre-workout module. `BenchmarkResult` currently has only `scaling`,
`score`, `score_value`, `notes`, `session_id`, `completed_at`, and
`_score_from_amrap_result` derives `score_value` as total logged reps —
so neither actual conditions nor tags are stored today. No code until the
remaining open questions are scoped.

---

## ADR-037 — Names and Places are both repeatable measuring sticks (HIIT vs traditional); Season ties them together

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, grouping, strength]

**Context:** ADR-034 (Christian version of CrossFit's Girls/Heroes) set Names
as repeatable measuring sticks and Places as commemorative tests with no
retest expectation. The user has since clarified that the commemorative
split was only an attempt to copy CrossFit and does not fit his program:
**both Names and Places should be repeatable measuring sticks**, with the
difference being modality — Names are HIIT, Places are traditional strength.
The user also reframed Season from ADR-035's standalone tougher workout into
a hybrid that **ties Names and Places together into a single
HIIT/Traditional workout** for the quarter. ADR-034's significance field
(summary, verse, or passage on every workout) and ADR-036's per-attempt
capture and pre-workout summary still hold.

**Decision:**
1. `group_type="name"` = **repeatable HIIT measuring stick** (e.g. John):
   fixed definition, retest deltas within the same scaling.
2. `group_type="place"` = **repeatable traditional strength measuring
   stick** (e.g. Jericho = 7×7 bench, deadlift, back squat; Nineveh =
   bench, incline press, DB overhead tricep extensions): fixed definition,
   retest deltas within the same scaling. ADR-034's "commemorative / no
   retest-delta expectation" rule for Places is **superseded** — the
   significance (verse/passage) stays, but the workout is measured.
3. `group_type="season"` = **quarterly midterm that ties a Name and a Place
   together into one HIIT/Traditional workout** — bound to `quarter`,
   doable, intentionally tougher. ADR-035's "standalone workout unrelated
   to other workouts" rule is **superseded**.
4. Every workout across all three groups carries the ADR-034 significance
   field and ADR-036 per-attempt conditions, atmosphere/feel/injury notes,
   and quick tags, surfaced on the next pre-workout summary.

**Consequence:** `list_benchmark_results` already computes deltas for any
workout within the same scaling, so both Names and Places get deltas with
no endpoint change. However `_score_from_amrap_result` derives
`score_value` as total logged reps, which ignores load and therefore cannot
express a traditional strength day's improvement (7×7 at 135 lb and 7×7 at
185 lb both score 147 reps) — a strength score metric must be chosen.
`instantiate_benchmark_workout` always creates `type=hiit` templates;
Place definitions need `type=strength` instantiation (set grid, compound
lifts, traditional cardio such as 10 min stair stepper or walk/run) and a
decision on whether fixed benchmark prescriptions or `model_picker`
progression applies. No code until these are settled.

---

## ADR-038 — Weekly program rotation: 3 benchmarks + a skill day, with a 2:1 Name/Place emphasis that alternates weekly

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, program-structure]

**Context:** The two-track plan's step 9 rotation reads `quarter` to surface
quarterly benchmarks, and research notes grounded an 8–12 week retest window
and a 3–4 days/week practitioner baseline. The user settled the program as a
week-to-week mix of Names (HIIT) and Places (traditional strength), each
standardized as a benchmark (ADR-037), with a freestyle side for user-built
workouts and an optional rest/practice day (ADR-031). The remaining fork was
what "rotating between Names and Places" means for the weekly slots.

**Decision:**
1. Every week has **exactly 3 benchmark workouts plus a skill day**. The skill
   day is optional for the individual: rest, or the ADR-031
   `hiit_format="skill"` practice log.
2. The 3 benchmark slots split **2:1 between the two groups**, alternating
   which group gets two: a week is either **2 Names + 1 Place** or **1 Name +
   2 Places**. This gives a deterministic weekly emphasis while guaranteeing
   both modalities every week; it is the user's "mix and match weeks" idea
   expressed as a rule.
3. Both groups remain standardized benchmarks with retest deltas within the
   same scaling (ADR-037), ADR-034 significance, and ADR-036 per-attempt
   capture and pre-workout summary. Season midterms (ADR-035/037) remain
   quarterly with a `quarter` label.
4. No requirement that every user performs every workout remains a product
   principle, but the program rotation itself is deterministic at 3/week.

**Consequence:** at 3 benchmark slots/week, keeping each workout's retest gap
within the grounded 8–12 week window requires **~24–36 distinct workouts**
(3 × 8–12), and since each group averages 1.5 slots/week that is ~12–18
Names plus ~12–18 Places. The earlier ~16–20 workout target assumed 2
benchmark slots/week and would now produce a ~5–7 week full rotation, tighter
than the guidance. Curation load therefore rises, or retests come sooner.
No code until the cycle size and remaining open questions are scoped.

---

## ADR-039 — Cycle size ~24–30, identified first, built in phases toward 30–40 workouts

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, curation]

**Context:** ADR-038 settled 3 benchmark workouts + a skill day per week with
a 2:1 Name/Place emphasis and noted that the 8–12 week retest window implies
~24–36 distinct workouts. The cycle-size question was the remaining open
item in the canonical backlog entry; the user chose the larger cycle and a
phased build.

**Decision:**
1. The target rotating cycle is **~24–30 workouts** (~12–15 Names + ~12–15
   Places), matching the grounded 8–12 week retest window at 3 benchmarks/
   week (ADR-038).
2. **Names and Places are identified first** (the naming/content work the
   user owns), then a **couple of workouts are built**, and the catalogue
   grows in phases toward **30–40 workouts**. This is the "start small,
   expand" approach applied inside the larger settled cycle, not a small
   permanent cycle.
3. No names, movements, loads, or verses are invented by the agent; content
   is owner-curated through the existing admin-only curation path. The
   catalogue ships empty until the user builds it.

**Consequence:** 30 workouts at 3/week = a 10-week full rotation; 36 = 12
weeks; 40 = ~13 weeks, slightly beyond the 8–12 week guidance but consistent
with the "work toward" target. The first built pair unblocks build 1.0 (16)
on-device testing (the active gate). Remaining open questions — strength
score metric, fixed vs `model_picker` progression for Places, definition
immutability, week-level coverage rule, significance field shape/tag
vocabulary, and where validation lives — must be scoped before the code
paths for a traditional Place are built.

---

## ADR-040 — Traditional Place score is total volume: Σ weight × reps × sets

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, scoring, strength]

**Context:** ADR-037 made Places repeatable traditional strength measuring
sticks, so they need a score that expresses strength improvement on retest.
`_score_from_amrap_result` derives `BenchmarkResult.score_value` as total
logged reps across `rounds_data`, ignoring load — 7×7 at 135 lb and 7×7 at
185 lb both score 147 reps. The user chose a scoring system that includes
weight, reps, and sets.

**Decision:**
1. A `group_type="place"` workout's `score_value` is **total volume**:
   Σ (weight × reps) over every logged set/round across the workout's
   movements. Sets are inherently included because each set contributes its
   own weight × reps term. The `score` display string shows the volume in
   the user's units.
2. Retest deltas for Places compare this volume within the same `scaling`
   option (ADR-029/037); `list_benchmark_results` already computes deltas
   generically, so no endpoint change is needed.
3. Names keep the existing total-reps score for HIIT. The score formula is
   chosen by the workout's group/format, not applied globally.
4. ADR-036's per-attempt conditions, notes and tags stay alongside the score.

**Consequence:** no new columns are needed for the score itself — the
existing `amrap_result` JSON already carries `actual_weight` and
`actual_reps` per `rounds_data` row (7 sets can be 7 rounds), and the
Σ weight×reps formula already exists in `HistoryScreen` total volume,
`PreWorkoutScreen` recap (`exVolume`) and `PostWorkoutScreen` summary.
Work needed: a `_score_from_amrap_result` branch for volume, the display
string, and letting Place definitions instantiate as `type="strength"`
templates so the set grid logs loads and reps. Caveat: changing the
exercise list or adding sets between retests changes the comparison, so
the fixed definition must stay unchanged (open question 3 in the backlog).

---

## ADR-041 — The standard is fixed once a workout is named; only results vary

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, curation, scoring, data-model]

**Context:** ADR-040 settled total-volume scoring for Places and flagged that
changing the exercise list or set count between retests breaks the
comparison. The grounded CrossFit research note in `FEATURE-REQUESTS.md`
showed benchmarks are published as fixed definitions and never edited, with
variation recorded on the result side (Rx/scaling). The user settled both
remaining forks at once: Places use **fixed benchmark prescriptions**, and
**once a workout is named, its standard never changes — only the results of
the user doing it**.

**Decision:**
1. Program-side Places instantiate as `type="strength"` templates with
   **fixed benchmark prescriptions** (e.g. Jericho always 7×7 at the
   standard loads). No `model_picker` / `BlockState` phase clock and no
   +5 lb auto-progression on program-side benchmark workouts. The user
   chooses their own weights, reps, and times per attempt (ADR-036), and
   improvement shows as volume on retest (ADR-040).
2. A curated `BenchmarkWorkout`'s **standard is immutable**: `name`,
   `definition`, `rx_standards`, `scaling_options`, and `group_type` do
   not change once the workout is named. Only `BenchmarkResult` rows
   (score, conditions, notes, tags) accumulate. A genuinely different
   test is a **new named workout**, matching CrossFit's "New Girls"
   precedent — not an edit to an existing one. **The ADR-034 significance
   field (summary/verse/passage) is attached content, NOT part of the
   standard**: it never enters `_score_from_amrap_result` or the delta,
   so it can be corrected or expanded without affecting comparability.
3. This applies to Names, Places and Season midterms. ADR-029's named
   scaling options and ADR-036's per-attempt capture remain the sanctioned
   way to express per-attempt variation without touching the definition.
4. Freestyle user-built templates remain outside this rule (ADR-037).

**Consequence:** the admin curation path needs a guard against editing a
definition (currently `POST /api/benchmark-workouts` only creates, so this
is mostly a rule to preserve), and the local curation form must not offer
an "edit definition" flow — a correction means a new row with a new name.
Adding the significance column is a normal additive Alembic revision +
SQLite `cols()` guard; it does not change any workout's standard and needs
no new workout rows. The significance shape is therefore not locked by
this ADR, only by the curation form we choose to build. The `BenchmarkResult`
condition/tag columns (ADR-036) are still pending. Retest deltas stay
comparable by construction.

---

## ADR-042 — Simple per-exercise +5 lb suggestion from the last attempt; user-overridable

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, prescriptions, strength]

**Context:** ADR-041 settled fixed benchmark prescriptions and an immutable
standard once a workout is named. The user then reframed this: use a simple
progression on Names and Places — show "last time you did this much weight on
bench press, let's start you at +5 lb", with the user free to change the
weight. This is the app *helping push progression*, not an enforced
prescription, and it reverses ADR-041's "no +5 lb auto-progression on
program-side benchmark workouts" rule while keeping its immutable standard.

**Decision:**
1. On a program-side benchmark workout (Name or Place), the pre-workout
   summary shows the last attempt's recorded conditions (ADR-036) and
   suggests **last weight + 5 lb per exercise** as the starting weight for
   the next attempt. No phase clock, no `BLOCK_REP_TARGETS` phase
   increments, no `model_picker` rep-cap triggers.
2. The suggestion is **advisory and user-overridable**: the user can always
   change the weight. It is a next-attempt starting value, not a change to
   the immutable standard (ADR-041) — the definition, `rx_standards` and
   `scaling_options` stay fixed, and ADR-040's volume score reflects whatever
   the user actually lifted.
3. Increments stay **per-exercise**, consistent with the user's standing
   preference and the `ExerciseEntry.progression_type` / `coach_rules` /
   preferences-model precedents; a single global +5 rule is not intended.
4. The suggestion belongs with the last-time recap on the pre-workout
   summary (ADR-032/036 HIIT module for Names; the `SetLog`-based recap for
   `type="strength"` Places), so "show what you did, then offer +5" is one
   surface.

**Consequence:** `backend/track.py`'s `strength_progression_enabled` still
gates `calculate_progression` and `_do_session_targets` to the strength
track, so this suggestion must be a **separate, read-only path** derived
from `BenchmarkResult` conditions rather than turning on the phase engine
for `type="hiit"` Names. No `BlockState` / `model_picker` changes and no
phase vocabulary in the program side. Still open: which movements count as
progression-worthy ("at least most of the exercises"), the week-level
coverage rule, significance field shape/tag vocabulary, and where curation
validation lives.

---

## ADR-043 — +5 suggestion applies to compound weighted movements, derived from existing tags

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, prescriptions, strength]

**Context:** ADR-042 settled a simple, advisory, user-overridable +5 lb
suggestion per exercise on Names and Places. The remaining open question was
which movements are progression-worthy ("at least most of the exercises").
The user chose the tag-derived option and narrowed it: certain movements
such as **kettlebell swings** are not ideal for a +5 bump, so the rule is
probably **just compound exercises**.

**Decision:**
1. The +5 suggestion is derived from **existing exercise tags**, with no new
   per-workout curation field: compound weighted movements where a weight
   was actually logged last time. Candidate signals are
   `ExerciseLibrary.movement_pattern` ending in `_compound`,
   `ExerciseLibrary.is_compound`, `equipment`, and the ADR-036 recorded
   `actual_weight` from the last attempt.
2. Bodyweight, cardio/distance, conditioning, isolation, and non-compound
   movements show last time's value with no bump.
3. ADR-042's advisory/overridable nature, per-exercise increments, separate
   read-only path (not the phase engine), and ADR-041's immutable standard
   all still hold.
4. **Not settled:** the exact exception mechanism for ballistic/technical
   compounds. Verified in `backend/workout.db`: `kettlebell swing` (id 904)
   is `movement_pattern=hinge_compound`, `is_compound=1`,
   `equipment=kettlebell` — so "compound only" by tag **includes** kettlebell
   swings and the other kettlebell cleans/jerks/snatches. An explicit
   exclusion rule is required; see the open question in `FEATURE-REQUESTS.md`.

**Consequence:** `is_compound` splits 553/831 rows and
`movement_pattern LIKE '%compound%'` spans 90 body weight, 84 barbell, 72
dumbbell, 50 cable, 37 leverage machine, 34 kettlebell, 32 smith machine,
and smaller buckets — so a derived rule needs both an equipment/pattern
filter and an exception list, not a single column check. `measurement_type`
is empty for these kettlebell rows, so "weighted" is best determined by
whether `actual_weight` was logged, not by `measurement_type`.

---

## ADR-044 — No progression suggestion on the program side; last-time summary only

Status: accepted
Date: 2026-12-28
Tags: [progression, two-track, hiit, benchmark-taxonomy, recap, simplification]

**Context:** ADR-042 settled an advisory +5 lb suggestion derived from the
last attempt, and ADR-043 narrowed it to compound weighted movements with an
open exception mechanism for ballistics such as kettlebell swings. The user
found that complexity unnecessary and simplified: **forget progression on
this side of the app** — just post the summary of the last time the user did
the workout, and let them go from there.

**Decision:**
1. ADR-042 and ADR-043 are **superseded**. There is **no +5 lb suggestion,
   no per-exercise increment logic, and no applicability/exception rules**
   on program-side benchmark workouts (Names, Places, Season).
2. ADR-041's "no `model_picker` / `BlockState` phases or +5 lb
   auto-progression on program-side benchmark workouts" rule is restored in
   full, along with the immutable standard once a workout is named.
3. The program-side pre-workout experience is **the last-time summary only**:
   ADR-036's per-attempt conditions (actual weights/reps/time),
   atmosphere/feel/injury text, quick tags, and the ADR-034 significance.
   The user chooses their own weights from there. Names need the ADR-032
   HIIT pre-workout module; `type="strength"` Places already have the
   `SetLog`-based recap.
4. ADR-040's volume score and ADR-029's like-for-like deltas stay; the
   user's own load choices are what make the score move.

**Consequence:** the separate read-only path from `BenchmarkResult`
conditions that ADR-042 required for Names is no longer needed — only the
recap read. The ballistic-exception open question in ADR-043 is retired.
Remaining open items are all secondary and additive: significance field
shape and tag vocabulary, week-level whole-body balance rule, and where
curation validation lives. None requires changing a named workout's
standard.

---

## ADR-045 — Two tiers: Free and Pro; Pro unlocks everything

Status: accepted
Date: 2026-12-28
Tags: [monetization, paid-tiers, gating, progression, program, mcp]

**Context:** The two-track plan and ADR-026..044 produced three capabilities
— a freestyle traditional progression side (`model_picker` / `BlockState`),
freestyle HIIT templates with History, and an owner-curated Names/Places
benchmark program side — plus a deferred MCP server (ADR-017). The user
asked which features were worth gating by paid tier and considered multiple
tiers, then settled on the simplest shape: **Free and Pro, with Pro getting
access to everything**; some users will use the program, some the freestyle
side. Canonical backlog item: `FEATURE-REQUESTS.md` → "Monetization / paid
tiers" → "Feature gating by paid tier".

**Decision:**
1. **Two tiers: Free and Pro.** No third tier, no separate program tier, and
   no per-feature add-ons. This retires the multi-tier open question.
2. **Free** = workout logging, History tab, and freestyle template building
   (traditional strength and HIIT templates with custom exercises). No
   progression model and no pre-workout / last-time summary.
3. **Pro unlocks everything**: the `model_picker` progression model and
   coach/phase surfaces, the pre-workout last-time summary (ADR-036 capture
   + ADR-032 HIIT module, plus the existing `SetLog` recap for
   `type="strength"` Places), **MCP server access when built**, and the
   **program workouts** (curated Names/Places/Seasons catalogue,
   instantiation, `BenchmarkResult` retest deltas and significance).
4. Gating must be **server-authoritative**, not just hidden UI: the
   `backend/track.py` progression flag chain, the catalogue/instantiate/
   result endpoints, and MCP token issuance/tool calls all check the
   entitlement. `GET /api/progression/track` should be able to report it.

**Consequence:** `User` has only `role` (user/admin), with no tier or
entitlement column and no StoreKit/receipt/Stripe purchase code (README lists
"[ ] Stripe subscriptions" as future work). So this needs a new entitlement
field + Alembic revision + SQLite `cols()` guard and server-side purchase/
receipt validation. TestFlight 1.0 (16) is IN_BETA_TESTING with ASC creds in
LastPass; grandfathering existing testers and the fact that askeo.fit is
also a web app are open implementation questions. No code until these are
scoped.

---

## ADR-046 — Curation is editable during the build, locked at paid release

Status: accepted
Date: 2026-12-29
Tags: [progression, two-track, hiit, benchmark-taxonomy, curation, release, monetization]

**Context:** ADR-041 made the curated standard immutable once a workout is
named, and its consequence noted that `POST /api/benchmark-workouts` only
creates definitions (no edit path), so immutability is mostly a rule to
preserve. While simulating placeholder workouts, the owner clarified the
phasing: **workouts can be modified while the app is being built**, but
**once it goes live and is pushed into a paid membership, the standards have
to be locked**. This refines (does not rewrite) ADR-041 by attaching the
lock to a release state rather than to the moment of naming.

**Decision:**
1. During the build/curation phase, owner-curated definitions may be edited
   or removed. Placeholder/simulation rows are build-phase data only and must
   never be curated into production under the real Names/Places.
2. At paid release, the standard (`name`, `definition`, `rx_standards`,
   `scaling_options`, `group_type`) is **locked**: no edits, no recreation
   under the same identity. A genuinely different test is a new named
   workout (ADR-041's "New Girls" precedent).
3. ADR-041's distinction survives: **significance is attached content**,
   not part of the standard, so the verse/passage remains correctable after
   the lock.
4. `BenchmarkResult` rows, `scaling` choices and per-attempt conditions/
   atmosphere/tags always remain writable — only the standard locks.

**Consequence:** the current code has **no edit or delete endpoint** for
`benchmark_workouts`; build-phase modification today means creating fresh
rows (the catalogue is empty and no results exist, so this is harmless).
**Settled 2026-12-29 (user):** no enforcement mechanism is needed. The
shared understanding of *why we won't change a standard after release* is
the rule; no lock flag, no admin edit path, no guard will be built. Retest
deltas stay comparable by curation discipline (the same way CrossFit keeps
fixed benchmarks), not by a system guarantee. Significance stays correctable
as attached content and results always stay writable.

---

## ADR-047 — Composition tags: upper / lower / cardio, equal counts, weekly coverage

Status: accepted
Date: 2026-12-29
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, composition, tagging]

**Context:** ADR-038 settled a deterministic weekly rotation (3 benchmark
slots + a skill day, 2:1 Name/Place emphasis alternating) and ADR-039 settled
a growing ~24–40 workout cycle. Step 9's "same for all users each day vs
per-user rotation" question was closed in favour of the same rotation for
all users. The owner then defined the composition rule behind the catalogue:
every week must hit **upper body, lower body, and cardio**; an even number of
workouts should represent each group equally so the rotation can cycle through
varied combinations while always covering all three; and a **tagged system**
should accomplish this. This is catalogue-level balance (option A of the
composition fork), not per-workout whole-body coverage.

**Decision:**
1. `BenchmarkWorkout` carries a **focus tag** for the program's composition
   axis: `upper` / `lower` / `cardio` (exact shape — single primary vs
   multi-tag — is the next open question below).
2. The catalogue is curated toward **equal counts per focus tag**, so each
   workout is "a piece of the pie" and the full set represents a balanced
   exercise system. Counts are visible during incremental curation so the
   owner can see which group needs the next workout.
3. The deterministic weekly rotation must produce 3 slots that **cover upper,
   lower and cardio**, while also honouring ADR-038's 2:1 Name/Place emphasis
   and `quarter` for Season midterms. These are two independent axes
   (modality vs body focus); the rotation satisfies both.
4. The rotation reads whatever rows exist, with graceful fallback while a
   focus group is empty (partial catalogue is normal per the 2026-12-29
   incremental-curation decision). No fixed-size assumption.

**Consequence:** no focus column exists today — an additive Alembic revision
+ SQLite `cols()` guard, schema propagation and a curation-form field are
needed. Derived classification from `movement_pattern` / `muscle_group` is
possible (the HIIT audit has both) but the audit/ADR-043 showed derived
tags mis-classify some movements (e.g. `kettlebell swing` is
`hinge_compound`). The rotation (step 9) is unbuilt, so this composition rule
can be built into it from the start. Season midterms' focus tagging is an
open detail. No code until the tag shape is scoped.

---

## ADR-048 — Focus tags are weighted, not binary

Status: accepted
Date: 2026-12-29
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, composition, tagging]

**Context:** ADR-047 settled focus tags `upper` / `lower` / `cardio`, equal
catalogue counts and weekly coverage of all three, leaving the tag shape
(single primary vs multi-tag) open. The owner proposed **weighting the tags**:
Jericho gets more weight on lower body but still carries upper body too. This
resolves the shape question — a weighted vector expresses both dominant
emphasis and secondary coverage, so neither single-primary nor flat multi-tag
is needed.

**Decision:**
1. Each `BenchmarkWorkout` carries a **weighted focus vector** across
   `upper` / `lower` / `cardio`, rather than one tag or a flat set of tags.
   A workout can be mostly lower body while still contributing some upper.
2. Catalogue balance (ADR-047 decision 2) becomes **equal summed weight per
   tag** across the available catalogue, not equal row counts. Weighted
   totals are visible during incremental curation so the owner can see which
   group is underweight and what to build next.
3. Weekly rotation coverage (ADR-047 decision 3) becomes a **weighted
   threshold**: the 3 slots' combined weights must cover upper, lower and
   cardio, while still honouring ADR-038's 2:1 Name/Place emphasis and
   `quarter` for Season midterms. Graceful fallback while a group is empty
   stays (partial catalogue is normal).
4. ADR-047's category-level balance intent, same-for-all-users rotation, and
   ADR-046's shared curation rule all still hold.

**Consequence:** a `focus_weights` column (JSON text) needs an additive
Alembic revision + SQLite `cols()` guard, schema propagation and curation
form inputs with validation; `GET /api/benchmark-workouts` already returns
all rows, so weighted totals can be computed client-side for the coverage
display. The rotation (step 9) is unbuilt, so weighted coverage can be
built in from the start. Open question: how weights are entered/represented
and what the weekly coverage threshold is.

---

## ADR-049 — Focus weights are percentages summing to 100

Status: accepted
Date: 2026-12-29
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, composition, tagging]

**Context:** ADR-048 settled weighted focus vectors across upper/lower/cardio
and left the weight representation and weekly coverage threshold open. The
owner settled the representation: percentages summing to 100 (option A of
the representation question).

**Decision:**
1. Each `BenchmarkWorkout.focus_weights` is JSON with three numeric keys
   (`upper`, `lower`, `cardio`) expressed as **percentages summing to 100**
   — e.g. Jericho `{"upper": 30, "lower": 60, "cardio": 10}`.
2. The curation form gets three numeric inputs with validation that the
   values are non-negative and sum to 100. `focus_weights` is an additive
   Alembic revision + SQLite `cols()` guard, propagated through
   `BenchmarkWorkoutOut` / `BenchmarkWorkoutCreate`.
3. Catalogue balance = equal **summed percentage** per tag across available
   workouts; the curation tool shows those totals as an advisory aid (no hard
   gate, no auto-rebalance — ADR-046/048).
4. Weekly rotation still honours ADR-038's 2:1 Name/Place emphasis and
   `quarter` for Season midterms, reading whatever rows exist with graceful
   fallback. The exact weekly coverage threshold remains open.

**Consequence:** `GET /api/benchmark-workouts` already returns all rows, so
weighted totals and the coverage display can be computed without a new
endpoint. The composition rule is now fully specified except for the weekly
threshold, after which the step 9 rotation can be built.

---

## ADR-050 — Weekly coverage threshold: each focus tag ≥ 100 across the 3 slots

Status: accepted
Date: 2026-12-29
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, composition, tagging]

**Context:** ADR-049 settled focus weights as percentages summing to 100 per
workout and left the weekly coverage threshold as the last open piece before
the step 9 rotation can be built. Three benchmark slots per week (ADR-038)
therefore contribute 300 percentage points; a proportional share is 100 per
tag. The owner settled option A: each tag ≥ 100 across the 3 slots.

**Decision:**
1. The deterministic weekly rotation must produce 3 slots whose combined
   `focus_weights` give **each of upper, lower and cardio at least 100** —
   one full workout's worth of emphasis per focus, a proportional third of
   the week.
2. The rotation also honours ADR-038's 2:1 Name/Place emphasis alternating
   weekly, `quarter` for Season midterms, and the same rotation for all users.
3. Because the catalogue is partial while the owner builds workouts
   incrementally (2026-12-29 decision), the rotation uses the already-settled
   **graceful fallback**: when no combination reaches 100 on every tag, it
   picks the best available combination rather than failing or leaving a slot
   empty. No fixed-size assumption.
4. Catalogue-level balance remains an advisory equal-summed-percentage target
   with a coverage display for the owner (ADR-048/049), not an enforcement
   gate (ADR-046).

**Consequence:** the composition rule is now fully specified. The remaining
work is implementation: a `focus_weights` column (additive Alembic revision
+ SQLite `cols()` guard), schema propagation, curation-form inputs with
sum-to-100 validation and coverage totals, and the step 9 rotation endpoint
with weighted coverage plus its tests.

---

## ADR-051 — One classification per exercise; workout-level weighted tags stay

Status: accepted
Date: 2026-12-29
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, composition, tagging, simplification]

**Context:** Asked whether an exercise can carry both tags (e.g. jump rope =
lower + cardio), the owner chose simplicity for the **exercise** layer:
"We go with the one classification on the exercise. Each exercise gets one
classification. Otherwise it will just become too complicated and we will get
no where." This was **only** about that exercise-level caveat. ADR-048/049/050
(weighted focus vectors on workouts, percentages summing to 100, weekly ≥100
per tag) are **not** removed — they are a separate layer.

**Decision:**
1. **Each exercise gets exactly one classification** (`upper`, `lower`, or
   `cardio`): no multi-tag and no weighting at the exercise level. Jump rope
   is classified `cardio` (`cardio_plio`), not also lower.
2. Reuse the exercise library's existing single-valued fields
   (`movement_pattern`, `muscle_group`, `category`) as the exercise
   classification source via a simple pattern→class map; no new exercise
   column. The audit gives one value per exercise already.
3. **Workout-level weighted focus vectors remain in force**: each
   `BenchmarkWorkout` carries `focus_weights` = `{"upper":30,"lower":60,
   "cardio":10}` summing to 100 (ADR-048/049), catalogue balance is the equal
   summed percentage per tag with an advisory coverage display, and the
   weekly rotation's 3 slots must give each tag ≥100 with graceful fallback
   for a partial pool (ADR-050).
4. The two layers are distinct: exercise classification is single-valued and
   library-derived; workout focus is a weighted, owner-assigned vector. A
   workout's vector can still express mixed emphasis even though each of its
   exercises has one class.
5. Everything else stands: ADR-038's deterministic 3-slot weekly rotation with
   2:1 Name/Place emphasis and `quarter`, same rotation for all users,
   incremental curation, no enforcement machinery (ADR-046).

**Consequence:** no exercise-level multi-tag or derived weighting is needed,
but the `focus_weights` column, additive Alembic revision + SQLite `cols()`
guard, schema propagation, curation-form percentage inputs with sum-to-100
validation, coverage totals, and the weighted rotation logic from ADR-049/050
are still part of the build.

---

## ADR-052 — Four focus classes with a 30/30/30/10 catalogue ratio; rotation deferred

Status: accepted
Date: 2026-12-29
Tags: [progression, two-track, hiit, benchmark-taxonomy, rotation, composition, tagging, curation]

**Context:** ADR-047..050 built a 3-class weighted focus system (upper /
lower / cardio, equal summed percentage, weekly ≥100 per tag). The owner
pointed out core is important and proposed four classes at 30% upper / 30%
lower / 30% cardio / 10% core. On clarification, the intent is **catalogue
level**: "some weeks may be heavier on upper, or lower, or core, or cardio,
but I think we try to keep it within 10%, but we can build the rotation
algorithm out later with that. For now, we will just try to build the
workouts so we have a 30 30 30 10 ratio total amongst all the workouts."

**Decision:**
1. **Four focus classes**: `upper`, `lower`, `cardio`, `core`. This broadens
   ADR-047's three-tag set while keeping its catalogue-level balance intent;
   `focus_weights` becomes a **4-key vector summing to 100** per workout
   (ADR-049's percentage representation still holds).
2. The **catalogue balance target is 30% upper / 30% lower / 30% cardio /
   10% core** of summed `focus_weights` across all curated workouts,
   replacing ADR-048/049's equal-per-tag target. It stays an **advisory**
   target with a coverage display the owner watches while inserting workouts
   incrementally; no enforcement gate (ADR-046).
3. Individual workouts and individual weeks may vary in emphasis. A **~10%
   tolerance** on weekly variation is the intent, but the **exact rotation
   algorithm and weekly threshold are deferred** to the step 9 rotation
   build. ADR-050's ≥100-per-tag rule (derived for 3 classes, 300 points/week)
   is **suspended**, not deleted, pending that build; no weekly threshold
   applies in the meantime.
4. ADR-051 stays: each exercise has one library-derived classification via a
   query-time filter (no backfill); workout focus is the separate
   owner-assigned weighted vector.
5. Everything else stands: ADR-038's deterministic 3-slot weekly rotation with
   2:1 Name/Place emphasis and `quarter`, same rotation for all users,
   incremental curation, graceful fallback on a partial pool.

**Consequence:** the immediate code enabler is the 4-key `focus_weights`
column (additive Alembic + SQLite `cols()` guard), schema propagation, four
curation-form inputs with sum-to-100 validation, and a coverage/ratio
display showing the running 30/30/30/10 totals. No rotation solver or weekly
threshold is built now — the owner curates against the ratio by hand, with
the rotation algorithm absorbing the ~10% weekly tolerance later.

---

## ADR-053 — Significance splits into verse/passage + commentary sections

Status: accepted
Date: 2026-12-29
Tags: [two-track, hiit, benchmark-taxonomy, significance, curation, content]

**Context:** ADR-034 put a single `significance` text column on every curated
workout ("summary, verse or passage"), surfaced as one "Significance" block on
the ADR-032 HIIT pre-workout module. While building the first workout the
owner asked for two sections on the curation page: "a Verse/passage section,
and then a commentary section" — the scripture itself, then the explanation
of why it belongs to that workout.

**Decision:**
1. `significance` continues to hold the **verse / passage text or reference**
   (ADR-034's field, now named for what it actually is). No data migration is
   needed and the catalogue is still empty.
2. A new `commentary` `Text` column holds the **owner's commentary** on why
   that passage fits the workout. Additive Alembic + SQLite `cols()` guard,
   propagated through `BenchmarkWorkoutOut` / `BenchmarkWorkoutCreate`.
3. The curation form has two labelled textareas ("Verse / passage" and
   "Commentary"); the live app preview's Ready view renders a "Verse /
   Passage" block and a "Commentary" block, and the HIIT pre-workout module
   does the same.
4. **Both are attached content, not part of the standard** (ADR-041/046):
   neither enters `_score_from_amrap_result` or retest deltas, and both stay
   correctable after the paid release.

**Consequence:** one new column (`0006_commentary`) and a fresh iOS bundle for
the app-side labels; production Postgres needs a deploy. No new workout rows,
no change to any standard, and no effect on scoring or deltas.

---

## ADR-054 — No prescribed attempt weight; the leaderboard is most improved

Status: accepted
Date: 2026-12-29
Tags: [two-track, hiit, benchmark-taxonomy, scoring, curation, social]

**Context:** While curating John with a Farmers Walk carry, the owner said:
"Im not going to specify weight in the standard because this isnt a
competition of weight. Everyone should do whats comfortable to them, and the
real leaderboard will be the most improved delta." ADR-036 already separates
the canonical standard from the user's actual per-attempt conditions, and
ADR-029 already computes retest deltas only within the same scaling option.
The Season social board / cross-user competition remains deferred (ADR-028).

**Decision:**
1. **Weight is not a prescribed attempt requirement.** The owner does not
   specify a load in the Rx standard for the user's attempt; each person uses
   what is comfortable, and the actual weight lands in ADR-036 `conditions`
   and `amrap_result.rounds_data.actual_weight` (or distance + time for
   `measurement_type="distance"` movements such as Farmers Walk). The
   `weight` field in a curated `definition` stays 0/absent for those rows.
   ADR-041's immutability of `definition` and `rx_standards` is unchanged.
2. **The competitive metric is most-improved delta**, not absolute load or
   absolute score: rank by improvement across like-for-like retests, so a
   heavier comfortable weight is not a competitive advantage by itself.
   This is the intended rule for the deferred Season social board; no
   leaderboard is built now.
3. Deltas remain grouped by scaling (ADR-029); cross-scaling ranking still
   needs its own explicit rule before any board exists.

**Open:** ADR-040 scores Places as total volume Σ weight×reps and ADR-041
keeps fixed Rx loads for Places (e.g. Jericho 135/185/225). Whether "no
prescribed weight" applies to Names only or to all program workouts, and how
a most-improved ranking treats a volume-based score, is still unsettled.
Record the answer before building any ranking surface.

**Consequence:** no leaderboard code now. The immediate code change is the
separate distance-only movement fix (reps optional when a distance is given,
`reps_target=0` on instantiate). Superseded in part by ADR-055.

---

## ADR-055 — Volume score for every program workout; weight required, 0 = 1 lb

Status: accepted
Date: 2026-12-30
Tags: [two-track, hiit, benchmark-taxonomy, scoring, curation, profile, versions]

**Context:** ADR-040 gives Places a volume score (Σ weight×reps) but lets
Names keep total reps; ADR-054 removes prescribed attempt weights, makes
most-improved delta the competitive metric and leaves the Places/volume tension
open. The owner requires that an increase in the weight a user actually used
be captured in the retest delta and visible in their history. On the result
screen the weight input is hidden whenever `ex.start_weight` is 0 — which is
every John movement — so weight is never captured at all. Substituting the
user's real body weight for a 0 entry was considered and rejected: it displays
as a ~200 lb lift for 10 bodyweight reps and makes a score drop when the user
loses bodyweight without changing the workout.

**Decision:**
1. **One volume rule for all program workouts** (amends ADR-040's "Names keep
   total reps" and closes ADR-054's open tension). For each `rounds_data` row,
   `effective_weight = actual_weight if > 0 else 1`; rep rows contribute
   `effective_weight × actual_reps`, distance rows contribute
   `effective_weight × actual_distance` (canonical meters). `score` displays
   "N volume".
2. **Weight is required on every round row.** 0 means "bodyweight / no added
   load" and is scored as **1 lb nominal** — no exercise uses a 1 lb load, so
   the sentinel cannot collide with a real weight. No `BodyWeightLog` lookup,
   no blocked save, no bodyweight snapshot. `conditions` keeps the raw 0 plus
   reps/distance; the Last time recap labels it "Bodyweight" instead of a
   fabricated lb figure and formats real weights in the user's units.
3. **Delta stays derived**: `score_value − previous score_value` within the
   same workout and scaling (ADR-029). Delta is never folded into the score —
   a score must be a pure function of one attempt so re-saves stay idempotent
   and retests stay like-for-like (ADR-041).
4. **Workout versions are separate curated `BenchmarkWorkout` rows** (option
   A). A body-weight version (no equipment) and a geriatric version share the
   same `significance` / `commentary` but use different exercises; each row
   has its own fixed `definition`. A profile flag selects which version the
   user gets. Deltas and history belong to one row only: versions are tested
   only against themselves, the user sees only the workout they're in, and
   switching versions starts a new baseline with no history. ADR-041/046
   immutability is unchanged.

**Consequence:** No schema or migration needed — weight already lives in the
`amrap_result` JSON and `conditions`. Changes are `_score_from_amrap_result`,
required-weight validation on `/api/sessions/{id}/amrap-result`, the HIIT
post-workout form, and the recap labels. Version rows are owner curation
writes, not an app build; the profile flag and version-aware selection are a
later build. Results stored under the old reps mode must be recomputed before
the first volume retest or their delta mixes units.

---

## ADR-056 — Places keep the fixed standard; curated surfaces move to the strength path

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, curation, strength, ui]

**Context:** A Place (ADR-037) already instantiates as `type="strength"` with
real `ExerciseEntry` rows and uses the traditional `SetLog` path
(`instantiate_benchmark_workout`, `App.tsx` track routing), but
`_progression_enabled` short-circuits it (ADR-041/044) and all curated
Ready/Result content lives on the HIIT screens (ADR-032/034/036/053). The
owner wants "a strength template ... that works just like my traditional
templates already do", and clarified that the reference is the **local
owner-only curation form** (`scripts/benchmark_curator.html` on
`http://localhost:8787`), whose Format dropdown offers only AMRAP and For
Rounds — there is no traditional template option. Offered options were: A)
keep the fixed standard/no phase engine and bring the curated surfaces onto
the strength path; B) turn the coach/phase engine on for Places; C) author
Places in the freestyle template editor and register them as benchmarks.

**Decision:**
1. **Option A.** A Place stays a fixed-standard benchmark with no
   `model_picker` / `BlockState` phases, no session targets and no progression
   suggestion (ADR-041/044 unchanged). **Amended by ADR-062:** a dedicated,
   non-rotating program-side double progression model now supplies auto-expand,
   session targets and set targets for Places. Option B's phase engine is still
   rejected.
2. The **curated Ready/Result surfaces** move onto the `type="strength"` path
   for Places: verse/passage + commentary, Rx standards, Start Warmup, the
   last-time benchmark recap (ADR-036 conditions, atmosphere, tags, score and
   like-for-like delta), and a working scaling choice (ADR-029). The Place
   keeps the ordinary traditional set grid, effort/form quality and History.
3. Option C's template-editor authoring path is **not** the direction:
   definitions remain owner-curated through the admin-only
   `POST /api/benchmark-workouts` path (ADR-027/030/046). The concrete gap to
   fix is that the curation form cannot express a traditional strength
   template; **how** the form expresses it remains under discussion in the
   canonical backlog entry and is not decided here.

**Consequence:** Frontend work in `PreWorkoutScreen` / `PostWorkoutScreen` (or
a Place-specific module), the curation form and its live App preview; the
Place result binder must consume the chosen `scaling` instead of the current
hardcoded `"rx"`. No schema or Alembic revision is implied: `definition` is
free-form JSON, `group_type` already selects `type="strength"` at instantiate,
and `BenchmarkWorkoutCreate` validates only `group_type` and `focus_weights`.
No code until the narrowed form question is settled and implementation is
authorized; ADR-045's entitlement seam and ADR-055's volume score stay as-is.

---

## ADR-057 — Place curation mirrors the traditional strength template's set grid

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, curation, strength, data-shape]

**Context:** ADR-056 settled option A for Places and left "how the form
expresses the traditional template" open. The owner chose **derive it from
`group_type`** and supplied the exact shape: "just like in the traditional
template I already have" — named exercises, each with `Set 1/2/3` rows of
`[weight] [reps] [effort] [form quality]` and rest timers between sets
(e.g. Dumbbell Goblet Squat, Dumbbell Deadlift). Grounded facts:
`TemplateEditorScreen` renders per-set rows of **weight + reps** with
"Add Set" / remove
(`frontend/src/pages/TemplateEditorScreen.tsx:1146-1189`), and an
exercise-level rest override against `global_rest_seconds`.
`ExerciseEntry.per_set_data` is a JSON string of per-set rows;
`ExerciseEntry.rest_seconds` stores the rest, and
`WorkoutTemplate.default_rest_seconds` the template-wide value. Effort
(1-10) and `form_quality` (0 clean / 1 struggled / 2 broke) are **`SetLog`
columns**, captured at execution by `SortableExerciseCard`, not authored in
a template. `instantiate_benchmark_workout` currently writes identical
`per_set` rows from one movement-level `weight`/`reps` pair.

**Decision:**
1. **Form, derived from `group_type="place"`:** hide Format, time cap and
   round count; show a traditional per-exercise set editor with N set rows,
   each with weight and reps (distance/time for distance movements) and add /
   remove set controls. **The rest-seconds override stated here is superseded
   by ADR-058**: Places are not time based, so no rest is curated.
   `HIIT_FORMATS` validation applies to Names/Seasons only.
2. **Definition shape:** a Place `movement` carries an ordered array of
   per-set prescriptions; `instantiate_benchmark_workout` writes them into
   `ExerciseEntry.per_set_data`, `sets_target`, `reps_target` and
   `start_weight`. Rest is not curated (ADR-058). Non-Place definitions
   keep the current integer `sets` shape, so John and the test fixtures do
   not change. `definition` stays free-form JSON; **no Alembic revision or
   SQLite guard** is needed, and no production rows need migration (only
   John, a Name, exists).
3. **Effort and form quality are not curated.** They come from the
   traditional execution path the Place already uses: `SortableExerciseCard`
   captures them into `SetLog`. The rest-timer sentence from this ADR is
   superseded by ADR-058 — Places are not time based and no rest timer is
   prescribed. No new definition fields for any of these.
4. The curation form's live **App preview gets traditional Ready/Result
   views** when `group_type="place"` (set grid instead of Rounds / "Weight
   used"), consistent with ADR-056's curated-surface direction. ADR-056's
   in-app Ready/Result surfaces remain a separate sequence step.

**Consequence:** Changes are local to `scripts/benchmark_curator.py` /
`.html` (`collect`, `build_payload`, `formatLine`, `renderMovements`,
preview), `instantiate_benchmark_workout` in `backend/main.py`, and new
tests for Place per-set instantiation; no production migration, no frontend
app build needed to unblock curation. ADR-041's fixed standard now includes
the per-set array, so changing it means a new named workout (ADR-046 phased
lock still applies during the build).

---

## ADR-058 — Places are not time based; the pre-workout summary is the last-attempt picture

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, curation, strength, ui, history]

**Context:** The owner authorized the first deployable slice and then set the
rules for what a Place actually is: "the places are not time based, the users
can take as much rest as they need. These are strength workouts designed to
focus on strength. The form quality and the effort are for history purposes
for the user. so they can see the last time I did this workout, me effort
level was x, my quality was this. Same with all the pre and post notes, all
of that needs to show up on the pre workout summary so the user can have a
clear picture of how the last workout went. The only benchmark here is weight
and reps." Grounded facts: `SetLog.effort` is 1-10, `SetLog.form_quality` is
0 clean / 1 struggled / 2 broke, and `SessionHistoryOut` already returns
`pre_workout_mood`, `pre_workout_tags`, `pre_workout_notes` and
`post_workout_notes`. `PreWorkoutScreen` builds its Coach Recap from
`api.getSessions()` and `api.getSessionSetLogs(last.id)`. In
`ActiveWorkoutScreen` a rest timer starts only when `rest > 0`, and while it
runs `onExpand={() => !isResting && expandExercise(exercise)}` blocks
expanding an exercise — so a prescribed rest value does gate the user.

**Decision:**
1. **Places are not time based.** A Place definition carries
   `hiit_format: None`, `round_count: None`, `time_limit_seconds: None`; the
   curation form hides Format / time cap / rounds for `group_type="place"`,
   and `instantiate_benchmark_workout` writes `rest_seconds=0` on every Place
   `ExerciseEntry`. Rest is entirely user-controlled — no countdown, no
   gate, no prescribed rest. **Supersedes ADR-057's per-exercise rest-seconds
   override**; the rest of ADR-057 (per-set array, group_type-derived form,
   traditional previews, no migration) stands.
2. **The only benchmark is weight and reps.** Retests compare Σ weight × reps
   (ADR-040/055 volume), not time, rounds or a clock. ADR-041's fixed standard
   is unchanged; ADR-044's no-progression suggestion is superseded in part by
   ADR-062 for Places. The Ready screen
   drops duration / "lasted X" and the phase vocabulary for Places.
3. **Effort, form quality and all pre/post notes are history data**, captured
   during the workout (`SetLog`, `WorkoutSession`) and never authored in a
   definition. The Place **pre-workout summary must show the whole last-attempt
   picture**: per-set weight × reps, per-set effort, form quality, pre-workout
   mood/notes/tags, post-workout notes, plus the volume line. Curated Rx
   standards, verse/passage and commentary also appear on the strength Ready
   screen (ADR-056 part 2).
4. No phase vocabulary for Places: `PreWorkoutScreen` skips the block-state /
   FOUNDATION pill when `benchmark_workout_id` is set (ADR-041/044).

**Consequence:** Implemented in `PreWorkoutScreen` (Place "Last time — full
picture" and notes blocks, curated-content block, `formQualityLabel`, hidden
duration/phase), `types.ts` (`SessionHistory` pre/post notes),
`instantiate_benchmark_workout` (`rest_seconds=0`), the curation form and its
traditional App preview, plus a backend instantiation test and a registered
frontend contract gate. No schema or Alembic revision. **Still unbuilt:** the
Place result's scaling picker is shown on `PostWorkoutScreen` but
`_bind_place_result` still hardcodes `scaling="rx"`; the Place post-workout
capture (atmosphere / quick tags into `BenchmarkResult`) is not wired. No
production rows needed changing (1 curated workout, John, a Name).

---

## ADR-059 — Distance-based movements in a Place use Time + Distance; avg speed is derived

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, curation, strength, cardio, data-shape]

**Context:** The owner reported the one remaining defect in the new Place
traditional template: "for 'Run', weights and reps. It needs to be Time and
distance, and then we will calculate avg speed". `Run` (library id 1106) has
`measurement_type="distance"`, `category="cardio"`. The app's distance path
already exists: `ActiveWorkoutScreen.logSet` stores canonical meters in
`SetLog.actual_weight` and seconds in `SetLog.actual_reps`;
`SortableExerciseCard` renders a time input for `measurement_type === "distance"`;
`TemplateEditorScreen` uses `time_seconds` in `per_set_data`;
`CardioLogOut` derives `pace_min_per_mile`. The gap was that the curation
form's new Place set grid did not carry `measurement_type`, so every movement
got the weight/reps fields, and the definition's per-set rows had no
`time_seconds`.

**Decision:**
1. **Curation:** the form keeps `measurement_type` from the exercise-library
   search result. For a distance movement, the Place set row shows
   **Distance (m)** and **Time (min:sec)** instead of Weight (lbs) / Reps;
   blank set rows are ignored so the three default rows don't block saving.
   `build_payload` writes `{distance, time_seconds}` per set and marks the
   movement `measurement_type="distance"`.
2. **Instantiation:** `instantiate_benchmark_workout` uses the authoritative
   `ExerciseLibrary.measurement_type` (resolved from `exercise_library_id`),
   not the form's copy, to shape `per_set_data` rows. Distance rows carry
   `distance` + `time_seconds` with `weight=0`, `reps=0`;
   `ExerciseEntry.reps_target=0` and `start_weight=0`, consistent with the
   existing distance-only movement behaviour. `definition` stays free-form
   JSON — no schema change or Alembic revision.
3. **Average speed is derived, never authored or stored.** Canonical
   meters ÷ seconds gives m/s; the display-boundary helper `formatAvgSpeed`
   in `utils/units.ts` renders mph (imperial) or km/h (metric), and
   `formatDuration` renders `M:SS`. It appears on the curation preview and on
   the Place pre-workout summary's "Last time — full picture" rows.
4. **Volume excludes distance sets.** The Place benchmark remains weight ×
   reps for strength sets; distance sets are time + distance with avg speed
   as their metric and do not contribute Σ weight × reps to the recap.
   ADR-058's "not time based" still means no prescribed rest, clock, time cap
   or rounds — an exercise's own logged duration is history data, not a
   workout timer.

**Consequence:** Changes are local to `scripts/benchmark_curator.py` /
`.html`, `instantiate_benchmark_workout`, `PreWorkoutScreen`,
`utils/units.ts`, a backend instantiation test and the frontend contract gate.
No migration, no new columns. The Place score (`_bind_place_result`) still
sums `actual_weight × actual_reps` over SetLogs, which for distance rows is
meters × seconds — reconciling distance rows with the volume score is an open
item, not silently changed here.

---

## ADR-060 — Coach Notes: attached content that also explains the benchmark; layout order

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, curation, ui, attached-content, layout]

**Context:** The owner proposed a "coach notes box" as "a little personal
touch", then corrected the purpose: "Its not just a personal touch, its also
explaining the benchmark". Sample text describes the workout's composition,
what the benchmark is, that it is not time based, rest guidance and an
approach tip. The owner then settled the layout: "verse at the top, then the
commentary, then the coach notes (add this block to the form), then the RX
card, then the history", and authorized "build out A". Option A was a new
`coach_notes` attached-content column following the `commentary` pattern.

**Decision:**
1. `BenchmarkWorkout.coach_notes` is a **new attached-content column**
   (Alembic `0008_coach_notes` + SQLite `cols()` guard,
   `BenchmarkWorkoutOut`/`Create` schemas, curation textarea + `build_payload`,
   `types.ts`, curation App preview, both Ready screens). It follows
   `significance`/`commentary` (ADR-053): correctable after the release lock,
   **not** part of the immutable standard (ADR-041/046) and never entering
   scoring or retest deltas. Explaining the benchmark does not make it
   comparability-bearing — prose never enters the score.
2. **Purpose is both voice and explanation.** The form label is "Coach Notes
   (personal touch + what this benchmark measures)"; the box is owner-curated
   free prose, not a generated or computed suggestion. ADR-044's
   "no progression suggestion" remains about *computed* advice (+5 lb);
   static curated coaching prose is a clarification of that boundary, not a
   revision of it. **Amended by ADR-062:** computed progression targets now do
   appear on the program side for Places, from a dedicated double progression
   model rather than the phase engine.
3. **Layout order** on the Ready / pre-workout screens and the curation App
   preview: **Verse / Passage → Commentary → Coach Notes → Rx standards →
   history**. For a Place, "history" means the Coach Recap followed by
   "Last time — full picture"; for a Name/Season it is the "Last time" summary.
   The curation form's textareas follow the same order. The benchmarks list
   card still shows only `rx_standards` (ADR-041 standard), unchanged.
4. The sample copy's "weight increase … and avg time for the sprints" is
   owner-authored prose and is stored verbatim; the settled score stays
   Σ weight × reps (ADR-040/055/058) with avg speed for distance sets
   (ADR-059). No validation of the prose against the score rule is added.

**Consequence:** One additive column and a UI reorder; no production rows need
migration (1 curated workout, John). No change to ADR-041's standard or
ADR-044's no-progression-suggestion rule. If the owner later wants the note's
benchmark description to match the score rule, that is a content edit
(attached content is correctable), not a schema change.

---

## ADR-061 — A sprint's Time is the standard; distance is logged, not curated

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, curation, strength, cardio, data-shape]

**Context:** The owner is curating the "Jericho" Place with three 1-minute
sprints and says "the distance they log will give us the avg speed". ADR-059
required both a Distance and a Time on every curated distance set, so
`build_payload` skipped time-only rows and blocked saving with "enter a
Distance and Time for at least one set". The owner asked for the form to be
updated "so I dont have to put anything for distance", while explicitly
holding the scoring/finisher design questions ("lets just leave it how it
is … I need to stop trying to account for everyones scenario"). Most users
have a smartwatch or treadmill to log distance.

**Decision:**
1. For a distance-based movement in a Place, **Time is the curated standard;
   distance is not authored**. `build_payload` accepts a set with
   `time_seconds > 0` and no distance, writing `{"time_seconds": N}`. An
   optional `distance` is still allowed as a target on that set. A row with
   no time is ignored as before; a movement needs at least one timed set.
2. `instantiate_benchmark_workout` omits `distance` from `per_set_data` when
   none was curated, keeping `weight=0`, `reps=0`, `time_seconds=N`, and
   `ExerciseEntry` targets (`sets_target`, `reps_target=0`,
   `start_weight=0`, `rest_seconds=0`). No schema/migration — `definition`
   and `per_set_data` are free-form JSON.
3. **Avg speed stays derived from logged data at the display boundary**
   (ADR-059): `ActiveWorkoutScreen.logSet` requires the user to log both
   distance and time for a distance set; `formatAvgSpeed` in the last-time
   summary reads canonical meters ÷ seconds from the SetLog. The curation
   preview shows "Time 1:00 · distance logged by user" instead of a fake
   `0 m` / `avg 0.0 km/h` line.
4. **The hold stands:** no change to `_bind_place_result` (volume still sums
   meters × seconds for distance rows), no finisher flag, no score or delta
   change, no change to ADR-055's fixed volume standard. The active workout's
   minutes-only time input is unchanged; three 1:00 sprints fit it.

**Consequence:** Changes are local to `scripts/benchmark_curator.py` /
`.html`, `instantiate_benchmark_workout`, a backend instantiation test and
the frontend contract gate. Named effect on ADR-059: its curation
requirement of "Distance (m) + Time" is relaxed to "Time", but its rule that
avg speed is derived (never authored) and that volume excludes distance sets
in the recap is unchanged. No production row changes.

---

## ADR-062 — Program-side Places use a dedicated, non-rotating double progression model

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, progression, strength, prescriptions, curation]

**Context:** The owner settled the scope of the double-progression idea raised
during the build 1.0 (23) device test: "I want the program side places to not
use the model picker, only double progression. It never rotates. I think
double progression is the correct progression logic for this program. We
could build a program side double progression model so we can tune that logic
different than the traditional side, but on the program side, I want places
to use double progression with auto expand, session target, and set target
logic, just like we already have on the traditional side." ADR-044 (which
superseded ADR-042/043's advisory +5 lb suggestion) and ADR-041/056 put no
progression suggestion and no phase engine on the program side; ADR-058 says
Places are not time based and carry no phase vocabulary. The device test
found the traditional engine bleeding into Places (45 lbs / 8 reps defaults),
no auto-expand because `/api/coach/session-targets` returns `[]` for
`benchmark_workout_id` templates, and an ungated FOUNDATION banner.

**Decision:**
1. **Program-side Places use double progression only, and never rotate.**
   No `model_picker`, no `_get_model_for_block`, no `BLOCK_SEQUENCE`, no
   `BlockState`, no phase clock / week threshold / advancement prompt, and no
   phase vocabulary (ADR-058 decision 4 still holds — the FOUNDATION banner
   stays off). The model is a progression rule, not a phase.
2. **Build a dedicated program-side double progression model** implementing
   the same `compute()` prescription contract as the traditional models
   (`suggested_weight`, `rep_floor`/`rep_cap`, `next_weight`, `next_reps`,
   `should_increase`, `coaching_message`, `increment`), with its own rep
   targets and **+5 lb** weight increase so its logic can be tuned
   independently of `FoundationModel` and `BLOCK_REP_TARGETS`. It is selected
   by a program-side track flag, never by `block_mode`.
   **Settled (user, 2026-12-31, option A): the curated `per_set_data` reps are
   the rep cap.** Hold the weight until all sets of the last attempt hit their
   curated reps (Jericho: 10 × 3), then **+5 lb for the next attempt**. The
   immutable definition stays authoritative — no model-defined rep range and
   no per-workout `progression` block. Effort / form-quality gates are tuned
   in the new model, not imported from `FoundationModel`. The gate needs the
   **full last-attempt set list** for that exercise from `SetLog`, not the
   single `_get_top_set(history)` entry the traditional models read.
3. **The three traditional-side execution surfaces work for Places:**
   auto-expand of the first exercise (`ActiveWorkoutScreen` build effect),
   session targets (`POST /api/coach/session-targets` / `_do_session_targets`)
   and set targets (`POST /api/progression/calculate` with `is_set_target`,
   `build_set_target_message`). `_progression_enabled` /
   `_session_progression_enabled` gain a program-side branch for
   `benchmark_workout_id` templates that routes to the dedicated model;
   the phase-engine path stays excluded. ADR-044's separate read-only path
   from `BenchmarkResult` conditions is not required for Places, whose recap
   is `SetLog`-based.
4. **Unchanged:** the immutable standard (ADR-041/046: `name`, `definition`,
   `rx_standards`, `scaling_options`, `group_type` never change); the volume
   score and like-for-like deltas (ADR-040/055, ADR-029); ADR-058's
   user-controlled rest (`rest_seconds=0`, no timer); ADR-059/061's derived
   avg speed, time-only sprint standards and the **ADR-061 hold** (no
   `_bind_place_result` / score / delta / finisher / minutes-only-input
   change); ADR-060's attached-content and Ready layout order; ADR-045's
   entitlement seam. ADR-042/043 remain superseded — this is not a return to
   their flat +5-per-attempt, compound-tag-derived suggestion rule.
5. **Supersedes ADR-044 in part** (its "no progression suggestion on the
   program side" rule no longer applies to Places), and **amends ADR-056
   decision 1** (Option A's "no session targets and no progression
   suggestion") and ADR-041's "no +5 lb auto-progression" clause. Option B's
   *phase engine* stays rejected: fixed-definition comparability is preserved by a non-rotating model over
   `SetLog` history, not by turning on `BlockState` rotation.

**Consequence:** Work lands in `backend/progression.py` (new model + dispatch),
`backend/main.py` (track gate, `_do_session_targets`, `calculate_progression`,
`instantiate_benchmark_workout` targets), `ActiveWorkoutScreen.tsx` /
`SortableExerciseCard.tsx` (auto-expand, session/set target rendering),
`PreWorkoutScreen.tsx`, a backend instantiation/progression test and the
registered frontend contract gate. No Alembic revision: `definition` and
`per_set_data` are free-form JSON. **The device-test fix direction changes:**
issues 1 and 2 are no longer fixed by gating progression off for Places —
the 45/8 bleed becomes a wiring gap in the new program-side branch, while the
FOUNDATION banner (issue 3) and John's coach notes (issue 4) are unaffected.
**Open questions:** how distance/sprint rows are handled; the ADR-045
entitlement boundary for the new surfaces; and **per-exercise increments** —
the owner noted "there may be certain exercises that 5 lb progression doesn't
make sense like certain isolation exercises", so a smaller increment (e.g.
2.5 lb) for some movements is still under discussion, without reviving
ADR-043's tag-derived applicability/exception machinery. The rep-cap trigger,
increment, shape and last-attempt source are settled above.
**Settled (user, 2026-12-31, option A): applicability is all strength
movements in a Place** — no tag-derived applicability rule and no exception
list; distance/sprint rows are excluded and handled by ADR-059/061.

**Settled (user, 2026-12-31, option A confirmed): increment gates are AND
conditions.** To get +5 lb on the next attempt: (1) on the *last time this
exercise was done*, **all sets hit the curated `per_set_data` reps** (10 for
Jericho, but the cap is per-exercise from the definition, not a global 10),
(2) **>= 7 calendar days** have elapsed since that exercise's last completed
set, and (3) **form quality is good on that attempt** — the owner: "Also form
quality. If the form is anything but good, no go up in weight".
`SetLog.form_quality` is `0=Clean` (good), `1=Struggled`, `2=Broke`, nullable
(`backend/models.py:218`; `PreWorkoutScreen.tsx:39-44`). `FoundationModel`
already holds weight at `form_quality >= 2` and `== 1`
(`progression.py:3085-3093`), and the Place recap collapses an attempt's
per-set values with `Math.max` (`PreWorkoutScreen.tsx:214-216`), so the worst
set is the natural scope. If any gate fails, hold (`should_increase=False`,
`next_weight = last_weight`). History is **exercise-global** (the owner's
"any" preference): the last completed attempt of that `exercise_library_id`
in any workout, read from the full `SetLog` set list of that attempt, not
`_get_top_set`. There is **no stored earned-increment flag**: the rule is
recomputed from the most recent prior attempt's sets at each new attempt, so an
intervening <7-day attempt that itself hit the cap lets +5 fire at the next
>=7-day attempt, while an intervening attempt that missed the cap does not.
Elapsed calendar days are measured from `completed_at` (UTC-normalized); this
is NOT the `workout_week_start` / `weeks_in_phase` week boundary (ADR-023/024).
Closes the gate-combination and carry-forward open questions.
**Settled (user, 2026-12-31, option A): the increment stays +5 lb for all
strength movements.** The dedicated model owns it as one tunable constant
(e.g. `PROGRAM_INCREMENT_LBS = 5`); per-exercise overrides are a later tuning
item, not a tag-derived rule and not a new curation field. ADR-043's
compound/exception machinery stays superseded; the isolation-exercise caveat
is recorded as future tuning, deferred rather than built now.

**Settled (user, 2026-12-31, option A): form quality is exercise-wide and
strict** — every set of the last attempt must be `form_quality == 0` (Clean);
any `1`, `2` **or missing** value holds the weight. Matches "anything but
good" and the recap's worst-set (`Math.max`) pattern; no per-set top-set scope
and no FoundationModel-style null skip. Implementation is still not authorized.

**Implementation decisions (delegated by the owner's option-A authorization,
2026-12-31):** calendar days mean a date difference between `now` and the
UTC-normalized `completed_at` of the exercise's last completed set (not a
7x24 h timedelta and not the `workout_week_start` week boundary); a no-history
first attempt starts at 0 lbs with the curated rep target so the user picks the
weight; distance/sprint rows emit no weight/reps targets and stay under the
ADR-061 hold; the set-target / mid-session path sets `is_set_target=True` and
never increases weight; `PROGRAM_INCREMENT_LBS` and
`PROGRAM_MIN_DAYS_BETWEEN_INCREASE` are the model's tunable constants; and the
ADR-045 entitlement seam is unchanged (the new surfaces inherit the existing
`requires_pro` / `_is_pro` behavior, which currently allows everything).

---

## ADR-063 — Product vocabulary: The Exodus, Daily Bread, and the Home/Workouts split

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, naming, navigation, home, ui]

**Context:** The owner is reshaping the product's user-facing vocabulary and
navigation: "Can we move the program to the work outs tab. I want to call the
program 'The Exodus', symbolic to the journey to a better life", then "My thought
is the exodus benchmark would be the user being able to see their progress...
but I don't want that tile to be where someone goes to start a workout, that
belongs in the workouts tab. The history tab would still be there but it's
really just a log. The benchmark tile would be a higher level graph that's easy
to read... Exodus is the program, and the WOD we will [call] the Daily Bread",
and finally "Yes A. Daily bread is just I'm referring to as the WoD. If John is
up, John is the Daily Bread, tomorrow, Jericho is the Daily Bread. Just a name
for the workout of the day. And I want it to the 'The Exodus'". Grounded state:
`BenchmarkScreen` renders as `view === "benchmarks"` (`App.tsx:631`) and
`viewToTab` already maps it to the Workouts tab (`App.tsx:90`), but the Home
tile is the only entry point (`HomeScreen.tsx:453-458`); `WorkoutsScreen` has no
link. ADR-036 already uses "when that workout next appears as the WOD", ADR-038
sets a weekly rotation of 3 benchmarks + a skill day, and `BenchmarkWorkout`
(`backend/models.py:394-419`) has no WOD/daily-workout or order/stage column.

**Decision:**
1. **The program is "The Exodus"** (article confirmed), symbolic to the journey
   to a better life. This is the product name for the program side, not a new
   data shape.
2. **"Daily Bread" is a display name for the workout of the day (WOD)** —
   whichever curated workout is up that day (John today, Jericho tomorrow).
   Option A: vocabulary only, **no new entity, table, scheduling, migration or
   owner curation**. `group_type` place/name/season,
   `/api/benchmark-workouts`, `BenchmarkWorkout` and the ADR-027..062
   "benchmark workout" data-shape vocabulary stay unchanged.
3. **The Home benchmark tile is a high-level, easy-to-read progress graph** and
   must **never** be a start-workout entry point. **Superseded by ADR-064:**
   the Home tile is removed entirely ("just noise at this point"), so there is
   no Home graph tile now. The rules that stand: **starting workouts belongs in
   the Workouts tab** and the **History tab stays a plain session log**.
4. **Unchanged:** ADR-041/046 immutable standard, ADR-029 like-for-like deltas,
   ADR-045 entitlement seam, ADR-062's dedicated program-side double
   progression model (the +5 lb rule — "progress" on the Home graph means
   journey / score-over-time, not the weight increment or the `weeks_in_phase`
   phase clock).

**Consequence:** Naming is UI-only; no backend, schema, migration or ADR
vocabulary churn. A future Home graph will need its own read-only summary
endpoint (volume / phase-status tile precedent), not N catalogue result calls
from a render path. **Still undecided:** what "progress through The Exodus"
means and what the graph looks like (owner: "not even sure what that means or
looks like yet"), which data source (BenchmarkResult vs SetLog-only
`/api/exercise-names/progress`), the exact Workouts-tab placement of the
program entry, and Home-page leaderboards (deferred "come back to", owned by
the "Season social board / cross-user competition" backlog item; ADR-054's
intended metric is the most-improved delta). No code until the placement
question is settled and implementation is authorized.

---

## ADR-064 — The Exodus ships on the Workouts tab; Home benchmark tile removed

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, navigation, naming, ui]

**Context:** The owner picked placement option A and refined the layout: "Yes A,
and actually just remove the benchmark tile on the homepage. Just noise at this
point. The Exodus at the top of the workouts tab, and then in there the title
should say Daily Bread and then actual workout tiles below. Just list all the
workouts for now, but at some point I will only want to show the daily bread.
Two things on this for future, either the daily bread gets posted the night
before so people can see it, or on Sunday, we post the three + skill work for
the week." ADR-063 had settled a Home benchmark tile as a high-level progress
graph (never a start-workout entry point), "The Exodus" as the program name and
"Daily Bread" as the display name for the WOD. Grounded wiring: the Home tile
"Benchmarks / HIIT retests and scores" (`HomeScreen.tsx:453-458`) is the only
entry to `view === "benchmarks"` (`App.tsx:631`); `viewToTab` maps that view to
the Workouts tab (`App.tsx:90`); `WorkoutsScreen` (`App.tsx:595`) has no link;
`BenchmarkScreen` shows the kicker "HIIT Progression", heading "Benchmark
Workouts", filter chips and catalogue cards with `rx_standards`.

**Decision:**
1. **Supersedes ADR-063 decision 3's Home benchmark tile.** Remove the
   "Benchmarks" tile from the Home screen entirely — "just noise at this
   point". There is no Home progress graph or Home program shortcut now. ADR-063's
   other rules stand: starting workouts belongs in the Workouts tab, History
   stays a plain log, and the Home graph / leaderboard ideas are deferred.
2. **Placement option A:** a **"The Exodus"** card at the top of
   `WorkoutsScreen` is the entry to the program (the existing `benchmarks` view
   relabeled), replacing the removed Home tile as the sole entry point. The
   program screen remains the place a workout is started.
3. **Inside the program screen:** the title says **"Daily Bread"**, with the
   actual workout tiles below it. **List all curated workouts for now** (the
   existing All / Places / Names / Seasons filter chips stay); a later mode will
   show only the Daily Bread. Screen-level branding is "The Exodus"; the list
   heading is "Daily Bread".   **Refinement 2026-12-31:** the tile itself shows
   only the workout name and the **Rx standards** — no `group_type` badge and
   no quarter line, matching the curation preview's Rx-only card intent.
   **Refinement 2026-12-31 (bullets):** `rx_standards` is newline-separated in
   the curated data, so the tile splits on newlines and renders one bullet per
   exercise Rx line (blank lines dropped). The owner curation form's App
   preview does the same so the preview matches the real screen copy.
   **Refinement 2026-12-31 (type kicker):** each tile starts with a short
   workout-type label above the name — "AMRAP 20m" for John
   (`hiit_format=amrap`, `time_limit_seconds=1200`), "Traditional Strength"
   for Jericho (a Place), with `For Rounds · N` / Season / Benchmark fallbacks.
   Derived from the existing `definition` JSON and `group_type`; no new column,
   entity or curation field. The curation preview mirrors it.
   **Refinement 2026-12-31 (tile order):** the tile reads **name → workout
   type → bulleted Rx** (the type kicker moved below the name). The curation
   App preview now shows name → type → Rx too, with its leftover `group_type`
   badge and quarter line removed so the preview matches the real screen
   copy.
4. **Vocabulary extension:** ADR-063 defined "Daily Bread" as the display name
   for the WOD (John today, Jericho tomorrow). It now also serves as the
   section title for the workout list. This is a label, not a new entity,
   table, scheduling rule or owner-curation field; `group_type` and the
   `/api/benchmark-workouts` / `BenchmarkWorkout` data shape are unchanged.
5. **Unchanged:** ADR-041/046 immutable standard, ADR-029 like-for-like
   deltas, ADR-045 entitlement seam, ADR-062's program-side double progression
   model, and the ADR-027..062 "benchmark workout" data-shape vocabulary.
6. **Deferred "come back to" (owner, explicitly future):** two rotation
   disclosure options — (a) post the Daily Bread the night before so people can
   see it, or (b) on Sunday post the three benchmarks + skill work for the
   week. These are cross-linked to ADR-038's weekly rotation (3 benchmarks +
   skill day, 2:1 Name/Place) and ADR-052's deferred rotation algorithm; they
   gate the later "only show the Daily Bread" mode. No code now.

**Consequence:** Frontend-only when implemented — remove the Home tile and its
`"benchmarks"` entry from `HomeScreen`'s local View type, add the card +
navigation to `WorkoutsScreen` / `App.tsx`, relabel the `BenchmarkScreen`
heading/kicker, keep the catalogue list and filters. No backend, schema,
migration or ADR vocabulary change. **Still undecided:** exact card
wording/icon and whether "The Exodus" is a card or a section header; whether
the "HIIT Progression" kicker is removed; whether the separate `benchmarks`
view stays as-is; and how a future Daily-Bread-only mode selects the workout
(the rotation algorithm is deferred, ADR-052). No code until implementation is
authorized.

---

## ADR-065 — The Exodus and user-built templates/workouts are separate lanes

Status: accepted
Date: 2026-12-31
Tags: [two-track, benchmark-taxonomy, navigation, separation, entitlement]

**Context:** The owner's intent, verbatim: "I want the exodus program completely
separate from a user that builds their own templates and workouts. I want the
user to be able to do both, but I want them separate from each other. This way
everyone can participate in the exodus and some people will be satisfied with
that. Some may want to also create their own templates to add additional weight
training or their own flavor of HIIT, but they need to be completely separate
things." Grounded cause of the reported bleed-over: `instantiate_benchmark_workout`
(`backend/main.py`) picked `Context` by `.order_by(Context.id).first()`, so program
instances landed in the user's oldest gym context — id 2 "YMCA Nashville" for
user 2 (John 230, Jericho 232), id 64 "YMCA" for user 58 (231, 233). `GET
/api/templates` returns all user templates and `WorkoutsScreen` groups them by
`context_id`, so the curated workouts appeared as editable personal templates.
No cross-user data leak: every query is scoped by `user_id`. ADR-064 gave the
program its own entry point but left instantiation and the shared execution path
untouched.

**Decision:**
1. **Two lanes, one user.** The Exodus (owner-curated catalogue, Daily Bread,
   `benchmark_results`, ADR-062 program-side double progression) and the personal
   lane (user `contexts` → `workout_templates` → `exercise_entries`, template
   editor, traditional phase engine) are independent. A user may participate in
   both; neither lane's data, vocabulary or controls appear in the other.
2. **Option A only:** keep instantiating a per-user `WorkoutTemplate` (the live
   workout engine keys off `template_id`, and `onStartWorkout(tpl.id)` needs it),
   but give it a **system-managed "The Exodus" context** instead of the oldest
   personal context. Marked by name + description pair; no new column or
   migration. A startup guard relocates pre-existing program instances into it.
3. **Personal lane is blind to program instances:** `/api/templates`,
   `/api/contexts/{id}/templates` and the Exodos context itself are filtered out
   of `/api/contexts`; `WorkoutsScreen` also filters defensively. `PUT`/`DELETE
   /api/templates/{id}`, context update/delete, `POST /api/templates` into the
   Exodus context, and `POST`/`PUT`/`DELETE /api/exercises` on program templates
   return 403. `POST /api/templates` can never set `benchmark_workout_id`;
   `PUT` can never flip it. `GET /api/templates/{id}` remains available for the
   start-workout handoff.
4. **Deleting a personal context never cascades to program instances:** strays
   are relocated before deletion. Existing instances are **not deleted** — the
   owner explicitly does not want deleting John/Jericho from a personal template
   list to remove them from The Exodus.
5. **Unchanged:** ADR-041/046 immutable standard, ADR-029 like-for-like deltas,
   ADR-045 entitlement seam and `_is_pro`, ADR-055 volume score, ADR-062's
   program-side double progression, ADR-061 hold, ADR-063/064 vocabulary and
   navigation, and the ~20 existing `benchmark_workout_id` gates that form the
   lane boundary in the shared live-workout engine.

**Consequence:** Backend + frontend change, no schema/migration/ADR vocabulary
change. The shared `WorkoutSession`/`SetLog` execution path remains shared, with
`benchmark_workout_id` as the authoritative lane boundary. **Deferred:** a fully
separate execution path (option B/C), and wiring real entitlement so "everyone
can participate in The Exodus" holds once `_is_pro` becomes a real check; do not
Pro-gate the program lane.

---

## ADR-066 — Daily Bread tiles go straight to the Ready screen; result logging is automatic

Status: accepted
Date: 2026-12-31
Tags: [benchmark-taxonomy, navigation, result-capture, ui]

**Context:** The owner asked why tapping John or Jericho opens a bottom panel with
"Log a result" instead of taking them straight to the Ready screen: "Why would we
let a user log a result instead of just capture the result from a finished
workout". Grounded answer: the manual form is a leftover from ADR-029, when
`BenchmarkWorkout` was a read-only catalogue with no start-workout action, so
`POST /api/benchmark-workouts/{id}/results` was the only way to create a
`BenchmarkResult` and exercise same-scaling deltas. ADR-030 then added
instantiation and deterministic auto-binding from finished sessions; ADR-036/055
extended the auto path with conditions, atmosphere/tags and the volume score.
ADR-064 renamed/moved the screen to "The Exodus" / "Daily Bread" without
removing the legacy panel. Results are already bound automatically: Names in
`PATCH /api/sessions/{id}/amrap-result` (`backend/main.py`), Places in
`POST /api/sessions/{id}/end` -> `_bind_place_result` from SetLogs, both
idempotent on `session_id`. The Ready screens already surface retest history
("Last time" / "Last time — full picture", ADR-060 layout). The manual form can
create a result with no session, no conditions and a user-typed score, which
pollutes the like-for-like deltas ADR-029 protects. No production consumer other
than that form calls the POST endpoint (backend tests do).

**Decision:**
1. **Tapping a Daily Bread tile goes straight to the Ready screen:**
   `BenchmarkScreen` calls `api.instantiateBenchmarkWorkout(workout.id)` then
   `onStartWorkout(tpl.id)`, which navigates to `pre_workout` (ADR-030 path).
   No intermediate selection/history panel or second tap.
2. **Remove the "Log a result" form, "Save result" button, "Retest history"
   panel, "Start this workout" button and the stale "log a result, then retest"
   copy from `BenchmarkScreen`. Retest history stays on the Ready screen.
3. **`POST /api/benchmark-workouts/{id}/results` stays as an admin/backfill-only
   path** (no app UI). `api.createBenchmarkResult` remains for tooling/tests;
   `getBenchmarkResults` stays for the Ready screens. No backend, schema,
   migration, scoring or ADR-029 delta-rule change.
4. **Owner curation preview matches:** the "Retest history"/"Start this workout"
   box is gone, the library header says "Daily Bread" (was "Benchmarks"), the
   tab says "Daily Bread list", and its note explains the tap-to-Ready flow and
   automatic capture.
5. **Unchanged:** ADR-030 instantiation, ADR-036/055 auto-binding and volume
   score, ADR-062 program-side progression, ADR-065's two-lane separation,
   ADR-063/064 vocabulary, ADR-045 entitlement seam, ADR-061 hold.

**Consequence:** Frontend + curation-form change only; one fewer tap to start a
Daily Bread workout, one fewer way to write a bad result row. Deferred: a
separate read-only retest-history view if users should browse past attempts
without starting a workout (option C from the discussion), and any server-side
hardening of the admin/backfill POST path.

---

## ADR-067 — Home is two read-only sections; no program flag, global stats stay global

Status: accepted (implemented 2026-12-31, TestFlight build 1.0 (35))
Date: 2026-12-31
Tags: [home, navigation, layout, two-track, benchmark-taxonomy, ui]

**Context:** The owner opened a Home/layout brainstorm: "I have a foundation
tracker, the streak, and the load meter. These are all the traditional program
right. Do we make a flag on the profile of what program the user is doing? ...
If they're doing both, do we have some kind of separation on the home page".
Grounded inventory: `HomeScreen.tsx` renders a "Current Phase" (Foundation)
tile from `/api/progression/phase-status` (`BlockState`, gated by
`strength_progression_enabled(_training_style)`), a stats row with Streak
(`/api/stats/streak`, all completed `WorkoutSession` rows) and Load
(`/api/progression/coach-state` `coach_load_pct` from all non-warmup `SetLog`
rows), plus a Volume tile (`/api/stats/volume`, all sets). Only the phase tile
is coach-progression-specific; streak/load/volume are global aggregates that
already mix both lanes — the Home analogue of the template bleed ADR-065 fixed.
There is **no program-membership flag** on the profile today: `training_style`
(ADR-026, `AppSetting`) is a progression-track summary for surfaces with no
template in view, `coach_progression` gates phase prompts, `fitness_profile` is
goals/equipment/modality JSON. ADR-065's lane boundary is `benchmark_workout_id`
on templates -> sessions; ADR-045 `_is_pro` is the entitlement seam.

**Decision:**
1. **No program flag.** A user can do The Exodus, the coach-progression model,
   or both; participation is not a profile field, not an entitlement, and not
   derived into a stored label. This keeps "everyone can participate in The
   Exodus" true without a gate.
2. **Global aggregates stay global.** Streak, load meter and volume keep their
   current all-session/all-set definitions and are not lane-scoped or split by
   `benchmark_workout_id`. No backend stats changes.
3. **Home is two labeled sections (option A, "at least for now"):** "The
   Exodus" and "Coach Progression", with the global tiles shared at the top.
   The owner may change the layout after seeing it on device; this is a
   provisional layout choice, not a locked contract.
4. **First-run / empty state: render the tiles for both sections and invite
   the user into each.** Owner-supplied invitation copy:
   - The Exodus: "Want to try Exodus? A workout Program built and designed to
     combine your spiritual and physical fitness journey."
   - Coach Progression: "Looking for something more Traditional? Build your
     own workouts and let our digital Coach help you progress using various
     progression models." (owner's dictation cleaned of a stray "how".)
   Invitations are content, not a flag or a forced onboarding step.
5. **Home tiles stay read-only** (settled, option 6). No start-workout or
   result-logging actions on Home — starting workouts belongs in the Workouts
   tab (ADR-063/064), results are captured automatically from finished
   workouts (ADR-066), and the History tab stays a plain log.
6. **Unchanged:** ADR-026 `training_style`, ADR-029 like-for-like deltas,
   ADR-045 entitlement seam, ADR-055 volume score, ADR-062 program-side double
   progression, ADR-065 two-lane separation, ADR-063/064 vocabulary and
   navigation, ADR-066 tap-to-Ready, ADR-061 hold.

**Consequence:** Design settled 2026-12-31; **implemented 2026-12-31**
(`c856d84`) and shipped in TestFlight build 1.0 (35). No schema, migration,
endpoint or API shape change — frontend Home layout plus the two invitation
strings only. **Implementation decisions settling the open questions:**
- Invitations retire from **live read-only data**, never a stored flag: the
  Exodus section reads `GET /api/benchmark-workouts` + each workout's
  `/results`; the Coach section reads `GET /api/templates` (personal-only after
  ADR-065). No participation label is written to the profile.
- Tile inventory: Exodus = "Your last Daily Bread" read-only summary (latest
  workout, score, date, result count) or the invitation; Coach = existing
  "Current Phase" tile + Coach Recommendation or the invitation. ADR-063's
  progress graph and Home leaderboards remain deferred.
- The global band (Streak / Load / Volume) sits above both sections; sections
  contain no `navigate()` or write calls, so Home stays read-only. Contract
  gate `frontend/tests/home-sections-contract.test.mjs` pins the copy, order,
  derived-not-flagged state and read-only rule.
**Still undecided:** section headings/order/copy polish and whether the
two-section layout survives device testing ("at least for now"). A later
Daily-Bread-only mode and rotation disclosure (night-before / Sunday) stay
deferred per ADR-064.

---

## ADR-068 — Retire the standalone Cardio Log tile and screen

Status: accepted (direction settled; implementation not authorized)
Date: 2026-12-31
Tags: [home, ui, cleanup, two-track, result-capture]

**Context:** The owner asked what the Home "Cardio" tile is — "just a freestyle
log of a cardio session?" Grounded answer: yes. Home tile (`HomeScreen.tsx:540`)
navigates to `view === "cardio"` (`App.tsx:631`, mapped to the History tab in
`viewToTab`, `App.tsx:89`) and renders `CardioScreen.tsx`: 8 preset type chips,
required integer minutes, optional distance in miles, notes, live estimated
pace, "Log Cardio" -> `POST /api/cardio`, plus "Recent Logs" from
`GET /api/cardio`. Backend `cardio_logs` (`models.py:244-260`) stores
`cardio_type`, `duration_minutes`, `distance_miles`, `calories`,
`avg_heart_rate`, `notes`, optional `session_id` / `exercise_library_id`, with
`pace_min_per_mile` derived on read; `GET`/`POST`/`DELETE /api/cardio` in
`main.py:5164-5257` (delete has no UI control). No `WorkoutSession`, `SetLog`,
template, progression, score, retest or Daily Bread link; it does not feed
streak, load meter or volume. `session_id` is never set by the UI; production
has **0 cardio log rows**. The screen is old (light `bg-white` theme in a dark
app, hardcoded miles / `/mi` ignoring `getUnitsPreference()`, `alert()` feedback,
no Back button) and sits in Home's utility shortcut grid outside both ADR-067
sections — an undecided third lane. Shipped in TestFlight build 1.0 (2) as
"Cardio Logging" (`RELEASE-NOTES.md`, `BUGS.md`).

**Decision:**
1. **Retire it (option A):** remove the Home "Cardio" tile and `CardioScreen`,
   plus their `View` / `viewToTab` / render wiring. The app should not offer an
   unused third logging path that contradicts ADR-065's two-lane separation and
   ADR-067's read-only Home.
2. **Keep-list (explicit, do not remove):** everything cardio-related that is
   NOT the standalone log — `measurement_type='distance'` assignment in
   `sync_exercise_library`, `_get_measurement_type()` cardio keywords,
   `backend/migration_measurement_type.py`, distance inputs in
   `ActiveWorkoutScreen` / `TemplateEditorScreen` / `HistoryScreen`,
   `formatAvgSpeed` and the units contract, `FOCUS_CLASSES` "cardio" and
   `FOCUS_RATIO_TARGET` (curation focus ratios), and `FitnessProfileIn`'s
   `cardio_*` questionnaire fields. These carry the program-side distance/sprint
   work (ADR-059/061) and must survive a name-driven cut.
3. **No data migration or cleanup needed:** 0 production rows; retirement is a
   code/UI removal, not a data operation.
4. **Unchanged:** ADR-067 Home sections, ADR-065 two-lane separation,
   ADR-059/061 distance and sprint behavior, ADR-029 deltas, ADR-055 volume
   score, ADR-062 program progression, ADR-045 entitlement seam.

**Re-evaluation 2026-12-31 (under discussion, not a reversal):** the owner
later reframed the idea — "this time could serve as someone who does external
cardio ... doesn't want to create a workout in a template just to put a run ...
log a history and tie that into the streak, then get rid of the current
backend". A template-less `WorkoutSession` already counts toward the streak
(`get_streak` has no template check), so the quick-log direction is feasible
without a migration; where the cardio-specific fields would live is open. The
canonical backlog entry was patched in place to *under discussion* and this
ADR's retirement direction is paused until a direction is chosen. **Refinement
2026-12-31:** provisional label "External Cardio", with run/walk/bike logged
under one "External Cardio" section in History. No code.

**Consequence:** Design direction settled; **no code until implementation is
authorized**. A frontend-only retirement is the smallest change; removing the
backend endpoints/model/schemas/debug field is a separate, larger scope
(`CardioLog` relationships on `User` and `WorkoutSession`, `DebugRecentResponse`,
startup/migration guards), and `DEBUG` session output would lose its `cardio`
array. **Still undecided:** exact removal scope (frontend-only vs full backend
retirement), and whether the utility shortcut grid should keep Timer/Reminders.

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
- 2026-12-28 — Added ADR-033 (Places/Names are fixed workouts; Season is a quarterly cadence that selects them; option A)
- 2026-12-28 — Added ADR-034 (Christian purpose split: Names = repeatable measuring stick, Places = commemorative test; every workout carries a summary/verse/passage)
- 2026-12-28 — Added ADR-035 (Season = owner-built tougher quarterly midterm; supersedes Season-as-cadence-only in ADR-028/033/034)
- 2026-12-28 — Added ADR-036 (per-attempt weights/reps/time + atmosphere/feel/injury notes + quick tags on `BenchmarkResult`, surfaced on the next pre-workout summary)
- 2026-12-28 — Added ADR-037 (Names = repeatable HIIT measuring stick, Places = repeatable traditional strength measuring stick, Season = quarterly HIIT/Traditional hybrid tying them together; supersedes commemorative Places in ADR-034 and standalone Season in ADR-035)
- 2026-12-28 — Added ADR-038 (weekly rotation: 3 benchmarks + skill day, 2:1 Name/Place emphasis alternating weekly; implies ~24-36 workouts for 8-12 week retests)
- 2026-12-28 — Added ADR-039 (cycle ~24-30 workouts, Names/Places identified first, phased build toward 30-40; owner-curated content only)
- 2026-12-28 — Added ADR-040 (traditional Place score = total volume Σ weight×reps over sets; Names keep total-reps HIIT score)
- 2026-12-28 — Added ADR-041 (fixed benchmark prescriptions for Places; standard immutable once named, only results vary; a revised test is a new named workout)
- 2026-12-28 — Added ADR-042 (simple per-exercise +5 lb suggestion from last attempt on the pre-workout summary, advisory and user-overridable; reverses ADR-041's no-progression rule)
- 2026-12-28 — Added ADR-043 (+5 applies to compound weighted movements derived from existing tags; ballistic exceptions like kettlebell swings still open)
- 2026-12-28 — Added ADR-044 (no progression suggestion on program side; last-time summary only; supersedes ADR-042/043 and restores ADR-041's no-progression rule)
- 2026-12-28 — Added ADR-045 (two tiers Free/Pro; Pro unlocks progression model, pre-workout summary, MCP and program workouts; server-authoritative gating)
- 2026-12-29 — Added ADR-046 (curation editable during build, locked at paid release; refines ADR-041's immutability to a release state)
- 2026-12-29 — Added ADR-047 (composition focus tags upper/lower/cardio, equal catalogue counts, weekly coverage alongside ADR-038's 2:1 modality emphasis)
- 2026-12-29 — Added ADR-048 (focus tags are weighted vectors; catalogue balance = equal summed weight per tag, weekly coverage = weighted threshold; resolves ADR-047's tag-shape question)
- 2026-12-29 — Added ADR-049 (focus weights are percentages summing to 100; three curation-form inputs with validation; only the weekly coverage threshold remains open)
- 2026-12-29 — Added ADR-050 (weekly coverage threshold: each focus tag ≥ 100 across the 3 slots, graceful fallback for a partial pool; composition rule fully specified)
- 2026-12-29 — Added ADR-051 (one classification per exercise — upper/lower/cardio — mapped from existing library fields; workout-level weighted focus vectors and weekly ≥100 threshold stay, two distinct layers)
- 2026-12-29 — Added ADR-052 (four focus classes upper/lower/cardio/core with a 30/30/30/10 catalogue ratio; ~10% weekly tolerance intent, rotation algorithm and weekly threshold deferred; ADR-050's ≥100 rule suspended)
- 2026-12-29 — Added ADR-053 (significance splits into verse/passage + commentary; both attached content, not part of the immutable standard)
- 2026-12-29 — Added ADR-054 (no prescribed attempt weight; most-improved delta is the leaderboard metric; Places/ADR-040 volume-score tension left open)
- 2026-12-30 — Added ADR-055 (volume score for all program workouts, required weight with 0 = 1 lb nominal, delta stays derived, separate version rows with per-version history; amends ADR-040, closes ADR-054's open tension)
- 2026-12-31 — Added ADR-056 (option A for Places: fixed standard/no phase engine stays, curated Ready/Result surfaces move onto the strength path; the curation form's missing traditional template option is the gap, its shape still under discussion)
- 2026-12-31 — Added ADR-057 (Place curation derives from `group_type` and mirrors the traditional strength template's per-set grid; per-set array in free-form `definition`, effort/form quality/rest stay execution-time `SetLog`/`ExerciseEntry` fields, no migration; implementation not yet authorized)
- 2026-12-31 — Added ADR-058 (Places are not time based: `hiit_format`/rounds/time cap null, `rest_seconds=0`, supersedes ADR-057's rest override; the only benchmark is weight and reps; the Place pre-workout summary must carry the full last-attempt picture — effort, form quality, pre/post notes — plus curated Rx/verse/commentary; no phase vocabulary)
- 2026-12-31 — Added ADR-059 (distance-based movements in a Place use Time + Distance instead of weight/reps; form, definition and instantiate shape keyed off `ExerciseLibrary.measurement_type`; avg speed derived at the display boundary as mph/km·h⁻¹; volume excludes distance sets; no schema change)
- 2026-12-31 — Added ADR-060 (`coach_notes` attached-content column that is both a personal touch and an explanation of the benchmark; ADR-044 clarified as computed vs curated advice; Ready/preview layout order Verse → Commentary → Coach Notes → Rx → history; no change to the immutable standard or score)
- 2026-12-31 — Added ADR-061 (a sprint's Time is the curated standard and distance is logged by the user, not authored; relaxes ADR-059's curation requirement; avg speed stays derived from logged SetLog values; volume score, finisher/score design and minutes-only time input unchanged per the hold)
- 2026-12-31 — Added ADR-062 (program-side Places use a dedicated, non-rotating double progression model — no `model_picker`, no `BlockState`, no rotation — with auto-expand, session target and set target logic like the traditional side; +5 lb, separately tunable; supersedes ADR-044 in part, amends ADR-056 decision 1 / ADR-041's no-+5 clause; immutable standard, volume score and ADR-061 hold unchanged)
- 2026-12-31 — Added ADR-063 (product vocabulary: "The Exodus" is the program, "Daily Bread" is the display name for the WOD with no new entity; Home benchmark tile is a high-level progress graph and never a start-workout entry point — starting workouts belongs in the Workouts tab, History stays a log; graph semantics, Workouts-tab placement and Home leaderboards remain undecided)
- 2026-12-31 — Added ADR-064 ("The Exodus" ships as a Workouts-tab card, Home benchmark tile removed — supersedes ADR-063's Home graph decision; inside the screen the title says Daily Bread with all workout tiles listed for now; future Daily-Bread-only mode and two rotation-disclosure options deferred, cross-linked to ADR-038/052)
- 2026-12-31 — Added ADR-065 (The Exodus and user-built templates/workouts are separate lanes; option A: system-managed Exodus context, personal lane filtered and write-guarded, existing instances relocated not deleted)
- 2026-12-31 — Added ADR-066 (Daily Bread tiles go straight to the Ready screen; manual Log a result UI removed, result capture stays automatic from finished workouts; POST .../results remains admin/backfill-only)
- 2026-12-31 — Added ADR-067 (Home is two read-only sections, no program flag, global stats stay global; first-run invitation copy settled; design only, implementation not authorized)
- 2026-12-31 — ADR-067 implemented and shipped in TestFlight build 1.0 (35); Consequence records the derived-participation and tile-inventory decisions that settled its open questions
- 2026-12-31 — Added ADR-068 (retire the standalone Cardio Log tile and screen; keep-list for distance/measurement_type work; direction only, implementation not authorized)
