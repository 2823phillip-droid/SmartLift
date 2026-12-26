import { useMemo, useState, useCallback, useEffect } from "react";
import { api, withRetry, initApiBaseFromSettings } from "../api";
import { setUnitsPreference } from "../utils/units";
import { questionnaireSections, EQUIPMENT_PRESETS } from "../config/questionnaire";
import type { Section, Question } from "../config/questionnaire";

type Answers = Record<string, string | string[] | number | null>;

function isMulti(q: Question): boolean {
  return q.type === "multi";
}

function defaultValue(q: Question): string | string[] | null {
  if (q.default !== undefined) return q.default;
  if (isMulti(q)) return [];
  return null;
}

function getAllQuestions(): { section: Section; question: Question }[] {
  const out: { section: Section; question: Question }[] = [];
  for (const section of questionnaireSections) {
    for (const question of section.questions) {
      out.push({ section, question });
    }
  }
  return out;
}

type QuestionPage = { section: Section; pageKey: string | number; questions: { section: Section; question: Question }[] };

function getPages(): QuestionPage[] {
  const pages: QuestionPage[] = [];

  // ADR-026 / plan step 7: a section with no questions is an explanatory
  // intro page (e.g. "How Askeo Progresses Your Training"), in section order.
  for (const section of questionnaireSections) {
    if (section.questions.length === 0) {
      pages.push({ section, questions: [], pageKey: section.id });
      continue;
    }
    let currentPage: QuestionPage | null = null;
    for (const question of section.questions) {
      const pageKey = question.page ?? question.key;
      if (!currentPage || currentPage.pageKey !== pageKey) {
        currentPage = { section, questions: [], pageKey };
        pages.push(currentPage);
      }
      currentPage.questions.push({ section, question });
    }
  }

  return pages;
}

