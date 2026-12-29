# HIIT exercise library audit

Date: 2026-12-28. Source: `backend/workout.db` → `exercise_library` (1384 rows).
Full candidate list: `docs/hiit-usable-exercises.csv` (525 rows).

## Purpose

Ground the Places/Names/Seasons benchmark structure in what the exercise library
can actually express today, and identify which movements need to be added before
curating whole-body benchmark workouts. No app code changed by this audit.

## Classification rules (deterministic, existing columns only)

A movement is **circuit-usable** when all three hold:
- `category` in `strength | cardio | plyometrics | boxing`
- `equipment` in `body weight | kettlebell | dumbbell | barbell | olympic barbell | medicine ball | rope | sled machine | weighted | trap bar`
- `movement_pattern` in the whole-body work-capacity set: push (`push_up`, `push_flat_compound`, `push_incline_compound`, `push_vertical_compound`, `push_decline_compound`, `push_tricep_compound`), pull (`pull_horizontal_compound`, `pull_vertical_compound`), squat/lunge (`squat_compound`, `squat_bodyweight`, `lunge_compound`), hinge (`hinge_compound`), core (`core_flexion`, `core_anti_extension`, `core_anti_rotation`, `core_carries`, `core_circumduction`), conditioning (`cardio_plio`, `plyometric`, `boxing`)

A movement is **conditioning-only** when `category=cardio` and it is an erg/machine
(`skierg machine`, `stationary bike`, `elliptical machine`, `upper body ergometer`,
`stepmill machine`, `leverage machine`) — usable for monostructural intervals,
not mixed circuits.

Excluded: `stretching`, `mobility`, `rehabilitation`, `balance`; isolation
patterns (`pull_bicep_isolation`, `tricep_isolation`, `push_vertical_isolation`,
`push_flat_isolation`, `reverse_curl`, `wrist_curl`, `calf_raise`,
`shoulder_external_rotation`, `pull_shrug`, `scapular_retraction`,
`pull_horizontal_isolation`, `pull_vertical_isolation`, `push_tricep_isolation`,
`squat_isolation`, `hip_compound`); and setup-heavy equipment (`cable`,
`leverage machine`, `smith machine`, `band`, `resistance band`, `stability ball`,
`bosu ball`, `roller`, `wheel roller`, `assisted`, `tire`, `hammer`).

## Results

| Tier | Count |
|---|---|
| Circuit-usable | 516 |
| Conditioning-only | 9 |
| Not HIIT-usable | 859 |

Circuit-usable by `movement_pattern`:

| Pattern | Count | Pattern | Count |
|---|---|---|---|
| squat_compound | 66 | core_anti_extension | 15 |
| push_up | 59 | push_incline_compound | 13 |
| core_flexion | 53 | core_anti_rotation | 9 |
| cardio_plio | 53 | push_decline_compound | 5 |
| push_flat_compound | 42 | core_carries | 5 |
| hinge_compound | 36 | boxing | 5 |
| push_vertical_compound | 34 | plyometric | 2 |
| pull_horizontal_compound | 29 | squat_bodyweight | 1 |
| push_tricep_compound | 27 | | |
| core_circumduction | 22 | | |
| pull_vertical_compound | 20 | | |
| lunge_compound | 20 | | |

Circuit-usable by equipment: body weight 244, barbell 91, dumbbell 78,
kettlebell 38, weighted 37, medicine ball 14, sled machine 8, rope 4,
trap bar 1, olympic barbell 1.

### The existing `hitt_worthy` flag is not a usable filter

`hitt_worthy` is stored on 585 rows (1=585, 0=774, null=25) but no code reads
it — it came from `backend/exercise_library_full.csv` and is only echoed by
`ExerciseLibraryOut` and the SQLite migration guard. 202 of its 585 positives are
cable/leverage/smith/band/stability-ball rows that are poor circuit movements,
while `boxing jab` (1329) is flagged 0. Use the rule above (or a curated
explicit allowlist) instead of `hitt_worthy` as the HIIT gate.

## Gaps — movements to add before curating whole-body benchmarks

Verified absent by name search across all 1384 rows:

- **Wall ball** (0) — squat + overhead throw, a staple of benchmark workouts.
- **Battle rope** (0) — `_HIIT_PATTERNS` in `backend/progression.py` lists
  "battle rope" but the library has none.
- **Toes to bar** (0) and **hollow hold / hollow rock** (0) — hanging and floor
  core patterns are thin (`core_carries` 5, `core_anti_rotation` 9).
- **Manmaker** (0), **devil press** (0), **burpee box jump / burpee box jump-over** (0) —
  compound conditioning staples; only `burpee`, `dumbbell burpee`, `jack burpee` exist.
- **Standard box jump** (0) — only `box jump down with one leg stabilization` (264)
  and `jump box over (male)` (1372).
- **Barbell push jerk** (0) — `squat jerk` and kettlebell jerks exist, no standard
  barbell push jerk.
- **Sled push / sled pull** (0) — all 14 `sled machine` rows are leg-press/calf
  variations, not loaded pushes or drags.
- **Rowing machine / row erg** (0) and **Assault bike** (0) — `air bike` (id 3)
  exists but is misclassified as `equipment=body weight`, `category=strength`,
  `movement_pattern=core_circumduction`; `ski ergometer` (1149) is the only
  modern erg with correct equipment.
- **Rope climb** exists once (id 1105) — thin coverage if a benchmark calls for it.

Also worth fixing rather than adding: `air bike` (3) tags hide it from
conditioning-only filtering; `reverse grip pull-up` (1090) is tagged
`reverse_curl` instead of `pull_vertical_compound`, and `scapular pull-up`
(1112) is `scapular_retraction` — both drop out of the pull-pattern pool.

## Next decision

This audit supplies the movement inventory. The open design question is what
distinguishes a **Place** workout from a **Name** workout and what a **Season**
is, so that each group benchmarks in its own way while every workout stays
whole-body and comparable on retest. See `FEATURE-REQUESTS.md` → "Benchmark
workout taxonomy / workout-definition foundation" and `memory/decisions.md`
ADR-033.
