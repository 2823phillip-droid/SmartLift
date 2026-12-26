import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const home = readFileSync("src/pages/HomeScreen.tsx", "utf8");
const api = readFileSync("src/api.ts", "utf8");
const types = readFileSync("src/types.ts", "utf8");

test("volume stats type matches the backend endpoint", () => {
  assert.match(types, /export interface VolumeStats/);
  for (const key of ["this_week", "previous_week", "average_weekly", "total"]) {
    assert.match(types, new RegExp(`${key}: number`));
  }
  assert.match(api, /getVolumeStats: \(\) => request<VolumeStats>\("\/stats\/volume"\)/);
  assert.match(api, /export type \{[\s\S]*VolumeStats/);
});

test("Home tile calls the helper and renders all four values", () => {
  assert.match(home, /withRetry\(\(\) => api\.getVolumeStats\(\)/);
  assert.match(home, /setVolumeStats\(volume \?\? null\)/);
  assert.match(home, /"This week", volumeStats\?\.this_week/);
  assert.match(home, /"Previous week", volumeStats\?\.previous_week/);
  assert.match(home, /"Average week", volumeStats\?\.average_weekly/);
  assert.match(home, /"Total", volumeStats\?\.total/);
});

test("volume is converted once at the display boundary, not shown as a weight", () => {
  assert.match(home, /function formatVolume\(valueLbsReps: number, units: UnitsPreference\)/);
  assert.match(home, /const value = toDisplayWeight\(valueLbsReps, units\)/);
  assert.match(home, /units === "metric" \? "kg·reps" : "lbs·reps"/);
  assert.match(home, /All-time volume/);
  assert.doesNotMatch(home, /formatWeight\(totalVolume/);
});
