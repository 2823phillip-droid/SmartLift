# Code Review — Askeo Fitness

**Status (2026-12-28): historical record, not an active plan.** Items 1-5 are
complete and deployed; item 6's bundled-AI removal shipped in build 1.0 (4).
The only remaining half (MCP integration) is deferred and tracked canonically
in `FEATURE-REQUESTS.md` → "MCP server for bring-your-own AI". This file stays
because test docstrings and the changelog/session-log reference it by path;
see `memory-index.md` → "Standard documents" for the maintained doc set.

Date: 2026-12-23
Method: four independent read-only reviews (progression engine, FastAPI layer,
frontend, engineering posture), plus direct verification of the top findings.
Companion baseline: the meal-planner repo (89 passing tests, Alembic revisions,
deploy preflight that refuses a dirty tree).

## Verdict

Feature-rich but engineering-thin. `backend/main.py` is 5,715 lines / 108 routes,
`backend/progression.py` is 4,160 lines, and there is exactly one test file
(`backend/tests/test_next_prescription.py`, 7 tests, one endpoint) which cannot
run because pytest is absent from both venvs and undeclared in requirements.
`tsc -b --noEmit` is the only enforced automated check. No CI, no lint/test gate,
no versioned migrations.

## Critical — security

1. `fly.toml:34` commits a live `DEBUG_SECRET`. It gates
   `/api/debug/recent-workouts` (all users' sessions, weights, sets) and
   `DELETE /api/debug/set-logs/{session_id}/{log_id}` with no per-user auth;
   comparison is non-constant-time. fly.toml itself says secrets must not be put
   there, and memory-index.md declares "do not commit secrets" a hard rule.
2. `/api/auth/google` (`backend/main.py:995-1007`) never checks the token `aud`
   (client ID) or issuer, and `if not data.get("email_verified")` treats the
   string `"false"` as truthy. A token minted for any app, or an unverified
   email, is accepted and `_find_or_create_user_by_email` logs the caller into
   the existing account with that email (account takeover). The tokeninfo call
   has no network/JSON error handling.
3. Scoping is convention, not enforcement:
   - client-supplied `session_id` / `exercise_entry_id` trusted on writes
     (`main.py:2150-2160`, `2336-2340`, `5460-5478`) — IDOR;
   - `/api/exercise-names` (`main.py:2204-2213`) returns names across all users;
   - `/api/exercises/{id}/progress` (`2181-2184`) fetches by PK with no owner
     check; `/api/exercise-names/last-session` (`2262`) loads the whole table;
   - `import_workout_library` (`5549-5593`) and `/api/seed` (`5346-5407`) create
     `Context`, `WorkoutTemplate`, `ExerciseEntry`, `WorkoutLibrary` rows without
     `user_id`, so the user-scoped list endpoints can never see them;
   - `/api/exercise-library/sync` (`1739-1810`) is a destructive global re-seed
     with no admin gate and a name-only overwrite;
   - CORS is allow-all with credentials (`main.py:206-210`, `226`).
4. Duplicate route `POST /api/coach/override`: the first registration
   (`main.py:2915-2926`) is truncated mid-loop and shadows the complete
   implementation at `3422-3449` (Starlette matches in registration order), so
   the endpoint silently writes nothing and returns 200 null.
5. `main.py:968` logs password length and the first two plaintext characters of
   every login attempt into the rotating `backend/logs/workout.log`.

## Progression engine (model picker + per-model logic)

The picker exists but its output mostly never reaches the user:

1. **Critical** — `/api/coach/session-targets` (`main.py:4824-4826`) overwrites
   `suggested_weight` and `next_reps` with hardcoded `FOUNDATION_PARAMS`
   (10 reps, +5 lb) for **every** block, discarding the model prescription,
   phase-transition weight adjustment, rep caps and increments for Hypertrophy,
   Strength A/B/Peak and Maintenance.
2. Auto-advance (`main.py:3016-3025`) commits `phase` and `week_number` but not
   `block_mode` (local variable only) — persisted phase and model diverge, so
   the rotation does not happen in stored state.
3. `get_block_mode_for_phase` (`progression.py:2554-2555`) maps
   `strength_peak → strength_b` and `deload → foundation`, making StrengthC and
   Maintenance models unreachable from the rotation.
4. `can_advance_phase` / `get_next_phase` (`progression.py:2498-2519`) treat
   deload as terminal, so the documented loop back to hypertrophy never fires;
   `advance_block` loops a different 5-block sequence.
5. `MaintenanceModel` (`progression.py:3714-3731`) walks `reversed(history)`
   though history is most-recent-first, applying -20% to the oldest weight.
6. `SetLog.effort` is documented 1-5 (`models.py:225`), models assume 1-10 RPE
   (`progression.py:3194`, `main.py:3226`), `rules.py` assumes 1-5 — same
   column, two engines, different meaning; `rpe` column unused.
7. Two incompatible legacy numeric-phase normalizations coexist
   (`main.py:2737-2747` vs `4741-4748`); `advance_block_state` cycles a 7-phase
   sequence including `foundation_2`, absent from `PHASE_SEQUENCE`.
8. `is_block_complete` (`progression.py:4093-4108`) has no None guard while
   `calculate_progression` can pass `block_state=None` → 500; its max-weeks
   table contradicts `PHASE_ADVANCEMENT_THRESHOLDS` and the endpoint's table.
9. `confirm_advancement` (`main.py:3408`) assigns `block_state.started_at`, but
   the column is `start_date` (`models.py:292`) — silently unmapped attribute.
10. Debt: seven `compute()` implementations copy a ~140-line six-gate skeleton;
    `held`, `held_weight`, `exercise_name`, `block_state`, `week_number`,
    `phase` are unused; no caller passes `is_set_target`, so ~300 lines of Set 2+
    coaching are unreachable; `LinearModel`, `_build_prescription`,
    `_get_block_phase`, `is_reentry_to_foundation` are orphaned. `rules.py`
    declares itself the "single source of truth" and remains live — a second
    progression engine. Prescription shapes diverge across `_build_prescription`
    (10 keys), models (14), `rules.Prescription` (8) and
    `SessionTargetResponse` (8).

**Verdict:** one state machine and one prescription contract before adding
models. Today the documented block rules are unexercised and effectively
untestable.

## Frontend — data-corruption class bugs

1. **Critical** — metric users: `TemplateEditorScreen.tsx:167-170` converts
   lbs→kg on load but `save()` (`:308-325`) writes the values straight into
   `start_weight` / `per_set_data` with no `kgToLbs`, shrinking stored lbs ~0.45×
   per edit/save cycle.
2. **Critical** — `is_warmup` is sent by `api.ts:424` /
   `ActiveWorkoutScreen.tsx:993` but has no backend field (zero hits in
   `backend/*.py`), so all warmup guards are dead and warmups count as working
   sets.
3. `ActiveWorkoutScreen.tsx` stores `next_weight` as kg for metric users (`:499`)
   then converts with `lbsToKg` again (`:518`, `:790`, `:1013`, `:1139`) or
   `kgToLbs` (`:604`, `:1768`) or not at all (`:1178`) — ~4.8× inflation on one
   path.
4. Frontend reads `target.sets_target` / `target.rest_seconds` from
   `/coach/session-targets` (`:503-504`), but `SessionTargetResponse` defines
   neither — always 3 sets / 90s rest; `getSessionTargets` is untyped `any`.
5. `api.ts` `request()` returns `any` and redeclares `Context`, `SetLog`,
   `SessionHistory` with shapes divergent from `types.ts` — two type universes,
   backend shape drift invisible to TypeScript.
6. `frontend/src/rules.ts` (982 lines) claims behavior-identity with
   `backend/rules.py` but is imported and never called, implements calendar-cycle
   deloads the backend removed, and has extra fields the backend lacks.
7. Effect dependency arrays omit values read in the body
   (`ActiveWorkoutScreen.tsx:536`, `:579`; `TemplateEditorScreen.tsx:212-215`);
   the block-advancement popup is unreachable (`1309-1326`, `1877-1935`) because
   `onEnd` unmounts the component first.
8. Distance has three conventions (meters in per-set data, miles/km in set logs,
   `formatDistance()` appends a unit without converting); inline set editing
   (`SortableExerciseCard.tsx:107`, `:335-348`, `:404`) shows raw lbs in a
   metric-labelled input and converts again on save (~2.2× inflation).
9. Debt: `App.tsx` is a 24-view state machine with a ~190-line conditional
   render chain, three ad-hoc navigation maps, no router/URL state;
   `App.tsx` and `HomeScreen.tsx` each define their own `View` type;
   `ActiveWorkoutScreen.tsx` has 42 `useState`, 12 `useRef`, 14 `useEffect`;
   `SortableExerciseCardProps` has 44 props. `noUnusedLocals` is false, so dead
   code is invisible to the compiler.

Informational, not defects: `AiTrainerScreen`, `ai_trainer` tab and the
LLM-backed endpoints are scheduled for removal by ADR-016/ADR-017.

## Engineering posture / docs

1. Only one test file (7 tests, one endpoint); no test imports `progression.py`,
   `rules.py`, `compute_prescription` or `model_picker`. A
   `test_progression.cpython-311.pyc` exists in `__pycache__` but the module was
   never committed.
2. pytest is undeclared and absent from both venvs; no pytest.ini, pyproject,
   setup.cfg or conftest.py.
3. `scripts/deploy.py:44-91` prints (not enforces) git status, swallows commit
   failure with `|| true`, pushes anyway, and has no test/lint/build stage. No
   `.github/workflows`, no pre-commit, no coverage config. `curl -sk` disables
   TLS verification in the health check.
4. ~40 hand-written startup `ALTER TABLE`s (`main.py:332-501`) in one try/except
   that logs and continues — any failure silently skips the rest; no Alembic.
   `deploy.py:56` runs `create_all` despite ADR-002.
5. Doc contradictions: `memory/deploy.md:88-89` says Fly Postgres is unmanaged /
   no automated backups vs `deploy.py:8,66-68` says managed snapshots; deploy
   stage order and health URL differ between PROJECT.md/memory/deploy.md and
   deploy.py; ADR-014/ADR-015 still "accepted" but prescribe the retired
   SSH/MacBook topology; `scripts/sync-check.sh` points at a nonexistent repo
   and the router IP; `RELEASE-NOTES.md:39-52` labels a docs-only commit a
   Release and duplicates a fix; TODO.md "Phase 4/5 COMPLETE, all changes
   deployed" has no test/migration/CI evidence; `MEMORY-INDEX.md` casing is
   wrong on case-sensitive filesystems.

## Ordered fix plan

- [x] 1. Rotate/revoke `DEBUG_SECRET`; remove or properly gate debug routes;
      fix Google token `aud`/issuer/`email_verified` and error handling.
      **Done 2026-12-23:** removed the committed value from `fly.toml`, unset
      the Fly secret and blanked the production machine env (debug route now
      404, `/healthz` ok). Debug routes now require an admin session AND a
      constant-time secret compare. Google login verifies `aud`, `iss`, string
      `"true"` for `email_verified`, and handles network/JSON failures.
- [x] 2. Delete the duplicate `/api/coach/override` stub; add ownership checks
      on writes and per-user filters on reads; stop logging password material;
      tighten CORS to known origins. **Done, deployed and verified.**
      **Done locally:** duplicate stub removed; `create_set_log`,
      `create_coach_message`, `save_ai_trainer_adjustments` verify session
      ownership; AI-trainer adjustment rows carry `user_id`;
      `/api/exercise-names`, `/api/exercise-names/progress`,
      `/api/exercise-names/last-session`, `/api/exercises/{id}/progress` are
      user-scoped; `/api/exercise-library/sync` is admin-only; global
      workout-library rows are visible and imports stamp `user_id` on
      Context/Template/ExerciseEntry; login no longer logs password material;
      CORS/TrustedHost/exception-handler use an explicit `ALLOWED_ORIGINS`
      allowlist (no wildcard origins with credentials).
- [x] 3. Safety net: declare pytest, add tests for the progression engine and
      auth/ownership, adopt Alembic, make deploy preflight refuse a dirty tree
      and run tests + build. **Mostly done:** `backend/requirements-dev.txt`
      declares pytest; `backend/tests/test_security_fixes.py` adds 14
      regression tests for the item 1-2 fixes;
      `backend/tests/test_progression_engine.py` adds 16 characterization
      tests pinning the model_picker / per-model / phase-state contract before
      the item 4 refactor. `scripts/deploy.py` now refuses a dirty tree, runs
      pytest + `npm run build` before deploying, no longer swallows commit
      failures, and verifies TLS on health/smoke curls. `.github/workflows/
      ci.yml` runs backend tests + frontend build on push/PR.
      `_run_migrations()` now fails loudly instead of booting on a partial
      schema, and the Postgres `phase` type conversion only runs when needed.
      **Done — Alembic:** `alembic.ini`, `migrations/env.py`,
      `migrations/versions/0001_baseline.py` (idempotent `create_all` on the
      existing production Postgres, full schema on fresh databases), and
      `backend/entrypoint.sh` runs `alembic upgrade head` before gunicorn.
      `alembic==1.13.3` added to requirements. Legacy `_run_migrations()`
      column guards remain for SQLite dev databases until a future revision
      retires them.
- [x] 4. Unify progression state + prescription contract; make the picker's
      output authoritative; delete dead engines duplicate code.
      **Complete (eight batches, all deployed):** deload now cycles back to
      hypertrophy; `strength_peak` selects StrengthCModel and `deload` selects
      MaintenanceModel; MaintenanceModel deloads from the most recent weight;
      `is_block_complete` guards None and mirrors phase thresholds; auto-advance
      persists `block_mode` with phase/week; `confirm_advancement` writes
      `start_date`; `/api/coach/session-targets` no longer overwrites the
      picker's weight/reps with `FOUNDATION_PARAMS` (2 endpoint regression
      tests added). Second batch: `progression.normalize_phase` /
      `NUMERIC_PHASE_MAP` is the single source of truth for legacy numeric
      phases; both local mappings and the local 7-phase advance sequence
      (which could reach the removed `foundation_2`) are gone; stale 1-5 effort
      comment corrected to 1-10.
      Third batch (ADR-018): `backend/effort.py` is the single source of truth
      for effort — easy 1-4, moderate 5-8, hard 9-10, with too-easy 1-3 and
      too-hard 10 as messaging-only extremes. All 1-5-era magic numbers in
      `rules.py`, `progression.py` and `main.py` replaced (including
      `compute_load`'s effort/4 scoring, missing-effort coercion, seven model
      gates, autoregulation and phase evaluation); rule defaults now
      `hard=8` / `easy=4`; `BLOCK_EFFORT_TARGETS` added with Foundation 6 and
      other blocks unchanged pending tuning; 21 boundary tests added and
      1-5-era test fixtures updated to 9.
      Fourth batch: `PHASE_TRANSITION_MULTIPLIERS` moved to module level with
      documented foundation→hypertrophy and strength→hypertrophy pairs; the
      redundant `strength_peak→deload` 0.80 multiplier removed so
      MaintenanceModel's -20% isn't applied twice; transition now keeps
      `should_increase` consistent. Deleted orphaned `LinearModel`,
      `_build_prescription`, `_get_block_phase`, duplicate `pwd_context`,
      duplicate `/api/rules/transitions`, and unused imports (~184 net lines
      removed).
      Fifth batch: retired the dead frontend progression-engine port —
      `frontend/src/rules.ts` reduced from 982 lines to the shared types plus
      `inferRepsTarget`; removed the unused `computePrescription` import and
      `api.nextPrescription` helper (~988 net lines removed).
      Sixth batch: removed the unreachable `is_set_target` branches and
      `context` plumbing from all six models and `model_picker` (the calculate
      endpoint already owns Set 2+ behavior). Each model's phase coaching
      message is now an unconditional assignment in the history path; added
      history-path contract tests for every block mode (6 new tests).
      Seventh batch: `_model_prescription()` is now the single 14-key
      prescription builder (weight rounding, block_name, defaults); all 12
      duplicated return dicts across the six models replaced with calls.
      `tests/test_prescription_baseline.py` pins 36 exact pre-refactor outputs,
      so this consolidation is provably behavior-preserving. The gate chains
      themselves are genuinely different across three model families
      (double / linear / peak), so they remain per-model by design.
      **Eighth batch (finishes item 4):** retired `/api/rules/next-prescription`
      and `/api/rules/algorithm-state`, their schemas, unused imports, 6
      endpoint tests and `api.getAlgorithmState`. The load meter was NOT a
      blocker after all — `get_coach_state` already computes `coach_load_pct`
      from recent set logs via `rules.compute_load`. The real dependency was
      the transition-history screen, whose rows only the old endpoint wrote:
      auto-advance now records a `ProgressionTransition` (`reason=auto_advance`)
      on phase change, so the screen keeps receiving data.
      The only second-engine code left is the `compute_prescription` use in the
      AI-coach context path, which is removed by ADR-017 (item 6).
