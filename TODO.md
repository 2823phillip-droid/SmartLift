# TODO
last_updated: 2026-12-31

Purpose: roadmap and phase plan. Architecture detail belongs in memory/progression-glossary.md; decisions belong in memory/decisions.md; session history belongs in memory/session-log.md. The "What We Just Learned" and "Architecture Decision" sections are reference notes, not plan items.

## Pick up tomorrow (device test, 2026-12-31)

Owner is done for the night. Evidence and open questions for each are in
`FEATURE-REQUESTS.md` → "Program-side live-workout follow-ups (device test,
2026-12-31)" (canonical). Investigated, **not fixed** — "we will fix it
tomorrow". **Batch 1 landed 2026-12-31:** the ADR-062 program-side double
progression model and its session-target / set-target wiring; items 1 and 2 now
route through it. **ADR-062 (settled later that night)** changes the fix direction
for items 1 and 2: build the program-side double progression model and route
the session/set target + auto-expand surfaces to it, instead of gating
progression off for Places. Items 3 and 4 are unaffected.

1. [x] **Auto-expand the first exercise** — fixed by ADR-062 batch 1:
   `/api/coach/session-targets` returns Place targets, so the existing loop
   expands the first exercise. Verified on production Place session 647.
2. [x] **Stop the 45 lbs / 8 reps defaults** — fixed by ADR-062 batch 1:
   `/api/progression/calculate` and session targets route Places to
   `program_place_prescription`; curated reps 10, no foundation estimate.
3. [x] **Remove the FOUNDATION banner** — fixed by batch 2:
   `ActiveWorkoutScreen` gates the `getBlockState()` fetch and block pill on
   `template.benchmark_workout_id == null`.
4. [~] **Give John (id 1) coach notes** — the update path shipped in batch 2
   (admin-only PATCH + curation-form edit mode). **Owner action remains:** load
   John in the curation form, enter the coach notes prose and click "Update
   attached content". John's `coach_notes` is still null.

## Current State (as of this update)

- **Git HEAD:** master HEAD (see `git log -1`), clean tree, local ==
  origin/master. Doc checkpoint 2026-12-31 (end of night; device test).
- **Build / TestFlight:** ASC build 1.0 (35) is the newest external build:
  `6671425a-6bbb-4d88-bf50-c04ea5ed6925`, `index-TqoKEeco.js`, external
  `IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`, first in
  the Askeo External group. Ships ADR-067 (two read-only Home sections with
  invitations). Previous external build 34 shipped ADR-066's tap-to-Ready.
- **Deploy status:** backend on Fly (smartlift-api), `/healthz` ok,
  `/api/version` = `9825242` (deployed 2026-12-30T07:53:01Z UTC). Production
  catalogue has 2 curated workouts: John (id 1, name) and Jericho (id 2,
  place). `/openapi.json` exposes `coach_notes`; Alembic head
  `0008_coach_notes` (idempotent on local SQLite). `scripts/deploy.py` owns the
  pipeline (clean tree, pytest, `npm run test:units`, `npm run build`, Node 22
  for cap sync); CI green on master. Latest verified gates: 201 backend tests,
  62 frontend tests, `tsc --noEmit` clean.
- **Auth:** the intermittent "401 Invalid token" after Google sign-in is fixed
  by the `auth_tokens` session table (migration `0007_auth_tokens`, backfills
  existing tokens) and the `/auth/` `isAuthPath` correction in `api.ts`.
  Backend deployed at `c2edd8e`; the frontend fix shipped in TestFlight build
  1.0 (17) on 2026-12-29. On-device validation pending.
- **Two-track plan:** steps 1, 2, 3 and 7 implemented and shipped
  (1.0 (14)/(15)), ADR-030 instantiation path in 1.0 (16). ADR-031 (skill
  session) and ADR-032 (HIIT pre/post summary modules) settled 2026-12-26,
  unbuilt; steps 4-6, 8, 9 unbuilt. See `docs/two-track-progression-plan.md`.
- **Curation tool:** `scripts/benchmark_curator.py` + `.html` serve a local
  owner-only form at `http://localhost:8787` that writes definitions through
  the admin API; credentials read from LastPass per request. Verified form 200,
  exercise ID search, live payload preview and validation. The first workout
  (John, AMRAP 20:00) was curated 2026-12-29; the catalogue now has 1 row,
  with the 4-class exercise filters and distance-only movement support built.
- **Code review remediation:** `CODE-REVIEW.md` items 1-5 complete and deployed;
  item 6 batch 1 (ADR-016/017 AI removal) shipped in build 1.0 (4) and confirmed
  on device. Only the MCP integration half of item 6 remains (deferred by the user).
  Headless upload path: Admin ASC API key `X4CVUC5G52` in LastPass +
  `scripts/upload-testflight.sh` (no Xcode Apple ID session needed).
- **Progression system (historic engine notes, still true):** Phase 4 COMPLETE, Phase 5 Foundation logic redesign COMPLETE. All changes deployed:
  - Foundation 2 removed — single 6-week foundation phase with 60% load threshold
  - Linear baseline removed as block mode (Strength A/B/C implement linear progression)
  - Strength Peak/C model added (3-5 reps, 1 week, linear progression)
  - Coach Progression toggle + manual phase selector added
  - Auto-advance now load-gated (6 weeks + 60% load, not just time)
  - All models return identical structure with personalized Set 2+ coaching messages
  - Session targets fix: removed local `from datetime import timezone` that shadowed global import causing UnboundLocalError (session targets + auto-expand now working)
    - Phase-agnostic logic functions (calculate_weighted_avg_weight, calculate_next_session_weight, analyze_session, build_session_target_message, build_set_target_message)
    - Session target uses ALL sets from last session, weighted average logic, reps=10
    - Set 2+ messaging: generic message using build_set_target_message(), stays at same weight mid-session
    - Target shows rep_cap (10) as goal to progress
    - Architecture: frontend decoupled from phase logic — works with "flip of a switch" between models

## Vision (Finished Product)

A progression-powered workout system:

- **Progression engine** — 7 phases (Foundation, Linear Baseline, Hypertrophy, Strength A/B/Peak, Maintenance), transitions between phases, double/linear progression logic, personalized based on user history
- **Web interface** — build and plan workouts, view progression, manage phases, exercise library with videos, routine management
- **iOS app** — execute workouts, set logging, rest timer, session targets, phase context (FOUNDATION pill)
- **Apple Watch** — companion for execution (quick logging, rest timer, current set info)
- **Exercise library** — 1384 exercises from ExerciseDB (GIFs), custom videos for gaps (created by user over time), eventual replacement of all ExerciseDB GIFs
- **Android + Android Watch** — future, after iOS/web/Watch are solid

**Why this is worth building:**
- Most workout apps don't have a real progression system
- MuscleWiki has exercise videos + workout builder, but no progression engine
- Askeo's differentiator is the progression system + personalization + coaching tied to progression

## Progress Markers

**Done:**
- [x] Progression engine (models, transitions, phase advancement)
- [x] Phase normalization (numeric → descriptive)
- [x] Model comparison logic (detects model mismatch, applies transition)
- [x] Weight rounding to nearest 5 lbs
- [x] iOS app functional (workout execution, logging, session targets)
- [x] FOUNDATION pill on Ready screen
- [x] Session target with last session recap + "why"
- [x] Coaching messages production-ready
- [x] Exercise library (1384 exercises from ExerciseDB)
- [x] Phase details table (weeks, reps split, progression models)
- [x] AMRAP HIIT workout templates v1 — template editor (HIIT format + time limit + per-round editor), AMRAP execution (countdown timer + tiles + manual start/pause), post-workout (per-round weight/reps/distance logging), workout history (AMRAP results + time limit display); separate from progression model (supplemental only); amrap_result JSON on WorkoutSession returned in all session endpoints
- [x] AMRAP timer bug fix — timer was counting from workout start, not from when Start was tapped; fixed by adding timerStartTimeRef to track when timer is actually started, tick() now uses timerStartTimeRef instead of workoutStart.getTime(); pause/resume now accounts for pause duration — timerStartTimeRef adjusted on resume so timer continues smoothly

