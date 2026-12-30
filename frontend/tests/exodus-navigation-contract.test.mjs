import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const home = readFileSync("src/pages/HomeScreen.tsx", "utf8");
const workouts = readFileSync("src/pages/WorkoutsScreen.tsx", "utf8");
const benchmark = readFileSync("src/pages/BenchmarkScreen.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const curatorHtml = readFileSync("../scripts/benchmark_curator.html", "utf8");

test("ADR-064: Home benchmark tile is removed", () => {
  assert.doesNotMatch(home, /onClick=\{\(\) => navigate\("benchmarks"\)\}/);
  assert.doesNotMatch(home, />Benchmarks</);
  assert.doesNotMatch(home, /\| "benchmarks"/);
});

test("ADR-064: The Exodus card sits at the top of the Workouts tab", () => {
  assert.match(workouts, /onOpenExodus\?: \(\) => void/);
  assert.match(workouts, /\{onOpenExodus && \(/);
  assert.match(workouts, />The Exodus</);
  assert.match(app, /onOpenExodus=\{\(\) => navigate\("benchmarks"\)\}/);
  // The card renders before loading / empty-state / group sections.
  assert.ok(workouts.indexOf("{onOpenExodus && (") < workouts.indexOf("{loading && ("));
});

test("ADR-064: the program screen is branded Daily Bread", () => {
  assert.match(benchmark, />The Exodus</);
  assert.match(benchmark, />Daily Bread</);
  assert.doesNotMatch(benchmark, />Benchmark Workouts</);
  // All workouts are still listed with the group filters.
  assert.match(benchmark, /\["all", "place", "name", "season"\]/);
  assert.match(benchmark, /visible\.map\(\(w\) =>/);
});

test("ADR-064 refinement: Daily Bread tiles show only the name and Rx standards", () => {
  assert.match(benchmark, /rx_standards\.split\(\/\\r\?\\n\/\)/);
  assert.match(benchmark, /text-indigo-400">•<\/span>/);
  assert.match(benchmark, /\{w\.rx_standards && \(/);
  assert.doesNotMatch(benchmark, /uppercase tracking-widest text-indigo-400">\{w\.group_type\}/);
  assert.doesNotMatch(benchmark, /\{w\.quarter &&/);
  assert.doesNotMatch(benchmark, /text-slate-500 mt-1 leading-relaxed">\{w\.rx_standards\}/);
});

test("ADR-066: Daily Bread tiles go straight to the Ready screen, no manual result logging", () => {
  assert.match(benchmark, /onClick=\{\(\) => void startWorkout\(w\)\}/);
  assert.match(benchmark, /api\.instantiateBenchmarkWorkout\(workout\.id\)/);
  assert.match(benchmark, /onStartWorkout\(tpl\.id\)/);
  assert.match(benchmark, /captured\s+automatically when you finish/);
  assert.doesNotMatch(benchmark, /Log a result|Save result|Retest history|createBenchmarkResult|loadResults/);
  assert.match(curatorHtml, /Daily Bread list/);
  assert.doesNotMatch(curatorHtml, /Retest history|Start this workout/);
});

test("ADR-065: Workouts tab is the personal lane only", () => {
  assert.match(workouts, /t\.benchmark_workout_id == null/);
  assert.match(workouts, /const personal = \(templatesRaw \|\| \[\]\)\.filter/);
  assert.match(workouts, /The Exodus lane only/);
});

test("ADR-064 refinement: curation preview matches the bulleted Rx tile", () => {
  assert.match(curatorHtml, /const rxBullets = rx\.split\(\/\\r\?\\n\/\)/);
  assert.match(curatorHtml, /• \$\{s\}<\/div>/);
  assert.match(curatorHtml, /\$\{rxBullets\}/);
});

test("ADR-064 refinement: workout type kicker at the top of each tile", () => {
  assert.match(benchmark, /function workoutTypeLabel\(w: BenchmarkWorkout\)/);
  assert.match(benchmark, /AMRAP \$\{Math\.round\(secs \/ 60\)\}m/);
  assert.match(benchmark, /return "Traditional Strength"/);
  assert.match(benchmark, /`For Rounds · \$\{rounds\}`/);
  assert.match(benchmark, /\{workoutTypeLabel\(w\)\}/);
  // Tile order: name, then type, then bulleted Rx.
  const iName = benchmark.indexOf('text-slate-100">{w.name}');
  const iType = benchmark.indexOf("{workoutTypeLabel(w)}");
  const iRx = benchmark.indexOf("rx_standards.split");
  assert.ok(iName >= 0 && iType > iName && iRx > iType, "tile must read name, type, Rx in that order");
  assert.match(curatorHtml, /const typeLabel = esc/);
  assert.match(curatorHtml, /style="margin-top:4px">\$\{typeLabel\}/);
  assert.doesNotMatch(curatorHtml, /\$\{group\}<\/div>/);
  const pv = curatorHtml.slice(curatorHtml.indexOf("const rxBullets"));
  assert.ok(pv.indexOf("${name}") < pv.indexOf("${typeLabel}") && pv.indexOf("${typeLabel}") < pv.indexOf("${rxBullets}"), "preview must read name, type, Rx in that order");
});
