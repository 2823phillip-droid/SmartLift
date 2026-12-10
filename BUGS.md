# Active Bugs

Last updated: 2026-12-09

## UI Bugs

### Exercise Library Detail View
- Detail view doesn't scroll to top when opened from lower position in list — user has to manually scroll up to see exercise details. The ExerciseDetailView component mounts with scroll position inherited from the list. Need to explicitly reset scroll position on mount.

## Set Editing

### "Cannot save changes when trying to edit a set"
- Frontend error when editing sets. PARTIALLY ADDRESSED (2026-11-02). Added validation error messages in SortableExerciseCard commitEditSet (weight/reps/effort validation now alerts user instead of silently returning). Still needs testing to identify any API-level failures.

## Missing Exercises

### "Need to find arsenal strength fly machine"
- Missing exercise reference. NOT YET ADDRESSED.

## Measurement Type Updates Needed

The following exercises in the library need their measurement_type updated:

- **Running** — should be `distance`, currently uses default (Weight & Reps)
- **Walking** — should be `distance`, currently uses default (Weight & Reps)
- **Assisted Pull-Up** — should be `inverted_weight_reps`, currently uses default (Weight & Reps)

These need to be updated via the database or a new endpoint. The progression engine also needs to handle inverted weight (decrease instead of increase) and distance (increase distance over time).