**Next (this year):**
- [x] `CODE-REVIEW.md` item 5: frontend units conversion contract, typed API
      responses, `is_warmup`, `sets_target`/`rest_seconds`, effect deps,
      unreachable advancement popup — complete and deployed (needs a fresh
      TestFlight build to test on device).
- [x] Finish the TestFlight export/upload of build 1.0 (3) — Admin ASC API
      key + `scripts/upload-testflight.sh`; no interactive Xcode session.
- [x] Backfill Fly-only secrets into LastPass (`Askeo/Fly ... Secrets`) and
      add the names-only `SECRETS-INVENTORY.md`.
- [x] Revoke retired ASC key `B9HJ58PBRZ` (Developer role) — Admin key
      `X4CVUC5G52` is now the only active key.
- [ ] `CODE-REVIEW.md` item 6: ADR-016/017 AI removal + MCP integration.
- [ ] Web interface (workout builder, progression view, exercise library, routine management)
- [ ] Apple Watch companion (quick logging, rest timer, current set)
- [ ] Custom videos for missing exercises (lever leg press, standing OHP, smith machine hip thruster, warmup exercises)
- [ ] End-to-end testing from Xcode (user testing)

**Later (after core is solid):**
- [ ] Replace ExerciseDB GIFs with custom videos (gradual, over time)
- [ ] Android app
- [ ] Android Watch

## Phase Plan

### Completed
1. Phase 0: DONE — session-targets endpoint fixed
2. Phase 1: DONE — frontend model-agnostic
3. Phase 2: DONE — build backend model classes (6 models in progression.py)
4. Phase 3: DONE — model_picker delegates to models, session_targets uses model prescriptions
5. Phase 4: DONE — Progression system complete:
   - BlockState phase granularity (string phases)
   - Transition function (resolve_model_transition)
   - Phase advancement triggers (can_advance_phase, min_weeks)
   - Auto-advance in calculate endpoint
   - Model comparison logic (calculate + session-targets)
   - Phase normalization (get_block_state + session-targets)
   - Weight rounding (_round_to_nearest_5)
   - All models handle phase parameter
   - Coaching messages production-ready
   - Session target with last session recap + why
   - FOUNDATION pill on Ready screen
   - Probe fix (/healthz)

### Phase Details

|| Phase | Block | Weeks | Reps (Compound) | Reps (Isolation) | Progression (Compound) | Progression (Isolation) |
||-------|-------|-------|-----------------|------------------|------------------------|--------------------------|
|| 1 | Foundation | 6 | 8-10 (start at 10) | 8-10 (start at 10) | Double | Double |
|| 2 | Hypertrophy | 4 | 10-12 | 10-12 | Double | Double |
|| 3 | Strength A | 3 | 8-10 (linear) | 8-10 | Linear | Double |
|| 4 | Strength B | 2 | 6-8 (linear) | 6-8 | Linear | Double |
|| 5 | Strength Peak | 1 | 3-5 (linear) | 3-5 | Linear | Double |
|| 6 | Maintenance | 1-2 | 10-12 | 10-12 | None (RPE 5) | None (RPE 5) |

**Key decisions:**
- Foundation: all exercises start at 10 reps (rep_cap), double progression for all, 6 weeks + 60% load threshold for auto-advance
- Linear Baseline removed as block mode — Strength A/B/C implement linear progression in their own compute() methods
- Hypertrophy: all double progression, 4 weeks
- Strength A/B/C: linear progression for compounds, double for isolations. A (3 weeks, 8-10 reps), B (2 weeks, 6-8 reps), C/Peak (1 week, 3-5 reps, 120s rest, "hard" workload)
- Maintenance: RPE 5 cap, -20% weight if overloaded
- Coach Progression toggle: ON (default) = auto-advance with weeks + load check. OFF = manual phase selector in settings
- Session targets fix: removed local `from datetime import timezone` that shadowed global import causing UnboundLocalError

### Foundation Phase Logic Work (Phase 5 — COMPLETE — LATEST KNOWN GOOD POINT)

#### Context
After deploying Phase 4, user tested Chest & Triceps workout on 2026-10-21 and found 6 issues with session targets and coaching messages. Investigation revealed the Foundation phase needs a more sophisticated logic than what was built in Phase 4. All issues related to session target/Set 2+ messaging have been fixed and deployed.

#### 6 Bugs Found (2026-10-21 Chest & Triceps)

1. **Re-entry message leaks to Set 2** — "Re-entering the foundation block after time away" appears on Set 2, but should only apply to Set 1. FIXED (commit ea25108).
2. **Foundation 15% reduction not visible** — Session target shows "continuing with 100 lbs" but doesn't convey the reduction context. CONFIRMED CORRECT — reduction IS applied (120→100 lbs).
3. **Stay/increase/decrease branching missing** — Session target should branch based on last session vs current session comparison (stay vs increase vs decrease). IMPLEMENTED via weighted average logic.
4. **Incline at 6 reps (below Foundation 1 range of 8-10)** — Set 1 Incline at 6 reps. INVESTIGATED AND FIXED.