export default function QuestionnaireScreen({
  onBack,
  onComplete,
  onSkip,
}: {
  onBack: () => void;
  onComplete: (draft: any, answers: Record<string, any>) => void;
  onSkip: () => void;
}) {
  const [answers, setAnswers] = useState<Answers>(() => {
    const initial: Answers = {};
    for (const s of questionnaireSections) {
      for (const q of s.questions) {
        initial[q.key] = defaultValue(q);
      }
    }
    return initial;
  });

  const pages = useMemo(() => getPages(), []);
  const total = pages.length;
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentPage = pages[step];

  useEffect(() => {
    if (step >= total) {
      setStep(Math.max(0, total - 1));
    }
  }, [total, step]);

  const section = currentPage.section;
  const questions = currentPage.questions;

  const unitsPreference = answers["units_preference"] as string | null | undefined;

  const getQuestionLabel = useCallback(
    (q: Question) => {
      if (q.key === "weight_kg") {
        return unitsPreference === "imperial" ? "Weight (lbs)" : "Weight (kg)";
      }
      if (q.key === "height_cm") {
        return unitsPreference === "imperial" ? "Height (inches)" : "Height (cm)";
      }
      return q.label;
    },
    [unitsPreference]
  );

  const getQuestionPlaceholder = useCallback(
    (q: Question) => {
      if (q.key === "weight_kg") {
        return unitsPreference === "imperial" ? "Enter weight in lbs" : "Enter weight in kg";
      }
      if (q.key === "height_cm") {
        return unitsPreference === "imperial" ? "Enter height in inches" : "Enter height in cm";
      }
      return "Enter value";
    },
    [unitsPreference]
  );

  const progress = useMemo(() => {
    let done = 0;
    for (let i = 0; i < step; i++) {
      for (const q of pages[i].questions) {
        const val = answers[q.question.key];
        if (val !== null && val !== "" && !(Array.isArray(val) && val.length === 0)) {
          done++;
        }
      }
    }
    return { current: step + 1, total, done };
  }, [step, answers, pages, total]);

  const showSectionPreface = useMemo(() => {
    if (step === 0) return true;
    return pages[step - 1].section.id !== section.id;
  }, [step, section.id, pages]);

  const select = useCallback(
    (key: string, value: string | string[] | null) => {
      setAnswers((prev) => ({ ...prev, [key]: value }));
      setError(null);
    },
    []
  );

  const clearAnswer = useCallback(
    (key: string) => {
      select(key, null);
    },
    [select]
  );

  const handleNext = () => {
    if (step < total - 1) {
      setStep((s) => s + 1);
    } else {
      submit();
    }
  };

  const handleBackClick = () => {
    if (step > 0) {
      setStep((s) => s - 1);
    } else {
      onBack();
    }
  };

  const skip = async () => {
    setLoading(true);
    setError(null);
    try {
      await withRetry(() => initApiBaseFromSettings(), { retries: 2, baseDelayMs: 300 });
      // Server-side durable gate: skipping counts as "seen" so the setup
      // screen does not reappear on the next login.
      await api.setSetting("survey_state", "skipped");
      onSkip();
    } catch (err: any) {
      setError(err?.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await withRetry(() => initApiBaseFromSettings(), { retries: 2, baseDelayMs: 300 });

      const units = String(answers["units_preference"] || "imperial");
      const coachProgression = String(answers["coach_progression"] ?? "true");
      const gymAccess = String(answers["gym_access"] || "full_gym");
      const startFoundation = String(answers["start_foundation"] ?? "true") === "true";
      const workoutWeekStart = String(answers["workout_week_start"] || "monday");
      const equipment = EQUIPMENT_PRESETS[gymAccess] ?? EQUIPMENT_PRESETS.full_gym;

      // Quick Setup writes real settings, not a fitness_profile blob. These
      // keys are read by utils/units.ts, SettingsScreen and the workout builder.
      await api.setSetting("units_preference", units);
      await api.setSetting("coach_progression", coachProgression);
      await api.setSetting("equipment_enabled", JSON.stringify(equipment));
      // ADR-023: the phase-week boundary and the volume tile both read this.
      await api.setSetting("workout_week_start", workoutWeekStart);
      if (typeof window !== "undefined") {
        localStorage.setItem("equipment_enabled", JSON.stringify(equipment));
        localStorage.setItem("coach_progression", coachProgression);
        setUnitsPreference(units === "metric" ? "metric" : "imperial");
      }

      // Explicit choice of the starting phase (was inferred from
      // "experience" and sent to a doubled-API-prefix URL).
      try {
        await api.post("/progression/block-state", {
          block_mode: startFoundation ? "foundation" : "hypertrophy",
          week_number: 1,
          phase: startFoundation ? "foundation_1" : "hypertrophy",
        });
      } catch {
        // non-fatal — GET /progression/block-state creates a Foundation default
      }

      // Server-side durable completion flag (ADR-019).
      await api.setSetting("survey_state", "done");
      onComplete(null, answers);
    } catch (err: any) {
      setError(err?.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={handleBackClick}
          className="text-sm text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded-lg hover:bg-slate-800/50"
        >
          {step === 0 ? "Cancel" : "Back"}
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={() => void skip()}
            disabled={loading}
            className="text-xs text-slate-500 hover:text-slate-300 transition-colors disabled:opacity-50"
          >
            Skip for now
          </button>
          <div className="text-xs text-slate-500">
            {progress.current} / {progress.total}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-indigo-500 transition-all duration-300"
          style={{ width: `${(progress.current / progress.total) * 100}%` }}
        />
      </div>

      {/* Section preface */}
      {showSectionPreface && (
        <div className="rounded-2xl border border-indigo-800/40 bg-indigo-950/30 p-4">
          <h3 className="text-sm font-bold text-indigo-200 mb-1">{section.title}</h3>
          <p className="text-xs text-slate-400 leading-relaxed">{section.preface}</p>
        </div>
      )}

      {/* Questions stacked on one page */}
      <div className="space-y-6">
        {questions.map(({ question }) => {
          const currentAnswer = answers[question.key];

          const renderOptions = () => {
            if (question.type === "single" || question.type === "text") {
              if (question.options.length === 0) {
                return (
                  <input
                    type="text"
                    inputMode={question.type === "text" ? "text" : "decimal"}
                    value={currentAnswer ?? ""}
                    onChange={(e) => select(question.key, e.target.value || null)}
                    placeholder={getQuestionPlaceholder(question)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-colors"
                  />
                );
              }

              return (
                <div className="flex flex-wrap gap-2">
                  {question.options.map((opt) => {
                    const selected = currentAnswer === opt.value;
                    return (
                      <button
                        key={opt.value}
                        onClick={() => select(question.key, opt.value)}
                        className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all ${
                          selected
                            ? "bg-indigo-600 text-white border border-indigo-500 shadow-lg shadow-indigo-900/30"
                            : "border border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        <div className="font-medium">{opt.label}</div>
                        {opt.description && (
                          <div className={`text-xs mt-1 ${selected ? "text-indigo-100" : "text-slate-500"}`}>
                            {opt.description}
                          </div>
                        )}
                      </button>
                    );
                  })}
                  {question.preferNotToAnswer && (
                    <button
                      onClick={() => clearAnswer(question.key)}
                      className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        currentAnswer === null
                          ? "bg-slate-700 text-slate-200 border border-slate-500"
                          : "border border-slate-700 bg-slate-900/60 text-slate-400 hover:border-slate-500"
                      }`}
                    >
                      Prefer not to answer
                    </button>
                  )}
                </div>
              );
            }

            if (question.type === "multi") {
              return (
                <div className="flex flex-wrap gap-2">
                  {question.options.map((opt) => {
                    const selected = Array.isArray(currentAnswer) && currentAnswer.includes(opt.value);
                    const isNone = opt.value === "none";
                    return (
                      <button
                        key={opt.value}
                        onClick={() => {
                          const arr = Array.isArray(currentAnswer) ? [...currentAnswer] : [];
                          if (selected) {
                            if (!isNone) {
                              const idx = arr.indexOf(opt.value);
                              if (idx >= 0) arr.splice(idx, 1);
                            }
                          } else {
                            if (isNone) {
                              arr.length = 0;
                              arr.push("none");
                            } else {
                              const noneIdx = arr.indexOf("none");
                              if (noneIdx >= 0) arr.splice(noneIdx, 1);
                              arr.push(opt.value);
                            }
                          }
                          select(question.key, arr);
                        }}
                        className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                          selected
                            ? "bg-emerald-600 text-white border border-emerald-500 shadow-lg shadow-emerald-900/30"
                            : "border border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              );
            }

            return null;
          };

          return (
            <div key={question.key} className="space-y-3">
              <div>
                <h4 className="text-base font-bold text-slate-100">
                  {getQuestionLabel(question)}
                </h4>
                {question.preface && question.preface !== section.preface && (
                  <p className="text-xs text-slate-400 mt-1">{question.preface}</p>
                )}
              </div>
              {renderOptions()}
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-2">
        <div className="text-xs text-slate-500">
          {(() => {
            const multiQ = questions.find((q) => q.question.type === "multi");
            if (!multiQ) return "";
            const val = answers[multiQ.question.key];
            if (Array.isArray(val) && val.length > 0) return `${val.length} selected`;
            return "";
          })()}
        </div>
        <button
          onClick={handleNext}
          disabled={loading}
          className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-900/30 hover:bg-indigo-500 active:scale-95 transition-all disabled:opacity-50"
        >
          {loading ? "Saving..." : step === total - 1 ? "Finish" : "Next"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-800 bg-rose-950/30 px-4 py-3 flex items-start gap-3">
          <svg className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <p className="text-xs text-rose-300 leading-relaxed flex-1">{error}</p>
          <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-200 shrink-0">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
