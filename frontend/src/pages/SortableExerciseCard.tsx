import { useSortable } from "@dnd-kit/sortable";
import { useState } from "react";
import { GripVertical } from "lucide-react";
import type { ExerciseEntry, SetLog } from "../types";
import {
  formatWeight, formatDistance, getUnitsPreference, weightInputPlaceholder,
  distanceInputPlaceholder, toDisplayWeight, toDisplayDistance, toPaceDistance,
  distanceUnitLabel,
} from "../utils/units";
import { resolveMediaUrl } from "../api";
import type { Prescription } from "../rules";

import { inferRepsTarget } from "../rules";
export interface SortableExerciseCardProps {
  exercise: ExerciseEntry;
  exerciseLogs: SetLog[];
  completed: number;
  displayTarget: number;
  isExpanded: boolean;
  isComplete: boolean;
  editingRest: boolean;
  addingSet: boolean;
  isDragActive: boolean;
  isResting: boolean;
  onExpand: () => void;
  onAddSet: () => void;
  onAddSetWithType: (isWarmup: boolean) => void;
  onCancelAddSet: () => void;
  onToggleRestEdit: () => void;
  editingRestValue: string;
  onRestChange: (val: string) => void;
  draftWeight: string;
  draftReps: string;
  draftTimeSeconds: number;
  draftEffort: number | null;
  onDraftWeightChange: (val: string) => void;
  onDraftRepsChange: (val: string) => void;
  onDraftTimeChange: (val: number) => void;
  onDraftEffortChange: (val: number) => void;
  /** Last session's set logs for this exercise (for distance summaries) */
  lastSessionLogs?: { set_index: number; actual_weight: number; actual_reps: number; started_at?: string; effort?: number; form_quality?: number | null }[];
  draftFormQuality: number;
  onDraftFormQualityChange: (val: number) => void;
  showNotes: boolean;
  notes: string;
  onToggleNotes: () => void;
  onNotesChange: (val: string) => void;
  canLog: boolean;
  onLogSet: () => Promise<boolean>;
  isLogging: boolean;
  onEditSet: (log: SetLog, field: "actual_weight" | "actual_reps" | "effort" | "form_quality", value: number | string) => void;
  onDeleteSet: (log: SetLog) => void;
  suggestion?: Prescription;
  repFloor?: number;
  repCap?: number;
  shouldIncrease?: boolean;
  isWarmupSet?: boolean;
}

