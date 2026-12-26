import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const screen = readFileSync("src/pages/ActiveWorkoutScreen.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const backend = readFileSync("../backend/main.py", "utf8");
const progression = readFileSync("../backend/progression.py", "utf8");

test("phase prompt shows both coaching messages and all user choices", () => {
  assert.match(screen, /advancementData\.load_met \? "Phase Complete" : "Phase Check-in"/);
  assert.match(screen, /Yes — start/);
  assert.match(screen, /\+1 week/);
  assert.match(screen, /\+2 weeks/);
  assert.match(screen, /Start Foundation over again/);
  assert.match(screen, /Not Now/);
  assert.match(screen, /weekly_volume/);
  assert.match(screen, /toDisplayWeight\(advancementData\.weekly_volume, getUnitsPreference\(\)\)/);
  assert.match(screen, /getUnitsPreference\(\) === "metric" \? "kg" : "lbs"/);
});

test("popup choices call the confirm action parameter", () => {
  assert.match(screen, /confirmAdvancement\("advance"\)/);
  assert.match(screen, /confirmAdvancement\("extend_1"\)/);
  assert.match(screen, /confirmAdvancement\("extend_2"\)/);
  assert.match(screen, /confirmAdvancement\("restart"\)/);
  assert.match(screen, /load_met: Boolean\(data\.load_met\)/);
});

test("Take Survey is hidden once the survey state exists", () => {
  assert.match(app, /onTakeSurvey=\{surveyState \? undefined :/);
  assert.match(app, /setSurveyState\("done"\)/);
  assert.match(app, /setSurveyState\("skipped"\)/);
});

test("backend derives weeks and never silently changes phase", () => {
  assert.match(progression, /def weeks_in_phase/);
  assert.match(backend, /weeks_in_phase\(block_state\.start_date\)/);
  assert.match(backend, /def volume_stats/);
  assert.match(backend, /\/api\/stats\/volume/);
  assert.match(backend, /is_last_week = anchored and weeks_met and pending_raw is None/);
  assert.match(backend, /reason="week_boundary"/);
  assert.doesNotMatch(backend, /\[CALCULATE\] Auto-advanced/);
});
