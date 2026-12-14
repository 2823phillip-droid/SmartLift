# Askeo Project Knowledge System
last_updated: 2026-12-14
created: 2026-10-17
tags: [meta]
related: README.md, TODO.md
status: Mac Studio M5 Max only, master branch HEAD `d1290d1`. Backend deployed to Fly (commits through `5ba9c39`). Backend healthy at smartlift-api.fly.dev/healthz. Frontend built and synced to iOS at `frontend/ios/App/App/public/assets/` (Dec 12, 16:40). AMRAP HIIT workout templates v1 deployed: template editor shows HIIT format (AMRAP / For Rounds) + time limit (AMRAP) or round count (For Rounds, 1-20) + per-round weight/reps/distance editor (cardio=distance, bodyweight=reps only, weighted=weight+reps); distance uses miles (mi) for imperial, meters (m) for metric; all number inputs (rounds, reps/round, distance) don't default to 0 on every keystroke (empty stays empty, typing '1' shows '1', '.5' shows '0.5'); foundation/block-state pill only shows for strength templates (not HIIT); AMRAP view shows countdown timer + exercise tiles + Complete button (traditional exercise list hidden for AMRAP); AMRAP timer has manual start/pause control (doesn't auto-start, user taps Start to begin); timer uses timer start time (not workout start time) for countdown — added timerStartTimeRef; waiting 30s to start now correctly shows full time limit; pause/resume now accounts for pause duration — timerStartTimeRef adjusted on resume so timer continues smoothly; timer starts/resumes properly when Start/Pause buttons tapped (fixed useEffect dependency bug); AMRAP auto-ends when time limit reached; Complete button ends workout and navigates to post_workout summary; post-workout shows AMRAP result entry with per-exercise rounds/actual weight/reps/distance + per-round tracking (each round defaults to planned values, user can edit individual rounds); Save AMRAP Result button also ends workout and navigates home; Finish Workout button hidden for AMRAP (Save AMRAP Result handles everything); amrap_result returned in all session endpoints (POST /api/sessions, GET /api/sessions/{id}, GET /api/sessions list) — visible in workout history; AMRAP results shown in workout history detail view (per-exercise rounds + per-round weight/reps/distance parsed from amrap_result JSON + time limit from template); Coach Notes section removed from history detail view (user only wants AMRAP results). For Rounds HIIT template format added: template editor shows For Rounds option + round count selector (1-20 rounds); ActiveWorkoutScreen shows elapsed timer counting up (instead of countdown) for For Rounds + exercise tiles + Complete button; traditional exercise list hidden for For Rounds; PostWorkoutScreen shows same per-round tracking form for For Rounds (Save For Rounds Result button, Finish Workout hidden); amrap_result stores rounds data for both AMRAP and For Rounds; Rollback tag `rollback-before-amrap` at `28c28cf`.
- Global rest timer setting in Settings UI
- Template editor: per-exercise toggle (ON=override, OFF=use global), shows DB value for overridden exercises
- Active workout: resolves rest time per exercise using is_overridden flag + global setting
- Exercise list displays resolved rest time (not DB value)
- Custom exercise image upload: POST /api/exercise-library/{id}/image + GET /api/exercise-library/images/{filename}, saves to exercisedb_gifs/custom/, displayed in exercise tile. Accepts JPEG, PNG, and HEIC (iPhone), converts HEIC/PNG to JPEG on upload. Fixed FormData upload to use fetch directly (Content-Type conflict).
- Custom exercise delete: DELETE /api/exercise-library/{id} - only custom exercises (is_custom=True), removes image file

This file explains where every type of project knowledge lives and when to use it.

### Current state (as of this update)

#### Repo
- **Branch:** master
- **HEAD:** `4a9dd11` — "fix: use exercise_db_id for canonical name lookup"
- **Remote (GitHub):** committed and pushed (4a9dd11).
- **Deployed to Fly:** commits through `4a9dd11` (backend healthy). Frontend at `4a9dd11` — built and synced to iOS.

