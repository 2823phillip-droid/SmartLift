import { useEffect, useRef, useState } from "react";
import { api, getApiBase, initApiBaseFromSettings } from "../api";
import BodyWeightQuickLog from "../components/BodyWeightQuickLog";
import { getUnitsPreference, setUnitsPreference } from "../utils/units";
import { BUILD_INFO } from "../build-info";

// Equipment categories for toggle tree
const EQUIPMENT_CATEGORIES = [
  { key: "bodyweight", label: "Bodyweight", description: "No equipment needed", count: 297 },
  { key: "dumbbell", label: "Dumbbells", description: "DB exercises", count: 295 },
  { key: "barbell", label: "Barbell", description: "Barbell exercises", count: 177 },
  { key: "cable", label: "Cable Machine", description: "Cable exercises", count: 159 },
  { key: "machine", label: "Machines", description: "Resistance machines", count: 144 },
  { key: "resistance_band", label: "Resistance Bands", description: "Band exercises", count: 70 },
  { key: "stretching", label: "Stretching", description: "Stretching & mobility", count: 67 },
  { key: "kettlebell", label: "Kettlebell", description: "KB exercises", count: 42 },
  { key: "plates", label: "Weight Plates", description: "Plate-loaded exercises", count: 41 },
  { key: "stability_ball", label: "Stability Ball", description: "Swiss ball exercises", count: 31 },
  { key: "medicine_ball", label: "Medicine Ball", description: "Med ball exercises", count: 14 },
  { key: "rope", label: "Rope", description: "Battle rope, jump rope", count: 11 },
  { key: "cardio", label: "Cardio", description: "Cardio equipment", count: 6 },
  { key: "roller", label: "Ab Roller", description: "Ab wheel exercises", count: 2 },
  { key: "sledge", label: "Sledge Hammer", description: "Sledge exercises", count: 1 },
  { key: "tire", label: "Tire", description: "Tire exercises", count: 1 },
  { key: "arms_forearm", label: "Wrist Roller", description: "Forearm exercises", count: 1 },
];

type SettingItem = { key: string; value: string | null };

