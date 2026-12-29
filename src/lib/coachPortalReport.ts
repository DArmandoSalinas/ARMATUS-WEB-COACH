import { portalTx } from "./coachPortalCopy";
import type { Locale } from "./i18n";
import { formatNumber, loadLabel, toUnit, type WeightUnit } from "./weightUnit";
import type {
  AthleteReport,
  UpcomingSession,
  CoachNoteResponse,
  LinkedAthlete,
  PrescribedVsActual,
  PvaExercise,
  PvaExerciseStatus,
  PvaSession,
  PvaSessionStatus,
  ReportSession,
} from "./coachPortalTypes";

export const COACH_NOTE_MAX = 1000;
function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asInt(value: unknown): number | null {
  const n = asNumber(value);
  return n == null ? null : Math.round(n);
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asStatus<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const text = String(value || "").trim().toLowerCase();
  return (allowed as readonly string[]).includes(text) ? (text as T) : fallback;
}

function asRepList(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const nums = value
    .map((item) => asNumber(item))
    .filter((item): item is number => item != null);
  return nums.length ? nums : null;
}

function asNumberList(value: unknown): number[] | null {
  if (typeof value === "number" && Number.isFinite(value)) return [value];
  if (!Array.isArray(value) || value.length === 0) return null;
  const nums = value
    .map((item) => asNumber(item))
    .filter((item): item is number => item != null);
  return nums.length ? nums : null;
}

function firstNumberList(...values: unknown[]): number[] | null {
  for (const value of values) {
    const list = asNumberList(value);
    if (list) return list;
  }
  return null;
}

const EXERCISE_STATUSES: PvaExerciseStatus[] = [
  "hit",
  "exceeded",
  "under",
  "skipped",
  "pending",
  "unplanned",
];
const SESSION_STATUSES: PvaSessionStatus[] = [
  "completed",
  "partial",
  "missed",
  "pending",
  "unplanned",
];

export function clampCoachNote(raw: string): string {
  return raw.slice(0, COACH_NOTE_MAX);
}

export function normalizePvaExercise(raw: unknown): PvaExercise | null {
  const row = asRecord(raw);
  if (!row) return null;
  const name = asText(row.name);
  if (!name) return null;
  return {
    name,
    prescribed_sets: asInt(row.prescribed_sets),
    prescribed_reps:
      asText(row.prescribed_reps) ??
      (typeof row.prescribed_reps === "number" ? String(row.prescribed_reps) : null),
    prescribed_weight: asNumber(row.prescribed_weight),
    prescribed_set_weights: firstNumberList(
      row.prescribed_set_weights,
      row.prescribed_weights,
      row.target_set_weights,
    ),
    prescribed_unit: asText(row.prescribed_unit) ?? "kg",
    actual_sets: asInt(row.actual_sets),
    actual_reps: asNumber(row.actual_reps),
    actual_set_reps: asRepList(row.actual_set_reps) ?? asRepList(row.set_reps),
    actual_weight: asNumber(row.actual_weight) ?? asNumber(row.actual_top_weight),
    actual_set_weights: firstNumberList(
      row.actual_set_weights,
      row.actual_weights,
      row.set_weights,
    ),
    actual_rir: asNumber(row.actual_rir) ?? asNumber(row.rir),
    actual_set_rir: firstNumberList(row.actual_set_rir, row.set_rir, row.rir_per_set, row.rir),
    status: asStatus(row.status, EXERCISE_STATUSES, "skipped"),
  };
}

/** A logged session is only done when every prescribed lift was hit. */
function honestSessionStatus(
  status: PvaSessionStatus,
  exercises: PvaExercise[],
): PvaSessionStatus {
  if (status !== "completed") return status;
  const missedTarget = exercises.some((exercise) => {
    const targeted = exercise.prescribed_sets != null || Boolean(exercise.prescribed_reps);
    return targeted && (exercise.status === "under" || exercise.status === "skipped");
  });
  return missedTarget ? "partial" : status;
}

export function normalizePvaSession(raw: unknown): PvaSession | null {
  const row = asRecord(raw);
  if (!row) return null;
  const date = asText(row.date) ?? "";
  const title =
    asText(row.title) ||
    asText(row.session_title) ||
    asText(row.muscle_groups) ||
    "";
  const exercises = Array.isArray(row.exercises)
    ? row.exercises.map(normalizePvaExercise).filter((item): item is PvaExercise => item !== null)
    : [];
  const source = asText(row.source);
  const fallbackStatus: PvaSessionStatus =
    source === "unplanned" || row.status === "unplanned" ? "unplanned" : "completed";
  const status = honestSessionStatus(
    asStatus(row.status, SESSION_STATUSES, fallbackStatus),
    exercises,
  );
  return {
    date,
    title,
    source,
    status,
    log_id: asInt(row.log_id),
    done_on: asText(row.done_on),
    assignment_note:
      asText(row.assignment_note) ??
      asText(row.coach_notes) ??
      asText(row.assignment_notes),
    coach_note: asText(row.coach_note),
    coach_noted_at: asText(row.coach_noted_at),
    coach_name: asText(row.coach_name),
    exercises,
  };
}

