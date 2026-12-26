import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const home = readFileSync("src/pages/HomeScreen.tsx", "utf8");
const api = readFileSync("src/api.ts", "utf8");
const types = readFileSync("src/types.ts", "utf8");
const backend = readFileSync("../backend/main.py", "utf8");

test("phase status has a typed read-only API helper", () => {
  assert.match(types, /export interface PhaseStatus/);
  for (const key of ["block_mode", "week_number", "min_weeks", "next_block",
                     "workout_week_start", "anchored", "is_last_week",
                     "pending_phase_change", "phase_change_effective",
                     "earliest_transition"]) {
    assert.ok(types.includes(key), `${key} missing from PhaseStatus`);
  }
  assert.match(api, /getPhaseStatus: \(\) => request<PhaseStatus>\("\/progression\/phase-status"\)/);
  assert.match(backend, /@app\.get\("\/api\/progression\/phase-status"/);
  assert.match(backend, /Read-only phase status/);
  assert.doesNotMatch(backend.slice(backend.indexOf("def phase_status"), backend.indexOf("def get_block_state")), /apply_pending_phase_change/);
});

test("Home phase tile calls the helper and shows phase, week and a date", () => {
  assert.match(home, /withRetry\(\(\) => api\.getPhaseStatus\(\)/);
  assert.match(home, /withRetry\(\(\) => api\.getProgressionTrack\(\)/);
  // ADR-026: the server decides whether phase vocabulary belongs on Home.
  assert.match(home, /setPhaseStatus\(track && track\.progression_enabled === false \? null : \(phase \?\? null\)\)/);
  assert.match(home, /phaseStatus\.progression_enabled !== false/);
  assert.match(home, /Current Phase/);
  assert.match(home, /Week \{phaseStatus\.week_number\} of \{phaseStatus\.min_weeks\}/);
  assert.match(home, /phaseStatus\.earliest_transition/);
  assert.match(home, /phaseStatus\.phase_change_effective/);
  assert.match(home, /Complete your first workout to start the phase clock/);
});
