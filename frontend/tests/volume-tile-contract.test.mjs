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

test("stats row has two tiles; the standalone all-time volume tile is gone", () => {
  assert.match(home, /grid-cols-2 gap-3/);
  assert.doesNotMatch(home, /All-time volume/);
  assert.doesNotMatch(home, /api\.getTotalVolume/);
  assert.doesNotMatch(api, /getTotalVolume/);
  assert.doesNotMatch(home, /setTotalVolume/);
});

test("volume is converted once at the display boundary with a plain weight label", () => {
  assert.match(home, /function formatVolume\(valueLbsReps: number, units: UnitsPreference\)/);
  assert.match(home, /const value = toDisplayWeight\(valueLbsReps, units\)/);
  assert.match(home, /units === "metric" \? "kg" : "lbs"/);
  assert.doesNotMatch(home, /"lbs·reps"/);
  assert.doesNotMatch(home, /formatWeight\(totalVolume/);
});
