"use client";

import { useState, useSyncExternalStore } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { fewerSets, lighterLoads } from "@/lib/coachStarts";
import { readSaved, serverSaved, subscribeSaved } from "@/lib/savedWorkouts";
import { loadLabel, type WeightUnit } from "@/lib/weightUnit";
import {
  blankTrainingDays,
  buildWeeklyPlanPayload,
  buildWorkoutPayload,
  convertDrafts,
  displayDayFocus,
  emptyWeekDraft,
  emptyWorkoutExercises,
  exercisesFromTemplate,
  isRestFocus,
  todayIsoDate,
  weekdayLabel,
  weekFromTemplate,
  weeklyPlanReady,
  workoutPayloadReady,
} from "@/lib/coachPortalPlan";
import type {
  AssignPlanPayload,
  SessionTemplate,
  WeekDayDraft,
  WeekTemplateDay,
  WorkoutExerciseDraft,
} from "@/lib/coachPortalTypes";

import { useUnit } from "./UnitToggle";

type Mode = "workout" | "weekly_plan";

const NEW_EXERCISE: WorkoutExerciseDraft = { name: "", sets: 3, reps: "8", weight: "" };

/** A workout already on the plan, offered first: today's, or one they missed. */
export type ComposerStart = {
  key: string;
  label: string;
  meta: string;
  title: string;
  exercises: WorkoutExerciseDraft[];
};

