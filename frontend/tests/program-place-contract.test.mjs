import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const main = readFileSync("../backend/main.py", "utf8");
const prog = readFileSync("../backend/progression.py", "utf8");
const active = readFileSync("src/pages/ActiveWorkoutScreen.tsx", "utf8");
const curatorPy = readFileSync("../scripts/benchmark_curator.py", "utf8");
const curatorHtml = readFileSync("../scripts/benchmark_curator.html", "utf8");
const upload = readFileSync("../scripts/upload-testflight.sh", "utf8");

test("ADR-062: dedicated program-side double progression model exists", () => {
  assert.match(prog, /PROGRAM_INCREMENT_LBS = 5/);
  assert.match(prog, /PROGRAM_MIN_DAYS_BETWEEN_INCREASE = 7/);
  assert.match(prog, /def program_place_prescription\(/);
  assert.match(prog, /is_set_target: bool = False/);
  assert.match(prog, /form_quality.*== 0/);
  assert.match(prog, /days_ok/);
  assert.match(prog, /cap_met/);
  assert.match(prog, /prescription_type": "program_place_double"/);
});

test("ADR-062: Places route to the dedicated model, never model_picker", () => {
  assert.match(main, /def _program_place_history\(/);
  assert.match(main, /def _program_place_targets\(/);
  assert.match(main, /def _program_place_calculate\(/);
  assert.match(main, /return _program_place_targets\(session, ptpl, db, current_user\)/);
  assert.match(main, /return _program_place_calculate\(payload, db, current_user, ptpl\)/);
  assert.match(main, /session_id: Optional\[int\] = None/);
});

test("ADR-062: Place targets carry no phase vocabulary and no rest timer", () => {
  assert.match(main, /block_mode="", block_phase=""/);
  assert.match(main, /rest_seconds=0,  # ADR-058: rest is user-controlled on a Place\./);
  assert.match(main, /ADR-059\/061: Time is the standard, distance is logged by the user\./);
});

test("ADR-062: active workout still consumes the traditional target surfaces", () => {
  assert.match(active, /api\.getSessionTargets\(sessionId\)/);
  assert.match(active, /setExpandedExerciseId\(target\.exercise_id\)/);
  assert.match(active, /\/api\/progression\/calculate/);
});

test("FOUNDATION banner is gated off for program-side Places", () => {
  assert.match(active, /if \(template\?\.benchmark_workout_id != null\) return;/);
  assert.match(active, /blockState && template\?\.benchmark_workout_id == null && \(/);
  assert.match(active, /\}, \[template\]\);/);
});

test("ADR-060: attached content has an admin-only PATCH path and a curation edit mode", () => {
  assert.match(main, /class BenchmarkWorkoutAttachedContentUpdate/);
  assert.match(main, /@app\.patch\("\/api\/benchmark-workouts\/\{workout_id\}"/);
  assert.match(main, /if current_user\.role != UserRole\.admin/);
  assert.match(curatorPy, /parsed\.path == "\/api\/attached"/);
  assert.match(curatorHtml, /id="attached_save"/);
  assert.match(curatorHtml, /\$\("attached_load"\)\.onclick/);
});

test("upload-testflight.sh matches the build by upload time, not CFBundleVersion", () => {
  assert.match(upload, /export_started=\$\(date \+%s\)/);
  assert.match(upload, /sort=-uploadedDate/);
  assert.doesNotMatch(upload, /filter%5Bversion%5D=\$version/);
  assert.match(upload, /BETA_APPROVED/);
  assert.match(upload, /re-added to external group/);
});