#### Frontend
- **Build target:** Capacitor iOS app, Xcode project on Mac Studio. Run from Xcode → Product > Run.
- **Build:** Dec 14, synced to iOS at `frontend/ios/App/App/public/assets/`

#### Backend Database

- **Production:** 
  - **User/Auth data:** PostgreSQL on Fly.io (managed)
  - **Exercise/Workout data:** SQLite at `/app/workout.db` in Fly.io container
- **Source:** `backend/workout.db` (10.3MB, 1384 exercises) copied to `/app/workout.db` by Dockerfile
- **Local dev:** `workout.db` at repo root is empty (0 bytes) - use `backend/workout.db` for local testing
- **Sync:** `POST /api/exercise-library/sync` re-seeds from `backend/exercisedb_data.json` (13MB ExerciseDB source)
- **Schema changes:** Update `backend/workout.db` locally, then `fly deploy`

#### Progression System Status
- **Phase 4:** COMPLETE — all 6 model classes, transitions, phase advancement, session targets, coaching messages
- **Phase 5 (Foundation Logic Redesign):** COMPLETE — LATEST KNOWN GOOD POINT
  - 6 bugs identified on 2026-10-21 Chest & Triceps test
  - All bugs related to session target/Set 2+ messaging fixed and deployed
  - Foundation phase logic design complete and implemented
  - Architecture: phase-agnostic logic functions (calculate_weighted_avg_weight, calculate_next_session_weight, analyze_session, build_session_target_message, build_set_target_message) + phase-specific params for reusability
  - **Session target fix deployed (commit 37c039a):** Now uses ALL sets from last session, weighted average logic, reps=10
  - **Set 2+ messaging deployed (commit dbac000):** Generic set target message using build_set_target_message(), stays at same weight mid-session
  - **Target shows "10" not "8-10" (commit 72ca366):** rep_cap displayed as target since 10 is the goal to progress
  - Test results (2026-10-30): Session target shows all 4 sets, next session stays at 135, reps=10 ✓; Set 2+ shows generic message, weight stays at 135 ✓
  - Architecture verified: frontend decoupled from phase logic — works with "flip of a switch" between models

#### LATEST KNOWN GOOD POINT
- **Commit:** `72ca366`
- **State:** Session target and Set 2+ messaging working correctly. Foundation phase logic complete. Architecture supports easy reuse for other phases (Hypertrophy, etc.) by updating only the model/params.
- **To test:** Clean Build Folder in Xcode (Shift+Cmd+K), rebuild, run on iPhone

## Knowledge Files

See `memory/README.md` for the full catalog of domain files.

File | When to read
-----|-------------
`memory/deploy.md` | Before any frontend push or backend deploy
`memory/debugging.md` | When an issue involves WKWebView, CORS, or iOS-specific errors
`memory/backend-db.md` | Before touching schema, queries, or migrations
`memory/auth.md` | When debugging login, token, or 401/403 errors
`memory/frontend-fetch.md` | When touching api.ts or fetch logic
`memory/trainer.md` | **Archived** — historical reference only. See `prebuilt-templates.md` for current flow.
`memory/ai-coach-capabilities.md` | Before changing AI coach tools, prompts, or workout/profile modification logic
`memory/prebuilt-templates.md` | Before working on questionnaire, template selection, or AI coach generation
`memory/decisions.md` | When revisiting a past technical decision
`memory/changelog.md` | When auditing what changed and when

## Roadmap
- `TODO.md` — phased roadmap source of truth for priorities and planning
- Backend: `backend/roadmap.html` — live rendered roadmap at `https://askeo.fit/roadmap`
- Purpose: visual status page showing completed / active / waiting / blocked work
- Safe edit workflow:
  1. Edit `backend/roadmap.html` directly for content changes
  2. Redeploy with `bash -ic 'cd ~/workout-logger && python3 -m py_compile backend/main.py && fly deploy -a smartlift-api --no-cache'` (from Mac via SSH)
  3. Verify the live page before marking done
