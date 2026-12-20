import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyCoachNoteToReport,
  athleteAttention,
  clampCoachNote,
  normalizePrescribedVsActual,
  sessionLogId,
} from "./coachPortalReport";
import type { AthleteReport, LinkedAthlete } from "./coachPortalTypes";

const athlete = (overrides: Partial<LinkedAthlete> = {}): LinkedAthlete => ({
  athlete_id: 44,
  name: "Luis",
  goal: "Hypertrophy",
  adherence_7d_pct: 80,
  sessions_7d: 3,
  last_workout: null,
  readiness: null,
  injury_flag: false,
  injuries: [],
  consent: { logs: true, readiness: true, plan: true, injuries: true },
  linked_at: null,
  ...overrides,
});

describe("normalizePrescribedVsActual", () => {
  it("returns null for missing or empty payloads", () => {
    assert.equal(normalizePrescribedVsActual(null), null);
    assert.equal(normalizePrescribedVsActual(undefined), null);
    assert.equal(normalizePrescribedVsActual({}), null);
    assert.equal(normalizePrescribedVsActual({ sessions: [] }), null);
  });

  it("normalizes v1.2 sessions and older field names", () => {
    const next = normalizePrescribedVsActual({
      adherence_pct: 66.7,
      prescribed_sessions: 3,
      completed_sessions: 1,
      missed_sessions: 1,
      sessions: [
        {
          date: "2026-12-18",
          session_title: "Hinge day",
          source: "coach",
          status: "partial",
          log_id: 91,
          coach_notes: "Keep RDL honest.",
          exercises: [
            {
              name: "RDL",
              prescribed_sets: 3,
              prescribed_reps: "6",
              prescribed_weight: 80,
              actual_sets: 3,
              actual_reps: 18,
              actual_top_weight: 82.5,
              status: "hit",
            },
          ],
        },
      ],
    });
    assert.ok(next);
    assert.equal(next?.partial_sessions, 1);
    assert.equal(next?.sessions[0]?.title, "Hinge day");
    assert.equal(next?.sessions[0]?.coach_note, "Keep RDL honest.");
    assert.equal(next?.sessions[0]?.exercises[0]?.actual_weight, 82.5);
    assert.equal(next?.sessions[0]?.exercises[0]?.prescribed_unit, "kg");
  });
});

describe("athleteAttention", () => {
  it("flags inactivity and low adherence", () => {
    assert.deepEqual(athleteAttention(athlete({ sessions_7d: 0 })), {
      kind: "inactive",
    });
    assert.deepEqual(athleteAttention(athlete({ adherence_7d_pct: 40 })), {
      kind: "low_adherence",
    });
    assert.equal(athleteAttention(athlete()), null);
    assert.equal(
      athleteAttention(athlete({ sessions_7d: 0, consent: { logs: false, readiness: true, plan: true, injuries: true } })),
      null,
    );
  });
});

describe("coach notes", () => {
  it("clamps notes to 1000 characters and patches local report state", () => {
    assert.equal(clampCoachNote("a".repeat(1005)).length, 1000);
    const report = {
      recent_sessions: [
        {
          date: "2026-12-18",
          muscle_groups: "Posterior",
          duration: 50,
          intensity: 7,
          total_sets: 12,
          total_volume_kg: 3200,
          session_kind: "strength",
          notes: "",
        },
      ],
      prescribed_vs_actual: {
        adherence_pct: 50,
        prescribed_sessions: 2,
        completed_sessions: 1,
        missed_sessions: 1,
        sessions: [
          {
            date: "2026-12-18",
            title: "Hinge day",
            status: "completed",
            log_id: 91,
            exercises: [],
          },
        ],
      },
    } as unknown as AthleteReport;

    const pva = normalizePrescribedVsActual(report.prescribed_vs_actual);
    assert.equal(sessionLogId(report.recent_sessions![0], pva), 91);

    const patched = applyCoachNoteToReport(report, {
      log_id: 91,
      coach_note: "Add a pause at the floor.",
      coach_noted_at: "2026-12-20T12:00:00Z",
      coach_name: "Diego",
    });
    const patchedPva = normalizePrescribedVsActual(patched.prescribed_vs_actual);
    assert.equal(patched.recent_sessions?.[0]?.coach_note, "Add a pause at the floor.");
    assert.equal(patchedPva?.sessions[0]?.coach_note, "Add a pause at the floor.");
    assert.equal(patchedPva?.sessions[0]?.coach_name, "Diego");
  });
});
