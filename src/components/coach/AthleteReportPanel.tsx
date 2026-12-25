"use client";

import { useMemo, useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import {
  injuryListLabel,
  privateLabel,
} from "@/lib/coachPortalConsent";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { formatPlanSummary } from "@/lib/coachPortalPhase";
import {
  displayPvaAdherence,
  exerciseStatusCopyKey,
  formatActualLoad,
  formatLoad,
  levelCopyKey,
  readinessLevel,
  normalizePrescribedVsActual,
  normalizeUpcoming,
  reportHasCheckins,
  sessionLogId,
  sessionSourceCopyKey,
  sessionStatusCopyKey,
  sessionTitleCopyKey,
} from "@/lib/coachPortalReport";
import type {
  AthleteReport,
  CoachNoteResponse,
  PrescribedVsActual,
  PvaSession,
  ReportWindow,
} from "@/lib/coachPortalTypes";
import { recordLabel, volumeLabel } from "@/lib/weightUnit";
import type { Locale } from "@/lib/i18n";
import { useUnit } from "./UnitToggle";
import { LiftTrends, WeeklyRhythm } from "./AthleteInsight";
import { CoachNoteComposer } from "./CoachNoteComposer";

const WINDOWS: ReportWindow[] = [7, 30, 90];

function trendLabel(trend: string, locale: "es" | "en"): string {
  if (trend === "up") return portalTx(locale, "trendUp");
  if (trend === "down") return portalTx(locale, "trendDown");
  return portalTx(locale, "trendFlat");
}

/** Sessions shown before "show all". */
const SESSION_PREVIEW = 5;

function levelLabel(raw: string | null | undefined, locale: "es" | "en"): string {
  const key = levelCopyKey(raw);
  return key ? portalTx(locale, key) : raw?.trim() || "—";
}

function sessionTitle(title: string, locale: "es" | "en"): string {
  const key = sessionTitleCopyKey(title);
  return key ? portalTx(locale, key) : title;
}

function statusClass(status: string): string {
  if (status === "hit" || status === "completed") return "coach-pill coach-pill--hit";
  if (status === "exceeded") return "coach-pill coach-pill--exceeded";
  if (status === "under" || status === "partial") return "coach-pill coach-pill--under";
  if (status === "skipped" || status === "missed") return "coach-pill coach-pill--skipped";
  return "coach-pill coach-pill--muted";
}

function AdherenceRing({
  value,
  label,
}: {
  value: number | null;
  label: string;
}) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      className="coach-ring"
      style={{ ["--pct" as string]: String(pct) }}
      aria-label={label}
    >
      <div className="coach-ring__inner">
        <strong className="tabular-nums">{value == null ? "—" : `${value}%`}</strong>
      </div>
    </div>
  );
}

