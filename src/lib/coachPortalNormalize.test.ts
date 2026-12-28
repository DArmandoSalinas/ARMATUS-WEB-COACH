import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  normalizeAthleteReport,
  normalizeAthletesResponse,
  normalizeLinkedAthlete,
} from "./coachPortalNormalize";
import { normalizePrescribedVsActual } from "./coachPortalReport";

describe("normalizeAthleteReport", () => {
  it("fills missing plan lifts and drops non-finite volume", () => {
    const report = normalizeAthleteReport({
      athlete_name: "Luis",
      window_days: 30,
      adherence: { sessions_completed: Infinity, planned_sessions_per_week: 3 },
      volume: { total_volume_kg: NaN, total_sets: undefined, trend: "up" },
      plan: { has_plan: true, phase: null },
      lifts: [{ key: "rdl", name: "RDL", last: null, points: null }],
      weekly: [{ week_start: "2026-12-15", sessions: NaN }],
      consent: { logs: true, readiness: true, plan: true, injuries: true },
    });
    assert.deepEqual(report.plan?.key_lifts, []);
    assert.equal(report.volume?.total_volume_kg, 0);
    assert.equal(report.volume?.total_sets, 0);
    assert.equal(report.adherence?.sessions_completed, null);
    assert.deepEqual(report.lifts, []);
    assert.equal(report.weekly?.[0]?.sessions, 0);
  });

  it("keeps decimal logged reps instead of rounding them", () => {
    const pva = normalizePrescribedVsActual({
      prescribed_sessions: 1,
      completed_sessions: 1,
      sessions: [
        {
          date: "2026-12-18",
          title: "Upper",
          status: "completed",
          exercises: [
            {
              name: "Bench",
              prescribed_sets: 3,
              prescribed_reps: 8.5,
              actual_sets: 3,
              actual_reps: 8.5,
              actual_set_reps: [8.5, 8, 7.5],
              actual_weight: 80.25,
              status: "hit",
            },
          ],
        },
      ],
    });
    const exercise = pva?.sessions[0]?.exercises[0];
    assert.equal(exercise?.prescribed_reps, "8.5");
    assert.equal(exercise?.actual_reps, 8.5);
    assert.deepEqual(exercise?.actual_set_reps, [8.5, 8, 7.5]);
    assert.equal(exercise?.actual_weight, 80.25);
  });
});

describe("normalizeAthletesResponse", () => {
  it("drops rows without a usable athlete id and fills consent", () => {
    const list = normalizeAthletesResponse({
      athletes: [
        { name: "No id" },
        { athlete_id: 44, name: "Luis", consent: { logs: false } },
      ],
    });
    assert.equal(list.athletes.length, 1);
    assert.equal(list.athletes[0]?.athlete_id, 44);
    assert.equal(list.athletes[0]?.consent.logs, false);
    assert.equal(list.athletes[0]?.consent.plan, true);
    assert.equal(normalizeLinkedAthlete({ athlete_id: 0 }), null);
  });
});
