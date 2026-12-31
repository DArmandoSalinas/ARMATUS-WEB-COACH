import {
  normalizePrescribedVsActual,
  normalizeUpcoming,
} from "./coachPortalReport";
import type {
  AthleteReport,
  CoachConsent,
  CoachMe,
  CoachSignal,
  CoachStatus,
  LiftTrend,
  LinkedAthlete,
  ReportAdherence,
  ReportInjuries,
  ReportPlan,
  ReportPr,
  ReportReadiness,
  ReportSession,
  ReportVolume,
  SessionTemplate,
  WeekRhythm,
  WeekTemplateDay,
} from "./coachPortalTypes";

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

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? "").trim()).filter(Boolean);
}

const STATUSES: CoachStatus[] = ["attention", "watch", "quiet", "on_track"];

export function normalizeConsent(raw: unknown): CoachConsent {
  const row = asRecord(raw);
  return {
    logs: asBool(row?.logs, true),
    readiness: asBool(row?.readiness, true),
    plan: asBool(row?.plan, true),
    injuries: asBool(row?.injuries, true),
  };
}

function normalizeSignals(raw: unknown): CoachSignal[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): CoachSignal | null => {
      const row = asRecord(item);
      const code = asText(row?.code);
      if (!row || !code) return null;
      const tone = String(row.tone || "");
      return {
        code,
        tone:
          tone === "bad" || tone === "warn" || tone === "todo" || tone === "good"
            ? tone
            : "todo",
        params: asRecord(row.params) ?? undefined,
      };
    })
    .filter((item): item is CoachSignal => item !== null);
}

export function normalizeCoachMe(raw: unknown): CoachMe {
  const row = asRecord(raw) ?? {};
  return {
    user_id: asInt(row.user_id) ?? 0,
    email: asText(row.email) ?? "",
    name: asText(row.name),
    name_editable: asBool(row.name_editable, true),
    weight_unit: asText(row.weight_unit),
    account_kind: asText(row.account_kind) ?? "athlete",
  };
}

export function normalizeLinkedAthlete(raw: unknown): LinkedAthlete | null {
  const row = asRecord(raw);
  const athleteId = asInt(row?.athlete_id);
  if (!row || athleteId == null || athleteId <= 0) return null;
  const last = asRecord(row.last_workout);
  const lastDate = asText(last?.date);
  const readiness = asRecord(row.readiness);
  const lastCheckin = asRecord(readiness?.last_checkin);
  const status = asText(row.status);
  return {
    athlete_id: athleteId,
    name: asText(row.name),
    goal: asText(row.goal),
    weight_unit: asText(row.weight_unit),
    status: status && STATUSES.includes(status as CoachStatus) ? (status as CoachStatus) : undefined,
    signals: normalizeSignals(row.signals),
    trained_days: Array.isArray(row.trained_days)
      ? row.trained_days.map((day) => String(day).slice(0, 10)).filter(Boolean)
      : null,
    planned_per_week: asInt(row.planned_per_week),
    upcoming_dates: Array.isArray(row.upcoming_dates)
      ? asStringList(row.upcoming_dates).map((day) => day.slice(0, 10))
      : undefined,
    adherence_7d_pct: asNumber(row.adherence_7d_pct),
    sessions_7d: asInt(row.sessions_7d),
    last_workout:
      last && lastDate
        ? {
            date: lastDate,
            muscle_groups: asText(last.muscle_groups) ?? "",
            duration: asNumber(last.duration) ?? 0,
            total_volume_kg: asNumber(last.total_volume_kg) ?? 0,
          }
        : null,
    readiness: readiness
      ? {
          sleep_hours: asNumber(readiness.sleep_hours),
          stress_level: asText(readiness.stress_level),
          last_checkin: lastCheckin && asText(lastCheckin.date)
            ? {
                date: asText(lastCheckin.date) as string,
                energy: asNumber(lastCheckin.energy),
                sleep_hours: asNumber(lastCheckin.sleep_hours),
                readiness: asText(lastCheckin.readiness),
              }
            : null,
        }
      : null,
    injury_flag: typeof row.injury_flag === "boolean" ? row.injury_flag : null,
    injuries: Array.isArray(row.injuries) ? asStringList(row.injuries) : null,
    consent: normalizeConsent(row.consent),
    linked_at: asText(row.linked_at),
  };
}

export function normalizeAthletesResponse(raw: unknown): { athletes: LinkedAthlete[] } {
  const row = asRecord(raw);
  const list = Array.isArray(row?.athletes) ? row.athletes : Array.isArray(raw) ? raw : [];
  return {
    athletes: list
      .map(normalizeLinkedAthlete)
      .filter((item): item is LinkedAthlete => item !== null),
  };
}

