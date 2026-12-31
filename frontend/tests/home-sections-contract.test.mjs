import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const home = readFileSync("src/pages/HomeScreen.tsx", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));

test("ADR-067: Home has two labeled sections plus a global stats band", () => {
  assert.match(home, /Your training at a glance/);
  assert.match(home, /uppercase tracking-widest text-indigo-400">The Exodus/);
  assert.match(home, /uppercase tracking-widest text-indigo-400">Coach Progression/);
  assert.equal((home.match(/<section className="space-y-3">/g) || []).length, 2);
});

test("ADR-067: owner invitation copy is pinned verbatim", () => {
  assert.match(home, /Want to try Exodus\? A workout Program built and designed to combine your spiritual and physical fitness journey\./);
  assert.match(home, /Looking for something more Traditional\? Build your own workouts and let our digital Coach help you progress using various progression models\./);
  assert.doesNotMatch(home, /let our how digital Coach/);
  assert.match(home, /\{EXODUS_INVITE\}/);
  assert.match(home, /\{COACH_INVITE\}/);
});

test("ADR-067: participation is derived from live read-only data, not a profile flag", () => {
  assert.match(home, /api\.getBenchmarkWorkouts\(\)/);
  assert.match(home, /api\.getBenchmarkResults\(w\.id\)/);
  assert.match(home, /api\.getTemplatesAcrossAll\(\)/);
  assert.match(home, /no program flag/);
  assert.doesNotMatch(home, /program_flag|programFlag|setProgram\(|fitness_profile/);
});

test("ADR-067: global stats stay global and unscoped", () => {
  assert.match(home, /api\.getVolumeStats\(\)/);
  assert.match(home, /api\.getStreak\(\)/);
  assert.match(home, /api\.getCoachState\(\)/);
  assert.doesNotMatch(home, /volumeStats\?\.[a-z_]+.*benchmark_workout_id/);
});

test("ADR-067: Home sections are read-only", () => {
  const sections = home.slice(home.indexOf('<section className="space-y-3">'), home.lastIndexOf("</section>") + "</section>".length);
  assert.doesNotMatch(sections, /navigate\(/);
  assert.doesNotMatch(sections, /api\.(post|put|patch|delete|create|instantiate)/);
  assert.doesNotMatch(sections, /Start this workout|Log a result|Save result/);
});

test("home-sections contract gate is registered in npm test:units", () => {
  assert.match(pkg.scripts["test:units"], /tests\/home-sections-contract\.test\.mjs/);
});
