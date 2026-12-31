import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesFilter, matchesSearch, rosterAction } from "./coachRoster";
import { copySource, fewerSets, latestSessions, lighterLoads, noWeightNote, plannedStarts, repGap, scheduledOn, setCells, suggestLoad } from "./coachStarts";
import { parseSaved } from "./savedWorkouts";
import type { AthleteReport, CoachSignal, LinkedAthlete, PvaExercise } from "./coachPortalTypes";

const athlete = (name: string, signals: CoachSignal[] = [], plan = true) =>
  ({
    athlete_id: 9,
    name,
    status: "attention",
    signals,
    consent: { logs: true, readiness: true, plan, injuries: true },
  }) as unknown as LinkedAthlete;

const missed: CoachSignal = { code: "missed_sessions", tone: "warn", params: { count: 1 } };

const lift = (over: Partial<PvaExercise>): PvaExercise => ({
  name: "Bench",
  prescribed_sets: 4,
  prescribed_reps: "6",
  prescribed_weight: 60,
  prescribed_unit: "kg",
  actual_sets: 4,
  actual_reps: 23,
  actual_set_reps: [6, 6, 6, 5],
  actual_weight: 60,
  status: "under",
  ...over,
});

describe("roster search, filters and action", () => {
  it("finds names without typing accents, in any word order", () => {
    assert.ok(matchesSearch(athlete("Sofía Herrera"), "herrera sofia"));
    assert.ok(matchesSearch(athlete("Sofía Herrera"), "  "));
    assert.ok(!matchesSearch(athlete("Sofía Herrera"), "pablo"));
  });

  it("filters missed workouts from the signal, not from the status", () => {
    assert.ok(matchesFilter(athlete("A", [{ code: "low_readiness", tone: "bad" }, missed]), "missed"));
    assert.ok(!matchesFilter(athlete("A", [{ code: "inactive", tone: "bad" }]), "missed"));
  });

  it("offers assigning only when the athlete allows it", () => {
    assert.equal(rosterAction(athlete("A", [missed])).href, "/coach/9?tab=assign&start=missed");
    assert.equal(rosterAction(athlete("A", [missed], false)).href, "/coach/9");
  });
});

describe("set by set", () => {
  it("says one rep short and marks only that set", () => {
    assert.equal(repGap(lift({})), -1);
    assert.deepEqual(setCells(lift({})).map((cell) => cell.tone), ["hit", "hit", "hit", "under"]);
  });

  it("does not call it reps when a set is missing or the load changed", () => {
    assert.equal(repGap(lift({ actual_sets: 2, actual_set_reps: [6, 6] })), null);
    assert.equal(setCells(lift({ actual_set_reps: [6, 6] })).at(-1)?.reps, null);
    assert.equal(repGap(lift({ actual_set_weights: [60, 60, 60, 55] })), null);
  });

  it("accepts a rep range and logs without per-set reps", () => {
    assert.equal(repGap(lift({ prescribed_reps: "5-8" })), 0);
    assert.deepEqual(setCells(lift({ actual_set_reps: null })), []);
  });
});

describe("starting a workout from the plan", () => {
  const now = new Date(2026, 11, 29, 9);
  const session = (date: string, title: string, status: string) => ({ date, title, status, exercises: [lift({})] });
  const report = {
    prescribed_vs_actual: {
      prescribed_sessions: 3,
      completed_sessions: 1,
      sessions: [
        session("2026-12-10", "Old", "missed"),
        session("2026-12-27", "Upper", "completed"),
        session("2026-12-28", "Lower A", "missed"),
        session("2026-12-29", "Lower B", "pending"),
        session("2026-12-31", "Later", "pending"),
      ],
    },
    upcoming_sessions: [{ assignment_id: 1, date: "2026-12-31", title: "Later" }],
    session_templates: [
      {
        title: "Upper",
        date: "2026-12-27",
        exercises: [{ name: "Press de Banca", sets: 4, reps: "6", weight_kg: 62.5, last_weight_kg: 60, last_reps: 6 }],
      },
    ],
    lifts: [],
  } as unknown as AthleteReport;

  it("offers today's workout and this week's missed one", () => {
    assert.deepEqual(plannedStarts(report, now).map((row) => [row.kind, row.session.title]), [
      ["today", "Lower B"],
      ["missed", "Lower A"],
    ]);
    assert.deepEqual(latestSessions(report, 2, now).map((row) => row.title), ["Lower A", "Lower B"]);
  });

  it("knows what is already on a day", () => {
    assert.equal(scheduledOn(report, "2026-12-29"), "Lower B");
    assert.equal(scheduledOn(report, "2026-12-31"), "Later");
    assert.equal(scheduledOn(report, "2026-12-30"), null);
  });

  it("gives each athlete their own next load, and nothing when there is no history", () => {
    assert.equal(suggestLoad(report, "press de banca", "kg")?.weight, "62.5");
    assert.equal(suggestLoad(report, "Sentadilla", "kg"), null);
    assert.equal(suggestLoad(null, "press de banca", "kg"), null);
  });

  it("always gets lighter, on real plates, and keeps at least one set", () => {
    const rows = [
      { name: "A", sets: 4, reps: "5", weight: "95" },
      { name: "B", sets: 1, reps: "12", weight: "12.5" },
      { name: "C", sets: 3, reps: "8", weight: "" },
    ];
    assert.deepEqual(lighterLoads(rows, "kg").map((row) => row.weight), ["85", "10", ""]);
    assert.deepEqual(fewerSets(rows).map((row) => row.sets), [3, 1, 2]);
  });
});

