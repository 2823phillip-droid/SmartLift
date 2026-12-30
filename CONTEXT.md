# Active Context
last_updated: 2026-12-29

Purpose: the live task and next actions for the current session. Rewrite this file when the task changes; if the Current Task below does not match what you are doing right now, the latest user message wins.

## Current Task
**Design + foundation checkpoint 2026-12-29; user done for the night, picking up tomorrow to build a few workouts.**

The doc set is standardized and current (ADR-033..052 in
`memory/decisions.md`, canonical backlog in `FEATURE-REQUESTS.md`, ordered plan
in `TODO.md`, release picture in `docs/release-day-vision.md`). Stale artifacts
live in `docs/archive/legacy/`. No code work is in flight.

**Built and deployed 2026-12-29:** the program-side foundation slice
(`significance`, per-attempt conditions/atmosphere/tags, volume scoring for
Places, `type=strength` instantiation with fixed prescriptions, entitlement
seam), the ADR-032 HIIT pre/post summary modules routed by template track, and
the ADR-049/052 4-key `focus_weights` tag system with server validation,
curation-form inputs and an advisory 30/30/30/10 coverage display, plus the
ADR-053 verse/passage + commentary split, the 12-format definitions reference
and the live three-view App preview on the curation page, plus the 4-class
exercise filters, the distance-only movement fix and ADR-054. Full
`scripts/deploy.py` pipeline completed: `/api/version` = `5018187`
(2026-12-30T02:02:55Z), health/smoke OK, production Postgres confirmed with
significance/commentary/focus_weights/conditions/atmosphere/tags + the new
`auth_tokens` session table and **1 curated workout (John)**, `/openapi.json`
exposing `commentary` and `focus_class`. Local iOS `public/` synced with the
latest `index-*.js` bundle by the deploy pipeline (gitignored, not shipped).

**TestFlight:** build 1.0 (22) shipped 2026-12-30 with the canonical-meters
fix — `Askeo-1.0-22.xcarchive`, `index-BO0_Bg8k.js`, ASC
`bc3b7921-b6c0-4fc1-a02f-84322e9dc395`, internal + external
`IN_BETA_TESTING`, beta review `APPROVED`, `autoNotifyEnabled=true`.
On-device test pending. Build 1.0 (21) carried the always-visible weight
field, 1.0 (20) the ADR-055 volume score, 1.0 (19) GIF tiles + phase-prompt
fix, 1.0 (18) Rx standards + Start Warmup, 1.0 (17) the auth fix, 1.0 (16)
(`index-mhZcs7iw.js`) the ADR-030 instantiation path.

**Gates verified:** 197 backend tests, 53 frontend tests, `tsc --noEmit` clean,
`npm run build` OK, Alembic head `0007_auth_tokens`. `/api/version` =
`5018187` (2026-12-30T02:02:55Z). Production catalogue has **1 curated
workout: John** (id 1). Git clean, local == origin/master.

## Next Actions
- **Current design discussion (2026-12-31, design settled):** the
  owner-only curation form expresses a **traditional strength template for a
  Place**. ADR-056 settled option A (fixed standard/no phase engine stays,
  curated Ready/Result surfaces move onto the strength path, template-editor
  authoring rejected); ADR-057 settled deriving it from `group_type="place"`
  with a per-set weight/reps grid mirroring `TemplateEditorScreen`, effort /
  form quality / rest coming free from the traditional execution path, no
  migration. "This program" is scoped to `scripts/benchmark_curator.html` at
  localhost:8787. Canonical backlog entry in `FEATURE-REQUESTS.md` →
  "Strength template for a Place". **Hold:** implementation is not authorized —
  final lettered question is the size of the first deployable slice.
- **Settled (2026-12-30, ADR-055):** the scoring hold is lifted. Volume score
  with required weight (0 = bodyweight, 1 lb nominal) is implemented; the
  version-isolation shape is option A (separate curated rows, same
  verse/commentary, different exercises, per-version history, profile flag
  selects which version — flag and version-aware selection are a later build).
  Owner will curate the John body-weight and geriatric versions.
- **Next (user-owned):** curate the next workouts in the local
  owner-only curation form (`http://localhost:8787`, started with
  `python3 scripts/benchmark_curator.py 8787`). The form has four focus
  percentage inputs (upper/lower/cardio/core, sum 100), a Focus coverage
  card showing the running ratio vs 30/30/30/10, and a live **App preview**
  with three views (Benchmarks list, Ready / pre-workout, Result entry) that
  renders what has been typed as it will appear in the app. The Verse / passage
  and Commentary textareas (ADR-053) show up as two blocks on the Ready view.
  Insert workouts one at a time
  as they are ready — insertion is an admin data write, not an app build.
  Hermes can insert content sent over Slack. Do NOT curate the placeholder
  "John AMRAP exercise 1/2/3" simulation rows into production.
- **Open decisions:** John's `focus_weights` are `5/70/20/5` and its Rx
  standards end with `Farmers Walk 15m` (both corrected with a production
  backup). ADR-055 closed ADR-054's Places/ADR-040 volume-score tension (one
  volume rule for all program workouts). Still open: the clarification that
  `focus_weights.cardio` includes HIIT-format conditioning (not just
  cardio-classed exercises) is not yet recorded as an ADR. Auto-deriving
  focus weights from movement classes is rejected (it zeroes cardio for
  Names).
- **Before on-device testing:** install TestFlight build 1.0 (22) — already
  shipped (see Current Task) — then do Product → Clean Build Folder (Shift+Cmd+K)
  and Run in Xcode if testing a local build.
- **Deferred by ADR-052:** the deterministic rotation algorithm, weekly
  coverage threshold (~10% tolerance) and ADR-050's suspended ≥100 rule — build
  with step 9 when the pool is larger.
- **Still unbuilt:** ADR-031 skill session; two-track plan steps 4-6, 8, 9;
  exercise-library gaps noted in `docs/hiit-exercise-audit.md`.
- Rotation context that still stands (ADR-038): 3 benchmark workouts + skill
  day per week, 2:1 Name/Place emphasis alternating, same rotation for all
  users, `quarter` for Season midterms.

## Standing Notes
- Knowledge hierarchy is in `memory-index.md`; read it before starting work.
- History lives in `memory/changelog.md` (chronological table, newest rows at
  the bottom) and `memory/session-log.md`; this file is current-state only.
- Never fall back to a local backend; production is `https://askeo.fit/api`.
- Health endpoint is `/healthz` (NOT `/api/healthz`).
- `fly ssh console` works for read-only production DB queries; use it to verify
  schema/columns rather than inferring from health checks.
- `scripts/deploy.py` owns the full pipeline (clean tree, pytest, frontend
  units/build, ORM validation, fly deploy, health + smoke, npm build, cap sync).
  Cap sync runs with Node 22 on PATH; the npm gates stay on Node 20.
- After a JS bundle change the user does Product → Clean Build Folder
  (Shift+Cmd+K) then Run in Xcode. The local `public/` sync is not a shipped
  build.