- Warning: `backend/scripts/generate_roadmap.py` was removed. Do not regenerate `roadmap.html` automatically from `TODO.md` without explicit approval and manual verification.
- Bullet legend: ✓ = completed, ○ = incomplete/waiting, 🔗 amber box = dependency/blocker

### TODO.md "Any tuning the user wants after testing" section

**Purpose:** A catch-all for progression algorithm refinements that come up during testing or user feedback but don't fit the bug/feature categories. These are behavior tweaks to how the progression engine decides when to increase weight, change reps, or adjust coaching — not bugs (something broken) and not features (new capability).

**When to add here:**
- User says "I want the foundation phase to only go up if effort is ≤7" (algorithm behavior change)
- User says "lateral raises should progress in 2.5 lb increments, not 5" (tuning)
- User says "the session target message should mention the rep cap differently" (messaging tweak)
- Anything that changes how existing progression logic behaves, without adding new endpoints, UI, or capabilities

**When NOT to use this:**
- Something is broken → `BUGS.md`
- New capability or UI → `FEATURE-REQUESTS.md`
- A complete new phase or model → add to the Phase Plan section in TODO.md

**Workflow:** Items here stay until the user explicitly says to implement them. When implementation starts, move the item to the appropriate Phase Plan section with a task checkbox, or create a dedicated phase if it's substantial.

## Session History
- Hermes session DB: `/home/phillip2823/.hermes/memories/` (SQLite + memory files)
- Hermes logs: `~/.hermes/logs/`
- Mac SSH logs (if needed): `/Users/phillipwalters/Projects/SecureCRT/Logs/` (SecureCRT)

## File format standards

All files in `memory/` use this header:
```
last_updated: YYYY-MM-DD
created: YYYY-MM-DD
tags: [tag1, tag2]
related: other-file.md, ...
```

Decision records in `memory/decisions.md` follow ADR format:
```
## ADR-XXX — Title
Status: accepted|rejected|deprecated
Date: YYYY-MM-DD
Tags: [tag1, tag2]
Context:
Options considered:
Decision:
Consequence:
```

## Usage rules
1. Start every session by reading: `CONTEXT.md`, then `PROJECT.md`, then `TODO.md`, then the relevant `memory/<topic>.md` files.
2. Use `Askeo.md` for stack/endpoint reference and `PROJECT.md` for deploy/network facts.
3. Record lessons in `memory/<topic>.md`, not in Hermes memory.
4. Hermes memory (`~/.hermes/memories/MEMORY.md`) holds only a lightweight pointer to this knowledge system.
5. Update `memory/changelog.md` whenever a knowledge file changes materially.
6. When unsure whether to record something, use the decision checklist below.
7. **Never ask the user to run terminal commands for deploy/sync/device operations.** The agent owns these end-to-end locally on the Mac Studio M5 Max.

## Decision checklist

When unsure whether to record something:
1. Will the same issue reappear? -> Record it.
2. Is it a one-time environment quirk? -> Log in `changelog.md` only.
3. Does it change future behavior? -> Also record in `decisions.md`.
4. Is it user-facing (UX/flow change)? -> Also update `TODO.md` and `Askeo.md`.

## Sync audit trail (Mac Studio M5 Max)

Use this when checking if things are clean:

| Check | Command | Expected |
|-------|---------|----------|
| Repo clean | `cd ~/Projects/askeo/repo && git status` | clean, up to date with origin/master |
| Backend reachable | `curl -s https://smartlift-api.fly.dev/healthz` | OK |
| Frontend dist current | check `frontend/ios/App/App/public/assets/index-*.js` exists | matches latest build |

## Ownership and contributor flow
- Any agent session may add lessons to `memory/` and update `decisions.md`
- Domain-specific additions go to the matching file (or a new `memory/<topic>.md`)
- Structural changes (new file format, registry schema, merging files) also update `MEMORY-INDEX.md` and `changelog.md`
- **The session lifecycle process in this file is owned by Memory — it is already being followed.** Every session starts with sync audit, resolves uncommitted changes immediately, cleans stale files before ending, and updates documentation in-session. This is not optional.

## Roles

