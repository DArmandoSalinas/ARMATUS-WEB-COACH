"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import {
  blankTrainingDays,
  buildWeeklyPlanPayload,
  buildWorkoutPayload,
  displayDayFocus,
  emptyWeekDraft,
  emptyWorkoutExercises,
  isRestFocus,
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

const NEW_EXERCISE: WorkoutExerciseDraft = { name: "", sets: 3, reps: "8", weight: "" };

function ExerciseRows({
  rows,
  onChange,
  keepOne = false,
}: {
  rows: WorkoutExerciseDraft[];
  onChange: (rows: WorkoutExerciseDraft[]) => void;
  /** The workout form always shows one row; week days can have none. */
  keepOne?: boolean;
}) {
  const locale = useLocale();
  const patch = (index: number, partial: Partial<WorkoutExerciseDraft>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...partial } : row)));

  return (
    <>
      {rows.length ? (
        <div className="coach-ex-list">
          {rows.map((ex, index) => (
            <div key={index} className="coach-ex-row">
              <label className="coach-field coach-ex-row__name">
                <span>{portalTx(locale, "exercise")}</span>
                <input
                  value={ex.name}
                  maxLength={120}
                  placeholder={portalTx(locale, "exercisePh")}
                  onChange={(e) => patch(index, { name: e.target.value })}
                />
              </label>
              <label className="coach-field">
                <span>{portalTx(locale, "sets")}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={ex.sets || ""}
                  onChange={(e) => patch(index, { sets: Number(e.target.value) })}
                />
              </label>
              <label className="coach-field">
                <span>{portalTx(locale, "reps")}</span>
                <input
                  value={ex.reps}
                  maxLength={20}
                  placeholder="8-10"
                  onChange={(e) => patch(index, { reps: e.target.value })}
                />
              </label>
              <label className="coach-field">
                <span>{portalTx(locale, "weightKg")}</span>
                <input
                  inputMode="decimal"
                  value={ex.weight ?? ""}
                  maxLength={7}
                  placeholder="—"
                  onChange={(e) =>
                    patch(index, { weight: e.target.value.replace(/[^\d.,]/g, "") })
                  }
                />
              </label>
              <button
                type="button"
                className="coach-ex-row__remove"
                aria-label={`${portalTx(locale, "removeShort")}${ex.name ? `: ${ex.name}` : ""}`}
                title={portalTx(locale, "removeShort")}
                disabled={keepOne && rows.length === 1}
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <button
        type="button"
        className="btn btn--soft coach-add"
        onClick={() => onChange([...rows, { ...NEW_EXERCISE }])}
      >
        + {portalTx(locale, "addExercise")}
      </button>
    </>
  );
}

export function AssignComposer({
  planAllowed,
  busy,
  onAssign,
  initialMode = "workout",
}: {
  planAllowed: boolean;
  busy: boolean;
  /** Resolves true once the server saved it; the form then starts clean. */
  onAssign: (payload: AssignPlanPayload) => Promise<boolean | void>;
  initialMode?: Mode;
}) {
  const locale = useLocale();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [title, setTitle] = useState("");
  const [focus, setFocus] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(() => todayIsoDate());
  const [exercises, setExercises] = useState<WorkoutExerciseDraft[]>(
    emptyWorkoutExercises(),
  );
  const [weekTitle, setWeekTitle] = useState("");
  const [weekNotes, setWeekNotes] = useState("");
  const [days, setDays] = useState<WeekDayDraft[]>(emptyWeekDraft());
  const [hint, setHint] = useState<string | null>(null);

  function patchDay(index: number, partial: Partial<WeekDayDraft>) {
    setHint(null);
    setDays((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...partial } : row)),
    );
  }

  function changeDayType(index: number, type: WeekDayDraft["type"]) {
    const day = days[index];
    patchDay(index, {
      type,
      focus: type === "Rest" ? "Rest" : isRestFocus(day.focus) ? "" : day.focus,
    });
  }

  async function submitWorkout(e: React.FormEvent) {
    e.preventDefault();
    const payload = buildWorkoutPayload({
      title,
      focus,
      notes,
      scheduled_date: date,
      exercises,
    });
    if (!payload.title) {
      setHint(portalTx(locale, "needTitle"));
      return;
    }
    if (!date || date < todayIsoDate()) {
      setHint(portalTx(locale, "pastDate"));
      return;
    }
    if (!workoutPayloadReady(payload)) {
      setHint(portalTx(locale, "needExercises"));
      return;
    }
    setHint(null);
    if (await onAssign(payload)) {
      setTitle("");
      setFocus("");
      setNotes("");
      setDate(todayIsoDate());
      setExercises(emptyWorkoutExercises());
    }
  }

  async function submitWeek(e: React.FormEvent) {
    e.preventDefault();
    const blank = blankTrainingDays(days);
    if (blank.length) {
      const names = blank.map((day) => weekdayLabel(locale, day)).join(", ");
      setHint(
        `${portalTx(locale, "blankDays")} ${names}. ${portalTx(locale, "blankDaysEnd")}`,
      );
      return;
    }
    if (!weeklyPlanReady(days)) {
      setHint(portalTx(locale, "needWeek"));
      return;
    }
    setHint(null);
    const sent = await onAssign(
      buildWeeklyPlanPayload({ title: weekTitle, notes: weekNotes, days, locale }),
    );
    if (sent) {
      setWeekTitle("");
      setWeekNotes("");
      setDays(emptyWeekDraft());
    }
  }

  if (!planAllowed) {
    return (
      <section className="coach-assign">
        <h2>{portalTx(locale, "assign")}</h2>
        <p className="coach-private">{portalTx(locale, "planLocked")}</p>
      </section>
    );
  }

  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      className={`coach-chip${mode === value ? " is-on" : ""}`}
      onClick={() => {
        setMode(value);
        setHint(null);
      }}
    >
      {label}
    </button>
  );

  return (
    <section className="coach-assign" id="assign">
      <div className="coach-report__bar">
        <h2>{portalTx(locale, "assign")}</h2>
        <div className="coach-auth__tabs" role="tablist" aria-label={portalTx(locale, "assign")}>
          {tab("workout", portalTx(locale, "assignWorkout"))}
          {tab("weekly_plan", portalTx(locale, "assignWeek"))}
        </div>
      </div>
      <p className="coach-lead">{portalTx(locale, "assignLead")}</p>

      {mode === "workout" ? (
        <form className="coach-assign__form" onSubmit={submitWorkout} noValidate>
          <div className="coach-form-row">
            <label className="coach-field">
              <span>{portalTx(locale, "workoutTitle")}</span>
              <input
                value={title}
                maxLength={120}
                placeholder={portalTx(locale, "titlePh")}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="coach-field">
              <span>{portalTx(locale, "workoutFocus")}</span>
              <input
                value={focus}
                maxLength={200}
                placeholder={portalTx(locale, "focusPh")}
                onChange={(e) => setFocus(e.target.value)}
              />
            </label>
            <label className="coach-field">
              <span>{portalTx(locale, "workoutDate")}</span>
              <input
                type="date"
                value={date}
                min={todayIsoDate()}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>

          <ExerciseRows rows={exercises} onChange={setExercises} keepOne />

          <label className="coach-field">
            <span>{portalTx(locale, "assignmentNote")}</span>
            <textarea
              rows={3}
              maxLength={4000}
              value={notes}
              placeholder={portalTx(locale, "notesPh")}
              onChange={(e) => setNotes(e.target.value)}
            />
            <small className="coach-help">{portalTx(locale, "assignmentNoteHelp")}</small>
          </label>

          {hint ? <div className="alert-error" role="alert">{hint}</div> : null}
          <button type="submit" className="btn btn--primary coach-submit" disabled={busy}>
            {busy ? portalTx(locale, "sending") : portalTx(locale, "sendWorkout")}
          </button>
        </form>
      ) : (
        <form className="coach-assign__form" onSubmit={submitWeek} noValidate>
          <label className="coach-field">
            <span>{portalTx(locale, "planName")}</span>
            <input
              value={weekTitle}
              maxLength={100}
              placeholder={portalTx(locale, "planNamePh")}
              onChange={(e) => setWeekTitle(e.target.value)}
            />
          </label>
          <div className="coach-week">
            {days.map((day, index) => {
              const rest = day.type === "Rest";
              return (
                <div
                  key={day.day}
                  className={`coach-week__day${rest ? " is-rest" : ""}`}
                >
                  <div className="coach-week__row">
                    <strong>{weekdayLabel(locale, day.day)}</strong>
                    <label className="coach-field">
                      <span className="sr-only">{portalTx(locale, "dayType")}</span>
                      <select
                        value={day.type}
                        onChange={(e) =>
                          changeDayType(index, e.target.value as WeekDayDraft["type"])
                        }
                      >
                        <option value="Training">{portalTx(locale, "typeTraining")}</option>
                        <option value="Rest">{portalTx(locale, "typeRest")}</option>
                        <option value="Active Recovery">
                          {portalTx(locale, "typeRecovery")}
                        </option>
                      </select>
                    </label>
                    {rest ? null : (
                      <>
                        <label className="coach-field">
                          <span className="sr-only">{portalTx(locale, "dayFocus")}</span>
                          <input
                            value={displayDayFocus(locale, day)}
                            maxLength={120}
                            placeholder={portalTx(locale, "dayFocus")}
                            onChange={(e) => patchDay(index, { focus: e.target.value })}
                          />
                        </label>
                        <label className="coach-field">
                          <span className="sr-only">{portalTx(locale, "dayMuscles")}</span>
                          <input
                            value={day.muscles}
                            maxLength={120}
                            placeholder={portalTx(locale, "dayMuscles")}
                            onChange={(e) => patchDay(index, { muscles: e.target.value })}
                          />
                        </label>
                      </>
                    )}
                  </div>
                  {rest ? null : (
                    <ExerciseRows
                      rows={day.exercises ?? []}
                      onChange={(rows) => patchDay(index, { exercises: rows })}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <label className="coach-field">
            <span>{portalTx(locale, "weekNotes")}</span>
            <textarea
              rows={3}
              maxLength={4000}
              value={weekNotes}
              placeholder={portalTx(locale, "notesPh")}
              onChange={(e) => setWeekNotes(e.target.value)}
            />
          </label>
          {hint ? <div className="alert-error" role="alert">{hint}</div> : null}
          <button type="submit" className="btn btn--primary coach-submit" disabled={busy}>
            {busy ? portalTx(locale, "sending") : portalTx(locale, "sendWeek")}
          </button>
        </form>
      )}
    </section>
  );
}