**Root cause:** In `FoundationModel.compute()` (and HypertrophyModel, Strength A/B/C), the form_quality and effort gates were setting `next_reps = reps` (the actual reps from the last session) instead of `next_reps = reps_target_val` (the block's rep target). If the last session had 6 reps for Incline, the model returned 6 as the target, even though Foundation's rep range is 8-10.

**Fix:** Changed `next_reps = reps` to `next_reps = reps_target_val` in the form_quality >= 2, form_quality == 1, and effort >= 9 gates across all models (Foundation, Hypertrophy, Strength A, Strength B, Strength C). The `is_set_target and reps < rep_floor` gate still uses `next_reps = reps` for Set 2+ (correct — hold at same reps mid-session when below floor).
5. **"Cannot save changes when trying to edit a set"** — Frontend error when editing sets. NOT YET ADDRESSED.
6. **"Need to find arsenal strength fly machine"** — Missing exercise reference. NOT YET ADDRESSED.

#### Session Target Message Structure (Set 1)
- Generic across all phases (same template, different values)
- "Last time we did [exercise] on [date] — [full set breakdown]. Today, we're [continuing/increasing/decreasing] to [weight] lbs for [reps] reps. [why]"
- coaching_message is phase-specific from model
- Uses ALL sets from last session (not just most recent)
- Weighted average logic for next session weight
- Reps always 10 for Foundation

#### Set 2+ Coaching Message (Set Target)
- Generic across all phases — same structure, different values
- "Last set: [weight] lbs × [reps] reps [effort]. [Hold/Increase] to [next_weight] lbs. Target: [rep_cap] reps."
- Values from progression logic, message structure same for all phases
- Stays at same weight mid-session (no weight increase between sets)
- Phase context comes from Set 1 coaching_message, not Set 2+
- Target shows rep_cap (10) as the goal to progress

#### Foundation-Specific Logic Implemented

1. **Double progression within session:** User can self-progress weight between sets (e.g., Set 1: 135, Set 2: 140, Set 3: 145). Handled via weighted average of all weights used.

2. **Effort-weighted average:** For calculating next session's starting weight, use a weighted average where weights with effort closer to target_effort (6 for Foundation) count more. Formula: `factor = 1 / (abs(effort - target_effort) + 1)`. Only count sets that hit target reps.

3. **Rep gate:** All sets must hit target reps to progress. If any set misses, stay at same weight (or drop to weighted avg of successful sets).

4. **Starting weight for next session:**
   - Normal session (same weight all sets): weighted_avg + increment
   - Self-progression session (different weights): weighted_avg of all weights used
   - If missed target on any set: weighted_avg of successful sets only (may be lower)

5. **Effort context in messaging:**
   - First set effort 8-10 → flag as potentially too heavy, suggest drop
   - First set effort 4-7 → "right in the zone", stay
   - First set effort 1-3 → "felt light", suggest increase
   - Later sets effort increase is normal (fatigue) — don't flag unless unusual

6. **Phase goal messaging:** "The goal of this phase is to hit 10 reps on ALL sets at the SAME weight, with effort ~6 on the first set. Once you can do that, move up 5 lbs."

#### Architecture for Reusability (COMPLETE)

Build phase-agnostic logic functions that accept phase parameters:

```python
# Phase parameters (Foundation example)
FOUNDATION_PARAMS = {
    "target_reps": 10,
    "target_effort": 6,
    "increment": 5,
    "phase_goal": "all sets at same weight, hit 10 reps, effort ~6 on first set",
    "phase_name": "Foundation",
    "rep_floor": 8,
    "rep_cap": 10,
}

# Phase-agnostic functions
def calculate_weighted_avg_weight(sets_data, target_reps, target_effort):
    # Weights × effort factors, only successful sets
    ...

def calculate_next_session_weight(sets_data, target_reps, target_effort, increment):
    # Rep gate + weighted avg or avg + increment
    ...

def build_session_target_message(sets_data, next_weight, params):
    # Same structure, phase-specific text from params
    ...

def build_set_target_message(prev_set, current_weight, params, is_set_target=False):
    # Same structure, phase-specific guidance from params
    # is_set_target=True: stay at same weight mid-session
    ...
```

To add Hypertrophy support: define HYPERTROPHY_PARAMS, call same functions. No logic changes needed.

#### Implementation Tasks (COMPLETED)

- [x] Create phase-agnostic logic functions in `backend/progression.py`
- [x] Create `calculate_weighted_avg_weight()` function
- [x] Create `calculate_next_session_weight()` function
- [x] Create `analyze_session()` function
- [x] Create `build_session_target_message()` function
- [x] Create `build_set_target_message()` function with is_set_target param
- [x] Update `session_targets` endpoint in `backend/main.py` to use new logic
- [x] Update `FoundationModel.compute()` Set 2+ messaging via build_set_target_message
- [x] Add `is_set_target` field to ProgressionCalculateRequest
- [x] Add `coaching_message` field to ProgressionCalculateResponse
- [x] Update calculate endpoint to call build_set_target_message for Set 2+
- [x] Update frontend to pass `is_set_target: true` for Set 2+ calls
- [x] Update frontend to use coaching_message from calculate response
- [x] Test with user — verified working
- [x] **Phase 5.1: Foundation 2 removed** — single 6-week foundation phase only. Removed from PHASE_SEQUENCE, PHASE_ADVANCEMENT_THRESHOLDS, FoundationModel.compute(), PHASE_TRANSITION_MULTIPLIERS, get_phase_description_for_ready_screen, get_block_mode_for_phase. Foundation 1 → Hypertrophy directly.
- [x] **Phase 5.2: Foundation auto-advance load-gated** — requires 6 weeks AND 60% load (21-day consistency window via compute_load). Not just time-based. Auto-advance checks both week threshold and load threshold.
- [x] **Phase 5.3: linear_baseline removed as block mode** — removed from BLOCK_REP_TARGETS, BLOCK_SEQUENCE, BLOCK_PHASES, _get_block_name, _get_model_for_block, get_phase_description_for_ready_screen, is_block_complete, NORMALIZE_PHASE, block_mode_to_phase, numeric_to_descriptive, BLOCK_ADVANCEMENT_THRESHOLDS, ADVANCEMENT_SEQUENCE. Strength A/B/C implement linear progression in their own compute() methods.
- [x] **Phase 5.4: Strength Peak/C model added** — new StrengthCModel class (3-5 reps, 1 week, linear progression, 120s rest, "hard" workload). Added to BLOCK_REP_TARGETS, _get_model_for_block, PHASE_ADVANCEMENT_THRESHOLDS (1 week), phase descriptions.
- [x] **Phase 5.5: All models return identical structure with personalized Set 2+ coaching messages** — HypertrophyModel, LinearModel, StrengthAModel, StrengthBModel all updated to return personalized Set 2+ messages based on reps/effort/weight, matching Foundation pattern.
- [x] **Phase 5.6: Coach Progression toggle + manual phase selector** — backend check added to auto-advance (skip when "false"), frontend phase selector added to SettingsScreen (dropdown + Set Phase button, shown when coach_progression is "false"), patchBlockState API method added.
- [x] **Phase 5.7: Session targets fix** — removed local `from datetime import timezone` at line 4192 in `_do_session_targets` that shadowed global import (line 9), causing UnboundLocalError when `timezone.utc` was accessed at line 4139 before the local import executed. Session targets + auto-expand now working.

#### Design Decisions Made

1. **Rep-based progression gate** — hit target on all sets → increase. Effort is context, not gate.
2. **Effort-weighted average for starting weight** — weights closer to target_effort count more.
3. **Only count successful sets in avg** — sets that missed target reps don't count.
4. **Phase-agnostic logic, phase-specific params** — same functions work for all phases with different params.
5. **Session target message: generic structure, phase-specific coaching_message** — Set 1 has both.
6. **Set 2+ message: generic structure, no phase-specific coaching_message** — phase context comes from Set 1.
7. **Self-progression handling** — weighted avg of all weights used, rounded to nearest 5.
8. **Target displays rep_cap (10) not rep_floor-rep_cap (8-10)** — 10 is the goal to progress.
9. **Frontend decoupled from phase logic** — passes `is_set_target: true`, displays backend response. Works with "flip of a switch" between models.

#### Files Modified

- `backend/progression.py` — Added phase-agnostic logic functions (calculate_weighted_avg_weight, calculate_next_session_weight, analyze_session, build_session_target_message, build_set_target_message), updated FoundationModel.compute()
- `backend/main.py` — Updated session_targets endpoint to use new logic, added is_set_target to ProgressionCalculateRequest, added coaching_message to ProgressionCalculateResponse, updated calculate endpoint to call build_set_target_message
- `frontend/src/pages/ActiveWorkoutScreen.tsx` — Updated to pass is_set_target=true for Set 2+, use coaching_message from calculate response
- `frontend/src/pages/SortableExerciseCard.tsx` — Added whitespace-pre-wrap for session_target formatting

#### LATEST KNOWN GOOD POINT

- **Commit:** `96bb12f`
- **State:** All Phase 5 changes deployed and working. Foundation phase simplified to single 6-week phase with 60% load threshold. Foundation 2 and linear_baseline removed as block modes. Strength Peak/C model added. All models return identical structure with personalized Set 2+ coaching messages. Coach Progression toggle with manual phase selector working. Session targets + auto-expand fixed (UnboundLocalError resolved). Auto-advance now load-gated (6 weeks + 60% load).
- **To test:** Clean Build Folder in Xcode (Shift+Cmd+K), rebuild, run on iPhone

## GIF/Video Creation

### Strategy
- Video yourself doing the exercise → Uthana (motion capture) → Bender (avatar animation) → GIF export → add to database
- Do exercises in one pass: create video, then add exercise to database with video URL (no placeholder step)
- Add exercises to database only after video is ready
- Eventually replace ExerciseDB GIFs with custom videos (gradual, over time)

### Warmup Videos (custom)
- [ ] Frankensteins (walk forward, kick leg to opposite hand)
- [ ] Hip rotations (stand, rotate hip in circle)
- [ ] High knees (run in place, knees to chest)
- [ ] Butt kicks (run in place, heels to glutes)
- [ ] Walking lunges (to and back, 10 yards)

### Missing exercises (need custom videos)
- [ ] Lever Leg Press (leverage machine, two legs)
- [ ] Standing OHP (standing overhead press, dumbbell or barbell)
- [ ] Smith Machine Hip Thruster

### Existing exercises (no custom video needed)
- [x] Monster walks (id 1020) — already in DB
- [x] High knee against wall (id 835) — already in DB
- [x] Walking high knees lunge (id 1270) — already in DB

## Still Needed

### Access & Credentials (for AI troubleshooting)

**Order of operations:**
1. Set up LastPass — store production DATABASE_URL and identify all other logins needed
2. Install LastPass CLI (optional but recommended): `brew install lastpass-cli`
3. Then start working on adding/modifying exercises in the production database

**Working now:**
- GitHub SSH key: `~/.ssh/id_ed25519` (ed25519, added to GitHub as auth key)
- Fly.io CLI: `~/.fly/config.yml` (access_token, works for `fly` commands)
- Git remote: `git@github.com:2823phillip-droid/SmartLift.git` (SSH)

**Need to store in LastPass:**
- [ ] **Production DATABASE_URL** — Full Postgres connection string (with password). Currently only visible in Fly.io dashboard (Settings → Secrets → DATABASE_URL). Not exportable via `fly secrets` CLI. Needed to: connect to production Postgres from the studio for troubleshooting, run classification scripts against production, query production data directly, add/modify exercises in production DB.
- [ ] **App auth token** — A valid Bearer token for the iOS app's auth system. Needed to: test API endpoints from terminal (curl, python, etc.) like `GET /api/exercise-library`, `POST /api/coach/session-targets`, `POST /api/exercise-library`. Currently only the iOS app has working auth. Options: (a) log into the app and extract the token from network requests, (b) create a test user via the `/api/auth/signup` endpoint and use that token, (c) add a debug/token endpoint to the backend.
- [ ] **LastPass master password** — If installing `lpass` CLI, the master password is needed to unlock the vault from terminal. Store in LastPass as a secure note (ironic but necessary for CLI access).

**Optional (for future reference):**
- [ ] **GitHub personal access token** — If SSH key ever stops working, a PAT can be used for HTTPS git operations. Not needed now (SSH working).
- [ ] **Google Cloud console access for Hermes** — read-only diagnose of the
  OAuth consent screen publish state / test users / verification status for
  this project and `meal-prep-organizer`. Google has no API or `gcloud` command
  for the consent screen, so this needs authenticated Console automation, not
  a service-account key. Backlog, no setup started. See
  `FEATURE-REQUESTS.md` "Google Cloud console access for Hermes" and the
  canonical item in `meal-prep-organizer/FEATURE-REQUESTS.md`.
- [ ] **Other Fly.io secrets** — OpenRouter API key, Nous API key, ADMIN_BOOTSTRAP_SECRET, DEBUG_SECRET. These are already injected into the running app. Only needed if debugging from outside the app environment.

**Reference files (don't modify):**
- `backend/exercisedb_data.json` — Purchased ExercisDB seed (13MB, 1384 exercises). DO NOT MODIFY.
- `backend/exercisedb_gifs/{180,360}/` — Exercise GIFs, served via `/api/exercisedb/gifs/{id}.gif`
- `backend/classify_exercises.py` and related — Scripts that populate auto-tag fields (is_compound, movement_type, primary_equipment, etc.)

**Production database backups:**
- Store backups in `~/Projects/askeo/backups/` on the Mac Studio
- Before making changes: run `pg_dump` to create a backup (e.g., `smartlift-prod-backup-2026-11-02-1845.sql`)
- After making changes: run `pg_dump` again to create a backup
- Use the SSH session to run `pg_dump`: `pg_dump -h pgbouncer.xxx.flympg.net -U fly-user -d fly-db > backup.sql`
- The Mac Studio has 696 GiB available, so backups (1-5 MB each) are negligible
- Fly.io Postgres is unmanaged — no automated backups, so manual backups are essential

---

- [ ] Web interface (workout builder, progression view, exercise library, routine management)
- [ ] Apple Watch companion (quick logging, rest timer, current set)
- [ ] Custom videos for missing exercises (see GIF/Video Creation section)
- [ ] End-to-end testing from Xcode (user testing)
- [ ] Any tuning the user wants after testing
  - Foundation phase: only increase weight if all sets logged effort ≤7. If any set is 8+, hold weight (too heavy to progress). **ADR-020 (2026-12-25), implemented in build 1.0 (5):** user restated this as the one thing that makes Foundation different from ordinary double progression; canonical tuning item, `FOUNDATION_MAX_EFFORT_FOR_INCREASE = 7` in `backend/progression.py`, gate `FoundationModel.compute()`, keep ADR-018 bands and other models unchanged.
  - First set of a new session should use the last set's weight from the previous session (not re-derive from history)

## Exercise Library Enhancements

### Clone Exercise Feature

**Flow:**
- [ ] Add "Clone Existing Exercise" button on Workouts tab (under "Create Custom Exercise")
- [ ] Tapping opens Exercise Library with top note: "Choose similar exercise"
- [ ] User searches/browses, taps an exercise to view it
- [ ] Bottom button: "Clone Exercise"
- [ ] Opens Create Custom Exercise screen with:
  - [ ] Name prepopulated: "Copy of <Exercise Name>"
  - [ ] All attributes inherited from source (muscle group, compound/isolation, movement pattern, exercise role, measurement type, equipment, etc.)
  - [ ] User can modify any attribute before saving
- [ ] Backend: POST /api/exercise-library/clone/{id} — copies exercise, sets is_custom=True, appends "(Copy)" to name
- [ ] Name uniqueness: backend already rejects duplicate names — show error popup "Name already exists" if user tries to save with a duplicate
- [ ] Frontend reuses CustomExerciseCreateScreen component with initial values passed as props

**UX note:** Show inherited attributes pre-selected so user can see what they're getting and adjust. No blocking warning popup — just a small note "Cloned from <Exercise Name> — review attributes below."

### Workout Cloning / Exercise Variants
- [ ] Clone a workout or exercise variant (e.g., assisted dip machine) with GIF copied
- [ ] Allow relabeling the cloned variant (e.g., "Gym A Assisted Dip", "Gym B Assisted Dip")
- [ ] Support multiple gyms or similar machines with different weight setups — each gets its own variant entry
- [ ] Build a dynamic routine system where you can slot in the specific variant of an exercise per gym/context
- [ ] Variant picker: when building a routine, choose which variant of an exercise to use (defaults to primary, swapable per workout)

**Rationale:** User goes to multiple gyms with different equipment. Need to clone the exercise (with GIF) and label it per gym/machine, then build routines that can swap in the right variant depending on where they are.

### Live Workout Exercise Swap
- [ ] During a live workout, allow swapping the current exercise for another (variant or different exercise)
- [ ] If swapping to a variant of the same movement (e.g., Assisted Dip Gym A → Assisted Dip Gym B), carry over logged set history to the new variant
- [ ] If swapping to a completely different exercise, drop the logged sets for the old exercise (clean slate)
- [ ] Swap UI: tap a swap button on the exercise card, pick from similar exercises or variants
- [ ] Variant-aware swap: if the exercise has variants (variant_of/parent_exercise_id), show those first in the swap picker
- [ ] After swap, the new exercise inherits the set count/progression state appropriately

**Rationale:** Machine taken, different gym, or just want to switch — user shouldn't have to end the workout and recreate it. The variant system from the previous section enables this: you clone the exercise per gym/machine, and during the workout you swap to whichever variant is available.

### Image Upload for Custom Exercises

**Format:** JPEG (iOS camera defaults to HEIC — convert on upload or configure image picker for JPEG)

**Flow:**
- [x] Add "Add Photo" option to CustomExerciseCreateScreen
- [x] Image picker: camera or photo library
- [x] Capture/select → upload as multipart to backend
- [x] Backend saves to Fly.io volume (e.g., /app/exercisedb_gifs/custom/ or similar)
- [x] Backend returns image URL, stored on exercise record
- [x] Image displayed in exercise tile where GIF would go (already supported — image_url field exists in ExerciseLibrary model and ExerciseLibraryOut schema)
- [x] Cap file size (~2-5MB), resize if needed

**Backend:**
- [x] Add image upload endpoint: POST /api/exercise-library/{id}/image
- [x] Add serve endpoint: GET /api/exercise-library/images/{filename}
- [ ] Add image_url to ExerciseLibraryCreate schema (or handle via separate upload)

**Storage:** Use existing Fly.io mounted volume pattern (see fly.toml — exercisedb_gifs mount at /app/exercisedb_gifs)

### Dynamic Warmup Feature

**Flow:**
- [x] Add "Start Warmup" button on ready screen (PreWorkoutScreen)
- [x] Warmup screen with:
  - [x] Timer (10 min total: 5 min dynamic warmups + 5 min stretches)
  - [x] Dynamic warmups section: large tiles with GIFs, do as many as you can in 5 min
  - [x] Stretches section: large tiles with GIFs, stretch for 5 min
  - [x] No logging — just follow the routine
  - [x] "Complete Warmup" button → back to ready screen
- [x] Create warmup exercises in global ExerciseDB list:
  - [x] High Knees
  - [x] Butt Kicks
  - [x] Lunges with a Twist
  - [x] Leg Swings
  - [x] Arm Circles
  - [x] Carioca (Grapevine)
  - [x] Frankensteins
  - [x] Side Shuffles
  - [x] Bounding
  - [x] Jumping Jacks
  - [ ] Plus stretches (to be determined) — using existing stretches for now
- [ ] Record videos of each exercise, convert to GIFs (2-3 sec loop)
- [ ] Upload GIFs to global exercise list (exercisedb_gifs/)
- [ ] Exercise detail view shows large GIF for warmup exercises

**GIF Creation:**
- [ ] Record video of each exercise
- [ ] Convert to 2-3 second looping GIF
- [ ] Upload to backend (similar to custom exercise image upload, but for global exercises)

### HIIT / Workout Template Structure (larger feature — separate build)

**Concept:** Templates as gym-specific folders containing multiple workouts (strength + HIIT mixed or separated)

**Structure:**
- [ ] Template = folder/directory for a gym location (e.g., "YMCA Nashville", "YMCA Clarksville")
- [ ] Each template contains multiple workouts:
  - [ ] Strength workouts (traditional sets × reps × weight)
  - [ ] HIIT For Time workouts (countdown timer, AMRAP or fixed workout)
  - [x] HIIT For Rounds workouts (count up, complete X rounds, same execution UI as AMRAP but timer counts up)
- [ ] Users can mix strength and HIIT in one template, or separate them
- [ ] Custom exercises with proper measurement types feed into these workouts

**HIIT Formats:**
- [ ] For Time:
  - [ ] AMRAP (as many rounds/reps as possible in X minutes)
  - [ ] Fixed workout against countdown clock
- [x] For Rounds:
  - [x] Clock counts up
  - [x] Complete X rounds of circuit

**Backend:** WorkoutTemplate type enum already has `hiit` — UI needs to support creating HIIT workouts with these structures

**Status:** Separate build — after clone + image upload are done

## What We Just Learned

- The `/api/settings/{key}` endpoint requires auth, so using it for API base probe fails with 401. Use `/healthz` instead — it's a public endpoint that just checks if the API is reachable.
- The FOUNDATION pill belongs on the Ready screen (PreWorkoutScreen), not the Active Workout screen. The Active Workout screen should be clean: header + elapsed time + exercise cards with session target.
- The session target should include the "why" — comparing today's weight/reps to last session to explain why we're doing what we're doing.
- Phase normalization is critical — raw numeric phases ("1", "2") must be converted to descriptive ("foundation_1", "linear_baseline") before passing to resolve_model_transition, or the transition logic won't match.
- Model comparison logic is needed in both calculate and session-targets endpoints — Set 1 (session-targets) and Set 2+ (calculate) both need to detect model mismatch and apply transition.

## Architecture Decision

**Model_Picker as Thin Selector:**
- Model_Picker determines *which* model to use (block_state, load meter, time, workout count, manual) and delegates to that model for ALL data
- Each model has a `compute()` method that returns everything: suggested_weight, rep_floor, rep_cap, coaching_message, block_name, increment_rule, should_increase
- Frontend renders whatever the model returns — zero model-specific if/statements
- Flipping the model = Model_Picker picks a different model = model.compute() returns different data = frontend automatically renders differently
- Session-targets passes last-session data into `Model.compute()` so Set 1 coaching message includes last-session context
- Per-set compute flow passes previous set data into `Model.compute()` for Set 2+ coaching messages

**Set 1 vs Set 2+ Architecture:**
- **Set 1 (Session Target):** Pulls from last session data, uses current model's logic. Model_Picker picks the model, model.compute() returns Set 1 coaching message (incorporating last session weight/reps). Weight and reps from model.compute() response. The session_target field includes last session recap + why.
- **Set 2+ (Set Target):** Uses Model_Picker logic with previous set data. Per-set compute flow calls model.compute() with previous_set_data.

**Cross-Model Transitions:**
- Track previous phase via SetLog.block_mode (per-exercise, per-session) — DONE
- Transition function (`resolve_model_transition` in progression.py) handles weight adjustment on phase change — DONE (8 transitions mapped)
- 8 transitions:
  1. Foundation Phase 1 → Phase 2 (Double → Linear, reps 8-10 → 6-8, +5%)
  2. Foundation Phase 2 → Hypertrophy (Linear → Double, reps 6-8 → 10-12, -10%)
  3. Hypertrophy → Strength A (Double, 10-12 → 8-10, +5%)
  4. Strength A → Strength B (Double, 8-10 → 6-8, +5%)
  5. Strength B → Strength Peak (Double, 6-8 → 4-6, +5%)
  6. Strength Peak → Deload (Double → None, -20%)
  7. Deload → Hypertrophy (None → Double, +5%)
  8. Any → Foundation Phase 1 (re-entry after long break, -15%)
- BlockState phase values: foundation_1, foundation_2, hypertrophy, strength_a, strength_b, strength_peak, deload — DONE
- Phase advancement triggers: week thresholds (min_weeks per phase) — DONE

## Dynamic Warmup Feature (for tomorrow)

**Feature:** Dynamic warmup screen accessible from the ready screen
- "Start Dynamic warmup" button on ready screen (with skip option)
- Dynamic warmup screen with:
  - Timer (10 min suggested)
  - List/tiles of warmup exercises (Frankensteins, butt kicks, lunges, jumping jacks, knee hugs, inchworm, arm circles)
  - Stretching exercises (to be added later)
  - No tracking (no sets, no reps, no logging)
  - User does warmup at their own pace
- Warmup exercises added to DB with `category` = "warmup" or "mobility"
- Exercises available for manual selection but not tracked

**Exercises to add (dynamic warmup):**
1. Frankensteins (walking knee raises) — hips, hamstrings — bodyweight
2. Butt kicks — quads, knees — bodyweight
3. Lunges (walking lunges) — hips, legs — bodyweight
4. Jumping jacks — full body, cardio — bodyweight
5. Knee hugs — hips, glutes — bodyweight
6. Inchworm — full body, core — bodyweight
7. Arm circles — shoulders — bodyweight

**Frontend changes needed:**
- Ready screen: add "Start Dynamic warmup" button
- New screen: dynamic warmup with timer + exercise list/tiles
- Skip option on the warmup screen

---

## Future work (unbuilt)

- [ ] **Cardio quick-log into History/streak, retire standalone backend (under
  discussion, 2026-12-31):** canonical entry in `FEATURE-REQUESTS.md` →
  "Cardio quick-log: external cardio into History/streak, retire standalone
  backend" (reframes the ADR-068 retirement). Log external cardio without a
  template into a template-less `WorkoutSession` so it appears in History and
  counts toward the streak; retire `/api/cardio`. **Keep** all
  distance/measurement_type, FOCUS_CLASSES and fitness-profile cardio work
  (keep-list in ADR-068). 0 production rows, so no data cleanup. **Refinement:**
  provisional label "External Cardio"; run/walk/bike subtypes logged under one
  "External Cardio" section in History (currently `groupedByWorkout` keys on
  `template_name`, so a label/subtype field is needed). Implementation is not
  authorized; design questions are open.

- [x] **Home layout: two read-only sections with invitations (shipped
  2026-12-31, ADR-067, build 1.0 (35)):** canonical entry in
  `FEATURE-REQUESTS.md` → "Home layout: two read-only sections with
  invitations". No program flag; streak/load/volume stay global; "The Exodus"
  and "Coach Progression" sections with owner-supplied invitation copy; Home
  tiles read-only. Section state derived from live read-only data. Layout is
  provisional ("at least for now") pending device test.

- [ ] **"The Exodus" program navigation / branding (under discussion,
  2026-12-31):** canonical entry in `FEATURE-REQUESTS.md` → "Move the program
  to the Workouts tab; name it 'The Exodus'". Owner wants the program on the
  Workouts tab and named **The Exodus** ("symbolic to the journey to a better
  life"). Currently the `benchmarks` view is reached only from a Home tile;
  `viewToTab` already maps it to the Workouts tab. Placement on the tab, Home
  tile fate and rename scope are open.  **Refinement:** the Home tile is a high-level, easy-to-read **progress graph**
  (not a start-workout entry point — that belongs in the Workouts tab), backed
  by a read-only summary endpoint; no ordered journey column exists today and
  the owner has not settled what "progress" means or looks like. History tab
  stays a plain log.  Program name  **"The Exodus"** (ADR-063), **Daily Bread** = display name for
  the workout of the day (option A, no new entity). **ADR-064:** remove the
  Home benchmark tile entirely ("just noise"), put "The Exodus" at the top of
  the Workouts tab as the program entry, and inside it title the list
  "Daily Bread" with all workout tiles below (Daily-Bread-only mode later).
  Deferred "come back to": Home progress graph / leaderboards (cross-reference
  "Season social board / cross-user competition"), and rotation disclosure —
  night-before posting of the Daily Bread or Sunday posting of the three +
  skill work for the week (ADR-038/052). **Implemented 2026-12-31:** Home tile
  removed, "The Exodus" card on the Workouts tab, screen titled "Daily Bread"
  listing all workouts; contract gate registered.

- [ ] **Program-side double progression for Places (settled 2026-12-31,
  ADR-062):** canonical entry in `FEATURE-REQUESTS.md` → "Benchmark workout
  taxonomy / workout-definition foundation", settled ADR-062 paragraph. A
  dedicated, **non-rotating** double progression model (+5 lb, tunable
  separately from `FoundationModel` / `BLOCK_REP_TARGETS`) replaces
  `model_picker` for Places; auto-expand, session target and set target logic
  match the traditional side. Supersedes ADR-044 in part, amends ADR-056
  decision 1 / ADR-041's no-+5 clause. Immutable standard, volume score and
  ADR-061 hold unchanged. **Settled (user, 2026-12-31, option A):** curated
  `per_set_data` reps are the rep cap — hold until all sets hit them, then
  +5 lb next attempt; the gate reads the full  `SetLog` set list. Applicability settled (option A): all strength movements,
  no tag-derived rule or exception list. Increment settled (user, option A):
  +5 lb for all strength movements as one tunable constant in the new model,
  per-exercise overrides deferred. Design open questions (distance rows,
  ADR-045 boundary, implementation details of the exercise-global history +
  7-day gate) remain in the canonical entry; no code until implementation is
  authorized.

- **Coach notes box for curated workouts (settled 2026-12-31, ADR-060):**
  canonical entry in `FEATURE-REQUESTS.md` → "Coach notes box for curated
  workouts". `coach_notes` is an attached-content column (Alembic
  `0008_coach_notes` + SQLite guard, schemas, types, curation textarea,
  App preview, both Ready screens) — a personal touch that also explains what
  the benchmark measures. Correctable, never in the score/delta. Ready and
  preview order: Verse → Commentary → Coach Notes → Rx → history. ADR-044
  stays about computed advice, not curated prose. Implemented, no open
  questions.

- **Strength template for a Place (slice A + ADR-059 fix, 2026-12-31,
  ADR-056/057/058/059):**
  canonical entry in `FEATURE-REQUESTS.md` → "Strength template for a Place".
  A Place is a `type="strength"` template instantiated from an owner-curated
  definition; the curation form now derives a **traditional strength template**
  from `group_type="place"` — named exercises with per-set weight/reps rows,
  Add/Remove Set, traditional Ready/Result App previews. Places are **not time
  based** (`hiit_format`/rounds/time cap null, `rest_seconds=0`, user rests as
  long as needed); the only benchmark is weight × reps. `PreWorkoutScreen`'s
  "Last time — full picture" shows per-set weight/reps, effort, form quality
  and all pre/post notes, plus curated Rx / verse / commentary; no phase
  vocabulary or duration. Distance-based movements (e.g. Run) use Time and
  Distance instead, with derived avg speed (ADR-059); sprint sets need only a
  Time standard, distance is logged by the user (ADR-061). No migration
  (`definition` is free-form JSON).
  201 backend / 62 frontend tests, `tsc`, build. Backend deployed
  (`/api/version` `9825242`); web bundle shipped in TestFlight build 1.0 (23)
  (`index-nTE_iysE.js`), first device test pending.
  **Still unbuilt:** Place result
  scaling → `BenchmarkResult.scaling` (`_bind_place_result` hardcodes `"rx"`)
  and Place post-workout atmosphere / quick-tag capture.

- **ADR-055 (2026-12-30):** program-side volume score, required attempt weight
  (0 = bodyweight, scored as 1 lb nominal), delta stays derived, bodyweight
  recap labels; shipped in the scoring build. **Option A settled** for workout
  versions: separate curated `BenchmarkWorkout` rows, same verse/commentary,
  different exercises, per-version history, profile flag selects which one.
  **Still to build:** the profile flag + version-aware selection; owner is
  curating the John body-weight and geriatric versions.

- **Doc standardization (done 2026-12-28):** the maintained doc set is
  defined in `memory-index.md` → "Standard documents" (one home per idea:
  ADRs in `memory/decisions.md`, backlog in `FEATURE-REQUESTS.md`, ordered
  plan in `TODO.md`, design reference in `docs/`, release picture in
  `docs/release-day-vision.md`). Stale authoritative docs refreshed
  (`README.md`, `Askeo.md`, `PROJECT.md`, header dates). Old material
  archived, not deleted: `docs/archive/legacy/` holds `roadmap.html`,
  `home.html`, `dashboard.html`, `home.html.bak`, `todo.html.bak`,
  `questionnaire-miro-spec.md`, `workout-generation-design.md`,
  `WORKOUT_STRUCTURES.md`. Unused public HTML routes (`/`, `/home`,
  `/dashboard`, `/flowchart`, `/roadmap`, `/architecture`, `/todo`) removed
  from `backend/main.py`; real public web pages deferred (canonical item in
  `FEATURE-REQUESTS.md` → "Public web pages"). Backend tests: 164 pass.
  `CODE-REVIEW.md` stays (test docstrings reference it) with a completed-status
  header; its MCP remainder is canonical in `FEATURE-REQUESTS.md` →
  "AI / Integrations". Only `backend/main.py` changed in app code (route
  removals); no functional behavior removed.

- **Program-side foundation (implemented 2026-12-28, authorized option A):**
  `BenchmarkWorkout.significance` + `BenchmarkResult` conditions/atmosphere/tags
  (Alembic `0004_program_foundation` + SQLite guards), volume score for
  Places, `type="strength"` instantiation with fixed prescriptions, no phase
  engine on benchmark templates, SetLog-based result binding at `end_session`,
  entitlement seam (`_is_pro`/`requires_pro`, `pro` on the track endpoint),
  curation form significance + sets fields. 171 backend tests pass.
  **Settled 2026-12-29 (ADR-046):** curation editable during build, locked at
  paid release (refines ADR-041); no edit/delete endpoint exists yet, so
  build-phase changes are fresh rows. The lock is a shared curation rule, not
  an enforcement mechanism — no flag or edit path to build.
  **ADR-032 modules built 2026-12-28:** `HIITPreWorkoutScreen` (last-time
  summary: significance, conditions, atmosphere, tags, score/delta) and
  `HIITPostWorkoutScreen` (AMRAP/For Rounds result logging plus ADR-036
  atmosphere/tags capture and scaling picker), routed by template track in
  `App.tsx` via `selectedTemplateType`. 41 frontend unit tests pass,
  `tsc --noEmit` clean, `npm run build` succeeds; new module strings present
  in `dist/assets/index-CgA0gQc7.js`. **Settled 2026-12-29 (incremental
  curation):** workouts are inserted one at a time as the owner produces them;
  the framework (step 9 rotation) must read whatever rows exist with empty/
  partial states, and insertion is a data write via the admin curation form,
  not an app build. **Settled 2026-12-29 (ADR-047):** composition focus tags
  (`upper` / `lower` / `cardio`) on `BenchmarkWorkout`, equal counts per tag,
  and weekly 3-slot coverage of all three alongside ADR-038's 2:1 Name/Place
  emphasis; rotation is the same for all users. **Settled 2026-12-29
  (ADR-048):** focus tags are weighted vectors (equal summed weight per tag
  is the balance target, weekly coverage is a weighted threshold).
  **Settled 2026-12-29 (ADR-051):** one classification per exercise
  (`upper` / `lower` / `cardio`), mapped from existing library fields; the
  workout-level weighted `focus_weights` system and ≥100 weekly threshold
  stay as a separate layer. **Settled 2026-12-29 (ADR-052):** four focus
  classes (`upper` / `lower` / `cardio` / `core`) with a 30/30/30/10
  catalogue ratio; ~10% weekly tolerance, rotation algorithm and weekly
  threshold deferred (ADR-050 suspended). **Built 2026-12-29 (ADR-049/052
  slice):** 4-key `focus_weights` column on `BenchmarkWorkout` (Alembic
  `0005_focus_weights` + SQLite `cols()` guard), server validation (exactly
  upper/lower/cardio/core, non-negative, sum 100), four curation-form inputs
  with sum indicator, `/api/coverage` advisory 30/30/30/10 ratio display, and
  frontend typing. 182 backend + 42 frontend tests pass, `tsc --noEmit` clean,
  build OK, Alembic head `0005_focus_weights` verified on local SQLite
  (idempotent). No rotation solver (ADR-052 deferred).
  **Next:** deploy (production Postgres needs the columns), then
  curate incrementally, then device-test build 1.0 (16) with a fresh bundle;
  exercise-library gaps and rotation/steps 5/6/8/9 follow.
- **Two-track progression (design settled 2026-12-26, hold lifted 2026-12-26;
  step 1 authorized and prioritized over the ordered plan):** **steps 1, 2, 3
  and 7 implemented 2026-12-26 (ADR-026 option A, ADR-027/028/029); steps
  4-6/8/9 unbuilt.** ADR-031 (skill session) and ADR-032 (HIIT pre/post
  summary modules) settled 2026-12-26 but unbuilt; the owner-only curation web
  form (`885a357`, `http://localhost:8787`) is ready for the workout-building
  session, whose content is the active gate. Ordered
  steps, grounded inventory, and deferred questions in
  `docs/two-track-progression-plan.md`. Release-day product picture
  (Free/Pro, three capabilities, in/out of scope) in
  `docs/release-day-vision.md`. **Design decision log 2026-12-28:**
  defining what Places/Names/Seasons grouping actually enforces (identity
  integrity of fixed tests + whole-body movement coverage) — canonical entry
  in `FEATURE-REQUESTS.md` → "Benchmark workout taxonomy / workout-definition
  foundation"; ADR-033 settled Places/Names as fixed workouts and Season as
  a quarterly cadence; ADR-034 settled Names = repeatable measuring stick,
  Places = commemorative test, and every workout carries a summary/verse/
  passage about that person or place; ADR-035 settled Season = owner-built
  tougher quarterly midterm (quiz/test/midterm metaphor); ADR-036 settled
  per-attempt weights/reps/time + atmosphere/feel/injury notes + quick tags
  on `BenchmarkResult`, surfaced on the next pre-workout summary; exercise
  audit in `docs/hiit-exercise-audit.md` (516 circuit-usable, 9
  conditioning-only, gaps listed). Definition immutability, whole-body
  coverage rules, significance field shape, tag vocabulary and validation
  location remain open; no code until scoped. **Settled 2026-12-28 (ADR-037):**
  Names = repeatable HIIT measuring stick, Places = repeatable traditional
  strength measuring stick, Season = quarterly HIIT/Traditional hybrid tying
  them together; freestyle side for user-built traditional/HIIT workouts
  logged in the canonical entry in `FEATURE-REQUESTS.md` → "Benchmark workout
  taxonomy / workout-definition foundation". **Settled 2026-12-28 (ADR-038):**
  weekly rotation = 3 benchmarks + a skill day (optional rest/practice),
  2:1 Name/Place emphasis alternating weekly; implies ~24–36 workouts for
  8–12 week retests. **Settled 2026-12-28 (ADR-039):** cycle ~24–30
  workouts, Names/Places identified first, phased build toward 30–40,
  owner-curated content only. **Settled 2026-12-28 (ADR-040):** traditional
  Place score = total volume Σ weight×reps over sets; Names keep total-reps
  HIIT score. **Settled 2026-12-28 (ADR-041):** fixed benchmark
  prescriptions for Places and immutable standard once named; only results
  vary. **Settled 2026-12-28 (ADR-042):** simple per-exercise +5 lb
  suggestion from last attempt on the pre-workout summary, advisory and
  user-overridable; reverses ADR-041's no-progression rule. **Settled
  2026-12-28 (ADR-043):** +5 applies to compound weighted movements
  derived from existing tags. **Settled 2026-12-28 (ADR-044):** no
  progression suggestion on program side; last-time summary only —
  supersedes ADR-042/043 and restores ADR-041's no-progression rule.
  Significance shape/tag vocabulary, week-level coverage rule and validation
  location remain open (all additive); no code until scoped — canonical
  entry in `FEATURE-REQUESTS.md` → "Benchmark workout taxonomy /
  workout-definition foundation". Steps 1-9 cover track
  foundation, surface gating, HIIT benchmark retesting, HIIT strength day, structured
  routines, HIIT history/graph, the onboarding explainer, user-determined
  progression logic, and the global HIIT library / HIIT of the Day.

- [x] Remove all bundled AI features (ADR-016 + ADR-017) — done as one
      reviewed backend + UI + secrets change. Deterministic coaching features,
      `/api/trainer/generate`, `/api/coach-messages` and the legacy `ai_*`
      tuning knobs kept. `NOUS_API_KEY` unset from Fly; regression tests in
      `backend/tests/test_ai_removal.py` guard the keep-list.
- [ ] MCP server for bring-your-own AI (per product): Streamable HTTP `/mcp`,
      scoped personal access token, read-only tools first; see
      FEATURE-REQUESTS.md → AI / Integrations. Under discussion, no code
      until the build is approved.
- **Paid tiers / feature gating:** **settled 2026-12-28 (ADR-045)** — two
  tiers Free/Pro; Free keeps logging + History + freestyle template building
  but no progression model or pre-workout summary; Pro unlocks everything
  (progression model, pre-workout/last-time summary, MCP when built, and the
  program workouts). Gating must be server-authoritative. **Payment
  mechanics deferred 2026-12-28:** build only one server-authoritative
  entitlement seam (single `_is_pro`/`requires_pro` check used by the
  `track.py` flag chain, catalogue/instantiate/result endpoints and MCP
  token issuance; UI hides but never enforces); no purchase code, tier
  column or receipt validation yet. Canonical entry in `FEATURE-REQUESTS.md` →
  "Monetization / paid tiers" → "Feature gating by paid tier". `User.role`
  is the only access field today; README lists Stripe subscriptions as
  future work. No code until scoped.
- [x] Derive phase weeks from elapsed calendar weeks + user-controlled phase
      transition popup (ADR-021 + ADR-022) — shipped in TestFlight build 1.0 (6);
      on-device test pending.
- [x] Hide "Take Survey" once `survey_state` is done/skipped (build 1.0 (6)).
- [x] Home volume tile: this week / previous week / average / total volume —
      shipped in TestFlight build 1.0 (7); on-device test pending.
- [x] Surface current phase status on the Home tile (phase, week, earliest /
      confirmed transition date; ADR-025) — shipped in TestFlight build 1.0 (11);
      on-device test pending.
- [x] Onboarding explainer for the two tracks — settled 2026-12-26 as option A
      (Quick Setup intro section + reworded prefaces + Settings entry) and
      implemented as step 7 of the two-track plan; shipped in TestFlight build
      1.0 (14), device-tested 2026-12-26 (Settings "How progression works"
      confirmed visible).
- [ ] Modality-aware progression / kettlebell users: avoid showing strength
      block-periodization vocabulary and +5 lb prescriptions to users whose
      training is ballistic/kettlebell-based (under discussion; see
      FEATURE-REQUESTS.md → "Modality-aware progression / kettlebell users").
      Refinement: consider a "Free Style" HIIT format so strength-style
      templates can opt out of progression (superseded 2026-12-26 by structured
      HIIT routines + a HIIT strength-day format; see the same entry).
      No code until scoped.
- [x] Configurable workout-week start day + week-boundary phase switching with
      first-workout anchor and in-app last-week popup (ADR-023/024) — shipped in
      TestFlight build 1.0 (10); on-device test pending. iOS notifications
      deferred. See FEATURE-REQUESTS.md → "Phase changes wait for the start of
      the training week".
- [x] Benchmark workout taxonomy / workout-definition foundation — shipped
      2026-12-26 with plan step 3 (ADR-027 option A, ADR-028 option A,
      ADR-029 option A): global owner-curated `BenchmarkWorkout` table,
      `group_type` (place/name/season) + `quarter`, `rx_standards` + named
      `scaling_options`, `BenchmarkResult` with per-user results bound to
      `benchmark_workout_id`, Alembic `0003_benchmark_taxonomy` + SQLite guard,
      admin curation path and retest-delta endpoint. See
      FEATURE-REQUESTS.md → HIIT / Conditioning → "Benchmark workout
      taxonomy". Step 9 depends on it.
- [ ] **Workout-building session (separate, owner-only curation):** identify
      which Places and Names to use, add the exercises to those workouts, then
      define the workouts through the local owner-only curation web form at
      `http://localhost:8787` (`scripts/benchmark_curator.py` + `.html`,
      `885a357`), which writes the admin-only API using LastPass credentials
      per request; there is no in-app admin screen. Verified form/search/
      preview/validation; John is the first curated row (2026-12-29).
      Users see and do these workouts; they cannot add to the database. The
      instantiation path (ADR-030, option B) is shipped, so curated definitions
      become doable per-user HIIT templates automatically; `benchmark_workouts`
      still ships effectively empty by design (1 test workout so far).
      Definition shape: `definition` JSON with
      `hiit_format`, `round_count`, `time_limit_seconds` and `movements`
      (`exercise_library_id` or `name`, `reps`, `weight`, `distance`).
- [x] HIIT pre/post summary modules (ADR-032) — built 2026-12-28 as
      `HIITPreWorkoutScreen` / `HIITPostWorkoutScreen`, routed by the loaded
      template's `type === "hiit"`; pre-workout owns the last-attempt recap,
      post-workout owns AMRAP / For Rounds result logging, atmosphere, quick
      tags and the scaling picker. No HIIT tab, no duplicated
      Home/History/auth. See FEATURE-REQUESTS.md → HIIT / Conditioning →
      "Separate HIIT summary side".
- [ ] Additional HIIT formats used properly in the app (user, 2026-12-29):
      the owner asked to see EMOM, Tabata and the rest with definitions and
      wants the app built to execute them, not merely list them. A definitions
      reference card now ships in `scripts/benchmark_curator.html`; only
      `amrap` and `for_rounds` remain selectable/built. Each new format needs
      curation fields (work/rest seconds, interval count, ladder or time cap),
      a timer-driven execution screen, a result shape and a score +
      retest-delta rule — `_score_from_amrap_result` only knows total reps and
      Σ weight×reps, and unhandled formats fall through to strength set
      logging. **No code until scoped:** which format family first, what each
      one's score axis is, and whether `intervals` is one parameterized format
      or several values. Record each settled answer as an ADR.
- [ ] HIIT skill-session format (two-track plan step 4, ADR-031):
      `hiit_format="skill"`, no progression model; log sets, form quality,
      tags, effort, weight, reps and free-text notes;      Ready/preview screen shows the
      full last-attempt log (now owned by the ADR-032 HIIT pre-workout
      module). Needs new editor/execution/result branches.
- [ ] User-created exercises / HIIT workouts outside the benchmark standard
      (under discussion): how far custom exercises and user-built HIIT
      templates go when there is no accurate progression for them. See
      FEATURE-REQUESTS.md → HIIT / Conditioning.
- [ ] Season social board / cross-user competition (deferred future feature,
      user direction 2026-12-26): each user's logged Season benchmark posts to
      a shared board for competition. See FEATURE-REQUESTS.md → HIIT /
      Conditioning → "Season social board"; ADR-028 keeps results per-user.
- [ ] Global HIIT workout library + "HIIT of the Day" rotation (under
      discussion; see FEATURE-REQUESTS.md → "HIIT / Conditioning"). Sequenced
      after the questionnaire / UI-bug / clone / image-upload cleanup.
- [x] Onboarding Quick Setup (ADR-019) — 4-question forced-once first-login
      setup, server-side `AppSetting` gate, skippable, equipment key mapping,
      block-state URL, empty-account banner and units toggle. Step 1 of the
      ordered plan. Implemented 2026-12-25, shipped in TestFlight build 1.0 (5);
      see FEATURE-REQUESTS.md → "Onboarding / First impression". On-device test
      pending.
- [ ] Web interface (workout builder, progression view, exercise library, routine management)
- [ ] Apple Watch companion (quick logging, rest timer, current set)
- [ ] Custom videos for missing exercises (see GIF/Video Creation section)
- [ ] End-to-end testing from Xcode (user testing)
- [ ] Any tuning the user wants after testing