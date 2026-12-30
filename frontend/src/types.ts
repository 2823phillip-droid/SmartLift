export interface Context {
  id: number;
  name: string;
  description?: string;
  equipment_tags: string[];
  is_active: boolean;
  default_rest_seconds: number;
}

export interface ExerciseLibraryItem {
  id: number;
  name: string;
  muscle_group?: string;
  equipment?: string;
  primary_equipment?: string;
  target?: string;
  difficulty?: string;
  category?: string;
  default_rest_seconds: number;
  video_url?: string | null;
  image_url?: string | null;
  gif_url?: string | null;
  exercise_db_id?: string;
  instructions?: string[];
  secondary_muscles?: string[];
  similar_exercises?: string[];
  substitutions?: string[];
  progressions?: string[];
  regressions?: string[];
  is_compound?: boolean;
  measurement_type?: string;
}

export interface SetSuggestion {
  weight: number;
  reps: number;
  effort: number;
}

export interface ExerciseEntry {
  id: number;
  template_id: number;
  exercise_library_id?: number;
  name: string;
  sets_target: number;
  reps_target: number;
  start_weight: number;
  rest_seconds: number;
  is_overridden: boolean;
  order: number;
  notes?: string;
  per_set_data?: string;
  progression_type?: string;
  deload_override?: boolean;
  movement_pattern?: string;
  modality_fit?: string;
  difficulty?: string;
  compound_rank?: number;
  slot_type?: string;
  gif_url?: string | null;
  group_id?: string | null;
  is_compound?: boolean;
  measurement_type?: string;
}

export interface WorkoutTemplate {
  id: number;
  context_id: number;
  name: string;
  type: string;
  order: number;
  default_rest_seconds?: number;
  coach_rules?: string;
  hiit_format?: string;       // "amrap" | "for_rounds" | "intervals"
  time_limit_seconds?: number; // for AMRAP / fixed-time formats
  round_count?: number;        // for "for_rounds" format
  benchmark_workout_id?: number | null; // ADR-027/030 curated definition link
  exercises: ExerciseEntry[];
}

export interface WorkoutTemplateUpdate {
  name: string;
  type?: string;
  order?: number;
  default_rest_seconds?: number;
  coach_rules?: string;
  hiit_format?: string;
  time_limit_seconds?: number;
  round_count?: number;
  benchmark_workout_id?: number | null;
}

export interface WorkoutSession {
  id: number;
  template_id?: number;
  started_at: string;
  ended_at?: string | null;
  pre_workout_mood?: string;
  pre_workout_tags: string[];
  status: string;
  template_name?: string;
  context_name?: string;
  amrap_result?: string; // JSON: {exercise_id: {rounds, actual_weight, actual_reps}}
}

export interface SetLog {
  id: number;
  session_id: number;
  exercise_entry_id: number;
  set_index: number;
  suggested_weight?: number | null;
  suggested_reps?: number | null;
  actual_weight?: number | null;
  actual_weight_left?: number | null;
  actual_weight_right?: number | null;
  actual_reps?: number | null;
  effort?: number | null;
  rir?: number | null;
  rpe?: number | null;
  form_quality?: number | null;
  notes?: string | null;
  is_seeded?: boolean;
  block_mode?: string | null;
  is_warmup?: boolean | null;
  completed_at?: string | null;
}

/** PATCH/PUT body for a set log (all fields optional). */
export interface SetLogUpdate {
  actual_weight?: number | null;
  actual_weight_left?: number | null;
  actual_weight_right?: number | null;
  actual_reps?: number | null;
  effort?: number | null;
  notes?: string | null;
  is_warmup?: boolean | null;
}

export interface Session {
  id: number;
  started_at: string;
  ended_at?: string | null;
}

export interface SessionHistory extends Session {
  template_id?: number;
  pre_workout_mood?: string;
  pre_workout_tags: string[];
  /** ADR-058: surfaced on the Place pre-workout summary. */
  pre_workout_notes?: string;
  post_workout_notes?: string;
  status: string;
  template_name?: string;
  context_name?: string;
  amrap_result?: string;
}

export interface ProgressionTransition {
  id: number;
  exercise_entry_id: number;
  from_phase: string;
  to_phase: string;
  reason?: string;
  created_at?: string;
}

/** Shape of one row from POST /api/coach/session-targets. */
export interface SessionTarget {
  exercise_id: number;
  exercise_name: string;
  suggested_weight: number;
  rep_floor: number;
  rep_cap: number;
  next_reps: number;
  coaching_message: string;
  block_mode: string;
  session_target: string;
  sets_target: number;
  rest_seconds: number;
}