/** Accept current payloads and older field names. Null/empty stays backwards compatible. */
export function normalizePrescribedVsActual(
  raw: unknown,
): PrescribedVsActual | null {
  if (raw == null) return null;
  const row = asRecord(raw);
  if (!row) return null;
  const rawSessions = Array.isArray(row.sessions) ? row.sessions : [];
  let downgraded = 0;
  const sessions = rawSessions
    .map((item) => {
      const session = normalizePvaSession(item);
      const rawStatus = asRecord(item)?.status;
      if (session && String(rawStatus || "").toLowerCase() === "completed" && session.status === "partial") {
        downgraded += 1;
      }
      return session;
    })
    .filter((item): item is PvaSession => item !== null);
  const prescribed = asInt(row.prescribed_sessions) ?? sessions.filter((s) => s.status !== "unplanned" && s.status !== "pending").length;
  const apiCompleted = asInt(row.completed_sessions);
  const apiPartial = asInt(row.partial_sessions);
  // If a session was marked done while a prescribed lift fell short, trust the lifts.
  const completed = downgraded
    ? Math.max(0, (apiCompleted ?? sessions.filter((s) => s.status === "completed").length + downgraded) - downgraded)
    : (apiCompleted ?? sessions.filter((s) => s.status === "completed").length);
  const missed =
    asInt(row.missed_sessions) ?? sessions.filter((s) => s.status === "missed").length;
  const partial = downgraded
    ? (apiPartial ?? 0) + downgraded
    : (apiPartial ?? sessions.filter((s) => s.status === "partial").length);
  const pending =
    asInt(row.pending_sessions) ?? sessions.filter((s) => s.status === "pending").length;
  const hasSignal =
    sessions.length > 0 ||
    prescribed > 0 ||
    completed > 0 ||
    missed > 0 ||
    partial > 0 ||
    asNumber(row.adherence_pct) != null;
  if (!hasSignal) return null;
  return {
    adherence_pct: asNumber(row.adherence_pct),
    prescribed_sessions: prescribed,
    completed_sessions: completed,
    partial_sessions: partial,
    missed_sessions: missed,
    pending_sessions: pending,
    sessions,
  };
}

function compactLoadNumber(value: number, unit: WeightUnit, locale: Locale): string {
  return formatNumber(toUnit(value, unit), locale);
}

/** One load, or per-set loads when the athlete changed weight mid-exercise. */
export function formatSetLoads(
  weights: number[] | null | undefined,
  fallback: number | null | undefined,
  unit: WeightUnit = "kg",
  locale: Locale = "en",
): string | null {
  const list = weights?.filter((n) => Number.isFinite(n)) ?? [];
  if (list.length) {
    const labels = list.map((value) => compactLoadNumber(value, unit, locale));
    const unique = new Set(labels);
    const body = unique.size === 1 ? labels[0] : labels.join("/");
    return body + " " + unit;
  }
  if (fallback == null) return null;
  return loadLabel(fallback, unit, locale);
}

export function formatRir(
  exercise: Pick<PvaExercise, "actual_rir" | "actual_set_rir">,
  locale: Locale = "en",
): string | null {
  const setRir = exercise.actual_set_rir?.filter((n) => Number.isFinite(n)) ?? [];
  const label = portalTx(locale, "rirLabel");
  if (setRir.length) {
    const unique = new Set(setRir);
    const body = unique.size === 1 ? String(setRir[0]) : setRir.join("/");
    return label + " " + body;
  }
  if (exercise.actual_rir == null || !Number.isFinite(exercise.actual_rir)) return null;
  return label + " " + String(exercise.actual_rir);
}

export function formatLoad(
  sets: number | null | undefined,
  reps: string | number | null | undefined,
  weight: number | null | undefined,
  unit: WeightUnit = "kg",
  locale: Locale = "en",
  setWeights?: number[] | null,
): string {
  const setLabel = sets == null ? "—" : String(sets);
  const repLabel = reps == null || reps === "" ? "—" : String(reps);
  const base = `${setLabel}×${repLabel}`;
  const load = formatSetLoads(setWeights, weight, unit, locale);
  if (!load) return base;
  // The API sends every load in kilograms, whatever the plan was written in.
  return base + " @ " + load;
}

function compactRepNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
}

