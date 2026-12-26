import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const settings = readFileSync("src/pages/SettingsScreen.tsx", "utf8");
const screen = readFileSync("src/pages/ActiveWorkoutScreen.tsx", "utf8");
const config = readFileSync("src/config/questionnaire.ts", "utf8");
const backend = readFileSync("../backend/main.py", "utf8");

test("Settings has a workout-week start selector", () => {
  assert.match(settings, /Workout Week Starts/);
  assert.match(settings, /save\("workout_week_start", e\.target\.value\)/);
  assert.match(settings, /settings\["workout_week_start"\] \?\? "monday"/);
  for (const day of ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]) {
    assert.ok(settings.includes(`"${day}"`), `${day} missing from selector`);
  }
});

test("popup shows the scheduled phase-change date", () => {
  assert.match(screen, /phase_change_effective: data\.phase_change_effective \?\? null/);
  assert.match(screen, /advancementData\.phase_change_effective \? ` on \$\{advancementData\.phase_change_effective\}`/);
});

test("backend uses the configured week start everywhere", () => {
  assert.match(backend, /def week_start_day/);
  assert.match(backend, /def week_start_for/);
  assert.match(backend, /def next_week_start/);
  assert.match(backend, /def anchor_phase_at_first_workout/);
  assert.match(backend, /def apply_pending_phase_change/);
  assert.match(backend, /start_day = week_start_day\(db, user_id\)/);
  assert.match(backend, /anchor_phase_at_first_workout\(db, current_user\.id, s\.ended_at\)/);
  assert.match(backend, /is_last_week = anchored and weeks_met and pending_raw is None/);
  assert.match(backend, /reason="week_boundary"/);
});
