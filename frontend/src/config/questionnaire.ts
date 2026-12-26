export type QuestionType = "single" | "multi" | "text";

export interface QuestionOption {
  value: string;
  label: string;
  description?: string;
}

export interface Question {
  key: string;
  type: QuestionType;
  label: string;
  preface?: string;
  options: QuestionOption[];
  default?: string | string[];
  preferNotToAnswer?: boolean;
  placeholder?: string;
  page?: number | string;
}

export interface Section {
  id: string;
  title: string;
  preface: string;
  questions: Question[];
}

/**
 * Quick Setup (ADR-019): only questions that change behavior. These are the
 * SINGULAR keys used by SettingsScreen.EQUIPMENT_CATEGORIES — the old
 * questionnaire used plural keys, so most equipment boxes were never selected.
 * Keep these in sync with that list; tests/units-contract.test.mjs checks it.
 */
export const EQUIPMENT_CATEGORY_KEYS = [
  "bodyweight", "dumbbell", "barbell", "cable", "machine", "resistance_band",
  "stretching", "kettlebell", "plates", "stability_ball", "medicine_ball",
  "rope", "cardio", "roller", "sledge", "tire", "arms_forearm",
] as const;

export const EQUIPMENT_PRESETS: Record<string, string[]> = {
  full_gym: [...EQUIPMENT_CATEGORY_KEYS],
  home_gym: [
    "bodyweight", "dumbbell", "resistance_band", "kettlebell", "plates",
    "stability_ball", "medicine_ball", "stretching", "rope", "roller",
  ],
  bodyweight_only: ["bodyweight", "stretching", "roller"],
};

export const questionnaireSections: Section[] = [
  {
    // ADR-026 / plan step 7 (settled option A): explain the two tracks without
    // adding a behavior-changing question. QuestionnaireScreen renders a
    // zero-question section as its own intro page.
    id: "how_progression_works",
    title: "How Askeo Progresses Your Training",
    preface: "Askeo is a progression tool, not just a workout logger — so the way we progress and track you depends on the kind of workout you build. Traditional bodybuilding-style workouts belong in Strength templates: they use the five-phase model (Foundation, Hypertrophy, Strength A/B/Peak, Deload) with weight and rep targets that move over time. HIIT or CrossFit-style workouts belong in HIIT templates: those are structured routines with fixed exercises, loads, reps and rounds, so we can compare a retest against your last attempt and show real progress. You can do both — the split is by template, not by exercise. Building HIIT-style work inside a Strength template gives it phase prescriptions that won't make sense over time, so pick the template that matches the workout. Revisit this any time under Settings → How progression works.",
    questions: [],
  },
  {
    id: "units",
    title: "Your Units",
    preface: "How should we show weight and distance? You can change this any time in Settings.",
    questions: [
      {
        key: "units_preference",
        type: "single",
        label: "Measurement system",
        options: [
          { value: "imperial", label: "Imperial (lbs, miles)" },
          { value: "metric", label: "Metric (kg, meters)" },
        ],
        default: "imperial",
      },
    ],
  },
  {
    id: "coach",
    title: "Your Coach",
    preface: "On Strength templates the coach can move you through the five training phases automatically as your history builds. HIIT templates use benchmark retests instead — no phases.",
    questions: [
      {
        key: "coach_progression",
        type: "single",
        label: "Let the coach advance your training phases?",
        options: [
          {
            value: "true",
            label: "Yes — Coach Controlled",
            description: "Phases advance automatically when you've put in the weeks and the effort. This is the default.",
          },
          {
            value: "false",
            label: "No — User Controlled",
            description: "You choose the phase yourself in Settings. The coach still suggests weights and reps each session.",
          },
        ],
        default: "true",
      },
    ],
  },
  {
    id: "equipment",
    title: "Your Equipment",
    preface: "We'll tick the matching equipment boxes in Settings so the workout builder only shows exercises you can do.",
    questions: [
      {
        key: "gym_access",
        type: "single",
        label: "What do you have access to?",
        preface: "You can fine-tune individual equipment categories in Settings afterwards.",
        options: [
          { value: "full_gym", label: "Full gym", description: "Barbells, cables, machines, cardio equipment — everything." },
          { value: "home_gym", label: "Home gym", description: "Dumbbells, bands, kettlebells, a bench, and bodyweight." },
          { value: "bodyweight_only", label: "Bodyweight only", description: "No equipment — bodyweight, stretching and mobility." },
        ],
        default: "full_gym",
      },
    ],
  },
  {
    id: "week",
    title: "Your Training Week",
    preface: "Phases start and end on your workout week's start day, so you never switch phases midweek. You can change this in Settings.",
    questions: [
      {
        key: "workout_week_start",
        type: "single",
        label: "Which day starts your workout week?",
        options: [
          { value: "monday", label: "Monday" },
          { value: "tuesday", label: "Tuesday" },
          { value: "wednesday", label: "Wednesday" },
          { value: "thursday", label: "Thursday" },
          { value: "friday", label: "Friday" },
          { value: "saturday", label: "Saturday" },
          { value: "sunday", label: "Sunday" },
        ],
        default: "monday",
      },
    ],
  },
  {
    id: "foundation",
    title: "Where to Start",
    preface: "One last choice about where your Strength-template training begins. This doesn't affect HIIT templates.",
    questions: [
      {
        key: "start_foundation",
        type: "single",
        label: "Start with the Foundation phase?",
        preface: "Foundation is double progression at a lower intensity to prepare your body: 8-10 reps, effort around 4-6, and we only add weight when you hit 10 reps with good form. We also hold the weight whenever any set feels like an 8 or harder — that load was too heavy to progress from. It's about form, control and building a base, not going heavy.",
        options: [
          {
            value: "true",
            label: "Yes — start with Foundation",
            description: "Six weeks of lower-intensity work to build movement quality before the heavier phases.",
          },
          {
            value: "false",
            label: "No — start in Hypertrophy",
            description: "Skip the base phase and go straight to volume-focused training.",
          },
        ],
        default: "true",
      },
    ],
  },
];
