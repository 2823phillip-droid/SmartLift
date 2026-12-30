import { useEffect, useState } from "react";
import { api } from "../api";
import type { SessionHistory, SetLog } from "../types";
import { lbsToKg, getUnitsPreference, formatDistance, formatAvgSpeed, formatDuration } from "../utils/units";
import WarmupScreen from "./WarmupScreen";

interface RecapSet {
  weight: number;
  reps: number;
  effort: number | null;
  formQuality: string | null;
  /** ADR-059: distance-based sets carry Time + Distance instead. */
  isDistance?: boolean;
  distanceMeters?: number;
  timeSeconds?: number;
  avgSpeed?: string;
  line?: string;
}

interface RecapExercise {
  name: string;
  setsDone: number;
  setsTarget: number;
  topWeight: number;
  topReps: number;
  topEffort: number | null;
  avgEffort: number | null;
  volume: number;
  hitTarget: boolean;
  feltHard: boolean;
  feltEasy: boolean;
  /** ADR-058: worst logged form quality across last time's sets, for history. */
  formQuality: string | null;
  /** ADR-059: distance-based recap line (distance · time · avg speed). */
  topLine: string | null;
  sets: RecapSet[];
}

const formQualityLabel = (value: number | null): string | null => {
  if (value == null) return null;
  if (value === 0) return "Clean";
  if (value === 1) return "Struggled";
  return "Broke";
};