### Hermes (agent)
- Owns all terminal operations: git add/commit/push, backend deploy, frontend build, cap sync
- Runs preflight checks, health checks, sync audits
- Investigates bugs, implements fixes, commits and pushes
- Updates documentation (MEMORY-INDEX.md, changelog.md, TODO.md, decisions.md) as part of the work
- Never asks the user to run terminal commands for deploy/sync/device operations

### User
- Tests builds on device or simulator in Xcode (Clean Build Folder + Run)
- Validates fixes: reports whether the bug is fixed, still broken, or surfaced a new issue
- Only action Hermes cannot do: running the app on the physical device/simulator from Xcode

## Build & Test Process

### Frontend build (Hermes runs)
```bash
cd /Users/phillipwalters/Projects/askeo/repo/frontend
npm run build          # tsc -b && vite build → dist/
npx cap sync ios       # copies dist/ → frontend/ios/App/App/public/
```

### Testing in Xcode (user action)
1. Open `frontend/ios/App.xcworkspace` in Xcode
2. **Product > Clean Build Folder** (Shift+Cmd+K) — required when JS bundle hash changed
3. **Product > Run** (Cmd+R) — builds and runs on connected device or simulator

### Full deploy pipeline (Hermes runs, when both frontend and backend changed)
```bash
cd /Users/phillipwalters/Projects/askeo/repo && python3 scripts/deploy.py
```
Does: preflight → backup → git push → fly deploy backend → health check → npm run build → npx cap sync ios → smoke test

### Backend-only deploy (Hermes runs)
```bash
cd /Users/phillipwalters/Projects/askeo/repo/backend && fly deploy --app smartlift-api
```

## Pre-Build Check

Before building from Xcode or testing, verify:
1. **Repo clean:** `git status` shows no uncommitted changes at HEAD
2. **Backend health:** `curl -s https://smartlift-api.fly.dev/healthz` returns OK
3. **No stale files:** no unexpected `.tsx`/`.py` files at repo root
4. **Frontend dist current:** `frontend/ios/App/App/public/assets/index-*.js` exists and matches latest build

Do not use `scripts/sync-check.sh` — it is not maintained for this environment.

---

## Session Lifecycle (mandatory for every Hermes session)

Every session — whether debugging, building, or investigating — follows this envelope. No exceptions.

### Start of session (before any work)
1. Read bootstrap: `CONTEXT.md`, `PROJECT.md`, `TODO.md`, `MEMORY-INDEX.md` (in that order). This is already in Usage rules §1 — honored every time.
2. **Run sync audit** (new — this is what was missing): check repo state (`git status` clean, up to date with origin/master), backend health (`curl -s smartlift-api.fly.dev/healthz` returns OK), frontend bundle current (JS in `frontend/ios/App/App/public/assets/` matches latest build). Report results to the user before doing any work. If anything is dirty, flag it explicitly and decide: fix it now, or document why it's pending.
3. Update `MEMORY-INDEX.md` status line to reflect actual HEAD if it changed since last read.
4. Check if the session has a clear goal. If not (e.g. "look at logs", "investigate something"), establish one before acting.

### During session
5. **Uncommitted changes get resolved immediately.** If a change gets made that should be in git (code fix, config change, new file that matters), it gets committed and pushed before the session moves on to something else. No "I'll commit it later" — later never comes. This is what caused the 5 uncommitted files drift.
6. **Stale/temp files get cleaned up before session end.** Debug scripts, backup files, root-level duplicates — if they don't belong in the repo, they get deleted. If they do belong, they get committed. Nothing sits in an ambiguous state.
7. **Documentation updates happen as part of the work, not after.** If a file in `memory/` changes, update `changelog.md` in the same session. If `TODO.md` shifts, update it before moving on. If a decision is made, record it in `decisions.md`. The "I'll document it later" pattern is what creates gaps.
8. **State changes get reported to the user at the time they happen**, not batched at the end. If the backend URL meaning changes, if a new stale file appears, if git diverges — say it when it happens so the user can course-correct.

