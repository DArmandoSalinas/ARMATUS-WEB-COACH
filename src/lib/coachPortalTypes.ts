export type ReportWindow = 7 | 30 | 90;

export type CoachConsent = {
  logs: boolean;
  readiness: boolean;
  plan: boolean;
  injuries: boolean;
};

export type LastWorkout = {
  date: string;
  muscle_groups: string;
  duration: number;
  total_volume_kg: number;
};

export type ReadinessSnapshot = {
  sleep_hours: number | null;
  stress_level: string | null;
  last_checkin: {
    date: string;
    energy: number | null;
    sleep_hours: number | null;
    readiness: string | null;
  } | null;
};

export type CoachStatus = "attention" | "watch" | "quiet" | "on_track";

export type CoachSignal = {
  code: string;
  tone: "bad" | "warn" | "todo" | "good";
  params?: Record<string, unknown>;
};

export type WeekRhythm = {
  week_start: string;
  sessions: number;
  volume_kg: number;
  minutes: number;
};

export type LiftTrend = {
  key: string;
  name: string;
  sessions: number;
  last: { date: string; weight_kg: number; reps: number; e1rm: number };
  change_pct: number | null;
  stalled: boolean;
  next: { weight_kg: number; reps: number; change: "load" | "reps" } | null;
  points: Array<{ date: string; e1rm: number }>;
};

/** A session the athlete already did, with the next load filled in. */
export type SessionTemplate = {
  title: string;
  date: string;
  exercises: Array<{
    name: string;
    sets: number;
    reps: string;
    weight_kg: number | null;
    last_weight_kg: number;
    last_reps: number;
  }>;
};

export type WeekTemplateDay = {
  day: string;
  type: string;
  focus: string;
  muscles: string;
  rest: boolean;
  exercises: Array<{
    name: string;
    sets?: number | null;
    reps?: string | null;
    target_weight?: number | null;
    unit?: string | null;
  }>;
};

export type LinkedAthlete = {
  /** Unit the athlete trains in; null until their app reports it. */
  weight_unit?: string | null;
  status?: CoachStatus;
  signals?: CoachSignal[];
  /** Days trained in the last week, as YYYY-MM-DD. */
  trained_days?: string[] | null;
  planned_per_week?: number | null;
  /** Days that already have a workout scheduled, as YYYY-MM-DD. Older servers omit it. */
  upcoming_dates?: string[];
  athlete_id: number;
  name: string | null;
  goal: string | null;
  adherence_7d_pct: number | null;
  sessions_7d: number | null;
  last_workout: LastWorkout | null;
  readiness: ReadinessSnapshot | null;
  injury_flag: boolean | null;
  injuries: string[] | null;
  consent: CoachConsent;
  linked_at: string | null;
};

export type CoachMe = {
  user_id: number;
  email: string;
  name?: string | null;
  name_editable?: boolean;
  weight_unit?: string | null;
  account_kind: string;
};

export type AuthTokenResponse = {
  access_token: string;
  token_type: string;
};

export type LinkAthleteResponse = {
  linked: boolean;
  athlete_id: number;
  athlete: LinkedAthlete;
};

export type AthletesResponse = {
  athletes: LinkedAthlete[];
};

export type ReportAdherence = {
  rate_pct: number | null;
  sessions_completed: number | null;
  expected_sessions: number | null;
  active_days: number | null;
  current_streak: number | null;
  /** Weeks in a row with training. */
  week_streak?: number | null;
  planned_sessions_per_week: number;
};

export type ReportVolume = {
  total_volume_kg: number;
  total_sets: number;
  total_minutes: number;
  sessions: number;
  trend: "up" | "down" | "flat" | string;
  first_half_volume_kg: number;
  second_half_volume_kg: number;
};

export type ReportPr = {
  exercise: string;
  value: number;
  unit: string;
  date: string;
  notes: string;
};

export type ReportReadiness = {
  checkin_count: number;
  avg_energy: number | null;
  avg_sleep_hours: number | null;
  profile_sleep_hours: number | null;
  stress_level: string | null;
  fatigue_level: string | null;
  trend: Array<{
    date: string;
    energy: number | null;
    sleep_hours: number | null;
    readiness: string | null;
  }>;
};

export type ReportPlan = {
  has_plan: boolean;
  generated_at: string | null;
  phase: string | null;
  phase_label?: string | null;
  phase_label_es?: string | null;
  key_lifts: string[];
  weekly_hard_sets: number | null;
};

export type ReportInjuries = {
  injuries: string[];
  injury_detail: string;
  avoid_exercises: string;
  chronic_conditions: string;
};

export type ReportSession = {
  date: string;
  muscle_groups: string;
  duration: number;
  intensity: number;
  total_sets: number;
  total_volume_kg: number;
  session_kind: string;
  notes: string;
  log_id?: number | null;
  coach_note?: string | null;
  coach_noted_at?: string | null;
  coach_name?: string | null;
};