function normalizeAdherence(raw: unknown): ReportAdherence | null {
  if (raw == null) return null;
  const row = asRecord(raw);
  if (!row) return null;
  return {
    rate_pct: asNumber(row.rate_pct),
    sessions_completed: asInt(row.sessions_completed),
    expected_sessions: asInt(row.expected_sessions),
    active_days: asInt(row.active_days),
    current_streak: asInt(row.current_streak),
    week_streak: asInt(row.week_streak),
    planned_sessions_per_week: asInt(row.planned_sessions_per_week) ?? 0,
  };
}

function normalizeVolume(raw: unknown): ReportVolume | null {
  if (raw == null) return null;
  const row = asRecord(raw);
  if (!row) return null;
  return {
    total_volume_kg: asNumber(row.total_volume_kg) ?? 0,
    total_sets: asInt(row.total_sets) ?? 0,
    total_minutes: asInt(row.total_minutes) ?? 0,
    sessions: asInt(row.sessions) ?? 0,
    trend: asText(row.trend) ?? "flat",
    first_half_volume_kg: asNumber(row.first_half_volume_kg) ?? 0,
    second_half_volume_kg: asNumber(row.second_half_volume_kg) ?? 0,
  };
}

function normalizePrs(raw: unknown): ReportPr[] | null {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): ReportPr | null => {
      const row = asRecord(item);
      const exercise = asText(row?.exercise);
      const value = asNumber(row?.value);
      if (!row || !exercise || value == null) return null;
      return {
        exercise,
        value,
        unit: asText(row.unit) ?? "kg",
        date: asText(row.date) ?? "",
        notes: asText(row.notes) ?? "",
      };
    })
    .filter((item): item is ReportPr => item !== null);
}

function normalizeReadiness(raw: unknown): ReportReadiness | null {
  if (raw == null) return null;
  const row = asRecord(raw);
  if (!row) return null;
  const trend = Array.isArray(row.trend)
    ? row.trend
        .map((item) => {
          const point = asRecord(item);
          const date = asText(point?.date);
          if (!point || !date) return null;
          return {
            date,
            energy: asNumber(point.energy),
            sleep_hours: asNumber(point.sleep_hours),
            readiness: asText(point.readiness),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
    : [];
  return {
    checkin_count: asInt(row.checkin_count) ?? 0,
    avg_energy: asNumber(row.avg_energy),
    avg_sleep_hours: asNumber(row.avg_sleep_hours),
    profile_sleep_hours: asNumber(row.profile_sleep_hours),
    stress_level: asText(row.stress_level),
    fatigue_level: asText(row.fatigue_level),
    trend,
  };
}

function normalizePlan(raw: unknown): ReportPlan | null {
  if (raw == null) return null;
  const row = asRecord(raw);
  if (!row) return null;
  return {
    has_plan: asBool(row.has_plan, false),
    generated_at: asText(row.generated_at),
    phase: asText(row.phase),
    phase_label: asText(row.phase_label),
    phase_label_es: asText(row.phase_label_es),
    key_lifts: asStringList(row.key_lifts),
    weekly_hard_sets: asInt(row.weekly_hard_sets),
  };
}

function normalizeInjuries(raw: unknown): ReportInjuries | null {
  if (raw == null) return null;
  const row = asRecord(raw);
  if (!row) return null;
  return {
    injuries: asStringList(row.injuries),
    injury_detail: asText(row.injury_detail) ?? "",
    avoid_exercises: asText(row.avoid_exercises) ?? "",
    chronic_conditions: asText(row.chronic_conditions) ?? "",
  };
}

function normalizeSessions(raw: unknown): ReportSession[] | null {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): ReportSession | null => {
      const row = asRecord(item);
      const date = asText(row?.date);
      if (!row || !date) return null;
      return {
        date,
        muscle_groups: asText(row.muscle_groups) ?? "",
        duration: asNumber(row.duration) ?? 0,
        intensity: asNumber(row.intensity) ?? 0,
        total_sets: asInt(row.total_sets) ?? 0,
        total_volume_kg: asNumber(row.total_volume_kg) ?? 0,
        session_kind: asText(row.session_kind) ?? "",
        notes: asText(row.notes) ?? "",
        log_id: asInt(row.log_id),
        coach_note: asText(row.coach_note),
        coach_noted_at: asText(row.coach_noted_at),
        coach_name: asText(row.coach_name),
      };
    })
    .filter((item): item is ReportSession => item !== null);
}

function normalizeLifts(raw: unknown): LiftTrend[] | null {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): LiftTrend | null => {
      const row = asRecord(item);
      const name = asText(row?.name);
      const last = asRecord(row?.last);
      const lastWeight = asNumber(last?.weight_kg);
      const lastReps = asNumber(last?.reps);
      const lastDate = asText(last?.date);
      if (!row || !name || lastWeight == null || lastReps == null || !lastDate) return null;
      const next = asRecord(row.next);
      const nextWeight = asNumber(next?.weight_kg);
      const nextReps = asNumber(next?.reps);
      const change = asText(next?.change);
      const points = Array.isArray(row.points)
        ? row.points
            .map((point) => {
              const rec = asRecord(point);
              const date = asText(rec?.date);
              const e1rm = asNumber(rec?.e1rm);
              if (!rec || !date || e1rm == null) return null;
              return { date, e1rm };
            })
            .filter((point): point is { date: string; e1rm: number } => point !== null)
        : [];
      return {
        key: asText(row.key) ?? name,
        name,
        sessions: asInt(row.sessions) ?? 0,
        last: {
          date: lastDate,
          weight_kg: lastWeight,
          reps: lastReps,
          e1rm: asNumber(last?.e1rm) ?? lastWeight,
        },
        change_pct: asNumber(row.change_pct),
        stalled: asBool(row.stalled, false),
        next:
          next && nextWeight != null && nextReps != null && (change === "load" || change === "reps")
            ? { weight_kg: nextWeight, reps: nextReps, change }
            : null,
        points,
      };
    })
    .filter((item): item is LiftTrend => item !== null);
}

