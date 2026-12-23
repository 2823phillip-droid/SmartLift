# Active Bugs

Purpose: active bugs only. Fixed bugs move to RELEASE-NOTES.md.

Last updated: 2026-12-23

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

## Natalie's Testing (2026-12-12)

Three issues surfaced during user testing with Natalie (new account, no questionnaire completed, no workouts logged):

### 1. Coach recommendation "switch from linear to linear" on empty account

**Symptom:** On the home screen, Natalie sees a coach recommendation banner: "Consider switching from linear to linear progression." She has not logged any workouts.

**Root cause:** `backend/rules.py:evaluate_phase_effectiveness()` (line 913-920) returns `should_switch=True` when there's no training history, with `recommended_phase="linear"`. When the user is already in the "linear" phase, this produces a nonsensical "switch from linear to linear" recommendation. The frontend (`HomeScreen.tsx:337`) renders the banner whenever `should_switch` is true.

**Fix:** Set `should_switch=False` when there's no history — there's nothing to switch from.

### 2. Questionnaire re-trigger on app reopen

**Symptom:** Natalie never completed the onboarding questionnaire. Closing and reopening the app drops her straight back into the questionnaire.

**Root cause:** `App.tsx:177` checks two conditions before showing the questionnaire: (a) fitness profile is empty, and (b) `localStorage.getItem("askeo_questionnaire_done")` is null. The `askeo_questionnaire_done` flag is only set **after** successful questionnaire completion (`QuestionnaireScreen.tsx:533`). If the user opens the questionnaire and closes the app before finishing, the flag is never set. On reopen: empty profile + no flag → back to questionnaire.

**Fix:** Set the `askeo_questionnaire_done` flag when the questionnaire is first opened (or persist partial progress), so a mid-completion state doesn't look like a never-started state.

### 3. Units settings — pounds highlighted, kilograms not clickable

**Symptom:** In Settings → Units, both pounds and kilograms were initially grayed out. Now pounds is highlighted/selected but kilograms cannot be clicked.

**Root cause:** TBD — need to verify whether the `saving` state is getting stuck after an API call failure, or if there's a different UI state issue. Both buttons call `save("units_preference", ...)` which disables them while `saving === "units_preference"`. The save function clears `saving` after 2 seconds (`SettingsScreen.tsx:137`), but if the API call fails the state may not reset properly.

**Fix:** Investigate whether the API call to set units preference is failing, and ensure the `saving` state always clears (add error handling that resets `saving` on failure).