### End of session (before saying "ready for you to test" or similar)
9. **Run sync audit again** — same 6 checks as start. If anything is now dirty, either clean it up or explicitly tell the user what's pending and why.
10. **Update `MEMORY-INDEX.md` status line** to the actual current HEAD if it changed.
11. **Report final state to the user** — not just "done", but: what changed, what's committed, what's deployed (or not), what's still pending. The user should never have to ask "what state are we in?" because the answer was just given.
12. **Never end a session with uncommitted tracked changes on either machine.** If something can't be committed (needs user decision, needs more work), stash it and say so explicitly. The 5 uncommitted files from the prior session are the cautionary example — they sat for an unknown amount of time with nobody knowing if they were intentional or drift.

### What this prevents
- Uncommitted changes accumulating across sessions (the 5-file drift problem)
- Stale files appearing without anyone noticing (the root `ActiveWorkoutScreen.tsx` problem)
- "We thought we were synced but weren't" (the Linux-behind-Master problem)
- Documentation that doesn't match reality (the `MEMORY-INDEX.md` status line lying about the state)
- Sessions that leave the project in an untestable state without saying so

### What is NOT required

- Recording every file touched — only changes that matter to the project state
- Committing debug scripts or temp files — these get deleted, not committed
- Updating `changelog.md` for every micro-edit — only material knowledge-base changes
- Asking the user for permission to follow this process — it's mandatory, not optional

---

## Release Management

### File structure

- **`BUGS.md`** — active bugs only. One bug per entry with enough detail to reproduce.
- **`FEATURE-REQUESTS.md`** — feature requests, separate from bugs.
- **`RELEASE-NOTES.md`** — each validated fix goes here under a release header (commit hash + date). Testers check this before testing a new build.

### The cycle

1. **Identify** — User reports a bug. Add to `BUGS.md`. One bug per entry with detail to reproduce.

2. **Investigate** — User says "investigate" (or Hermes picks it up as the next item). Find root cause. Identify the specific file(s) and line(s). Stop at understanding — do not start fixing yet.

3. **Implement** — Fix the issue. Can batch multiple related fixes in one commit.

4. **Commit** — Commit with a descriptive message. Include the bug name and the fix in the message body. Push to origin/master from Linux.

5. **Sync to Mac** — Mac pulls the latest. Hermes owns this via SSH — user does not run terminal commands.

6. **Build** — Mac does Clean Build Folder + Run in Xcode (user action — only they can do this). Hermes waits.

7. **Validate** — User tests the specific fix on device. Reports back: fixed, or still broken, or new issue. Hermes does not declare victory — only the user's validation counts.
### When a bug is fixed

1. Add entry to `RELEASE-NOTES.md` under a new release header: `## Release <commit-hash> — YYYY-MM-DD`
2. One line per fix with short description
3. Remove from `BUGS.md` (or `FEATURE-REQUESTS.md` if it was a feature)
4. Add `memory/changelog.md` entry for the date
5. Update `MEMORY-INDEX.md` status line to current HEAD

### Release notes format

```
## Release 41c3b39 — 2026-12-09

- Delete button cutoff on completed set
- 57.5 lbs rounding to 58

---

_Add new releases above this line_
```

Newest release at the top. Each release section labeled with commit hash + date. No separate bug IDs — the commit hash is the identifier.

### Rollback

- The commit that lands the fix is the release point
- If a later change breaks things, `git revert` or `git reset --hard` to the labeled release commit, push, sync
- Look for commits starting with `rollback:` for save points

### What this prevents

- Pushing unrelated changes and not knowing which one broke the app
- "Did the bug fix land, or was it the other thing?" ambiguity
- Rolling back a whole batch because one item was bad
- Sessions that leave the app in an unknown state

---
## Tagging conventions

Use lowercase, single-word tags. Pick the dominant domain first, then add a secondary system if needed:
  Primary tags: deploy, debugging, backend-db, auth, frontend-fetch, decisions, ios, capacitor, cors, postgres, schema, retry, token
Secondary tags: production, device, cache, validation, migration

The `related` field should list only files directly relevant. Prefer 1-3 links. Do not list every memory file.