/**
 * Shared frontend types for prescriptions.
 *
 * The old 982-line "behavior-identical port of backend/rules.py" lived here,
 * but its computePrescription() was imported and never called and had already
 * drifted (calendar-cycle deloads the backend removed, 1-5 effort scoring).
 * Prescriptions now come from the backend session-targets / progression
 * endpoints. See CODE-REVIEW.md item 4.
 */

export type WorkloadStatus = "easy" | "moderate" | "hard" | "deload";

export type CoachPhase = "linear" | "double" | "percentage" | "autoregulated" | "deload";

export interface SetRecord {
  set_index?: number;
  actual_weight: number;
  actual_reps: number;
  effort?: number;
  rir?: number;
  is_seeded?: boolean;
  completed_at?: string;
  form_quality?: number;  // 0=clean, 1=struggled, 2=broke
}

export interface Prescription {
  next_weight: number;
  next_reps: number;
  next_sets: number;
  rest_seconds: number;
  coaching_message: string;
  session_target?: string;
  workload_status: WorkloadStatus;
  prescription_type: string;
  is_deload: boolean;
  /** Whether to increase weight based on progression logic */
  should_increase?: boolean;
  /** Passed through from RuleInput — used by the UI for message context */
  exerciseName?: string;
  /** Passed through from RuleInput — routine/template name for message context */
  routineName?: string;
  /** True when this prescription was seeded from a just-logged set (set 2+) */
  isSetTarget?: boolean;
  /** Where the coaching_message came from: 'local' = computed locally, 'backend' = from session-targets endpoint */
  source?: 'local' | 'backend';
}

export function inferRepsTarget(isCompound: boolean): number {
  return isCompound ? 6 : 8;
}