export interface CoachMessage {
  id: number;
  session_id: number;
  role: string;
  content: string;
  timestamp: string;
}

export interface ExerciseProgressPoint {
  date: string;
  weight: number;
  reps: number;
}

export interface ExerciseProgressResponse {
  exercise_entry_id: number;
  name: string;
  points: ExerciseProgressPoint[];
}

export interface ExerciseNameProgressResponse {
  name: string;
  points: ExerciseProgressPoint[];
  seeded?: boolean;
}

export interface BodyWeightLog {
  id: number;
  weight_lbs: number;
  logged_at: string;
  notes?: string;
}

export interface WorkoutLibraryExercise {
  id: number;
  workout_library_id: number;
  name: string;
  muscle_group?: string;
  equipment?: string;
  target?: string;
  difficulty?: string;
  sets_target: number;
  reps_target: number;
  start_weight: number;
  rest_seconds: number;
  order: number;
  notes?: string;
  gif_url?: string | null;
  image_url?: string | null;
  video_url?: string | null;
  movement_pattern?: string;
  modality_fit?: string;
  compound_rank?: number;
  slot_type?: string;
}

export interface WorkoutLibrary {
  id: number;
  name: string;
  category: string;
  difficulty: string;
  description?: string;
  estimated_minutes?: number;
  exercises: WorkoutLibraryExercise[];
}

export interface WorkoutLibraryImportResult {
  context_id: number;
  template_id: number;
  exercises_imported: number;
}

export interface AITrainerAdjustment {
  id: number;
  session_id: number;
  template_id?: number;
  exercise_entry_id?: number;
  exercise_name: string;
  proposed_weight?: number;
  proposed_reps?: number;
  proposed_sets?: number;
  proposed_rest_seconds?: number;
  proposed_order?: number;
  effort_avg?: number;
  progression_type?: string;
  applied: boolean;
  created_at: string;
}

/** GET /api/progression/phase-status — read-only Home phase tile data. */
export interface PhaseStatus {
  block_mode: string;
  phase: string;
  week_number: number;
  min_weeks: number;
  next_block: string;
  workout_week_start: string;
  anchored: boolean;
  is_last_week: boolean;
  pending_phase_change: boolean;
  phase_change_effective: string | null;
  earliest_transition: string | null;
  /** ADR-026: server-authoritative flag; hiit-only users see no phase tile. */
  training_style: string;
  progression_enabled: boolean;
}

/** GET /api/progression/track — ADR-026 two-track flag (read-only). */
export interface ProgressionTrack {
  training_style: string;
  progression_enabled: boolean;
  template_track: string | null;
}

/** ADR-027/028/029: canonical, owner-curated benchmark workout definition. */
export interface BenchmarkWorkout {
  id: number;
  name: string;
  group_type: "place" | "name" | "season";
  season_label: string | null;
  event_label: string | null;
  quarter: string | null;
  rx_standards: string | null;
  scaling_options: string | null;
  definition: string | null;
  /** ADR-034/053: verse or passage text attached to this person/place. */
  significance: string | null;
  /** ADR-053: owner's commentary on why that verse/passage fits the workout. */
  commentary: string | null;
  /** ADR-060: personal touch + explanation of what this benchmark measures. */
  coach_notes: string | null;
  /** ADR-052: JSON of upper/lower/cardio/core percentages summing to 100. */
  focus_weights: string | null;
}

/** GET /api/benchmark-workouts/{id}/results — per-user retest history. */
export interface BenchmarkResult {
  id: number;
  benchmark_workout_id: number;
  scaling: string;
  score: string | null;
  score_value: number | null;
  notes: string | null;
  /** ADR-036: JSON of actual weights/reps/time, free-text atmosphere, quick tags. */
  conditions: string | null;
  atmosphere: string | null;
  tags: string | null;
  session_id: number | null;
  completed_at: string;
  /** Delta vs the previous result with the SAME scaling (ADR-029). */
  delta: number | null;
}

export interface BenchmarkResults {
  workout: BenchmarkWorkout;
  scaling: string | null;
  results: BenchmarkResult[];
}

/** GET /api/stats/volume — Monday-start calendar weeks, canonical lbs·reps. */
export interface VolumeStats {
  this_week: number;
  previous_week: number;
  average_weekly: number;
  total: number;
}