export default function SettingsScreen({ onBack, onOpenDebug }: { onBack: () => void; onOpenDebug?: () => void }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [apiBaseState, setApiBaseState] = useState("");
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [checkingVersion, setCheckingVersion] = useState(false);
  const [checkMatch, setCheckMatch] = useState<boolean | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [currentPhase, setCurrentPhase] = useState("foundation_1");
  const [savingPhase, setSavingPhase] = useState(false);

  const handleSetPhase = async () => {
    setSavingPhase(true);
    try {
      await api.patchBlockState({ new_phase: currentPhase });
      // Also persist to settings for reference
      await api.setSetting("coach_manual_phase", currentPhase);
      // Refresh block state to get updated values
      const bs = await api.getBlockState();
      if (bs) setCurrentPhase(bs.phase || "foundation_1");
    } catch (err) {
      setSettingsError((err as Error)?.message || "Failed to set phase");
    } finally {
      setSavingPhase(false);
    }
  };

  const loadIdRef = useRef(0);

  const runLoad = async () => {
    const id = ++loadIdRef.current;
    setLoading(true);
    setSettingsError(null);
    try {
      try {
        await initApiBaseFromSettings();
      } catch {
        // non-fatal: request() still falls back to LAN/env if apiBase is missing
      }
      if (id !== loadIdRef.current) return;
      setApiBaseState(getApiBase());
      let items: SettingItem[];
      try {
        items = (await api.listSettings()) as SettingItem[];
      } catch (err) {
        const errAny = err as any;
        const msg = errAny?.status && errAny?.url ? `${errAny.message} at ${errAny.url}` : (err as Error)?.message || "Failed to load settings";
        const raw = (err as Error)?.stack || errAny?.message || "unknown";
        console.error("[SettingsScreen] raw", JSON.stringify({name: errAny?.name, message: errAny?.message, url: errAny?.url, status: errAny?.status, stack: raw}));
        if (id === loadIdRef.current) {
          setSettingsError(msg);
        }
        throw err;
      }
      console.debug("[SettingsScreen] load", items);
      if (id !== loadIdRef.current) return;
      const map: Record<string, string> = {};
      items.forEach((s) => { if (s.value != null) map[s.key] = s.value; });
      setSettings(map);
      if (map["units_preference"] === "imperial" || map["units_preference"] === "metric") {
        console.debug("[SettingsScreen] load units_preference", map["units_preference"]);
        setSettings((s) => ({ ...s, units_preference: map["units_preference"] }));
      } else {
        console.debug("[SettingsScreen] load missing units_preference");
      }
    } finally {
      if (id === loadIdRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    runLoad();
  }, []);

  useEffect(() => {
    if (!settings || Object.keys(settings).length === 0) return;
    if (settings["coach_progression"] !== "false") return;
    const loadPhase = async () => {
      try {
        const bs = await api.getBlockState();
        if (bs) setCurrentPhase(bs.phase || "foundation_1");
      } catch {
        setCurrentPhase("foundation_1");
      }
    };
    loadPhase();
  }, [settings]);

  const save = async (key: string, value?: string) => {
    const mode = value ?? settings[key] ?? "";
    setSaving(key);
    setSaved(null);
    setSettingsError(null);
    try {
      await api.setSetting(key, mode);
      setSaved(key);
      setSettings((s) => ({ ...s, [key]: mode }));
      if (key === "units_preference") {
        setUnitsPreference(mode as "metric" | "imperial");
      }
      if (key === "api_base") {
        setApiBaseState(getApiBase());
      }
    } catch (err) {
      setSettingsError((err as Error)?.message || "Save failed");
    } finally {
      // BUGS.md Natalie #3: `saving` was never cleared, so after the first
      // save the units buttons stayed disabled forever. Always release it,
      // including on API failure.
      setSaving(null);
      if (key !== "api_base") setTimeout(() => setSaved(null), 2000);
    }
  };

  const updateApiBase = async () => {
    const candidate = settings["api_base"]?.trim() || "";
    if (!candidate) {
      setSettingsError("Enter an API base URL");
      return;
    }
    if (!candidate.startsWith("http")) {
      setSettingsError("URL must start with http:// or https://");
      return;
    }
    try {
      // Raw fetch instead of api.request: health-check on a user-entered URL.
      // We don't send auth headers (the URL may not be our API), we don't need
      // the retry/refresh logic from request(), and api has no generic request method.
      const healthUrl = candidate.replace(/\/+$/, "") + "/health";
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      await fetch(healthUrl, { signal: controller.signal });
      clearTimeout(timer);
    } catch {
      setSaving(null);
      setSaved("api_base_bad");
      setTimeout(() => setSaved(null), 2500);
      return;
    }
    await api.setSetting("api_base", candidate);
    setSaving(null);
    setSaved("api_base");
    setTimeout(() => setSaved(null), 2000);
  };

  const handleCheckVersion = async () => {
    setCheckingVersion(true);
    setCheckMatch(null);
    setCheckError(null);
    try {
      const backend = await api.getVersion();
      const backendCommit = backend?.commit;
      if (!backendCommit) {
        setCheckError("Backend returned no commit");
        return;
      }
      setCheckMatch(backendCommit === BUILD_INFO.commit);
    } catch (err) {
      setCheckError((err as Error)?.message || "Failed to contact backend");
    } finally {
      setCheckingVersion(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight">Settings</h2>
        <div className="flex items-center gap-2">
          {onOpenDebug && (
            <button
              onClick={onOpenDebug}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 active:scale-[0.98] transition-all"
            >
              Debug
            </button>
          )}
        </div>
      </div>

      {/* API Base URL */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.172 13.828a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.102 1.101" />
          </svg>
          <div>
            <div className="font-semibold text-sm">API Base URL</div>
            <div className="text-xs text-slate-500">Where your frontend sends requests</div>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={settings["api_base"] ?? ""}
            onChange={(e) => setSettings((s) => ({ ...s, api_base: e.target.value }))}
            placeholder="https://askeo.fit/api"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm"
          />
          <button
            onClick={updateApiBase}
            disabled={saving === "api_base"}
            className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold hover:bg-indigo-500 active:scale-95 transition-all disabled:opacity-50"
          >
            {saving === "api_base" ? "Saving..." : saved === "api_base" ? "Saved" : "Save"}
          </button>
        </div>
        {settingsError && (
          <p className="text-xs text-rose-400 text-center">{settingsError}</p>
        )}
        {saved && saved !== "api_base_bad" && (
          <p className="text-xs text-emerald-400 text-center">Saved</p>
        )}
      </div>

      {/* Body Weight */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <div>
            <div className="font-semibold text-sm">Body Weight</div>
            <div className="text-xs text-slate-500">Track your current body weight for relative strength</div>
          </div>
        </div>
        <BodyWeightQuickLog />
      </div>

      {/* Units */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707" />
          </svg>
          <div>
            <div className="font-semibold text-sm">Units</div>
            <div className="text-xs text-slate-500">Weight and distance units</div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => save("units_preference", "imperial")}
            disabled={saving === "units_preference"}
            className={`flex-1 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${settings["units_preference"] === "imperial" ? "border-emerald-500 bg-emerald-950/50 text-emerald-300" : "border-slate-700 text-slate-500 hover:border-slate-600 hover:text-slate-300"}`}
          >
            Pounds (lbs)
          </button>
          <button
            onClick={() => save("units_preference", "metric")}
            disabled={saving === "units_preference"}
            className={`flex-1 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${settings["units_preference"] === "metric" ? "border-emerald-500 bg-emerald-950/50 text-emerald-300" : "border-slate-700 text-slate-500 hover:border-slate-600 hover:text-slate-300"}`}
          >
            Kilograms (kg)
          </button>
        </div>
      </div>

      {/* Workout week start (ADR-023) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <div>
            <div className="font-semibold text-sm">Workout Week Starts</div>
            <div className="text-xs text-slate-500">Phases change on this day, never midweek</div>
          </div>
        </div>
        <select
          value={settings["workout_week_start"] ?? "monday"}
          onChange={(e) => save("workout_week_start", e.target.value)}
          disabled={saving === "workout_week_start"}
          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50 disabled:opacity-40"
        >
          {["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].map((day) => (
            <option key={day} value={day}>{day.charAt(0).toUpperCase() + day.slice(1)}</option>
          ))}
        </select>
      </div>

      {/* Global Rest Timer */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <div className="font-semibold text-sm">Global Rest Timer</div>
            <div className="text-xs text-slate-500">Default rest time between sets across all workouts</div>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            min={0}
            value={settings["global_rest_seconds"] ?? ""}
            onChange={(e) => setSettings((s) => ({ ...s, global_rest_seconds: e.target.value }))}
            placeholder="Seconds"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm"
          />
          <button
            onClick={() => {
              const val = settings["global_rest_seconds"];
              if (val !== undefined && val !== null && val !== "") {
                save("global_rest_seconds", String(val));
              }
            }}
            disabled={saving === "global_rest_seconds"}
            className={`rounded-xl px-5 py-3 text-sm font-semibold transition-all ${settings["global_rest_seconds"] ? "bg-indigo-600 hover:bg-indigo-500 active:scale-95" : "bg-slate-700 text-slate-500 cursor-not-allowed"} disabled:opacity-50`}
          >
            {saving === "global_rest_seconds" ? "Saving..." : settings["global_rest_seconds"] ? "Save" : "Enter value"}
          </button>
        </div>
        {saved === "global_rest_seconds" && (
          <p className="text-xs text-emerald-400 text-center">Saved</p>
        )}
        {settingsError && (
          <p className="text-xs text-rose-400 text-center">{settingsError}</p>
        )}
      </div>

      {/* Equipment Toggles */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <div>
              <div className="font-semibold text-sm">Exercises</div>
              <div className="text-xs text-slate-500">Select which equipment you have available</div>
            </div>
          </div>
          <button
            onClick={() => {
              const allEnabled = EQUIPMENT_CATEGORIES.map(e => e.key);
              save("equipment_enabled", JSON.stringify(allEnabled));
              setSettings((s) => ({ ...s, equipment_enabled: JSON.stringify(allEnabled) }));
              if (typeof window !== "undefined") {
                localStorage.setItem("equipment_enabled", JSON.stringify(allEnabled));
              }
            }}
            className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            Select All
          </button>
        </div>
        <div className="space-y-1 max-h-96 overflow-y-auto">
          {EQUIPMENT_CATEGORIES.map((cat) => {
            const enabled = settings["equipment_enabled"] ? JSON.parse(settings["equipment_enabled"] || "[]").includes(cat.key) : false;
            return (
              <div key={cat.key} className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-slate-800/50 transition-colors">
                <button
                  onClick={() => {
                    const current = settings["equipment_enabled"] ? JSON.parse(settings["equipment_enabled"] || "[]") : [];
                    const updated = enabled ? current.filter((k: string) => k !== cat.key) : [...current, cat.key];
                    save("equipment_enabled", JSON.stringify(updated));
                    setSettings((s) => ({ ...s, equipment_enabled: JSON.stringify(updated) }));
                    if (typeof window !== "undefined") {
                      localStorage.setItem("equipment_enabled", JSON.stringify(updated));
                    }
                  }}
                  className={`relative w-5 h-5 rounded-md border-2 transition-all flex items-center justify-center ${enabled ? "bg-indigo-600 border-indigo-500" : "border-slate-600 bg-slate-800"}`}
                  aria-label={`Toggle ${cat.label}`}
                >
                  {enabled && (
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-200">{cat.label}</div>
                  <div className="text-xs text-slate-500 truncate">{cat.description}</div>
                </div>
                <div className="text-xs text-slate-600">{cat.count}</div>
              </div>
            );
          })}
        </div>
        {saved === "equipment_enabled" && (
          <p className="text-xs text-emerald-400 text-center">Saved</p>
        )}
        <div className="pt-1">
          <p className="text-xs text-slate-500 text-center">Settings saved automatically — navigate to workout builder to see changes</p>
        </div>
      </div>

      {/* Coach Progression Toggle */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
            <div>
              <div className="font-semibold text-sm">Coach Progression</div>
              <div className="text-xs text-slate-500">Auto-advance through phases based on weeks + load</div>
            </div>
          </div>
          <button
            onClick={() => {
              const current = settings["coach_progression"] !== "false";
              const newValue = !current;
              save("coach_progression", String(newValue));
              setSettings((s) => ({ ...s, coach_progression: String(newValue) }));
              if (typeof window !== "undefined") {
                localStorage.setItem("coach_progression", String(newValue));
              }
            }}
            className={`relative w-12 h-7 rounded-full transition-colors ${settings["coach_progression"] !== "false" ? "bg-indigo-600" : "bg-slate-700"}`}
            aria-label="Toggle coach progression"
          >
            <div className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${settings["coach_progression"] !== "false" ? "translate-x-5" : ""}`} />
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className={`px-2 py-1 rounded-full font-medium ${settings["coach_progression"] !== "false" ? "bg-indigo-900/30 text-indigo-300" : "bg-slate-800 text-slate-400"}`}>
            {settings["coach_progression"] !== "false" ? "Coach Controlled" : "User Controlled"}
          </span>
          <p className="text-slate-500">
            {settings["coach_progression"] !== "false"
              ? "Coach auto-advances you through phases (Foundation → Hypertrophy → Strength...) based on weeks trained and load threshold. You log sets and the coach moves you forward."
              : "Progression is manual. You stay in your current phase until you change it. Use the phase selector in settings to switch phases."}
          </p>
        </div>
        {settings["coach_progression"] === "false" && (
          <div className="mt-3 pt-3 border-t border-slate-800">
            <div className="text-xs text-slate-500 mb-2">Current phase: <span className="text-slate-300 font-medium">{currentPhase}</span></div>
            <select
              value={currentPhase}
              onChange={(e) => setCurrentPhase(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="foundation_1">Foundation 1 — Build base (8-10 reps, double progression)</option>
              <option value="hypertrophy">Hypertrophy — Muscle growth (10-12 reps, double progression)</option>
              <option value="strength_a">Strength A — Build toward heavy (8-10 reps, linear)</option>
              <option value="strength_b">Strength B — Heavier loads (6-8 reps, linear)</option>
              <option value="strength_peak">Strength Peak — Max effort (3-5 reps, linear)</option>
              <option value="deload">Deload / Maintenance — Recovery (10-12 reps, RPE 5)</option>
            </select>
            <button
              onClick={handleSetPhase}
              disabled={savingPhase}
              className="mt-2 w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50 transition-colors"
            >
              {savingPhase ? "Saving..." : "Set Phase"}
            </button>
          </div>
        )}
      </div>

      {/* How progression works — ADR-026 / plan step 7, revisitable explainer */}
      <details className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 group">
        <summary className="cursor-pointer font-semibold text-sm text-slate-200 list-none flex items-center justify-between">
          How progression works
          <span className="text-xs text-indigo-400 group-open:rotate-180 transition-transform">▼</span>
        </summary>
        <div className="mt-3 space-y-2 text-xs text-slate-400 leading-relaxed">
          <p>Askeo is a progression tool, not just a workout logger. How we progress and track you depends on the template you build.</p>
          <p><span className="text-indigo-300 font-medium">Strength templates</span> are for traditional bodybuilding-style workouts. They use the five-phase model — Foundation, Hypertrophy, Strength A/B/Peak, Deload — with weight and rep targets that move over time.</p>
          <p><span className="text-indigo-300 font-medium">HIIT templates</span> are structured routines with fixed exercises, loads, reps and rounds. We compare a retest against your last attempt so progress is measurable. No phases, no +5 lb advice.</p>
          <p>You can do both. The split is by template, not by exercise: kettlebell and HIIT-style exercises are available anywhere, but building HIIT-style work inside a Strength template gives it phase prescriptions that won't make sense over time. Pick the template that matches the workout.</p>
        </div>
      </details>

      {/* Version Check */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <div>
              <div className="font-semibold text-sm">Version Check</div>
              <div className="text-xs text-slate-500">Compare app build with deployed backend</div>
            </div>
          </div>
          <button
            onClick={handleCheckVersion}
            disabled={checkingVersion}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${checkMatch !== null ? (checkMatch ? "bg-emerald-700 text-emerald-200" : "bg-red-700 text-red-200") : "bg-indigo-600 text-indigo-100 hover:bg-indigo-500 active:scale-95"} disabled:opacity-50`}
          >
            {checkMatch === null ? "Compare with backend" : checkMatch ? "Saved" : "Mismatch"}
          </button>
        </div>
        {checkError && (
          <p className="text-xs text-red-400 text-center">{checkError}</p>
        )}
      </div>
    </div>
  );
}