export default function PreWorkoutScreen({
  templateId,
  onStart,
  onBack,
}: {
  templateId: number;
  onStart: (sessionId: number) => void;
  onBack: () => void;
}) {
  const [mood, setMood] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [blockState, setBlockState] = useState<{ block_mode: string; phase: string; week_number: number; phase_description?: string } | null>(null);
  const [recap, setRecap] = useState<{
    daysAgo: number | null;
    duration: string | null;
    totalSets: number;
    totalVolume: number;
    avgEffort: number | null;
    exercises: RecapExercise[];
    vibe: string;
    hasHistory: boolean;
    /** ADR-058: a Place's last-attempt picture for the pre-workout summary. */
    isPlace: boolean;
    preMood: string | null;
    preTags: string[];
    preNotes: string | null;
    postNotes: string | null;
    significance: string | null;
    commentary: string | null;
    coachNotes: string | null;
    rxStandards: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [showWarmup, setShowWarmup] = useState(false);

  const quickTags = ["tired", "good", "sore", "strong", "off day"];
  const toggleTag = (tag: string) => setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]));

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        // Fetch template to determine track and whether this is a curated Place.
        let templateType: string | null = null;
        let isPlace = false;
        let significance: string | null = null;
        let commentary: string | null = null;
        let coachNotes: string | null = null;
        let rxStandards: string | null = null;
        try {
          const tpl = await api.getTemplate(templateId);
          templateType = tpl.type;
          isPlace = tpl.type === "strength" && tpl.benchmark_workout_id != null;
          if (isPlace && tpl.benchmark_workout_id != null) {
            // ADR-056: curated content also belongs on the strength Ready screen.
            const info = await api.getBenchmarkResults(tpl.benchmark_workout_id);
            significance = info.workout.significance;
            commentary = info.workout.commentary;
            coachNotes = info.workout.coach_notes;
            rxStandards = info.workout.rx_standards;
          }
        } catch (e) {
          console.error("[PreWorkoutScreen] Failed to fetch template:", e);
        }

        // Fetch block-state for the FOUNDATION pill (freestyle strength only).
        // ADR-041/058: a Place has no phase engine or phase vocabulary.
        if (templateType === "strength" && !isPlace) {
          try {
            const bs = await api.getBlockState();
            setBlockState({ block_mode: bs.block_mode, phase: bs.phase, week_number: bs.week_number, phase_description: bs.phase_description });
          } catch (e) {
            console.error("[PreWorkoutScreen] Failed to fetch block-state:", e);
          }
        }

        const sessions = await api.getSessions();
        if (cancelled) return;

        const last = sessions.find((s: SessionHistory) => s.template_id === templateId && s.ended_at != null && s.status === "completed");

        if (!last) {
          const incomplete = sessions.find((s: SessionHistory) => s.template_id === templateId && s.ended_at == null && s.status !== "cancelled");
          const hasAny = sessions.some((s: SessionHistory) => s.template_id === templateId);
          let vibe = hasAny
            ? "You haven't finished this workout yet. Let's change that today."
            : "First time doing this workout. Let's build your baseline. Focus on form and show up.";
          if (incomplete) {
            vibe = `You have an unfinished session from ${Math.floor((Date.now() - new Date(incomplete.started_at).getTime()) / 86400000)} days ago. You can pick up where you left off or start fresh.`;
          }
          setRecap({
            daysAgo: null,
            duration: null,
            totalSets: 0,
            totalVolume: 0,
            avgEffort: null,
            exercises: [],
            vibe,
            hasHistory: false,
            isPlace,
            preMood: null,
            preTags: [],
            preNotes: null,
            postNotes: null,
            significance,
            commentary,
            coachNotes,
            rxStandards,
          });
          setLoading(false);
          return;
        }

        const [logs, exercises] = await Promise.all([
          api.getSessionSetLogs(last.id),
          api.getExercises(templateId),
        ]);
        if (cancelled) return;

        const nameMap: Record<number, string> = {};
        const targetMap: Record<number, number> = {};
        const measurementMap: Record<number, string | null> = {};
        for (const ex of exercises) {
          nameMap[ex.id] = ex.name;
          targetMap[ex.id] = ex.reps_target;
          measurementMap[ex.id] = ex.measurement_type ?? null;
        }

        const byExercise: Record<number, SetLog[]> = {};
        for (const log of logs) {
          if (!byExercise[log.exercise_entry_id]) byExercise[log.exercise_entry_id] = [];
          byExercise[log.exercise_entry_id].push(log);
        }

        const units = getUnitsPreference();
        const toDisplayWeight = (lbs: number) => (units === "imperial" ? lbs : lbsToKg(lbs));

        const exercisesRecap: RecapExercise[] = [];
        let totalVolume = 0;
        let totalEffort = 0;
        let effortCount = 0;
        let hardCount = 0;
        let easyCount = 0;

        for (const [entryId, sets] of Object.entries(byExercise)) {
          const eid = Number(entryId);
          const isDistanceSet = measurementMap[eid] === "distance";
          sets.sort((a, b) => a.set_index - b.set_index);
          const topSet = sets.reduce((a, b) => (b.actual_weight || 0) > (a.actual_weight || 0) ? b : a, sets[0]);
          const efforts = sets.filter((s) => s.effort != null).map((s) => s.effort as number);
          const rawAvgEffort = efforts.length
            ? efforts.reduce((a, b) => a + b, 0) / efforts.length
            : null;
          // ADR-059: distance sets are time + distance, so they do not
          // contribute weight × reps volume; avg speed is their metric.
          const exVolume = isDistanceSet ? 0 : sets.reduce((a, b) => a + (b.actual_weight || 0) * (b.actual_reps || 0), 0);
          const repsTarget = targetMap[eid] || 8;
          const hitTarget = topSet.actual_reps != null && topSet.actual_reps >= repsTarget;
          const feltHard = (topSet.effort != null && topSet.effort >= 4);
          const feltEasy = (topSet.effort != null && topSet.effort <= 2);

          totalVolume += toDisplayWeight(exVolume);
          totalEffort += efforts.reduce((a, b) => a + b, 0);
          effortCount += efforts.length;
          if (feltHard) hardCount++;
          if (feltEasy) easyCount++;

          const formQualities = sets.filter((s) => s.form_quality != null).map((s) => s.form_quality as number);
          const formQuality = formQualities.length
            ? formQualityLabel(Math.max(...formQualities))
            : null;
          const recapSets: RecapSet[] = sets.map((s) => {
            const distanceMeters = s.actual_weight || 0;
            const timeSeconds = s.actual_reps || 0;
            const base: RecapSet = {
              weight: isDistanceSet ? 0 : toDisplayWeight(s.actual_weight || 0),
              reps: isDistanceSet ? 0 : (s.actual_reps || 0),
              effort: s.effort ?? null,
              formQuality: formQualityLabel(s.form_quality ?? null),
            };
            if (!isDistanceSet) return base;
            const avgSpeed = formatAvgSpeed(distanceMeters, timeSeconds, units);
            return {
              ...base,
              isDistance: true,
              distanceMeters,
              timeSeconds,
              avgSpeed,
              line: `${formatDistance(distanceMeters, units)} · ${formatDuration(timeSeconds)} · avg ${avgSpeed}`,
            };
          });

          exercisesRecap.push({
            name: nameMap[eid] || `Exercise ${eid}`,
            setsDone: sets.length,
            setsTarget: sets.length,
            topWeight: isDistanceSet ? 0 : toDisplayWeight(topSet.actual_weight || 0),
            topReps: topSet.actual_reps || 0,
            topEffort: topSet.effort ?? null,
            avgEffort: rawAvgEffort != null ? Math.round(rawAvgEffort * 10) / 10 : null,
            volume: Math.round(toDisplayWeight(exVolume)),
            hitTarget,
            feltHard,
            feltEasy,
            formQuality,
            topLine: isDistanceSet
              ? `${formatDistance(topSet.actual_weight || 0, units)} · ${formatDuration(topSet.actual_reps || 0)} · avg ${formatAvgSpeed(topSet.actual_weight || 0, topSet.actual_reps || 0, units)}`
              : null,
            sets: recapSets,
          });
        }

        const avgEffort = effortCount ? Math.round((totalEffort / effortCount) * 10) / 10 : null;
        const daysAgo = Math.floor((Date.now() - new Date(last.started_at).getTime()) / 86400000);

        let vibe = "";
        if (exercisesRecap.length === 0) {
          vibe = "You started this workout last time but didn't log any sets. Let's change that today.";
        } else if (hardCount > exercisesRecap.length / 2) {
          vibe = "You pushed hard last session. Today is about matching that intensity.";
        } else if (easyCount > exercisesRecap.length / 2) {
          vibe = "Last time felt manageable — there's room to push harder today.";
        } else if (avgEffort != null && avgEffort >= 3.5) {
          vibe = "Solid effort last time. Let's match or beat it.";
        } else {
          vibe = "Decent session last time. Let's build on it.";
        }

        let duration: string | null = null;
        if (last.ended_at) {
          const mins = Math.round((new Date(last.ended_at).getTime() - new Date(last.started_at).getTime()) / 60000);
          duration = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
        }

        setRecap({
          daysAgo,
          duration,
          totalSets: logs.length,
          totalVolume: Math.round(totalVolume),
          avgEffort,
          exercises: exercisesRecap,
          vibe,
          hasHistory: true,
          isPlace,
          preMood: last.pre_workout_mood ?? null,
          preTags: last.pre_workout_tags ?? [],
          preNotes: last.pre_workout_notes ?? null,
          postNotes: last.post_workout_notes ?? null,
          significance,
          commentary,
          coachNotes,
          rxStandards,
        });
      } catch (err) {
        setRecap({
          daysAgo: null,
          duration: null,
          totalSets: 0,
          totalVolume: 0,
          avgEffort: null,
          exercises: [],
          vibe: "Could not load last session recap right now.",
          hasHistory: false,
          isPlace: false,
          preMood: null,
          preTags: [],
          preNotes: null,
          postNotes: null,
          significance: null,
          commentary: null,
          coachNotes: null,
          rxStandards: null,
        });
        console.error("[PreWorkoutScreen] recap failed", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [templateId]);

  const start = async () => {
    setStarting(true);
    const session = await api.createSession({
      template_id: templateId,
      pre_workout_mood: mood,
      pre_workout_tags: tags,
    });
    await api.createCoachMessage({
      session_id: session.id,
      role: "pre_workout",
      content: `Pre-workout check-in: mood="${mood}" tags=${JSON.stringify(tags)}. ${recap?.vibe || "Let's go."}`,
    });
    onStart(session.id);
  };

  if (loading) return <div className="text-center text-slate-500 py-10">Loading...</div>;

  if (showWarmup) {
    return <WarmupScreen onComplete={() => setShowWarmup(false)} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight">Ready?</h2>
        <button
          onClick={onBack}
          className="text-sm text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded-lg hover:bg-slate-800/50"
        >
          Back
        </button>
      </div>

      {/* Phase context — pulled from backend, frontend is model-agnostic */}
      {blockState && blockState.phase_description && (
        <div className="rounded-2xl border border-indigo-800 bg-indigo-950/40 px-4 py-3.5">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest">
              {blockState.block_mode?.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
            </div>
            <div className="text-[10px] text-indigo-500">
              Week {blockState.week_number}
            </div>
          </div>
          <div className="text-sm text-slate-300 mt-2 leading-relaxed">
            {blockState.phase_description}
          </div>
        </div>
      )}

      {/* ADR-060 layout: Verse, Commentary, Coach Notes, Rx, then history. */}
      {/* ADR-056/060: curated content on the strength Ready screen for Places. */}
      {recap?.isPlace && (recap.rxStandards || recap.significance || recap.commentary || recap.coachNotes) && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
          {recap.significance && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">Verse / Passage</div>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">{recap.significance}</p>
            </div>
          )}
          {recap.commentary && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">Commentary</div>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">{recap.commentary}</p>
            </div>
          )}
          {recap.coachNotes && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">Coach Notes</div>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">{recap.coachNotes}</p>
            </div>
          )}
          {recap.rxStandards && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">Rx standards</div>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">{recap.rxStandards}</p>
            </div>
          )}
        </div>
      )}

      {/* ADR-058: history below the curated content (ADR-060 layout order). */}
      <div className="rounded-2xl border border-indigo-800/60 bg-indigo-950/30 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <div className="text-xs text-indigo-400 font-semibold uppercase tracking-wider">Coach Recap</div>
        </div>

        {!recap?.hasHistory ? (
          <p className="text-sm text-indigo-200 leading-relaxed">{recap?.vibe}</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-indigo-200 leading-relaxed">
              You last did this workout <span className="text-indigo-100 font-semibold">{recap.daysAgo === 0 ? "today" : recap.daysAgo === 1 ? "yesterday" : `${recap.daysAgo} days ago`}</span>
              {!recap.isPlace && recap.duration && <span className="text-indigo-300"> · lasted {recap.duration}</span>}
              {" · "}
              <span className="text-indigo-100 font-semibold">{recap.totalSets} sets</span>
              {" · "}
              avg effort <span className="text-indigo-100 font-semibold">{recap.avgEffort != null ? `E${recap.avgEffort}/10` : "not logged"}</span>
              {" · "}
              <span className="text-indigo-100 font-semibold">{recap.totalVolume.toLocaleString()}</span> {recap.isPlace ? "volume (Σ weight × reps)" : "lbs total volume"}
            </p>

            <div className="space-y-1.5">
              {recap.exercises.map((ex) => (
                <div key={ex.name} className="flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="text-indigo-100 font-semibold">{ex.name}</span>
                    <span className="text-indigo-300 ml-1.5">{ex.setsDone} sets</span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-indigo-200">
                      {ex.topLine ? ex.topLine
                        : ex.topWeight > 0 ? `${Math.round(ex.topWeight)} lbs × ${ex.topReps}` : "bodyweight"}
                    </div>
                    <div className="text-indigo-400 mt-0.5">
                      effort {ex.avgEffort != null ? `E${ex.avgEffort}/10` : "not logged"}
                      {ex.feltHard && <span className="text-rose-300 ml-1">· felt hard</span>}
                      {ex.feltEasy && <span className="text-emerald-300 ml-1">· felt easy</span>}
                      {ex.formQuality && <span className="text-indigo-300 ml-1">· form: {ex.formQuality}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-indigo-300 leading-relaxed pt-1 border-t border-indigo-800/50">
              {recap.vibe}
            </p>
          </div>
        )}
      </div>

      {/* ADR-058: the Place's pre-workout summary gives a clear picture of how
          the last attempt went — weight & reps per set, effort, form quality,
          and every pre/post note. Not time based; no rest or clock shown. */}
      {recap?.isPlace && recap.hasHistory && (
        <div className="rounded-2xl border border-indigo-800/60 bg-indigo-950/30 p-4 space-y-3">
          <div className="text-xs text-indigo-400 font-semibold uppercase tracking-wider">Last time — full picture</div>
          {recap.exercises.map((ex) => (
            <div key={ex.name} className="rounded-xl border border-indigo-800/40 bg-indigo-950/20 p-3">
              <div className="text-xs font-semibold text-indigo-100">{ex.name}</div>
              <div className="mt-2 space-y-1">
                {ex.sets.map((s, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-[11px] text-indigo-300">
                    <span>Set {i + 1} · {s.line ? s.line : `${Math.round(s.weight)} × ${s.reps} reps`}</span>
                    <span>
                      {s.effort != null ? `E${s.effort}/10` : "effort not logged"}
                      {s.formQuality ? ` · ${s.formQuality}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {(recap.preMood || recap.preNotes || recap.preTags.length > 0 || recap.postNotes) && (
            <div className="space-y-2 pt-2 border-t border-indigo-800/50">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">Notes from last time</div>
              {recap.preMood && <p className="text-xs text-indigo-200 leading-relaxed">How I felt: {recap.preMood}</p>}
              {recap.preNotes && <p className="text-xs text-indigo-200 leading-relaxed">Pre-workout: {recap.preNotes}</p>}
              {recap.preTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {recap.preTags.map((t) => (
                    <span key={t} className="rounded-full border border-indigo-800/60 px-2 py-0.5 text-[10px] text-indigo-300">{t}</span>
                  ))}
                </div>
              )}
              {recap.postNotes && <p className="text-xs text-indigo-200 leading-relaxed">Post-workout: {recap.postNotes}</p>}
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        <label className="text-sm font-semibold">How are you feeling?</label>
        <textarea
          value={mood}
          onChange={(e) => setMood(e.target.value)}
          placeholder="Tired but ready, sore from yesterday, feeling strong..."
          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm
                     placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-colors resize-none"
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
        onClick={() => setShowWarmup(true)}
        className="w-full rounded-2xl bg-indigo-600 px-5 py-4 text-base font-semibold
                   hover:bg-indigo-500 active:scale-[0.98] transition-all shadow-lg shadow-indigo-900/30"
      >
        Start Warmup
      </button>

      <button
        onClick={start}
        disabled={starting}
        className="w-full rounded-2xl bg-emerald-600 px-5 py-4 text-base font-semibold
                   hover:bg-emerald-500 active:scale-[0.98] transition-all shadow-lg shadow-emerald-900/30
                   disabled:opacity-60 disabled:cursor-wait disabled:active:scale-100"
      >
        {starting ? "Starting..." : "Start Workout"}
      </button>
    </div>
  );
}
