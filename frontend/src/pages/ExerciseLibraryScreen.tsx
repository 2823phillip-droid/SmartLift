import { useState, useEffect, useMemo, useRef } from "react";
import { api, resolveMediaUrl } from "../api";
import { log } from "../utils/logger";

type ExerciseLibraryItem = {
  id: number;
  name: string;
  muscle_group: string | null;
  equipment: string | null;
  primary_equipment: string | null;
  default_rest_seconds: number;
  video_url: string | null;
  image_url: string | null;
  gif_url: string | null;
  is_compound: boolean | null;
  is_custom: boolean;
  user_id: number | null;
  measurement_type: string | null;
  program_worthy: boolean | null;
  description: string | null;
  _showDescription: boolean;
};

type FilterItem = { label: string; value: string | null };

const MUSCLE_GROUPS: FilterItem[] = [
  { label: "All", value: null },
  { label: "Chest", value: "chest" },
  { label: "Back", value: "back" },
  { label: "Shoulders", value: "shoulders" },
  { label: "Arms", value: "arms" },
  { label: "Upper Legs", value: "upper legs" },
  { label: "Lower Legs", value: "lower legs" },
  { label: "Core", value: "core" },
  { label: "Waist", value: "waist" },
  { label: "Cardio", value: "cardio" },
  { label: "Full Body", value: "full_body" },
];

const EQUIPMENT: FilterItem[] = [
  { label: "All", value: null },
  { label: "Barbell", value: "barbell" },
  { label: "Dumbbell", value: "dumbbell" },
  { label: "Machine", value: "machine" },
  { label: "Cable", value: "cable" },
  { label: "Bodyweight", value: "bodyweight" },
  { label: "Kettlebell", value: "kettlebell" },
  { label: "Resistance Band", value: "resistance_band" },
];

const MEASUREMENT_TYPES: FilterItem[] = [
  { label: "All", value: null },
  { label: "Weight & Reps", value: "weight_reps" },
  { label: "Inverted Weight & Reps", value: "inverted_weight_reps" },
  { label: "Time & Reps", value: "time_reps" },
  { label: "Reps Only", value: "reps_only" },
  { label: "Distance", value: "distance" },
];

