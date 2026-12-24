# Active Context
last_updated: 2026-12-24

Purpose: the live task and next actions for the current session. Rewrite this file when the task changes; if the Current Task below does not match what you are doing right now, the latest user message wins.

Updated when work in progress changes.

## Current Task
Code review remediation of the Askeo Fitness codebase (findings in `CODE-REVIEW.md`). Work proceeds in commit → push → deploy → verify batches. **Items 1-5 are complete; item 6 batch 1 (ADR-016/017 AI removal) shipped as TestFlight build 1.0 (4) and was confirmed good on device by the user (2026-12-24); MCP integration is deferred.** Bundle `index-Bkk8GfC4.js`, 917.31 kB, IN_BETA_TESTING for both groups. Backend at `9596db1`.

## Completed (2026-12-24)
- Four independent reviews (progression engine, FastAPI layer, frontend, engineering posture) written up in `CODE-REVIEW.md` with an ordered 6-item fix plan and per-batch verification notes.
- **Item 1-2 (security):** removed the committed `DEBUG_SECRET` from `fly.toml`, unset the Fly secret, blanked the production machine env; Google login verifies `aud`/`iss`/`email_verified`; deleted the shadowed duplicate `/api/coach/override` stub; enforced ownership on writes and per-user filters on reads; `/api/exercise-library/sync` admin-only; explicit `ALLOWED_ORIGINS` CORS allowlist; no password material in login logs.
- **Item 3 (safety net):** pytest declared, `test_security_fixes.py` + progression-engine tests; `scripts/deploy.py` refuses a dirty tree, runs pytest + `npm run build`, fails on commit errors and verifies TLS; GitHub Actions CI; `_run_migrations()` fails loudly; Alembic baseline + `alembic upgrade head` in the entrypoint.
- **Item 4 (progression):** eight batches — deload cycles back to hypertrophy; `strength_peak` → StrengthCModel, `deload` → MaintenanceModel; `normalize_phase` single source; 1-10 effort bands (ADR-018, `backend/effort.py`); picker authoritative; retired the dead frontend `rules.ts` port, `_model_prescription()` single 14-key contract with a 36-case baseline, and the second-engine endpoints.
- **Item 5 (frontend contract, three batches):**
  - Backend: `SetLog.is_warmup` persisted (Alembic `0002_is_warmup` + SQLite guard) and echoed by all set-log schemas; warmups excluded from every progression/load/history query; `SessionTargetResponse` returns real `sets_target`/`rest_seconds` (template override → global setting → 90).
  - Frontend: `utils/units.ts` is the single conversion contract (canonical lbs + meters at rest; display lbs/kg and miles/meters only at the boundary). Fixed the TemplateEditor metric load/save shrink, all `ActiveWorkoutScreen` `next_weight` double conversions, inline set editing in `SortableExerciseCard`/`HistoryScreen`, AMRAP round distance in `PostWorkoutScreen`, and `formatDistance`/placeholders. `api.ts` `request<T>` is generic and re-exports canonical `types.ts` shapes; `getSessionTargets` returns `SessionTarget[]`.
  - Effects + popup: deps now list only values read (with `useCallback` for draft helpers), AMRAP effects include `isAmrap`/`timerStarted`; `endWorkout` awaits `checkAdvancement()` before `onEnd()` and defers navigation until the popup is confirmed/skipped, so it is reachable.
  - New test gate: `npm run test:units` (4 tests) wired into CI and deploy preflight.
- ADR-016/017 (retire in-app AI tab / LLM-backed features in favor of MCP) implemented and shipped in TestFlight build 1.0 (4); MCP integration is the deferred follow-on. ADR-018 (1-10 effort bands) recorded in `memory/decisions.md`.
- **Verification at HEAD:** 113 backend tests pass, 4 frontend units tests pass, frontend build exit 0, deploy health + smoke OK, `/api/version` shows `9596db1`, CI green, tree clean, local == origin/master. Deploy version-info commit `47f65c3`; synced web bundle `index-Bkk8GfC4.js`.

## Next Actions
- **On-device check (done):** build 1.0 (4) confirmed good by the user after updating.
- MCP integration (deferred by the user; open questions in FEATURE-REQUESTS.md).
- Fly secrets are backfilled into LastPass (`Askeo/Fly ... Secrets`) with a names-only inventory in `SECRETS-INVENTORY.md`. Admin ASC key `X4CVUC5G52` is the only active key; retired Developer key `B9HJ58PBRZ` revoked. `trading-bot/.env` purged from local history and the Alpaca paper key regenerated, stored in LastPass `Alpaca/Alpaca API key`, and verified HTTP 200.
- **TestFlight:** build 1.0 (4) uploaded and `IN_BETA_TESTING` for internal and external groups; user confirmed good on device. Durable headless path now in place: Admin ASC API key `X4CVUC5G52` (Issuer `5f1aef38-a400-40a9-9e00-9e8991468e33`), `.p8` in `~/.appstoreconnect/private_keys/`, identifiers + attachment in LastPass note `Askeo/App Store Connect Hermes API`, automation in `scripts/upload-testflight.sh`.
- Address any bugs found in device testing.

## Notes
- Knowledge hierarchy documented in `memory-index.md`; always read it before starting work.
- All domain-specific lessons are in `memory/<topic>.md`.
- Never fall back to local backend; production is `https://askeo.fit/api`.
- Health endpoint is `/healthz` (NOT `/api/healthz`).
- Everything runs locally on the Mac Studio now.
- `fly ssh console` was unavailable (tunnel timeout) during this session; production schema state is inferred from the successful `alembic upgrade head` in the entrypoint plus health/smoke checks.
