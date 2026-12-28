import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildWeeklyPlanPayload, buildWorkoutPayload, convertDrafts, emptyWeekDraft, exercisesFromTemplate, weekFromTemplate } from "./coachPortalPlan";
import { formatActualLoad, formatLoad } from "./coachPortalReport";
import { signalView } from "./coachSignals";
import { loadLabel, nextToUnit, recordLabel, sharedUnit, toUnit, volumeLabel } from "./weightUnit";

describe("coach portal in pounds", () => {
  it("reads stored kilograms as the plates that were on the bar", () => {
    for (const [kg, lb] of [[61.2, 135], [61.23, 135], [102.1, 225], [9.1, 20], [10.2, 22.5], [5.4, 12]]) {
      assert.equal(toUnit(kg, "lb"), lb);
    }
    assert.equal(toUnit(50, "lb"), 110.2);
    assert.equal(toUnit(0.1 + 0.2, "kg"), 0.3);
  });

  it("suggests the next load in 2.5 lb steps, always above the last one", () => {
    assert.equal(nextToUnit(9.5, 9.07, "lb"), 22.5);
    assert.equal(nextToUnit(63.5, 61.23, "lb"), 140);
    assert.equal(nextToUnit(61.23, 61.23, "lb"), 135);
    assert.equal(nextToUnit(63.5, 61.2, "kg"), 63.5);
  });

  it("labels loads, volume and records in one unit, per language", () => {
    assert.equal(loadLabel(61.2, "lb", "es"), "135 lb");
    assert.equal(volumeLabel(4100, "lb", "en"), "9,039 lb");
    assert.equal(volumeLabel(4100, "kg", "en"), "4,100 kg");
    assert.equal(volumeLabel(Number.NaN, "kg", "en"), "—");
    assert.equal(loadLabel(Number.POSITIVE_INFINITY, "kg", "en"), "— kg");
    assert.equal(recordLabel(225, "lb", "kg", "en"), "102.1 kg");
    assert.equal(recordLabel(12, "reps", "lb", "en"), "12 reps");
    const pr = { code: "new_prs", tone: "good" as const, params: { count: 1, exercise: "Sentadilla", value: 102.1, unit: "kg" } };
    assert.match(signalView(pr, "es", "lb")?.text ?? "", /\(225 lb\)/);
  });

  it("compares the plan and what they did in the same unit", () => {
    assert.equal(formatLoad(3, "8", 61.23, "lb", "en"), "3×8 @ 135 lb");
    const done = { actual_sets: 3, actual_reps: 24, actual_set_reps: [8, 8, 8], actual_weight: 61.2, prescribed_reps: "8" };
    assert.equal(formatActualLoad(done, "lb", "en"), "3×8 @ 135 lb");
  });

  it("sends typed pounds without losing them", () => {
    const row = { name: "Bench", sets: 3, reps: "8", weight: "135" };
    const one = buildWorkoutPayload({ title: "", notes: "", scheduled_date: "2026-12-24", exercises: [row], unit: "lb" });
    assert.equal(one.workout.main[0].target_weight_kg, 61.23);
    assert.equal(one.title, "Bench");
    const week = buildWeeklyPlanPayload({
      notes: "",
      unit: "lb",
      days: emptyWeekDraft().map((day) => (day.type === "Rest" ? day : { ...day, exercises: [row] })),
    });
    assert.match(week.plan_text, /"target_weight": 135,\s*"unit": "lb"/);
  });

  it("rewrites typed loads when the coach switches units", () => {
    const pounds = [{ name: "Bench", sets: 3, reps: "8", weight: "135" }, { name: "Dip", sets: 3, reps: "8", weight: "" }];
    const kilos = convertDrafts(pounds, "lb", "kg");
    assert.deepEqual(kilos.map((r) => r.weight), ["61.2", ""]);
    assert.deepEqual(convertDrafts(kilos, "kg", "lb").map((r) => r.weight), ["135", ""]);
  });

  it("fills templates in the coach's unit", () => {
    const session = {
      title: "Push",
      date: "2026-12-20",
      exercises: [{ name: "Bench", sets: 3, reps: "8", weight_kg: 63.5, last_weight_kg: 61.2, last_reps: 8 }],
    };
    assert.equal(exercisesFromTemplate(session, "lb")[0].weight, "140");
    const days = [{ day: "Monday", type: "Training", focus: "Push", muscles: "", rest: false, exercises: [{ name: "Bench", target_weight: 135, unit: "lb" }] }];
    assert.equal(weekFromTemplate(days, "lb")[0].exercises?.[0].weight, "135");
    assert.equal(weekFromTemplate(days, "kg")[0].exercises?.[0].weight, "61.2");
  });

  it("opens in the unit every athlete shares", () => {
    assert.equal(sharedUnit([{ weight_unit: "lb" }, { weight_unit: null }]), "lb");
    assert.equal(sharedUnit([{ weight_unit: "lb" }, { weight_unit: "kg" }]), null);
    assert.equal(sharedUnit([]), null);
  });
});
