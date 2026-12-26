import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const screen = readFileSync("src/pages/PostWorkoutScreen.tsx", "utf8");
const pre = readFileSync("src/pages/PreWorkoutScreen.tsx", "utf8");

test("post-workout notes are optional; Send to Coach is never gated on text", () => {
  assert.doesNotMatch(screen, /disabled=\{!feedback\.trim\(\)\}/);
  assert.doesNotMatch(screen, /if \(!feedback\.trim\(\)\) return;/);
  assert.match(screen, /feedbackText \? "Send to Coach" : "Skip & view summary"/);
  assert.match(screen, /setCoachSent\(true\)/);
  assert.match(screen, /if \(feedbackText\) \{/);
});

test("Great Session has quick tag tiles matching the pre-workout vocabulary", () => {
  const tags = pre.match(/const quickTags = \[([^\]]+)\]/)[1];
  assert.match(screen, new RegExp("const quickTags = \\[" + tags.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\]"));
  assert.match(screen, /Quick Tags/);
  assert.match(screen, /toggleFeedbackTag\(tag\)/);
  assert.match(screen, /feedbackTags\.includes\(tag\)/);
});

test("tags and typed notes combine into one optional feedback string", () => {
  assert.match(screen, /const feedbackText = \[feedback\.trim\(\), \.\.\.feedbackTags\]/);
  assert.match(screen, /content: feedbackText/);
  assert.match(screen, /Feedback: \$\{feedbackText\}/);
});
