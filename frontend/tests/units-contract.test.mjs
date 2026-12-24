import assert from "node:assert/strict";
import test from "node:test";
import {
  lbsToKg, kgToLbs, toDisplayWeight, fromDisplayWeight,
  toDisplayDistance, fromDisplayDistance, toPaceDistance,
  formatWeight, formatDistance, distanceUnitLabel, distanceInputPlaceholder,
  METERS_PER_MILE,
} from "../.units-test-build/units.js";

// The contract: data at rest is lbs + meters; inputs/labels are display units.
// A value that crosses the boundary twice is the bug class item 5 removes.

test("weight round-trips in both unit systems", () => {
  for (const units of ["imperial", "metric"]) {
    for (const lbs of [0, 45, 100, 135, 225.5]) {
      const shown = toDisplayWeight(lbs, units);
      assert.ok(Math.abs(fromDisplayWeight(shown, units) - lbs) < 1e-9);
      assert.ok(Math.abs(toDisplayWeight(fromDisplayWeight(shown, units), units) - shown) < 1e-9);
    }
  }
  assert.equal(toDisplayWeight(100, "imperial"), 100);
  assert.ok(Math.abs(toDisplayWeight(100, "metric") - 45.359237) < 1e-9);
  assert.ok(Math.abs(fromDisplayWeight(45.359237, "metric") - 100) < 1e-9);
  assert.ok(Math.abs(kgToLbs(lbsToKg(135)) - 135) < 1e-9);
});

test("distance round-trips in both unit systems", () => {
  for (const units of ["imperial", "metric"]) {
    for (const meters of [0, 400, 1609.344, 5000]) {
      const shown = toDisplayDistance(meters, units);
      assert.ok(Math.abs(fromDisplayDistance(shown, units) - meters) < 1e-6,
        `${units} ${meters} -> ${shown}`);
    }
  }
  assert.equal(toDisplayDistance(METERS_PER_MILE, "imperial"), 1);
  assert.equal(fromDisplayDistance(1, "imperial"), METERS_PER_MILE);
  assert.equal(toDisplayDistance(500, "metric"), 500);
  assert.equal(fromDisplayDistance(500, "metric"), 500);
});

test("formatWeight / formatDistance take canonical values and convert once", () => {
  assert.equal(formatWeight(135, "imperial"), "135 lbs");
  assert.equal(formatWeight(135, "metric"), "61 kg");
  assert.equal(formatDistance(METERS_PER_MILE, "imperial"), "1.00 mi");
  assert.equal(formatDistance(500, "metric"), "500.00 m");
  assert.equal(distanceUnitLabel("imperial"), "mi");
  assert.equal(distanceUnitLabel("metric"), "m");
  assert.equal(distanceInputPlaceholder("imperial"), "Miles");
  assert.equal(distanceInputPlaceholder("metric"), "Meters");
});

test("pace uses km for metric and miles for imperial", () => {
  assert.equal(toPaceDistance(2000, "metric"), 2);
  assert.ok(Math.abs(toPaceDistance(METERS_PER_MILE, "imperial") - 1) < 1e-9);
  // 10 minutes over 1609.344 m = 10 min/mi, or 10 min/1.609 km = 6.21 min/km.
  assert.ok(Math.abs((10 / toPaceDistance(METERS_PER_MILE, "imperial")) - 10) < 1e-9);
});
