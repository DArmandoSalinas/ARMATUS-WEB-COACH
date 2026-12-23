import type { Locale } from "./i18n";
import type {
  AssignWeeklyPlanPayload,
  AssignWorkoutPayload,
  WeekDayDraft,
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

export function canonicalDayFocus(day: WeekDayDraft): string {
  const focus = day.focus.trim();
  if (day.type === "Rest" && isRestFocus(focus)) return "Rest";
  return focus || (day.type === "Rest" ? "Rest" : "Training");
}

/** Uppercase + strip non-alphanumerics so pasted invite codes still redeem. */
export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}

export function inviteCodeReady(raw: string): boolean {
  return normalizeInviteCode(raw).length === 6;
}

export function emptyWorkoutExercises(): WorkoutExerciseDraft[] {
  return [{ name: "", sets: 3, reps: "8" }];
}

export function emptyWeekDraft(): WeekDayDraft[] {
  return WEEKDAYS.map((day) => ({
    day,
    type: day === "Sunday" ? "Rest" : "Training",
    focus: day === "Sunday" ? "Rest" : "",
    muscles: "",
  }));
}

export function buildWorkoutPayload(input: {
  title: string;
  focus: string;
  notes: string;
  scheduled_date: string;
  exercises: WorkoutExerciseDraft[];
}): AssignWorkoutPayload {
  const title = input.title.trim();
  const main = input.exercises
    .map((ex) => ({
      name: ex.name.trim(),
      sets: Number.isFinite(ex.sets) ? Math.max(1, Math.round(ex.sets)) : 1,
      reps: String(ex.reps).trim() || "8",
    }))
    .filter((ex) => ex.name.length > 0);

  return {
    kind: "workout",
    title,
    focus: input.focus.trim(),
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
  notes: string;
  days: WeekDayDraft[];
}): string {
  const schedule = input.days.map((day) => ({
    day: day.day,
    type: day.type,
    focus: canonicalDayFocus(day),
    muscles: day.muscles.trim(),
  }));
  const notes = input.notes.trim();
  const header = notes ? `# Week\n${notes}\n` : "# Week\n";
  return `${header}\n\`\`\`schedule\n${JSON.stringify(schedule, null, 2)}\n\`\`\`\n`;
}

export function weeklyPlanReady(days: WeekDayDraft[]): boolean {
  const distinct = new Set(days.map((d) => d.day));
  if (distinct.size < 5) return false;
  return days.some(
    (d) => d.type !== "Rest" && d.focus.trim().length > 0,
  );
}

export function buildWeeklyPlanPayload(input: {
  notes: string;
  days: WeekDayDraft[];
}): AssignWeeklyPlanPayload {
  return {
    kind: "weekly_plan",
    notes: input.notes.trim(),
    plan_text: buildWeeklyPlanText(input),
  };
}

export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
