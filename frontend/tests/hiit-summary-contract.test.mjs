import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const app = readFileSync("src/App.tsx", "utf8");
const pre = readFileSync("src/pages/HIITPreWorkoutScreen.tsx", "utf8");
const post = readFileSync("src/pages/HIITPostWorkoutScreen.tsx", "utf8");
const api = readFileSync("src/api.ts", "utf8");
const types = readFileSync("src/types.ts", "utf8");
const active = readFileSync("src/pages/ActiveWorkoutScreen.tsx", "utf8");
const main = readFileSync("../backend/main.py", "utf8");

test("ADR-032: App.tsx routes pre/post summary modules by template track", () => {
  assert.match(app, /import HIITPreWorkoutScreen/);
  assert.match(app, /import HIITPostWorkoutScreen/);
  assert.match(app, /selectedTemplateType === "hiit"/);
  assert.match(app, /api\.getTemplate\(selectedTemplateId\)/);
  // Shared screens, tab bar and the single View union stay.
  assert.match(app, /import PreWorkoutScreen/);
  assert.match(app, /import PostWorkoutScreen/);
  assert.match(app, /type View =/);
});

test("ADR-032/044: HIIT pre-workout shows the last-time summary only", () => {
  assert.match(pre, /getBenchmarkResults/);
  assert.match(pre, /Verse \/ Passage/);
  assert.match(pre, /Commentary/);
  assert.match(pre, /recap\?\.workout\?\.commentary/);
  assert.match(pre, /Last time/);
  assert.match(pre, /last\.atmosphere/);
  assert.match(pre, /resultTags/);
  assert.match(pre, /conditions\.movements/);
  assert.match(pre, /First time doing this workout/);
  // The app offers no +5 suggestion (ADR-044 supersedes ADR-042/043).
  assert.doesNotMatch(pre, /\+5/);
  assert.doesNotMatch(pre, /model_picker/);
});

test("ADR-036: HIIT post-workout owns result + atmosphere/tags capture", () => {
  assert.match(post, /updateSessionAmrapResult/);
  assert.match(post, /atmosphere: atmosphere\.trim\(\)/);
  assert.match(post, /tags: tags\.length/);
  assert.match(post, /api\.endSession/);
  assert.match(main, /atmosphere: Optional\[str\] = None/);
  assert.match(main, /tags: Optional\[List\[str\]\] = None/);
  assert.match(api, /atmosphere\?: string; tags\?: string\[\]/);
});

test("ADR-034/036 result fields are typed on the frontend", () => {
  assert.match(types, /significance: string \| null/);
  assert.match(types, /conditions: string \| null/);
  assert.match(types, /atmosphere: string \| null/);
  assert.match(types, /tags: string \| null/);
});

