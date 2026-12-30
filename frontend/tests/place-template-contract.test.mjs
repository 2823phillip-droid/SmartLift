import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const main = readFileSync("../backend/main.py", "utf8");
const curatorPy = readFileSync("../scripts/benchmark_curator.py", "utf8");
const curatorHtml = readFileSync("../scripts/benchmark_curator.html", "utf8");
const pre = readFileSync("src/pages/PreWorkoutScreen.tsx", "utf8");

test("ADR-057: Places instantiate as traditional per-set strength templates", () => {
  assert.match(main, /raw_sets = movement\.get\("sets"\)/);
  assert.match(main, /isinstance\(raw_sets, list\) and raw_sets/);
  assert.match(main, /Invalid set in Place definition/);
  assert.match(main, /set_count = len\(per_set\)/);
  assert.match(main, /rest_seconds = 0/);
  assert.match(main, /rest_seconds=rest_seconds/);
});

test("ADR-057/058: the curation form derives a traditional template from group_type", () => {
  assert.match(curatorPy, /is_place = group_type == "place"/);
  assert.match(curatorPy, /if not is_place and hiit_format not in HIIT_FORMATS/);
  assert.match(curatorPy, /"hiit_format": None if is_place else hiit_format/);
  assert.match(curatorPy, /add at least one set/);
  assert.match(curatorHtml, /const isPlace = \(\) => \$\("group_type"\)\.value === "place"/);
  assert.match(curatorHtml, /function syncGroupType\(\)/);
  assert.match(curatorHtml, /Traditional strength template/);
  assert.match(curatorHtml, /\+ Add Set/);
  assert.match(curatorHtml, /weight and reps are the only/);
  assert.match(curatorHtml, /Traditional Strength ·/);
  assert.match(curatorHtml, /Built · Places/);
});

test("ADR-058: Places are not time based; the benchmark is weight and reps", () => {
  assert.match(curatorHtml, /no rest timer or time cap \(ADR-058\)/);
  assert.match(curatorHtml, /users take as much rest as they need/);
  assert.match(curatorPy, /"time_limit_seconds": int\(time_limit \* 60\) if \(not is_place/);
  assert.match(curatorPy, /"round_count": int\(round_count\) if \(not is_place/);
  assert.match(main, /Places are not time based/);
});

test("ADR-058: the Place pre-workout summary shows the last-time picture", () => {
  assert.match(pre, /const formQualityLabel/);
  assert.match(pre, /formQuality: string \| null/);
  assert.match(pre, /isPlace: boolean/);
  assert.match(pre, /getBenchmarkResults\(tpl\.benchmark_workout_id\)/);
  assert.match(pre, /Last time — full picture/);
  assert.match(pre, /Notes from last time/);
  assert.match(pre, /preMood: last\.pre_workout_mood/);
  assert.match(pre, /postNotes: last\.post_workout_notes/);
  assert.match(pre, /recap\.preTags/);
  assert.match(pre, /!recap\.isPlace && recap\.duration/);
  assert.match(pre, /volume \(Σ weight × reps\)/);
});

test("ADR-059: distance-based sets use Time + Distance and derive avg speed", () => {
  const units = readFileSync("src/utils/units.ts", "utf8");
  assert.match(units, /export function formatAvgSpeed/);
  assert.match(units, /export function formatDuration/);
  assert.match(units, /m\/s -> mph/);
  assert.match(pre, /formatAvgSpeed, formatDuration/);
  assert.match(pre, /measurementMap\[ex\.id\] = ex\.measurement_type/);
  assert.match(pre, /const isDistanceSet = measurementMap\[eid\] === "distance"/);
  assert.match(pre, /distance sets are time \+ distance/);
  assert.match(pre, /avg \$\{avgSpeed\}/);
  assert.match(pre, /ex\.topLine \? ex\.topLine/);
  assert.match(curatorHtml, /avgSpeedText\(/);
  assert.match(curatorHtml, /timeText\(/);
  assert.match(curatorHtml, /Distance \(m\)/);
  assert.match(curatorHtml, /Time \(min:sec\)/);
  assert.match(curatorHtml, /parseTimeText/);
  assert.match(curatorHtml, /time\.type = "text"; time\.inputMode = "numeric"/);
  assert.match(curatorHtml, /"0:30" \/ "1:05" -> seconds; a plain number is seconds/);
  assert.match(curatorHtml, /set-row distance/);
  assert.match(curatorPy, /is_distance = str\(raw\.get\("measurement_type"\)/);
  assert.match(curatorPy, /"time_seconds": int\(time_seconds\)/);
  assert.match(main, /Distance-based movements \(e\.g\. Run\) log Time \+/);
  assert.match(main, /"time_seconds": row\.get\("time_seconds"\)/);
  assert.match(curatorPy, /"a Time" if is_distance/);
  assert.match(curatorHtml, /needs-values/);
});

test("ADR-061: a sprint's Time is the standard; distance is logged, not curated", () => {
  assert.match(curatorPy, /if time_seconds is None or time_seconds <= 0:/);
  assert.match(curatorPy, /item = \{"time_seconds": int\(time_seconds\)\}/);
  assert.match(curatorPy, /if distance is not None and distance > 0:/);
  assert.match(main, /if float\(row\.get\("distance"\) or 0\) > 0:/);
  assert.match(curatorHtml, /Distance \(m\) — optional, user logs it/);
  assert.match(curatorHtml, /Time \$\{timeText\(s\.time_seconds\)\} · distance logged by user/);
  assert.match(curatorHtml, /distance is logged by the user, avg speed derived/);
  assert.doesNotMatch(curatorPy, /if distance is None or distance <= 0 or time_seconds is None/);
});
