import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { BenchmarkWorkout, BenchmarkResults } from "../types";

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

function scalingOptions(workout: BenchmarkWorkout): string[] {
  const options = ["rx"];
  if (workout.scaling_options) {
    try {
      const parsed = JSON.parse(workout.scaling_options);
      if (Array.isArray(parsed)) {
        for (const value of parsed) {
          const name = String(value);
          if (name !== "rx" && !options.includes(name)) options.push(name);
        }
      }
    } catch {
      // malformed curation data is ignored; rx is always available
    }
  }
  return options;
}

function formatDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
}

function formatDelta(delta: number | null): string {
  if (delta === null) return "First result";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${Math.round(delta * 100) / 100}`;
}

export default function BenchmarkScreen({ onBack, onStartWorkout }: {
  onBack?: () => void;
  onStartWorkout?: (templateId: number) => void;
} = {}) {
  const [workouts, setWorkouts] = useState<BenchmarkWorkout[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [selected, setSelected] = useState<BenchmarkWorkout | null>(null);
  const [results, setResults] = useState<BenchmarkResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scaling, setScaling] = useState("rx");
  const [score, setScore] = useState("");
  const [scoreValue, setScoreValue] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);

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

  const loadResults = useCallback(async (workout: BenchmarkWorkout) => {
    setSelected(workout);
    setResults(null);
    setScaling("rx");
    try {
      setResults(await api.getBenchmarkResults(workout.id));
    } catch (e) {
      setError((e as Error)?.message || String(e));
    }
  }, []);

  const visible = filter === "all" ? workouts : workouts.filter((w) => w.group_type === filter);

  const submit = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await api.createBenchmarkResult(selected.id, {
        scaling,
        score: score || undefined,
        score_value: scoreValue === "" ? undefined : Number(scoreValue),
        notes: notes || undefined,
      });
      setScore("");
      setScoreValue("");
      setNotes("");
      setResults(await api.getBenchmarkResults(selected.id));
      setError(null);
    } catch (e) {
      setError((e as Error)?.message || String(e));
    } finally {
      setSaving(false);
    }
  };

  const startWorkout = async () => {
    if (!selected || !onStartWorkout) return;
    setStarting(true);
    try {
      // ADR-030: instantiate the curated definition into this user's own
      // doable HIIT template, then hand off to the normal start-workout flow.
      const tpl = await api.instantiateBenchmarkWorkout(selected.id);
      onStartWorkout(tpl.id);
      setError(null);
    } catch (e) {
      setError((e as Error)?.message || String(e));
    } finally {
      setStarting(false);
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
        Repeatable HIIT workouts are fixed tests: log a result, then retest the same workout to see the delta.
        Places and Names are repeatable workouts; Seasons are quarterly benchmarks. Deltas only compare the same scaling.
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
      {loading && <div className="text-xs text-slate-500">Loading benchmarks…</div>}
      {!loading && visible.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-400 leading-relaxed">
          No benchmark workouts yet. Definitions are curated by the owner in a separate workout-building session,
          so this catalogue ships empty — the app does not invent workout names or loads.
        </div>
      )}

      <div className="space-y-2">
        {visible.map((w) => (
          <button
            key={w.id}
            onClick={() => void loadResults(w)}
            className={`w-full text-left rounded-2xl border p-4 transition-colors ${
              selected?.id === w.id
                ? "border-indigo-500 bg-indigo-950/40"
                : "border-slate-800 bg-slate-900/50 hover:border-slate-600"
            }`}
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
          </button>
        ))}
      </div>

      {selected && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-1">Retest history</div>
            <div className="text-sm font-bold text-slate-100">{selected.name}</div>
          </div>
          {onStartWorkout && (
            <button
              onClick={() => void startWorkout()}
              disabled={starting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {starting ? "Preparing workout…" : "Start this workout"}
            </button>
          )}

          {results && results.results.length > 0 ? (
            <div className="space-y-2">
              {results.results.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-slate-300">{formatDate(r.completed_at)}</div>
                    <div className="text-[10px] uppercase tracking-widest text-slate-500">{r.scaling}</div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <div className="text-sm font-semibold text-slate-100">{r.score ?? (r.score_value ?? "—")}</div>
                    <div className={`text-xs font-medium ${r.delta === null ? "text-slate-500" : r.delta < 0 ? "text-emerald-400" : "text-amber-400"}`}>
                      {formatDelta(r.delta)}
                    </div>
                  </div>
                  {r.notes && <div className="text-[11px] text-slate-500 mt-1">{r.notes}</div>}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-500">No results logged yet. Log your first attempt below.</div>
          )}

          <div className="border-t border-slate-800 pt-3 space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">Log a result</div>
            <select
              value={scaling}
              onChange={(e) => setScaling(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200"
            >
              {scalingOptions(selected).map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <input
              value={score}
              onChange={(e) => setScore(e.target.value)}
              placeholder="Score (e.g. 5:30, 12 rounds, 225 lbs)"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600"
            />
            <input
              value={scoreValue}
              onChange={(e) => setScoreValue(e.target.value)}
              inputMode="decimal"
              placeholder="Numeric score (used for the delta)"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600"
            />
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600"
            />
            <button
              onClick={() => void submit()}
              disabled={saving}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save result"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
