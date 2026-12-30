import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { BenchmarkWorkout } from "../types";

const GROUP_LABELS: Record<string, string> = {
  place: "Places",
  name: "Names",
  season: "Seasons",
};

/** ADR-064 refinement: short workout-type kicker for each Daily Bread tile. */
function workoutTypeLabel(w: BenchmarkWorkout): string {
  let def: Record<string, unknown> = {};
  try { def = JSON.parse(w.definition || "{}") as Record<string, unknown>; } catch { /* use group_type */ }
  const fmt = def.hiit_format;
  if (fmt === "amrap") {
    const secs = Number(def.time_limit_seconds || 0);
    return secs > 0 ? `AMRAP ${Math.round(secs / 60)}m` : "AMRAP";
  }
  if (fmt === "for_rounds") {
    const rounds = Number(def.round_count || 0);
    return rounds > 0 ? `For Rounds · ${rounds}` : "For Rounds";
  }
  if (w.group_type === "place") return "Traditional Strength";
  if (w.group_type === "season") return "Season";
  return "Benchmark";
}

export default function BenchmarkScreen({ onBack, onStartWorkout }: {
  onBack?: () => void;
  onStartWorkout?: (templateId: number) => void;
} = {}) {
  const [workouts, setWorkouts] = useState<BenchmarkWorkout[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<number | null>(null);

  const loadCatalogue = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api.getBenchmarkWorkouts();
      setWorkouts(rows ?? []);
      setError(null);
    } catch (e) {
      setError((e as Error)?.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadCatalogue(); }, [loadCatalogue]);

  const visible = filter === "all" ? workouts : workouts.filter((w) => w.group_type === filter);

  const startWorkout = async (workout: BenchmarkWorkout) => {
    if (!onStartWorkout || startingId !== null) return;
    setStartingId(workout.id);
    try {
      // ADR-030/066: instantiate the curated definition into this user's own
      // doable template, then hand off to the Ready screen. Results are bound
      // automatically from the finished session — no manual result logging.
      const tpl = await api.instantiateBenchmarkWorkout(workout.id);
      onStartWorkout(tpl.id);
      setError(null);
    } catch (e) {
      setError((e as Error)?.message || String(e));
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          {/* ADR-064: The Exodus is the program; Daily Bread is the workout list. */}
          <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">The Exodus</div>
          <h2 className="text-xl font-bold text-slate-100">Daily Bread</h2>
        </div>
        {onBack && (
          <button onClick={onBack} className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300">
            Back
          </button>
        )}
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">
        Daily Bread is the workout of the day in The Exodus. Tap a workout to see its verse, commentary,
        coach notes and Rx standards on the Ready screen, then start it. Your result is captured
        automatically when you finish, so retests compare the same scaling.
      </p>

      <div className="flex flex-wrap gap-2">
        {["all", "place", "name", "season"].map((key) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === key
                ? "bg-indigo-600 text-white"
                : "border border-slate-700 bg-slate-900 text-slate-300"
            }`}
          >
            {key === "all" ? "All" : GROUP_LABELS[key]}
          </button>
        ))}
      </div>

      {error && <div className="rounded-xl border border-rose-800 bg-rose-950/40 p-3 text-xs text-rose-200">{error}</div>}
      {loading && <div className="text-xs text-slate-500">Loading Daily Bread…</div>}
      {!loading && visible.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-400 leading-relaxed">
          No workouts yet. Definitions are curated by the owner in a separate workout-building session,
          so this catalogue ships empty — the app does not invent workout names or loads.
        </div>
      )}

      <div className="space-y-2">
        {visible.map((w) => (
          <button
            key={w.id}
            onClick={() => void startWorkout(w)}
            disabled={startingId !== null}
            className="w-full text-left rounded-2xl border border-slate-800 bg-slate-900/50 p-4 transition-colors hover:border-slate-600 disabled:opacity-60"
          >
            {/* ADR-064 refinement: name, then workout type, then bulleted Rx standards. */}
            <div className="text-sm font-semibold text-slate-100">{w.name}</div>
            <div className="text-[10px] font-semibold tracking-widest text-indigo-400 mt-1">{workoutTypeLabel(w)}</div>
            {w.rx_standards && (
              <div className="mt-2 space-y-1">
                {w.rx_standards.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line, i) => (
                  <div key={i} className="flex gap-2 text-[11px] leading-relaxed text-slate-400">
                    <span className="text-indigo-400">•</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            )}
            {startingId === w.id && (
              <div className="text-[11px] text-indigo-300 mt-2">Preparing workout…</div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
