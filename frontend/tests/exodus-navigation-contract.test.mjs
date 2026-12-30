import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const home = readFileSync("src/pages/HomeScreen.tsx", "utf8");
const workouts = readFileSync("src/pages/WorkoutsScreen.tsx", "utf8");
const benchmark = readFileSync("src/pages/BenchmarkScreen.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");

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
  assert.match(benchmark, /\{w\.rx_standards && <div className="text-\[11px\] text-slate-500 mt-1 leading-relaxed">\{w\.rx_standards\}<\/div>\}/);
  assert.doesNotMatch(benchmark, /uppercase tracking-widest text-indigo-400">\{w\.group_type\}/);
  assert.doesNotMatch(benchmark, /\{w\.quarter &&/);
});