function normalizeWeekly(raw: unknown): WeekRhythm[] | null {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): WeekRhythm | null => {
      const row = asRecord(item);
      const weekStart = asText(row?.week_start);
      if (!row || !weekStart) return null;
      return {
        week_start: weekStart,
        sessions: asInt(row.sessions) ?? 0,
        volume_kg: asNumber(row.volume_kg) ?? 0,
        minutes: asInt(row.minutes) ?? 0,
      };
    })
    .filter((item): item is WeekRhythm => item !== null);
}

function normalizeTemplates(raw: unknown): SessionTemplate[] | null {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): SessionTemplate | null => {
      const row = asRecord(item);
      const title = asText(row?.title);
      const date = asText(row?.date);
      if (!row || !title || !date) return null;
      const exercises = Array.isArray(row.exercises)
        ? row.exercises
            .map((ex) => {
              const rec = asRecord(ex);
              const name = asText(rec?.name);
              if (!rec || !name) return null;
              return {
                name,
                sets: asInt(rec.sets) ?? 3,
                reps:
                  asText(rec.reps) ??
                  (asNumber(rec.reps) != null ? String(rec.reps) : "8"),
                weight_kg: asNumber(rec.weight_kg),
                last_weight_kg: asNumber(rec.last_weight_kg) ?? 0,
                last_reps: asNumber(rec.last_reps) ?? 0,
              };
            })
            .filter((ex): ex is NonNullable<typeof ex> => ex !== null)
        : [];
      return { title, date, exercises };
    })
    .filter((item): item is SessionTemplate => item !== null);
}

function normalizeWeekTemplate(raw: unknown): WeekTemplateDay[] | null {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): WeekTemplateDay | null => {
      const row = asRecord(item);
      const day = asText(row?.day);
      if (!row || !day) return null;
      const exercises = Array.isArray(row.exercises)
        ? row.exercises
            .map((ex) => {
              const rec = asRecord(ex);
              const name = asText(rec?.name);
              if (!rec || !name) return null;
              return {
                name,
                sets: asInt(rec.sets),
                reps: asText(rec.reps) ?? (asNumber(rec.reps) != null ? String(rec.reps) : null),
                target_weight: asNumber(rec.target_weight),
                unit: asText(rec.unit),
              };
            })
            .filter((ex): ex is NonNullable<typeof ex> => ex !== null)
        : [];
      return {
        day,
        type: asText(row.type) ?? "Training",
        focus: asText(row.focus) ?? "",
        muscles: asText(row.muscles) ?? "",
        rest: asBool(row.rest, false),
        exercises,
      };
    })
    .filter((item): item is WeekTemplateDay => item !== null);
}

/** Coerce a live or partial report so the athlete screen never reads NaN or crashes. */
export function normalizeAthleteReport(raw: unknown): AthleteReport {
  const row = asRecord(raw) ?? {};
  return {
    status: STATUSES.includes(row.status as CoachStatus) ? (row.status as CoachStatus) : undefined,
    signals: normalizeSignals(row.signals),
    weekly: normalizeWeekly(row.weekly),
    lifts: normalizeLifts(row.lifts),
    session_templates: normalizeTemplates(row.session_templates),
    week_template: normalizeWeekTemplate(row.week_template),
    athlete_name: asText(row.athlete_name) ?? "",
    window_days: asInt(row.window_days) ?? 30,
    period_start: asText(row.period_start) ?? "",
    period_end: asText(row.period_end) ?? "",
    generated_at: asText(row.generated_at) ?? "",
    goal: asText(row.goal),
    adherence: normalizeAdherence(row.adherence),
    volume: normalizeVolume(row.volume),
    prs: normalizePrs(row.prs),
    readiness: normalizeReadiness(row.readiness),
    plan: normalizePlan(row.plan),
    injuries: normalizeInjuries(row.injuries),
    recent_sessions: normalizeSessions(row.recent_sessions),
    prescribed_vs_actual: normalizePrescribedVsActual(row.prescribed_vs_actual),
    upcoming_sessions: normalizeUpcoming(row.upcoming_sessions),
    consent: normalizeConsent(row.consent),
  };
}
