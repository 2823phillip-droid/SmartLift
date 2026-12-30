import { useEffect, useState } from "react";
import { api } from "../api";
import type { ExerciseEntry, WorkoutTemplate } from "../types";
import { formatDistance, formatWeight, fromDisplayDistance, fromDisplayWeight, getUnitsPreference, toDisplayDistance, toDisplayWeight, weightInputPlaceholder, distanceInputPlaceholder, distanceUnitLabel } from "../utils/units";

type RoundRow = { actual_reps: number; actual_distance: number };

/**
 * ADR-032: HIIT-only post-workout summary module.
 *
 * Routed by the loaded template's track (App.tsx). Owns HIIT result logging
 * (AMRAP / For Rounds) and the ADR-036 per-attempt capture: atmosphere/feel/
 * injury text and quick tags, sent with the scaling choice on the
 * amrap-result PATCH. No progression model and no phase vocabulary. ADR-055:
 * weight is required on every round row (0 = bodyweight, scored as 1 lb
 * nominal by the backend) and is converted at the display boundary.
 */
export default function HIITPostWorkoutScreen({
  sessionId,
  templateId,
  onDone,
}: {
  sessionId: number;
  templateId: number | null;
  onDone: () => void;
}) {
  const [template, setTemplate] = useState<WorkoutTemplate | null>(null);
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [rounds, setRounds] = useState<Record<number, number | undefined>>({});
  // ADR-055: one required weight per exercise, visible before any rounds are
  // entered. Stored in display units; converted once on save.
  const [weights, setWeights] = useState<Record<number, number | undefined>>({});
  const [roundData, setRoundData] = useState<Record<number, RoundRow[]>>({});
  const [scaling, setScaling] = useState("rx");
  const [scalings, setScalings] = useState<string[]>(["rx"]);
  const [atmosphere, setAtmosphere] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quickTags = ["energized", "gym busy", "felt strong", "shoulder tight", "off day", "sore"];
  const toggleTag = (tag: string) =>
    setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]));

  useEffect(() => {
    if (templateId == null) return;
    api.getTemplate(templateId).then(async (tpl) => {
      setTemplate(tpl);
      if (tpl.benchmark_workout_id) {
        try {
          const rows = await api.getBenchmarkWorkouts();
          const def = rows.find((w) => w.id === tpl.benchmark_workout_id);
          const options = ["rx"];
          if (def?.scaling_options) {
            const parsed = JSON.parse(def.scaling_options);
            if (Array.isArray(parsed)) {
              for (const value of parsed) {
                const name = String(value);
                if (name !== "rx" && !options.includes(name)) options.push(name);
              }
            }
          }
          setScalings(options);
        } catch { /* malformed curation data is ignored */ }
      }
    }).catch(() => {});
    api.getExercises(templateId).then(setExercises).catch(() => {});
  }, [templateId]);

  // Defaults come from the fixed definition; the user can change every value.
  useEffect(() => {
    if (!exercises.length) return;
    // ADR-055: pre-fill a prescribed load in display units; otherwise leave
    // it empty so 0 (bodyweight) is a deliberate entry, not a silent default.
    setWeights((prev) => {
      const next = { ...prev };
      for (const ex of exercises) {
        if (!(ex.id in next)) next[ex.id] = ex.start_weight > 0 ? toDisplayWeight(ex.start_weight) : undefined;
      }
      return next;
    });
    setRoundData((prev) => {
      const next = { ...prev };
      for (const ex of exercises) {
        const count = rounds[ex.id] || 0;
        const existing = next[ex.id] || [];
        if (existing.length !== count) {
          const planned = (() => {
            try { return JSON.parse(ex.per_set_data || "[]")[0] || {}; } catch { return {}; }
          })();
          next[ex.id] = Array.from({ length: count }, () => ({
            actual_reps: ex.reps_target,
            actual_distance: toDisplayDistance(planned.distance || 0),
          }));
        }
      }
      return next;
    });
  }, [rounds, exercises]);

  const save = async () => {
    if (!template || saving) return;
    setSaving(true);
    setError(null);
    try {
      const result: Record<number, { rounds: number; rounds_data: Array<{ actual_weight: number; actual_reps: number; actual_distance: number }> }> = {};
      for (const ex of exercises) {
        const count = rounds[ex.id] || 0;
        const rows = (roundData[ex.id] || []).slice(0, count);
        // ADR-055: weight is required per exercise (0 = bodyweight), and is
        // written onto every round row so the backend can score each one.
        const weight = weights[ex.id];
        if (count > 0 && (weight === undefined || weight < 0)) {
          setError("Enter a weight for every exercise (0 = bodyweight / no added load).");
          setSaving(false);
          return;
        }
        result[ex.id] = {
          rounds: count,
          rounds_data: rows.map((r) => ({
            actual_weight: fromDisplayWeight(weight ?? 0),
            actual_reps: r.actual_reps,
            actual_distance: fromDisplayDistance(r.actual_distance),
          })),
        };
      }
      await api.updateSessionAmrapResult(sessionId, {
        amrap_result: JSON.stringify(result),
        scaling,
        atmosphere: atmosphere.trim() || undefined,
        tags: tags.length ? tags : undefined,
      });
      await api.endSession(sessionId);
      onDone();
    } catch (err) {
      console.error("[HIITPostWorkoutScreen] save failed", err);
      setError("Could not save the result. Try again.");
      setSaving(false);
    }
  };

  const isAmrap = template?.hiit_format === "amrap";
  const units = getUnitsPreference();

  return (
    <div className="space-y-5">
      <div className="text-center">
        <h2 className="text-2xl font-bold tracking-tight">Workout Summary</h2>
        <p className="text-xs text-slate-500 mt-1">
          {template?.name || "HIIT Workout"} · {isAmrap
            ? `AMRAP ${template?.time_limit_seconds ? Math.floor(template.time_limit_seconds / 60) : 10}:00`
            : `For Rounds — ${template?.round_count || 4} rounds`}
        </p>
      </div>

      <div className="space-y-3">
        {exercises.map((ex) => {
          const planned = (() => {
            try { return JSON.parse(ex.per_set_data || "[]")[0] || {}; } catch { return {}; }
          })();
          const isDistance = planned.distance && planned.distance > 0;
          const isBodyweight = !ex.start_weight || ex.start_weight === 0;
          const count = rounds[ex.id] ?? 0;
          return (
            <div key={ex.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-slate-100">{ex.name}</div>
                <div className="text-xs text-slate-500">
                  {isDistance
                    ? `Planned: ${formatDistance(planned.distance, units)} per round`
                    : isBodyweight
                      ? `Planned: ${ex.reps_target} reps/round`
                      : `Planned: ${formatWeight(ex.start_weight, units)} x ${ex.reps_target} reps/round`}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider">Rounds</label>
                  <input
                    type="number" min={0}
                    value={rounds[ex.id] ?? ""}
                    onChange={(e) => setRounds((prev) => ({ ...prev, [ex.id]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-center focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider">Weight used ({weightInputPlaceholder(units)})</label>
                  <input
                    type="number" min={0}
                    value={weights[ex.id] ?? ""}
                    onChange={(e) => setWeights((prev) => ({ ...prev, [ex.id]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                    placeholder={weightInputPlaceholder(units)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-center focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div className="text-[10px] text-slate-500">Weight is required · 0 = bodyweight / no added load</div>
              {count > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-700/50">
                  {Array.from({ length: count }, (_, i) => {
                    const row = roundData[ex.id]?.[i] || { actual_reps: 0, actual_distance: 0 };
                    const update = (patch: Partial<RoundRow>) =>
                      setRoundData((prev) => ({
                        ...prev,
                        [ex.id]: (prev[ex.id] || []).map((r, idx) => (idx === i ? { ...r, ...patch } : r)),
                      }));
                    return (
                      <div key={i} className="rounded-xl border border-slate-700 bg-slate-900/30 p-3">
                        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Round {i + 1}</div>
                        <div className="grid grid-cols-1 gap-2">
                          {isDistance ? (
                            <div className="space-y-1">
                              <label className="text-[10px] text-slate-500 uppercase tracking-wider">Distance ({distanceUnitLabel(units)})</label>
                              <input type="number" value={row.actual_distance ?? ""} onChange={(e) => update({ actual_distance: Number(e.target.value) || 0 })}
                                placeholder={distanceInputPlaceholder(units)}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-center focus:outline-none focus:border-amber-500" />
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <label className="text-[10px] text-slate-500 uppercase tracking-wider">Reps</label>
                              <input type="number" value={row.actual_reps ?? ""} onChange={(e) => update({ actual_reps: Number(e.target.value) || 0 })}
                                placeholder="Reps"
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-center focus:outline-none focus:border-amber-500" />
                            </div>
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

      {template?.benchmark_workout_id && scalings.length > 1 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-2">Benchmark scaling</div>
          <select value={scaling} onChange={(e) => setScaling(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200">
            {scalings.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <div className="text-[11px] text-slate-500 mt-1">Your score is compared only with previous results at the same scaling.</div>
        </div>
      )}

      {/* ADR-036: atmosphere / feel / injury free text and quick tags. */}
      <div className="space-y-2">
        <label className="text-sm font-semibold">How did it feel? Any injuries or notes about the atmosphere?</label>
        <textarea value={atmosphere} onChange={(e) => setAtmosphere(e.target.value)} rows={3}
          placeholder="Felt strong, gym was busy, left shoulder tight..."
          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 resize-none" />
      </div>
      <div className="space-y-3">
        <label className="text-sm font-semibold">Quick Tags</label>
        <div className="flex flex-wrap gap-2">
          {quickTags.map((tag) => (
            <button key={tag} onClick={() => toggleTag(tag)}
              className={`rounded-full px-4 py-2 text-xs font-semibold border transition-all ${
                tags.includes(tag) ? "bg-indigo-600 border-indigo-500 text-white" : "border-slate-700 text-slate-400 hover:border-slate-600"
              }`}>{tag}</button>
          ))}
        </div>
      </div>

      {error && <div className="text-sm text-red-400">{error}</div>}
      <button onClick={save} disabled={saving}
        className="w-full rounded-2xl bg-amber-600 px-5 py-4 text-base font-semibold hover:bg-amber-500 disabled:opacity-60">
        {saving ? "Saving..." : "Save Result"}
      </button>
    </div>
  );
}
