import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AthleteReportPanel } from "./AthleteReportPanel";
import { AthleteRoster } from "./AthleteRoster";
import { CoachNoteComposer } from "./CoachNoteComposer";
import type { AthleteReport, LinkedAthlete } from "@/lib/coachPortalTypes";

const report: AthleteReport = {
  athlete_name: "Luis",
  window_days: 30,
  period_start: "2026-11-21",
  period_end: "2026-12-20",
  generated_at: "2026-12-20T12:00:00Z",
  goal: "Hypertrophy",
  adherence: {
    rate_pct: 75,
    sessions_completed: 9,
    expected_sessions: 12,
    active_days: 9,
    current_streak: 2,
    planned_sessions_per_week: 3,
  },
  volume: {
    total_volume_kg: 12000,
    total_sets: 80,
    total_minutes: 420,
    sessions: 9,
    trend: "up",
    first_half_volume_kg: 5000,
    second_half_volume_kg: 7000,
  },
  prs: [],
  readiness: {
    checkin_count: 4,
    avg_energy: 7,
    avg_sleep_hours: 7.5,
    profile_sleep_hours: 7,
    stress_level: "low",
    fatigue_level: null,
    trend: [],
  },
  plan: {
    has_plan: true,
    generated_at: "2026-12-01T00:00:00Z",
    phase: "hypertrophy_accumulation",
    key_lifts: ["RDL"],
    weekly_hard_sets: 16,
  },
  injuries: {
    injuries: [],
    injury_detail: "",
    avoid_exercises: "",
    chronic_conditions: "",
  },
  recent_sessions: [
    {
      date: "2026-12-18",
      muscle_groups: "Posterior",
      duration: 55,
      intensity: 8,
      total_sets: 14,
      total_volume_kg: 4100,
      session_kind: "strength",
      notes: "",
      log_id: 91,
    },
  ],
  prescribed_vs_actual: {
    adherence_pct: 66.7,
    prescribed_sessions: 3,
    completed_sessions: 1,
    partial_sessions: 1,
    missed_sessions: 1,
    sessions: [
      {
        date: "2026-12-18",
        title: "Hinge day",
        source: "coach",
        status: "partial",
        log_id: 91,
        coach_note: "Keep the bar close.",
        coach_noted_at: "2026-12-19T10:00:00Z",
        exercises: [
          {
            name: "RDL",
            prescribed_sets: 3,
            prescribed_reps: "6",
            prescribed_weight: 80,
            prescribed_unit: "kg",
            actual_sets: 3,
            actual_reps: 16,
            actual_weight: 80,
            status: "under",
          },
          {
            name: "Hip thrust",
            prescribed_sets: 3,
            prescribed_reps: "8",
            prescribed_weight: 90,
            prescribed_unit: "kg",
            actual_sets: 4,
            actual_reps: 32,
            actual_weight: 95,
            status: "exceeded",
          },
        ],
      },
    ],
  },
  consent: { logs: true, readiness: true, plan: true, injuries: true },
};

describe("AthleteReportPanel rendering", () => {
  it("renders prescribed vs actual, human phase labels, and the note composer", () => {
    const html = renderToStaticMarkup(
      createElement(AthleteReportPanel, {
        report,
        days: 30,
        loading: false,
        onDays: () => undefined,
        onSaveNote: async () => ({
          log_id: 91,
          coach_note: "Keep the bar close.",
          coach_noted_at: "2026-12-19T10:00:00Z",
          coach_name: "Diego",
        }),
      }),
    );
    assert.match(html, /Prescrito vs\. real/);
    assert.match(html, /66.7%/);
    assert.match(html, /Hinge day/);
    assert.match(html, /RDL/);
    assert.match(html, /Por debajo/);
    assert.match(html, /Superado/);
    assert.match(html, /Acumulación de hipertrofia/);
    assert.doesNotMatch(html, /hypertrophy_accumulation/);
    assert.match(html, /Nota del coach/);
    assert.match(html, /Keep the bar close/);
  });

  it("stays quiet when prescribed_vs_actual is missing", () => {
    const html = renderToStaticMarkup(
      createElement(AthleteReportPanel, {
        report: { ...report, prescribed_vs_actual: null, plan: { ...report.plan!, phase: "hypertrophy_accumulation" } },
        days: 30,
        loading: false,
        onDays: () => undefined,
      }),
    );
    assert.doesNotMatch(html, /Prescrito vs\. real/);
    assert.match(html, /Acumulación de hipertrofia/);
  });
});

describe("CoachNoteComposer", () => {
  it("renders save controls for a logged session", () => {
    const html = renderToStaticMarkup(
      createElement(CoachNoteComposer, {
        logId: 91,
        note: null,
        onSave: async () => ({
          log_id: 91,
          coach_note: "Nice session",
          coach_noted_at: "2026-12-20T12:00:00Z",
          coach_name: "Diego",
        }),
      }),
    );
    assert.match(html, /Nota del coach/);
    assert.match(html, /Guardar nota/);
    assert.match(html, /maxLength="1000"|maxlength="1000"/);
  });
});

describe("AthleteRoster attention", () => {
  it("shows a check-in badge when the athlete has no sessions in 7d", () => {
    const athletes: LinkedAthlete[] = [
      {
        athlete_id: 44,
        name: "Luis",
        goal: "Hypertrophy",
        adherence_7d_pct: 0,
        sessions_7d: 0,
        last_workout: null,
        readiness: null,
        injury_flag: false,
        injuries: [],
        consent: { logs: true, readiness: true, plan: true, injuries: true },
        linked_at: null,
      },
    ];
    const html = renderToStaticMarkup(createElement(AthleteRoster, { athletes }));
    assert.match(html, /Requiere seguimiento/);
    assert.match(html, /Sin sesiones en 7d/);
  });
});
