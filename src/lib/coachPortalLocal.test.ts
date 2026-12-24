import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatDay, formatStamp } from "./coachPortalDates";
import {
  blankTrainingDays,
  buildWeeklyPlanText,
  buildWorkoutPayload,
  clientDateQuery,
  emptyWeekDraft,
  parseTargetWeight,
  weeklyPlanReady,
} from "./coachPortalPlan";
import {
  normalizePrescribedVsActual,
  normalizeUpcoming,
  sessionSourceCopyKey,
  sessionStatusCopyKey,
  sessionTitleCopyKey,
} from "./coachPortalReport";

describe("local day", () => {
  it("sends the coach's own date late at night, not the UTC one", () => {
    const night = new Date(2026, 11, 23, 23, 30);
    const query = new URLSearchParams(clientDateQuery(night));
    assert.equal(query.get("client_date"), "2026-12-23");
    assert.equal(query.get("tz_offset_minutes"), String(night.getTimezoneOffset()));
  });

  it("labels calendar days without shifting them", () => {
    const now = new Date(2026, 11, 23, 23, 30);
    assert.equal(formatDay("2026-12-23", "es", now), "Hoy");
    assert.equal(formatDay("2026-12-24", "es", now), "Mañana");
    assert.equal(formatDay("2026-12-24", "en", now), "Tomorrow");
    assert.match(formatDay("2026-12-20", "en", now), /Sun, Dec 20/);
  });

  it("reads zone-less server stamps as UTC", () => {
    assert.equal(
      formatStamp("2026-12-20T18:00:00", "en"),
      formatStamp("2026-12-20T18:00:00Z", "en"),
    );
  });
});

describe("session labels", () => {
  it("never leaks raw API words", () => {
    assert.equal(sessionSourceCopyKey("unplanned"), null);
    assert.equal(sessionSourceCopyKey("coach"), "sourceCoach");
    assert.equal(sessionTitleCopyKey("Unplanned session"), "titleUnplanned");
    assert.equal(sessionTitleCopyKey("Torso A"), null);
  });

  it("keeps an open session pending, never completed or missed", () => {
    const pva = normalizePrescribedVsActual({
      sessions: [
        { date: "2026-12-24", title: "A", status: "pending", exercises: [{ name: "Squat", status: "pending" }] },
      ],
      pending_sessions: 1,
    });
    assert.equal(pva?.sessions[0]?.status, "pending");
    assert.equal(pva?.sessions[0]?.exercises[0]?.status, "pending");
    assert.equal(pva?.missed_sessions, 0);
    assert.equal(sessionStatusCopyKey("pending"), "sessionPending");
  });

  it("orders upcoming sessions by date", () => {
    const rows = normalizeUpcoming([
      { assignment_id: 2, date: "2026-12-26", title: "B" },
      { assignment_id: 1, date: "2026-12-24", title: "A" },
      null,
    ]);
    assert.deepEqual(rows.map((r) => r.title), ["A", "B"]);
  });
});

describe("assignments", () => {
  it("accepts comma or dot decimals for target load", () => {
    assert.equal(parseTargetWeight("62,5"), 62.5);
    assert.equal(parseTargetWeight("62.5"), 62.5);
    assert.equal(parseTargetWeight(""), null);
    assert.equal(parseTargetWeight("0"), null);
    const payload = buildWorkoutPayload({
      title: "A", focus: "", notes: "", scheduled_date: "2026-12-24",
      exercises: [{ name: "Squat", sets: 3, reps: "5", weight: "100" }, { name: " ", sets: 3, reps: "5" }],
    });
    assert.deepEqual(payload.workout.main, [
      { name: "Squat", sets: 3, reps: "5", target_weight_kg: 100 },
    ]);
  });

  it("blocks blank training days and embeds exercises", () => {
    const days = emptyWeekDraft();
    assert.deepEqual(blankTrainingDays(days), ["Monday", "Tuesday", "Thursday", "Friday"]);
    assert.equal(weeklyPlanReady(days), false);
    const filled = days.map((d) =>
      d.type === "Training"
        ? { ...d, exercises: [{ name: "Sentadilla", sets: 4, reps: "6", weight: "80" }] }
        : d,
    );
    assert.equal(weeklyPlanReady(filled), true);
    const text = buildWeeklyPlanText({ notes: "", days: filled, locale: "es" });
    assert.match(text, /^## Plan semanal de tu coach/);
    assert.doesNotMatch(text, /# Week/);
    assert.match(text, /"target_weight": 80/);
    assert.match(text, /"focus": "Entrenamiento"/);
  });
});