function PvaSessionCard({
  session,
  locale,
  onSaveNote,
  defaultOpen,
}: {
  defaultOpen: boolean;
  session: PvaSession;
  locale: "es" | "en";
  onSaveNote?: (logId: number, note: string) => Promise<CoachNoteResponse>;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const unit = useUnit();
  const sourceKey = sessionSourceCopyKey(session.source);
  // A plan day can name lifts without sets or reps, and a free workout has no target:
  // then the only thing to show is what was done.
  const targeted = session.exercises.some((x) => x.prescribed_sets != null || x.prescribed_reps);
  return (
    <article className="coach-pva-session">
      <button
        type="button"
        className="coach-pva-session__toggle"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>
          <strong>{sessionTitle(session.title, locale)}</strong>
          <span className="coach-stat__meta tabular-nums">
            {formatDay(session.date, locale)}
            {session.done_on
              ? ` · ${portalTx(locale, "doneOn")} ${formatDay(session.done_on, locale)}`
              : ""}
            {sourceKey ? ` · ${portalTx(locale, sourceKey)}` : ""}
          </span>
        </span>
        <span className="coach-pva-session__aside">
          <span className={statusClass(session.status)}>
            {portalTx(locale, sessionStatusCopyKey(session.status))}
          </span>
          <span className="sr-only">
            {portalTx(locale, open ? "collapseSession" : "expandSession")}
          </span>
          <span
            aria-hidden="true"
            className={`coach-pva-session__chevron${open ? " is-open" : ""}`}
          />
        </span>
      </button>

      {open ? (
        <div className="coach-pva-session__body">
          {session.exercises.length ? (
            <div className="coach-pva-table-wrap">
              <table className="coach-pva-table">
                <thead>
                  <tr>
                    <th>{portalTx(locale, "exercise")}</th>
                    {targeted ? <th>{portalTx(locale, "target")}</th> : null}
                    <th>{portalTx(locale, "logged")}</th>
                    {targeted ? <th>{portalTx(locale, "detail")}</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {session.exercises.map((exercise, index) => (
                    <tr key={`${index}-${exercise.name}`}>
                      <td data-label={portalTx(locale, "exercise")}>{exercise.name}</td>
                      {targeted ? (
                        <td className="tabular-nums" data-label={portalTx(locale, "target")}>
                          {exercise.prescribed_sets == null && !exercise.prescribed_reps
                            ? "—"
                            : formatLoad(
                                exercise.prescribed_sets,
                                exercise.prescribed_reps,
                                exercise.prescribed_weight,
                                unit,
                                locale,
                              )}
                        </td>
                      ) : null}
                      <td className="tabular-nums" data-label={portalTx(locale, "logged")}>
                        {exercise.actual_sets ? formatActualLoad(exercise, unit, locale) : "—"}
                      </td>
                      {targeted ? (
                        <td data-label={portalTx(locale, "detail")}>
                          <span className={statusClass(exercise.status)}>
                            {portalTx(locale, exerciseStatusCopyKey(exercise.status))}
                          </span>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {session.assignment_note ? (
            <div className="coach-note coach-note--assignment">
              <h4>{portalTx(locale, "assignmentNote")}</h4>
              <p className="coach-note__body">{session.assignment_note}</p>
            </div>
          ) : null}

          {session.log_id && onSaveNote ? (
            <CoachNoteComposer
              key={`${session.log_id}-${session.coach_note ?? ""}-${session.coach_noted_at ?? ""}`}
              logId={session.log_id}
              note={session.coach_note}
              notedAt={session.coach_noted_at}
              onSave={onSaveNote}
            />
          ) : session.coach_note ? (
            <p className="coach-note__body">{session.coach_note}</p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** "Did 3 of 5 planned workouts · 1 partly · 1 missed". */
function planLine(pva: PrescribedVsActual, locale: Locale): string {
  const bits: Array<[number | undefined, "countPartial" | "countMissed" | "countPending"]> = [
    [pva.partial_sessions, "countPartial"],
    [pva.missed_sessions, "countMissed"],
    [pva.pending_sessions, "countPending"],
  ];
  return [
    // Nothing due yet: "0 of 0" would read like a failure.
    ...(pva.prescribed_sessions > 0
      ? [
          portalTx(locale, "countDone")
            .replace("{n}", String(pva.completed_sessions))
            .replace("{m}", String(pva.prescribed_sessions)),
        ]
      : []),
    ...bits.filter(([n]) => n).map(([n, key]) => portalTx(locale, key).replace("{n}", String(n))),
  ].join(" · ");
}

function WindowPicker({
  days,
  onDays,
}: {
  days: ReportWindow;
  onDays: (days: ReportWindow) => void;
}) {
  const locale = useLocale();
  return (
    <div className="coach-auth__tabs coach-window" role="group" aria-label={portalTx(locale, "period")}>
      {WINDOWS.map((window) => (
        <button
          key={window}
          type="button"
          aria-pressed={days === window}
          className={"coach-chip" + (days === window ? " is-on" : "")}
          onClick={() => onDays(window)}
        >
          {window} {portalTx(locale, "daysWord")}
        </button>
      ))}
    </div>
  );
}

/** How the athlete is doing, in four numbers, then their lifts. */
export function SummaryView({
  report,
  days,
  loading,
  onDays,
  children,
}: {
  report: AthleteReport;
  days: ReportWindow;
  loading: boolean;
  onDays: (days: ReportWindow) => void;
  /** Rarely needed actions, at the end of the details. */
  children?: React.ReactNode;
}) {
  const locale = useLocale();
  const unit = useUnit();
  const secret = <p className="coach-private">{privateLabel(locale)}</p>;
  const streak = report.adherence?.week_streak ?? 0;
  const goal = report.adherence?.expected_sessions;
  const injuries = report.injuries;

  return (
    <div className="coach-view" aria-busy={loading}>
      <WindowPicker days={days} onDays={onDays} />
      <div className="coach-report__grid">
        <article className="coach-stat">
          <h3>{portalTx(locale, "workouts")}</h3>
          {report.adherence ? (
            <>
              <p className="coach-stat__value tabular-nums">
                {report.adherence.sessions_completed ?? 0}
                {goal ? <small> {portalTx(locale, "ofGoal").replace("{n}", String(goal))}</small> : null}
              </p>
              <p className="coach-stat__meta tabular-nums">
                {streak
                  ? portalTx(locale, streak === 1 ? "streakOne" : "streakMany").replace("{n}", String(streak))
                  : portalTx(locale, "streakNone")}
              </p>
            </>
          ) : secret}
        </article>

        <article className="coach-stat">
          <h3>{portalTx(locale, "volume")}</h3>
          {report.volume ? (
            <>
              <p className="coach-stat__value tabular-nums">
                {volumeLabel(report.volume.total_volume_kg, unit, locale)}
              </p>
              <p className="coach-stat__meta tabular-nums">
                {trendLabel(report.volume.trend, locale)} · {report.volume.total_sets}{" "}
                {portalTx(locale, "setsTotal")}
              </p>
            </>
          ) : secret}
        </article>

        <article className="coach-stat">
          <h3>{portalTx(locale, "readiness")}</h3>
          {!report.readiness ? secret : reportHasCheckins(report.readiness) ? (
            <>
              <p className="coach-stat__value tabular-nums">
                {report.readiness.avg_energy ?? "—"}
                <small> {portalTx(locale, "avgEnergy")}</small>
              </p>
              <p className="coach-stat__meta tabular-nums">
                {report.readiness.avg_sleep_hours == null
                  ? null
                  : portalTx(locale, "sleep") + ": " + report.readiness.avg_sleep_hours + " h · "}
                {portalTx(locale, "stress")}: {levelLabel(report.readiness.stress_level, locale).toLowerCase()}
              </p>
            </>
          ) : (
            <p className="coach-stat__meta">{portalTx(locale, "noCheckins")}</p>
          )}
        </article>

        <article className="coach-stat">
          <h3>{portalTx(locale, "plan")}</h3>
          {report.plan ? (
            <>
              <p className="coach-stat__value coach-stat__value--text">
                {formatPlanSummary(report.plan, locale, {
                  activePlan: portalTx(locale, "activePlan"),
                  noPlan: portalTx(locale, "noPlan"),
                })}
              </p>
              {report.plan.has_plan && report.plan.key_lifts.length ? (
                <p className="coach-stat__meta">{report.plan.key_lifts.join(", ")}</p>
              ) : null}
            </>
          ) : secret}
        </article>
      </div>

      <LiftTrends lifts={report.lifts} days={days} />
      <WeeklyRhythm weeks={report.weekly} goal={report.adherence?.planned_sessions_per_week || null} />

      <details className="coach-block coach-more">
        <summary>{portalTx(locale, "moreDetails")}</summary>
        <h3>{portalTx(locale, "prs")}</h3>
        {report.prs === null ? secret : report.prs.length === 0 ? (
          <p className="coach-empty">{portalTx(locale, "noPrs")}</p>
        ) : (
          <ul className="coach-list">
            {report.prs.map((pr) => (
              <li key={[pr.exercise, pr.date, pr.value].join("-")}>
                <strong>{pr.exercise}</strong>
                <span className="tabular-nums">
                  {recordLabel(pr.value, pr.unit, unit, locale)} · {formatDay(pr.date, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <h3>{portalTx(locale, "injuries")}</h3>
        {injuries === null ? secret : (
          <>
            <p>{injuryListLabel(injuries.injuries, locale)}</p>
            {injuries.injury_detail ? <p className="coach-stat__meta">{injuries.injury_detail}</p> : null}
            {injuries.avoid_exercises ? (
              <p className="coach-stat__meta">
                {portalTx(locale, "avoid")}: {injuries.avoid_exercises}
              </p>
            ) : null}
          </>
        )}

        {report.readiness?.trend?.length ? (
          <>
            <h3>{portalTx(locale, "dailyReadiness")}</h3>
            <ul className="coach-trend">
              {report.readiness.trend.map((point) => (
                <li key={point.date}>
                  <span className="tabular-nums">{formatDay(point.date, locale)}</span>
                  <span className="tabular-nums">
                    {portalTx(locale, "energy")} {point.energy ?? "—"}
                  </span>
                  <span className="tabular-nums">
                    {portalTx(locale, "sleep")} {point.sleep_hours == null ? "—" : point.sleep_hours + " h"}
                  </span>
                  <span>{readinessLevel(point.readiness, locale)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {children}
      </details>
    </div>
  );
}

/** What was planned, what they did, and a note on each workout. */
export function SessionsView({
  report,
  days,
  loading,
  onDays,
  onSaveNote,
}: {
  report: AthleteReport;
  days: ReportWindow;
  loading: boolean;
  onDays: (days: ReportWindow) => void;
  onSaveNote?: (logId: number, note: string) => Promise<CoachNoteResponse>;
}) {
  const locale = useLocale();
  const unit = useUnit();
  const [showAll, setShowAll] = useState(false);
  const pva = useMemo(() => {
    const data = normalizePrescribedVsActual(report.prescribed_vs_actual);
    // The API lists the window oldest first; a coach wants the latest on top.
    return data && { ...data, sessions: [...data.sessions].sort((a, b) => b.date.localeCompare(a.date)) };
  }, [report.prescribed_vs_actual]);

  const compared = pva?.sessions ?? [];
  const visible = showAll ? compared : compared.slice(0, SESSION_PREVIEW);
  // One session opens on arrival: the newest one the athlete actually logged.
  const openIndex = compared.findIndex((row) => row.log_id);
  const known = new Set(compared.map((row) => row.log_id).filter(Boolean));
  // Workouts already listed above are not repeated.
  const others = (report.recent_sessions ?? []).filter((row) => {
    const id = sessionLogId(row, pva);
    return id == null || !known.has(id);
  });

  return (
    <div className="coach-view" aria-busy={loading}>
      <WindowPicker days={days} onDays={onDays} />
      {report.recent_sessions === null ? <p className="coach-private">{privateLabel(locale)}</p> : null}

      {pva && pva.prescribed_sessions + (pva.pending_sessions ?? 0) > 0 ? (
        <div className="coach-block coach-pva__summary">
          {pva.prescribed_sessions > 0 ? (
            <AdherenceRing value={displayPvaAdherence(pva)} label={portalTx(locale, "pvaAdherence")} />
          ) : null}
          <div>
            <h3>{portalTx(locale, "pvaAdherence")}</h3>
            <p className="tabular-nums">{planLine(pva, locale)}</p>
          </div>
        </div>
      ) : null}

      {compared.length ? (
        <div className="coach-pva__sessions">
          {visible.map((session, index) => (
            <PvaSessionCard
              key={[session.date, session.title, session.log_id ?? "na" + index].join("-")}
              defaultOpen={index === openIndex}
              session={session}
              locale={locale}
              onSaveNote={onSaveNote}
            />
          ))}
          {compared.length > SESSION_PREVIEW ? (
            <button
              type="button"
              className="btn btn--soft coach-add"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? portalTx(locale, "showFewerSessions")
                : portalTx(locale, "showAllSessions") + " (" + compared.length + ")"}
            </button>
          ) : null}
        </div>
      ) : null}

      {others.length ? (
        <article className="coach-block">
          <h3>{portalTx(locale, "sessions")}</h3>
          <ul className="coach-list coach-list--sessions">
            {others.map((session) => (
              <li key={[session.date, session.muscle_groups, session.log_id ?? "na"].join("-")}>
                <div className="coach-session">
                  <strong>{session.muscle_groups || portalTx(locale, "titleUnplanned")}</strong>
                  <span className="tabular-nums">
                    {formatDay(session.date, locale)} · {session.duration} min ·{" "}
                    {volumeLabel(session.total_volume_kg, unit, locale)}
                  </span>
                  {session.log_id && onSaveNote ? (
                    <CoachNoteComposer
                      key={[session.log_id, session.coach_note ?? "", session.coach_noted_at ?? ""].join("-")}
                      logId={session.log_id}
                      note={session.coach_note ?? null}
                      notedAt={session.coach_noted_at}
                      collapsed
                      onSave={onSaveNote}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </article>
      ) : null}

      {report.recent_sessions && !compared.length && !others.length ? (
        <p className="coach-empty">{portalTx(locale, "noSessions")}</p>
      ) : null}
    </div>
  );
}

/** What the coach already sent for the coming days. */
export function UpcomingList({ report }: { report: AthleteReport | null }) {
  const locale = useLocale();
  const rows = normalizeUpcoming(report?.upcoming_sessions);
  if (!rows.length) return null;
  return (
    <article className="coach-block coach-upcoming">
      <h3>{portalTx(locale, "upcoming")}</h3>
      <ul className="coach-list">
        {rows.map((row) => (
          <li key={[row.assignment_id, row.date].join("-")}>
            <strong>{sessionTitle(row.title, locale)}</strong>
            <span className="tabular-nums">{formatDay(row.date, locale)}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