function ExerciseDetailView({ exercise, resolveMediaUrl, onBack, onDelete, onUpload, onUploadPhoto }: { exercise: ExerciseLibraryItem; resolveMediaUrl: (url: string | null | undefined) => string | null; onBack: () => void; onDelete: () => void; onUpload: () => void; onUploadPhoto: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950">
      {/* Header */}
      <div className="sticky top-0 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 flex items-center justify-between z-10">
        <button
          onClick={onBack}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h2 className="text-lg font-bold text-slate-100">Exercise Details</h2>
        <div className="w-10" />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto" ref={contentRef}>
        <div className="max-w-2xl mx-auto px-4 py-6">
          {/* Large media */}
          <div className="mb-6">
            {exercise.gif_url ? (
              <img
                src={resolveMediaUrl(exercise.gif_url)!}
                alt={exercise.name}
                className="w-64 h-64 rounded-2xl object-cover border-2 border-slate-700 bg-slate-800 shadow-xl"
              />
            ) : exercise.image_url ? (
              <img
                src={resolveMediaUrl(exercise.image_url)!}
                alt={exercise.name}
                className="w-64 h-64 rounded-2xl object-cover border-2 border-slate-700 bg-slate-800 shadow-xl"
              />
            ) : (
              <div className="w-64 h-64 rounded-2xl bg-slate-800 border-2 border-slate-700 flex items-center justify-center">
                <span className="text-xl text-slate-500">No GIF</span>
              </div>
            )}
          </div>

          {/* Exercise name */}
          <h1 className="text-2xl font-bold text-slate-100 mb-4">{exercise.name}</h1>

          {/* Attributes */}
          <div className="space-y-3">
            {exercise.is_custom && (
              <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full border uppercase text-amber-300 border-amber-700/60 bg-amber-900/30">
                Custom Exercise
              </span>
            )}
            {exercise.measurement_type && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-slate-400">Measurement:</span>
                <span className="text-slate-200 capitalize">{exercise.measurement_type.replace(/_/g, " ")}</span>
              </div>
            )}
            {exercise.muscle_group && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-slate-400">Muscle Group:</span>
                <span className="text-slate-200">{exercise.muscle_group}</span>
              </div>
            )}
            {exercise.primary_equipment && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-slate-400">Equipment:</span>
                <span className="text-slate-200">{exercise.primary_equipment}</span>
              </div>
            )}
            {exercise.default_rest_seconds !== undefined && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-slate-400">Default Rest:</span>
                <span className="text-slate-200">{exercise.default_rest_seconds}s</span>
              </div>
            )}
          </div>

          {/* Description */}
          {exercise.description ? (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">Description</h3>
              <p className="text-sm text-slate-300 leading-relaxed border-l-4 border-amber-700/40 pl-4">
                {exercise.description}
              </p>
            </div>
          ) : exercise.is_custom ? (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">Description</h3>
              <p className="text-xs text-slate-600 italic">No description provided.</p>
            </div>
          ) : null}

          {/* Upload photo for custom exercises */}
          {exercise.is_custom && (
            <label className="mb-4 block">
              <span className="text-xs font-medium text-slate-400 mb-2 block">Add Photo</span>
              <div className="border-2 border-dashed border-slate-700 rounded-xl p-4 text-center hover:border-amber-700/50 transition-colors cursor-pointer" onClick={onUpload}>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png"
                  onChange={(e) => onUploadPhoto(e)}
                  className="hidden"
                />
                <div className="text-2xl mb-1">📷</div>
                <div className="text-xs text-slate-400">Tap to add or change photo</div>
                <div className="text-[10px] text-slate-500 mt-1">JPEG or PNG, max 5MB</div>
              </div>
            </label>
          )}

          {/* Delete button for custom exercises */}
          {exercise.is_custom && (
            <button
              onClick={onDelete}
              className="mt-6 w-full rounded-2xl border border-red-700/60 bg-red-900/20 px-4 py-3 text-sm font-medium text-red-300 hover:bg-red-900/40 transition-colors"
            >
              Delete Exercise
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ExerciseLibraryScreen({ onBack }: { onBack: () => void }) {
  const [exercises, setExercises] = useState<ExerciseLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMuscle, setFilterMuscle] = useState<string | null>(null);
  const [filterEquipment, setFilterEquipment] = useState<string | null>(null);
  const [filterMeasurement, setFilterMeasurement] = useState<string | null>(null);
  const [showCustomOnly, setShowCustomOnly] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .searchExerciseLibrary("")
      .then((data: any[]) => {
        if (!cancelled) setExercises(data.map((item) => ({ ...item, _showDescription: false })) as ExerciseLibraryItem[]);
      })
      .catch((e) => log.error("exercise_library_load_failed", e))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  // Search with ranking: exact > prefix > substring
  const filtered = exercises
    .map((ex) => {
      let score = 0;
      if (showCustomOnly && !ex.is_custom) return { ...ex, _score: -1 }; // filtered out
      if (filterMuscle && ex.muscle_group !== filterMuscle) return { ...ex, _score: -1 };
      if (filterEquipment && ex.primary_equipment !== filterEquipment) return { ...ex, _score: -1 };
      if (filterMeasurement && ex.measurement_type !== filterMeasurement) return { ...ex, _score: -1 };
      
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const nameLower = ex.name.toLowerCase();
        if (nameLower === q) {
          score = 100; // exact match
        } else if (nameLower.startsWith(q)) {
          score = 50; // prefix match
        } else if (nameLower.includes(q)) {
          score = 10; // substring match
        } else {
          return { ...ex, _score: -1 }; // no match
        }
      }
      return { ...ex, _score: score };
    })
    .filter((ex) => ex._score >= 0)
    .sort((a, b) => b._score - a._score || a.name.localeCompare(b.name));

  // DEBUG: log search/filter state
  console.log('=== SEARCH DEBUG ===');
  console.log('searchQuery:', JSON.stringify(searchQuery));
  console.log('filterMuscle:', JSON.stringify(filterMuscle));
  console.log('filterEquipment:', JSON.stringify(filterEquipment));
  console.log('filterMeasurement:', JSON.stringify(filterMeasurement));
  console.log('showCustomOnly:', showCustomOnly);
  console.log('exercises count:', exercises.length);
  console.log('filtered count:', filtered.length);
  // Check if ID1106 is in exercises and filtered
  const has1106 = exercises.some(e => e.id === 1106);
  const has1107 = exercises.some(e => e.id === 1107);
  const filtered1106 = filtered.some(e => e.id === 1106);
  const filtered1107 = filtered.some(e => e.id === 1107);
  console.log('ID1106 in exercises:', has1106, '| in filtered:', filtered1106);
  console.log('ID1107 in exercises:', has1107, '| in filtered:', filtered1107);
  if (!filtered1106 && has1106) {
    const ex1106 = exercises.find(e => e.id === 1106);
    console.log('ID1106 details:', JSON.stringify({ name: ex1106?.name, muscle_group: ex1106?.muscle_group, measurement_type: ex1106?.measurement_type, is_custom: ex1106?.is_custom }));
  }
  console.log('filtered IDs sample:', filtered.slice(0, 15).map(e => ({ id: e.id, name: e.name })));

  const resetFilters = () => {
    setSearchQuery("");
    setFilterMuscle(null);
    setFilterEquipment(null);
    setFilterMeasurement(null);
    setShowCustomOnly(false);
  };

  const selectedExercise = useMemo(() => {
    if (selectedId === null) return null;
    return exercises.find((e) => e.id === selectedId) || null;
  }, [selectedId, exercises]);

  const handleDelete = async () => {
    if (!selectedExercise) return;
    try {
      await api.deleteExerciseLibraryEntry(selectedExercise.id);
      // Remove from local state
      setExercises((prev) => prev.filter((e) => e.id !== selectedExercise.id));
      setSelectedId(null);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to delete exercise");
    }
  };

  const handleUploadClick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/jpg,image/png";
    input.onchange = ((e: Event) => handleUploadPhoto(e as unknown as React.ChangeEvent<HTMLInputElement>)) as any;
    input.click();
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedExercise) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      alert("Please select an image file");
      return;
    }
    if (file.type !== "image/jpeg" && file.type !== "image/jpg" && file.type !== "image/png") {
      alert("Only JPEG or PNG images are supported");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Image must be less than 5MB");
      return;
    }

    try {
      await api.uploadExerciseImage(selectedExercise.id, file);
      // Refresh the exercise list to show the new image
      const updatedExercises = await api.searchExerciseLibrary("");
      setExercises(updatedExercises.map((item: ExerciseLibraryItem) => ({ ...item, _showDescription: false })));
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to upload image");
    }
  };

  if (selectedExercise) {
    return <ExerciseDetailView exercise={selectedExercise} resolveMediaUrl={resolveMediaUrl} onBack={() => setSelectedId(null)} onDelete={handleDelete} onUpload={handleUploadClick} onUploadPhoto={handleUploadPhoto} />;
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-950">
      {/* Header */}
      <div className="sticky top-0 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 flex items-center justify-between z-10">
        <button
          onClick={onBack}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h2 className="text-lg font-bold text-slate-100">Exercise Library</h2>
        <div className="w-10" />
      </div>

      {/* Search and filters */}
      <div className="px-4 py-3 space-y-3 border-b border-slate-800/80">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search exercises..."
          className="w-full rounded-xl border border-slate-700 bg-slate-800/50 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500/60 focus:outline-none transition-colors"
        />

        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-slate-500 uppercase tracking-wider">Muscle</label>
            <select
              value={filterMuscle || ""}
              onChange={(e) => setFilterMuscle(e.target.value || null)}
              className="rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none w-24"
            >
              {MUSCLE_GROUPS.map((m) => (
                <option key={m.value || "all"} value={m.value || ""}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[10px] text-slate-500 uppercase tracking-wider">Equip</label>
            <select
              value={filterEquipment || ""}
              onChange={(e) => setFilterEquipment(e.target.value || null)}
              className="rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none w-20"
            >
              {EQUIPMENT.map((e) => (
                <option key={e.value || "all"} value={e.value || ""}>
                  {e.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[10px] text-slate-500 uppercase tracking-wider">Measure</label>
            <select
              value={filterMeasurement || ""}
              onChange={(e) => setFilterMeasurement(e.target.value || null)}
              className="rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none w-24"
            >
              {MEASUREMENT_TYPES.map((m) => (
                <option key={m.value || "all"} value={m.value || ""}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setShowCustomOnly(!showCustomOnly)}
            className={`rounded-xl border px-3 py-2 text-xs transition-colors ${showCustomOnly ? "border-amber-400 bg-amber-900/40 text-amber-200" : "border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-500"}`}
          >
            {showCustomOnly ? "Custom Only" : "All Ex."}
          </button>

          {(filterMuscle || filterEquipment || filterMeasurement || showCustomOnly) && (
            <button
              onClick={resetFilters}
              className="rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-xs text-slate-400 hover:border-slate-500 transition-colors"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results count */}
      <div className="px-4 py-2 text-xs text-slate-500 border-b border-slate-800/60">
        {loading ? "Loading..." : `${filtered.length} exercises`}
      </div>

      {/* Exercise list */}
      <div className="flex-1 overflow-y-auto" ref={listRef}>
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500 text-sm">
            Loading library...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-slate-500 text-sm">
            No exercises found.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {filtered.map((ex) => (
              <div
                key={ex.id}
                className="px-4 py-3 flex gap-3 hover:bg-slate-900/50 transition-colors cursor-pointer active:bg-slate-800/50"
                onClick={() => setSelectedId(ex.id)}
              >
                {/* GIF tile */}
                <div className="shrink-0 w-12 h-12 rounded-xl overflow-hidden bg-slate-800 border border-slate-700">
                  {ex.gif_url ? (
                    <img
                      src={resolveMediaUrl(ex.gif_url)!}
                      alt={ex.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  ) : ex.image_url ? (
   <img
     src={resolveMediaUrl(ex.image_url)!}
     alt={ex.name}
     className="h-full w-full object-cover"
     loading="lazy"
     onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
   />
 ) : (
                    <div className="h-full w-full flex items-center justify-center text-xs text-slate-600 bg-slate-800">
                      {ex.name[0]?.toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Exercise info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border uppercase ${ex.is_custom ? "text-amber-300 border-amber-700/60 bg-amber-900/30" : "text-slate-400 border-slate-700 bg-slate-800/50"}`}>
                          {ex.is_custom ? "Custom" : "Library"}
                        </span>
                        {ex.measurement_type && (
                          <span className="text-[10px] text-slate-500">
                            {ex.measurement_type.replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                        {ex.name}
                      </h3>
                      {ex.muscle_group && (
                        <span className="text-xs text-slate-500">{ex.muscle_group}</span>
                      )}
                      {ex.primary_equipment && (
                        <span className="text-xs text-slate-500">· {ex.primary_equipment}</span>
                      )}
                    </div>
                    {ex.description && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setExercises((prev) =>
                            prev.map((e) =>
                              e.id === ex.id ? { ...e, _showDescription: !e._showDescription } : e
                            )
                          );
                        }}
                        className="text-xs text-amber-400 hover:text-amber-300 shrink-0"
                      >
                        {ex._showDescription ? "hide" : "describe"}
                      </button>
                    )}
                  </div>
                  {ex._showDescription && ex.description && (
                    <p className="text-xs text-slate-400 pl-2 border-l-2 border-amber-700/40 pl-3 mt-1 leading-relaxed">
                      {ex.description}
                    </p>
                  )}
                  {!ex.description && ex.is_custom && (
                    <p className="text-[10px] text-slate-600 italic pl-2 border-l-2 border-slate-700/40 pl-3 mt-1">
                      No description provided.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
