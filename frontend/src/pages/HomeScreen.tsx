import { useMemo, useState, useEffect } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { GripVertical } from "lucide-react";
import { api, withRetry } from "../api";
import type { ExerciseNameProgressResponse, PhaseStatus, VolumeStats } from "../types";
import ProgressWidget from "../components/ProgressWidget";
import BodyWeightWidget from "../components/BodyWeightWidget";
import { getUnitsPreference, toDisplayWeight, type UnitsPreference } from "../utils/units";

const WIDGETS_KEY = "askeo.widgets";

/** ADR-067: read-only Home sections; empty sections show an invitation. */
const EXODUS_INVITE = "Want to try Exodus? A workout Program built and designed to combine your spiritual and physical fitness journey.";
const COACH_INVITE = "Looking for something more Traditional? Build your own workouts and let our digital Coach help you progress using various progression models.";

function formatResultDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
}

/** Volume is canonical lbs·reps; convert once at the display boundary. */
function formatVolume(valueLbsReps: number, units: UnitsPreference): string {
  const value = toDisplayWeight(valueLbsReps, units);
  const unit = units === "metric" ? "kg" : "lbs";
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k ${unit}`;
  return `${Math.round(value).toLocaleString()} ${unit}`;
}

const DAILY_QUOTES = [
  "Your lift, upgraded.",
  "Discipline is doing what needs to be done, even if you don't feel like it.",
  "The only bad workout is the one that didn't happen.",
  "Strength doesn't come from what you can do. It comes from overcoming the things you once thought you couldn't.",
  "Small daily improvements are the key to staggering long-term results.",
  "Don't stop when you're tired. Stop when you're done.",
  "Your body can stand almost anything. It's your mind that you have to convince.",
  "Progress, not perfection.",
  "The pain you feel today will be the strength you feel tomorrow.",
  "Fall in love with the process and the results will come.",
  "Motivation gets you started. Habit keeps you going.",
  "You don't have to be extreme, you just have to be consistent.",
  "Every rep counts. Every session matters.",
  "Be stronger than your excuses.",
  "What seems impossible today will one day be your warm-up.",
  "The only way to define your limits is by going beyond them.",
  "Success starts with self-discipline.",
  "Train insane or remain the same.",
  "Your only limit is you.",
  "Don't wish for it. Work for it.",
  "Great things never came from comfort zones.",
  "Wake up with determination. Go to bed with satisfaction.",
  "The harder you work for something, the greater you'll feel when you achieve it.",
  "Doubt kills more dreams than failure ever will.",
  "You are what you repeatedly do. Excellence is not an event, it's a habit.",
];

function getDailyQuote(): string {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  const d = String(today.getDate()).padStart(2, "0");
  const key = `${y}-${m}-${d}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
  }
  return DAILY_QUOTES[Math.abs(hash) % DAILY_QUOTES.length];
}