/** Per-set logged reps. Never treat a summed total as if it were reps per set. */
export function formatActualReps(exercise: Pick<
  PvaExercise,
  "actual_sets" | "actual_reps" | "actual_set_reps" | "prescribed_reps"
>): string {
  const setReps = exercise.actual_set_reps?.filter((n) => Number.isFinite(n)) ?? [];
  if (setReps.length) {
    const unique = new Set(setReps);
    if (unique.size === 1) return String(setReps[0]);
    return setReps.join("/");
  }

  const sets = exercise.actual_sets;
  const total = exercise.actual_reps;
  if (total == null) return "—";
  if (sets != null && sets > 1 && looksLikeSummedReps(sets, total, exercise.prescribed_reps)) {
    return compactRepNumber(total / sets);
  }
  return String(total);
}

function looksLikeSummedReps(
  sets: number,
  total: number,
  prescribedReps: string | null | undefined,
): boolean {
  if (total < sets * 3) return false;
  const prescribed = String(prescribedReps || "");
  const prescribedNums = [...prescribed.matchAll(/\d+/g)].map((match) => Number(match[0]));
  const prescribedMax = prescribedNums.length ? Math.max(...prescribedNums) : null;
  if (prescribedMax != null && total > prescribedMax + 2) return true;
  return total > 15;
}

export function formatActualLoad(
  exercise: Pick<
    PvaExercise,
    | "actual_sets"
    | "actual_reps"
    | "actual_set_reps"
    | "actual_weight"
    | "actual_set_weights"
    | "actual_rir"
    | "actual_set_rir"
    | "prescribed_reps"
  >,
  unit: WeightUnit = "kg",
  locale: Locale = "en",
): string {
  const load = formatLoad(
    exercise.actual_sets,
    formatActualReps(exercise),
    exercise.actual_weight,
    unit,
    locale,
    exercise.actual_set_weights,
  );
  const rir = formatRir(exercise, locale);
  return rir ? load + " · " + rir : load;
}

export function formatPrescribedLoad(
  exercise: Pick<
    PvaExercise,
    "prescribed_sets" | "prescribed_reps" | "prescribed_weight" | "prescribed_set_weights"
  >,
  unit: WeightUnit = "kg",
  locale: Locale = "en",
): string {
  return formatLoad(
    exercise.prescribed_sets,
    exercise.prescribed_reps,
    exercise.prescribed_weight,
    unit,
    locale,
    exercise.prescribed_set_weights,
  );
}

/** "1 partly done of 1 planned" reads with a 50% ring; "Did 0 of 1" does not. */
export function formatPvaPlanLine(pva: PrescribedVsActual, locale: Locale): string {
  const bits: Array<[number | undefined, "countPartial" | "countMissed" | "countPending"]> = [
    [pva.partial_sessions, "countPartial"],
    [pva.missed_sessions, "countMissed"],
    [pva.pending_sessions, "countPending"],
  ];
  const partial = pva.partial_sessions ?? 0;
  const missed = pva.missed_sessions ?? 0;
  const pending = pva.pending_sessions ?? 0;
  const onlyPartial =
    pva.prescribed_sessions > 0 &&
    pva.completed_sessions === 0 &&
    partial > 0 &&
    missed === 0 &&
    pending === 0;

  if (onlyPartial) {
    if (partial === 1 && pva.prescribed_sessions === 1) {
      return portalTx(locale, "countPartialOfOne");
    }
    return portalTx(locale, "countPartialOf")
      .replace("{n}", String(partial))
      .replace("{m}", String(pva.prescribed_sessions));
  }

  return [
    ...(pva.prescribed_sessions > 0
      ? [
          portalTx(locale, "countDone")
            .replace("{n}", String(pva.completed_sessions))
            .replace("{m}", String(pva.prescribed_sessions)),
        ]
      : []),
    ...bits.filter(([n]) => n).map(([n, key]) => portalTx(locale, key).replace("{n}", String(n))),
  ].join(" · ");
}

/** Keep the adherence ring aligned with completed / partial / missed counts. */
export function displayPvaAdherence(pva: PrescribedVsActual): number | null {
  if (pva.prescribed_sessions > 0) {
    const credit = pva.completed_sessions + pva.partial_sessions * 0.5;
    return Math.round((credit / pva.prescribed_sessions) * 1000) / 10;
  }
  return pva.adherence_pct;
}

export function reportHasCheckins(
  readiness: { checkin_count?: number | null } | null | undefined,
): boolean {
  return Boolean(readiness && (readiness.checkin_count ?? 0) > 0);
}

export function rosterHasCheckin(
  readiness: LinkedAthlete["readiness"],
): boolean {
  return Boolean(readiness?.last_checkin);
}

export function sessionLogId(
  session: Pick<ReportSession, "date" | "log_id">,
  pva: PrescribedVsActual | null,
): number | null {
  if (typeof session.log_id === "number" && session.log_id > 0) return session.log_id;
  if (!pva) return null;
  const match = pva.sessions.find(
    (row) => row.date === session.date && typeof row.log_id === "number" && row.log_id > 0,
  );
  return match?.log_id ?? null;
}