export function SortableExerciseCard({
  exercise,
  exerciseLogs,
  completed,
  displayTarget,
  isExpanded,
  isComplete,
  editingRest,
  addingSet,
  isDragActive,
  isResting,
  onExpand,
  onAddSet,
  onAddSetWithType,
  onCancelAddSet,
  onToggleRestEdit,
  editingRestValue,
  onRestChange,
  draftWeight,
  draftReps,
  draftTimeSeconds,
  draftEffort,
  onDraftWeightChange,
  onDraftRepsChange,
  onDraftTimeChange,
  onDraftEffortChange,
  lastSessionLogs,
  draftFormQuality,
  onDraftFormQualityChange,
  showNotes,
  notes,
  onToggleNotes,
  onNotesChange,
  canLog,
  onLogSet,
  isLogging,
  onEditSet,
  onDeleteSet,
  suggestion,
  repFloor,
  repCap,
  shouldIncrease,
  isWarmupSet,
}: SortableExerciseCardProps) {
  const [editingSetId, setEditingSetId] = useState<number | null>(null);
  const [editWeight, setEditWeight] = useState<string>("");
  const [editReps, setEditReps] = useState<string>("");
  const [editEffort, setEditEffort] = useState<number | null>(null);

  const startEditSet = (log: SetLog) => {
    setEditingSetId(log.id);
    // The log is canonical (lbs / meters); the edit input is display units.
    const raw = log.actual_weight ?? 0;
    setEditWeight(String(
      exercise.measurement_type === "distance"
        ? toDisplayDistance(raw)
        : toDisplayWeight(raw)
    ));
    setEditReps(String(log.actual_reps ?? 0));
    setEditEffort(log.effort ?? null);
  };

  const cancelEditSet = () => {
    setEditingSetId(null);
    setEditWeight("");
    setEditReps("");
    setEditEffort(null);
  };

  // Build a "last session" summary for distance exercises
  const buildDistanceSummary = (): string => {
    if (!lastSessionLogs || lastSessionLogs.length === 0) return "";
    const totalDistance = lastSessionLogs.reduce((sum, log) => sum + (log.actual_weight || 0), 0);
    const totalTimeSeconds = lastSessionLogs.reduce((sum, log) => sum + (log.actual_reps || 0), 0);
    if (totalDistance <= 0 || totalTimeSeconds <= 0) return "";
    const units = getUnitsPreference();
    // lastSessionLogs hold canonical meters (see utils/units.ts contract).
    const distanceDisplay = units === "metric"
      ? `${(totalDistance / 1000).toFixed(1)} km`
      : `${toDisplayDistance(totalDistance, units).toFixed(1)} mi`;
    const minutes = Math.floor(totalTimeSeconds / 60);
    const seconds = totalTimeSeconds % 60;
    const timeDisplay = `${minutes}:${seconds.toString().padStart(2, "0")}`;
    // Pace: min per mile (imperial) or min per km (metric)
    const paceMinutes = totalTimeSeconds / 60 / toPaceDistance(totalDistance, units);
    const paceDisplay = `${paceMinutes.toFixed(1)} min/${units === "metric" ? "km" : "mi"}`;
    return `Last time: ${distanceDisplay} in ${timeDisplay} · ${paceDisplay} avg pace`;
  };

  const commitEditSet = async () => {
    if (editingSetId == null) return;
    const log = exerciseLogs.find((l) => l.id === editingSetId);
    if (!log) return;
    const w = editWeight === "" ? null : Number(editWeight);
    const r = editReps === "" ? null : Number(editReps);
    if (w !== null && (Number.isNaN(w) || w < 0)) {
      alert("Weight must be a non-negative number");
      return;
    }
    if (r !== null && (Number.isNaN(r) || r < 1)) {
      alert("Reps must be at least 1");
      return;
    }
    if (editEffort !== null && (Number.isNaN(editEffort) || editEffort < 1 || editEffort > 10)) {
      alert("Effort must be between 1 and 10");
      return;
    }
    const currentDisplay = exercise.measurement_type === "distance"
      ? toDisplayDistance(log.actual_weight ?? 0)
      : toDisplayWeight(log.actual_weight ?? 0);
    if (w != null && w !== currentDisplay) await onEditSet(log, "actual_weight", w);
    if (r != null && r !== (log.actual_reps ?? 0)) await onEditSet(log, "actual_reps", r);
    if (editEffort !== null && editEffort !== (log.effort ?? null)) await onEditSet(log, "effort", editEffort);
    cancelEditSet();
  };

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: exercise.id });
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
    opacity: isDragging ? 1 : undefined,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} className="relative group">
      <div
        {...listeners}
        {...attributes}
        className="absolute left-2 top-2 z-10 flex items-center justify-center rounded-lg bg-slate-900/80 border border-slate-800 px-1.5 py-1 text-slate-600 active:cursor-grabbing"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </div>
      <div className="pl-8">
        {isDragActive ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-3">
            <div className="flex items-center gap-2">
              {exercise.gif_url ? (
                <img
                  src={resolveMediaUrl(exercise.gif_url)!}
                  alt={exercise.name}
                  className="h-9 w-9 rounded-lg object-cover border border-slate-800 bg-slate-900 shrink-0"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : null}
              <div className="text-sm font-semibold text-slate-200 truncate">{exercise.name}</div>
              {repFloor !== undefined && repCap !== undefined && (
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Target: {repFloor}-{repCap} reps
                </div>
              )}
              {shouldIncrease && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-600/20 text-emerald-400 border border-emerald-700/50 rounded-full px-2 py-0.5">
                  Ready to progress
                </span>
              )}
              {isComplete && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-600/20 text-emerald-400 border border-emerald-700/50 rounded-full px-2 py-0.5">
                  Done
                </span>
              )}
              {exercise.deload_override && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-600/20 text-amber-400 border border-amber-700/50 rounded-full px-2 py-0.5">
                  Deload override
                </span>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`rounded-2xl border transition-all ${isWarmupSet ? "border-amber-600 bg-amber-950/20 shadow-lg shadow-amber-950/30" : isExpanded ? "border-indigo-800 bg-slate-900/80 shadow-lg shadow-indigo-950/20" : "border-slate-800 bg-slate-900/50 hover:border-slate-700"}`}
          >
            <button
              onClick={onExpand}
              disabled={isResting}
              className="w-full flex flex-col items-start justify-between px-3 py-2 text-left disabled:opacity-60 gap-1.5"
            >
              <div className="flex items-center gap-2.5 min-w-0 w-full">
                {exercise.gif_url ? (
                  <img
                    src={resolveMediaUrl(exercise.gif_url)!}
                    alt={exercise.name}
                    className="h-9 w-9 rounded-lg object-cover border border-slate-800 bg-slate-900 shrink-0"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : null}
                <div className="flex-1">
                  <div className="text-sm font-semibold text-slate-200 break-words">{exercise.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {completed}/{displayTarget} sets · {exercise.measurement_type === 'distance' ? `${formatDistance(suggestion?.next_weight ?? exercise.start_weight, getUnitsPreference())} distance target` : `${formatWeight(suggestion?.next_weight ?? exercise.start_weight, getUnitsPreference())} × ${suggestion?.next_reps ?? inferRepsTarget(exercise.is_compound ?? true)} reps target}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full justify-between">
                <div className="flex items-center gap-1.5">
                  {isComplete && (
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-600/20 text-emerald-400 border border-emerald-700/50 rounded-full px-1.5 py-0.5">
                      Done
                    </span>
                  )}
                  {!isResting && !addingSet && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddSetWithType(false); // Regular set
                        }}
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-all bg-slate-800 text-slate-400 border border-slate-700 hover:border-slate-600 hover:text-slate-300"
                      >
                        Set
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddSetWithType(true); // Warmup set
                        }}
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-all bg-slate-800 text-slate-400 border border-slate-700 hover:border-slate-600 hover:text-slate-300"
                      >
                        Warmup
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={editingRestValue}
                    disabled={!editingRest}
                    onChange={(e) => onRestChange(e.target.value)}
                    className={`w-12 rounded-md border px-1.5 py-0.5 text-center text-xs tabular-nums transition-colors ${
                      editingRest
                        ? "border-indigo-500 bg-slate-950 text-slate-200 focus:outline-none focus:border-indigo-400"
                        : "border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed"
                    }`}
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleRestEdit();
                    }}
                    className={`flex h-5 w-9 items-center rounded-full border px-0.5 transition-colors ${
                      editingRest ? "border-indigo-500 bg-indigo-600 justify-end" : "border-slate-700 bg-slate-800 justify-start"
                    }`}
                    title={editingRest ? "Disable rest override" : "Enable rest override"}
                  >
                    <div className="h-3 w-3 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
              </div>
            </button>

            {isExpanded && (
              <div className="px-3 pb-3 space-y-2">
                {exercise.notes && (
                  <div className="text-[10px] text-amber-400/80 bg-amber-950/30 border border-amber-800/50 rounded-lg px-2 py-1.5">
                    {exercise.notes}
                  </div>
                )}
                {exerciseLogs.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Completed Sets</div>
                    {exerciseLogs.map((log) =>
                      editingSetId === log.id ? (
                        <div key={log.id} className="rounded-xl border border-indigo-800/60 bg-indigo-950/20 px-3 py-2.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-200 font-semibold">
                              {log.is_warmup ? "Warmup" : `Set ${log.set_index}`} · Edit
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); cancelEditSet(); }}
                              className="text-[10px] text-slate-500 hover:text-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {exercise.measurement_type === 'distance' ? (
                              <div>
                                <div className="text-[10px] text-slate-500">Distance ({distanceUnitLabel(getUnitsPreference())})</div>
                                <input
                                  type="number"
                                  step="0.01"
                                  inputMode="decimal"
                                  value={editWeight}
                                  onChange={(e) => setEditWeight(e.target.value)}
                                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
                                />
                              </div>
                            ) : (
                              <div>
                                <div className="text-[10px] text-slate-500">Weight ({weightInputPlaceholder(getUnitsPreference())})</div>
                                <input
                                  type="number"
                                  step="0.1"
                                  inputMode="decimal"
                                  value={editWeight}
                                  onChange={(e) => setEditWeight(e.target.value)}
                                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
                                />
                              </div>
                            )}
                            <div>
                              <div className="text-[10px] text-slate-500">Reps</div>
                              <input
                                type="number"
                                inputMode="numeric"
                                value={editReps}
                                onChange={(e) => setEditReps(e.target.value)}
                                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                            <div className="flex items-end pb-1">
                              <button
                                onClick={async (e) => { e.stopPropagation(); await commitEditSet(); }}
                                className="w-full rounded-lg bg-indigo-600 text-white text-[11px] font-semibold py-1.5 hover:bg-indigo-500 transition-colors"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <div className="text-[10px] text-slate-500">Effort</div>
                            <div className="flex gap-1">
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <button
                                  key={n}
                                  onClick={(e) => { e.stopPropagation(); setEditEffort(n); }}
                                  className={`w-7 h-7 rounded-md text-[10px] font-bold border transition-colors ${
                                    editEffort === n
                                      ? "bg-emerald-600 border-emerald-500 text-white"
                                      : "border-slate-700 text-slate-400 hover:border-slate-600"
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); onDeleteSet(log); }}
                            className="text-[10px] text-rose-400 hover:text-rose-300 transition-colors"
                          >
                            Delete set
                          </button>
                        </div>
                      ) : (
                        <div key={log.id} className="flex items-center justify-between rounded-xl bg-slate-950/50 border border-slate-800 px-2.5 py-1.5">
                          <span className="text-xs text-slate-500 font-semibold">
                            {log.is_warmup ? "Warmup" : `Set ${log.set_index}`}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-300 font-semibold">
                              {exercise.measurement_type === 'distance' ? formatDistance(log.actual_weight ?? 0, getUnitsPreference()) : `${formatWeight(log.actual_weight ?? 0, getUnitsPreference())} × ${log.actual_reps} reps`}
                              {log.effort != null && ` · E${log.effort}/10`}
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); startEditSet(log); }}
                              className="text-[10px] text-slate-500 hover:text-indigo-400 transition-colors px-1"
                              title="Edit set"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                              Edit
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); onDeleteSet(log); }}
                              className="text-[10px] text-slate-500 hover:text-rose-400 transition-colors px-1"
                              title="Delete set"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2.5 0 002.5-2.5L11.5 3H5.5a2.5 0 00-2.5 2.5L1 10.5V19a2 2 0 002 2h12a2 2 0 002-2V10.5L19 7z" /></svg>
                            </button>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}

                {!isComplete && suggestion && (
                  <div className={`rounded-xl border px-3 py-2 ${
                    suggestion.workload_status === "deload" ? "border-amber-800 bg-amber-950/30" :
                    suggestion.workload_status === "easy" ? "border-emerald-800 bg-emerald-950/30" :
                    suggestion.workload_status === "hard" ? "border-rose-800 bg-rose-950/30" :
                    "border-indigo-800 bg-indigo-950/30"
                  }`}>
                    <div className={`text-[10px] font-semibold uppercase tracking-wider ${
                      suggestion.workload_status === "deload" ? "text-amber-400" :
                      suggestion.workload_status === "easy" ? "text-emerald-400" :
                      suggestion.workload_status === "hard" ? "text-rose-400" :
                      "text-indigo-400"
                    }`}>
                      {suggestion.is_deload ? "Deload Week" 
                        : exerciseLogs.length === 0 ? "Session Target" 
                        : "Set Target"}
                    </div>
                    <div className="text-xs text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">
                      {exercise.measurement_type === 'distance' && lastSessionLogs && lastSessionLogs.length > 0
                        ? buildDistanceSummary()
                        : exerciseLogs.length === 0 && suggestion.session_target
                          ? suggestion.session_target
                          : suggestion.coaching_message}
                    </div>
                    {suggestion.source === "local" && (
                      <div className="text-[10px] text-amber-500/80 mt-1 font-medium">Local fallback — session targets unavailable</div>
                    )}
                  </div>
                )}

                {(!isComplete || addingSet) && !isResting && (
                  <>
                    {addingSet && (
                      <button
                        onClick={onCancelAddSet}
                        className="text-xs text-slate-400 hover:text-slate-300 transition-colors mb-1"
                      >
                        ← Cancel
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      {exercise.measurement_type === 'distance' ? (
                        <div>
                          <input
                            type="number"
                            step="0.01"
                            inputMode="decimal"
                            enterKeyHint="next"
                            value={exercise.measurement_type === 'distance' && draftWeight === '0' ? '' : draftWeight}
                            onChange={(e) => onDraftWeightChange(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                const next = e.currentTarget.parentElement?.nextElementSibling?.querySelector("input");
                                (next as HTMLInputElement | undefined)?.focus();
                              }
                            }}
                            placeholder={`Distance (${distanceInputPlaceholder(getUnitsPreference())})`}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-50 focus:border-indigo-500 focus:outline-none"
                          />
                          <div className="text-[10px] text-slate-500 text-center mt-1 uppercase tracking-wider">Distance</div>
                          <div className="text-[10px] text-slate-600 text-center mt-0.5">Distance for this round/set</div>
                        </div>
                      ) : (
                        <div>
                          <input
                            type="number"
                            step="0.1"
                            inputMode="decimal"
                            enterKeyHint="next"
                            value={draftWeight}
                            onChange={(e) => onDraftWeightChange(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                const next = e.currentTarget.parentElement?.nextElementSibling?.querySelector("input");
                                (next as HTMLInputElement | undefined)?.focus();
                              }
                            }}
                            placeholder={`Weight (${weightInputPlaceholder(getUnitsPreference())})`}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-50 focus:border-indigo-500 focus:outline-none"
                          />
                          <div className="text-[10px] text-slate-500 text-center mt-1 uppercase tracking-wider">Weight</div>
                          <div className="text-[10px] text-slate-600 text-center mt-0.5">For unilateral exercises, log the heavier side</div>
                        </div>
                      )}
                      <div>
                        {exercise.measurement_type === 'distance' ? (
                          <>
                            <input
                              type="number"
                              inputMode="numeric"
                              enterKeyHint="go"
                              value={Math.floor((draftTimeSeconds || 0) / 60) || ""}
                              onChange={(e) => {
                                const mins = Number(e.target.value) || 0;
                                onDraftTimeChange(mins * 60);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  if (canLog && !isLogging) {
                                    onLogSet();
                                  }
                                }
                              }}
                              placeholder="Min"
                              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-50 focus:border-indigo-500 focus:outline-none"
                            />
                            <div className="text-[10px] text-slate-500 text-center mt-1 uppercase tracking-wider">Time</div>
                          </>
                        ) : (
                          <input
                            type="number"
                            inputMode="numeric"
                            enterKeyHint="go"
                            value={draftReps}
                            onChange={(e) => onDraftRepsChange(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                if (canLog && !isLogging) {
                                  onLogSet();
                                }
                              }
                            }}
                            placeholder="Reps"
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-50 focus:border-indigo-500 focus:outline-none"
                          />
                        )}
                        <div className="text-[10px] text-slate-500 text-center mt-1 uppercase tracking-wider">
                          {exercise.measurement_type === 'distance' ? 'Time (min)' : 'Reps'}
                        </div>
                      </div>
                    </div>

                    {!isWarmupSet && exercise.measurement_type !== 'distance' && (
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-500 uppercase tracking-widest font-semibold">
                        Effort {draftEffort !== null ? `${draftEffort}/10` : "—"}
                      </label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                          <button
                            key={n}
                            onClick={() => onDraftEffortChange(n)}
                            className={`py-2.5 text-sm font-bold rounded-xl border transition-all ${
                              draftEffort === n
                                ? "bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-900/20 scale-[1.02]"
                                : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-500">How hard was this set? 1 = easy, 10 = max effort.</p>
                    </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-500 uppercase tracking-widest font-semibold">
                        {exercise.measurement_type === 'distance' ? 'Session Effort' : 'Form Quality'}
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {exercise.measurement_type === 'distance' ? (
                          [
                            { value: 0, label: "Easy" },
                            { value: 1, label: "Moderate" },
                            { value: 2, label: "Hard" },
                          ].map(({ value, label }) => (
                            <button
                              key={value}
                              onClick={() => onDraftFormQualityChange(value)}
                              className={`py-2.5 text-xs font-bold rounded-xl border transition-all ${
                                draftFormQuality === value
                                  ? value === 0
                                    ? "bg-emerald-600 border-emerald-500 text-white"
                                    : value === 1
                                    ? "bg-amber-600 border-amber-500 text-white"
                                    : "bg-rose-600 border-rose-500 text-white"
                                  : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300"
                              }`}
                            >
                              {label}
                            </button>
                          ))
                        ) : (
                          [
                            { value: 0, label: "Clean" },
                            { value: 1, label: "Struggled" },
                            { value: 2, label: "Broke" },
                          ].map(({ value, label }) => (
                            <button
                              key={value}
                              onClick={() => onDraftFormQualityChange(value)}
                              className={`py-2.5 text-xs font-bold rounded-xl border transition-all ${
                                draftFormQuality === value
                                  ? value === 0
                                    ? "bg-emerald-600 border-emerald-500 text-white"
                                    : value === 1
                                    ? "bg-amber-600 border-amber-500 text-white"
                                    : "bg-rose-600 border-rose-500 text-white"
                                  : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300"
                              }`}
                            >
                              {label}
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <button
                        onClick={onToggleNotes}
                        className="text-sm text-slate-400 hover:text-slate-300 transition-colors flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-800/50 w-fit"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        {showNotes ? "Hide Note" : "Add Note"}
                      </button>
                      {showNotes && (
                        <textarea
                          value={notes}
                          onChange={(e) => onNotesChange(e.target.value)}
                          placeholder="Any thoughts on this set?"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm resize-none focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-colors"
                          rows={2}
                        />
                      )}
                    </div>

                    <button
                      onClick={async () => {
                        await onLogSet();
                      }}
                      disabled={!canLog || isLogging}
                      className="w-full rounded-2xl bg-emerald-600 px-4 py-3.5 text-base font-semibold hover:bg-emerald-500 active:scale-[0.98] transition-all shadow-lg shadow-emerald-900/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
                    >
                      {isLogging ? "Logging..." : isWarmupSet ? "Complete Warmup" : "Complete Set"}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