- [x] 5. Fix units with one conversion contract; typed API responses; fix
      `is_warmup`, `sets_target`/`rest_seconds`, effect deps, popup.
      **Complete (three batches, all deployed and verified).**
      **Batch 1 (backend contract, deployed):** `SetLog.is_warmup` is now a
      real non-null column (Alembic `0002_is_warmup` + SQLite startup guard),
      with `is_warmup` on `SetLogCreate`/`SetLogOut`/`SetLogUpdate` and the
      update handler. Every progression/load/history query excludes warmups
      (`is_warmup.is_not(True)`): session-targets recap, calculate history,
      auto-advance load, coach-state load, phase recommendation and exercise
      progress. `SessionTargetResponse` now carries real `sets_target` and
      `rest_seconds` (template override wins, else `global_rest_seconds`, else
      90), so the frontend no longer falls back to 3 sets / 90s.
      **Batch 2 (frontend contract):** `utils/units.ts` is the single
      conversion contract — canonical lbs + meters at rest, display lbs/kg
      and miles/meters only at the input/render boundary via
      `toDisplay*`/`fromDisplay*`. `formatDistance` now converts from meters;
      `distanceInputPlaceholder`/`distanceUnitLabel` match the UI. Fixed the
      TemplateEditor load/save metric shrink, all `ActiveWorkoutScreen`
      `next_weight` double/`kgToLbs` conversions, `SortableExerciseCard` and
      `HistoryScreen` inline set editing, AMRAP round distance in
      `PostWorkoutScreen`, and dropped the two type universes: `api.ts`
      `request<T>` is generic and re-exports the canonical `types.ts` shapes
      (`getSessionTargets` returns `SessionTarget[]`). Added
      `frontend/tests/units-contract.test.mjs` (4 tests) to `npm run
      test:units`, CI and deploy preflight.
      **Batch 3 (effects + popup):** prescription effect deps now list only
      values it reads (`prescriptions`, `sessionId`), the elapsed-timer effect
      adds `isAmrap`, the AMRAP auto-end effect adds `timerStarted` and uses a
      ref for the fresh callback; `loadDraft`/`saveDraft` are `useCallback`s
      listed in their effects. `endWorkout` awaits `checkAdvancement()` BEFORE
      `onEnd()` and defers navigation via `pendingEndRef` until the popup is
      confirmed or skipped, so the popup is reachable. The advancement-check
      endpoint also excludes warmup sets.