export function applyCoachNoteToReport(
  report: AthleteReport,
  note: CoachNoteResponse,
): AthleteReport {
  const patch = {
    coach_note: note.coach_note,
    coach_noted_at: note.coach_noted_at,
    coach_name: note.coach_name,
    log_id: note.log_id,
  };
  const recent = report.recent_sessions?.map((session) =>
    session.log_id === note.log_id || sessionLogId(session, normalizePrescribedVsActual(report.prescribed_vs_actual)) === note.log_id
      ? { ...session, ...patch }
      : session,
  ) ?? report.recent_sessions;

  const pva = normalizePrescribedVsActual(report.prescribed_vs_actual);
  const nextPva = pva
    ? {
        ...pva,
        sessions: pva.sessions.map((session) =>
          session.log_id === note.log_id ? { ...session, ...patch } : session,
        ),
      }
    : report.prescribed_vs_actual;

  return {
    ...report,
    recent_sessions: recent,
    prescribed_vs_actual: nextPva,
  };
}

export function exerciseStatusCopyKey(
  status: string,
):
  | "statusHit"
  | "statusExceeded"
  | "statusUnder"
  | "statusSkipped"
  | "statusPending"
  | "statusUnplanned" {
  if (status === "hit") return "statusHit";
  if (status === "exceeded") return "statusExceeded";
  if (status === "under") return "statusUnder";
  if (status === "pending") return "statusPending";
  if (status === "unplanned") return "statusUnplanned";
  return "statusSkipped";
}

export function sessionStatusCopyKey(
  status: string,
):
  | "sessionCompleted"
  | "sessionPartial"
  | "sessionMissed"
  | "sessionPending"
  | "sessionUnplanned" {
  if (status === "partial") return "sessionPartial";
  if (status === "missed") return "sessionMissed";
  if (status === "pending") return "sessionPending";
  if (status === "unplanned") return "sessionUnplanned";
  return "sessionCompleted";
}

/** Where a session came from. Unplanned work already says so in its status. */
export function sessionSourceCopyKey(
  source: string | null | undefined,
): "sourceCoach" | "sourcePlan" | null {
  if (source === "coach") return "sourceCoach";
  if (source === "plan") return "sourcePlan";
  return null;
}

const FALLBACK_TITLES: Record<string, "titleCoach" | "titlePlan" | "titleUnplanned"> = {
  "": "titlePlan",
  session: "titlePlan",
  training: "titlePlan",
  "planned session": "titlePlan",
  "coach session": "titleCoach",
  unplanned: "titleUnplanned",
  "unplanned session": "titleUnplanned",
};

/** Server placeholders are English; anything the coach or athlete typed stays as is. */
export function sessionTitleCopyKey(
  title: string | null | undefined,
): "titleCoach" | "titlePlan" | "titleUnplanned" | null {
  return FALLBACK_TITLES[String(title || "").trim().toLowerCase()] ?? null;
}

export function normalizeUpcoming(raw: unknown): UpcomingSession[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): UpcomingSession | null => {
      const row = asRecord(item);
      const date = asText(row?.date);
      if (!row || !date) return null;
      return {
        assignment_id: asInt(row.assignment_id) ?? 0,
        date,
        title: asText(row.title) ?? "",
        focus: asText(row.focus) ?? "",
        notes: asText(row.notes) ?? "",
        exercise_count: asInt(row.exercise_count) ?? 0,
      };
    })
    .filter((item): item is UpcomingSession => item !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

const LEVELS: Record<string, "levelLow" | "levelModerate" | "levelHigh" | "levelReady" | "levelOk" | "levelTired"> = {
  low: "levelLow",
  bajo: "levelLow",
  moderate: "levelModerate",
  medium: "levelModerate",
  moderado: "levelModerate",
  high: "levelHigh",
  alto: "levelHigh",
  ready: "levelReady",
  good: "levelReady",
  green: "levelReady",
  ok: "levelOk",
  okay: "levelOk",
  normal: "levelOk",
  yellow: "levelOk",
  tired: "levelTired",
  fatigued: "levelTired",
  poor: "levelTired",
  red: "levelTired",
};

export function levelCopyKey(raw: string | null | undefined) {
  return LEVELS[String(raw || "").trim().toLowerCase()] ?? null;
}

const READINESS: Record<string, "readinessLow" | "readinessMedium" | "readinessHigh"> = {
  low: "readinessLow",
  medium: "readinessMedium",
  high: "readinessHigh",
};

export function readinessLevel(raw: string | null | undefined, locale: Locale): string {
  const text = String(raw || "").trim();
  const key = READINESS[text.toLowerCase()] ?? levelCopyKey(text);
  return key ? portalTx(locale, key) : text || "—";
}
