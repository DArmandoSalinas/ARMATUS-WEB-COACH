import { portalTx } from "./coachPortalCopy";
import { exercisesFromTemplate, parseTargetWeight, todayIsoDate } from "./coachPortalPlan";
import { normalizePrescribedVsActual, normalizeUpcoming } from "./coachPortalReport";
import { plainText } from "./coachRoster";
import { byPriority } from "./coachSignals";
import type { Locale } from "./i18n";
import { nextToUnit, toUnit, type WeightUnit } from "./weightUnit";
import type {
  AthleteReport,
  LinkedAthlete,
  PvaExercise,
  PvaSession,
  WorkoutExerciseDraft,
} from "./coachPortalTypes";

/** A planned workout to send again: today's, or the last one they missed. */
export type PlannedStart = {
  kind: "today" | "missed";
  session: PvaSession;
};

function sessionsOf(report: AthleteReport | null | undefined): PvaSession[] {
  return normalizePrescribedVsActual(report?.prescribed_vs_actual)?.sessions ?? [];
}

export function plannedStarts(
  report: AthleteReport | null | undefined,
  now = new Date(),
): PlannedStart[] {
  const today = todayIsoDate(now);
  const weekAgo = todayIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
  const sessions = sessionsOf(report).filter((row) => row.exercises.length > 0);
  const pending = sessions.find((row) => row.status === "pending" && row.date === today);
  const missed = sessions
    .filter((row) => row.status === "missed" && row.date > weekAgo)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return [
    ...(pending ? [{ kind: "today" as const, session: pending }] : []),
    ...(missed ? [{ kind: "missed" as const, session: missed }] : []),
  ];
}

/** The plan as it was written, ready to edit and send. */
export function draftsFromPlan(session: PvaSession, unit: WeightUnit): WorkoutExerciseDraft[] {
  return session.exercises.map((ex) => ({
    name: ex.name,
    sets: ex.prescribed_sets ?? 3,
    reps: ex.prescribed_reps ?? "8",
    weight: ex.prescribed_weight ? String(toUnit(ex.prescribed_weight, unit)) : "",
  }));
}

/** About 10% off, on plates that exist, and always lighter than before. */
export function lighterLoads(rows: WorkoutExerciseDraft[], unit: WeightUnit): WorkoutExerciseDraft[] {
  const step = unit === "kg" ? 2.5 : 5;
  return rows.map((row) => {
    const load = parseTargetWeight(row.weight);
    if (load == null) return row;
    const cut = Math.round((load * 0.9) / step) * step;
    const next = cut < load ? cut : cut - step;
    return next > 0 ? { ...row, weight: String(next) } : row;
  });
}

export function fewerSets(rows: WorkoutExerciseDraft[]): WorkoutExerciseDraft[] {
  return rows.map((row) => ({ ...row, sets: Math.max(1, row.sets - 1) }));
}

/** What is already on the athlete's calendar that day. */
export function scheduledOn(report: AthleteReport | null | undefined, date: string): string | null {
  const upcoming = normalizeUpcoming(report?.upcoming_sessions).find((row) => row.date === date);
  if (upcoming) return upcoming.title;
  return sessionsOf(report).find((row) => row.status === "pending" && row.date === date)?.title ?? null;
}

/**
 * Whose workouts to offer for copying: someone who trained this week, one of the
 * chosen athletes if possible, and the most recent workout first.
 */
export function copySource(
  athletes: LinkedAthlete[],
  chosen: number[],
  now = new Date(),
): LinkedAthlete | null {
  const weekAgo = todayIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
  const lastOf = (row: LinkedAthlete) => row.last_workout?.date ?? "";
  const rank = (row: LinkedAthlete) =>
    lastOf(row) > weekAgo ? (chosen.includes(row.athlete_id) ? 0 : 1) : 2;
  return (
    byPriority(athletes)
      .filter((row) => row.consent.logs && lastOf(row))
      .sort((a, b) => rank(a) - rank(b) || lastOf(b).localeCompare(lastOf(a)))[0] ?? null
  );
}

export type SuggestedLoad = { weight: string; last: { weight_kg: number; reps: number } };

