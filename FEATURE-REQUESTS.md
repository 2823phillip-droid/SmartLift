# Feature Requests

Purpose: requested features and their status. Use BUGS.md for active defects.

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

### Adjustable progression parameters (user-tunable knobs)
**Problem:** All progression parameters are hard-coded per block mode. Users ride whatever the coach decides with no ability to tune how progression works for their preferences.

**Desired behavior:** Let users adjust how progression works via configurable parameters. Initially via global presets ("Conservative", "Aggressive", "Custom"), eventually with per-block sliders.

**Parameters to expose (in order of priority):**
1. **Weight increment** — override the default 3/5 lb increment per block (e.g., 2.5 lbs for smaller jumps, 10 lbs for aggressive)
2. **Rep range** — override rep_floor/rep_cap per block (e.g., 6-8 throughout instead of block-specific ranges)
3. **Progression style** — linear vs double vs undulating, as a user preference that affects how the model computes targets
4. **Block duration** — how many weeks before auto-advance triggers (shorter/longer than defaults)
5. **Load meter threshold** — user-adjustable auto-advance threshold per block (already exists as `coach_load_pct`, make it per-block and user-settable)
6. **Starting weight offset** — tune the `_estimate_starting_weight` fallback (45/10 lb defaults)
7. **Deload settings** — frequency (every N blocks) and severity (10%/20%/30% reduction)

**Architecture:** A `ProgressionPreferences` model holding user overrides. `get_block_targets()` checks preferences before falling back to `BLOCK_REP_TARGETS`. Model_picker and auto-advance logic read from the same preferences. UI: presets first, per-block sliders later.

**Status:** Backlog. Discuss scope before implementation.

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

## Settings / UX

### Keep Screen Awake toggle
- **Problem:** Work phone locks after 1 minute and user can't change the device settings. During workouts the screen keeps locking.
- **Desired behavior:** A toggle in Settings ("Keep Screen Awake") that prevents the screen from sleeping while the app is in use. When enabled, the app uses the Screen Wake Lock API (or Capacitor native equivalent) to keep the display on.
- **Platform:** iOS (Capacitor WebView) — use `navigator.wakeLock.request('screen')` with fallback handling.
- **Persistence:** Save as a user setting (`keep_screen_awake`) so it survives app restarts.
- **Status:** Backlog.
