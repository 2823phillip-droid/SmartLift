import { useCallback, useEffect, useMemo, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { api, resolveMediaUrl } from "../api";
import { log } from "../utils/logger";
import {
  getUnitsPreference, toDisplayWeight, fromDisplayWeight, toDisplayDistance,
  fromDisplayDistance, distanceUnitLabel, weightInputPlaceholder, distanceInputPlaceholder,
} from "../utils/units";
import { toTitle } from "../utils/format";
import type { ExerciseLibraryItem, WorkoutTemplate } from "../types";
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
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { GripVertical } from "lucide-react";

type SetRow = { weight?: number; reps?: number; distance?: number; time_seconds?: number };

type DraftExercise = {
  localId: string;
  id?: number;
  libraryExerciseId?: number;
  name: string;
  sets: SetRow[];
  rest_seconds: number;
  is_overridden: boolean;
  progression_type?: string;
  gif_url?: string | null;
  category?: string;
  primary_equipment?: string;
  measurement_type?: string;
};

const DRAFT_KEY = "new-routine-draft-v1";

function SortableItem({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
    opacity: isDragging ? 1 : undefined,
    zIndex: isDragging ? 50 : undefined,
  };
  return (
    <div ref={setNodeRef} style={style} className={className || ""} {...attributes} {...listeners}>
      {children}
    </div>
  );
}

export default function TemplateEditorScreen({
  contextId,
  templateId,
  onBack,
  onSaved,
  onCancel,
}: {
  contextId: number;
  templateId?: number;
  onBack: () => void;
  onSaved: (templateId: number) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState("strength");
  const [hiitFormat, setHiitFormat] = useState("amrap");
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(10);
  const [roundCount, setRoundCount] = useState(4);
  const [exercises, setExercises] = useState<DraftExercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [exerciseRestOverrides, setExerciseRestOverrides] = useState<Record<string, number>>({});
  const [exerciseRestEditing, setExerciseRestEditing] = useState<Record<string, boolean>>({});
  const [exerciseRestDraft, setExerciseRestDraft] = useState<Record<string, string>>({});

  const [exerciseProgressionOverrides, setExerciseProgressionOverrides] = useState<Record<string, string>>({});
  const [exerciseProgressionEditing, setExerciseProgressionEditing] = useState<Record<string, boolean>>({});
  const [exerciseDeloadOverrides, setExerciseDeloadOverrides] = useState<Record<string, boolean>>({});

  const [library, setLibrary] = useState<ExerciseLibraryItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<string | null>(null);
  const [equipmentEnabled, setEquipmentEnabled] = useState<string[]>([]);
  const [coachProgression, setCoachProgression] = useState(true);

  const [globalRest, setGlobalRest] = useState<number>(90);

  const openPreview = async (url: string) => {
    if (!url) return;
    try {
      if (Browser && Capacitor.getPlatform() === "ios") {
        await Browser.open({ url, presentationStyle: "fullscreen" });
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch (e) {
      console.error("preview_failed", e);
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const loadDraft = useCallback((): { name: string; type: string; hiitFormat: string; timeLimitMinutes: number; roundCount: number; exercises: DraftExercise[] } | null => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, []);

  const saveDraft = useCallback((data: { name: string; type: string; hiitFormat: string; timeLimitMinutes: number; roundCount: number; exercises: DraftExercise[] }) => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {}
  }, []);

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
  };

  useEffect(() => {
    if (templateId) {
      setLoading(true);
      Promise.all([
        api.getTemplate(templateId),
        api.getSetting("global_rest_seconds"),
      ])
        .then(([tpl, setting]) => {
          const globalRestVal = Number(setting?.value ?? 90);
          console.log("[editor] global_rest_seconds setting:", setting, "=>", globalRestVal);
          setGlobalRest(globalRestVal);
          setName(tpl.name);
          setType(tpl.type);
          setHiitFormat(tpl.hiit_format || "amrap");
          setTimeLimitMinutes(tpl.time_limit_seconds ? Math.round(tpl.time_limit_seconds / 60) : 10);
          setRoundCount(tpl.round_count || 4);
          setExercises(
            (tpl.exercises || []).map((ex: any) => {
              const key = `server-${ex.id}`;
              return {
                localId: key,
                id: ex.id,
                libraryExerciseId: ex.exercise_library_id,
                name: ex.name ?? "",
                progression_type: ex.progression_type || "linear",
                gif_url: ex.gif_url ?? null,
                rest_seconds: ex.is_overridden ? ex.rest_seconds : globalRestVal,
                is_overridden: ex.is_overridden ?? false,
                // API/per_set_data holds canonical lbs + meters; the editor's
                // SetRow state holds display values. One conversion on load,
                // the inverse on save — never both, never twice.
                sets: ex.per_set_data
                ? JSON.parse(ex.per_set_data).map((s: SetRow) => ({
                    weight: toDisplayWeight(s.weight ?? 0),
                    reps: s.reps ?? 10,
                    distance: toDisplayDistance(s.distance ?? 0),
                    time_seconds: s.time_seconds ?? 0,
                  }))
                : [{ weight: toDisplayWeight(ex.start_weight || 0), reps: ex.reps_target || 10 }],
              };
            })
          );
          // Initialize toggle state from exercise's is_overridden flag
          const restEditingInit: Record<string, boolean> = {};
          (tpl.exercises || []).forEach((ex: any) => {
            restEditingInit[`server-${ex.id}`] = ex.is_overridden ?? false;
          });
          setExerciseRestEditing(restEditingInit);
        })
        .catch((e) => log.error("template_load_failed", { template_id: templateId, error: e }))
        .finally(() => setLoading(false));
      return;
    }

    let cancelled = false;
    setLoading(true);
    api
      .getSetting("global_rest_seconds")
      .then((setting) => {
        if (!cancelled && setting?.value) {
          setGlobalRest(Number(setting.value));
        }
      })
      .catch(() => {});

    const draft = loadDraft();
    if (draft) {
      setName(draft.name);
      setType(draft.type);
      if (draft.exercises?.length) {
        setExercises(draft.exercises);
      }
    }
    if (!cancelled) setLoading(false);

    return () => {
      cancelled = true;
    };
  }, [templateId, loadDraft]);

  useEffect(() => {
    if (templateId) return;
    saveDraft({ name, type, hiitFormat, timeLimitMinutes, roundCount, exercises });
  }, [name, type, hiitFormat, timeLimitMinutes, roundCount, exercises, templateId, saveDraft]);

  const updateSet = (exIdx: number, setIdx: number, patch: Partial<SetRow>) => {
    setExercises((list) => {
      const next = [...list];
      const sets = [...next[exIdx].sets];
      sets[setIdx] = { ...sets[setIdx], ...patch };
      next[exIdx] = { ...next[exIdx], sets };
      return next;
    });
  };

  const addSet = (exIdx: number) => {
    setExercises((list) => {
      const next = [...list];
      next[exIdx] = {
        ...next[exIdx],
        sets: [...next[exIdx].sets, { weight: 0, reps: 0 }],
      };
      return next;
    });
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    setExercises((list) => {
      const next = [...list];
      if (next[exIdx].sets.length <= 1) return list;
      next[exIdx] = {
        ...next[exIdx],
        sets: next[exIdx].sets.filter((_, i) => i !== setIdx),
      };
      return next;
    });
  };

  const moveExercise = (idx: number, direction: -1 | 1) => {
    setExercises((list) => {
      const next = [...list];
      const target = idx + direction;
      if (target < 0 || target >= next.length) return list;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const batchSetProgression = (value: string) => {
    const mapped = new Map<string, string>();
    for (const ex of exercises) mapped.set(ex.localId, value);
    setExerciseProgressionOverrides(Object.fromEntries(mapped.entries()) as Record<string, string>);
    setExercises((list) => list.map((ex) => ({ ...ex, progression_type: value })));
  };

  const toggleExerciseDeload = (localId: string) => {
    setExerciseDeloadOverrides((prev) => ({ ...prev, [localId]: !prev[localId] }));
  };

  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      let tpl: WorkoutTemplate;
      if (templateId) {
        tpl = (await api.updateTemplate(templateId, {
          name,
          type,
          hiit_format: hiitFormat,
          time_limit_seconds: timeLimitMinutes * 60,
          round_count: hiitFormat === "for_rounds" ? roundCount : undefined,
        })) as WorkoutTemplate;
      } else {
        tpl = (await api.createTemplate({
          context_id: contextId,
          name,
          type,
          order: 0,
          hiit_format: hiitFormat,
          time_limit_seconds: timeLimitMinutes * 60,
          round_count: hiitFormat === "for_rounds" ? roundCount : undefined,
        })) as WorkoutTemplate;
      }

      const existing = exercises.filter((ex) => ex.id);
      const existingIds = existing.map((ex) => ex.id!).filter(Boolean);
      const currentExercises = await api.getExercises(tpl.id);
      for (const cur of currentExercises) {
        if (!existingIds.includes(cur.id)) {
          await api.deleteExercise(cur.id);
        }
      }

      for (let idx = 0; idx < exercises.length; idx++) {
        const ex = exercises[idx];
        if (!ex.name.trim()) continue;
        const perSetData = JSON.stringify(
          ex.sets.map((s) => ({
            weight: fromDisplayWeight(s.weight ?? 0),
            reps: s.reps ?? 0,
            distance: fromDisplayDistance(s.distance ?? 0),
            time_seconds: s.time_seconds ?? 0,
          }))
        );
        console.log("[editor] saving exercise", { id: ex.id, localId: ex.localId, is_overridden: exerciseRestEditing[ex.localId], rest_seconds: exerciseRestOverrides[ex.localId] ?? globalRest });
        const base = {
          template_id: tpl.id,
          name: ex.name,
          exercise_library_id: ex.libraryExerciseId,
          sets_target: ex.sets.length,
          reps_target: ex.sets[0]?.reps || 10,
          start_weight: fromDisplayWeight(ex.sets[0]?.weight ?? 0),
          rest_seconds: exerciseRestOverrides[ex.localId] ?? globalRest,
          is_overridden: exerciseRestEditing[ex.localId] ?? false,
          order: idx,
          per_set_data: perSetData,
          progression_type: exerciseProgressionOverrides[ex.localId] ?? ex.progression_type ?? "linear",
          deload_override: exerciseDeloadOverrides[ex.localId] ?? false,
        };
        if (ex.id) {
          await api.updateExercise(ex.id, base);
        } else {
          await api.createExercise(base);
        }
      }

      clearDraft();
      onSaved(tpl.id);
    } catch (e) {
      log.error("template_save_failed", { template_id: templateId, context_id: contextId, error: e });
      alert("Save failed. Check console.");
    } finally {
      setSaving(false);
    }
  };

  const addFromLibrary = (ex: ExerciseLibraryItem) => {
    const newEx: DraftExercise = {
      localId: `new-${Date.now()}-${Math.random()}`,
      id: undefined,
      libraryExerciseId: ex.id,
      name: toTitle(ex.name),
      gif_url: ex.gif_url ?? null,
      sets: ex.measurement_type === "distance" ? [{ distance: 0 }] : [{ weight: 0, reps: 0 }],
      rest_seconds: globalRest,
      is_overridden: false,
      category: ex.category ?? undefined,
      primary_equipment: ex.primary_equipment ?? undefined,
      measurement_type: ex.measurement_type ?? undefined,
    };
    setExercises((e) => [...e, newEx]);
    setSearch("");
    setSelectedMuscle(null);
    setSelectedEquipment(null);
  };

  useEffect(() => {
    setLoadingLibrary(true);
    api
      .searchExerciseLibrary("")
      .then((data) => {
        setLibrary(data as ExerciseLibraryItem[]);
        setLoadingLibrary(false);
      })
      .catch(() => setLoadingLibrary(false));
  }, []);

  // Load settings
  useEffect(() => {
    let cancelled = false;
    // Equipment
    const cached = typeof window !== "undefined" ? localStorage.getItem("equipment_enabled") : null;
    if (cached) {
      try {
        const enabled = JSON.parse(cached);
        setEquipmentEnabled(Array.isArray(enabled) ? enabled : []);
      } catch {
        // ignore
      }
    }
    // Coach progression
    const cpCached = typeof window !== "undefined" ? localStorage.getItem("coach_progression") : null;
    if (cpCached) {
      setCoachProgression(cpCached !== "false");
    }
    api.listSettings().then((items: any[]) => {
      if (cancelled) return;
      const equipSetting = items.find((s: any) => s.key === "equipment_enabled");
      if (equipSetting?.value) {
        try {
          const enabled = JSON.parse(equipSetting.value);
          setEquipmentEnabled(Array.isArray(enabled) ? enabled : []);
        } catch {
          setEquipmentEnabled([]);
        }
      }
      const cpSetting = items.find((s: any) => s.key === "coach_progression");
      if (cpSetting?.value) {
        setCoachProgression(cpSetting.value !== "false");
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const muscleFilters = useMemo(() => {
    // Consolidate muscle groups: merge upper/lower variants
    const mergedGroups: Record<string, string> = {
      "upper arms": "Arms",
      "lower arms": "Arms",
      "upper legs": "Legs",
      "lower legs": "Legs",
      "back": "Back",
      "chest": "Chest",
      "shoulders": "Shoulders",
      "waist": "Core",
      "neck": "Neck",
      "cardio": "Cardio",
    };
    const map = new Map<string, number>();
    for (const ex of library) {
      const raw = (ex.muscle_group || "").trim();
      if (!raw) continue;
      const consolidated = mergedGroups[raw.toLowerCase()] || toTitle(raw);
      map.set(consolidated, (map.get(consolidated) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [library]);

  const equipmentFilters = useMemo(() => {
    const map = new Map<string, number>();
    // Map from primary_equipment key to display name
    const keyToDisplay: Record<string, string> = {
      bodyweight: "Bodyweight",
      dumbbell: "Dumbbells",
      barbell: "Barbell",
      cable: "Cable Machine",
      machine: "Machines",
      resistance_band: "Resistance Bands",
      stretching: "Stretching",
      kettlebell: "Kettlebell",
      plates: "Weight Plates",
      stability_ball: "Stability Ball",
      medicine_ball: "Medicine Ball",
      rope: "Rope",
      cardio: "Cardio",
      roller: "Ab Roller",
      sledge: "Sledge Hammer",
      tire: "Tire",
      arms_forearm: "Wrist Roller",
    };
    for (const ex of library) {
      const pe = ex.primary_equipment;
      if (!pe) continue;
      // Only count if equipment is enabled in settings
      if (equipmentEnabled.length === 0 || equipmentEnabled.includes(pe)) {
        const display = keyToDisplay[pe] || toTitle(pe);
        map.set(display, (map.get(display) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [library, equipmentEnabled]);

  const results = useMemo(() => {
    let items = library.map((ex) => {
      let score = 0;
      const q = search.trim().toLowerCase();
      if (q.length >= 2) {
        const nameLower = ex.name.toLowerCase();
        if (nameLower === q) {
          score = 100;
        } else if (nameLower.startsWith(q)) {
          score = 50;
        } else if (nameLower.includes(q)) {
          score = 10;
        } else {
          return { ...ex, _score: -1 };
        }
      }
      return { ...ex, _score: score };
    });
    items = items.filter((ex) => ex._score >= 0);
    items = items.sort((a, b) => b._score - a._score || a.name.localeCompare(b.name));
    if (selectedMuscle) {
      items = items.filter((ex) => {
        // Map raw muscle group to consolidated name
        const mergedGroups: Record<string, string> = {
          "upper arms": "Arms",
          "lower arms": "Arms",
          "upper legs": "Legs",
          "lower legs": "Legs",
          "back": "Back",
          "chest": "Chest",
          "shoulders": "Shoulders",
          "waist": "Core",
          "neck": "Neck",
          "cardio": "Cardio",
        };
        const raw = (ex.muscle_group || "").trim().toLowerCase();
        const consolidated = mergedGroups[raw] || toTitle(raw);
        return raw && consolidated === selectedMuscle;
      });
    }
    if (selectedEquipment) {
      // Map display name back to primary_equipment key
      const displayToKey: Record<string, string> = {
        "Bodyweight": "bodyweight",
        "Dumbbells": "dumbbell",
        "Barbell": "barbell",
        "Cable Machine": "cable",
        "Machines": "machine",
        "Resistance Bands": "resistance_band",
        "Stretching": "stretching",
        "Kettlebell": "kettlebell",
        "Weight Plates": "plates",
        "Stability Ball": "stability_ball",
        "Medicine Ball": "medicine_ball",
        "Rope": "rope",
        "Cardio": "cardio",
        "Ab Roller": "roller",
        "Sledge Hammer": "sledge",
        "Tire": "tire",
        "Wrist Roller": "arms_forearm",
      };
      const peKey = displayToKey[selectedEquipment];
      items = items.filter((ex) => ex.primary_equipment === peKey);
    }
    // Filter by enabled equipment settings
    if (equipmentEnabled.length > 0) {
      items = items.filter((ex) => {
        const pe = ex.primary_equipment;
        return pe && equipmentEnabled.includes(pe);
      });
    }
    return items;
  }, [library, search, selectedMuscle, selectedEquipment, equipmentEnabled]);

  const toggleExerciseRestEdit = (ex: DraftExercise, enabled: boolean) => {
    const key = ex.localId;
    if (enabled) {
      setExerciseRestEditing((prev) => ({ ...prev, [key]: true }));
      setExerciseRestDraft((prev) => ({
        ...prev,
        [key]: String(exerciseRestOverrides[key] ?? ex.rest_seconds),
      }));
    } else {
      setExerciseRestEditing((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setExerciseRestDraft((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const commitExerciseRest = (ex: DraftExercise, value: string) => {
    const val = parseInt(value, 10);
    if (!Number.isNaN(val) && val >= 0) {
      setExerciseRestOverrides((prev) => ({ ...prev, [ex.localId]: val }));
    }
  };

  const toggleExerciseProgressionEdit = (ex: DraftExercise, enabled: boolean) => {
    const key = ex.localId;
    setExerciseProgressionEditing((prev) => ({ ...prev, [key]: enabled }));
  };

  const commitExerciseProgression = (ex: DraftExercise, value: string) => {
    setExerciseProgressionOverrides((prev) => ({ ...prev, [ex.localId]: value }));
  };

  const removeExercise = (idx: number) => {
    setExercises((list) => list.filter((_, i) => i !== idx));
  };

  const deleteExercise = async (ex: DraftExercise, idx: number) => {
    if (!window.confirm(`Remove "${ex.name || "this exercise"}"?`)) return;
    if (ex.id) {
      try {
        await api.deleteExercise(ex.id);
      } catch (err) {
        console.error(err);
      }
    }
    removeExercise(idx);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setExercises((prev) => {
      const activeIndex = prev.findIndex((e) => e.localId === active.id);
      const overIndex = prev.findIndex((e) => e.localId === over.id);
      return arrayMove(prev, activeIndex, overIndex);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight">{templateId ? "Edit Routine" : "New Routine"}</h2>
        <button
          onClick={onBack}
          className="text-sm text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded-lg hover:bg-slate-800/50"
        >
          Back
        </button>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 text-center py-6">Loading routine...</div>
      ) : (
        <>
          <div className="space-y-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Routine name"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm"
            >
              <option value="strength">Strength</option>
              <option value="hiit">HIIT</option>
              <option value="active_rest">Active Rest</option>
              </select>
              {type === "hiit" && (
              <div className="space-y-3">
                <select
                  value={hiitFormat}
                  onChange={(e) => setHiitFormat(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm"
                >
                  <option value="amrap">AMRAP — As Many Rounds As Possible</option>
                  <option value="for_rounds">For Rounds — Fixed Number of Rounds</option>
                </select>
                {hiitFormat === "amrap" ? (
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Time Limit</label>
                  <select
                    value={timeLimitMinutes}
                    onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm"
                  >
                    <option value={5}>5 minutes</option>
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={20}>20 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </div>
                ) : (
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Number of Rounds</label>
                  <select
                    value={roundCount}
                    onChange={(e) => setRoundCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm"
                  >
                    <option value={1}>1 round</option>
                    <option value={2}>2 rounds</option>
                    <option value={3}>3 rounds</option>
                    <option value={4}>4 rounds</option>
                    <option value={5}>5 rounds</option>
                    <option value={6}>6 rounds</option>
                    <option value={8}>8 rounds</option>
                    <option value={10}>10 rounds</option>
                    <option value={12}>12 rounds</option>
                    <option value={15}>15 rounds</option>
                    <option value={20}>20 rounds</option>
                  </select>
                </div>
                )}
              </div>
              )}

          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Exercises</h3>
              <span className="text-xs text-slate-500">
                {exercises.length} exercise{exercises.length !== 1 ? "s" : ""}
              </span>
            </div>
            {!coachProgression && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-[10px] text-slate-500 uppercase tracking-wider mr-1">Set all progression</div>
              {(["default", "linear", "double", "percentage", "autoregulated"] as const).map((p) => {
                let allMatch: boolean;
                if (p === "default") {
                  // "Default" is active when no override exists OR all exercises use their default
                  const hasOverrides = Object.keys(exerciseProgressionOverrides).length > 0;
                  allMatch = !hasOverrides;
                } else {
                  allMatch = exercises.length > 0 && exercises.every((ex) => ex.progression_type === p);
                }
                const isDefault = p === "default";
                return (
                  <button
                    key={p}
                    onClick={() => {
                      if (isDefault) {
                        // Clear all overrides - let app/coach dictate
                        setExerciseProgressionOverrides({});
                        setExercises((list) => list.map((ex) => ({ ...ex, progression_type: undefined })));
                      } else {
                        batchSetProgression(p);
                      }
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      allMatch
                        ? isDefault
                          ? "border-indigo-500 bg-indigo-900/30 text-indigo-300"
                          : "border-indigo-500 bg-indigo-900/30 text-indigo-300"
                        : "border-slate-700 bg-slate-800/50 text-slate-500"
                    }`}
                  >
                    {isDefault ? "Default" : p}
                  </button>
                );
              })}
            </div>
            )}

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={exercises.map((ex) => ex.localId)} strategy={verticalListSortingStrategy}>
                <div className="space-y-3">
                  {exercises.map((ex, idx) => (
                    <SortableItem key={ex.localId} id={ex.localId} className="relative rounded-2xl border border-slate-800 bg-slate-900/50 p-3 pl-8 space-y-3">
                      <div
                        className="absolute left-2 top-2 z-10 flex items-center justify-center rounded-lg bg-slate-900/80 border border-slate-800 px-1.5 py-1 text-slate-600 active:cursor-grabbing"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {ex.gif_url ? (
                      <img
                        src={resolveMediaUrl(ex.gif_url)!}
                        alt={ex.name}
                        className="h-10 w-10 rounded-lg object-cover border border-slate-800 bg-slate-900 shrink-0"
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    ) : null}
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Exercise {idx + 1}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const nameInput = document.getElementById(`exercise-name-${ex.localId}`);
                        if (nameInput) {
                          nameInput.scrollIntoView({ behavior: "smooth", block: "center" });
                          nameInput.focus();
                        }
                      }}
                      className="flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-950/40 px-3.5 py-2.5 text-indigo-300 hover:bg-indigo-900/60 active:scale-95 transition-all"
                      aria-label={`Edit ${ex.name || "exercise"}`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" /></svg>
                      <span className="text-xs font-semibold">Edit</span>
                    </button>
                    <button
                      onClick={() => deleteExercise(ex, idx)}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-950/40 px-3.5 py-2.5 text-rose-400 hover:bg-rose-900/60 active:scale-95 transition-all"
                      aria-label={`Delete ${ex.name || "exercise"}`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022.166m0 0a48.11 48.108 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                      <span className="text-xs font-semibold">Delete</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <input
                    id={`exercise-name-${ex.localId}`}
                    value={ex.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExercises((list) => {
                        const next = [...list];
                        next[idx] = { ...next[idx], name: val };
                        return next;
                      });
                    }}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-200"
                    placeholder="Exercise name"
                  />
                  {ex.measurement_type !== "distance" && (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          value={exerciseRestDraft[ex.localId] ?? String(exerciseRestEditing[ex.localId] ? ex.rest_seconds : globalRest)}
                          disabled={!exerciseRestEditing[ex.localId]}
                          onChange={(e) => {
                            commitExerciseRest(ex, e.target.value);
                            setExerciseRestDraft((prev) => ({ ...prev, [ex.localId]: e.target.value }));
                          }}
                          className={`w-12 rounded-md border px-1.5 py-0.5 text-center text-xs tabular-nums transition-colors ${
                            exerciseRestEditing[ex.localId]
                              ? "border-indigo-500 bg-slate-950 text-slate-200 focus:outline-none focus:border-indigo-400"
                              : "border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => toggleExerciseRestEdit(ex, !exerciseRestEditing[ex.localId])}
                          className={`flex h-5 w-9 items-center rounded-full border px-0.5 transition-colors ${
                            exerciseRestEditing[ex.localId]
                              ? "border-indigo-500 bg-indigo-600 justify-end"
                              : "border-slate-700 bg-slate-800 justify-start"
                          }`}
                          title={exerciseRestEditing[ex.localId] ? "Override rest" : "Use global rest"}
                        >
                          <div className="h-3 w-3 rounded-full bg-white shadow-sm" />
                        </button>
                      </div>
                      <span className="text-xs text-slate-500">sec</span>
                    </div>
                  )}
                  <div className="inline-flex items-center gap-1 ml-1">
                    <button
                      onClick={() => moveExercise(idx, -1)}
                      disabled={idx === 0}
                      className="text-xs text-slate-500 hover:text-slate-200 disabled:opacity-30 px-1.5 py-1 rounded-lg hover:bg-slate-800/60"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => moveExercise(idx, 1)}
                      disabled={idx === exercises.length - 1}
                      className="text-xs text-slate-500 hover:text-slate-200 disabled:opacity-30 px-1.5 py-1 rounded-lg hover:bg-slate-800/60"
                    >
                      ↓
                    </button>
                  </div>
                </div>

                {!coachProgression && (
                <div className="flex items-center gap-2">
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider">Progression</div>
                  {exerciseProgressionEditing[ex.localId] ? (
                    <select
                      value={exerciseProgressionOverrides[ex.localId] ?? ex.progression_type ?? "linear"}
                      onChange={(e) => commitExerciseProgression(ex, e.target.value)}
                      className="rounded-xl border border-indigo-700 bg-slate-950 px-2 py-1.5 text-xs text-indigo-200 focus:outline-none focus:border-indigo-500/50"
                    >
                      {["linear", "double", "percentage", "autoregulated"].map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="rounded-xl border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-400">
                      {ex.progression_type || "linear"}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleExerciseProgressionEdit(ex, !exerciseProgressionEditing[ex.localId])}
                    className={`flex h-5 w-9 items-center rounded-full border px-0.5 transition-colors ${
                      exerciseProgressionEditing[ex.localId]
                        ? "border-indigo-500 bg-indigo-600 justify-end"
                        : "border-slate-700 bg-slate-800 justify-start"
                    }`}
                    title={exerciseProgressionEditing[ex.localId] ? "Use template progression" : "Override progression"}
                  >
                    <div className="h-3 w-3 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
                    {type === "hiit" ? "Per Round" : "Sets"}
                  </div>
                  {type === "hiit" ? (
                    <div className="grid grid-cols-2 gap-3">
                      {ex.category === "cardio" ? (
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500">Distance per round</label>
                          <div className="flex gap-1">
                            <input
                              type="number"
                              value={ex.sets[0]?.distance ?? ex.sets[0]?.weight ?? ""}
                              onChange={(e) => updateSet(idx, 0, { distance: Number(e.target.value) || 0, weight: 0 })}
                              placeholder={distanceInputPlaceholder(getUnitsPreference())}
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                            />
                            <span className="text-xs text-slate-500 self-center">{distanceUnitLabel(getUnitsPreference())}</span>
                          </div>
                        </div>
                      ) : ex.primary_equipment === "bodyweight" ? (
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500">Reps per round</label>
                          <input
                            type="number"
                            value={ex.sets[0]?.reps || ""}
                            onChange={(e) => updateSet(idx, 0, { reps: Number(e.target.value) || 0 })}
                            placeholder="Reps"
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                          />
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500">Weight per round</label>
                            <input
                              type="number"
                              value={ex.sets[0]?.weight || ""}
                              onChange={(e) => updateSet(idx, 0, { weight: Number(e.target.value) || 0 })}
                              placeholder={weightInputPlaceholder(getUnitsPreference())}
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500">Reps per round</label>
                            <input
                              type="number"
                              value={ex.sets[0]?.reps || ""}
                              onChange={(e) => updateSet(idx, 0, { reps: Number(e.target.value) || 0 })}
                              placeholder="Reps"
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  ) : ex.measurement_type === "distance" ? (
                    <div className="grid gap-2">
                      {ex.sets.map((s, setIdx) => (
                        <div
                          key={setIdx}
                          className="bg-slate-950/50 rounded-xl px-2 py-1.5"
                        >
                          <div className="text-[11px] font-bold text-slate-500 mb-1">Set {setIdx + 1}</div>
                          <div className="grid grid-cols-[1fr_1fr] gap-2">
                            <div>
                              <label className="text-[10px] text-slate-500 mb-0.5 block">Distance</label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={s.distance || ""}
                                  onChange={(e) => updateSet(idx, setIdx, { distance: Number(e.target.value) || 0 })}
                                  placeholder={distanceInputPlaceholder(getUnitsPreference())}
                                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                                />
                                <span className="text-xs text-slate-500 self-center">{distanceUnitLabel(getUnitsPreference())}</span>
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-500 mb-0.5 block">Time</label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={Math.floor((s.time_seconds || 0) / 60) || ""}
                                  onChange={(e) => {
                                    const mins = Number(e.target.value) || 0;
                                    updateSet(idx, setIdx, { time_seconds: mins * 60 });
                                  }}
                                  placeholder="Min"
                                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                                />
                                <span className="text-xs text-slate-500">:</span>
                                <input
                                  type="number"
                                  value={((s.time_seconds || 0) % 60) || ""}
                                  onChange={(e) => {
                                    const mins = Math.floor((s.time_seconds || 0) / 60);
                                    const secs = Number(e.target.value) || 0;
                                    updateSet(idx, setIdx, { time_seconds: mins * 60 + secs });
                                  }}
                                  placeholder="Sec"
                                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                                />
                                <span className="text-xs text-slate-500 self-center">sec</span>
                              </div>
                            </div>
                          </div>
                          {(s.distance || 0) > 0 && (s.time_seconds || 0) > 0 && (
                            <div className="mt-1.5 flex items-center gap-2 text-xs">
                              <span className="text-slate-500">Pace:</span>
                              <span className="font-semibold text-indigo-400">
                                {getUnitsPreference() === "metric"
                                  ? `${((s.time_seconds || 0) / 60 / ((s.distance || 0) / 1000)).toFixed(1)} min/km`
                                  : `${((s.time_seconds || 0) / 60 / (s.distance || 0)).toFixed(1)} min/mi`}
                              </span>
                            </div>
                          )}
                          {ex.sets.length > 1 && (
                            <button
                              onClick={() => removeSet(idx, setIdx)}
                              className="text-rose-500/80 hover:text-rose-400 transition-colors px-2 py-1 rounded-lg hover:bg-rose-950/30 mt-1 inline-flex"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : ex.measurement_type === "distance" ? (
                    <div className="grid gap-2">
                      {ex.sets.map((s, setIdx) => (
                        <div
                          key={setIdx}
                          className="bg-slate-950/50 rounded-xl px-2 py-1.5"
                        >
                          <div className="text-[11px] font-bold text-slate-500 mb-1">Set {setIdx + 1}</div>
                          <div className="grid grid-cols-[1fr_1fr] gap-2">
                            <div>
                              <label className="text-[10px] text-slate-500 mb-0.5 block">Distance</label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={s.distance || ""}
                                  onChange={(e) => updateSet(idx, setIdx, { distance: Number(e.target.value) || 0 })}
                                  placeholder={distanceInputPlaceholder(getUnitsPreference())}
                                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                                />
                                <span className="text-xs text-slate-500 self-center">{distanceUnitLabel(getUnitsPreference())}</span>
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-500 mb-0.5 block">Time</label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={Math.floor((s.time_seconds || 0) / 60) || ""}
                                  onChange={(e) => {
                                    const mins = Number(e.target.value) || 0;
                                    updateSet(idx, setIdx, { time_seconds: mins * 60 });
                                  }}
                                  placeholder="Min"
                                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                                />
                                <span className="text-xs text-slate-500">:</span>
                                <input
                                  type="number"
                                  value={((s.time_seconds || 0) % 60) || ""}
                                  onChange={(e) => {
                                    const mins = Math.floor((s.time_seconds || 0) / 60);
                                    const secs = Number(e.target.value) || 0;
                                    updateSet(idx, setIdx, { time_seconds: mins * 60 + secs });
                                  }}
                                  placeholder="Sec"
                                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                                />
                                <span className="text-xs text-slate-500 self-center">sec</span>
                              </div>
                            </div>
                          </div>
                          {(s.distance || 0) > 0 && (s.time_seconds || 0) > 0 && (
                            <div className="mt-1.5 flex items-center gap-2 text-xs">
                              <span className="text-slate-500">Pace:</span>
                              <span className="font-semibold text-indigo-400">
                                {getUnitsPreference() === "metric"
                                  ? `${((s.time_seconds || 0) / 60 / ((s.distance || 0) / 1000)).toFixed(1)} min/km`
                                  : `${((s.time_seconds || 0) / 60 / (s.distance || 0)).toFixed(1)} min/mi`}
                              </span>
                            </div>
                          )}
                          {ex.sets.length > 1 && (
                            <button
                              onClick={() => removeSet(idx, setIdx)}
                              className="text-rose-500/80 hover:text-rose-400 transition-colors px-2 py-1 rounded-lg hover:bg-rose-950/30 mt-1 inline-flex"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : ex.primary_equipment === "bodyweight" ? (
                    <div className="grid gap-2">
                      {ex.sets.map((s, setIdx) => (
                        <div
                          key={setIdx}
                          className="grid grid-cols-[auto_1fr_auto] items-center gap-1.5 bg-slate-950/50 rounded-xl px-2 py-1.5"
                        >
                          <div className="text-[11px] font-bold text-slate-500 w-6 text-center">{setIdx + 1}</div>
                          <input
                            type="number"
                            value={s.reps || ""}
                            onChange={(e) => updateSet(idx, setIdx, { reps: Number(e.target.value) || 0 })}
                            placeholder="Reps"
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                          />
                          {ex.sets.length > 1 && (
                            <button
                              onClick={() => removeSet(idx, setIdx)}
                              className="text-rose-500/80 hover:text-rose-400 transition-colors px-2 py-1 rounded-lg hover:bg-rose-950/30"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      {ex.sets.map((s, setIdx) => (
                        <div
                          key={setIdx}
                          className="grid grid-cols-[auto_1fr_1fr_auto] items-center gap-1.5 bg-slate-950/50 rounded-xl px-2 py-1.5"
                        >
                          <div className="text-[11px] font-bold text-slate-500 w-6 text-center">{setIdx + 1}</div>
                          <input
                            type="number"
                            value={s.weight || ""}
                            onChange={(e) => updateSet(idx, setIdx, { weight: Number(e.target.value) || 0 })}
                            placeholder={weightInputPlaceholder(getUnitsPreference())}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                          />
                          <input
                            type="number"
                            value={s.reps || ""}
                            onChange={(e) => updateSet(idx, setIdx, { reps: Number(e.target.value) || 0 })}
                            placeholder="Reps"
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-semibold text-center"
                          />
                          {ex.sets.length > 1 && (
                            <button
                              onClick={() => removeSet(idx, setIdx)}
                              className="text-rose-500/80 hover:text-rose-400 transition-colors px-2 py-1 rounded-lg hover:bg-rose-950/30"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {type !== "hiit" && (
                    <button
                      onClick={() => addSet(idx)}
                      className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors font-medium flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-indigo-950/30"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add Set
                    </button>
                  )}
                </div>
                </SortableItem>
                ))}
                </div>
              </SortableContext>
            </DndContext>
            {exercises.length === 0 && (
              <div className="text-xs text-slate-600 text-center py-2">
                Add exercises from the library below.
              </div>
            )}
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="font-semibold text-sm text-slate-400">Exercise Library</h3>
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest">Choose Body Part</div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedMuscle(null)}
                  className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border whitespace-nowrap transition-colors ${
                    selectedMuscle === null
                      ? "border-indigo-500 bg-indigo-950/50 text-indigo-300"
                      : "border-slate-700 bg-slate-900 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  All
                </button>
                {muscleFilters.map(({ name, count }) => (
                  <button
                    key={name}
                    onClick={() => setSelectedMuscle(selectedMuscle === name ? null : name)}
                    className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border whitespace-nowrap transition-colors ${
                      selectedMuscle === name
                        ? "border-indigo-500 bg-indigo-950/50 text-indigo-300"
                        : "border-slate-700 bg-slate-900 text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {name} <span className="text-slate-600">({count})</span>
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest">Equipment</div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedEquipment(null)}
                  className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border whitespace-nowrap transition-colors ${
                    selectedEquipment === null
                      ? "border-indigo-500 bg-indigo-950/50 text-indigo-300"
                      : "border-slate-700 bg-slate-900 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  All
                </button>
                {equipmentFilters.map(({ name, count }) => (
                  <button
                    key={name}
                    onClick={() => setSelectedEquipment(selectedEquipment === name ? null : name)}
                    className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border whitespace-nowrap transition-colors ${
                      selectedEquipment === name
                        ? "border-indigo-500 bg-indigo-950/50 text-indigo-300"
                        : "border-slate-700 bg-slate-900 text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {name} <span className="text-slate-600">({count})</span>
                  </button>
                ))}
              </div>
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exercises..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm"
            />
            {loadingLibrary && <div className="text-xs text-slate-500">Searching...</div>}
            {!loadingLibrary && search.trim().length >= 2 && results.length === 0 && (
              <div className="text-xs text-slate-500">No matches. Try adjusting your filters or search term.</div>
            )}
            <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto">
              {results.map((ex) => (
                <div className="flex items-center gap-2" key={ex.id}>
                  <div
                    onClick={() => {
                      const url = resolveMediaUrl(ex.gif_url) || resolveMediaUrl(ex.image_url);
                      if (url) openPreview(url);
                    }}
                    className="shrink-0"
                  >
                    {ex.gif_url ? (
                      <img
                        src={resolveMediaUrl(ex.gif_url)!}
                        alt={ex.name}
                        className="h-12 w-12 rounded-xl object-cover border border-slate-800 bg-slate-900 shrink-0"
                        loading="lazy"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : ex.image_url ? (
                      <img
                        src={resolveMediaUrl(ex.image_url)!}
                        alt={ex.name}
                        className="h-12 w-12 rounded-xl object-cover border border-slate-800 bg-slate-900 shrink-0"
                        loading="lazy"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900 shrink-0 flex items-center justify-center text-xs font-semibold text-slate-300">
                        {ex.name.trim()[0] ? ex.name.trim()[0].toUpperCase() : "?"}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{toTitle(ex.name)}</div>
                    <div className="text-xs text-slate-400 space-x-2">
                      {ex.muscle_group ? <span>{toTitle(ex.muscle_group)}</span> : null}
                      {ex.equipment ? <span>· {toTitle(ex.equipment)}</span> : null}
                      <span>· {ex.default_rest_seconds}s rest</span>
                    </div>
                  </div>
                  <button
                    onClick={() => addFromLibrary(ex)}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => {
              clearDraft();
              if (typeof onCancel === "function") {
                onCancel();
              } else {
                onBack();
              }
            }}
            className="w-full rounded-2xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold py-3 text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 text-sm transition-colors disabled:opacity-70"
          >
            {saving ? "Saving..." : "Save Routine"}
          </button>
        </>
      )}
    </div>
  );
}