test("ADR-053: verse/passage + commentary are typed, curated and previewed", () => {
  assert.match(types, /commentary: string \| null/);
  assert.match(main, /commentary: Optional\[str\] = None/);
  const curator = readFileSync("../scripts/benchmark_curator.py", "utf8");
  const html = readFileSync("../scripts/benchmark_curator.html", "utf8");
  assert.match(curator, /"commentary": str\(form\.get\("commentary"\)/);
  assert.match(html, /id="commentary"/);
  assert.match(html, /Verse \/ passage \(scripture text or reference\)/);
  assert.match(html, /Commentary \(why this passage fits the workout\)/);
  assert.match(html, /pv-kicker indigo">Verse \/ Passage/);
  assert.match(html, /pv-kicker indigo">Commentary/);
});

test("ADR-052: 4-key focus weights, validation and coverage display", () => {
  assert.match(main, /FOCUS_CLASSES = \("upper", "lower", "cardio", "core"\)/);
  assert.match(main, /FOCUS_RATIO_TARGET = \{"upper": 30, "lower": 30, "cardio": 30, "core": 10\}/);
  assert.match(main, /focus_weights must sum to 100/);
  assert.match(types, /focus_weights: string \| null/);
  const curator = readFileSync("../scripts/benchmark_curator.py", "utf8");
  const html = readFileSync("../scripts/benchmark_curator.html", "utf8");
  assert.match(curator, /def focus_totals\(rows\)/);
  assert.match(curator, /"focus_weights": focus_weights_json\(form\)/);
  assert.match(html, /id="focus_core"/);
  assert.match(html, /loadCoverage\(\)/);
});

test("ADR-041: program-side distances stay canonical meters (no miles conversion)", () => {
  assert.doesNotMatch(post, /toDisplayDistance|fromDisplayDistance|formatDistance/);
  assert.match(post, /formatWorkoutDistance/);
  assert.match(post, /Distance \(m\)/);
  assert.match(post, /placeholder="Meters"/);
  assert.match(post, /actual_distance: planned\.distance \|\| 0/);
  assert.match(post, /actual_distance: r\.actual_distance/);
  assert.match(active, /Number\(setData\.distance\)\.toFixed\(2\)\)\} m/);
  const html = readFileSync("../scripts/benchmark_curator.html", "utf8");
  assert.match(html, /Planned: \$\{dist\} m per round/);
});

test("ADR-055: required weight, 0 = 1 lb nominal, volume score, bodyweight recap", () => {
  assert.match(post, /const \[weights, setWeights\] = useState<Record<number, number \| undefined>>/);
  assert.match(post, /fromDisplayWeight\(weight \?\? 0\)/);
  assert.match(post, /toDisplayWeight\(ex\.start_weight\)/);
  assert.match(post, /Enter a weight for every exercise/);
  assert.match(post, /Weight used \(\{weightInputPlaceholder\(units\)\}\)/);
  assert.match(post, /Weight is required · 0 = bodyweight \/ no added load/);
  assert.match(post, /weightInputPlaceholder\(units\)/);
  assert.match(pre, /formatWeight\(topWeight, units\)/);
  assert.match(pre, /· bodyweight/);
  assert.match(main, /effective = weight if weight > 0 else 1\.0/);
  assert.match(main, /def _amrap_weight_requirements/);
  assert.match(main, /f"\{int\(total\)\} volume"/);
  assert.doesNotMatch(main.slice(main.indexOf("def _score_from_amrap_result")), /BodyWeightLog/); // no real bodyweight enters the score
});

test("ADR-026/041: HIIT completion never opens the strength-phase prompt", () => {
  assert.match(active, /template\?\.type === "hiit" \? false : await checkAdvancement\(\)/);
  assert.match(active, /\?session_id=\$\{sessionId\}/);
  assert.match(main, /session_id: Optional\[int\] = None/);
  assert.match(main, /_session_progression_enabled\(db, current_user\.id, session\)/);
});

test("HIIT exercise tiles show the exercise gif beside the name", () => {
  assert.match(active, /resolveMediaUrl\(ex\.gif_url\)!/);
  assert.match(active, /h-12 w-12 rounded-xl object-cover/);
  assert.match(types, /gif_url\?: string \| null/);
  assert.match(main, /gif_url=_normalize_gif_url/);
});

test("ADR-029/041: Ready screen shows Rx standards and offers a warmup", () => {
  assert.match(pre, /recap\?\.workout\?\.rx_standards/);
  assert.match(pre, /Rx standards/);
  assert.match(pre, /import WarmupScreen from "\.\/WarmupScreen"/);
  assert.match(pre, /showWarmup/);
  assert.match(pre, /Start Warmup/);
  assert.match(types, /rx_standards: string \| null/);
  const html = readFileSync("../scripts/benchmark_curator.html", "utf8");
  assert.match(html, /pv-kicker indigo">Rx standards/);
  assert.match(html, /pv-btn indigo">Start Warmup/);
});

test("ADR-051/052: curation page filters exercises by the 4 focus classes", () => {
  assert.match(main, /def _exercise_focus_class/);
  assert.match(main, /focus_class: str = ""/);
  assert.match(main, /focus_class must be upper, lower, cardio or core/);
  const curator = readFileSync("../scripts/benchmark_curator.py", "utf8");
  const html = readFileSync("../scripts/benchmark_curator.html", "utf8");
  assert.match(curator, /&focus_class=" \+ focus/);
  assert.match(html, /id="focus_filters"/);
  ["upper", "lower", "cardio", "core"].forEach(k => assert.match(html, new RegExp(`data-focus="${k}"`)));
  assert.match(html, /runExerciseSearch/);
  assert.match(html, /ex\.focus_class/);
});