/**
 * This athlete's own next load for a lift, from the workouts they already did.
 * Matched by name, so "Bench press" and "Bench" are different lifts.
 */
export function suggestLoad(
  report: AthleteReport | null | undefined,
  exercise: string,
  unit: WeightUnit,
): SuggestedLoad | null {
  const wanted = plainText(exercise);
  if (!wanted) return null;
  for (const template of report?.session_templates ?? []) {
    const row = exercisesFromTemplate(template, unit).find((ex) => plainText(ex.name) === wanted);
    if (row?.weight && row.last) return { weight: row.weight, last: row.last };
  }
  const lift = report?.lifts?.find((row) => plainText(row.name) === wanted);
  if (!lift) return null;
  const next = lift.next?.weight_kg ?? lift.last.weight_kg;
  return {
    weight: String(nextToUnit(next, lift.last.weight_kg, unit)),
    last: { weight_kg: lift.last.weight_kg, reps: lift.last.reps },
  };
}

/**
 * For one athlete: which exercises have no recent weight to go by, and who sets it.
 * Not "first time": the report covers a few weeks and matches exercises by name.
 */
export function noWeightNote(rows: WorkoutExerciseDraft[], locale: Locale): string | null {
  const fresh = rows.filter((row) => !row.last);
  if (!fresh.length) return null;
  // Same reading as the payload: "0" is sent as no weight.
  const blank = fresh.filter((row) => parseTargetWeight(row.weight) == null).length;
  const what = fresh.length < rows.length ? "noWeightSome" : rows.length === 1 ? "noWeightOne" : "noWeightAll";
  const who = !blank ? "noWeightSet" : blank === fresh.length ? "noWeightBlank" : "noWeightMixed";
  return (
    portalTx(locale, what).replace("{n}", String(fresh.length)).replace("{m}", String(rows.length)) +
    " " +
    portalTx(locale, who)
  );
}

export type SetCell = {
  /** Null when the set was planned and not done. */
  reps: number | null;
  tone: "hit" | "under" | "over" | "none";
  weight: number | null;
};

function repRange(raw: string | null): [number, number] | null {
  const nums = [...String(raw ?? "").matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  return nums.length ? [Math.min(...nums), Math.max(...nums)] : null;
}

/** One cell per set, planned or done. Empty when the log has no per-set reps. */
export function setCells(ex: PvaExercise): SetCell[] {
  const reps = ex.actual_set_reps ?? [];
  if (!reps.length && (ex.actual_sets || ex.actual_reps)) return [];
  const range = repRange(ex.prescribed_reps);
  const total = Math.max(reps.length, ex.prescribed_sets ?? 0);
  return Array.from({ length: total }, (_, i) => {
    const done = reps[i];
    if (done == null) return { reps: null, tone: "none", weight: null };
    const extra = ex.prescribed_sets != null && i >= ex.prescribed_sets;
    const tone = !range ? "hit" : done < range[0] ? "under" : extra || done > range[1] ? "over" : "hit";
    return { reps: done, tone, weight: ex.actual_set_weights?.[i] ?? ex.actual_weight };
  });
}

/**
 * Reps short or over across the sets, or null when that is not the whole story:
 * a set left out, no target, or a different load than planned.
 */
export function repGap(ex: PvaExercise): number | null {
  const cells = setCells(ex);
  const range = repRange(ex.prescribed_reps);
  if (!range || !cells.length || cells.some((cell) => cell.reps == null)) return null;
  if (ex.prescribed_sets != null && cells.length !== ex.prescribed_sets) return null;
  const plan = ex.prescribed_weight;
  if (plan != null && cells.some((cell) => cell.weight != null && Math.abs(cell.weight - plan) > 0.1)) return null;
  return cells.reduce((gap, cell) => {
    const reps = cell.reps as number;
    return gap + (reps < range[0] ? reps - range[0] : reps > range[1] ? reps - range[1] : 0);
  }, 0);
}

/** The newest planned or done workouts up to today, oldest first. */
export function latestSessions(
  report: AthleteReport | null | undefined,
  limit = 5,
  now = new Date(),
): PvaSession[] {
  const today = todayIsoDate(now);
  return sessionsOf(report)
    .filter((row) => row.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-limit);
}