function loadWidgets(): Widget[] {
  try {
    const raw = localStorage.getItem(WIDGETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Widget[];
  } catch {
    return [];
  }
}

function saveWidgets(next: Widget[]) {
  try {
    localStorage.setItem(WIDGETS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

type Timeframe = "week" | "3m" | "6m" | "1y" | "5y" | "all";

const TIMEFRAMES: { key: Timeframe; label: string }[] = [
  { key: "week", label: "Week" },
  { key: "3m", label: "3 Months" },
  { key: "6m", label: "6 Months" },
  { key: "1y", label: "1 Year" },
  { key: "5y", label: "5 Years" },
  { key: "all", label: "All" },
];

const TIMEFRAME_MS: Record<Timeframe, number> = {
  week: 7 * 24 * 60 * 60 * 1000,
  "3m": 90 * 24 * 60 * 60 * 1000,
  "6m": 180 * 24 * 60 * 60 * 1000,
  "1y": 365 * 24 * 60 * 60 * 1000,
  "5y": 1825 * 24 * 60 * 60 * 1000,
  all: Infinity,
};

function filterPoints(points: { date: string; weight: number; reps: number }[], timeframe: Timeframe) {
  if (timeframe === "all") return points;
  const cutoff = Date.now() - TIMEFRAME_MS[timeframe];
  return points.filter((p) => new Date(p.date).getTime() >= cutoff);
}

export type Widget = {
  name: string;
  points: { date: string; weight: number; reps: number }[];
  seeded?: boolean;
};

type View =
  | "home"
  | "workouts"
  | "build_workout"
  | "templates"
  | "template_editor"
  | "pre_workout"
  | "active_workout"
  | "post_workout"
  | "history"
  | "settings"
  | "library"
  | "profile"
  | "login"
  | "signup"
  | "debug_log"
  | "questionnaire"
  | "transition_history"
  | "custom_builder"
  | "timer"
  | "reminders"
  | "cardio";

export default function HomeScreen({ onNavigate }: { onNavigate?: (view: View) => void } = {}) {
  const navigate = onNavigate || (() => {});
  const [widgets, setWidgets] = useState<Widget[]>(loadWidgets);
  const [allExercises, setAllExercises] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [addingName, setAddingName] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [timeframe, setTimeframe] = useState<Timeframe>("all");
  const [streak, setStreak] = useState<number | null>(null);
  const [volumeStats, setVolumeStats] = useState<VolumeStats | null>(null);
  const [phaseStatus, setPhaseStatus] = useState<PhaseStatus | null>(null);
  const [loadPct, setLoadPct] = useState<number | null>(null);
  const [deloadMode, setDeloadMode] = useState<string | null>(null);
  const [phaseRec, setPhaseRec] = useState<{ current_phase: string; recommended_phase: string; reason: string; confidence: string; should_switch: boolean } | null>(null);
  // ADR-067: no program flag — section state is read from live, read-only data.
  const [sectionsLoading, setSectionsLoading] = useState(true);
  const [exodusSummary, setExodusSummary] = useState<{ name: string; score: string | null; completed_at: string; retests: number } | null>(null);
  const [coachActive, setCoachActive] = useState(false);

  const filteredWidgets = useMemo(
    () => widgets.map((w) => ({ ...w, points: filterPoints(w.points, timeframe) })),
    [widgets, timeframe]
  );

  useEffect(() => {
    saveWidgets(widgets);
  }, [widgets]);

  const refreshWidgets = async (names: string[]) => {
    setWidgetRefreshRunning(true);
    const results = await Promise.all(
      names.map((name) =>
        withRetry(() => api.getExerciseNameProgress(name), { retries: 3, baseDelayMs: 500 }).catch(
          (err) => {
            setLastError(`Widget refresh failed for ${name}: ${(err as Error)?.message || String(err)}`.slice(0, 200));
            return null;
          }
        )
      )
    );
    setWidgets((prev) =>
      prev.map((w, idx) => {
        const fresh = results[idx];
        if (!fresh || fresh.points.length === 0) return w;
        return { name: fresh.name, points: fresh.points, seeded: fresh.seeded };
      })
    );
    setWidgetRefreshRunning(false);
  };

  useEffect(() => {
    const names = widgets.map((w) => w.name);
    if (names.length > 0) {
      refreshWidgets(names);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatsLoading(true);
    Promise.all([
      withRetry(() => api.getVolumeStats(), { retries: 3, baseDelayMs: 500 }),
      withRetry(() => api.getPhaseStatus(), { retries: 3, baseDelayMs: 500 }),
      withRetry(() => api.getStreak(), { retries: 3, baseDelayMs: 500 }),
      withRetry(() => api.getCoachState(), { retries: 3, baseDelayMs: 500 }),
      withRetry(() => api.getPhaseRecommendation(), { retries: 3, baseDelayMs: 500 }),
      withRetry(() => api.getProgressionTrack(), { retries: 3, baseDelayMs: 500 }),
    ]).then(([volume, phase, s, coach, rec, track]) => {
      if (cancelled) return;
      setVolumeStats(volume ?? null);
      // ADR-026: the server decides whether phase vocabulary belongs here.
      setPhaseStatus(track && track.progression_enabled === false ? null : (phase ?? null));
      setStreak((s as any)?.streak ?? null);
      setLoadPct((coach as any)?.coach_load_pct ?? null);
      setDeloadMode((coach as any)?.coach_deload_mode ?? null);
      setPhaseRec(rec || null);
      setStatsLoading(false);
    }).catch((err) => {
      if (cancelled) return;
      setStatsLoading(false);
      const msg = (err as Error)?.message || String(err);
      if (!/load failed|network error|cors|failed to fetch|AUTH_TIMEOUT/i.test(msg)) {
        setLastError(msg.slice(0, 300));
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      // ADR-067: participation comes from data, never a profile flag.
      // ADR-065 filters /api/templates to personal templates only, so a
      // personal template is a clean coach-lane signal. Benchmark results
      // are the Exodus-lane signal; both endpoints are read-only.
      try {
        const rows = await api.getBenchmarkWorkouts();
        const lists = await Promise.all(
          (rows ?? []).map((w) => api.getBenchmarkResults(w.id).catch(() => null))
        );
        const entries: Array<{ name: string; score: string | null; completed_at: string }> = [];
        (rows ?? []).forEach((w, i) => {
          const list = lists[i];
          if (list) {
            for (const r of list.results) {
              entries.push({
                name: w.name,
                score: r.score ?? (r.score_value !== null ? String(r.score_value) : null),
                completed_at: r.completed_at,
              });
            }
          }
        });
        entries.sort((a, b) => b.completed_at.localeCompare(a.completed_at));
        if (!cancelled) {
          setExodusSummary(entries.length ? { ...entries[0], retests: entries.length } : null);
        }
      } catch { /* leave the invitation in place */ }
      try {
        const tpls = await api.getTemplatesAcrossAll();
        if (!cancelled) setCoachActive(Array.isArray(tpls) && tpls.length > 0);
      } catch { /* leave the invitation in place */ }
      if (!cancelled) setSectionsLoading(false);
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  const addedNames = useMemo(() => new Set(widgets.map((w) => w.name)), [widgets]);

  const loadProgress = async (name: string): Promise<Widget | null> => {
    setAddingName(name);
    try {
      const resp: ExerciseNameProgressResponse = await api.getExerciseNameProgress(name);
      if (resp.points.length === 0) return null;
      return { name: resp.name, points: resp.points, seeded: resp.seeded };
    } catch (e) {
      setLastError(String(e).slice(0, 160));
      return null;
    } finally {
      setAddingName(null);
    }
  };

  const addWidget = async (name: string) => {
    const w = await loadProgress(name);
    if (!w) return;
    setWidgets((prev) => [...prev, w]);
    setOpen(false);
  };

  const removeWidget = (name: string) => setWidgets((prev) => prev.filter((w) => w.name !== name));

  const activeIds = useMemo(() => new Set(filteredWidgets.map((w) => w.name)), [filteredWidgets]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const [isDragActive, setIsDragActive] = useState(false);
  const [widgetRefreshRunning, setWidgetRefreshRunning] = useState(false);

  function handleDragStart() {
    setIsDragActive(true);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setIsDragActive(false);
    if (!over || active.id === over.id) return;
    setWidgets((prev) => {
      const visible = prev.filter((w) => activeIds.has(w.name));
      const hidden = prev.filter((w) => !activeIds.has(w.name));
      const newVisible = arrayMove(visible, visible.findIndex((w) => w.name === active.id), visible.findIndex((w) => w.name === over.id));
      return [...newVisible, ...hidden];
    });
  }

  function handleDragCancel() {
    setIsDragActive(false);
  }

  const sortableItems = useMemo(() => filteredWidgets.map((w) => w.name), [filteredWidgets]);

  // Load all distinct exercise names once for the picker
  const loadPicker = async () => {
    setLastError(null);
    try {
      const items: string[] = await api.getExerciseNames();
      setAllExercises(items);
      setOpen(true);
    } catch (e) {
      setLastError(String(e).slice(0, 160));
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-indigo-800/60 bg-gradient-to-br from-indigo-950 to-slate-950 p-6 relative overflow-hidden">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-2">Askeo</div>
        <h2 className="text-3xl font-bold tracking-tight mb-1">{getDailyQuote()}</h2>
        <p className="text-slate-400 text-sm">Track progress at a glance. Add widgets below.</p>
      </div>

      {/* ADR-067: global tiles stay global — no lane scoping, no flag. */}
      <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Your training at a glance</div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1">Streak</div>
          <div className="text-xl font-bold">{streak !== null ? `${streak} day${streak === 1 ? '' : 's'}` : (statsLoading ? '...' : '--')}</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1">Load</div>
          <div className="text-xl font-bold">{loadPct !== null ? `${loadPct}%` : (statsLoading ? '...' : '--')}</div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                (loadPct ?? 0) >= 100
                  ? "bg-amber-400"
                  : (loadPct ?? 0) >= 70
                  ? "bg-orange-400"
                  : "bg-indigo-400"
              }`}
              style={{ width: `${Math.min(100, loadPct ?? 0)}%` }}
            />
          </div>
              {deloadMode && (
                <div className="text-[10px] text-slate-500 mt-1.5">
                  Deload: {deloadMode === "ai_driven" ? "AI Driven" : "Calendar"}
                </div>
              )}
        </div>
      </div>

      {/* Volume tile: weekly, previous week, average week, lifetime total. */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-3">Volume</div>
        <div className="grid grid-cols-2 gap-3">
          {([
            ["This week", volumeStats?.this_week],
            ["Previous week", volumeStats?.previous_week],
            ["Average week", volumeStats?.average_weekly],
            ["Total", volumeStats?.total],
          ] as const).map(([label, value]) => (
            <div key={label}>
              <div className="text-[10px] text-slate-500 mb-0.5">{label}</div>
              <div className="text-base font-semibold text-slate-200">
                {value !== undefined && value !== null
                  ? formatVolume(value, getUnitsPreference())
                  : (statsLoading ? "..." : "--")}
              </div>
            </div>
          ))}
        </div>
        {volumeStats && volumeStats.previous_week > 0 && (
          <div className="text-[10px] text-slate-500 mt-3">
            {(() => {
              const delta = ((volumeStats.this_week - volumeStats.previous_week) / volumeStats.previous_week) * 100;
              return `${delta >= 0 ? "+" : ""}${delta.toFixed(0)}% vs last week`;
            })()}
          </div>
        )}
        <div className="text-[10px] text-slate-600 mt-2">
          Calendar weeks (Mon–Sun), warmups excluded. Volume is weight × reps.
        </div>
      </div>

      {/* ADR-067: two read-only sections, no program flag. Section state is
          derived from live, read-only data (benchmark results / personal
          templates), never stored on the profile. */}
      <section className="space-y-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">The Exodus</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Your spiritual and physical fitness journey</div>
        </div>
        {sectionsLoading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-500">Loading…</div>
        ) : exodusSummary ? (
          <div className="rounded-2xl border border-indigo-800/60 bg-indigo-950/30 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-2">Your last Daily Bread</div>
            <div className="text-lg font-bold text-slate-100">{exodusSummary.name}</div>
            <div className="text-sm text-slate-300 mt-1">{exodusSummary.score ?? "—"}</div>
            <div className="text-[11px] text-slate-500 mt-2">
              {formatResultDate(exodusSummary.completed_at)} · {exodusSummary.retests} result{exodusSummary.retests === 1 ? "" : "s"} logged
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-2">Invitation</div>
            <p className="text-xs text-slate-300 leading-relaxed">{EXODUS_INVITE}</p>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">Coach Progression</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Traditional training with progression models</div>
        </div>
        {coachActive && phaseStatus && phaseStatus.progression_enabled !== false && (
          <div className="rounded-2xl border border-indigo-800/60 bg-indigo-950/30 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-2">Current Phase</div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-lg font-bold text-slate-100">
                {phaseStatus.block_mode.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
              </div>
              <div className="text-xs font-semibold text-indigo-300 shrink-0">
                Week {phaseStatus.week_number} of {phaseStatus.min_weeks}
              </div>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-400 transition-all"
                style={{ width: `${Math.min(100, (phaseStatus.week_number / phaseStatus.min_weeks) * 100)}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 mt-2">
              {!phaseStatus.anchored
                ? "Complete your first workout to start the phase clock."
                : phaseStatus.pending_phase_change
                  ? `${phaseStatus.next_block.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())} starts ${phaseStatus.workout_week_start.charAt(0).toUpperCase() + phaseStatus.workout_week_start.slice(1)} ${phaseStatus.phase_change_effective ?? ""}`
                  : phaseStatus.is_last_week
                    ? `Last week — ${phaseStatus.next_block.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())} can start ${phaseStatus.workout_week_start.charAt(0).toUpperCase() + phaseStatus.workout_week_start.slice(1)} ${phaseStatus.earliest_transition ?? ""}`
                    : `Earliest next phase: ${phaseStatus.workout_week_start.charAt(0).toUpperCase() + phaseStatus.workout_week_start.slice(1)} ${phaseStatus.earliest_transition ?? ""}`}
            </div>
          </div>
        )}
        {!coachActive && !sectionsLoading && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-2">Invitation</div>
            <p className="text-xs text-slate-300 leading-relaxed">{COACH_INVITE}</p>
          </div>
        )}
        {coachActive && phaseRec && phaseRec.should_switch && (
          <div className="rounded-2xl border border-indigo-800 bg-indigo-950/40 p-5 space-y-3">
            <div className="text-xs text-indigo-400 font-semibold uppercase tracking-widest">Coach Recommendation</div>
            <div className="text-sm text-slate-200">
              Consider switching from <span className="font-semibold capitalize">{phaseRec.current_phase}</span> to{" "}
              <span className="font-semibold capitalize text-indigo-300">{phaseRec.recommended_phase}</span> progression.
            </div>
            <div className="text-xs text-slate-400 leading-relaxed">{phaseRec.reason}</div>
            <div className="flex gap-2">
              <button
                onClick={() => setPhaseRec(null)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 active:scale-[0.98] transition-all"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </section>

      {lastError && !statsLoading && (
        <div className="rounded-xl border border-rose-800 bg-rose-950/40 p-3 text-xs text-rose-300">
          STATS_DIAG: {lastError}
        </div>
      )}

      <BodyWeightWidget timeframe={timeframe} />

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate("timer")}
          className="rounded-2xl border border-slate-700 bg-slate-900 p-4 text-left hover:border-indigo-500/60 active:scale-[0.98] transition-all"
        >
          <div className="text-sm font-semibold text-slate-200">Timer</div>
          <div className="text-[11px] text-slate-500 mt-1">Countdown / stretching</div>
        </button>
        <button
          onClick={() => navigate("reminders")}
          className="rounded-2xl border border-slate-700 bg-slate-900 p-4 text-left hover:border-indigo-500/60 active:scale-[0.98] transition-all"
        >
          <div className="text-sm font-semibold text-slate-200">Reminders</div>
          <div className="text-[11px] text-slate-500 mt-1">Supplements & to-dos</div>
        </button>
        <button
          onClick={() => navigate("cardio")}
          className="rounded-2xl border border-slate-700 bg-slate-900 p-4 text-left hover:border-indigo-500/60 active:scale-[0.98] transition-all"
        >
          <div className="text-sm font-semibold text-slate-200">Cardio</div>
          <div className="text-[11px] text-slate-500 mt-1">Log runs, walks, rides</div>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {TIMEFRAMES.map((t) => (
          <button
            key={t.key}
            onClick={() => setTimeframe(t.key)}
            className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              timeframe === t.key
                ? "bg-indigo-600 text-white"
                : "border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Widgets */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold px-1">Goals</div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => refreshWidgets(widgets.map((w) => w.name))}
              disabled={widgetRefreshRunning || widgets.length === 0}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-800 bg-slate-900/60 text-slate-300 hover:text-slate-200 transition-colors disabled:opacity-60"
            >
              {widgetRefreshRunning ? "Refreshing..." : "Refresh"}
            </button>
            <button
              onClick={loadPicker}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-indigo-800 bg-indigo-950/40 text-indigo-200 hover:border-indigo-500/60 transition-colors"
            >
              + Add Widget
            </button>
          </div>
        </div>

        {widgets.length === 0 && !open && (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/20 p-6 text-center">
            <div className="text-xs text-slate-600">Tap "+ Add Widget" to track an exercise.</div>
            <div className="text-[11px] text-slate-700 mt-1">Bench Press, Squat, Deadlift, etc.</div>
          </div>
        )}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={handleDragCancel} modifiers={[restrictToVerticalAxis]}>
          <SortableContext items={sortableItems} strategy={verticalListSortingStrategy}>
            <div className="grid grid-cols-1 gap-3">
              {filteredWidgets.map((w) => (
                <SortableWidget key={w.name} id={w.name} widget={w} onRemove={() => removeWidget(w.name)} isCompact={isDragActive} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>

      {/* Picker bottom sheet */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-lg rounded-t-3xl border-t border-x border-slate-800 bg-slate-950 p-5 max-h-[80vh] flex flex-col">
            <div className="text-sm font-semibold mb-3">Pick an exercise</div>
            <div className="space-y-2 overflow-y-auto flex-1 pr-1">
              {allExercises.map((name) => {
                const canAdd = !addedNames.has(name);
                const loading = addingName === name;
                return (
                  <button
                    key={name}
                    disabled={!canAdd}
                    onClick={() => addWidget(name)}
                    className={`w-full rounded-2xl border px-4 py-3 text-left transition-colors ${
                      canAdd ? "border-slate-800 bg-slate-900/50 hover:border-indigo-500/60" : "border-slate-900 bg-slate-900/30 text-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold">{name}</div>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {!canAdd ? "Added" : loading ? "Loading..." : "Add"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <button onClick={() => setOpen(false)} className="mt-4 w-full rounded-xl border border-slate-800 py-3 text-sm text-slate-400 hover:text-slate-200 transition-colors">Close</button>
            {lastError && <div className="mt-2 text-xs text-rose-400">{lastError}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function SortableWidget({ id, widget, onRemove, isCompact }: { id: string; widget: Widget; onRemove: () => void; isCompact?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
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
        {isCompact ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold px-1">{widget.name}</div>
          </div>
        ) : (
          <ProgressWidget widget={widget} onRemove={onRemove} units={getUnitsPreference()} />
        )}
      </div>
    </div>
  );
}
