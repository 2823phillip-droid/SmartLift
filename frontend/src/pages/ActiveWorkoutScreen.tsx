import { useEffect, useState, useRef, useMemo } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { api, withRetry } from "../api";
import type { ExerciseEntry, SetLog, WorkoutTemplate, SetSuggestion, SessionTarget } from "../types";
import { SortableExerciseCard } from "./SortableExerciseCard";
import { type Prescription, type WorkloadStatus } from "../rules";
import {
  getUnitsPreference, toDisplayWeight, fromDisplayWeight,
  fromDisplayDistance, formatWeight, formatDistance,
} from "../utils/units";
import { resolveMediaUrl } from "../api";

export default function ActiveWorkoutScreen({
  sessionId,
  templateId,
  onEnd,
}: {
  sessionId: number;
  templateId: number;
  onEnd?: (summary?: {
    exerciseOrder: number[];
    setsTargetChanges: Record<number, number>;
    restOverrides: Record<number, number>;
    weightChanges: Record<number, number>;
    repsChanges: Record<number, number>;
    orderChanged: boolean;
  }) => void;
}) {
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [template, setTemplate] = useState<WorkoutTemplate | null>(null);
  const isAmrap = template?.type === "hiit" && template?.hiit_format === "amrap";
  const isForRounds = template?.type === "hiit" && template?.hiit_format === "for_rounds";
  const [logs, setLogs] = useState<SetLog[]>([]);
  const [globalRest, setGlobalRest] = useState(90);
  const [exerciseRestOverrides, setExerciseRestOverrides] = useState<Record<number, number>>({});
  const [exerciseRestEditing, setExerciseRestEditing] = useState<Record<number, boolean>>({});
  const [exerciseRestDraft, setExerciseRestDraft] = useState<Record<number, string>>({});
  const [workoutStart, setWorkoutStart] = useState<Date | null>(null);
  const [workoutElapsed, setWorkoutElapsed] = useState(0);
  const [timerStarted, setTimerStarted] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);

  // Reset elapsed time when timer is started (so waiting to start doesn't count)
  useEffect(() => {
    if (timerStarted) {
      timerStartTimeRef.current = Date.now();
      setWorkoutElapsed(0);
    }
  }, [timerStarted]);

  // Track pause start time
  useEffect(() => {
    if (timerPaused) {
      pauseStartTimeRef.current = Date.now();
    }
  }, [timerPaused]);

  // Adjust start time on resume to account for pause duration
  useEffect(() => {
    if (!timerPaused && pauseStartTimeRef.current) {
      const pauseDuration = Date.now() - pauseStartTimeRef.current;
      if (timerStartTimeRef.current) {
        timerStartTimeRef.current += pauseDuration;
      }
      pauseStartTimeRef.current = null;
    }
  }, [timerPaused]);
  const [restSeconds, setRestSeconds] = useState<number | null>(null);

  const [expandedExerciseId, setExpandedExerciseId] = useState<number | null>(null);
  const [draftWeight, setDraftWeight] = useState("");
  const autoExpandCompleteRef = useRef(false);
  const [draftReps, setDraftReps] = useState("");
  const [draftTimeSeconds, setDraftTimeSeconds] = useState(0);
  const [draftEffort, setDraftEffort] = useState<number | null>(null);
  const [draftFormQuality, setDraftFormQuality] = useState<number>(0);
  const [notesMap, setNotesMap] = useState<Record<number, string>>({});
  const [showNotesMap, setShowNotesMap] = useState<Record<number, boolean>>({});
  const [addSetExerciseId, setAddSetExerciseId] = useState<number | null>(null);
  const [warmupSetTypes, setWarmupSetTypes] = useState<Record<number, boolean>>({});
  const [displaySetsTarget, setDisplaySetsTarget] = useState<Record<number, number>>({});
  const [lastSessionByExercise, setLastSessionByExercise] = useState<Record<number, {set_index: number; actual_weight: number; actual_reps: number; started_at?: string; effort?: number; form_quality?: number | null}[]>>({});
  const [originalExercises, setOriginalExercises] = useState<ExerciseEntry[]>([]);
  const [isBuildingWorkout, setIsBuildingWorkout] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isLogging, setIsLogging] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState<string | null>(null);
  const [debugMessage, setDebugMessage] = useState<string | null>(null);

  // Advancement popup
  const [showAdvancementPopup, setShowAdvancementPopup] = useState(false);
  const [advancementData, setAdvancementData] = useState<{
    current_block: string;
    next_block: string;
    current_week: number;
    load_pct: number;
    load_met: boolean;
    weekly_volume: number;
    phase_change_effective: string | null;
    message: string;
  } | null>(null);

  // Exercise progression targets (from model_picker/calculate)
  const [exerciseProgression, setExerciseProgression] = useState<
    Record<number, { rep_floor: number; rep_cap: number; should_increase: boolean; suggested_weight: number; next_reps?: number; box_type?: string }>>({});
  const [selectedGroups, setSelectedGroups] = useState<Record<string, number>>({});
  const [showGroupPicker, setShowGroupPicker] = useState<string | null>(null);
  const [pendingGroupExercises, setPendingGroupExercises] = useState<ExerciseEntry[]>([]);

  const restTimerRef = useRef<number | null>(null);
  const restEndTimeRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const timerStartTimeRef = useRef<number | null>(null);
  const pauseStartTimeRef = useRef<number | null>(null);
  const lastLoggedSetRef = useRef<Record<number, SetLog>>({});
  const loggedSetCountRef = useRef<Record<number, number>>({});
  const isBuildingWorkoutRef = useRef(false);
  const expandTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The advancement popup must render BEFORE onEnd() unmounts this screen, so
  // defer the navigation until the user confirms or skips the popup.
  const pendingEndRef = useRef<(() => void) | null>(null);
  // Keep the AMRAP auto-end effect's callback fresh without listing an
  // unstable function in its dependency array.
  const finishWorkoutRef = useRef<() => void>(() => {});

  console.warn("[ActiveWorkoutScreen] Component rendering");

  // Block state
  const [blockState, setBlockState] = useState<{
    block_mode: string;
    week_number: number;
  } | null>(null);

  // Fetch block state on mount (freestyle strength only).
  // ADR-041/058/062: program-side Places have no phase vocabulary or rotation,
  // so no block-state fetch and no FOUNDATION pill for them.
  useEffect(() => {
    if (template?.benchmark_workout_id != null) return;
    console.log("[ActiveWorkoutScreen] Fetching block state...");
    api.getBlockState()
      .then((data: any) => {
        console.log("[ActiveWorkoutScreen] Block state response:", data);
        if (data && data.block_mode) {
          setBlockState({
            block_mode: data.block_mode,
            week_number: data.week_number || 1,
          });
          console.log("[ActiveWorkoutScreen] Block state set:", data.block_mode);
        } else {
          console.log("[ActiveWorkoutScreen] No block_mode in response");
        }
      })
      .catch((err: any) => {
        console.error("[ActiveWorkoutScreen] Block state fetch failed:", err);
      });
  }, [template]);

  const lastSessionFetchedRef = useRef(false);

  // State for local prescriptions (computed on initial load and after each logged set).
  // Initial load computes prescriptions for all exercises from lastSessionByExercise.
  // After logging a set, logSet() updates prescriptions for the current exercise.
  // SortableExerciseCard reads prescriptions[exercise.id] for its suggestion box.
  const [prescriptions, setPrescriptions] = useState<Record<number, Prescription>>({});
  const [sessionTargets, setSessionTargets] = useState<Record<number, { coaching_message: string; session_target: string }>>({});

  // Restore prescriptions from localStorage on mount (survives nav away/back)
  // If prescriptions are already populated, skip the session targets fetch.
  const prescriptionStorageKey = `askeo_prescriptions_${sessionId}`;
  useEffect(() => {
    if (!sessionId) return;
    const saved = localStorage.getItem(prescriptionStorageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Record<number, Prescription>;
        if (Object.keys(parsed).length > 0) {
          setPrescriptions(parsed);
          console.log(`[ActiveWorkoutScreen] Restored prescriptions from storage for session ${sessionId}`);
        }
      } catch {
        localStorage.removeItem(prescriptionStorageKey);
      }
    }
  }, [sessionId]);

  // Persist prescriptions to localStorage whenever they change
  useEffect(() => {
    if (!sessionId || Object.keys(prescriptions).length === 0) return;
    try {
      localStorage.setItem(prescriptionStorageKey, JSON.stringify(prescriptions));
    } catch {
      // ignore storage errors
    }
  }, [prescriptions, sessionId]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [exercisesData, setLogsData, session, setting] = await Promise.all([
          api.getExercises(templateId),
          api.getSessionSetLogs(sessionId),
          api.getSession(sessionId),
          api.getSetting("global_rest_seconds"),
        ]);
        if (cancelled) return;
        setExercises(exercisesData);
        setLogs(setLogsData);

        // Fetch progression targets for exercises
        fetchExerciseProgression(exercisesData);

        const initCounts: Record<number, number> = {};
        const initLast: Record<number, SetLog> = {};
        for (const s of setLogsData) {
          initCounts[s.exercise_entry_id] = (initCounts[s.exercise_entry_id] || 0) + 1;
          initLast[s.exercise_entry_id] = s;
        }
        loggedSetCountRef.current = initCounts;
        lastLoggedSetRef.current = initLast;
        if (setting?.value) {
          setGlobalRest(Number(setting.value));
        }
        if (session?.template_id) {
          const tpl = await api.getTemplate(session.template_id);
          setTemplate(tpl);
        }
        
        if (session?.started_at) {
          const savedStart = localStorage.getItem(`askeo_workout_${sessionId}_start`);
          if (savedStart) {
            const parsed = new Date(savedStart);
            if (!isNaN(parsed.getTime())) {
              setWorkoutStart(parsed);
            }
          }
          if (!workoutStart) {
            setWorkoutStart(new Date(session.started_at));
          }
        } else {
          // Fallback: restore from localStorage if session data unavailable
          const savedStart = localStorage.getItem(`askeo_workout_${sessionId}_start`);
          if (savedStart) {
            const parsed = new Date(savedStart);
            if (!isNaN(parsed.getTime())) {
              setWorkoutStart(parsed);
            }
          }
        }
        // Persist workout start to localStorage for recovery after navigation
        if (workoutStart && sessionId) {
          localStorage.setItem(`askeo_workout_${sessionId}_start`, workoutStart.toISOString());
        }
        setOriginalExercises(exercisesData);

        const uniqueNames = Array.from(new Set(exercisesData.map((e: ExerciseEntry) => e.name))) as string[];
        const lastSessionResults = await Promise.allSettled(
          uniqueNames.map((name: string) => api.getExerciseNameLastSession(name))
        );
        const sessionResolved: Record<number, {set_index: number; actual_weight: number; actual_reps: number; effort?: number; started_at?: string}[]> = {};
        for (const exercise of exercisesData) {
          const idx = uniqueNames.indexOf(exercise.name);
          const result = idx >= 0 ? lastSessionResults[idx] : undefined;
          if (result && result.status === "fulfilled") {
            const data = result.value as any;
            const logs = Array.isArray(data?.logs) ? data.logs : [];
            if (logs.length > 0) sessionResolved[exercise.id] = logs.map((l: any) => ({ set_index: Number(l.set_index), actual_weight: Number(l.actual_weight || 0), actual_reps: Number(l.actual_reps || 0), effort: l.effort ?? undefined, started_at: data?.started_at }));
            else sessionResolved[exercise.id] = [];
          } else {
            sessionResolved[exercise.id] = [];
          }
        }
        setLastSessionByExercise(sessionResolved);
        lastSessionFetchedRef.current = true;
        console.log("[ActiveWorkoutScreen] lastSessionByExercise", sessionResolved);

        // Wait for backend prescriptions before showing workout
        setIsBuildingWorkout(true);
        isBuildingWorkoutRef.current = true;
      } catch (err) {
        if (!cancelled) {
          console.error("[ActiveWorkoutScreen] initial load failed", err);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [sessionId, templateId]);

  // Fetch progression targets for exercises
  const fetchExerciseProgression = async (exercises: ExerciseEntry[]) => {
    console.log("[ActiveWorkoutScreen] Fetching progression for", exercises.length, "exercises...");
    const progression: Record<number, { rep_floor: number; rep_cap: number; should_increase: boolean; suggested_weight: number; next_reps?: number }> = {};
    for (const exercise of exercises) {
      try {
        console.log(`[ActiveWorkoutScreen] Calculating for exercise ${exercise.id} (${exercise.name}), library_id=${exercise.exercise_library_id}`);
        const data = await api.post(`/api/progression/calculate`, {
          exercise_library_id: exercise.exercise_library_id,
        });
        console.log(`[ActiveWorkoutScreen] Calculate response for ${exercise.id}:`, data);
        if (data) {
          progression[exercise.id] = {
            rep_floor: data.rep_floor,
            rep_cap: data.rep_cap,
            should_increase: data.should_increase,
            suggested_weight: data.suggested_weight,
          };
          // Update draft weight for this exercise if it's the first exercise or expanded,
          // but only if the auto-expand hasn't completed yet (to avoid race condition).
          if ((exercise.id === expandedExerciseId || !expandedExerciseId) && !autoExpandCompleteRef.current) {
            // For distance exercises, don't set a default weight - leave it blank
            if (exercise.measurement_type !== 'distance') {
              const displayWeight = Math.round(toDisplayWeight(data.suggested_weight));
              setDraftWeight(String(displayWeight));
            }
            setDraftReps(String(data.rep_floor));
          }
        }
      } catch (err) {
        console.error(`[ActiveWorkoutScreen] Progression fetch failed for ${exercise.id}:`, err);
      }
    }
    console.log("[ActiveWorkoutScreen] Progression data:", progression);
    setExerciseProgression(progression);
  };

  // Dynamic Workout — compute visible exercises and pending groups
  const visibleExercises = useMemo(() => {
    const groups: Record<string, ExerciseEntry[]> = {};
    for (const ex of exercises) {
      const gid = ex.group_id;
      if (!gid) continue;
      (groups[gid] ||= []).push(ex);
    }
    return exercises.filter((ex) => {
      if (!ex.group_id) return true;
      const chosenId = selectedGroups[ex.group_id];
      if (chosenId === undefined) return true; // show all until user picks
      return ex.id === chosenId;
    });
  }, [exercises, selectedGroups]);

  const pendingGroups = useMemo(() => {
    const groups: Record<string, ExerciseEntry[]> = {};
    for (const ex of exercises) {
      const gid = ex.group_id;
      if (!gid) continue;
      (groups[gid] ||= []).push(ex);
    }
    return Object.entries(groups)
      .filter(([, entries]) => entries.length > 1 && selectedGroups[entries[0].group_id!] === undefined)
      .map(([gid, entries]) => ({ groupId: gid, exercises: entries }));
  }, [exercises, selectedGroups]);

  const openGroupPicker = (groupedExercises: ExerciseEntry[]) => {
    const gid = groupedExercises[0].group_id!;
    setPendingGroupExercises(groupedExercises);
    setShowGroupPicker(gid);
  };

  const pickGroupExercise = (entryId: number) => {
    if (!showGroupPicker) return;
    setSelectedGroups((prev) => ({ ...prev, [showGroupPicker]: entryId }));
    setShowGroupPicker(null);
    setPendingGroupExercises([]);
  };

  // Auto-expand the first incomplete exercise once the workout data is loaded.
  // Computes the prescription locally from lastSessionByExercise.
  useEffect(() => {
    (async () => {
      if (!isBuildingWorkout) return;
      if (!exercises || exercises.length === 0) return;
      if (!lastSessionFetchedRef.current) return;

      // Clear the fallback timer — the real data has arrived
      if (expandTimeoutRef.current) {
        clearTimeout(expandTimeoutRef.current);
        expandTimeoutRef.current = null;
      }
      isBuildingWorkoutRef.current = false;

    const targets = exercises.filter((e: ExerciseEntry) =>
      logs.filter((l: SetLog) => l.exercise_entry_id === e.id).length < e.sets_target
    );

    if (targets.length === 0) {
      // All exercises have their full set count logged — fall back to the
      // first exercise so the user can see logs / add extra sets.
      const first = exercises[0];
      if (!first) {
        setIsBuildingWorkout(false);
        isBuildingWorkoutRef.current = false;
        return;
      }
      // Expand the first exercise — it should already have a prescription
      // from the build loop (which uses session targets).
      // If no prescription, the backend failed — leave draft empty.
      setExpandedExerciseId(first.id);
      const p = prescriptions[first.id];
      if (p) {
        const displayWeight = Math.round(toDisplayWeight(p.next_weight));
        setDraftWeight(String(displayWeight));
        setDraftReps(String(p.next_reps));
        const exerciseLogs = logs.filter((l: SetLog) => l.exercise_entry_id === first.id);
        const latestLog = exerciseLogs.length > 0 ? exerciseLogs[exerciseLogs.length - 1] : null;
        setDraftEffort(latestLog?.effort ?? null);
        setDraftFormQuality(0);
        setNotesMap((prev) => ({ ...prev, [first.id]: "" }));
        setShowNotesMap((prev) => ({ ...prev, [first.id]: false }));
        console.log("[ActiveWorkoutScreen] auto-expand (from prescription)", displayWeight, "x", p.next_reps, "source:", p.source);
      } else {
        // No prescription — backend failed or session targets empty
        setDraftWeight("");
        setDraftReps("");
        setDraftEffort(null);
        setDraftFormQuality(0);
        setNotesMap((prev) => ({ ...prev, [first.id]: "" }));
        setShowNotesMap((prev) => ({ ...prev, [first.id]: false }));
        console.log("[ActiveWorkoutScreen] auto-expand (no prescription — backend may have failed)");
      }
      setIsBuildingWorkout(false);
      isBuildingWorkoutRef.current = false;
      return;
    }

    // If prescriptions are already populated (restored from localStorage after nav back),
    // skip the session targets fetch — re-fetching would overwrite updated prescriptions
    // with the original session targets.
    let sessionTargetsData: SessionTarget[] = [];
    if (Object.keys(prescriptions).length > 0) {
      console.log("[ActiveWorkoutScreen] Prescriptions already loaded, skipping session targets fetch");
      // Prescriptions restored from localStorage — mark building as complete
      setIsBuildingWorkout(false);
      isBuildingWorkoutRef.current = false;
    } else {
      // Fetch session targets from backend first — these provide the
      // model-specific weight, reps, and coaching messages for all exercises.
      // Frontend does NOT compute prescriptions locally — relies entirely on backend.
      console.log("[ActiveWorkoutScreen] Fetching session targets...");
      let targetsMap: Record<number, { coaching_message: string; session_target: string; suggested_weight: number; rep_floor: number; rep_cap: number; next_reps?: number }> = {};
      try {
        sessionTargetsData = await api.getSessionTargets(sessionId);
        console.log("[ActiveWorkoutScreen] Session targets received:", sessionTargetsData.length, "exercises");
        for (const t of sessionTargetsData) {
          targetsMap[t.exercise_id] = {
            coaching_message: t.coaching_message,
            session_target: t.session_target ?? "",
            suggested_weight: t.suggested_weight,
            rep_floor: t.rep_floor,
            rep_cap: t.rep_cap,
            next_reps: t.next_reps,
          };
        }
      } catch (err) {
        console.error("[ActiveWorkoutScreen] Failed to fetch session targets — prescriptions will be empty", err);
      }

      // Update sessionTargets state for FOUNDATION pill and other uses
      setSessionTargets(targetsMap);

      // Build prescriptions from session targets only.
      // No local fallback — if backend fails, prescriptions stay empty.
      const newPrescriptions: Record<number, Prescription> = {};
      let expanded = false;
      for (const target of sessionTargetsData) {
        const targetData = targetsMap[target.exercise_id];
        if (targetData) {
          // next_weight is canonical lbs — convert only when showing it.
          newPrescriptions[target.exercise_id] = {
            next_weight: Math.round(targetData.suggested_weight * 10) / 10,
            next_reps: targetData.next_reps ?? targetData.rep_floor,
            next_sets: target.sets_target ?? 3,
            rest_seconds: target.rest_seconds ?? 90,
            coaching_message: targetData.coaching_message,
            session_target: targetData.session_target ?? "",
            workload_status: "moderate" as WorkloadStatus,
            prescription_type: "foundation",
            is_deload: false,
            source: "backend",
          };
        }

        if (!expanded && newPrescriptions[target.exercise_id]) {
          const p = newPrescriptions[target.exercise_id];
          const displayWeight = Math.round(toDisplayWeight(p.next_weight));
          setDraftWeight(String(displayWeight));
          setDraftReps(String(p.next_reps));
          setDraftEffort(null);
          setDraftFormQuality(0);
          setNotesMap((prev) => ({ ...prev, [target.exercise_id]: "" }));
          setShowNotesMap((prev) => ({ ...prev, [target.exercise_id]: false }));
          setExpandedExerciseId(target.exercise_id);
          autoExpandCompleteRef.current = true;
          console.log("[ActiveWorkoutScreen] auto-expand", displayWeight, "x", p.next_reps, "source:", p.source);
          expanded = true;
        }
      }
      setPrescriptions((prev) => ({ ...prev, ...newPrescriptions }));
      setIsBuildingWorkout(false);
      isBuildingWorkoutRef.current = false;
    }
  })();
  }, [isBuildingWorkout, exercises, logs, prescriptions, sessionId]);

  // Clear timeout on unmount
  useEffect(() => {
    return () => {
      if (expandTimeoutRef.current) {
        clearTimeout(expandTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!workoutStart || (isAmrap && !timerStarted)) return;
    let lastElapsed = 0;
    const tick = () => {
      if (timerPaused) return;
      const base = timerStartTimeRef.current || workoutStart.getTime();
      const direct = Math.floor((Date.now() - base) / 1000);
      if (direct > 0) {
        lastElapsed = direct;
        setWorkoutElapsed(direct);
      } else {
        lastElapsed += 1;
        setWorkoutElapsed(lastElapsed);
      }
    };
    tick();
    elapsedTimerRef.current = window.setInterval(tick, 1000);
    return () => {
      if (elapsedTimerRef.current) {
        window.clearInterval(elapsedTimerRef.current);
        elapsedTimerRef.current = null;
      }
    };
  }, [workoutStart, timerStarted, timerPaused, isAmrap]);

  // Auto-end AMRAP when time runs out
  useEffect(() => {
    if (!isAmrap || !workoutStart || !timerStarted) return;
    const timeLimit = template?.time_limit_seconds || 600;
    if (workoutElapsed >= timeLimit) {
      finishWorkoutRef.current();
    }
  }, [workoutElapsed, isAmrap, template?.time_limit_seconds, workoutStart, timerStarted]);

  const getCurrentExercise = (): ExerciseEntry | undefined => {
    return exercises.find((e) => e.id === expandedExerciseId);
  };

  const parseSetSuggestions = (entry?: ExerciseEntry): SetSuggestion[] => {
    if (!entry?.per_set_data) return [];
    try {
      const parsed = JSON.parse(entry.per_set_data);
      if (Array.isArray(parsed)) return parsed as SetSuggestion[];
    } catch {
      // ignore bad JSON
    }
    return [];
  };

  const getNextSetTarget = (entry?: ExerciseEntry): { weight: number; reps: number } => {
    if (!entry) return { weight: 0, reps: 0 };
    // Prefer the backend prescription (updated after each logged set) so the
    // rest timer, the session target box, and the weight input all agree.
    const p = prescriptions[entry.id];
    if (p) {
      const displayWeight = Math.round(toDisplayWeight(p.next_weight));
      return { weight: Math.round(displayWeight * 10) / 10, reps: p.next_reps };
    }
    // No local fallback — if backend prescription is empty and no last log,
    // we just don't have a target yet.
    return { weight: 0, reps: 0 };
  };

  const exerciseCompletedCount = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const log of logs) {
      if (log.is_warmup) continue;
      counts[log.exercise_entry_id] = (counts[log.exercise_entry_id] || 0) + 1;
    }
    return counts;
  }, [logs]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  function handleDragStart() {
    setIsDragActive(true);
    setExpandedExerciseId(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setIsDragActive(false);
    if (!over || active.id === over.id) return;
    setExercises((prev) => {
      const activeIndex = prev.findIndex((e) => e.id === active.id);
      const overIndex = prev.findIndex((e) => e.id === over.id);
      return arrayMove(prev, activeIndex, overIndex);
    });
  }

  function handleDragCancel() {
    setIsDragActive(false);
  }

  const resolveDisplayTarget = (exercise: ExerciseEntry): number => {
    return displaySetsTarget[exercise.id] ?? exercise.sets_target;
  };

  const allDone = useMemo(() => {
    return exercises.length > 0 && exercises.every(e => (exerciseCompletedCount[e.id] || 0) >= resolveDisplayTarget(e));
  }, [exercises, exerciseCompletedCount, displaySetsTarget]);

  const resolveRest = (): number => {
    const currentExercise = getCurrentExercise();
    // During-workout overrides (set via the rest editor in the workout)
    if (currentExercise && exerciseRestOverrides[currentExercise.id] !== undefined) {
      return exerciseRestOverrides[currentExercise.id];
    }
    // Template-level overrides: if is_overridden is true, use the stored rest_seconds
    if (currentExercise && currentExercise.is_overridden) {
      return currentExercise.rest_seconds;
    }
    // No override — use global setting or fallback to 90
    return globalRest || 90;
  };

  // Resolve rest time for a specific exercise (for display in the exercise list)
  const resolveExerciseRest = (exercise: ExerciseEntry): number => {
    // During-workout overrides (set via the rest editor in the workout)
    if (exerciseRestOverrides[exercise.id] !== undefined) {
      return exerciseRestOverrides[exercise.id];
    }
    // Template-level overrides: if is_overridden is true, use the stored rest_seconds
    if (exercise.is_overridden) {
      return exercise.rest_seconds;
    }
    // No override — use global setting or fallback to 90
    return globalRest || 90;
  };

  const currentRest = resolveRest();

  const clearRestTimer = () => {
    if (restTimerRef.current) {
      window.clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }
    restEndTimeRef.current = null;
    if (sessionId) {
      localStorage.removeItem(`askeo_workout_${sessionId}_rest_end`);
    }
  };

  // Restore rest timer on mount if it was running when we navigated away
  useEffect(() => {
    if (!sessionId) return;
    const savedEnd = localStorage.getItem(`askeo_workout_${sessionId}_rest_end`);
    if (savedEnd) {
      const endTime = Number(savedEnd);
      if (!isNaN(endTime) && endTime > Date.now()) {
        const remaining = Math.ceil((endTime - Date.now()) / 1000);
        if (remaining > 0) {
          restEndTimeRef.current = endTime;
          setRestSeconds(remaining);
          restTimerRef.current = window.setInterval(() => {
            const remaining = Math.max(0, Math.ceil((restEndTimeRef.current! - Date.now()) / 1000));
            setRestSeconds(remaining);
            if (remaining <= 0) {
              clearRestTimer();
              setRestSeconds(null);
              playRestEndChime();
            }
          }, 250);
        } else {
          localStorage.removeItem(`askeo_workout_${sessionId}_rest_end`);
        }
      }
    }
  }, [sessionId]);

  const playRestEndChime = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      // iOS Safari requires resume after user interaction before audio can play
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.8);
    } catch {
      // no-op if audio is blocked
    }
  };

  const startRest = (seconds: number) => {
    clearRestTimer();
    const endTime = Date.now() + seconds * 1000;
    restEndTimeRef.current = endTime;
    if (sessionId) {
      localStorage.setItem(`askeo_workout_${sessionId}_rest_end`, String(endTime));
    }
    setRestSeconds(seconds);
    restTimerRef.current = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((restEndTimeRef.current! - Date.now()) / 1000));
      setRestSeconds(remaining);
      if (remaining <= 0) {
        clearRestTimer();
        setRestSeconds(null);
        playRestEndChime();
      }
    }, 250);
  };

  // Recalculate rest timer when app returns to foreground (phone unlock, tab switch back)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && restEndTimeRef.current) {
        const remaining = Math.max(0, Math.ceil((restEndTimeRef.current - Date.now()) / 1000));
        setRestSeconds(remaining);
        if (remaining <= 0) {
          clearRestTimer();
          setRestSeconds(null);
          playRestEndChime();
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const expandExercise = (exercise: ExerciseEntry) => {
    setExpandedExerciseId(exercise.id);
    setAddSetExerciseId(null);
    const completedCount = exerciseCompletedCount[exercise.id] || 0;
    const sessionLogs = lastSessionByExercise[exercise.id] || [];
    console.log("[ActiveWorkoutScreen] expandExercise", exercise.id, exercise.name, "completedCount", completedCount, "sessionLogs", sessionLogs);

    const prescription = prescriptions[exercise.id];
    if (prescription) {
      const displayWeight = Math.round(toDisplayWeight(prescription.next_weight));
      setDraftWeight(String(displayWeight));
      setDraftReps(String(prescription.next_reps));
      // Restore effort from the most recent log for this exercise in the
      // current session, so set 2+ keeps the effort from the prior set
      // instead of resetting to unselected on every expand.
      const exerciseLogs = logs.filter((l: SetLog) => l.exercise_entry_id === exercise.id);
      const latestLog = exerciseLogs.length > 0 ? exerciseLogs[exerciseLogs.length - 1] : null;
      setDraftEffort(latestLog?.effort ?? null);
      setDraftFormQuality(0);
      setNotesMap((prev) => ({ ...prev, [exercise.id]: "" }));
      setShowNotesMap((prev) => ({ ...prev, [exercise.id]: false }));
      return;
    }

    // No local fallback — if prescriptions[exercise.id] is empty,
    // we just don't set a weight/reps until backend returns.
  };

  const toggleExerciseRestEdit = (exercise: ExerciseEntry, enabled: boolean) => {
    if (enabled) {
      setExerciseRestEditing((prev) => ({ ...prev, [exercise.id]: true }));
      setExerciseRestDraft((prev) => ({
        ...prev,
        [exercise.id]: String(exerciseRestOverrides[exercise.id] ?? exercise.rest_seconds),
      }));
    } else {
      setExerciseRestEditing((prev) => {
        const next = { ...prev };
        delete next[exercise.id];
        return next;
      });
      setExerciseRestDraft((prev) => {
        const next = { ...prev };
        delete next[exercise.id];
        return next;
      });
    }
  };

  const commitExerciseRest = (exercise: ExerciseEntry, value: string) => {
    const val = parseInt(value, 10);
    if (!Number.isNaN(val) && val >= 0) {
      setExerciseRestOverrides((prev) => ({ ...prev, [exercise.id]: val }));
    }
  };

  const handleEditSet = async (log: SetLog, field: "actual_weight" | "actual_reps" | "effort" | "form_quality", value: number | string) => {
    let numValue = typeof value === "string" ? parseFloat(value) : value;
    if (field === "actual_weight") {
      if (Number.isNaN(numValue) || numValue < 0) return;
      const entry = exercises.find((e) => e.id === log.exercise_entry_id);
      numValue = entry?.measurement_type === "distance"
        ? fromDisplayDistance(numValue)
        : fromDisplayWeight(numValue);
    } else if (field === "actual_reps") {
      if (Number.isNaN(numValue) || numValue < 1) return;
    } else if (field === "effort") {
      if (Number.isNaN(numValue) || numValue < 1 || numValue > 10) return;
    } else if (field === "form_quality") {
      if (Number.isNaN(numValue) || numValue < 0 || numValue > 2) return;
    }
    try {
      await api.updateSetLog(sessionId, log.id, { [field]: numValue });
    } catch (err) {
      console.error("Failed to update set", err);
      alert("Could not save changes. Please try again.");
      return;
    }
    const updated = { ...log, [field]: numValue };
    setLogs((prev) => prev.map((l) => (l.id === log.id ? updated : l)));
    lastLoggedSetRef.current[log.exercise_entry_id] = updated;
  };

  const handleDeleteSet = async (log: SetLog) => {
    const units = getUnitsPreference();
    const isDistance = exercises.find((e) => e.id === log.exercise_entry_id)?.measurement_type === "distance";
    const displayWeight = isDistance
      ? formatDistance(log.actual_weight ?? 0, units)
      : formatWeight(log.actual_weight ?? 0, units);
    if (!confirm(`Delete Set ${log.set_index} (${displayWeight} × ${log.actual_reps} reps)?`)) return;
    try {
      await api.deleteSetLog(sessionId, log.id);
    } catch (err) {
      console.error("Failed to delete set", err);
      alert("Could not delete set. Please try again.");
      return;
    }
    setLogs((prev) => prev.filter((l) => l.id !== log.id));
    const remaining = logs.filter((l) => l.id !== log.id && l.exercise_entry_id === log.exercise_entry_id);
    loggedSetCountRef.current[log.exercise_entry_id] = remaining.length;
    if (remaining.length > 0) {
      const last = remaining.reduce((a, b) => (b.set_index > a.set_index ? b : a), remaining[0]);
      lastLoggedSetRef.current[log.exercise_entry_id] = last;
    } else {
      delete lastLoggedSetRef.current[log.exercise_entry_id];
    }
  };

  const logSet = async (): Promise<boolean> => {
    setDebugMessage(`logSet ENTERED`);
    if (isLogging) return false;

    // Warmup sets are UI-only — no logging, no backend call, no progression impact.
    // Just restore the draft weight to the target and clear the warmup state.
    const currentExercise = getCurrentExercise();
    if (currentExercise && warmupSetTypes[currentExercise.id]) {
      // Use prescriptions[next_weight] — that's the session target weight.
      // exerciseProgression[suggested_weight] may be stale (last session's weight).
      const targetWeight = prescriptions[currentExercise.id]?.next_weight
        ?? exerciseProgression[currentExercise.id]?.suggested_weight
        ?? currentExercise.start_weight
        ?? 0;
      const displayWeight = Math.round(toDisplayWeight(targetWeight));
      setDraftWeight(String(displayWeight));
      setDraftEffort(null);
      setWarmupSetTypes((prev) => {
        const next = { ...prev };
        delete next[currentExercise.id];
        return next;
      });
      setAddSetExerciseId(null);
      setIsLogging(false);
      console.log("[ActiveWorkoutScreen] Warmup set completed — restored draft to target weight:", displayWeight);
      return true;
    }

    if (!currentExercise) {
      setDebugMessage(`logSet early return: no currentExercise`);
      return false;
    }
    const isDistance = currentExercise.measurement_type === 'distance';
    if (isDistance) {
      if (!draftWeight || !draftTimeSeconds) {
        setDebugMessage(`logSet early return: distance requires distance and time, have distance=${!!draftWeight}, time=${!!draftTimeSeconds}`);
        return false;
      }
    } else {
      if (!draftWeight || !draftReps) {
        setDebugMessage(`logSet early return: weight requires weight and reps, have weight=${!!draftWeight}, reps=${!!draftReps}`);
        return false;
      }
    }
    setIsLogging(true);
    const w = parseFloat(draftWeight);
    // For distance: actual_weight = distance, actual_reps = time_seconds
    // For weight: actual_weight = weight_lbs, actual_reps = reps
    let actualWeight: number;
    let actualReps: number | undefined;
    if (isDistance) {
      actualWeight = fromDisplayDistance(w); // canonical meters
      actualReps = Math.round(draftTimeSeconds); // time in seconds
    } else {
      actualWeight = fromDisplayWeight(w); // canonical lbs
      actualReps = parseInt(draftReps, 10);
    }
    const suggestions = parseSetSuggestions(currentExercise);
    const existing = logs.filter((l: SetLog) => l.exercise_entry_id === currentExercise.id && !(l.is_warmup ?? false)).length;
    const setIndex = existing + 1;
    console.warn(`[ActiveWorkoutScreen] logSet called for ${currentExercise.name}, setIndex=${setIndex}, weight=${actualWeight}, reps=${actualReps}`);
    const sugg = suggestions[setIndex - 1];
    const isExtraSet = addSetExerciseId === currentExercise.id;
    const nextTarget = getNextSetTarget(currentExercise);

    // Compute the prescription once — used for both the coach message
    // sent to the backend and the next-set draft shown in the UI.
    // seedSet makes this the set-2+ pathway: the just-logged set is used
    // directly instead of looking up the previous session's first set.
    // Use model_picker progression data if available, otherwise fall back
    // to local computation.
    const progressionData = exerciseProgression[currentExercise.id];
    let prescription: Prescription | undefined;
    const existingCoachingMessage = prescriptions[currentExercise.id]?.coaching_message ?? "";
    if (progressionData?.suggested_weight != null) {
      // Use model_picker data from calculate endpoint
      const suggestedWeightLbs = progressionData.suggested_weight;
      const nextReps = progressionData.next_reps ?? progressionData.rep_floor;
      const existingSessionTarget = prescriptions[currentExercise.id]?.session_target ?? "";
      prescription = {
        next_weight: suggestedWeightLbs,
        next_reps: nextReps,
        next_sets: resolveDisplayTarget(currentExercise),
        rest_seconds: currentExercise.rest_seconds ?? 90,
        coaching_message: existingCoachingMessage,
        session_target: existingSessionTarget,
        workload_status: "moderate" as WorkloadStatus,
        prescription_type: progressionData.box_type || "foundation",
        is_deload: false,
        should_increase: progressionData.should_increase,
      };
    }
    // No local fallback — if backend prescription is empty, we just
    // don't update the prescription until backend returns.
    let updatedPrescription: Prescription | undefined;
    try {
      const suggestedWeightLbs = fromDisplayWeight(nextTarget.weight);
      const log = await api.createSetLog({
        session_id: sessionId,
        exercise_entry_id: currentExercise.id,
        set_index: setIndex,
        suggested_weight: sugg?.weight ?? suggestedWeightLbs,
        suggested_reps: sugg?.reps ?? nextTarget.reps,
        actual_weight: actualWeight,
        actual_reps: actualReps,
        effort: draftEffort ?? undefined,
        form_quality: draftFormQuality,
        notes: notesMap[currentExercise.id] || undefined,
        is_warmup: warmupSetTypes[currentExercise.id] ?? false,
      });
      setLogs((l) => [...l, log]);
      // Only count non-warmup sets for rest timer display and progression
      if (!(log.is_warmup ?? false)) {
        loggedSetCountRef.current[currentExercise.id] = (loggedSetCountRef.current[currentExercise.id] || 0) + 1;
      }
      lastLoggedSetRef.current[currentExercise.id] = log;

      // Only update progression for working sets — warmups don't affect the
      // target weight or progression. Logging a warmup set should not change
      // the prescription for the next set.
      if (log.is_warmup ?? false) {
        // Restore draft to target weight after logging a warmup set
        const targetWeight = exerciseProgression[currentExercise.id]?.suggested_weight
          ?? prescriptions[currentExercise.id]?.next_weight
          ?? currentExercise.start_weight
          ?? 0;
        const displayWeight = Math.round(toDisplayWeight(targetWeight));
        setDraftWeight(String(displayWeight));
        console.log("[ActiveWorkoutScreen] Warmup set logged — skipping progression update, restored draft to target weight:", displayWeight);
        return false;
      }

      // Fetch updated progression for next set after logging
      try {
        // Capture previous set's weight for this exercise (before this set was added)
        const exerciseLogsBefore = logs.filter((l: SetLog) => l.exercise_entry_id === currentExercise.id);
        const prevSetWeight = exerciseLogsBefore.length > 0 ? exerciseLogsBefore[exerciseLogsBefore.length - 1].actual_weight : null;

        const calcData = await api.post(`/api/progression/calculate`, {
          exercise_library_id: currentExercise.exercise_library_id,
          session_id: sessionId,
          prev_set_data: {
            weight: actualWeight,
            reps: actualReps,
            set_index: setIndex,
          },
          is_set_target: true, // True for Set 2+ (current session) - don't increase weight mid-session
        });
        if (calcData.suggested_weight != null) {
          const nextWeightLbs = calcData.suggested_weight;
          const nextReps = calcData.next_reps ?? calcData.rep_floor;
          setExerciseProgression(prev => ({
            ...prev,
            [currentExercise.id]: {
              ...prev[currentExercise.id],
              suggested_weight: calcData.suggested_weight,
              next_reps: nextReps,
              rep_floor: calcData.rep_floor,
              rep_cap: calcData.rep_cap,
              should_increase: calcData.should_increase,
              box_type: calcData.box_type,
            },
          }));
          console.log("[ActiveWorkoutScreen] Set logged — session_target from prescriptions:", prescriptions[currentExercise.id]?.session_target ?? "EMPTY");
          console.log("[ActiveWorkoutScreen] Set logged — calcData coaching_message:", calcData.coaching_message ?? "EMPTY");
          updatedPrescription = {
            next_weight: Math.round(nextWeightLbs * 10) / 10,
            next_reps: nextReps,
            next_sets: resolveDisplayTarget(currentExercise),
            rest_seconds: currentExercise.rest_seconds ?? 90,
            // For Set 2+, use the set target message from the calculate endpoint.
            // The calculate endpoint returns a set-specific coaching message
            // (reps target, weight, effort guidance) — that's what the user wants
            // after the first set is logged, not the session summary.
            coaching_message: calcData.coaching_message ?? prescriptions[currentExercise.id]?.session_target ?? existingCoachingMessage ?? "",
            session_target: prescriptions[currentExercise.id]?.session_target ?? "",
            workload_status: "moderate" as WorkloadStatus,
            prescription_type: calcData.box_type || "foundation",
            is_deload: false,
            should_increase: calcData.should_increase,
          };

          // Detect weight drop between sets and append acknowledgment
          const effortMatch = calcData.coaching_message?.match(/effort\s+(\d+)/);
          const currentEffort = draftEffort ?? (effortMatch ? Number(effortMatch[1]) : null);
          if (prevSetWeight != null && actualWeight < prevSetWeight && actualWeight > 0) {
            const dropLbs = prevSetWeight - actualWeight;
            // Good drop: weight decreased and effort is in target range (4-7) or lower
            if (currentEffort != null && currentEffort <= 7) {
              updatedPrescription.coaching_message += `\n\nGood drop — went down ${Math.round(dropLbs)} lbs. `;
              if (currentEffort >= 5 && currentEffort <= 7) {
                updatedPrescription.coaching_message += `That's right in the zone for this phase. Stay here and build consistency.`;
              } else if (currentEffort <= 4) {
                updatedPrescription.coaching_message += `Feeling easier now — that's expected after the drop. Focus on form and control.`;
              }
            } else if (currentEffort != null && currentEffort >= 8) {
              // Dropped but still hard — acknowledge the adjustment
              updatedPrescription.coaching_message += `\n\nYou dropped ${Math.round(dropLbs)} lbs but it's still challenging (effort ${currentEffort}). `;
              updatedPrescription.coaching_message += `That's okay — listen to your body. The goal is effort ~6 on the first set.`;
            }
          }
          setPrescriptions(prev => ({
            ...prev,
            [currentExercise.id]: {
              next_weight: Math.round(nextWeightLbs * 10) / 10,
              next_reps: nextReps,
              next_sets: resolveDisplayTarget(currentExercise),
              rest_seconds: currentExercise.rest_seconds ?? 90,
              coaching_message: updatedPrescription?.coaching_message ?? prev[currentExercise.id]?.coaching_message ?? "",
              session_target: prev[currentExercise.id]?.session_target ?? "",
              workload_status: "moderate" as WorkloadStatus,
              prescription_type: calcData.box_type || "foundation",
              is_deload: false,
              should_increase: calcData.should_increase,
            },
          }));
          console.warn(`[ActiveWorkoutScreen] Updated progression after set ${setIndex}: weight=${Math.round(nextWeightLbs)}, reps=${nextReps}`);
        }
      } catch (err) {
        console.error("[ActiveWorkoutScreen] Failed to fetch progression after set", err);
      }

      await api.createCoachMessage({
        session_id: sessionId,
        role: "in_workout",
        content: updatedPrescription?.coaching_message ?? existingCoachingMessage ?? "",
      });
    } catch (err) {
      console.error("Failed to log set", err);
      setIsLogging(false);
      return false;
    }

    const rest = currentRest;

    // Skip rest timer for warmup sets — go straight to next set
    const isWarmup = warmupSetTypes[currentExercise.id] ?? false;

    if (isExtraSet) {
      setAddSetExerciseId(null);
      setWarmupSetTypes((prev) => {
        const next = { ...prev };
        delete next[currentExercise.id];
        return next;
      });
      setNotesMap((prev) => ({ ...prev, [currentExercise.id]: "" }));
      setShowNotesMap((prev) => ({ ...prev, [currentExercise.id]: false }));
      // Return to session target for the regular set
      const p = prescriptions[currentExercise.id];
      if (p) {
        const displayWeight = Math.round(toDisplayWeight(p.next_weight));
        setDraftWeight(String(displayWeight));
        setDraftReps(String(p.next_reps));
      }
      setDraftEffort(null);
      setDraftFormQuality(0);
      if (rest > 0 && !isWarmup) startRest(rest);
      setIsLogging(false);
      return false;
    }

    const displayTarget = resolveDisplayTarget(currentExercise);
    const currentExerciseCompleted = (exerciseCompletedCount[currentExercise.id] || 0) + 1;
    const exerciseIsDone = currentExerciseCompleted >= displayTarget;
    const workoutIsDone = allDone || exercises.every(e => (exerciseCompletedCount[e.id] || 0) + (e.id === currentExercise.id ? 1 : 0) >= resolveDisplayTarget(e));

    if (workoutIsDone) {
      await endWorkout(1);
      setIsLogging(false);
      return true;
    }

    if (exerciseIsDone) {
      setNotesMap((prev) => ({ ...prev, [currentExercise.id]: "" }));
      setShowNotesMap((prev) => ({ ...prev, [currentExercise.id]: false }));
      const next = exercises.find((e: ExerciseEntry) => e.id !== currentExercise.id && (exerciseCompletedCount[e.id] || 0) < resolveDisplayTarget(e));
      if (next) {
        expandExercise(next);
        if (rest > 0) startRest(rest);
      }
      setIsLogging(false);
      return true;
    }

    setNotesMap((prev) => ({ ...prev, [currentExercise.id]: "" }));
    if (!workoutIsDone) {
      if (updatedPrescription) {
        // For distance exercises, don't set a default weight - leave it blank
        if (currentExercise.measurement_type !== 'distance') {
          setDraftWeight(String(Math.round(toDisplayWeight(updatedPrescription.next_weight) * 10) / 10));
        }
        setDraftReps(String(updatedPrescription.next_reps));
        // Update the per-exercise prescription so the card shows the latest
        // coaching message after each set, not the pre-workout one.
        setPrescriptions((prev) => ({
          ...prev,
          [currentExercise.id]: {
            ...prev[currentExercise.id],
            next_weight: updatedPrescription.next_weight,
            next_reps: updatedPrescription.next_reps,
            coaching_message: updatedPrescription.coaching_message,
            workload_status: updatedPrescription.workload_status,
            prescription_type: updatedPrescription.prescription_type,
            is_deload: updatedPrescription.is_deload,
          },
        }));
      }
    }
    // Skip rest timer for warmup sets
    if (rest > 0 && !isWarmup) {
      startRest(rest);
    }
    setIsLogging(false);
    return false;
  };

  const nextSetDuringRest = (): { name: string; set: number; weight: number | string; reps: number | string } | null => {
    if (!restSeconds || restSeconds <= 0) return null;
    const currentExercise = getCurrentExercise();
    if (!currentExercise) return null;
    const existing = exerciseCompletedCount[currentExercise.id] || 0;
    const nextSetIndex = existing + 1;

    if (nextSetIndex <= resolveDisplayTarget(currentExercise)) {
      // Always read from the computed target so the rest timer agrees with
      // the session target, the coach message, and the set input.
      const target = getNextSetTarget(currentExercise);
      return {
        name: currentExercise.name,
        set: nextSetIndex,
        weight: target.weight,
        reps: target.reps,
      };
    }

    const nextExercise = exercises.find(e => e.id !== currentExercise.id && (exerciseCompletedCount[e.id] || 0) < resolveDisplayTarget(e));
    if (nextExercise) {
      const target = getNextSetTarget(nextExercise);
      return {
        name: nextExercise.name,
        set: 1,
        weight: target.weight,
        reps: target.reps,
      };
    }
    return null;
  };

  const skipRest = () => {
    clearRestTimer();
    setRestSeconds(null);
  };

  const buildEndSummary = (): any => {
    const setsTargetChanges: Record<number, number> = {};
    for (const ex of exercises) {
      const original = originalExercises.find((o) => o.id === ex.id);
      const current = displaySetsTarget[ex.id] ?? ex.sets_target;
      if (original && current !== original.sets_target) {
        setsTargetChanges[ex.id] = current;
      }
    }
    const restOverrides: Record<number, number> = {};
    for (const [id, val] of Object.entries(exerciseRestOverrides)) {
      const exId = Number(id);
      const original = originalExercises.find((o) => o.id === exId);
      if (original && val !== original.rest_seconds) {
        restOverrides[exId] = val;
      }
    }
    const weightChanges: Record<number, number> = {};
    const repsChanges: Record<number, number> = {};
    for (const ex of exercises) {
      const original = originalExercises.find((o) => o.id === ex.id);
      if (!original) continue;
      const logsForEx = logs
        .filter((l) => l.exercise_entry_id === ex.id)
        .sort((a, b) => a.set_index - b.set_index);
      const last = logsForEx[logsForEx.length - 1];
      if (last && last.actual_weight != null && last.actual_weight !== original.start_weight) {
        weightChanges[ex.id] = last.actual_weight;
      }
      if (last && last.actual_reps != null && last.actual_reps !== original.reps_target) {
        repsChanges[ex.id] = last.actual_reps;
      }
    }
    const orderChanged = JSON.stringify(originalExercises.map((e) => e.id)) !== JSON.stringify(exercises.map((e) => e.id));
    return {
      exerciseOrder: exercises.map((e) => e.id),
      setsTargetChanges,
      restOverrides,
      weightChanges,
      repsChanges,
      orderChanged,
    };
  };

  const endWorkout = async (extraSets = 0) => {
    clearRestTimer();
    if (sessionId) {
      localStorage.removeItem(`askeo_workout_${sessionId}_start`);
      localStorage.removeItem(`askeo_workout_${sessionId}_rest_end`);
    }
    try {
      await withRetry(() => api.endSession(sessionId), { retries: 3, baseDelayMs: 300 });
    } catch (err) {
      console.error("[ActiveWorkoutScreen] end failed", err);
      alert("Could not finish workout. Please try again.");
      return;
    }
    const totalSets = logs.length + extraSets;
    try {
      await api.createCoachMessage({
        session_id: sessionId,
        role: "post_workout",
        content: `Workout complete. ${totalSets} total sets logged. Great session.`,
      });
    } catch (err) {
      console.error("[ActiveWorkoutScreen] post_workout message failed", err);
    }
    // Check advancement BEFORE leaving the screen. onEnd() unmounts this
    // component, so any state set after it can never render the popup.
    const summary = buildEndSummary();
    // ADR-026/041: a HIIT/benchmark session must never open the strength-phase
    // prompt. Pass the session so the server resolves the real template track.
    const ready = template?.type === "hiit" ? false : await checkAdvancement();
    if (ready) {
      pendingEndRef.current = () => onEnd?.(summary);
      return;
    }
    onEnd?.(summary);
  };

  const checkAdvancement = async (): Promise<boolean> => {
    try {
      const data = await api.get(`/api/progression/advancement/check${sessionId != null ? `?session_id=${sessionId}` : ""}`);
      if (data && data.ready_to_advance) {
        setAdvancementData({
          current_block: data.current_block,
          next_block: data.next_block,
          current_week: data.current_week,
          load_pct: data.load_pct,
          load_met: Boolean(data.load_met),
          weekly_volume: Number(data.weekly_volume ?? 0),
          phase_change_effective: data.phase_change_effective ?? null,
          message: data.message,
        });
        setShowAdvancementPopup(true);
        return true;
      }
    } catch (err) {
      console.error("[ActiveWorkoutScreen] advancement check failed", err);
    }
    return false;
  };

  const completePendingEnd = () => {
    const pending = pendingEndRef.current;
    pendingEndRef.current = null;
    pending?.();
  };

  const confirmAdvancement = async (action: string = "advance") => {
    try {
      await api.post(`/api/progression/advancement/confirm`, { action });
      setShowAdvancementPopup(false);
      setAdvancementData(null);
      // Refresh block state
      const blockData = await api.getBlockState();
      if (blockData) {
        setBlockState({
          block_mode: blockData.block_mode,
          week_number: blockData.week_number || 1,
        });
      }
      completePendingEnd();
    } catch (err) {
      console.error("[ActiveWorkoutScreen] advancement confirm failed", err);
      alert("Could not apply that choice. Please try again.");
    }
  };

  const skipAdvancement = () => {
    setShowAdvancementPopup(false);
    setAdvancementData(null);
    completePendingEnd();
  };

  const finishWorkout = async () => {
    await endWorkout(0);
  };
  finishWorkoutRef.current = () => { void finishWorkout(); };

  const cancelWorkout = async () => {
    if (!sessionId) return;
    if (sessionId) {
      localStorage.removeItem(`askeo_workout_${sessionId}_start`);
      localStorage.removeItem(`askeo_workout_${sessionId}_rest_end`);
    }
    try {
      await withRetry(() => api.cancelSession(sessionId), { retries: 3, baseDelayMs: 300 });
      onEnd?.();
    } catch (err) {
      console.error("[ActiveWorkoutScreen] cancel failed", err);
      alert("Could not cancel workout. Please try again.");
    }
  };

  const formatElapsed = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const isResting = restSeconds !== null && restSeconds > 0;
  const canLog = Boolean(draftWeight) && (getCurrentExercise()?.measurement_type === 'distance' ? Boolean(draftTimeSeconds) : Boolean(draftReps));

  return (
    <div className="space-y-4 pb-4">
      {showFinishConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="rounded-2xl border border-emerald-900/80 bg-slate-900 p-5 space-y-3 max-w-sm w-full">
            <h3 className="text-base font-bold text-slate-100">Finish workout early?</h3>
            <p className="text-xs text-slate-400">
              You've logged {logs.length} sets so far. Exercises you haven't completed will be left unfinished.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowFinishConfirm(false);
                  finishWorkout();
                }}
                className="flex-1 rounded-xl border border-emerald-900/80 bg-emerald-950/40 px-4 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-900/40 active:scale-[0.98] transition-all"
              >
                Save partial workout
              </button>
              <button
                onClick={() => {
                  setShowFinishConfirm(false);
                  cancelWorkout();
                }}
                className="flex-1 rounded-xl border border-rose-900/80 bg-rose-950/40 px-4 py-3 text-sm font-semibold text-rose-300 hover:bg-rose-900/40 active:scale-[0.98] transition-all"
              >
                Discard workout
              </button>
            </div>
            <button
              onClick={() => setShowFinishConfirm(false)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800 active:scale-[0.98] transition-all"
            >
              Keep going
            </button>
          </div>
        </div>
      )}

      {showCancelConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="rounded-2xl border border-rose-900/80 bg-slate-900 p-5 space-y-3 max-w-sm w-full">
            <h3 className="text-base font-bold text-slate-100">Cancel workout?</h3>
            <p className="text-xs text-slate-400">This will delete the session and all logged sets. This cannot be undone.</p>
            <div className="flex gap-2">
              <button
                onClick={cancelWorkout}
                className="flex-1 rounded-xl border border-rose-900/80 bg-rose-950/40 px-4 py-3 text-sm font-semibold text-rose-300 hover:bg-rose-900/40 active:scale-[0.98] transition-all"
              >
                Yes, cancel
              </button>
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800 active:scale-[0.98] transition-all"
              >
                Keep going
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Building workout indicator */}
      {isBuildingWorkout && (
        <div className="flex flex-col items-center justify-center gap-3 py-12">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-300">Building your workout…</p>
          <p className="text-xs text-slate-500">Fetching your prescription</p>
        </div>
      )}

      {/* Header */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-bold truncate">{template?.name || "Workout"}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {exercises.length} exercises · {logs.length} sets logged
              </p>
            </div>
          </div>
          {/* Block pill — freestyle strength only; Places never show phase vocabulary. */}
          {blockState && template?.benchmark_workout_id == null && (
            <div className="rounded-lg border border-indigo-800 bg-indigo-950/40 px-3 py-1.5 text-center">
              <div className="text-xs font-semibold text-indigo-300 uppercase tracking-wide">
                {blockState.block_mode?.replace(/_/g, " ")?.replace(/\b\w/g, l => l.toUpperCase()) || "No Block"}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-center min-w-[70px]">
              <div className="text-base font-bold text-emerald-300 tabular-nums leading-none">{formatElapsed(workoutElapsed)}</div>
              <div className="text-[10px] text-emerald-200 uppercase tracking-wide mt-1">Elapsed</div>
            </div>
            <button
              onClick={() => setShowFinishConfirm(true)}
              className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/40 active:scale-[0.98] transition-all"
            >
              Finish
            </button>
            <button
              onClick={() => setShowCancelConfirm(true)}
              className="rounded-xl border border-rose-900/80 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950 active:scale-[0.98] transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      {/* Debug message */}
      {debugMessage && (
        <div className="rounded-xl border border-emerald-800 bg-emerald-950/30 px-4 py-3 flex items-start gap-3">
          <svg className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-xs text-emerald-300 leading-relaxed flex-1">{debugMessage}</p>
          <button onClick={() => setDebugMessage(null)} className="text-emerald-400 hover:text-emerald-200 shrink-0">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Prescription error banner */}
      {prescriptionError && (
        <div className="rounded-xl border border-rose-800 bg-rose-950/30 px-4 py-3 flex items-start gap-3">
          <svg className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <p className="text-xs text-rose-300 leading-relaxed flex-1">{prescriptionError}</p>
          <button onClick={() => setPrescriptionError(null)} className="text-rose-400 hover:text-rose-200 shrink-0">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Rest overlay */}
      {isResting && (
        <div className="rounded-2xl border border-amber-800 bg-amber-950/50 p-5 space-y-3">
          <div className="text-center">
            <div className="text-5xl font-bold text-amber-300 tabular-nums tracking-tight">{restSeconds}</div>
            <div className="text-xs text-amber-200 uppercase tracking-widest mt-2 font-semibold">Rest</div>
          </div>

          {nextSetDuringRest() && (
            <div className="rounded-2xl border border-indigo-800/60 bg-indigo-950/30 p-4">
              <div className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider mb-2">Up Next</div>
              <div className="text-sm font-semibold text-slate-200">{nextSetDuringRest()!.name}</div>
              <div className="text-xs text-slate-400 mt-1">
                {(() => {
                  const n = nextSetDuringRest()!;
                  const w = Math.round(Number(n.weight) * 10) / 10;
                  const r = Number(n.reps);
                  if (w > 0 && r > 0) return `Set ${n.set} — ${w} × ${r} reps`;
                  if (w > 0) return `Set ${n.set} — ${w} lbs`;
                  if (r > 0) return `Set ${n.set} — ${r} reps`;
                  return `Set ${n.set} — same as last`;
                })()}
              </div>
            </div>
          )}

          <button
            onClick={skipRest}
            className="w-full rounded-2xl bg-slate-800 border border-slate-700 px-5 py-4 text-base font-semibold text-slate-200 hover:bg-slate-700 active:scale-[0.98] transition-all"
          >
            Skip Rest
          </button>
        </div>
      )}

      {(isAmrap || isForRounds) && (
        <div className="space-y-6">
          {/* Timer */}
          <div className="flex flex-col items-center justify-center py-8">
            {(() => {
              const isCountingDown = isAmrap;
              const timeLimit = template?.time_limit_seconds || 600;
              const displayTime = isCountingDown
                ? Math.max(0, timeLimit - workoutElapsed)
                : workoutElapsed;
              const mins = Math.floor(displayTime / 60);
              const secs = Math.floor(displayTime % 60);
              const label = isCountingDown
                ? `AMRAP ${Math.floor(timeLimit / 60)}:00`
                : "Elapsed";
              return (
                <>
                  <div className="text-6xl font-bold text-slate-100 tabular-nums tracking-wider">
                    {mins}:{String(secs).padStart(2, '0')}
                  </div>
                  <div className="text-sm text-slate-400 mt-3">
                    {label}
                  </div>
                </>
              );
            })()}
          </div>

          {/* Timer controls */}
          <div className="flex gap-3">
            {!timerStarted ? (
              <button
                onClick={() => setTimerStarted(true)}
                className="flex-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 text-base transition-colors active:scale-[0.98]"
              >
                Start Timer
              </button>
            ) : timerPaused ? (
              <button
                onClick={() => setTimerPaused(false)}
                className="flex-1 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-semibold py-3 text-base transition-colors active:scale-[0.98]"
              >
                Resume Timer
              </button>
            ) : (
              <button
                onClick={() => setTimerPaused(true)}
                className="flex-1 rounded-2xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-semibold py-3 text-base transition-colors active:scale-[0.98]"
              >
                Pause Timer
              </button>
            )}
          </div>

          {/* Exercise tiles */}
          <div className="space-y-3">
            {exercises.map((ex, idx) => {
              const perSetData = (() => {
                try { return JSON.parse(ex.per_set_data || "[]"); } catch { return []; }
              })();
              const setData = perSetData[0] || {};
              const isDistance = setData.distance && setData.distance > 0;
              const isBodyweight = !ex.start_weight || ex.start_weight === 0;

              return (
                <div key={ex.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Exercise {idx + 1}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-lg font-semibold text-slate-100">{ex.name}</div>
                    {ex.gif_url ? (
                      <img
                        src={resolveMediaUrl(ex.gif_url)!}
                        alt={ex.name}
                        className="h-12 w-12 rounded-xl object-cover border border-slate-800 bg-slate-900 shrink-0"
                        loading="lazy"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : null}
                  </div>
                  <div className="flex gap-6 text-sm text-slate-300">
                    {isDistance ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Distance/round:</span>
                        <span className="font-semibold text-slate-100">{Number(Number(setData.distance).toFixed(2))} m</span>
                      </div>
                    ) : isBodyweight ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Reps/round:</span>
                        <span className="font-semibold text-slate-100">{ex.reps_target}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-500">Weight:</span>
                          <span className="font-semibold text-slate-100">
                            {ex.start_weight ? formatWeight(ex.start_weight, getUnitsPreference()) : 'BW'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-500">Reps/round:</span>
                          <span className="font-semibold">{ex.reps_target}</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Complete button */}
          <button
            onClick={finishWorkout}
            className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-4 text-lg transition-colors active:scale-[0.98]"
          >
            Complete Workout
          </button>
        </div>
      )}

      {/* Exercise layers */}

      {/* Dynamic Workout — pending group selections */}
      {pendingGroups.length > 0 && (
        <div className="rounded-2xl border border-indigo-800 bg-indigo-950/40 p-4 space-y-3">
          <div className="text-sm font-semibold text-indigo-200">Choose your exercise variants</div>
          <p className="text-xs text-slate-400">Tap each group to pick which variation you're doing today.</p>
          <div className="space-y-2">
            {pendingGroups.map(({ groupId, exercises: groupExs }) => (
              <button
                key={groupId}
                onClick={() => openGroupPicker(groupExs)}
                className="w-full text-left rounded-xl border border-indigo-700/60 bg-slate-950/60 px-3 py-2.5 hover:border-indigo-500/60 active:scale-[0.98] transition-all"
              >
                <div className="text-xs font-semibold text-indigo-300 uppercase tracking-wide mb-1">
                  Exercise slot — {groupExs.length} options
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {groupExs.slice(0, 4).map((ex) => (
                    <span key={ex.id} className="text-[11px] bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-slate-300">
                      {ex.name}
                    </span>
                  ))}
                  {groupExs.length > 4 && (
                    <span className="text-[11px] bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-slate-500">
                      +{groupExs.length - 4} more
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Traditional exercise list — strength workouts only */}
      {!isAmrap && !isForRounds && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={handleDragCancel} modifiers={[restrictToVerticalAxis]}>
          <SortableContext items={visibleExercises.map((ex) => ex.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {visibleExercises.map((exercise) => {
                const completed = exerciseCompletedCount[exercise.id] || 0;
                const displayTarget = resolveDisplayTarget(exercise);
                const isExpanded = exercise.id === expandedExerciseId;
                const exerciseLogs = logs.filter(l => l.exercise_entry_id === exercise.id);
                const isComplete = completed >= displayTarget;
                const editingRest = !!exerciseRestEditing[exercise.id];
                const addingSet = addSetExerciseId === exercise.id;

                return (
                  <SortableExerciseCard
                    key={exercise.id}
                    exercise={exercise}
                    exerciseLogs={exerciseLogs}
                    completed={completed}
                    displayTarget={displayTarget}
                    isExpanded={isExpanded}
                    isComplete={isComplete}
                    editingRest={editingRest}
                    addingSet={addingSet}
                    isDragActive={isDragActive}
                    isResting={isResting}
                    onExpand={() => !isResting && expandExercise(exercise)}
                    onAddSet={() => {
                      setDisplaySetsTarget((prev) => ({
                        ...prev,
                        [exercise.id]: (prev[exercise.id] ?? exercise.sets_target) + 1,
                      }));
                      expandExercise(exercise);
                      setAddSetExerciseId(exercise.id);
                    }}
                    onAddSetWithType={(isWarmup) => {
                      // Only increment the display target for actual working sets,
                      // not warmups — warmups don't count toward the exercise target.
                      if (!isWarmup) {
                        setDisplaySetsTarget((prev) => ({
                          ...prev,
                          [exercise.id]: (prev[exercise.id] ?? exercise.sets_target) + 1,
                        }));
                      }
                      expandExercise(exercise);
                      setAddSetExerciseId(exercise.id);
                      setWarmupSetTypes((prev) => ({ ...prev, [exercise.id]: isWarmup }));
                      if (isWarmup) {
                        // Set warmup weight to 50% of target, rounded to nearest 5 lbs
                        const targetWeight = exerciseProgression[exercise.id]?.suggested_weight 
                          ?? prescriptions[exercise.id]?.next_weight 
                        ?? exercise.start_weight 
                        ?? 0;
                      const warmupWeight = Math.round(targetWeight * 0.5 / 5) * 5;
                      const displayWeight = Math.round(toDisplayWeight(warmupWeight));
                      setDraftWeight(String(displayWeight));
                      // Clear effort for warmup sets (not required)
                      setDraftEffort(null);
                    }
                  }}
                  onCancelAddSet={() => {
                    setAddSetExerciseId(null);
                    setWarmupSetTypes((prev) => {
                      const next = { ...prev };
                      delete next[exercise.id];
                      return next;
                    });
                  }}
                  onToggleRestEdit={() => toggleExerciseRestEdit(exercise, !editingRest)}
                  editingRestValue={exerciseRestDraft[exercise.id] ?? String(resolveExerciseRest(exercise))}
                  onRestChange={(val) => {
                    setExerciseRestDraft((prev) => ({ ...prev, [exercise.id]: val }));
                    commitExerciseRest(exercise, val);
                  }}
                  draftWeight={draftWeight}
                  draftReps={draftReps}
                  draftTimeSeconds={draftTimeSeconds}
                  draftEffort={draftEffort}
                  onDraftWeightChange={setDraftWeight}
                  onDraftRepsChange={setDraftReps}
                  onDraftTimeChange={setDraftTimeSeconds}
                  onDraftEffortChange={setDraftEffort}
                  draftFormQuality={draftFormQuality}
                  onDraftFormQualityChange={setDraftFormQuality}
                  showNotes={showNotesMap[exercise.id] ?? false}
                  notes={notesMap[exercise.id] ?? ""}
                  onToggleNotes={() => setShowNotesMap((prev) => ({ ...prev, [exercise.id]: !(prev[exercise.id] ?? false) }))}
                  onNotesChange={(v) => setNotesMap((prev) => ({ ...prev, [exercise.id]: v }))}
                  canLog={canLog}
                  onLogSet={() => logSet()}
                  isLogging={isLogging}
                  onEditSet={handleEditSet}
                  onDeleteSet={handleDeleteSet}
                  suggestion={prescriptions[exercise.id]}
                  repFloor={exerciseProgression[exercise.id]?.rep_floor}
                  repCap={exerciseProgression[exercise.id]?.rep_cap}
                  shouldIncrease={exerciseProgression[exercise.id]?.should_increase}
                  isWarmupSet={warmupSetTypes[exercise.id] ?? false}
                  lastSessionLogs={lastSessionByExercise[exercise.id] ?? []}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
      )}

      {/* Completion */}
      {allDone && (
        <button
          onClick={finishWorkout}
          className="w-full rounded-2xl bg-emerald-600 px-5 py-4 text-base font-semibold hover:bg-emerald-500 active:scale-[0.98] transition-all shadow-lg shadow-emerald-900/30"
        >
          Finish Workout
        </button>
      )}

      {/* Dynamic Workout — group picker modal */}
      {showGroupPicker && pendingGroupExercises.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="rounded-2xl border border-indigo-800 bg-slate-900 p-5 space-y-4 max-w-sm w-full max-h-[80vh] overflow-y-auto">
            <div>
              <div className="text-base font-bold text-slate-100">Pick your exercise</div>
              <div className="text-xs text-slate-400 mt-1">Choose one variation for this slot.</div>
            </div>
            <div className="space-y-2">
              {pendingGroupExercises.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => pickGroupExercise(ex.id)}
                  className="w-full text-left rounded-xl border border-slate-700 bg-slate-950/60 hover:border-indigo-500/60 px-3 py-3 active:scale-[0.98] transition-all"
                >
                  <div className="flex items-center gap-3">
                    {ex.gif_url ? (
                      <img
                        src={resolveMediaUrl(ex.gif_url)!}
                        alt={ex.name}
                        className="h-10 w-10 rounded-lg object-cover border border-slate-800 bg-slate-900 shrink-0"
                        loading="lazy"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : null}
                    <div>
                      <div className="text-sm font-semibold text-slate-200">{ex.name}</div>
                      <div className="text-xs text-slate-500">
                        {ex.sets_target} sets · {ex.reps_target} reps · {formatWeight(ex.start_weight, getUnitsPreference())}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <button
              onClick={() => { setShowGroupPicker(null); setPendingGroupExercises([]); }}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-300 hover:text-slate-100 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

    {/* Advancement popup - full screen overlay */}
    {showAdvancementPopup && advancementData && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
        <div className="rounded-2xl border border-indigo-800 bg-slate-900 p-6 max-w-md w-full space-y-4">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full bg-rose-500"></div>
            <div className="h-3 w-3 rounded-full bg-amber-500"></div>
            <div className="h-3 w-3 rounded-full bg-emerald-500"></div>
          </div>
          
          <h3 className="text-lg font-bold text-slate-100">
            {advancementData.load_met ? "Phase Complete" : "Phase Check-in"}
          </h3>
          
          <p className="text-sm text-slate-300">
            {advancementData.message}
          </p>
          
          <div className="bg-slate-800/50 rounded-lg p-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Current phase:</span>
              <span className="font-semibold text-slate-200 capitalize">
                {advancementData.current_block?.replace(/_/g, " ")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Weeks completed:</span>
              <span className="font-semibold text-slate-200">
                {advancementData.current_week}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Load Meter:</span>
              <span className="font-semibold text-slate-200">
                {advancementData.load_pct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Volume this week:</span>
              <span className="font-semibold text-slate-200">
                {Math.round(toDisplayWeight(advancementData.weekly_volume, getUnitsPreference())).toLocaleString()} {getUnitsPreference() === "metric" ? "kg" : "lbs"}
              </span>
            </div>
          </div>
          
          <p className="text-xs text-slate-500">
            {advancementData.load_met
              ? "Finish this week in your current phase — the next one starts on your week-start day."
              : "The Load Meter shows how active you've been. Extending this phase gives you more time to build the base before heavier training."}
          </p>
          
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              onClick={skipAdvancement}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
            >
              Not Now
            </button>
            <button
              onClick={() => void confirmAdvancement("advance")}
              className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Yes — start {advancementData.next_block?.replace(/_/g, " ")?.replace(/\b\w/g, l => l.toUpperCase())}
              {advancementData.phase_change_effective ? ` on ${advancementData.phase_change_effective}` : ""}
            </button>
            <button
              onClick={() => void confirmAdvancement("extend_1")}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
            >
              +1 week
            </button>
            <button
              onClick={() => void confirmAdvancement("extend_2")}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
            >
              +2 weeks
            </button>
            {advancementData.current_block === "foundation" && (
              <button
                onClick={() => void confirmAdvancement("restart")}
                className="col-span-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Start Foundation over again
              </button>
            )}
          </div>
        </div>
      </div>
    )}
  </div>
  )
}
// MODULE LOAD TEST
console.warn("[ActiveWorkoutScreen] MODULE LOADED - web bundle is running");

