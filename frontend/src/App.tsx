import { useEffect, useState } from "react";
import { api, initApiBaseFromSettings, setAuthToken, getAuthToken, withRetry } from "./api";
import { setUnitsPreference } from "./utils/units";
import HomeScreen from "./pages/HomeScreen";
import WorkoutsScreen from "./pages/WorkoutsScreen";
import TemplateListScreen from "./pages/TemplateListScreen";
import TemplateEditorScreen from "./pages/TemplateEditorScreen";
import BuildWorkoutScreen from "./pages/BuildWorkoutScreen";
import QuestionnaireScreen from "./pages/QuestionnaireScreen";
import PreWorkoutScreen from "./pages/PreWorkoutScreen";
import ActiveWorkoutScreen from "./pages/ActiveWorkoutScreen";
import PostWorkoutScreen from "./pages/PostWorkoutScreen";
import HistoryScreen from "./pages/HistoryScreen";
import TransitionHistoryScreen from "./pages/TransitionHistoryScreen";
import SettingsScreen from "./pages/SettingsScreen";
import LibraryScreen from "./pages/LibraryScreen";
import ProfileScreen from "./pages/ProfileScreen";
import LoginScreen from "./pages/LoginScreen";
import SignupScreen from "./pages/SignupScreen";
import ErrorBoundary from "./components/ErrorBoundary";
import TabBar, { type Tab } from "./components/TabBar";
import DebugLogScreen from "./pages/DebugLogScreen";
import CustomWorkoutBuilderScreen from "./pages/CustomWorkoutBuilderScreen";
import TimerScreen from "./pages/TimerScreen";
import RemindersScreen from "./pages/RemindersScreen";
import CustomExerciseCreateScreen from "./pages/CustomExerciseCreateScreen";
import ExerciseLibraryScreen from "./pages/ExerciseLibraryScreen";
import CardioScreen from "./pages/CardioScreen";
import BenchmarkScreen from "./pages/BenchmarkScreen";
import HIITPreWorkoutScreen from "./pages/HIITPreWorkoutScreen";
import HIITPostWorkoutScreen from "./pages/HIITPostWorkoutScreen";

type View =
  | "home"
  | "build_workout"
  | "templates"
  | "template_editor"
  | "pre_workout"
  | "active_workout"
  | "post_workout"
  | "history"
  | "settings"
  | "library"
  | "workouts"
  | "profile"
  | "login"
  | "signup"
  | "debug_log"
  | "questionnaire"
  | "transition_history"
  | "custom_builder"
  | "timer"
  | "reminders"
  | "create_custom_exercise"
  | "exercise_library"
  | "cardio"
  | "benchmarks";

const tabRootToView: Record<Tab, View> = {
  home: "home",
  workouts: "workouts",
  history: "history",
  settings: "settings",
};

const viewToTab: Record<View, Tab | null> = {
  home: "home",
  build_workout: "workouts",
  templates: "workouts",
  template_editor: "workouts",
  pre_workout: "workouts",
  active_workout: "workouts",
  post_workout: "workouts",
  history: "history",
  settings: "settings",
  library: "workouts",
  workouts: "workouts",
  profile: null,
  login: null,
  signup: null,
  debug_log: "settings",
  questionnaire: null,
  transition_history: "history",
  custom_builder: "workouts",
  timer: "workouts",
  reminders: "settings",
  create_custom_exercise: "settings",
  exercise_library: "workouts",
  cardio: "history",
  benchmarks: "workouts",
};

