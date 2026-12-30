import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, existsSync } from "node:fs";

const models = readFileSync("../backend/models.py", "utf8");
const main = readFileSync("../backend/main.py", "utf8");
const curatorPy = readFileSync("../scripts/benchmark_curator.py", "utf8");
const curatorHtml = readFileSync("../scripts/benchmark_curator.html", "utf8");
const types = readFileSync("src/types.ts", "utf8");
const hiitReady = readFileSync("src/pages/HIITPreWorkoutScreen.tsx", "utf8");
const placeReady = readFileSync("src/pages/PreWorkoutScreen.tsx", "utf8");

const inOrder = (values) => values.every((v, i) => i === 0 || (v > 0 && v > values[i - 1]));

test("ADR-060: coach_notes is an attached-content column on the curated workout", () => {
  assert.match(models, /coach_notes = Column\(Text, nullable=True\)/);
  assert.match(main, /coach_notes: Optional\[str\] = None/);
  assert.match(main, /if "coach_notes" not in bwcols/);
  assert.match(main, /ALTER TABLE benchmark_workouts ADD COLUMN coach_notes TEXT/);
  assert.ok(existsSync("../backend/migrations/versions/0008_coach_notes.py"));
  const rev = readFileSync("../backend/migrations/versions/0008_coach_notes.py", "utf8");
  assert.match(rev, /revision: str = "0008_coach_notes"/);
  assert.match(rev, /down_revision: Union\[str, None\] = "0007_auth_tokens"/);
  assert.match(rev, /get_columns\("benchmark_workouts"\)/);
});

test("ADR-060: the curation form owns a Coach Notes box", () => {
  assert.match(curatorPy, /"coach_notes": str\(form\.get\("coach_notes"\)/);
  assert.match(curatorHtml, /<textarea id="coach_notes"/);
  assert.match(curatorHtml, /Coach Notes \(personal touch \+ what this benchmark measures\)/);
  assert.match(curatorHtml, /coach_notes: \$\("coach_notes"\)\.value/);
  assert.match(curatorHtml, /const coachNotes = esc\(d\.coach_notes\)/);
  // Form field order: Verse, Commentary, Coach Notes, Rx.
  assert.ok(inOrder([
    curatorHtml.indexOf('id="significance"'),
    curatorHtml.indexOf('id="commentary"'),
    curatorHtml.indexOf('id="coach_notes"'),
    curatorHtml.indexOf('id="rx_standards"'),
  ]));
});

test("ADR-060: both Ready screens and the previews use Verse → Commentary → Coach Notes → Rx → history", () => {
  assert.match(types, /coach_notes: string \| null/);
  assert.match(hiitReady, /const coachNotes = recap\?\.workout\?\.coach_notes/);
  assert.match(hiitReady, />Coach Notes<\/div>/);
  assert.match(placeReady, /coachNotes: string \| null/);
  assert.match(placeReady, /coachNotes = info\.workout\.coach_notes/);
  assert.match(placeReady, />Coach Notes<\/div>/);

  const hiitOrder = [
    hiitReady.indexOf(">Verse / Passage</div>"),
    hiitReady.indexOf(">Commentary</div>"),
    hiitReady.indexOf(">Coach Notes</div>"),
    hiitReady.indexOf(">Rx standards</div>"),
    hiitReady.indexOf('text-amber-400">Last time'),
  ];
  assert.ok(inOrder(hiitOrder), `HIIT Ready order: ${hiitOrder}`);

  const placeOrder = [
    placeReady.indexOf(">Verse / Passage</div>"),
    placeReady.indexOf(">Commentary</div>"),
    placeReady.indexOf(">Coach Notes</div>"),
    placeReady.indexOf(">Rx standards</div>"),
    placeReady.indexOf(">Coach Recap</div>"),
    placeReady.indexOf("Last time — full picture"),
  ];
  assert.ok(inOrder(placeOrder), `Place Ready order: ${placeOrder}`);

  const label = (s) => `<div class="pv-kicker indigo">${s}</div>`;
  const previewOrder = [
    curatorHtml.indexOf(label("Verse / Passage")),
    curatorHtml.indexOf(label("Commentary")),
    curatorHtml.indexOf(label("Coach Notes")),
    curatorHtml.indexOf(label("Rx standards")),
    curatorHtml.indexOf('<div class="pv-kicker indigo">Last time · '),
  ];
  assert.ok(inOrder(previewOrder), `preview order: ${previewOrder}`);
});