/** The native date box follows the browser's order (29/12 or 12/29); this one cannot be misread. */
export function DateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const locale = useLocale();
  return (
    <label className="coach-field">
      <span>
        {portalTx(locale, "workoutDate")}
        <em className="coach-ex-row__last">{formatDay(value, locale)}</em>
      </span>
      <input type="date" value={value} min={todayIsoDate()} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function ExerciseRows({
  rows,
  onChange,
  unit,
  keepOne = false,
  withWeight = true,
}: {
  /** Off when each athlete gets their own load in the next step. */
  withWeight?: boolean;
  unit: WeightUnit;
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
            <div key={index} className={"coach-ex-row" + (withWeight ? "" : " coach-ex-row--plain")}>
              <label className="coach-field coach-ex-row__name">
                <span>
                  {portalTx(locale, "exercise")}
                  {ex.last ? (
                    <em className="coach-ex-row__last tabular-nums">
                      {portalTx(locale, "lastTime")}: {loadLabel(ex.last.weight_kg, unit, locale)} × {ex.last.reps}
                    </em>
                  ) : null}
                </span>
                <input
                  value={ex.name}
                  list="known-lifts"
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
              {withWeight ? (
                <label className="coach-field">
                  <span>{portalTx(locale, "weight")} ({unit})</span>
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
              ) : null}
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
  templates = [],
  weekTemplate = null,
  defaultDate,
  knownLifts = [],
  starts = [],
  startWith = null,
  scheduledTitle,
}: {
  /** Workouts already on the plan, to send again changed or on another day. */
  starts?: ComposerStart[];
  /** Key of the start to open with. */
  startWith?: string | null;
  /** What this athlete already has on a given day. */
  scheduledTitle?: (date: string) => string | null;
  /** Lifts this athlete already does, offered while typing. */
  knownLifts?: string[];
  /** Recent sessions to repeat with progression. */
  templates?: SessionTemplate[] | null;
  weekTemplate?: WeekTemplateDay[] | null;
  /** Tomorrow when the athlete already trained today. */
  defaultDate?: string;
  planAllowed: boolean;
  busy: boolean;
  /** Resolves true once the server saved it; the form then starts clean. */
  onAssign: (payload: AssignPlanPayload) => Promise<boolean | void>;
  initialMode?: Mode;
}) {
  const locale = useLocale();
  const unit = useUnit();
  const workoutTemplates = templates ?? [];
  const saved = useSyncExternalStore(subscribeSaved, readSaved, serverSaved);
  const defaultWorkout = workoutTemplates[0] ?? null;
  const opening = starts.find((row) => row.key === startWith) ?? null;
  const [mode, setMode] = useState<Mode>(initialMode);
  const [title, setTitle] = useState(opening?.title ?? defaultWorkout?.title ?? "");
  const [notes, setNotes] = useState("");
  const [pickedDate, setDate] = useState<string | null>(null);
  const date = pickedDate ?? defaultDate ?? todayIsoDate();
  const [exercises, setExercises] = useState<WorkoutExerciseDraft[]>(() =>
    opening
      ? opening.exercises
      : defaultWorkout
        ? exercisesFromTemplate(defaultWorkout, unit)
        : emptyWorkoutExercises(),
  );
  const [weekTitle, setWeekTitle] = useState("");
  const [weekNotes, setWeekNotes] = useState("");
  const [days, setDays] = useState<WeekDayDraft[]>(() =>
    weekTemplate ? weekFromTemplate(weekTemplate, unit) : emptyWeekDraft(),
  );
  const [hint, setHint] = useState<string | null>(null);
  const [source, setSource] = useState<string>(() =>
    initialMode === "weekly_plan"
      ? weekTemplate
        ? "week"
        : "blank"
      : opening
        ? opening.key
        : defaultWorkout
          ? "past:" + defaultWorkout.title
          : "blank",
  );
  const [typedIn, setTypedIn] = useState<WeightUnit>(unit);
  const [sending, setSending] = useState(false);
  const [justSent, setJustSent] = useState(false);
  const locked = busy || sending;
  if (typedIn !== unit) {
    // The coach switched units with loads already typed.
    setTypedIn(unit);
    setExercises(convertDrafts(exercises, typedIn, unit));
    setDays(
      days.map((day) => ({ ...day, exercises: convertDrafts(day.exercises ?? [], typedIn, unit) })),
    );
  }

  function pickTemplate(template: SessionTemplate | null) {
    setHint(null);
    setJustSent(false);
    setSource(template ? "past:" + template.title : "blank");
    setTitle(template?.title ?? "");
    setExercises(template ? exercisesFromTemplate(template, unit) : emptyWorkoutExercises());
  }

  function pickStart(key: string, name: string, rows: WorkoutExerciseDraft[]) {
    setHint(null);
    setJustSent(false);
    setSource(key);
    setTitle(name);
    setExercises(rows);
  }

  function pickCurrentWeek(on: boolean) {
    setHint(null);
    setDays(on && weekTemplate ? weekFromTemplate(weekTemplate, unit) : emptyWeekDraft());
    setSource(on ? "week" : "blank");
  }

  function patchDay(index: number, partial: Partial<WeekDayDraft>) {
    setHint(null);
    setJustSent(false);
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
    if (locked) return;
    const payload = buildWorkoutPayload({
      title,
      notes,
      unit,
      scheduled_date: date,
      exercises,
    });
    if (!date || date < todayIsoDate()) {
      setHint(portalTx(locale, "pastDate"));
      return;
    }
    if (!workoutPayloadReady(payload)) {
      setHint(portalTx(locale, "needExercises"));
      return;
    }
    setHint(null);
    setSending(true);
    try {
      if (await onAssign(payload)) {
        setNotes("");
        setDate(null);
        if (defaultWorkout) {
          pickTemplate(defaultWorkout);
        } else {
          setTitle("");
          setExercises(emptyWorkoutExercises());
          setSource("blank");
        }
        // After the form resets: picking a template clears the last confirmation.
        setJustSent(true);
      }
    } finally {
      setSending(false);
    }
  }

  async function submitWeek(e: React.FormEvent) {
    e.preventDefault();
    if (locked) return;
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
    setSending(true);
    try {
      const sent = await onAssign(
        buildWeeklyPlanPayload({ title: weekTitle, notes: weekNotes, days, locale, unit }),
      );
      if (sent) {
        setJustSent(true);
        setWeekTitle("");
        setWeekNotes("");
        if (weekTemplate) {
          setDays(weekFromTemplate(weekTemplate, unit));
          setSource("week");
        } else {
          setDays(emptyWeekDraft());
          setSource("blank");
        }
      }
    } finally {
      setSending(false);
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
        setJustSent(false);
      }}
    >
      {label}
    </button>
  );

  const start = (key: string, label: string, meta: string, onPick: () => void) => (
    <button
      key={key}
      type="button"
      className={`coach-start__opt${source === key ? " is-on" : ""}`}
      aria-pressed={source === key}
      onClick={onPick}
    >
      <strong>{label}</strong>
      {meta ? <span>{meta}</span> : null}
    </button>
  );
  const busyDay = scheduledTitle?.(date) ?? null;
  const starters =
    mode === "workout"
      ? [
          ...starts.map((row) =>
            start(row.key, row.label, row.meta, () => pickStart(row.key, row.title, row.exercises)),
          ),
          ...workoutTemplates.map((template) =>
            start("past:" + template.title, template.title, formatDay(template.date, locale), () =>
              pickTemplate(template),
            ),
          ),
          ...saved.map((row) =>
            start("saved:" + row.id, row.title, portalTx(locale, "savedGroup"), () =>
              pickStart("saved:" + row.id, row.title, row.exercises.map((ex) => ({ ...ex, weight: "" }))),
            ),
          ),
        ]
      : weekTemplate
        ? [start("week", portalTx(locale, "startWeek"), "", () => pickCurrentWeek(true))]
        : [];

  return (
    <section className="coach-assign" id="assign">
      <div className="coach-report__bar">
        <h2>{portalTx(locale, "assign")}</h2>
        <div className="coach-auth__tabs" role="tablist" aria-label={portalTx(locale, "assign")}>
          {tab("workout", portalTx(locale, "assignWorkout"))}
          {tab("weekly_plan", portalTx(locale, "assignWeek"))}
        </div>
      </div>
      <datalist id="known-lifts">
        {knownLifts.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {starters.length ? (
        <div className="coach-start" role="group" aria-label={portalTx(locale, "startFrom")}>
          <p className="coach-start__label">{portalTx(locale, "startFrom")}</p>
          <div className="coach-start__row">
            {starters}
            {start("blank", portalTx(locale, "startBlank"), "", () =>
              mode === "workout" ? pickTemplate(null) : pickCurrentWeek(false),
            )}
          </div>
          {mode === "workout" && source.startsWith("past:") ? (
            <p className="coach-help">{portalTx(locale, "startHelp")}</p>
          ) : mode === "workout" && source.startsWith("plan:") ? (
            <p className="coach-help">{portalTx(locale, "startPlanHelp")}</p>
          ) : null}
        </div>
      ) : null}

      {mode === "workout" ? (
        <form className="coach-assign__form" onSubmit={submitWorkout} noValidate>
          <div className="coach-form-row">
            <label className="coach-field">
              <span>{portalTx(locale, "workoutTitle")}</span>
              <input
                value={title}
                maxLength={120}
                placeholder={portalTx(locale, "titlePh")}
                onChange={(e) => {
                  setJustSent(false);
                  setTitle(e.target.value);
                }}
              />
            </label>
            <DateField value={date} onChange={setDate} />
          </div>
          {busyDay ? (
            <p className="coach-notice">{portalTx(locale, "alreadyThatDay").replace("{title}", busyDay)}</p>
          ) : null}

          {exercises.some((ex) => ex.name.trim()) ? (
            <div className="coach-ease" role="group" aria-label={portalTx(locale, "easeLabel")}>
              <span>{portalTx(locale, "easeLabel")}</span>
              <button type="button" className="roster-filter" onClick={() => setExercises(lighterLoads(exercises, unit))}>
                {portalTx(locale, "easeLoad")}
              </button>
              <button type="button" className="roster-filter" onClick={() => setExercises(fewerSets(exercises))}>
                {portalTx(locale, "easeSets")}
              </button>
            </div>
          ) : null}

          <ExerciseRows
            rows={exercises}
            onChange={(rows) => {
              setJustSent(false);
              setExercises(rows);
            }}
            unit={unit}
            keepOne
          />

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
          {justSent ? <p className="coach-help" role="status">{portalTx(locale, "assignedOk")}</p> : null}
          <button type="submit" className="btn btn--primary coach-submit" disabled={locked}>
            {locked ? portalTx(locale, "sending") : portalTx(locale, "sendWorkout")}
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
                            onChange={(e) => patchDay(index, { focus: e.target.value, muscles: "" })}
                          />
                        </label>
                      </>
                    )}
                  </div>
                  {rest ? null : (
                    <ExerciseRows
                      rows={day.exercises ?? []}
                      unit={unit}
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
          {justSent ? <p className="coach-help" role="status">{portalTx(locale, "assignedOk")}</p> : null}
          <button type="submit" className="btn btn--primary coach-submit" disabled={locked}>
            {locked ? portalTx(locale, "sending") : portalTx(locale, "sendWeek")}
          </button>
        </form>
      )}
    </section>
  );
}
