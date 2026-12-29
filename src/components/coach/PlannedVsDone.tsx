"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import {
  exerciseStatusCopyKey,
  formatActualLoad,
  formatPrescribedLoad,
  formatRir,
  formatSetLoads,
  sessionStatusCopyKey,
  sessionTitleCopyKey,
} from "@/lib/coachPortalReport";
import { latestSessions, repGap, setCells } from "@/lib/coachStarts";
import type {
  AthleteReport,
  CoachNoteResponse,
  PvaExercise,
  PvaSession,
} from "@/lib/coachPortalTypes";
import type { Locale } from "@/lib/i18n";
import { formatNumber, toUnit } from "@/lib/weightUnit";
import { CoachNoteComposer } from "./CoachNoteComposer";
import { useUnit } from "./UnitToggle";

/** "1 rep short" says more than "Below plan" when reps are the only difference. */
function outcome(ex: PvaExercise, locale: Locale): { text: string; tone: string } {
  const gap = repGap(ex);
  const tone =
    ex.status === "under" ? "under" : ex.status === "exceeded" ? "over" : ex.status === "skipped" ? "skipped" : "hit";
  if (gap && ((gap < 0 && tone === "under") || (gap > 0 && tone === "over"))) {
    const n = Math.abs(gap);
    const key = gap < 0 ? (n === 1 ? "repShortOne" : "repShortMany") : n === 1 ? "repOverOne" : "repOverMany";
    return { text: portalTx(locale, key).replace("{n}", String(n)), tone };
  }
  return { text: portalTx(locale, exerciseStatusCopyKey(ex.status)), tone };
}

/** The plan and every set done, side by side. */
export function SetTable({ exercises }: { exercises: PvaExercise[] }) {
  const locale = useLocale();
  const unit = useUnit();
  return (
    <ul className="pvd">
      {exercises.map((ex, index) => {
        const done = Boolean(ex.actual_sets || ex.actual_reps || ex.actual_set_reps?.length);
        const cells = done ? setCells(ex) : [];
        const loads = new Set(cells.map((cell) => cell.weight).filter((w) => w != null));
        const { text, tone } = outcome(ex, locale);
        const load = formatSetLoads(null, ex.actual_weight, unit, locale);
        const rir = formatRir(ex, locale);
        return (
          <li key={index + ex.name} className="pvd__row">
            <strong className="pvd__name">{ex.name}</strong>
            <span className="pvd__plan tabular-nums">
              <small>{portalTx(locale, "pvdPlan")}</small>
              {ex.prescribed_sets == null && !ex.prescribed_reps ? "—" : formatPrescribedLoad(ex, unit, locale)}
            </span>
            {done ? (
              <span className="pvd__done tabular-nums">
                {cells.length ? (
                  <span className="pvd__sets">
                    {cells.map((cell, i) => (
                      <span
                        key={i}
                        className={"pvd__set pvd__set--" + cell.tone}
                        aria-label={
                          portalTx(locale, "pvdSetLabel").replace("{n}", String(i + 1)) +
                          ": " +
                          (cell.reps ?? portalTx(locale, "pvdNotDone"))
                        }
                      >
                        {cell.reps ?? "–"}
                        {loads.size > 1 && cell.weight != null ? (
                          <em>{formatNumber(toUnit(cell.weight, unit), locale)}</em>
                        ) : null}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span>{formatActualLoad(ex, unit, locale)}</span>
                )}
                {cells.length ? (
                  <span className="pvd__meta">
                    {[loads.size > 1 ? unit : load, rir].filter(Boolean).join(" · ")}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="pvd__done" />
            )}
            {ex.status === "pending" ? <span /> : <span className={"pvd__out pvd__out--" + tone}>{text}</span>}
          </li>
        );
      })}
    </ul>
  );
}

const TONE: Record<string, string> = {
  completed: "done",
  partial: "partial",
  missed: "missed",
  pending: "pending",
};

/** The last five workouts on the plan; pick one to see it set by set. */
export function PlannedVsDone({
  report,
  onSaveNote,
  onReschedule,
  onAll,
}: {
  report: AthleteReport;
  onSaveNote: (logId: number, note: string) => Promise<CoachNoteResponse>;
  /** Null when the athlete does not allow assigned workouts. */
  onReschedule: (() => void) | null;
  onAll: () => void;
}) {
  const locale = useLocale();
  const sessions = latestSessions(report);
  const keyOf = (row: PvaSession) => row.date + row.title + (row.log_id ?? "");
  // Opens on the newest workout they actually did.
  const firstOpen = [...sessions].reverse().find((row) => row.log_id) ?? sessions[sessions.length - 1];
  const [picked, setPicked] = useState<string | null>(null);
  if (!sessions.length) return null;
  const open = sessions.find((row) => keyOf(row) === picked) ?? firstOpen;
  const title = (row: PvaSession) => {
    const key = sessionTitleCopyKey(row.title);
    return key ? portalTx(locale, key) : row.title;
  };
  const lastMissed = [...sessions].reverse().find((row) => row.status === "missed");

  return (
    <section className="coach-block pvd-card" aria-labelledby="pvd-title">
      <div className="pvd-card__head">
        <h2 id="pvd-title">{portalTx(locale, "pvdTitle")}</h2>
        <button type="button" className="coach-link-btn" onClick={onAll}>
          {portalTx(locale, "pvdAll")}
        </button>
      </div>

      <div className="pvd-days" role="group" aria-label={portalTx(locale, "pvdTitle")}>
        {sessions.map((row) => (
          <button
            key={keyOf(row)}
            type="button"
            aria-pressed={row === open}
            className={"pvd-day pvd-day--" + (TONE[row.status] ?? "done")}
            onClick={() => setPicked(keyOf(row))}
          >
            <span className="pvd-day__date tabular-nums">{formatDay(row.date, locale)}</span>
            <strong>{title(row)}</strong>
            <span className="pvd-day__status">{portalTx(locale, sessionStatusCopyKey(row.status))}</span>
          </button>
        ))}
      </div>

      <SetTable exercises={open.exercises} />

      {open.assignment_note ? (
        <p className="pvd-card__note">
          <strong>{portalTx(locale, "assignmentNote")}:</strong> {open.assignment_note}
        </p>
      ) : null}
      {open.log_id ? (
        <CoachNoteComposer
          key={keyOf(open) + (open.coach_note ?? "")}
          logId={open.log_id}
          note={open.coach_note}
          notedAt={open.coach_noted_at}
          collapsed
          onSave={onSaveNote}
        />
      ) : null}
      {open === lastMissed && onReschedule ? (
        <button type="button" className="btn btn--soft coach-add" onClick={onReschedule}>
          {portalTx(locale, "actReschedule")}
        </button>
      ) : null}
    </section>
  );
}
