import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const questionnaire = readFileSync("src/config/questionnaire.ts", "utf8");
const questionnaireScreen = readFileSync("src/pages/QuestionnaireScreen.tsx", "utf8");
const settings = readFileSync("src/pages/SettingsScreen.tsx", "utf8");
const api = readFileSync("src/api.ts", "utf8");
const types = readFileSync("src/types.ts", "utf8");
const home = readFileSync("src/pages/HomeScreen.tsx", "utf8");
const track = readFileSync("../backend/track.py", "utf8");
const main = readFileSync("../backend/main.py", "utf8");

test("ADR-026: the track is derived from template type, never a second column", () => {
  assert.match(track, /def template_track/);
  assert.match(track, /def strength_progression_enabled/);
  assert.match(track, /def normalize_training_style/);
  assert.doesNotMatch(main, /progression_track\s*=\s*Column/);
  assert.match(main, /from track import/);
  assert.match(main, /def _session_progression_enabled/);
  assert.match(main, /@app\.get\("\/api\/progression\/track"/);
});

test("the track flag is typed and reachable from the frontend", () => {
  assert.match(types, /export interface ProgressionTrack/);
  assert.match(api, /getProgressionTrack:/);
  assert.match(home, /getProgressionTrack\(\)/);
  assert.match(home, /progression_enabled !== false/);
});

test("HIIT sessions do not anchor the clock or receive strength coaching", () => {
  const endSession = main.slice(main.indexOf("def end_session"), main.indexOf("@app.post(\"/api/sessions/{session_id}/cancel\""));
  assert.match(endSession, /_session_progression_enabled/);
  assert.match(endSession, /anchor_phase_at_first_workout/);
  assert.match(main.slice(main.indexOf("def _do_session_targets")), /if not _session_progression_enabled/);
  assert.match(main.slice(main.indexOf("def check_advancement")), /session_id: Optional\[int\] = None/);
  assert.match(main.slice(main.indexOf("def check_advancement")), /if not _session_progression_enabled/);
});

test("Quick Setup explains both tracks without adding a question", () => {
  assert.match(questionnaire, /id: "how_progression_works"/);
  assert.match(questionnaire, /questions: \[\]/);
  assert.match(questionnaire, /Strength templates/);
  assert.match(questionnaire, /HIIT templates/);
  assert.match(questionnaire, /five-phase model/);
  assert.match(questionnaire, /benchmark|retest/i);
  // settled option A: no new question, so the five behavior-changing ones remain
  assert.equal((questionnaire.match(/key: "/g) || []).length, 5);
  assert.match(questionnaireScreen, /section\.questions\.length === 0/);
});

test("the explainer is revisitable in Settings", () => {
  assert.match(settings, /How progression works/);
  assert.match(settings, /Strength templates/);
  assert.match(settings, /HIIT templates/);
});
