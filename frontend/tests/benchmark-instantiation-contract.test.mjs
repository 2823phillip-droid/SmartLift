import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const main = readFileSync("../backend/main.py", "utf8");
const api = readFileSync("src/api.ts", "utf8");
const types = readFileSync("src/types.ts", "utf8");
const screen = readFileSync("src/pages/BenchmarkScreen.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const post = readFileSync("src/pages/PostWorkoutScreen.tsx", "utf8");

test("ADR-030: definitions instantiate into doable per-user templates", () => {
  assert.match(main, /@app\.post\("\/api\/benchmark-workouts\/\{workout_id\}\/instantiate"/);
  assert.match(main, /def instantiate_benchmark_workout/);
  assert.match(main, /RoutineType\.hiit/);
  // ADR-037/041: Places are traditional strength benchmarks with fixed prescriptions.
  assert.match(main, /type=RoutineType\.strength if is_place else RoutineType\.hiit/);
  assert.match(main, /benchmark_workout_id=workout_id/);
  assert.match(main, /ExerciseEntry\(/);
  assert.match(main, /def _benchmark_definition/);
  assert.match(main, /Idempotent per user/);
});

test("instantiation resolves real library exercises, never invents them", () => {
  assert.match(main, /No exercise library match for movement/);
  assert.match(main, /func\.lower\(ExerciseLibrary\.name\)/);
  assert.match(main, /Benchmark definition has no movements/);
  assert.match(main, /_next_unique_template_name/);
  assert.doesNotMatch(main, /INSERT INTO benchmark_workouts/);
});

test("completed sessions bind a result with the chosen scaling (ADR-029/030)", () => {
  assert.match(main, /class SessionAmrapResultUpdate/);
  assert.match(main, /scaling: str = "rx"/);
  assert.match(main, /def _score_from_amrap_result/);
  assert.match(main, /Auto-logged from session/);
  assert.match(main, /BenchmarkResult\.session_id == s\.id/);
  assert.match(main, /Unknown scaling option for this workout/);
});

test("frontend wires the start-workout path and result capture", () => {
  assert.match(types, /benchmark_workout_id\?: number \| null/);
  assert.match(api, /instantiateBenchmarkWorkout:/);
  assert.match(api, /scaling\?: string/);
  // ADR-066: the tile starts the workout directly; results are auto-bound.
  assert.match(screen, /onClick=\{\(\) => void startWorkout\(w\)\}/);
  assert.match(screen, /instantiateBenchmarkWorkout\(workout\.id\)/);
  assert.doesNotMatch(screen, /Start this workout|Log a result/);
  assert.match(app, /onStartWorkout=\{\(tplId\)/);
  assert.match(app, /navigate\("pre_workout"\)/);
  assert.match(post, /Benchmark scaling/);
  assert.match(post, /scaling: benchmarkScaling/);
});