export default function App() {
  const [view, setView] = useState<View>("login");
  const [tab, setTab] = useState<Tab>("home");
  // ADR-019: server-side survey state; a done/skipped value hides "Take Survey".
  const [surveyState, setSurveyState] = useState<string | null>(null);
  const [selectedContextId, setSelectedContextId] = useState<number | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  // ADR-032: App.tsx resolves the template's track before choosing pre/post views.
  const [selectedTemplateType, setSelectedTemplateType] = useState<string | null>(null);
  const ACTIVE_SESSION_KEY = "askeo_active_session";
  const ACTIVE_TEMPLATE_KEY = "askeo_active_template";
  const [sessionId, setSessionId] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
      if (raw) {
        const parsed = parseInt(raw, 10);
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
    return null;
  });
  const [selectedTemplateIdFromStorage, setSelectedTemplateIdFromStorage] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem(ACTIVE_TEMPLATE_KEY);
      if (raw) {
        const parsed = parseInt(raw, 10);
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
    return null;
  });
  const [workoutEndSummary, setWorkoutEndSummary] = useState<{
    exerciseOrder: number[];
    setsTargetChanges: Record<number, number>;
    restOverrides: Record<number, number>;
    weightChanges: Record<number, number>;
    repsChanges: Record<number, number>;
    orderChanged: boolean;
  } | null>(null);
  const [customBuilderAnswers, setCustomBuilderAnswers] = useState<Record<string, any> | null>(null);

  const [user, setUser] = useState<{ id: number; email: string; role: string } | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // ADR-032: the loaded template's track picks the pre/post summary module.
  useEffect(() => {
    if (selectedTemplateId === null) {
      setSelectedTemplateType(null);
      return;
    }
    let cancelled = false;
    api.getTemplate(selectedTemplateId)
      .then((tpl) => { if (!cancelled) setSelectedTemplateType(tpl.type); })
      .catch(() => { if (!cancelled) setSelectedTemplateType(null); });
    return () => { cancelled = true; };
  }, [selectedTemplateId]);

  useEffect(() => {
    const ACTIVE_SESSION_KEY = "askeo_active_session";
    if (typeof window === "undefined") return;
    if (sessionId === null) {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      localStorage.setItem(ACTIVE_SESSION_KEY, String(sessionId));
    }
  }, [sessionId]);

  useEffect(() => {
    const ACTIVE_TEMPLATE_KEY = "askeo_active_template";
    if (typeof window === "undefined") return;
    if (selectedTemplateId === null) {
      localStorage.removeItem(ACTIVE_TEMPLATE_KEY);
    } else {
      localStorage.setItem(ACTIVE_TEMPLATE_KEY, String(selectedTemplateId));
    }
  }, [selectedTemplateId]);

  useEffect(() => {
    let cancelled = false;
    setCheckingAuth(true);
    const stored = getAuthToken() || (typeof window !== "undefined" ? (localStorage.getItem("askeo_token") || null) : null);
    if (stored) {
      setAuthToken(stored);
    }
    const AUTH_TIMEOUT_MS = 30000;
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("AUTH_TIMEOUT")), AUTH_TIMEOUT_MS);
    });
    Promise.race([
      withRetry(() => initApiBaseFromSettings(), { retries: 2, baseDelayMs: 300 }).then(async () => {
        if (cancelled) return;
        if (!stored) {
          setView("login");
          setCheckingAuth(false);
          return;
        }
        try {
          const refreshed = await withRetry(() => api.refreshToken(), { retries: 2, baseDelayMs: 400 });
          if (refreshed?.token) {
            setAuthToken(refreshed.token);
            if (typeof window !== "undefined") localStorage.setItem("askeo_token", refreshed.token);
          }
          const me = await withRetry(() => api.me(), { retries: 2, baseDelayMs: 300 });
          setUser(me as any);
          // ADR-019: the Quick Setup gate is a durable server-side setting,
          // not localStorage or an empty fitness_profile. A "skipped" or
          // "done" value means the first-run screen must not appear again.
          const settings = await withRetry(() => api.listSettings(), { retries: 2, baseDelayMs: 300 }).catch(() => [] as any[]);
          const surveyRow = Array.isArray(settings) ? settings.find((s: any) => s.key === "survey_state") : null;
          const surveyValue = surveyRow?.value ?? null;
          setSurveyState(surveyValue);
          if (!surveyValue) {
            setView("questionnaire");
          } else if (sessionId !== null && (selectedTemplateId !== null || selectedTemplateIdFromStorage !== null)) {
            setSelectedTemplateId(selectedTemplateIdFromStorage);
            setView("active_workout");
          } else {
            setView("home");
          }
        } catch (err: any) {
          const status = err?.status;
          const isAuthFailure = status === 401 || status === 403;
          if (isAuthFailure) {
            setAuthToken(null);
            if (typeof window !== "undefined") localStorage.removeItem("askeo_token");
          }
          setView("login");
        } finally {
          if (!cancelled) setCheckingAuth(false);
        }
      }),
      timeoutPromise,
    ]).catch(() => {
      if (!cancelled) {
        setCheckingAuth(false);
        setView("login");
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!user) return;
    withRetry(() => api.listSettings(), { retries: 2, baseDelayMs: 300 }).then((items) => {
      if (cancelled) return;
      const units = (items as any[])?.find((s) => s.key === "units_preference")?.value;
      if (units === "imperial" || units === "metric") {
        setUnitsPreference(units);
      }
    }).catch((err) => {
      console.debug("[App] startup listSettings failed", err);
    });
    return () => { cancelled = true; };
  }, [user]);

  const handleLogin = async (_userData?: { id: number; email: string; role: string; first_name?: string; last_name?: string }) => {
    const token = getAuthToken();
    if (token && typeof window !== "undefined") localStorage.setItem("askeo_token", token);
    try {
      const me = await api.me();
      setUser(me as any);
      setView("home");
    } catch {
      setAuthToken(null);
      if (typeof window !== "undefined") localStorage.removeItem("askeo_token");
      setView("login");
    }
  };

  const handleSignup = async (_userData?: { id: number; email: string; role: string; first_name?: string; last_name?: string }) => {
    const token = getAuthToken();
    if (token && typeof window !== "undefined") localStorage.setItem("askeo_token", token);
    try {
      const me = await api.me();
      setUser(me as any);
      setView("home");
    } catch {
      setAuthToken(null);
      if (typeof window !== "undefined") localStorage.removeItem("askeo_token");
      setView("login");
    }
  };

  const logout = () => {
    api.logout().catch(() => {});
    setAuthToken(null);
    setUser(null);
    if (typeof window !== "undefined") localStorage.removeItem("askeo_token");
    navigate("login");
  };

  const DRAFT_KEY = "new-routine-draft-v1";

  const hasDraft = () => {
    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem(DRAFT_KEY) : null;
      return !!raw && JSON.parse(raw).exercises?.length > 0;
    } catch {
      return false;
    }
  };

  const navigate = (next: View) => {
    if (!user && next !== "login" && next !== "signup") {
      setView("login");
      return;
    }
    setView(next);
  };

  const switchTab = (next: Tab) => {
    if (!user) {
      setView("login");
      return;
    }
    setTab(next);
    const target = tabRootToView[next];
    if (
      target === "workouts" &&
      selectedContextId !== null &&
      hasDraft()
    ) {
      setView("template_editor");
      return;
    }
    setView(target);
  };

  const getBackTarget = (): View => {
    switch (view) {
      case "build_workout":
        return "workouts";
      case "templates":
      case "template_editor":
        return "build_workout";
      case "pre_workout":
      case "library":
        return "build_workout";
      case "history":
      case "settings":
      case "profile":
      case "workouts":
      case "login":
      case "signup":
      case "active_workout":
      case "post_workout":
      case "transition_history":
      case "timer":
      case "reminders":
      default:
        return "home";
    }
  };

  const goBack = () => {
    const target = getBackTarget();
    if (target === "home" && view === "history") {
      setTab("home");
    }
    if (target === "home" && view === "transition_history") {
      setTab("workouts");
    }
    setView(target);
  };

  const activeTab: Tab = viewToTab[view] ?? tab;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col safe-top safe-bottom">
      <header className="border-b border-slate-800/80 px-5 py-3 flex items-center justify-between sticky top-0 bg-slate-950/90 backdrop-blur-md z-10 safe-top">
        <div className="flex items-center gap-2">
          <div>
            <h1 className="text-base font-bold tracking-tight leading-tight">Askeo</h1>
            {user && (
              <span className="text-[10px] text-slate-500 leading-tight -mt-0.5">
                Workout Logger
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sessionId !== null && selectedTemplateId !== null && view !== "active_workout" && (
            <button
              onClick={() => navigate("active_workout")}
              className="flex items-center gap-1.5 rounded-full bg-emerald-600 border border-emerald-500 px-3 py-1.5 text-xs font-bold text-white shadow-md shadow-emerald-900/30 hover:bg-emerald-500 active:scale-95 transition-all"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Workout Live
            </button>
          )}
          {activeTab === "home" && user && (
            <button
              onClick={() => {
                setView("profile");
                setTab("home");
              }}
              className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-slate-200 hover:border-slate-500 active:scale-95 transition-all"
              aria-label="Profile"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-[10px] font-bold text-white">
                {(() => {
                  const letter = (user as any).first_name?.[0];
                  return letter ? letter.toUpperCase() : (user.email || "U")[0].toUpperCase();
                })()}
              </div>
              <span className="text-xs font-semibold hidden sm:inline">{user.email}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 p-5 max-w-lg mx-auto w-full pb-24">
        {checkingAuth ? (
          <div className="flex items-center justify-center h-40 text-slate-500 text-sm">Loading...</div>
        ) : view === "login" ? (
          <LoginScreen onLogin={handleLogin} onSwitch={() => setView("signup")} />
        ) : view === "signup" ? (
          <SignupScreen onSignup={handleSignup} onSwitch={() => setView("login")} />
        ) : (
          <div className="view-enter-active">
            <ErrorBoundary>
              {view === "home" && <HomeScreen onNavigate={navigate} />}
              {view === "build_workout" && (
                <BuildWorkoutScreen
                  onBack={goBack}
                  onStartWorkout={() => navigate("workouts")}
                  onCreateWorkout={(ctxId) => {
                    setSelectedContextId(ctxId);
                    setSelectedTemplateId(null);
                    navigate("template_editor");
                  }}
                  onSelectPrebuilt={() => {
                    navigate("library");
                  }}
                  onAskAi={(_ctxId) => {
                    alert("AI Trainer helper is not available.");
                  }}
                />
              )}
              {view === "custom_builder" && (
                <CustomWorkoutBuilderScreen
                  onBack={() => {
                    setCustomBuilderAnswers(null);
                    navigate("workouts");
                  }}
                  onSaved={() => {
                    setCustomBuilderAnswers(null);
                    navigate("workouts");
                  }}
                  initialAnswers={customBuilderAnswers || {}}
                />
              )}
              {view === "templates" && selectedContextId !== null && (
                <TemplateListScreen
                  contextId={selectedContextId}
                  onBack={() => navigate("build_workout")}
                  onSelectTemplate={(tplId) => {
                    setSelectedTemplateId(tplId);
                    navigate("pre_workout");
                  }}
                  onCreateNew={() => {
                    setSelectedTemplateId(null);
                    navigate("template_editor");
                  }}
                  onEditTemplate={(tplId) => {
                    setSelectedTemplateId(tplId);
                    navigate("template_editor");
                  }}
                  onDeleteTemplate={async (tplId) => {
                    try {
                      await api.deleteTemplate(tplId);
                      const screen = document.querySelector('[data-testid="template-list"]');
                      if (screen) screen.dispatchEvent(new Event('refresh-list'));
                    } catch (err: any) {
                      alert(err?.message || "Delete failed. See console for details.");
                    }
                  }}
                />
              )}
              {view === "template_editor" && selectedContextId !== null && (
                <TemplateEditorScreen
                  contextId={selectedContextId}
                  templateId={selectedTemplateId ?? undefined}
                  onBack={() => navigate("workouts")}
                  onSaved={() => {
                    setSelectedTemplateId(null);
                    setSelectedContextId(null);
                    navigate("workouts");
                  }}
                  onCancel={() => {
                    setSelectedTemplateId(null);
                    setSelectedContextId(null);
                    navigate("workouts");
                  }}
                />
              )}
              {view === "pre_workout" && selectedTemplateId !== null && (
                selectedTemplateType === "hiit" ? (
                  <HIITPreWorkoutScreen
                    templateId={selectedTemplateId}
                    onStart={(sid) => {
                      setSessionId(sid);
                      navigate("active_workout");
                    }}
                    onBack={() => navigate("workouts")}
                  />
                ) : (
                  <PreWorkoutScreen
                    templateId={selectedTemplateId}
                    onStart={(sid) => {
                      setSessionId(sid);
                      navigate("active_workout");
                    }}
                    onBack={() => navigate("workouts")}
                  />
                )
              )}
              {view === "active_workout" && sessionId !== null && selectedTemplateId !== null && (
                <ActiveWorkoutScreen
                  sessionId={sessionId}
                  templateId={selectedTemplateId}
                  onEnd={(summary) => {
                    setWorkoutEndSummary(summary || null);
                    if (summary) {
                      navigate("post_workout");
                    } else {
                      setSessionId(null);
                      setSelectedTemplateId(null);
                      setSelectedTemplateIdFromStorage(null);
                      navigate("home");
                    }
                  }}
                />
              )}
              {view === "post_workout" && sessionId !== null && (
                selectedTemplateType === "hiit" ? (
                  <HIITPostWorkoutScreen
                    sessionId={sessionId}
                    templateId={selectedTemplateId}
                    onDone={() => {
                      setSessionId(null);
                      setSelectedTemplateId(null);
                      setWorkoutEndSummary(null);
                      navigate("home");
                    }}
                  />
                ) : (
                  <PostWorkoutScreen
                    sessionId={sessionId}
                    templateId={selectedTemplateId}
                    workoutEndSummary={workoutEndSummary}
                    onDone={() => {
                      setSessionId(null);
                      setSelectedTemplateId(null);
                      setWorkoutEndSummary(null);
                      navigate("home");
                    }}
                  />
                )
              )}
              {view === "history" && (
                <HistoryScreen onBack={goBack} />
              )}
              {view === "transition_history" && (
                <TransitionHistoryScreen onBack={goBack} />
              )}
              {view === "settings" && (
                <SettingsScreen
                  onBack={goBack}
                  onOpenDebug={() => setView("debug_log")}
                />
              )}
              {view === "debug_log" && (
                <DebugLogScreen onBack={() => setView("settings")} />
              )}
              {view === "library" && (
                <LibraryScreen onBack={goBack} onImported={() => {}} />
              )}
              {view === "questionnaire" && (
                <QuestionnaireScreen
                  onBack={() => {
                    // "Cancel" on the first page is a skip: record it so the
                    // first-run screen does not reappear on the next login.
                    void api.setSetting("survey_state", "skipped").finally(() => {
                      setSurveyState("skipped");
                      setView("home");
                    });
                  }}
                  onComplete={async (_draft: any, _answers: any) => {
                    setSurveyState("done");
                    setView("home");
                  }}
                  onSkip={() => {
                    setSurveyState("skipped");
                    setView("home");
                  }}
                />
              )}
              {view === "workouts" && (
                <WorkoutsScreen
                  onStartWorkout={(tplId) => {
                    setSelectedTemplateId(tplId);
                    navigate("pre_workout");
                  }}
                  onBuildWorkout={() => navigate("build_workout")}
                  onSelectPrebuilt={() => navigate("library")}
                  onBack={goBack}
                  onEditTemplate={(tplId, ctxId) => {
                    setSelectedContextId(ctxId);
                    setSelectedTemplateId(tplId);
                    navigate("template_editor");
                  }}
                  onCreateCustomExercise={() => navigate("create_custom_exercise")}
                  onOpenExerciseLibrary={() => navigate("exercise_library")}
                  onOpenTransitionHistory={() => navigate("transition_history")}
                  onOpenExodus={() => navigate("benchmarks")}
                />
              )}
              {view === "profile" && (
                <ProfileScreen
                  onBack={goBack}
                  onOpenSettings={() => {
                    setView("settings");
                    setTab("settings");
                  }}
                  onLogout={logout}
                  onTakeSurvey={surveyState ? undefined : () => setView("questionnaire")}
                  user={user}
                />
              )}
              {view === "timer" && <TimerScreen onBack={goBack} />}
              {view === "reminders" && <RemindersScreen onBack={goBack} />}
              {view === "create_custom_exercise" && <CustomExerciseCreateScreen onBack={goBack} />}
              {view === "exercise_library" && <ExerciseLibraryScreen onBack={goBack} />}
              {view === "cardio" && <CardioScreen />}
              {view === "benchmarks" && (
                <BenchmarkScreen
                  onBack={goBack}
                  onStartWorkout={(tplId) => {
                    setSelectedTemplateId(tplId);
                    navigate("pre_workout");
                  }}
                />
              )}
            </ErrorBoundary>
          </div>
        )}
      </main>

      {user && <TabBar active={activeTab} onChange={switchTab} />}
    </div>
  );
}
