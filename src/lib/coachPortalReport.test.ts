import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyCoachNoteToReport,
  clampCoachNote,
  displayPvaAdherence,
  formatActualLoad,
  formatActualReps,
  formatPvaPlanLine,
  normalizePrescribedVsActual,
  reportHasCheckins,
  rosterHasCheckin,
  sessionLogId,
} from "./coachPortalReport";
import type { AthleteReport } from "./coachPortalTypes";

describe("normalizePrescribedVsActual", () => {
  it("returns null for missing or empty payloads", () => {
    assert.equal(normalizePrescribedVsActual(null), null);
    assert.equal(normalizePrescribedVsActual(undefined), null);
    assert.equal(normalizePrescribedVsActual({}), null);
    assert.equal(normalizePrescribedVsActual({ sessions: [] }), null);
  });

  it("normalizes current sessions and older field names", () => {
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
          coach_note: null,
          exercises: [
            {
              name: "RDL",
              prescribed_sets: 3,
              prescribed_reps: "6",
              prescribed_weight: 80,
              actual_sets: 3,
              actual_reps: 18,
              actual_set_reps: [6, 6, 6],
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
    assert.equal(next?.sessions[0]?.assignment_note, "Keep RDL honest.");
    assert.equal(next?.sessions[0]?.coach_note, null);
    assert.equal(next?.sessions[0]?.exercises[0]?.actual_weight, 82.5);
    assert.equal(next?.sessions[0]?.exercises[0]?.prescribed_unit, "kg");
    assert.deepEqual(next?.sessions[0]?.exercises[0]?.actual_set_reps, [6, 6, 6]);
  });

  it("keeps per-set weights and RIR when the backend sends them", () => {
    const next = normalizePrescribedVsActual({
      prescribed_sessions: 1,
      completed_sessions: 1,
      sessions: [
        {
          date: "2026-12-18",
          title: "Upper A",
          status: "completed",
          exercises: [
            {
              name: "Bench Press",
              prescribed_sets: 4,
              prescribed_reps: "8",
              prescribed_weight: 80,
              actual_sets: 4,
              actual_set_reps: [8, 8, 8, 8],
              actual_weight: 80,
              actual_set_weights: [80, 80, 80, 77.5],
              actual_set_rir: [2, 2, 1, 0],
              status: "hit",
            },
          ],
        },
      ],
    });
    const exercise = next?.sessions[0]?.exercises[0];
    assert.deepEqual(exercise?.actual_set_weights, [80, 80, 80, 77.5]);
    assert.deepEqual(exercise?.actual_set_rir, [2, 2, 1, 0]);
    assert.equal(
      formatActualLoad(exercise!, "kg", "en"),
      "4×8 @ 80/80/80/77.5 kg · RIR 2/2/1/0",
    );
  });
});

describe("actual reps formatting", () => {
  it("shows per-set reps instead of a summed total", () => {
    assert.equal(
      formatActualReps({
        actual_sets: 3,
        actual_reps: 23,
        actual_set_reps: [8, 8, 7],
        prescribed_reps: "8",
      }),
      "8/8/7",
    );
    assert.equal(
      formatActualLoad({
        actual_sets: 3,
        actual_reps: 23,
        actual_set_reps: [8, 8, 7],
        actual_weight: 60,
        prescribed_reps: "8",
      }),
      "3×8/8/7 @ 60 kg",
    );
  });

  it("keeps a single top weight when per-set loads are absent", () => {
    assert.equal(
      formatActualLoad({
        actual_sets: 3,
        actual_reps: 24,
        actual_weight: 80,
        prescribed_reps: "8",
      }),
      "3×8 @ 80 kg",
    );
  });

  it("falls back to average per set when only a summed total is present", () => {
    assert.equal(
      formatActualReps({
        actual_sets: 3,
        actual_reps: 23,
        prescribed_reps: "8",
      }),
      "7.7",
    );
    assert.equal(
      formatActualLoad({
        actual_sets: 3,
        actual_reps: 24,
        actual_weight: 60,
        prescribed_reps: "8",
      }),
      "3×8 @ 60 kg",
    );
  });
});

describe("adherence and readiness display", () => {
  it("marks a completed session partial when a prescribed lift fell short", () => {
    const pva = normalizePrescribedVsActual({
      adherence_pct: 100,
      prescribed_sessions: 1,
      completed_sessions: 1,
      partial_sessions: 0,
      sessions: [
        {
          date: "2026-12-29",
          title: "Torso A",
          status: "completed",
          log_id: 703,
          exercises: [
            {
              name: "Press de banca",
              prescribed_sets: 4,
              prescribed_reps: "8",
              prescribed_weight: 80,
              actual_sets: 4,
              actual_set_reps: [8, 8, 7, 6],
              actual_weight: 80,
              status: "under",
            },
          ],
        },
      ],
    });
    assert.ok(pva);
    assert.equal(pva?.sessions[0]?.status, "partial");
    assert.equal(pva?.completed_sessions, 0);
    assert.equal(pva?.partial_sessions, 1);
    assert.equal(displayPvaAdherence(pva!), 50);
    assert.equal(formatPvaPlanLine(pva!, "es"), "1 a medias de 1 planeado");
  });

  it("does not show 100% when the only prescribed session is partial", () => {
    const pva = normalizePrescribedVsActual({
      adherence_pct: 100,
      prescribed_sessions: 1,
      completed_sessions: 0,
      partial_sessions: 1,
      missed_sessions: 0,
      sessions: [
        {
          date: "2026-12-22",
          title: "Bench",
          status: "partial",
          exercises: [],
        },
      ],
    });
    assert.ok(pva);
    assert.equal(displayPvaAdherence(pva!), 50);
    assert.equal(formatPvaPlanLine(pva!, "es"), "1 a medias de 1 planeado");
    assert.equal(formatPvaPlanLine(pva!, "en"), "1 partly done of 1 planned");
  });

  it("treats zero check-ins as empty readiness", () => {
    assert.equal(reportHasCheckins({ checkin_count: 0 }), false);
    assert.equal(reportHasCheckins({ checkin_count: 2 }), true);
    assert.equal(rosterHasCheckin({ sleep_hours: 7, stress_level: "Moderate", last_checkin: null }), false);
    assert.equal(
      rosterHasCheckin({
        sleep_hours: 7,
        stress_level: "Moderate",
        last_checkin: {
          date: "2026-12-20",
          energy: 6,
          sleep_hours: 7,
          readiness: "ready",
        },
      }),
      true,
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
