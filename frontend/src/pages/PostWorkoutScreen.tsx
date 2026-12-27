import { useEffect, useState, useMemo, useRef } from "react";
import { api, withRetry } from "../api";
import type { SetLog, WorkoutSession, ExerciseEntry, WorkoutTemplate } from "../types";
import {
  formatWeight, formatDistance, getUnitsPreference, weightInputPlaceholder,
  toDisplayDistance, fromDisplayDistance, distanceUnitLabel, distanceInputPlaceholder,
} from "../utils/units";

export default function PostWorkoutScreen({
  sessionId,
  templateId,
  workoutEndSummary,
  onDone,
}: {
  sessionId: number;
  templateId?: number | null;
  workoutEndSummary?: {
    exerciseOrder: number[];
    setsTargetChanges: Record<number, number>;
    restOverrides: Record<number, number>;
    weightChanges: Record<number, number>;
    repsChanges: Record<number, number>;
    orderChanged: boolean;
  } | null;
  onDone: () => void;
}) {
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [logs, setLogs] = useState<SetLog[]>([]);
  const [feedback, setFeedback] = useState("");
  const [feedbackTags, setFeedbackTags] = useState<string[]>([]);
  const quickTags = ["tired", "good", "sore", "strong", "off day"];
  const toggleFeedbackTag = (tag: string) =>
    setFeedbackTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]));
  // Tags fill in the notes without typing; both are optional.
  const feedbackText = [feedback.trim(), ...feedbackTags].filter(Boolean).join(", ");
  const [coachSent, setCoachSent] = useState(false);
  const [template, setTemplate] = useState<ExerciseEntry[]>([]);
  const [workoutTemplate, setWorkoutTemplate] = useState<WorkoutTemplate | null>(null);
  const [amrapRounds, setAmrapRounds] = useState<Record<number, number | undefined>>({});
  const [amrapRoundData, setAmrapRoundData] = useState<Record<number, Array<{ actual_weight: number; actual_reps: number; actual_distance: number }>>>({});
  const [saveTemplateMode, setSaveTemplateMode] = useState<"discard" | "values" | "valuesAndOrder" | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // ADR-029/030: scaling chosen when a curated benchmark result is bound.
  const [benchmarkScaling, setBenchmarkScaling] = useState("rx");
  const [benchmarkScalings, setBenchmarkScalings] = useState<string[]>(["rx"]);

  const endWorkout = async () => {
    if (!sessionId || finishing) return;
    setFinishing(true);
    setActionError(null);
    try {
      await withRetry(() => api.endSession(sessionId), { retries: 3, baseDelayMs: 300 });
      onDone();
    } catch (err) {
      setActionError("Could not finish workout. Try again.");
      setFinishing(false);
    }
  };

  const cancelWorkout = async () => {
    if (!sessionId || cancelling) return;
    setCancelling(true);
    setActionError(null);
    try {
      await withRetry(() => api.cancelSession(sessionId), { retries: 3, baseDelayMs: 300 });
      onDone();
    } catch (err) {
      setActionError("Could not cancel workout. Try again.");
      setCancelling(false);
    }
  };

  useEffect(() => {
    api.getSession(sessionId).then(setSession);
    api.getSessionSetLogs(sessionId).then(setLogs);
    if (templateId) {
      api.getExercises(templateId).then((exercises) => {
        setTemplate(exercises);
      });
      api.getTemplate(templateId).then((tpl) => {
        setWorkoutTemplate(tpl);
        if (tpl.benchmark_workout_id) {
          api.getBenchmarkWorkouts().then((rows) => {
            const def = rows.find((w) => w.id === tpl.benchmark_workout_id);
            const options = ["rx"];
            if (def?.scaling_options) {
              try {
                const parsed = JSON.parse(def.scaling_options);
                if (Array.isArray(parsed)) {
                  for (const value of parsed) {
                    const name = String(value);
                    if (name !== "rx" && !options.includes(name)) options.push(name);
                  }
                }
              } catch { /* malformed curation data is ignored */ }
            }
            setBenchmarkScalings(options);
          }).catch(() => {});
        }
      });
    }
  }, [sessionId, templateId]);

  const sendToCoach = async () => {
    if (feedbackText) {
      await api.createCoachMessage({
        session_id: sessionId,
        role: "post_workout",
        content: feedbackText,
      });
      await api.createCoachMessage({
        session_id: sessionId,
        role: "post_workout",
        content: `Session summary: ${logs.length} sets logged. Volume: ${formatWeight(logs.reduce((a, b) => a + (b.actual_weight || 0) * (b.actual_reps || 0), 0), getUnitsPreference())}. Feedback: ${feedbackText}`,
      });
    }
    // Notes are optional: skipping still reaches the summary.
    setCoachSent(true);
  };

  const isAmrap = workoutTemplate?.type === "hiit" && workoutTemplate?.hiit_format === "amrap";
  const isForRounds = workoutTemplate?.type === "hiit" && workoutTemplate?.hiit_format === "for_rounds";

  // Initialize round data when rounds change — defaults to planned values
  useEffect(() => {
    if (!template.length) return;
    setAmrapRoundData(prev => {
      const next = { ...prev };
      for (const ex of template) {
        const rounds = amrapRounds[ex.id] || 0;
        const existing = next[ex.id] || [];
        const perSetData = (() => { try { return JSON.parse(ex.per_set_data || "[]"); } catch { return []; } })();
        const setData = perSetData[0] || {};
        const plannedDistance = setData.distance || 0;
        if (existing.length !== rounds) {
          next[ex.id] = Array.from({ length: rounds }, (_, i) => ({
            actual_weight: ex.start_weight || 0,
            actual_reps: ex.reps_target,
            actual_distance: toDisplayDistance(plannedDistance),
          }));
        }
      }
      return next;
    });
  }, [amrapRounds, template]);

  const saveAmrapResult = async () => {
    if (!sessionId || !workoutTemplate) return;
    const result: Record<number, { rounds: number; rounds_data: Array<{ actual_weight: number; actual_reps: number; actual_distance: number }> }> = {};
    for (const ex of template) {
      const rounds = amrapRounds[ex.id] || 0;
      const roundData = amrapRoundData[ex.id] || [];
      result[ex.id] = {
        rounds,
        rounds_data: roundData.slice(0, rounds).map(r => ({
          actual_weight: r.actual_weight,
          actual_reps: r.actual_reps,
          actual_distance: fromDisplayDistance(r.actual_distance),
        })),
      };
    }
    await api.updateSessionAmrapResult(sessionId, {
      amrap_result: JSON.stringify(result),
      scaling: benchmarkScaling,
    });
    endWorkout();
  };

  const adjustmentsSavedRef = useRef(false);

  const buildPayload = () => {
    if (!workoutEndSummary || !template.length || !session || !logs.length) return null;
    const effortAvg = Number((logs.reduce((a, b) => a + (b.effort || 0), 0) / logs.length).toFixed(1));
    const totalVolume = logs.reduce((a, b) => a + (b.actual_weight || 0) * (b.actual_reps || 0), 0);
    const totalSets = logs.length;
    const adjustments = template.map((ex) => {
      const order = workoutEndSummary.exerciseOrder.indexOf(ex.id);
      return {
        exercise_entry_id: ex.id,
        exercise_name: ex.name,
        proposed_weight: workoutEndSummary.weightChanges[ex.id] ?? ex.start_weight,
        proposed_reps: workoutEndSummary.repsChanges[ex.id] ?? ex.reps_target,
        proposed_sets: workoutEndSummary.setsTargetChanges[ex.id] ?? ex.sets_target,
        proposed_rest_seconds: workoutEndSummary.restOverrides[ex.id] ?? ex.rest_seconds,
        proposed_order: order >= 0 ? order : ex.order,
        effort_avg: effortAvg,
      };
    });
    return {
      session_id: session.id,
      template_id: templateId ?? undefined,
      total_volume: totalVolume,
      total_sets: totalSets,
      effort_avg: effortAvg,
      adjustments,
    };
  };

  useEffect(() => {
    if (adjustmentsSavedRef.current) return;
    if (workoutEndSummary && session) {
      adjustmentsSavedRef.current = true;
      const payload = buildPayload();
      if (payload) {
        api.saveAITrainerAdjustments(payload).catch(() => {
          adjustmentsSavedRef.current = false;
        });
      }
    }
  }, [workoutEndSummary, session]);

  const hasTemplateChanges = useMemo(() => {
    if (!workoutEndSummary || !template.length) return false;
    if (workoutEndSummary.orderChanged) return true;
    if (Object.keys(workoutEndSummary.setsTargetChanges).length > 0) return true;
    if (Object.keys(workoutEndSummary.restOverrides).length > 0) return true;
    if (Object.keys(workoutEndSummary.weightChanges).length > 0) return true;
    if (Object.keys(workoutEndSummary.repsChanges).length > 0) return true;
    return false;
  }, [workoutEndSummary, template]);

  const saveTemplate = async (mode: "values" | "valuesAndOrder") => {
    if (!templateId || !workoutEndSummary) return;
    setSavingTemplate(true);
    setSaveError(null);
    try {
      const exerciseOrderMap = new Map(workoutEndSummary.exerciseOrder.map((id, index) => [id, index]));
      const promises = template.map((exercise) => {
        const updates: any = {};
        const newTarget = workoutEndSummary.setsTargetChanges[exercise.id];
        if (newTarget !== undefined && newTarget !== exercise.sets_target) {
          updates.sets_target = newTarget;
        }
        const newRest = workoutEndSummary.restOverrides[exercise.id];
        if (newRest !== undefined && newRest !== exercise.rest_seconds) {
          updates.rest_seconds = newRest;
        }
        const newWeight = workoutEndSummary.weightChanges[exercise.id];
        if (newWeight !== undefined && newWeight !== exercise.start_weight) {
          updates.start_weight = newWeight;
        }
        const newReps = workoutEndSummary.repsChanges[exercise.id];
        if (newReps !== undefined && newReps !== exercise.reps_target) {
          updates.reps_target = newReps;
        }
        if (mode === "valuesAndOrder") {
          updates.order = (exerciseOrderMap.get(exercise.id) ?? exercise.order);
        }
        if (Object.keys(updates).length === 0) return Promise.resolve();
        return api.updateExercise(exercise.id, updates);
      });
      await Promise.all(promises);
      setSaveTemplateMode(mode === "values" ? "values" : "valuesAndOrder");
    } catch (err) {
      setSaveError(String(err).slice(0, 160));
    } finally {
      setSavingTemplate(false);
    }
  };

  const totalVolume = logs.reduce((a, b) => a + (b.actual_weight || 0) * (b.actual_reps || 0), 0);
  const avgEffort = logs.length ? (logs.reduce((a, b) => a + (b.effort || 0), 0) / logs.length).toFixed(1) : "N/A";

  const durationMinutes = session?.ended_at && session?.started_at
    ? Math.round((new Date(session.ended_at).getTime() - new Date(session.started_at).getTime()) / 60000)
    : null;

  if (!coachSent) {
    return (
      <div className="space-y-5">
        <div className="text-center">
          <div className="w-14 h-14 rounded-full bg-indigo-950/50 border border-indigo-800 flex items-center justify-center mx-auto mb-3">
            <svg className="w-7 h-7 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Great Session</h2>
          <p className="text-xs text-slate-500 mt-1">Optionally tell your coach how it felt, then view your summary.</p>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-3 space-y-1">
            <div className="text-[10px] text-slate-500 uppercase tracking-widest">Sets</div>
            <div className="text-xl font-bold">{logs.length}</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-3 space-y-1">
            <div className="text-[10px] text-slate-500 uppercase tracking-widest">Volume</div>
            <div className="text-xl font-bold">{totalVolume.toFixed(0)}</div>
            <div className="text-[10px] text-slate-500">{weightInputPlaceholder(getUnitsPreference())}</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-3 space-y-1">
            <div className="text-[10px] text-slate-500 uppercase tracking-widest">Effort</div>
            <div className="text-xl font-bold">{avgEffort}</div>
            <div className="text-[10px] text-slate-500">/ 5</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-3 space-y-1">
            <div className="text-[10px] text-slate-500 uppercase tracking-widest">Time</div>
            <div className="text-xl font-bold">{durationMinutes ?? "\u2014"}</div>
            <div className="text-[10px] text-slate-500">min</div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold">How did it feel?</label>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Optional feedback for your coach..."
            className="w-full rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm resize-none placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-colors"
            rows={3}
          />
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400">Quick Tags</label>
            <div className="flex flex-wrap gap-2">
              {quickTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => toggleFeedbackTag(tag)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold border transition-all ${
                    feedbackTags.includes(tag)
                      ? "bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-900/20"
                      : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={sendToCoach}
            className="w-full rounded-2xl bg-indigo-600 px-5 py-4 text-base font-semibold hover:bg-indigo-500 active:scale-[0.98] transition-all shadow-lg shadow-indigo-900/30"
          >
            {feedbackText ? "Send to Coach" : "Skip & view summary"}
          </button>
        </div>
      </div>
    );
  }

  const isSavePromptVisible = workoutEndSummary && hasTemplateChanges;

  if (saveTemplateMode === null && isSavePromptVisible) {
    const highlights = [
      workoutEndSummary.orderChanged ? "Exercise order" : null,
      Object.keys(workoutEndSummary.setsTargetChanges).length > 0 ? "Sets target" : null,
      Object.keys(workoutEndSummary.restOverrides).length > 0 ? "Rest overrides" : null,
      Object.keys(workoutEndSummary.weightChanges).length > 0 ? "Weight" : null,
      Object.keys(workoutEndSummary.repsChanges).length > 0 ? "Reps target" : null,
    ].filter(Boolean) as string[];

    return (
      <div className="space-y-5">
        <div className="text-center">
          <div className="w-14 h-14 rounded-full bg-indigo-950/50 border border-indigo-800 flex items-center justify-center mx-auto mb-3">
            <svg className="w-7 h-7 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Save template?</h2>
          <p className="text-xs text-slate-500 mt-1">
            You changed {highlights.join(", ")} during this workout.
          </p>
        </div>

        <div className="space-y-2">
          {highlights.map((h) => (
            <div key={h} className="rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3">
              <div className="text-sm font-semibold text-slate-200">{h}</div>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <button
            onClick={() => setSaveTemplateMode("discard")}
            disabled={savingTemplate}
            className="w-full rounded-2xl border border-slate-700 px-5 py-4 text-base font-semibold text-slate-300 hover:bg-slate-900 active:scale-[0.98] transition-all disabled:opacity-40"
          >
            Don't Save
          </button>
          <button
            onClick={() => saveTemplate("values")}
            disabled={savingTemplate}
            className="w-full rounded-2xl bg-indigo-600 px-5 py-4 text-base font-semibold hover:bg-indigo-500 active:scale-[0.98] transition-all shadow-lg shadow-indigo-900/30 disabled:opacity-40"
          >
            Update Values
          </button>
          {workoutEndSummary?.orderChanged && (
            <button
              onClick={() => saveTemplate("valuesAndOrder")}
              disabled={savingTemplate}
              className="w-full rounded-2xl bg-indigo-600 px-5 py-4 text-base font-semibold hover:bg-indigo-500 active:scale-[0.98] transition-all shadow-lg shadow-indigo-900/30 disabled:opacity-40"
            >
              Update Values & Order
            </button>
          )}
          {saveError && <div className="text-xs text-rose-400">{saveError}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {(isAmrap || isForRounds) ? (
        <>
          <div className="text-center">
            <div className="w-14 h-14 rounded-full bg-amber-950/50 border border-amber-800 flex items-center justify-center mx-auto mb-3">
              <svg className="w-7 h-7 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{workoutTemplate?.name || "HIIT Workout"}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {isAmrap
                ? `AMRAP ${workoutTemplate?.time_limit_seconds ? Math.floor(workoutTemplate.time_limit_seconds / 60) : 10}:00`
                : `For Rounds — ${workoutTemplate?.round_count || 4} rounds`}
            </p>
          </div>

          <div className="space-y-3">
            {template.map((ex) => {
              const perSetData = (() => {
                try { return JSON.parse(ex.per_set_data || "[]"); } catch { return []; }
              })();
              const setData = perSetData[0] || {};
              const isDistance = setData.distance && setData.distance > 0;
              const isBodyweight = !ex.start_weight || ex.start_weight === 0;

              return (
                <div key={ex.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-slate-100">{ex.name}</div>
                    <div className="text-xs text-slate-500">
                      {isDistance
                        ? `Planned: ${formatDistance(setData.distance, getUnitsPreference())} per round`
                        : isBodyweight
                          ? `Planned: ${ex.reps_target} reps/round`
                          : `Planned: ${ex.start_weight ? formatWeight(ex.start_weight, getUnitsPreference()) : "BW"} x ${ex.reps_target} reps/round`}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500 uppercase tracking-wider">Rounds</label>
                      <input
                        type="number"
                        min={0}
                        value={amrapRounds[ex.id] ?? ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAmrapRounds((prev) => ({
                            ...prev,
                            [ex.id]: val === "" ? undefined : Number(val),
                          }));
                        }}
                        placeholder="0"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-center focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                  {/* Per-round inputs */}
                  {(amrapRounds[ex.id] ?? 0) > 0 && (
                    <div className="space-y-3 pt-2 border-t border-slate-700/50">
                      {Array.from({ length: amrapRounds[ex.id] ?? 0 }, (_, i) => {
                        const roundNum = i + 1;
                        const rd = amrapRoundData[ex.id]?.[i] || {};
                        return (
                          <div key={roundNum} className="rounded-xl border border-slate-700 bg-slate-900/30 p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Round {roundNum}</div>
                              <div className="text-[10px] text-slate-500">
                                {isDistance
                                  ? `Default: ${formatDistance(setData.distance, getUnitsPreference())}`
                                  : isBodyweight
                                    ? `Default: ${ex.reps_target} reps`
                                    : `Default: ${ex.start_weight ? formatWeight(ex.start_weight, getUnitsPreference()) : "BW"} x ${ex.reps_target} reps`}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {isDistance ? (
                                <div className="space-y-1">
                                  <label className="text-[10px] text-slate-500 uppercase tracking-wider">Distance</label>
                                  <input
                                    type="number"
                                    value={rd.actual_distance ?? ""}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setAmrapRoundData(prev => ({
                                        ...prev,
                                        [ex.id]: prev[ex.id]?.map((r, idx) => idx === i ? { ...r, actual_distance: val === "" ? 0 : Number(val) } : r) ?? [],
                                      }));
                                    }}
                                    placeholder={`0 ${distanceInputPlaceholder(getUnitsPreference())}`}
                                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-center focus:outline-none focus:border-amber-500"
                                  />
                                  <span className="text-[10px] text-slate-500 self-center">{distanceUnitLabel(getUnitsPreference())}</span>
                                </div>
                              ) : isBodyweight ? (
                                <div className="space-y-1">
                                  <label className="text-[10px] text-slate-500 uppercase tracking-wider">Reps</label>
                                  <input
                                    type="number"
                                    value={rd.actual_reps ?? ""}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setAmrapRoundData(prev => ({
                                        ...prev,
                                        [ex.id]: prev[ex.id]?.map((r, idx) => idx === i ? { ...r, actual_reps: val === "" ? 0 : Number(val) } : r) ?? [],
                                      }));
                                    }}
                                    placeholder={String(ex.reps_target)}
                                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-center focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                              ) : (
                                <>
                                  <div className="space-y-1">
                                    <label className="text-[10px] text-slate-500 uppercase tracking-wider">Weight</label>
                                    <input
                                      type="number"
                                      value={rd.actual_weight ?? ""}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setAmrapRoundData(prev => ({
                                          ...prev,
                                          [ex.id]: prev[ex.id]?.map((r, idx) => idx === i ? { ...r, actual_weight: val === "" ? 0 : Number(val) } : r) ?? [],
                                        }));
                                      }}
                                      placeholder={ex.start_weight ? String(ex.start_weight) : "BW"}
                                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-center focus:outline-none focus:border-amber-500"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[10px] text-slate-500 uppercase tracking-wider">Reps</label>
                                    <input
                                      type="number"
                                      value={rd.actual_reps ?? ""}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setAmrapRoundData(prev => ({
                                          ...prev,
                                          [ex.id]: prev[ex.id]?.map((r, idx) => idx === i ? { ...r, actual_reps: val === "" ? 0 : Number(val) } : r) ?? [],
                                        }));
                                      }}
                                      placeholder={String(ex.reps_target)}
                                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-center focus:outline-none focus:border-amber-500"
                                    />
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  </div>
            );
          })}
        </div>

          {workoutTemplate?.benchmark_workout_id && benchmarkScalings.length > 1 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-2">
                Benchmark scaling
              </div>
              <select
                value={benchmarkScaling}
                onChange={(e) => setBenchmarkScaling(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200"
              >
                {benchmarkScalings.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
              <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                Your score is compared only with previous results at the same scaling.
              </div>
            </div>
          )}

          <button
            onClick={saveAmrapResult}
            disabled={finishing}
            className="w-full rounded-2xl bg-amber-600 px-5 py-4 text-base font-semibold hover:bg-amber-500 active:scale-[0.98] transition-all shadow-lg shadow-amber-900/30 disabled:opacity-60 disabled:cursor-wait disabled:active:scale-100"
          >
            {isAmrap ? "Save AMRAP Result" : "Save For Rounds Result"}
          </button>
        </>
      ) : (
        <>
          <div className="text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-950/50 border border-emerald-800 flex items-center justify-center mx-auto mb-3">
              <svg className="w-7 h-7 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Workout Summary</h2>
            <p className="text-xs text-slate-500 mt-1">{logs.length} sets \u00b7 {formatWeight(totalVolume, getUnitsPreference())} total</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Sets</h3>
              <span className="text-xs text-slate-500">{logs.length} entries</span>
            </div>
            <div className="space-y-2">
              {logs.map((log) => (
                <div key={log.id} className="rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 font-semibold">Set {log.set_index}</span>
                    <span className="text-xs text-slate-500">{log.effort != null ? `E${log.effort}/10` : "effort not logged"}</span>
                  </div>
                  <div className="text-sm font-semibold mt-0.5">
                    {`${formatWeight(log.actual_weight ?? 0, getUnitsPreference())}`} \u00d7 {log.actual_reps} reps
                  </div>
                  {log.notes && <div className="text-xs text-slate-400 mt-1 italic">"{log.notes}"</div>}
                </div>
              ))}
              {logs.length === 0 && (
                <p className="text-sm text-slate-600 text-center py-6">No sets logged this session.</p>
              )}
            </div>
          </div>
        </>
      )}

      {!isAmrap && !isForRounds && (
        <button
          onClick={endWorkout}
          disabled={finishing}
          className="w-full rounded-2xl bg-emerald-600 px-5 py-4 text-base font-semibold hover:bg-emerald-500 active:scale-[0.98] transition-all shadow-lg shadow-emerald-900/30 disabled:opacity-60 disabled:cursor-wait disabled:active:scale-100"
        >
          {finishing ? "Finishing..." : "Finish Workout"}
        </button>
      )}

      <button
        onClick={cancelWorkout}
        disabled={cancelling}
        className="w-full rounded-2xl border border-rose-900/80 px-5 py-4 text-base font-semibold text-rose-300 hover:bg-rose-950 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-wait disabled:active:scale-100"
      >
        {cancelling ? "Cancelling..." : "Cancel Workout"}
      </button>

      {actionError && <div className="text-xs text-rose-400">{actionError}</div>}

      <button
        onClick={onDone}
        className="w-full rounded-xl border border-slate-700 px-4 py-3.5 text-sm text-slate-400 hover:bg-slate-900 hover:text-slate-200 transition-colors font-medium"
      >
        Take me to Home Page
      </button>
    </div>
  );
}
