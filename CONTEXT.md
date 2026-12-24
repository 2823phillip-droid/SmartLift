# Active Context
last_updated: 2026-12-24

Purpose: the live task and next actions for the current session. Rewrite this file when the task changes; if the Current Task below does not match what you are doing right now, the latest user message wins.

Updated when work in progress changes.

## Current Task
Code review remediation of the Askeo Fitness codebase (findings in `CODE-REVIEW.md`). The implementation gate from the TestFlight build was lifted on 2026-12-24; work proceeds in commit → push → deploy → verify batches. **Items 1-4 of the ordered fix plan are complete and deployed.** Session ended for the night; next session picks up at item 5.

## Completed (2026-12-24)
- Four independent reviews (progression engine, FastAPI layer, frontend, engineering posture) written up in `CODE-REVIEW.md` with an ordered 6-item fix plan and per-batch verification notes.
- **Item 1-2 (security):** removed the committed `DEBUG_SECRET` from `fly.toml`, unset the Fly secret, blanked the production machine env (debug route now 401/404 with the leaked secret); Google login verifies `aud`/`iss`/`email_verified` and handles tokeninfo failures; deleted the shadowed duplicate `/api/coach/override` stub; enforced ownership on set-log/coach-message/AI-adjustment writes and exercise-name reads; `/api/exercise-library/sync` admin-only; global workout-library rows visible and imports user-scoped; explicit `ALLOWED_ORIGINS` CORS allowlist; no password material in login logs; `_verify_password` handles empty OAuth hashes.
- **Item 3 (safety net):** declared pytest in `backend/requirements-dev.txt`; added `test_security_fixes.py` (14 tests) and `test_progression_engine.py`; `scripts/deploy.py` now refuses a dirty tree, runs pytest + `npm run build`, fails on commit errors and verifies TLS; `.github/workflows/ci.yml` runs backend tests + frontend build on push/PR (CI green at HEAD); `_run_migrations()` fails loudly; adopted Alembic (`alembic.ini`, `migrations/env.py`, `0001_baseline.py`, `backend/entrypoint.sh` runs `alembic upgrade head` before gunicorn).
- **Item 4 (progression):** eight batches — deload cycles back to hypertrophy; `strength_peak` → StrengthCModel, `deload` → MaintenanceModel; MaintenanceModel uses recent weight; `is_block_complete` guards None and mirrors phase thresholds; auto-advance persists `block_mode`; `confirm_advancement` writes `start_date`; session-targets no longer overrides the picker with `FOUNDATION_PARAMS`; `normalize_phase` is the single phase-normalization source; 1-10 effort bands (ADR-018, `backend/effort.py`); completed `PHASE_TRANSITION_MULTIPLIERS` with no double-deload; removed orphaned models/imports/duplicate endpoints and the unreachable `is_set_target` branches; retired the dead 982-line `frontend/src/rules.ts` port; `_model_prescription()` is the single 14-key contract with a 36-case exact-output baseline test; retired `/api/rules/next-prescription` and `/api/rules/algorithm-state` (transition-history screen now fed by auto-advance `ProgressionTransition` rows).
- ADR-016/017 (retire in-app AI tab / all LLM-backed features in favor of MCP) and ADR-018 (1-10 effort bands) recorded in `memory/decisions.md`. Meal-planner backlog mirrors the MCP direction.
- Every batch was committed, pushed, deployed via `scripts/deploy.py`, and verified: **103 backend tests pass**, frontend build exit 0, deploy health + smoke OK, CI green, local == origin/master, working tree clean.
- Production `/api/version` shows `9f36142`; `/api/rules/next-prescription` returns 404; `/api/debug/recent-workouts` is closed. No new TestFlight build was uploaded — all changes so far were backend/tooling or dead-code removal, and the user confirmed login and general app behavior are fine.

## Next Actions
- **Item 5** of `CODE-REVIEW.md`: fix frontend units with one conversion contract, typed API responses, `is_warmup`, `sets_target`/`rest_seconds`, effect deps, and the unreachable block-advancement popup. This is frontend work — it will need a fresh TestFlight archive/upload (keep `MARKETING_VERSION` 1.0, bump only `CURRENT_PROJECT_VERSION`) for on-device testing.
- Then **item 6**: ADR-016/ADR-017 AI removal (AI Trainer tab, LLM endpoints, models/secrets) and the MCP integration.
- For the next update, keep `MARKETING_VERSION` at 1.0 and bump only `CURRENT_PROJECT_VERSION`; subsequent builds of this version skip Beta App Review.
- Address any bugs found in device testing.

## Notes
- Knowledge hierarchy documented in `memory-index.md`; always read it before starting work.
- All domain-specific lessons are in `memory/<topic>.md`.
- Never fall back to local backend; production is `https://askeo.fit/api`.
- Health endpoint is `/healthz` (NOT `/api/healthz`).
- Everything runs locally on the Mac Studio now.
- `fly ssh console` was unavailable (tunnel timeout) during this session; production schema state is inferred from the successful `alembic upgrade head` in the entrypoint plus health/smoke checks.
