"use client";

import { useMemo, useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import {
  buildWeeklyPlanPayload,
  buildWorkoutPayload,
  displayDayFocus,
  emptyWeekDraft,
  emptyWorkoutExercises,
  todayIsoDate,
  weekdayLabel,
  weeklyPlanReady,
  workoutPayloadReady,
} from "@/lib/coachPortalPlan";
import type {
  AssignPlanPayload,
  WeekDayDraft,
  WorkoutExerciseDraft,
} from "@/lib/coachPortalTypes";

type Mode = "workout" | "weekly_plan";

export function AssignComposer({
  planAllowed,
  busy,
  onAssign,
  initialMode = "workout",
}: {
  planAllowed: boolean;
  busy: boolean;
  onAssign: (payload: AssignPlanPayload) => Promise<void>;
  initialMode?: Mode;
}) {
  const locale = useLocale();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [title, setTitle] = useState("");
  const [focus, setFocus] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(todayIsoDate());
  const [exercises, setExercises] = useState<WorkoutExerciseDraft[]>(
    emptyWorkoutExercises(),
  );
  const [weekNotes, setWeekNotes] = useState("");
  const [days, setDays] = useState<WeekDayDraft[]>(emptyWeekDraft());
  const [hint, setHint] = useState<string | null>(null);

  const workoutPayload = useMemo(
    () =>
      buildWorkoutPayload({
        title,
        focus,
        notes,
        scheduled_date: date,
        exercises,
      }),
    [title, focus, notes, date, exercises],
  );

  function patchExercise(index: number, partial: Partial<WorkoutExerciseDraft>) {
    setExercises((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...partial } : row)),
    );
  }

  function patchDay(index: number, partial: Partial<WeekDayDraft>) {
    setDays((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...partial } : row)),
    );
  }

  async function submitWorkout(e: React.FormEvent) {
    e.preventDefault();
    if (!workoutPayloadReady(workoutPayload)) {
      setHint(portalTx(locale, "needExercises"));
      return;
    }
    setHint(null);
    await onAssign(workoutPayload);
  }

  async function submitWeek(e: React.FormEvent) {
    e.preventDefault();
    if (!weeklyPlanReady(days)) {
      setHint(portalTx(locale, "needWeek"));
      return;
    }
    setHint(null);
    await onAssign(buildWeeklyPlanPayload({ notes: weekNotes, days }));
  }

  if (!planAllowed) {
    return (
      <section className="coach-block">
        <h2>{portalTx(locale, "assign")}</h2>
        <p className="coach-private">{portalTx(locale, "planLocked")}</p>
      </section>
    );
  }

  return (
    <section className="coach-assign">
      <div className="coach-report__bar">
        <h2>{portalTx(locale, "assign")}</h2>
        <div className="coach-auth__tabs" role="tablist" aria-label={portalTx(locale, "assign")}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "workout"}
            className={`coach-chip${mode === "workout" ? " is-on" : ""}`}
            onClick={() => setMode("workout")}
          >
            {portalTx(locale, "assignWorkout")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "weekly_plan"}
            className={`coach-chip${mode === "weekly_plan" ? " is-on" : ""}`}
            onClick={() => setMode("weekly_plan")}
          >
            {portalTx(locale, "assignWeek")}
          </button>
        </div>
      </div>

      {mode === "workout" ? (
        <form className="coach-assign__form" onSubmit={submitWorkout}>
          <div className="brief-grid--2">
            <label className="coach-field">
              <span>{portalTx(locale, "workoutTitle")}</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label className="coach-field">
              <span>{portalTx(locale, "workoutDate")}</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>
          </div>
          <label className="coach-field">
            <span>{portalTx(locale, "workoutFocus")}</span>
            <input value={focus} onChange={(e) => setFocus(e.target.value)} />
          </label>
          <label className="coach-field">
            <span>{portalTx(locale, "coachNotes")}</span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          <div className="coach-ex-list">
            {exercises.map((ex, index) => (
              <div key={index} className="coach-ex-row">
                <label className="coach-field">
                  <span>{portalTx(locale, "exercise")}</span>
                  <input
                    value={ex.name}
                    onChange={(e) => patchExercise(index, { name: e.target.value })}
                  />
                </label>
                <label className="coach-field">
                  <span>{portalTx(locale, "sets")}</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={ex.sets}
                    onChange={(e) =>
                      patchExercise(index, { sets: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="coach-field">
                  <span>{portalTx(locale, "reps")}</span>
                  <input
                    value={ex.reps}
                    onChange={(e) => patchExercise(index, { reps: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn--ghost coach-ex-row__remove"
                  onClick={() =>
                    setExercises((prev) =>
                      prev.length === 1 ? prev : prev.filter((_, i) => i !== index),
                    )
                  }
                >
                  {portalTx(locale, "removeExercise")}
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn btn--soft"
            onClick={() =>
              setExercises((prev) => [...prev, { name: "", sets: 3, reps: "8" }])
            }
          >
            {portalTx(locale, "addExercise")}
          </button>
          {hint ? <div className="alert-error">{hint}</div> : null}
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? portalTx(locale, "sending") : portalTx(locale, "sendWorkout")}
          </button>
        </form>
      ) : (
        <form className="coach-assign__form" onSubmit={submitWeek}>
          <label className="coach-field">
            <span>{portalTx(locale, "weekNotes")}</span>
            <textarea
              rows={3}
              value={weekNotes}
              onChange={(e) => setWeekNotes(e.target.value)}
            />
          </label>
          <div className="coach-week">
            {days.map((day, index) => (
              <div key={day.day} className="coach-week__row">
                <strong>{weekdayLabel(locale, day.day)}</strong>
                <label className="coach-field">
                  <span>{portalTx(locale, "dayType")}</span>
                  <select
                    value={day.type}
                    onChange={(e) =>
                      patchDay(index, {
                        type: e.target.value as WeekDayDraft["type"],
                      })
                    }
                  >
                    <option value="Training">{portalTx(locale, "typeTraining")}</option>
                    <option value="Rest">{portalTx(locale, "typeRest")}</option>
                    <option value="Active Recovery">
                      {portalTx(locale, "typeRecovery")}
                    </option>
                  </select>
                </label>
                <label className="coach-field">
                  <span>{portalTx(locale, "dayFocus")}</span>
                  <input
                    value={displayDayFocus(locale, day)}
                    onChange={(e) => patchDay(index, { focus: e.target.value })}
                  />
                </label>
                <label className="coach-field">
                  <span>{portalTx(locale, "dayMuscles")}</span>
                  <input
                    value={day.muscles}
                    onChange={(e) => patchDay(index, { muscles: e.target.value })}
                  />
                </label>
              </div>
            ))}
          </div>
          {hint ? <div className="alert-error">{hint}</div> : null}
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? portalTx(locale, "sending") : portalTx(locale, "sendWeek")}
          </button>
        </form>
      )}
    </section>
  );
}
