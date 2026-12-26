import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const config = readFileSync("src/config/questionnaire.ts", "utf8");
const settings = readFileSync("src/pages/SettingsScreen.tsx", "utf8");
const screen = readFileSync("src/pages/QuestionnaireScreen.tsx", "utf8");

function keysFrom(text, marker, end) {
  const start = text.indexOf(marker);
  assert.ok(start >= 0, `${marker} must exist`);
  const block = text.slice(start, text.indexOf(end, start));
  return [...block.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
}

test("Quick Setup has five informative questions (incl. workout week start)", () => {
  const keys = [...config.matchAll(/key: "([a-z_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(keys, [
    "units_preference", "coach_progression", "gym_access",
    "workout_week_start", "start_foundation",
  ]);
  assert.match(config, /double progression at a lower intensity/);
  assert.match(config, /8 or harder/);
  assert.match(config, /effort around 4-6/);
});

test("equipment preset keys match SettingsScreen's checkbox keys", () => {
  const declared = keysFrom(config, "EQUIPMENT_CATEGORY_KEYS = [", "] as const;");
  const inSettings = [...settings.matchAll(/\{ key: "([a-z_]+)"/g)].map((m) => m[1]);
  assert.equal(declared.length, 17);
  for (const key of declared) {
    assert.ok(inSettings.includes(key), `${key} is missing from SettingsScreen`);
  }
  const presets = keysFrom(config, "EQUIPMENT_PRESETS: Record<string, string[]> = {", "\n};");
  for (const key of presets.filter((k) => declared.includes(k))) {
    assert.ok(inSettings.includes(key), `preset key ${key} is not a real category`);
  }
  assert.ok(config.includes("bodyweight_only:"));
  assert.ok(config.includes("home_gym:"));
  assert.ok(config.includes("full_gym:"));
});

test("Quick Setup writes real settings and a durable server-side gate", () => {
  assert.match(screen, /api\.setSetting\("survey_state", "done"\)/);
  assert.match(screen, /api\.setSetting\("survey_state", "skipped"\)/);
  assert.match(screen, /api\.setSetting\("units_preference", units\)/);
  assert.match(screen, /api\.setSetting\("coach_progression", coachProgression\)/);
  assert.match(screen, /api\.setSetting\("equipment_enabled"/);
  assert.match(screen, /api\.setSetting\("workout_week_start", workoutWeekStart\)/);
  assert.match(screen, /api\.post\("\/progression\/block-state"/);
  assert.doesNotMatch(screen, /\/api\/api\//);
  assert.doesNotMatch(screen, /askeo_questionnaire_done/);
});
