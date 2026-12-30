import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const models = readFileSync("../backend/models.py", "utf8");
const main = readFileSync("../backend/main.py", "utf8");
const migration = readFileSync("../backend/migrations/versions/0003_benchmark_taxonomy.py", "utf8");
const api = readFileSync("src/api.ts", "utf8");
const types = readFileSync("src/types.ts", "utf8");
const screen = readFileSync("src/pages/BenchmarkScreen.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");

test("ADR-027/028: canonical definitions are a global table, not templates", () => {
  assert.match(models, /class BenchmarkWorkout\(Base\)/);
  assert.match(models, /__tablename__ = "benchmark_workouts"/);
  assert.match(models, /group_type = Column\(String/);
  assert.match(models, /quarter = Column\(String/);
  assert.match(models, /benchmark_workout_id = Column\(Integer/);
  assert.match(main, /@app\.get\("\/api\/benchmark-workouts"/);
  assert.match(main, /current_user\.role != UserRole\.admin/);
  assert.match(main, /BENCHMARK_GROUP_TYPES = \("place", "name", "season"\)/);
});

test("schema change has both an Alembic revision and the SQLite guard", () => {
  assert.match(migration, /revision: str = "0003_benchmark_taxonomy"/);
  assert.match(migration, /down_revision: Union\[str, None\] = "0002_is_warmup"/);
  assert.match(migration, /op\.create_table\(\s*"benchmark_workouts"/);
  assert.match(migration, /op\.create_table\(\s*"benchmark_results"/);
  assert.match(main, /ALTER TABLE workout_templates ADD COLUMN benchmark_workout_id INTEGER/);
});

test("ADR-029: results bind to a definition and deltas never cross scaling", () => {
  assert.match(models, /class BenchmarkResult\(Base\)/);
  assert.match(models, /scaling = Column\(String, nullable=False, default="rx"\)/);
  assert.match(main, /def _benchmark_scaling_options/);
  assert.match(main, /Unknown scaling option for this workout/);
  assert.match(main, /Deltas NEVER cross scaling options/);
  assert.match(main, /previous\[row\.scaling\] = row/);
  assert.match(main, /item\.model_copy\(update=\{"delta": row\.score_value - prev\.score_value\}\)/);
});

test("frontend has typed helpers and a reachable benchmark screen", () => {
  assert.match(types, /export interface BenchmarkWorkout/);
  assert.match(types, /export interface BenchmarkResult/);
  assert.match(api, /getBenchmarkWorkouts:/);
  assert.match(api, /getBenchmarkResults:/);
  assert.match(api, /createBenchmarkResult:/);
  assert.match(screen, /getBenchmarkWorkouts\(\)/);
  // ADR-066: no manual result-logging UI; POST .../results stays an admin path.
  assert.doesNotMatch(screen, /formatDelta|Log a result|Save result/);
  assert.match(screen, /No workouts yet/);
  assert.match(app, /view === "benchmarks"/);
});

test("content curation is explicitly a separate session, not seeded by code", () => {
  assert.match(screen, /curated by the owner in a separate workout-building session/);
  assert.doesNotMatch(main, /INSERT INTO benchmark_workouts/);
});
