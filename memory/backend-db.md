# Backend DB: Fly.io + SQLite + SQLAlchemy

last_updated: 2026-12-14
created: 2026-07-31
tags: [backend, database, fly, sqlite, sqlalchemy]
related: Askeo.md, debugging.md

## Production database

- **Production:** SQLite at `/app/workout.db` in the Fly.io container
- The `backend/workout.db` (10.3MB, 1384 exercises) is copied to `/app/workout.db` by the Dockerfile
- No PostgreSQL - the app uses SQLite via `DATABASE_URL=sqlite:///./workout.db`
- The `[[mounts]]` in fly.toml is for `exercisedb_gifs` only (GIF files), not the database

## Local database

- **Local dev:** SQLite at `workout.db` (repo root)
- Default: empty (0 bytes) - not the productive database
- To use the productive DB locally: `cp backend/workout.db workout.db` or set `DATABASE_URL=sqlite:///./backend/workout.db`
- **Never use `workout.db` at repo root for production data** - it's a dev copy

## Database files

| File | Size | Purpose |
|------|------|---------|
| `backend/workout.db` | ~10.3MB | **Production database** - contains all exercises, users, workouts |
| `workout.db` (repo root) | 0 bytes | Empty dev copy - do not use for production data |
| `backend/exercise_v2.db` | ~10MB | Older copy (1359 exercises), not currently used |
| `backend/exercisedb_data.json` | 13MB | ExerciseDB source file (read-only, do not modify) |

## Schema changes

- Schema changes require updating `backend/workout.db` locally, then redeploying
- The Dockerfile copies `backend/` to `/app/`, so updated `backend/workout.db` gets deployed
- No separate migration system - direct SQL updates + redeploy
- `measurement_type` column: added via migration, values: `weight_reps | inverted_weight_reps | time_reps | reps_only | distance`

## Sync endpoint

- `POST /api/exercise-library/sync` re-seeds from `backend/exercisedb_data.json`
- Sets `measurement_type='distance'` for cardio exercises (run, walk, bike, etc.)
- Only affects new syncs - doesn't retroactively fix existing entries

## Change log

- 2026-12-14 — Updated from Postgres to SQLite (actual production setup)
- 2026-07-31 — Created from production DB column missing investigation