- [ ] 6. ADR-016/ADR-017 AI removal and MCP integration.
      **Batch 1 (bundled-AI removal, complete):** removed the entire LLM-backed
      surface in one reviewed change per ADR-017. Backend (~1,100 lines):
      `/api/coach/chat`, `/api/coach/health`, `/api/ai-coach/*`,
      `/api/admin/coach-costs*`, their schemas, `_estimate_coach_cost`, the
      tool-call validator, `CoachUsageLog` / `AiCoachConversation` /
      `AiCoachMessage` models, and `COACH_MODEL`. Frontend (564 lines):
      `AiTrainerScreen`, the `ai_trainer` tab/view mappings, the "Ask the
      Coach" block in `PreWorkoutScreen`, and the five AI API helpers;
      `httpx`/`asyncio` stay for Google tokeninfo and the request timeout.
      `NOUS_API_KEY` unset from Fly. Added `test_ai_removal.py` guarding both
      the removed routes and the deterministic keep-list (`/api/coach/state`,
      `/api/coach/session-targets`, `/api/trainer/generate`,
      `/api/coach-messages`, `AITrainerAdjustment`).
      **Remaining for item 6:** MCP server integration (spec still "under
      discussion" in FEATURE-REQUESTS.md).

Progress on these items is recorded here; no item is checked until verified by
a real test/build run.

## Where we are (session end, 2026-12-24)

Items 1-5 are complete and deployed. Item 6 is partly done: batch 1
(ADR-016/017 bundled-AI removal) is shipped and confirmed good on device;
the MCP integration half remains unchecked and is deferred by the user. So
all the **cleanup / defect-remediation** work from this review is finished;
item 6's remaining half is a new integration, not cleanup. 113 backend tests
and 4 frontend units-contract tests pass, CI is green at HEAD,
`scripts/deploy.py` is green, local == origin/master and the tree is clean.
Production `/api/version` shows `9596db1` (deploy version-info commit
`47f65c3`). Synced web bundle is `index-Bkk8GfC4.js` (917.31 kB).

**TestFlight status:** build 1.0 (4) (`CFBundleVersion=4`,
`MARKETING_VERSION` 1.0, bundle `index-Bkk8GfC4.js`) is uploaded and
`IN_BETA_TESTING` for both Askeo Internal and Askeo External groups; the user
confirmed the app looks good after updating. The original `exportArchive`
failure was an expired Xcode Apple ID session; it is now replaced by a durable
headless path: an Admin App Store Connect API key (Key ID `X4CVUC5G52`) stored
in LastPass (`Askeo/App Store Connect Hermes API`) with the `.p8` in
`~/.appstoreconnect/private_keys/`, driven by
`scripts/upload-testflight.sh`. A Developer-role key authenticated fine but
could not cloud-sign; Admin is required for cloud-managed distribution
certificates. `xcrun altool --generate-jwt` adds the build to the external
group and submits it for beta review.

**Next session:** MCP integration (deferred by the user; open questions in
`FEATURE-REQUESTS.md`). Fly secrets are backfilled into LastPass
(`Askeo/Fly ... Secrets`); `SECRETS-INVENTORY.md` is the names-only map of
every store. The retired Developer key `B9HJ58PBRZ` was revoked; Admin
`X4CVUC5G52` is the only key.

## Verification (2026-12-23)

- `cd backend && .venv/bin/python -m pytest tests -q` → **20 passed** (6
  pre-existing + 14 new).
- `cd frontend && npm run build` → exit 0 (932 kB bundle, size warning only).
- `py_compile backend/main.py` and `import main` → OK; `app.routes` shows 102
  unique `/api/` routes, no duplicates.
- Production: `DEBUG_SECRET` unset via `fly secrets unset`, machine env blanked,
  `/api/debug/recent-workouts` returns 404 with the leaked secret,
  `https://smartlift-api.fly.dev/healthz` returns `{"status":"ok"}`.
- Deployed 2026-12-24 via `scripts/deploy.py` (deploy commit `06e149d`):
  health OK, deploy smoke OK, debug route with the leaked secret → 401,
  Google login with a garbage token → 401, `/api/coach/override` unauthenticated
  → 401, evil-origin preflight not reflected, `capacitor://localhost` allowed,
  and exactly one `/api/coach/override` path in production OpenAPI.
- Commit checkpoints: `a1d4b44` (code + tests), `12b7e99` (docs/review),
  `06e149d` (deploy version info). Local and `origin/master` match.
- Item 3 batch: `542de3b` (progression-engine tests + deploy gates),
  `eef7de7` (docs), `ed09a40` (deploy), `1d1ae20` (CI build-info fix).
  `scripts/deploy.py` preflight passed (clean tree, pytest, npm build) and the
  deploy completed with health + smoke OK. GitHub Actions CI is green at HEAD
  (backend 23s, frontend 37s); the two earlier red runs were the
  missing-build-info discovery and are historical.
- Alembic batch: `7c99369` (migrations + entrypoint + requirements),
  `0d13c30` (deploy). Local `alembic upgrade head` on a temp SQLite DB created
  22 tables and `alembic_version=0001_baseline`; a second upgrade was a no-op.
  Deploy succeeded with the new entrypoint (health + smoke OK), which means
  `alembic upgrade head` ran successfully in production — `set -e` would have
  aborted startup otherwise. CI green on both commits. `fly ssh console` was
  unavailable (tunnel timeout), so `alembic current` could not be run directly
  against the production DB.
- Item 4 first batch: `58e3360` (state machine + authoritative picker),
  `93ed839` (deploy). 39 backend tests pass, frontend build exit 0, deploy
  health + smoke OK, CI green on both commits.
- Item 4 second batch: `3239533` (phase normalization), `73d5d06` (deploy).
  40 backend tests pass, frontend build exit 0, deploy health + smoke OK,
  `/api/version` shows `3239533`, CI green.
- Item 4 third batch: `7118da8` (1-10 effort bands, ADR-018),
  `13d438d` (deploy). 61 backend tests pass, frontend build exit 0, deploy
  health + smoke OK, `/api/version` shows `7118da8`, CI green on both commits.
- Item 4 fourth batch: `5717e2a` (transition matrix + dead-code removal),
  `8fd846e` (deploy). 67 backend tests pass, frontend build exit 0, deploy
  health + smoke OK, `/api/version` shows `5717e2a`, CI green on both commits.
- Item 4 fifth batch: `8afa2bb` (retire frontend rules.ts port),
  `48df881` (deploy). 67 backend tests pass, frontend build exit 0 (bundle
  shrank 932.37 -> 932.28 kB), deploy health + smoke OK, `/api/version` shows
  `8afa2bb`, CI green on both commits. Web bundle changed so the installed
  TestFlight build still carries the previous bundle, but the removed code was
  dead — no behavior change to test on device.
- Item 4 sixth batch: `337f7fe` (delete unreachable is_set_target branches),
  `f66796b` (deploy). 73 backend tests pass, frontend build exit 0, deploy
  health + smoke OK, `/api/version` shows `337f7fe`, CI green on both commits.
- Item 4 seventh batch: `1d28911` (prescription contract + 36-case baseline),
  `400ddfb` (deploy). 109 backend tests pass, frontend build exit 0, deploy
  health + smoke OK, `/api/version` shows `1d28911`, CI green on both commits.
- Item 4 eighth batch (item 4 complete): `9f36142` (retire second engine),
  `7bdf0d4` (deploy). 103 backend tests pass (6 obsolete endpoint tests
  removed), frontend build exit 0, deploy health + smoke OK,
  `/api/rules/next-prescription` returns 404 in production, `/api/version`
  shows `9f36142`, CI green on both commits.
- Item 5 first batch (backend contract): `230ab7b` (code + 5 new regression
  tests), `5491476` (deploy version info). 108 backend tests pass; Alembic
  `upgrade head` on a fresh SQLite DB created `is_warmup` and
  `alembic_version=0002_is_warmup`, second upgrade a no-op; frontend build
  exit 0, deploy health + smoke OK, `/api/version` shows `230ab7b`, CI green,
  tree clean, local == origin/master.
- Item 5 second batch (units contract + typed API): `3012bff` (code + 4 new
  frontend tests + CI/deploy gate wiring), `81492da` (deploy version info).
  108 backend tests pass, `npm run test:units` → 4 passed, `npm run build`
  exit 0, deploy health + smoke OK, `/api/version` shows `3012bff`, CI green
  on both commits, clean tree.
- Item 5 third batch (effects + popup): `1bab317`, `8688274` (deploy version
  info). 108 backend tests pass, 4 units tests pass, frontend build exit 0,
  deploy health + smoke OK, `/api/version` shows `1bab317`, CI green on both
  commits, clean tree, local == origin/master. Synced bundle
  `index-BjjZDs2a.js`.
- Item 6 batch 1 (bundled-AI removal): `c6c5369` (code + 5 keep-list tests),
  `6089b65` (docs), `9596db1` (startup-guard fix + stale root duplicates),
  `47f65c3` (deploy version info). 113 backend tests pass, 4 units tests pass,
  frontend build exit 0 (bundle 932.58 -> 917.31 kB), deploy health + smoke OK,
  `/api/version` shows `9596db1`, CI green, clean tree. Production checks:
  `/api/coach/chat`, `/api/coach/health`, `/api/ai-coach/conversations`,
  `/api/admin/coach-costs` all 404; keep-list routes present (401/405);
  `NOUS_API_KEY` removed from Fly secrets. **Incident:** the first deploy
  crash-looped because `_run_migrations()` still created `coach_usage_logs`
  after its model was deleted (`KeyError`); fixed by removing the guard and
  redeploying. No data loss, machine healthy after `9596db1`.