describe("exercises without a recent weight", () => {
  const known = { name: "Squat", sets: 3, reps: "5", weight: "100", last: { weight_kg: 97.5, reps: 5 } };
  const fresh = (weight = "") => ({ name: "Row", sets: 3, reps: "8", weight });
  const both = (rows: Parameters<typeof noWeightNote>[0]) => [noWeightNote(rows, "en"), noWeightNote(rows, "es")];

  it("says nothing when every exercise has one, even if the coach clears it", () => {
    assert.deepEqual(both([known, { ...known, weight: "" }]), [null, null]);
  });

  it("covers one, all and some of the exercises", () => {
    assert.deepEqual(both([fresh()]), [
      "No recent weight for this exercise. They’ll pick a starting weight.",
      "Sin peso reciente en este ejercicio. El atleta decide con cuánto empezar.",
    ]);
    assert.deepEqual(both([fresh(), fresh()]), [
      "No recent weight for these exercises. They’ll pick a starting weight.",
      "Sin peso reciente en estos ejercicios. El atleta decide con cuánto empezar.",
    ]);
    assert.deepEqual(both([known, fresh(), known]), [
      "No recent weight for 1 of 3 exercises. They’ll pick a starting weight.",
      "Sin peso reciente en 1 de 3 ejercicios. El atleta decide con cuánto empezar.",
    ]);
  });

  it("does not say the athlete picks a weight the coach already typed", () => {
    assert.deepEqual(both([fresh("40")]), [
      "No recent weight for this exercise. They’ll get the weight you entered.",
      "Sin peso reciente en este ejercicio. Recibirá el peso que pusiste.",
    ]);
    assert.deepEqual(both([known, fresh("22,5"), fresh()]), [
      "No recent weight for 2 of 3 exercises. They’ll pick any you leave blank.",
      "Sin peso reciente en 2 de 3 ejercicios. El atleta decide los que dejes vacíos.",
    ]);
  });

  it("treats a zero as blank, which is how it is sent", () => {
    assert.match(noWeightNote([fresh("0")], "en") ?? "", /They’ll pick a starting weight/);
  });
});

describe("saved workouts", () => {
  it("ignores anything in the browser that is not a workout", () => {
    assert.deepEqual(parseSaved("{oops"), []);
    assert.deepEqual(parseSaved('[{"id":"a"},null]'), []);
    assert.equal(parseSaved('[{"id":"a","title":"A","exercises":[{"name":"Squat","sets":3,"reps":"5"}]}]').length, 1);
  });
});

describe("whose workouts to copy first", () => {
  const now = new Date(2026, 11, 29);
  const done = (id: number, date: string | null, logs = true) =>
    ({
      ...athlete("A" + id),
      athlete_id: id,
      consent: { logs, readiness: true, plan: true, injuries: true },
      last_workout: date ? { date } : null,
    }) as unknown as LinkedAthlete;
  const rows = [done(1, "2026-12-20"), done(2, "2026-12-27"), done(3, "2026-12-28"), done(4, null), done(5, "2026-12-29", false)];

  it("takes the latest workout, and a chosen athlete before the rest", () => {
    assert.equal(copySource(rows, [], now)?.athlete_id, 3);
    assert.equal(copySource(rows, [2, 4], now)?.athlete_id, 2);
  });

  it("skips a chosen athlete who stopped training, unless nobody else has history", () => {
    assert.equal(copySource(rows, [1], now)?.athlete_id, 3);
    assert.equal(copySource([rows[0], rows[3]], [], now)?.athlete_id, 1);
    assert.equal(copySource([rows[3], rows[4]], [], now), null);
  });
});
