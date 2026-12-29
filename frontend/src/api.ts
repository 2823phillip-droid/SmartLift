import { captureError } from "./utils/logger";

let apiBase: string | null = null;
let authToken: string | null = null;
// One refresh at a time: concurrent 401s used to each rotate the token.
let refreshInFlight: Promise<string> | null = null;

export function getApiBase(): string {
  return apiBase || "";
}

export function setApiBase(next: string) {
  apiBase = next;
}

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const base = getApiBase().replace(/\/api$/, "");
  return base + url;
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setAuthToken(next: string | null) {
  authToken = next;
}

async function request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const FLY_DEFAULT = "https://askeo.fit/api";
  let base = apiBase || import.meta.env.VITE_API_BASE || FLY_DEFAULT;
  const pathPart = path.startsWith("/") ? path.slice(1) : path;
  // Remove /api/ prefix if present (endpoint paths include it but base URL already has /api)
  let apiPath = pathPart;
  if (apiPath.startsWith("api/")) {
    apiPath = apiPath.slice(4);
  }
  let url = `${base}/${apiPath}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  const token = authToken;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const makeRequest = async (attemptBase: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.signal ? 0 : 30000);
    try {
      const res = await fetch(`${attemptBase}/${apiPath}`, {
        ...options,
        signal: options.signal || controller.signal,
        headers: headers as Record<string, string>,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const text = await res.text();
        const error = new Error(`API error ${res.status}: ${text}`);
        (error as any).url = `${attemptBase}/${apiPath}`;
        (error as any).status = res.status;
        captureError(error, {
          context: { path, method: options.method, status: res.status },
        });
        throw error;
      }
      if (res.status === 204) return null as T;
      return (await res.json()) as T;
    } catch (err: any) {
      clearTimeout(timer);
      if (!(err as any)?.url) (err as any).url = `${attemptBase}/${apiPath}`;
      throw err;
    }
  };

  // Auth paths are "/auth/..." here — apiBase already includes "/api". A 401
  // from an auth endpoint must fail cleanly; refreshing there recursed and
  // rotated the token out from under other requests.
  const isAuthPath = path.startsWith("/auth/");
  const refreshAuthToken = async (): Promise<string> => {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      const refreshed = await api.refreshToken();
      if (!refreshed || !refreshed.token) throw new Error("no_token");
      setAuthToken(refreshed.token);
      if (typeof window !== "undefined") localStorage.setItem("askeo_token", refreshed.token);
      return refreshed.token as string;
    })().finally(() => { refreshInFlight = null; });
    return refreshInFlight;
  };
  const refreshAndRetry = async (err: any) => {
    const status = err?.status;
    if (isAuthPath || typeof status !== "number" || (status !== 401 && status !== 403)) {
      throw err;
    }
    // If we have no token in memory, try localStorage before giving up
    if (!authToken && typeof window !== "undefined") {
      const stored = localStorage.getItem("askeo_token");
      if (stored) {
        setAuthToken(stored);
        headers["Authorization"] = `Bearer ${stored}`;
        return await makeRequest(base);
      }
    }
    if (!authToken) throw err;
    try {
      const refreshed = await refreshAuthToken();
      headers["Authorization"] = `Bearer ${refreshed}`;
      return await makeRequest(base);
    } catch (err: any) {
      const status = err?.status;
      const isAuthFailure = status === 401 || status === 403;
      if (isAuthFailure) {
        setAuthToken(null);
        if (typeof window !== "undefined") {
          localStorage.removeItem("askeo_token");
        }
      }
      throw err;
    }
  };

  try {
    return await makeRequest(base);
  } catch (err) {
    try {
      return await refreshAndRetry(err);
    } catch {
      const isProductionDefault = base === FLY_DEFAULT || apiBase === null;
      const looksNetwork = !(err as any)?.status || (err as any).status >= 400;
      if (isProductionDefault && looksNetwork) {
        try {
          await initApiBaseFromSettings();
          const newBase = apiBase || import.meta.env.VITE_API_BASE || FLY_DEFAULT;
          if (newBase !== base) {
            base = newBase;
            url = `${base}${path}`;
            return await makeRequest(base);
          }
        } catch {
          // fall through to original error
        }
      }
      if (!(err as any)?.url) (err as any).url = url;
      throw err;
    }
  }
}

function isNetworkOrTransientError(err: any, res?: any) {
  if (!navigator?.onLine) return true;
  if (err instanceof TypeError) return true;
  if (err instanceof DOMException) return true;
  if (err && typeof err.name === "string" && err.name === "AbortError") return true;
  if (typeof err?.message === "string" && /load failed|network error|cors|failed to fetch/i.test(err.message)) return true;
  if (res && (res.status === 408 || res.status === 429 || res.status >= 500)) return true;
  return false;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  opts?: { retries?: number; baseDelayMs?: number; signal?: AbortSignal }
): Promise<T> {
  const retries = opts?.retries ?? 2;
  const baseDelay = opts?.baseDelayMs ?? 400;
  let lastErr: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (opts?.signal?.aborted) throw err;
      if (attempt >= retries) break;
      const res = (err as any)?.status ? { status: (err as any).status } : undefined;
      if (!isNetworkOrTransientError(err, res)) break;
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

async function probe(base: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const test = await fetch(`${base}/healthz`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    return test.ok;
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url: string): Promise<Response | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch {
    return null;
  }
}

export async function initApiBaseFromSettings() {
  const candidates: string[] = [];

  // 1) baked env var from build
  const envBase = import.meta.env.VITE_API_BASE;
  if (envBase) candidates.push(envBase);

  // 2) production backend first
  candidates.push("https://askeo.fit/api");

  // 3) stored backend setting
  const storedBase = envBase || "https://askeo.fit/api";
  const storedRes = await fetchWithTimeout(
    `${storedBase}/settings/${encodeURIComponent("api_base")}`
  );
  if (storedRes?.ok) {
    try {
      const stored = (await storedRes.json())?.value;
      if (stored && typeof stored === "string") {
        const trimmed = stored.trim().replace(/\/$/, "");
        if (/^https?:\/\//i.test(trimmed) && trimmed.length > 7) {
          candidates.unshift(trimmed);
        }
      }
    } catch {
      // ignore
    }
  }

  const seen = new Set<string>();
  for (const candidate of candidates) {
    const normalized = candidate.replace(/\/$/, "");
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    if (await probe(normalized)) {
      apiBase = normalized;
      return;
    }
  }
  apiBase = "https://askeo.fit/api";
}

export async function ensureApiBase(): Promise<void> {
  if (apiBase) return;
  await initApiBaseFromSettings();
}

// One type universe: the canonical API/DB shapes live in ./types.ts. Keeping
// re-exports here preserves existing imports without letting api.ts drift into
// a second, divergent copy of the backend contract.
import type {
  ExerciseEntry, ProgressionTransition, SessionHistory, SessionTarget,
  SetLog, SetLogUpdate, WorkoutTemplate, VolumeStats, PhaseStatus, ProgressionTrack,
  BenchmarkWorkout, BenchmarkResult, BenchmarkResults,
} from "./types";
export type {
  Context, ExerciseEntry, ExerciseNameProgressResponse, ExerciseLibraryItem,
  ProgressionTransition, Session, SessionHistory, SessionTarget, SetLog,
  SetLogUpdate, WorkoutTemplate, VolumeStats, PhaseStatus, ProgressionTrack,
  BenchmarkWorkout, BenchmarkResult, BenchmarkResults,
} from "./types";

/** Frontend view of a template as returned by the template endpoints. */
export interface Template {
  id: number;
  name: string;
  type: string;
  context_id?: number | null;
  order: number;
  default_rest_seconds?: number;
  coach_rules?: string;
  hiit_format?: string;
  time_limit_seconds?: number;
  round_count?: number;
  exercises: Exercise[];
}

export interface Exercise {
  id: string;
  name: string;
}

export const api = {
  getContext: (id: number) => request(`/contexts/${id}`),
  updateContext: (id: number, data: { name?: string; description?: string | null; equipment_tags?: string[]; default_rest_seconds?: number; order?: number }) =>
    request(`/contexts/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteContext: (id: number) => request(`/contexts/${id}`, { method: "DELETE" }),
  createContext: (data: { name: string; description?: string | null; equipment_tags?: string[]; default_rest_seconds?: number; order?: number }) =>
    request("/contexts", { method: "POST", body: JSON.stringify(data) }),
  getContexts: () => request("/contexts"),

  getTemplates: (contextId: number) => request(`/contexts/${contextId}/templates`),
  getTemplatesAcrossAll: () => request("/templates"),
  getTemplate: (id: number) => request<WorkoutTemplate>(`/templates/${id}`),
  updateTemplate: (id: number, data: Partial<Template>) =>
    request(`/templates/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteTemplate: (id: number) => request(`/templates/${id}`, { method: "DELETE" }),
  createTemplate: (data: Partial<Template>) =>
    request("/templates", { method: "POST", body: JSON.stringify(data) }),

  getExercises: (templateId: number) =>
    request<ExerciseEntry[]>(`/templates/${templateId}/exercises`),
  getAllExercises: () => request("/exercises"),
  createExercise: (data: { template_id: number; name: string; exercise_library_id?: number; order: number; sets_target?: number; reps_target?: number; start_weight?: number; rest_seconds?: number; notes?: string | null; group_id?: string | null }) =>
    request("/exercises", { method: "POST", body: JSON.stringify(data) }),
  updateExercise: (id: number, data: Partial<Exercise>) =>
    request(`/exercises/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteExercise: (id: number) => request(`/exercises/${id}`, { method: "DELETE" }),

  getExerciseProgress: (exerciseId: number) =>
    request(`/exercises/${exerciseId}/progress`),
  getExerciseNameProgress: (name: string) =>
    request(`/exercise-names/progress?name=${encodeURIComponent(name)}&t=${Date.now()}`),
  getExerciseNames: () => request("/exercise-names"),
  getExerciseNameLastSession: (name: string) =>
    request(`/exercise-names/last-session?name=${encodeURIComponent(name)}`),
  getVolumeStats: () => request<VolumeStats>("/stats/volume"),
  getStreak: () => request("/stats/streak"),

  searchExerciseLibrary: (query = "") =>
    request(`/exercise-library${query ? `?q=${encodeURIComponent(query)}` : ""}`),
  getWorkoutLibrary: () => request("/workout-library"),
  getWorkoutLibraryItem: (id: number) => request(`/workout-library/${id}`),
  importWorkoutLibrary: (data: Record<string, unknown>) =>
    request("/workout-library/import", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  createSession: (data: { template_id?: number | null; pre_workout_mood?: string | null; pre_workout_tags?: string[] }) =>
    request("/sessions", { method: "POST", body: JSON.stringify(data) }),
  getSessions: (limit = 200, offset = 0) =>
    request<SessionHistory[]>(`/sessions?limit=${limit}&offset=${offset}`),
  getSession: (id: number) => request(`/sessions/${id}`),
  endSession: (id: number) =>
    request(`/sessions/${id}/end`, { method: "POST" }),
  cancelSession: (id: number) =>
    request(`/sessions/${id}/cancel`, { method: "POST" }),
  deleteSession: (id: number) =>
    request(`/sessions/${id}`, { method: "DELETE" }),
  deleteSetLog: (sessionId: number, logId: number) =>
    request(`/sessions/${sessionId}/set-logs/${logId}`, { method: "DELETE" }),
  updateSessionAmrapResult: (sessionId: number, data: { amrap_result?: string; scaling?: string; atmosphere?: string; tags?: string[] }) =>
    request(`/sessions/${sessionId}/amrap-result`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  updateSetLog: (sessionId: number, logId: number, data: SetLogUpdate) =>
    request<SetLog>(`/sessions/${sessionId}/set-logs/${logId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  createSetLog: (data: {
    session_id: number;
    exercise_entry_id: number;
    set_index: number;
    suggested_weight?: number | null;
    suggested_reps?: number | null;
    actual_weight?: number | null;
    actual_weight_left?: number | null;
    actual_weight_right?: number | null;
    actual_reps?: number | null;
    effort?: number | null;
    rir?: number | null;
    form_quality?: number | null;
    notes?: string | null;
    is_warmup?: boolean | null;
  }) =>
    request<SetLog>("/set-logs", { method: "POST", body: JSON.stringify(data) }),
  getSessionSetLogs: (sessionId: number) =>
    request<SetLog[]>(`/sessions/${sessionId}/set-logs`),

  createCoachMessage: (data: { session_id: number; role: string; content: string }) =>
    request("/coach-messages", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getCoachMessages: (sessionId: number) =>
    request(`/sessions/${sessionId}/coach-messages`),

  coachOverride: (data: { phase: string; force_deload?: boolean; custom_phase_order?: string[]; deload_mode?: string }) =>
    request("/coach/override", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getCoachState: () => request("/coach/state"),

  getPhaseRecommendation: () => request("/coach/phase-recommendation"),

  createExerciseLibraryEntry: (data: any) =>
    request("/api/exercise-library", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  uploadExerciseImage: (exerciseId: number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const apiBase = getApiBase();
    const url = `${apiBase}/exercise-library/${exerciseId}/image`;
    return fetch(url, {
      method: "POST",
      body: formData,
      headers: {
        "Authorization": `Bearer ${getAuthToken()}`,
      },
    }).then(async (res) => {
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`API error ${res.status}: ${text}`);
      }
      return res.json();
    });
  },

  deleteExerciseLibraryEntry: (exerciseId: number) =>
    request(`/api/exercise-library/${exerciseId}`, {
      method: "DELETE",
    }),

  getSessionTargets: (sessionId: number): Promise<SessionTarget[]> =>
    request<SessionTarget[]>("/coach/session-targets", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId }),
    }),

  listProgressionTransitions: () =>
    request<ProgressionTransition[]>("/progression/transitions"),

  seed: () => request("/seed", { method: "POST" }),

  getBodyWeightLogs: () => request("/body-weight"),
  createBodyWeightLog: (data: { weight_lbs: number; notes?: string }) =>
    request("/body-weight", { method: "POST", body: JSON.stringify(data) }),
  deleteBodyWeightLog: (id: number) => request(`/body-weight/${id}`, { method: "DELETE" }),

  getSetting: (key: string) => request(`/settings/${encodeURIComponent(key)}`),
  setSetting: (key: string, value: string) =>
    request(`/settings/${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ key, value }),
    }),
  listSettings: () => request("/settings"),

  getVersion: () => request("/version"),
  getFitnessProfile: () => request("/profile/fitness"),
  putFitnessProfile: (data: any) =>
    request("/profile/fitness", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  generateTrainer: (data: any) =>
    request("/trainer/generate", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  saveAITrainerAdjustments: (data: any) =>
    request("/ai-trainer/adjustments/batch", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  listAITrainerAdjustments: (sessionId?: number) =>
    request(
      `/ai-trainer/adjustments${
        sessionId ? `?session_id=${sessionId}` : ""
      }`
    ),

  signup: (email: string, password: string, first_name?: string, last_name?: string) =>
    request("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password, first_name, last_name }),
    }),
  login: (email: string, password: string) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  google: (idToken: string) =>
    request("/auth/google", {
      method: "POST",
      body: JSON.stringify({ id_token: idToken }),
    }),
  apple: (identityToken: string) =>
    request("/auth/apple", {
      method: "POST",
      body: JSON.stringify({ identity_token: identityToken }),
    }),
  me: () => request("/auth/me"),
  updateProfile: (first_name: string, last_name: string) =>
    request("/auth/profile", {
      method: "PUT",
      body: JSON.stringify({ first_name, last_name }),
    }),
  refreshToken: (currentToken?: string) =>
    request("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ token: currentToken || authToken }),
    }),
  logout: () => request("/auth/logout", { method: "POST" }),
  getBlockState: () => request("/api/progression/block-state"),
  getPhaseStatus: () => request<PhaseStatus>("/progression/phase-status"),
  getProgressionTrack: (templateId?: number) =>
    request<ProgressionTrack>(`/progression/track${templateId ? `?template_id=${templateId}` : ""}`),
  getBenchmarkWorkouts: (groupType?: string, quarter?: string) => {
    const q = new URLSearchParams();
    if (groupType) q.set("group_type", groupType);
    if (quarter) q.set("quarter", quarter);
    return request<BenchmarkWorkout[]>(`/benchmark-workouts${q.toString() ? `?${q}` : ""}`);
  },
  getBenchmarkResults: (workoutId: number, scaling?: string) =>
    request<BenchmarkResults>(`/benchmark-workouts/${workoutId}/results${scaling ? `?scaling=${encodeURIComponent(scaling)}` : ""}`),
  createBenchmarkResult: (workoutId: number, body: {
    scaling?: string; score?: string; score_value?: number; notes?: string;
  }) => request<BenchmarkResult>(`/benchmark-workouts/${workoutId}/results`, {
    method: "POST",
    body: JSON.stringify(body),
  }),
  instantiateBenchmarkWorkout: (workoutId: number) =>
    request<WorkoutTemplate>(`/benchmark-workouts/${workoutId}/instantiate`, { method: "POST" }),
  patchBlockState: (data: any) =>
    request("/api/progression/block-state/advance", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  get: (path: string) => request(path),
  post: (path: string, body?: any) =>
    request(path, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    }),
};
