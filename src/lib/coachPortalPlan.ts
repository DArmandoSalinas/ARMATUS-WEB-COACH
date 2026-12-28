import type { Locale } from "./i18n";
import { nextToUnit, toKilograms, toUnit, type WeightUnit } from "./weightUnit";
import type {
  AssignWeeklyPlanPayload,
  AssignWorkoutPayload,
  SessionTemplate,
  WeekDayDraft,
  WeekTemplateDay,
  Weekday,
  WorkoutExerciseDraft,
} from "./coachPortalTypes";

export const WEEKDAYS: Weekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const WEEKDAY_LABELS: Record<Locale, Record<Weekday, string>> = {
  en: {
    Monday: "Monday",
    Tuesday: "Tuesday",
    Wednesday: "Wednesday",
    Thursday: "Thursday",
    Friday: "Friday",
    Saturday: "Saturday",
    Sunday: "Sunday",
  },
  es: {
    Monday: "Lunes",
    Tuesday: "Martes",
    Wednesday: "Miércoles",
    Thursday: "Jueves",
    Friday: "Viernes",
    Saturday: "Sábado",
    Sunday: "Domingo",
  },
};

export function weekdayLabel(locale: Locale, day: Weekday): string {
  return WEEKDAY_LABELS[locale][day];
}

export function isRestFocus(raw: string | null | undefined): boolean {
  const text = String(raw || "").trim().toLowerCase();
  return !text || text === "rest" || text === "descanso";
}

export function displayDayFocus(
  locale: Locale,
  day: Pick<WeekDayDraft, "type" | "focus">,
): string {
  if (day.type === "Rest" && isRestFocus(day.focus)) {
    return locale === "es" ? "Descanso" : "Rest";
  }
  return day.focus;
}

export function canonicalDayFocus(day: WeekDayDraft, locale: Locale = "en"): string {
  const focus = day.focus.trim();
  if (day.type === "Rest" && isRestFocus(focus)) return "Rest";
  if (focus) return focus;
  if (day.type === "Rest") return "Rest";
  if (day.type === "Active Recovery") {
    return locale === "es" ? "Recuperación activa" : "Active recovery";
  }
  return locale === "es" ? "Entrenamiento" : "Training";
}

/** Uppercase + strip non-alphanumerics so pasted invite codes still redeem. */
export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}

export function inviteCodeReady(raw: string): boolean {
  return normalizeInviteCode(raw).length === 6;
}

export function emptyWorkoutExercises(): WorkoutExerciseDraft[] {
  return [{ name: "", sets: 3, reps: "8", weight: "" }];
}

/** Loads travel as text because the field accepts "62,5". */
export function exercisesFromTemplate(
  template: SessionTemplate,
  unit: WeightUnit = "kg",
): WorkoutExerciseDraft[] {
  return (template.exercises ?? []).map((ex) => ({
    name: ex.name,
    sets: ex.sets,
    reps: ex.reps,
    weight: ex.weight_kg == null ? "" : String(nextToUnit(ex.weight_kg, ex.last_weight_kg, unit)),
    last: { weight_kg: ex.last_weight_kg, reps: ex.last_reps },
  }));
}

/** Rewrites what is already typed when the coach switches units. */
export function convertDrafts(
  rows: WorkoutExerciseDraft[],
  from: WeightUnit,
  to: WeightUnit,
): WorkoutExerciseDraft[] {
  return rows.map((row) => {
    const value = parseTargetWeight(row.weight);
    return value == null ? row : { ...row, weight: String(toUnit(value, to, from)) };
  });
}

export function weekFromTemplate(
  template: WeekTemplateDay[],
  unit: WeightUnit = "kg",
): WeekDayDraft[] {
  return emptyWeekDraft().map((blank) => {
    const row = template.find((d) => d.day === blank.day);
    if (!row || row.rest) return { ...blank, type: "Rest", focus: "Rest" };
    return {
      day: blank.day,
      type: "Training",
      focus: row.focus,
      muscles: row.muscles,
      exercises: (row.exercises ?? []).map((ex) => {
        const load =
          ex.target_weight == null ? null : toUnit(ex.target_weight, unit, ex.unit || "kg");
        return {
          name: ex.name,
          sets: ex.sets ?? 3,
          reps: ex.reps ?? "8",
          weight: load ? String(load) : "",
        };
      }),
    };
  });
}

const REST_BY_DEFAULT = new Set<Weekday>(["Wednesday", "Saturday", "Sunday"]);

export function emptyWeekDraft(): WeekDayDraft[] {
  return WEEKDAYS.map((day) => ({
    day,
    type: REST_BY_DEFAULT.has(day) ? "Rest" : "Training",
    focus: REST_BY_DEFAULT.has(day) ? "Rest" : "",
    muscles: "",
    exercises: [],
  }));
}

