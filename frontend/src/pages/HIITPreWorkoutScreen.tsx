import { useEffect, useState } from "react";
import { api } from "../api";
import type { BenchmarkResults, WorkoutTemplate } from "../types";
import { formatWeight, getUnitsPreference } from "../utils/units";
import WarmupScreen from "./WarmupScreen";

/**
 * ADR-032: HIIT-only pre-workout summary module.
 *
 * Routed by the loaded template's track (App.tsx). Owns the ADR-031
 * last-attempt recap and shows the ADR-029/041 Rx standards, the
 * ADR-034/053 significance (verse/passage plus the owner's commentary) and
 * the ADR-036 per-attempt conditions, atmosphere/feel/injury text and quick
 * tags. Offers the shared WarmupScreen before starting the session.
 * Shared Home, History, tab bar, auth and the single View union stay.
 */
export default function HIITPreWorkoutScreen({
  templateId,
  onStart,
  onBack,
}: {
  templateId: number;
  onStart: (sessionId: number) => void;
  onBack: () => void;
}) {
  const [template, setTemplate] = useState<WorkoutTemplate | null>(null);
  const [recap, setRecap] = useState<BenchmarkResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [showWarmup, setShowWarmup] = useState(false);
  const [mood, setMood] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const quickTags = ["tired", "good", "sore", "strong", "off day"];
  const toggleTag = (tag: string) =>
    setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]));

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const tpl = await api.getTemplate(templateId);
        if (cancelled) return;
        setTemplate(tpl);
        if (tpl.benchmark_workout_id) {
          const results = await api.getBenchmarkResults(tpl.benchmark_workout_id);
          if (!cancelled) setRecap(results);
        }
      } catch (err) {
        console.error("[HIITPreWorkoutScreen] failed to load recap", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [templateId]);

  const start = async () => {
    setStarting(true);
    try {
      const session = await api.createSession({
        template_id: templateId,
        pre_workout_mood: mood,
        pre_workout_tags: tags,
      });
      await api.createCoachMessage({
        session_id: session.id,
        role: "pre_workout",
        content: `Pre-workout check-in: mood="${mood}" tags=${JSON.stringify(tags)}. HIIT benchmark session.`,
      });
      onStart(session.id);
    } catch (err) {
      console.error("[HIITPreWorkoutScreen] failed to start session", err);
      setStarting(false);
    }
  };

  if (loading) return <div className="text-center text-slate-500 py-10">Loading...</div>;
  if (showWarmup) return <WarmupScreen onComplete={() => setShowWarmup(false)} />;

  const last = recap?.results?.[0] ?? null;
  const rx = recap?.workout?.rx_standards ?? null;
  const verse = recap?.workout?.significance ?? null;
  const commentary = recap?.workout?.commentary ?? null;
  const coachNotes = recap?.workout?.coach_notes ?? null;
  let conditions: { movements?: Record<string, { sets?: Array<{ weight?: number | null; reps?: number | null; distance?: number | null }> }>; duration_seconds?: number } = {};
  let resultTags: string[] = [];
  try {
    conditions = last?.conditions ? JSON.parse(last.conditions) : {};
    resultTags = last?.tags ? JSON.parse(last.tags) : [];
  } catch { /* malformed JSON from an older result — show what we can */ }

  const nameMap: Record<string, string> = {};
  for (const ex of template?.exercises ?? []) nameMap[String(ex.id)] = ex.name;
  const units = getUnitsPreference();

  const daysAgo = last
    ? Math.floor((Date.now() - new Date(last.completed_at).getTime()) / 86400000)
    : null;
  const duration = conditions.duration_seconds != null
    ? `${Math.max(1, Math.round(conditions.duration_seconds / 60))} min`
    : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight">Ready?</h2>
        <button onClick={onBack} className="text-sm text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded-lg hover:bg-slate-800/50">
          Back
        </button>
      </div>

      <div className="text-center">
        <h3 className="text-lg font-semibold text-slate-100">{template?.name || "HIIT Workout"}</h3>
        <p className="text-xs text-slate-500 mt-1">
          {template?.hiit_format === "amrap"
            ? `AMRAP ${template.time_limit_seconds ? Math.floor(template.time_limit_seconds / 60) : 10}:00`
            : template?.hiit_format === "for_rounds"
              ? `For Rounds — ${template?.round_count || 4} rounds`
              : "HIIT session"}
        </p>
      </div>

      {/* ADR-060 layout: Verse, Commentary, Coach Notes, Rx, then history. */}
      {/* ADR-034/053: verse/passage + commentary are attached content, not part of the standard. */}
      {verse && (
        <div className="rounded-2xl border border-indigo-800/60 bg-indigo-950/30 p-4">
          <div className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest">Verse / Passage</div>
          <div className="text-sm text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">{verse}</div>
        </div>
      )}
      {commentary && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest">Commentary</div>
          <div className="text-sm text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">{commentary}</div>
        </div>
      )}
      {/* ADR-060: personal touch + what this workout measures. Attached content. */}
      {coachNotes && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest">Coach Notes</div>
          <div className="text-sm text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">{coachNotes}</div>
        </div>
      )}

      {/* ADR-029/041: the Rx standard is part of the fixed definition. */}
      {rx && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest">Rx standards</div>
          <div className="text-sm text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">{rx}</div>
        </div>
      )}

      {/* ADR-036/044: the last-time summary only; no progression suggestion. */}
      {last ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-400">Last time</div>
            <div className="text-[10px] text-slate-500">
              {daysAgo != null ? `${daysAgo} day${daysAgo === 1 ? "" : "s"} ago` : ""}
              {duration ? ` · ${duration}` : ""}
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <div className="text-2xl font-bold text-slate-100">{last.score || "—"}</div>
            {last.delta != null && (
              <div className={`text-xs font-semibold ${last.delta >= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                {last.delta >= 0 ? "+" : ""}{last.delta} vs previous
              </div>
            )}
            <div className="text-[10px] text-slate-500">{last.scaling}</div>
          </div>

          {Object.keys(conditions.movements ?? {}).length > 0 && (
            <div className="space-y-1 border-t border-slate-800 pt-3">
              {Object.entries(conditions.movements ?? {}).map(([id, data]) => {
                const sets = data.sets ?? [];
                const totalReps = sets.reduce((a, s) => a + (s.reps || 0), 0);
                const topWeight = sets.reduce((a, s) => Math.max(a, s.weight || 0), 0);
                // ADR-055: 0 was entered deliberately as bodyweight, so never
                // render it as a lifted load; otherwise format in user units.
                const bodyweight = sets.length > 0 && sets.every((s) => !s.weight);
                return (
                  <div key={id} className="flex items-center justify-between text-xs text-slate-400">
                    <span>{nameMap[id] || `Exercise ${id}`}</span>
                    <span>{sets.length} rounds · {totalReps} reps{bodyweight ? " · bodyweight" : topWeight ? ` · ${formatWeight(topWeight, units)}` : ""}</span>
                  </div>
                );
              })}
            </div>
          )}

          {last.atmosphere && (
            <div className="border-t border-slate-800 pt-3">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">How it felt</div>
              <div className="text-sm text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">{last.atmosphere}</div>
            </div>
          )}
          {resultTags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {resultTags.map((tag) => (
                <span key={tag} className="rounded-full border border-slate-700 px-3 py-1 text-[11px] text-slate-400">{tag}</span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-sm text-slate-400">
          {template?.benchmark_workout_id
            ? "First time doing this workout. This result becomes your baseline."
            : "Freestyle HIIT template — last-time recap lands with plan step 6."}
        </div>
      )}

      <div className="space-y-2">
        <label className="text-sm font-semibold">How are you feeling?</label>
        <textarea
          value={mood}
          onChange={(e) => setMood(e.target.value)}
          placeholder="Tired but ready, sore from yesterday, feeling strong..."
          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-colors resize-none"
          rows={3}
        />
      </div>
      <div className="space-y-3">
        <label className="text-sm font-semibold">Quick Tags</label>
        <div className="flex flex-wrap gap-2">
          {quickTags.map((tag) => (
            <button
              key={tag}
              onClick={() => toggleTag(tag)}
              className={`rounded-full px-4 py-2 text-xs font-semibold border transition-all ${
                tags.includes(tag)
                  ? "bg-indigo-600 border-indigo-500 text-white"
                  : "border-slate-700 text-slate-400 hover:border-slate-600"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={() => setShowWarmup(true)}
        className="w-full rounded-2xl bg-indigo-600 px-5 py-4 text-base font-semibold hover:bg-indigo-500 active:scale-[0.98] transition-all"
      >
        Start Warmup
      </button>

      <button
        onClick={start}
        disabled={starting}
        className="w-full rounded-2xl bg-amber-600 px-5 py-4 text-base font-semibold hover:bg-amber-500 active:scale-[0.98] transition-all disabled:opacity-60"
      >
        {starting ? "Starting..." : "Start Workout"}
      </button>
    </div>
  );
}