export type PvaExerciseStatus =
  | "hit"
  | "exceeded"
  | "under"
  | "skipped"
  | "pending"
  | "unplanned";
export type PvaSessionStatus =
  | "completed"
  | "partial"
  | "missed"
  | "pending"
  | "unplanned";

export type PvaExercise = {
  name: string;
  prescribed_sets: number | null;
  prescribed_reps: string | null;
  prescribed_weight: number | null;
  prescribed_set_weights?: number[] | null;
  prescribed_unit: string | null;
  actual_sets: number | null;
  actual_reps: number | null;
  actual_set_reps?: number[] | null;
  actual_weight: number | null;
  actual_set_weights?: number[] | null;
  actual_rir?: number | null;
  actual_set_rir?: number[] | null;
  status: PvaExerciseStatus | string;
};

export type PvaSession = {
  date: string;
  title: string;
  source: string | null;
  status: PvaSessionStatus | string;
  log_id: number | null;
  /** The planned day was trained on this other day of the week. */
  done_on?: string | null;
  assignment_note?: string | null;
  coach_note: string | null;
  coach_noted_at: string | null;
  coach_name: string | null;
  exercises: PvaExercise[];
};

export type PrescribedVsActual = {
  adherence_pct: number | null;
  prescribed_sessions: number;
  completed_sessions: number;
  partial_sessions: number;
  missed_sessions: number;
  pending_sessions?: number;
  sessions: PvaSession[];
};

export type UpcomingSession = {
  assignment_id: number;
  date: string;
  title: string;
  focus?: string;
  notes?: string;
  exercise_count?: number;
};

export type CoachNoteResponse = {
  log_id: number;
  coach_note: string | null;
  coach_noted_at: string | null;
  coach_name: string | null;
};

export type AthleteReport = {
  status?: CoachStatus;
  signals?: CoachSignal[];
  weekly?: WeekRhythm[] | null;
  lifts?: LiftTrend[] | null;
  session_templates?: SessionTemplate[] | null;
  week_template?: WeekTemplateDay[] | null;
  athlete_name: string;
  window_days: number;
  period_start: string;
  period_end: string;
  generated_at: string;
  goal: string | null;
  adherence: ReportAdherence | null;
  volume: ReportVolume | null;
  prs: ReportPr[] | null;
  readiness: ReportReadiness | null;
  plan: ReportPlan | null;
  injuries: ReportInjuries | null;
  recent_sessions: ReportSession[] | null;
  prescribed_vs_actual?: PrescribedVsActual | Record<string, unknown> | null;
  upcoming_sessions?: UpcomingSession[] | null;
  consent: CoachConsent;
};

export type ReportShare = {
  url: string;
  period_days: number;
  expires_at: string;
};

export type WorkoutExerciseDraft = {
  name: string;
  sets: number;
  reps: string;
  /** Optional target load in the unit on screen, as typed. */
  weight?: string;
  /** What the athlete did last time, shown beside the row. Never sent. */
  last?: { weight_kg: number; reps: number };
};

export type AssignWorkoutPayload = {
  kind: "workout";
  title: string;
  focus: string;
  notes: string;
  scheduled_date: string;
  workout: {
    title: string;
    main: Array<{
      name: string;
      sets: number;
      reps: string;
      target_weight_kg?: number;
    }>;
  };
};

export type AssignWeeklyPlanPayload = {
  kind: "weekly_plan";
  notes: string;
  plan_text: string;
};

export type AssignPlanPayload = AssignWorkoutPayload | AssignWeeklyPlanPayload;

export type AssignPlanResponse = {
  /** The athlete had already trained this workout that day. */
  already_done?: boolean;
  kind: "workout" | "weekly_plan";
  assignment_id: number;
  weekly_plan_id?: number;
  scheduled_date?: string;
  title?: string;
  notes: string;
};

/** One athlete's workout inside a batch: the same body as assign-plan, plus who it is for. */
export type AssignBatchItem = AssignWorkoutPayload & { athlete_id: number };

export type AssignBatchResult = {
  athlete_id: number;
  /** "unconfirmed": the server answered, but said nothing clear about this athlete. */
  state: "sent" | "done" | "failed" | "unconfirmed";
};

export type AssignmentPatch = {
  scheduled_date?: string;
  title?: string;
  notes?: string;
};

export type UnlinkResponse = {
  unlinked: boolean;
  athlete_id: number;
};

export type Weekday =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type WeekDayDraft = {
  day: Weekday;
  type: "Training" | "Rest" | "Active Recovery";
  focus: string;
  muscles: string;
  exercises?: WorkoutExerciseDraft[];
};
