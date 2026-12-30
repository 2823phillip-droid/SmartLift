# Active Bugs

Purpose: active bugs only. Fixed bugs move to RELEASE-NOTES.md.

Last updated: 2026-12-31

## TestFlight Distribution

### upload-testflight.sh can distribute the wrong VALID build (found 2026-12-31)
- `scripts/upload-testflight.sh:64` sets `version` from the archive's
  `CFBundleVersion`, and `:71` polls
  `filter%5Bversion%5D=$version` to find the uploaded build. ASC can register
  the upload under a different build version (an off-by-one here: the local
  `Askeo-1.0-23.xcarchive` has `CFBundleVersion=23` but ASC reported the
  upload as version 24, `3dc79625-9068-45fa-80ad-1656dfd1fc9d`).
- The poll then matched an older `VALID` build 23
  (`fb8ab3fb-d349-48e1-805a-c22c3e048161`), group-added it and submitted it for
  beta review. External testers on 23 saw a FOUNDATION block on the Place Ready
  screen instead of verse/commentary, while the owner on internal build 24 saw
  the correct curated screen.
- **Recovered** with a distribution-only run (group-add + beta review
  submission for 24); verified `external=IN_BETA_TESTING`, review `APPROVED`,
  24 first in the Askeo External group. See BUILD-NOTES.md / RELEASE-NOTES.md.
- **Fixed 2026-12-31:** `scripts/upload-testflight.sh` timestamps the export
  (`export_started`) and polls `sort=-uploadedDate&limit=15`, selecting the
  newest `VALID` build whose `uploadedDate` is within 5 minutes of the export
  start. `filter%5Bversion%5D=$version` is gone; the CFBundleVersion is now
  only used for logging. `sh -n` clean; contract gate asserts the new shape.

## UI Bugs

### Exercise Library Detail View
- Detail view doesn't scroll to top when opened from lower position in list — user has to manually scroll up to see exercise details. The ExerciseDetailView component mounts with scroll position inherited from the list. Need to explicitly reset scroll position on mount.

### Completed set: delete button cutoff
- On completed set during live workout, edit button is visible but trash can for delete is cutoff ("_|"). UI layout issue on the set card after completion.

## Weight Entry

### 57.5 lbs rounds to 58
- On Tricep pushdowns, entered 57.5 but it rounded to 58. Need to investigate whether this is intentional rounding behavior or a bug.

## Template Editor

### Weird weight values populated on some exercises
- When editing a template (e.g., "Chest & Triceps (Monday)"), Barbell Bench Press shows weight 253.53160151 and Incline Barbell Bench Press shows 209.4391490
- These look like raw float values (possibly kg-to-lbs conversion artifacts or uninitialized state)
- Other exercises are blank — inconsistent behavior
- Values are also cutoff in the UI, can't read the full number

## Image Upload

### Exercise image upload fails with "file must be 5MB or less"
- Tried to upload a picture to a new custom exercise, got error that file must be 5MB or less. Need to investigate: is the image actually over 5MB, or is there a bug in the validation/upload logic?

## Set Editing

### "Cannot save changes when trying to edit a set"
- Frontend error when editing sets. PARTIALLY ADDRESSED (2026-11-02). Added validation error messages in SortableExerciseCard commitEditSet (weight/reps/effort validation now alerts user instead of silently returning). Still needs testing to identify any API-level failures.

### Assisted Pull-Up measurement type
- **Assisted Pull-Up** still uses the default (Weight & Reps); should be
  `inverted_weight_reps` so the progression engine decreases instead of
  increases. Not yet implemented.

The cardio/distance work is **shipped in TestFlight build 1.0 (2)**:
`sync_exercise_library` sets `measurement_type='distance'` for distance-based
cardio exercises, `backend/migration_measurement_type.py` updates existing
entries, and the Cardio Log feature (`/api/cardio`, CardioScreen, Home "Cardio"
button) is included. See RELEASE-NOTES.md.

---

