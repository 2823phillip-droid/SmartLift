# Feature Requests

Last updated: 2026-12-09

## Progression

### Phase Recommendation Banner (User-Controlled Mode)

**Problem:** The coach recommendation banner on the home screen currently shows nonsensical suggestions (e.g., "switch from linear to linear" for new accounts with no history). It's currently disabled.

**Desired behavior:**
- When `coach_progression` is ON (auto-advance): no banner needed — the coach handles transitions silently.
- When `coach_progression` is OFF (user-controlled): if the app detects a plateau or pattern that suggests a different progression model would work better, show a sensible recommendation.
- Must handle edge cases: no history, very limited history, already in the recommended phase.

**Status:** Deferred. Needs proper implementation before re-enabling.

### Per-exercise progression toggle
- Add a toggle per exercise to disable progression logic
- Use case: exercises like lateral raises where there's not much progression to be done
- User may decide 15 lbs feels light and move to 20 lbs manually
- If they log 20 lbs, next week should just use the same weight as previous week (no auto-progression)

### Per-exercise progression rate
- Default progression is 5 lbs
- Allow changing progression rate per exercise (e.g., 2.5 lbs for exercises that need smaller increments)

## History / UI

### More prominent pre/post workout notes in history
- Make the notes given pre and post workout more visible in workout history
- Currently they may be easy to miss

## Reminders

### Reminders send actual notifications
- The reminders button on the home screen needs to send actual local notifications
- Use case: remind to take supplements at specific times
- Currently reminders appear to be UI-only without notification delivery
- Need to implement iOS local notifications (UNUserNotificationCenter)

## Measurements

### Log measurements section on home screen
- Add a section next to reminders and timer to log measurements
- First measurement type: blood pressure
- Should store readings with date/time for tracking over time
- Consider other measurements: weight, heart rate, etc.
