import { injuryListLabel } from "./coachPortalConsent";
import { formatDay } from "./coachPortalDates";
import { nextSessionDate } from "./coachPortalPlan";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildWorkoutPayload, exercisesFromTemplate, weekFromTemplate } from "./coachPortalPlan";
import { byPriority, signalView, signalViews, statusCounts, statusOf } from "./coachSignals";
import type { LinkedAthlete } from "./coachPortalTypes";

const row = (id: number, status?: string) =>
  ({ athlete_id: id, name: String(id), status, signals: [] }) as unknown as LinkedAthlete;

describe("coach signals", () => {
  it("puts whoever needs the coach first on top", () => {
    const list = [row(1, "on_track"), row(2, "watch"), row(3, "attention"), row(4)];
    assert.deepEqual(byPriority(list).map((a) => a.athlete_id), [3, 2, 4, 1]);
    assert.deepEqual(statusCounts(list).map((c) => c.status), ["attention", "watch", "quiet", "on_track"]);
    assert.equal(statusOf(row(5, "something_new")), "quiet");
  });

  it("writes singular and plural in both languages, and skips unknown codes", () => {
    const note = (count: number) => ({ code: "needs_note", tone: "todo" as const, params: { count } });
    assert.equal(signalView(note(1), "es")?.text, "1 entreno espera tu nota");
    assert.equal(signalView(note(3), "en")?.text, "3 workouts are waiting for your note");
    assert.equal(signalView({ code: "future", tone: "good" }, "es"), null);
  });

  it("hides readiness and injury signals the athlete did not share", () => {
    const signals = [
      { code: "low_readiness", tone: "bad" as const, params: { energy: 3 } },
      { code: "injury", tone: "warn" as const, params: { injuries: ["Knee"] } },
      { code: "needs_note", tone: "todo" as const, params: { count: 1 } },
    ];
    const hidden = signalViews(signals, "es", "kg", { readiness: false, injuries: false });
    assert.deepEqual(hidden.map((view) => view.code), ["needs_note"]);
    const shown = signalViews(signals, "es", "kg", { readiness: true, injuries: true });
    assert.deepEqual(shown.map((view) => view.code), ["low_readiness", "injury", "needs_note"]);
  });
});

describe("missed workouts signal", () => {
  const text = (locale: "es" | "en", title?: string, count = 1, date?: string) =>
    signalView({ code: "missed_sessions", tone: "warn", params: { count, title, date } }, locale)?.text;

  // title, English, Spanish
  const cases: Array<[string | undefined, string, string]> = [
    ["Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    [undefined, "Missed a workout", "Faltó a un entreno"],
    ["  ", "Missed a workout", "Faltó a un entreno"],
    ["Missed Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    ["MISSED: Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    ["missed Missed Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    ["Missed the long run", "Missed the long run", "Faltó a long run"],
    ["Missed A Day", "Missed A Day", "Faltó a A Day"],
    ["Missed", "Missed a workout", "Faltó a un entreno"],
    ["Missed workout", "Missed a workout", "Faltó a un entreno"],
    ["Faltó a Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    ["FALTÓ Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    ["Falto\u0301 a Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    ["Falto a Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    ["Faltó al Torso A", "Missed Torso A", "Faltó al Torso A"],
    ["Faltó a un entreno", "Missed a workout", "Faltó a un entreno"],
    ["Missed Faltó a Leg Day", "Missed Leg Day", "Faltó a Leg Day"],
    // Other words that only share letters.
    ["Missedith Strength", "Missed Missedith Strength", "Faltó a Missedith Strength"],
    ["Missed-rep Squats", "Missed Missed-rep Squats", "Faltó a Missed-rep Squats"],
    ["Mission Legs", "Missed Mission Legs", "Faltó a Mission Legs"],
    ["Faltón Leg Day", "Missed Faltón Leg Day", "Faltó a Faltón Leg Day"],
  ];
  for (const [title, en, es] of cases) {
    it("says it once for " + JSON.stringify(title), () => {
      assert.equal(text("en", title), en);
      assert.equal(text("es", title), es);
    });
  }

  it("keeps the day, and says it once when there are several", () => {
    const date = "2026-12-28";
    const enDay = " (" + formatDay(date, "en") + ")";
    const esDay = " (" + formatDay(date, "es") + ")";
    assert.equal(text("en", "Missed Leg Day", 1, date), "Missed Leg Day" + enDay);
    assert.equal(text("es", "Faltó a Leg Day", 1, date), "Faltó a Leg Day" + esDay);
    for (const title of ["Leg Day", "Missed Leg Day", "Faltó a Leg Day"]) {
      assert.equal(text("en", title, 3, date), "Missed 3 workouts in 7 days, latest Leg Day" + enDay);
      assert.equal(text("es", title, 3, date), "Faltó a 3 entrenos en 7 días, el último Leg Day" + esDay);
    }
    assert.equal(text("en", "", 3, date), "Missed 3 workouts in 7 days");
    assert.equal(text("es", "Leg Day", 3), "Faltó a 3 entrenos en 7 días");
  });
});

describe("starting points", () => {
  it("repeats a workout with the next load and never sends the last one", () => {
    const rows = exercisesFromTemplate({
      title: "Torso",
      date: "2026-12-20",
      exercises: [{ name: "Press", sets: 3, reps: "8", weight_kg: 82.5, last_weight_kg: 80, last_reps: 8 }],
    });
    const payload = buildWorkoutPayload({ title: "Torso", focus: "", notes: "", scheduled_date: "2026-12-24", exercises: rows });
    assert.deepEqual(payload.workout.main, [{ name: "Press", sets: 3, reps: "8", target_weight_kg: 82.5 }]);
  });

  it("loads the current week in kilograms and keeps rest days", () => {
    const week = weekFromTemplate([
      {
        day: "Monday", type: "Training", focus: "Upper", muscles: "Chest", rest: false,
        exercises: [{ name: "Bench", sets: 4, reps: "6", target_weight: 135, unit: "lb" }],
      },
    ]);
    assert.equal(week[0].exercises?.[0].weight, "61.2");
    assert.equal(week[1].type, "Rest");
  });
});

describe("portal details", () => {
  it("translates the app's injury chips and keeps free text", () => {
    assert.equal(injuryListLabel(["Knee", "Fascitis"], "es"), "Rodilla, Fascitis");
    assert.equal(injuryListLabel(["Knee"], "en"), "Knee");
  });
  it("suggests tomorrow once the athlete trained today", () => {
    const now = new Date(2026, 11, 31, 9);
    assert.equal(nextSessionDate({ recent_sessions: [{ date: "2026-12-31" }] }, now), "2027-01-01");
    assert.equal(nextSessionDate({ recent_sessions: [{ date: "2026-12-30" }] }, now), "2026-12-31");
    assert.equal(nextSessionDate(null, now), "2026-12-31");
  });
});
