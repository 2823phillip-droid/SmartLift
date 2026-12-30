import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const main = readFileSync("../backend/main.py", "utf8");
const prog = readFileSync("../backend/progression.py", "utf8");
const active = readFileSync("src/pages/ActiveWorkoutScreen.tsx", "utf8");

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