/** "62,5" and "62.5" are both valid ways to type a load. */
export function parseTargetWeight(raw: string | null | undefined): number | null {
  const value = Number(String(raw ?? "").trim().replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.min(1000, Math.round(value * 100) / 100);
}

function cleanExercises(rows: WorkoutExerciseDraft[] | undefined) {
  return (rows ?? [])
    .map((ex) => ({
      name: ex.name.trim(),
      sets: Number.isFinite(ex.sets)
        ? Math.min(20, Math.max(1, Math.round(ex.sets)))
        : 1,
      reps: String(ex.reps).trim() || "8",
      weight: parseTargetWeight(ex.weight),
    }))
    .filter((ex) => ex.name.length > 0);
}

/** A workout without a name goes out as its first lifts: "Squat, Bench press". */
function fallbackTitle(names: string[]): string {
  return names.slice(0, 2).join(", ").slice(0, 120);
}

export function buildWorkoutPayload(input: {
  title: string;
  focus?: string;
  unit?: WeightUnit;
  notes: string;
  scheduled_date: string;
  exercises: WorkoutExerciseDraft[];
}): AssignWorkoutPayload {
  const main = cleanExercises(input.exercises).map(({ weight, ...ex }) => ({
    ...ex,
    ...(weight == null ? {} : { target_weight_kg: toKilograms(weight, input.unit ?? "kg") }),
  }));
  const title = input.title.trim() || fallbackTitle(main.map((ex) => ex.name));

  return {
    kind: "workout",
    title,
    focus: input.focus?.trim() ?? "",
    notes: input.notes.trim(),
    scheduled_date: input.scheduled_date,
    workout: { title, main },
  };
}

export function workoutPayloadReady(payload: AssignWorkoutPayload): boolean {
  return Boolean(
    payload.title &&
      payload.scheduled_date &&
      payload.workout.main.length > 0,
  );
}

export function buildWeeklyPlanText(input: {
  title?: string;
  notes: string;
  days: WeekDayDraft[];
  locale?: Locale;
  unit?: WeightUnit;
}): string {
  const locale = input.locale ?? "en";
  const schedule = input.days.map((day) => {
    const exercises =
      day.type === "Rest"
        ? []
        : cleanExercises(day.exercises).map(({ weight, ...ex }) => ({
            ...ex,
            ...(weight == null ? {} : { target_weight: weight, unit: input.unit ?? "kg" }),
          }));
    return {
      day: day.day,
      type: day.type,
      focus: canonicalDayFocus(day, locale),
      muscles: day.type === "Rest" ? "" : day.muscles.trim(),
      ...(exercises.length ? { exercises } : {}),
    };
  });
  const title =
    input.title?.trim().replace(/[#\n]+/g, " ") ||
    (locale === "es" ? "Plan semanal de tu coach" : "Your coach’s weekly plan");
  const fence = "```";
  const notes = input.notes.trim();
  return [
    `## ${title}`,
    ...(notes ? [notes] : []),
    "",
    `${fence}schedule`,
    JSON.stringify(schedule, null, 2),
    fence,
    "",
  ].join("\n");
}

function dayHasContent(day: WeekDayDraft): boolean {
  return day.focus.trim().length > 0 || cleanExercises(day.exercises).length > 0;
}

/** Training days the coach left empty. They would reach the athlete blank. */
export function blankTrainingDays(days: WeekDayDraft[]): Weekday[] {
  return days
    .filter((d) => d.type === "Training" && !dayHasContent(d))
    .map((d) => d.day);
}

export function weeklyPlanReady(days: WeekDayDraft[]): boolean {
  const distinct = new Set(days.map((d) => d.day));
  if (distinct.size < 5) return false;
  if (blankTrainingDays(days).length > 0) return false;
  return days.some((d) => d.type !== "Rest" && dayHasContent(d));
}

export function buildWeeklyPlanPayload(input: {
  title?: string;
  notes: string;
  days: WeekDayDraft[];
  locale?: Locale;
  unit?: WeightUnit;
}): AssignWeeklyPlanPayload {
  return {
    kind: "weekly_plan",
    notes: input.notes.trim(),
    plan_text: buildWeeklyPlanText(input),
  };
}

/** The first sensible day to assign: tomorrow if the athlete already trained today. */
export function nextSessionDate(
  report: { recent_sessions?: { date: string }[] | null } | null | undefined,
  now = new Date(),
): string {
  const today = todayIsoDate(now);
  if (!report?.recent_sessions?.some((s) => s.date === today)) return today;
  return todayIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The coach's local day and UTC offset, so the API never falls back to UTC. */
export function clientDateQuery(now = new Date()): string {
  return new URLSearchParams({
    client_date: todayIsoDate(now),
    tz_offset_minutes: String(now.getTimezoneOffset()),
  }).toString();
}
