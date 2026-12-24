"use client";

import { useMemo, useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import {
  displayShared,
  injuryListLabel,
  privateLabel,
} from "@/lib/coachPortalConsent";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay, formatRange, formatStamp } from "@/lib/coachPortalDates";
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
  PvaSession,
  ReportWindow,
} from "@/lib/coachPortalTypes";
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
  const sourceKey = sessionSourceCopyKey(session.source);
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
                    <th>{portalTx(locale, "target")}</th>
                    <th>{portalTx(locale, "logged")}</th>
                    <th>{portalTx(locale, "detail")}</th>
                  </tr>
                </thead>
                <tbody>
                  {session.exercises.map((exercise, index) => (
                    <tr key={`${index}-${exercise.name}`}>
                      <td data-label={portalTx(locale, "exercise")}>{exercise.name}</td>
                      <td className="tabular-nums" data-label={portalTx(locale, "target")}>
                        {exercise.prescribed_sets == null && !exercise.prescribed_reps
                          ? "—"
                          : formatLoad(
                              exercise.prescribed_sets,
                              exercise.prescribed_reps,
                              exercise.prescribed_weight,
                              exercise.prescribed_unit,
                            )}
                      </td>
                      <td className="tabular-nums" data-label={portalTx(locale, "logged")}>
                        {exercise.actual_sets ? formatActualLoad(exercise) : "—"}
                      </td>
                      <td data-label={portalTx(locale, "detail")}>
                        <span className={statusClass(exercise.status)}>
                          {portalTx(locale, exerciseStatusCopyKey(exercise.status))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="coach-empty">—</p>
          )}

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

export function AthleteReportPanel({
  report,
  days,
  loading,
  onDays,
  onSaveNote,
}: {
  report: AthleteReport | null;
  days: ReportWindow;
  loading: boolean;
  onDays: (days: ReportWindow) => void;
  onSaveNote?: (logId: number, note: string) => Promise<CoachNoteResponse>;
}) {
  const locale = useLocale();
  const pva = useMemo(
    () => {
      const data = normalizePrescribedVsActual(report?.prescribed_vs_actual);
      // The API lists the window oldest first; a coach wants the latest on top.
      return (
        data && {
          ...data,
          sessions: [...data.sessions].sort((a, b) => b.date.localeCompare(a.date)),
        }
      );
    },
    [report?.prescribed_vs_actual],
  );

  const upcoming = useMemo(
    () => normalizeUpcoming(report?.upcoming_sessions),
    [report?.upcoming_sessions],
  );
  const [showAll, setShowAll] = useState(false);
  const pvaLogIds = useMemo(
    () => new Set((pva?.sessions ?? []).map((row) => row.log_id).filter(Boolean)),
    [pva],
  );
  const visible = showAll ? pva?.sessions : pva?.sessions.slice(0, SESSION_PREVIEW);
  // One session opens on arrival: the newest one the athlete actually logged.
  const openIndex = pva?.sessions.findIndex((row) => row.log_id) ?? -1;

  return (
    <section className="coach-report">
      <div className="coach-report__bar">
        <h2>{portalTx(locale, "report")}</h2>
        <div className="coach-auth__tabs" role="tablist" aria-label={portalTx(locale, "report")}>
          {WINDOWS.map((window) => (
            <button
              key={window}
              type="button"
              role="tab"
              aria-selected={days === window}
              className={`coach-chip${days === window ? " is-on" : ""}`}
              onClick={() => onDays(window)}
            >
              {portalTx(locale, window === 7 ? "days7" : window === 30 ? "days30" : "days90")}
            </button>
          ))}
        </div>
      </div>

      {loading ? <div className="loading-core coach-report__spin" /> : null}

      {!loading && report ? (
        <>
          <p className="coach-report__period tabular-nums">
            {formatRange(report.period_start, report.period_end, locale)}
          </p>

          <div className="coach-report__grid">
            <article className="coach-stat">
              <h3>{portalTx(locale, "adherence")}</h3>
              {report.adherence ? (
                <>
                  <p className="coach-stat__value tabular-nums">
                    {displayShared(report.adherence.rate_pct, locale, (n) => `${n}%`)}
                  </p>
                  <p className="coach-stat__meta tabular-nums">
                    {portalTx(locale, "completed")}: {report.adherence.sessions_completed ?? "—"}
                    {" · "}
                    {portalTx(locale, "expected")}: {report.adherence.expected_sessions ?? "—"}
                    {" · "}
                    {portalTx(locale, "streak")}: {report.adherence.week_streak ?? "—"}{" "}
                    {portalTx(locale, "weeksShort")}
                  </p>
                </>
              ) : (
                <p className="coach-private">{privateLabel(locale)}</p>
              )}
            </article>

            <article className="coach-stat">
              <h3>{portalTx(locale, "volume")}</h3>
              {report.volume ? (
                <>
                  <p className="coach-stat__value tabular-nums">
                    {Math.round(report.volume.total_volume_kg).toLocaleString(
                      locale === "en" ? "en-US" : "es-MX",
                    )}{" "}
                    kg
                  </p>
                  <p className="coach-stat__meta tabular-nums">
                    {report.volume.total_sets} {portalTx(locale, "setsTotal")}
                    {" · "}
                    {report.volume.total_minutes} {portalTx(locale, "minutes")}
                    {" · "}
                    {trendLabel(report.volume.trend, locale)}
                  </p>
                </>
              ) : (
                <p className="coach-private">{privateLabel(locale)}</p>
              )}
            </article>

            <article className="coach-stat">
              <h3>{portalTx(locale, "readiness")}</h3>
              {report.readiness ? (
                reportHasCheckins(report.readiness) ? (
                  <>
                    <p className="coach-stat__value tabular-nums">
                      {report.readiness.avg_energy ?? "—"}
                      <small> {portalTx(locale, "avgEnergy")}</small>
                    </p>
                    <p className="coach-stat__meta tabular-nums">
                      {portalTx(locale, "sleep")}: {report.readiness.avg_sleep_hours == null ? "—" : `${report.readiness.avg_sleep_hours} h`}
                      {" · "}
                      {portalTx(locale, "stress")}: {levelLabel(report.readiness.stress_level, locale)}
                      {" · "}
                      {portalTx(locale, "checkins")}: {report.readiness.checkin_count}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="coach-stat__value">{portalTx(locale, "noCheckins")}</p>
                    <p className="coach-stat__meta tabular-nums">
                      {portalTx(locale, "checkins")}: 0
                    </p>
                  </>
                )
              ) : (
                <p className="coach-private">{privateLabel(locale)}</p>
              )}
            </article>

            <article className="coach-stat">
              <h3>{portalTx(locale, "plan")}</h3>
              {report.plan ? (
                <>
                  <p className="coach-stat__value">
                    {formatPlanSummary(report.plan, locale, {
                      activePlan: portalTx(locale, "activePlan"),
                      noPlan: portalTx(locale, "noPlan"),
                    })}
                  </p>
                  {report.plan.has_plan ? (
                    <p className="coach-stat__meta">
                      {report.plan.key_lifts.length
                        ? report.plan.key_lifts.join(", ")
                        : formatStamp(report.plan.generated_at, locale)}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="coach-private">{privateLabel(locale)}</p>
              )}
            </article>
          </div>

          <WeeklyRhythm
            weeks={report.weekly}
            goal={report.adherence?.planned_sessions_per_week || null}
          />
          <LiftTrends lifts={report.lifts} />

          {upcoming.length ? (
            <article className="coach-block coach-upcoming">
              <h3>{portalTx(locale, "upcoming")}</h3>
              <ul className="coach-list">
                {upcoming.map((row) => (
                  <li key={`${row.assignment_id}-${row.date}`}>
                    <div>
                      <strong>{sessionTitle(row.title, locale)}</strong>
                      <p className="coach-stat__meta">
                        {[
                          row.focus,
                          row.exercise_count
                            ? `${row.exercise_count} ${portalTx(
                                locale,
                                row.exercise_count === 1 ? "exerciseOne" : "exerciseMany",
                              )}`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {row.notes ? <p className="coach-note__body">{row.notes}</p> : null}
                    </div>
                    <span className="coach-pill coach-pill--muted">
                      {formatDay(row.date, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}

          {pva ? (
            <article className="coach-block coach-pva" id="sessions">
              <h3>{portalTx(locale, "prescribedVsActual")}</h3>
              <div className="coach-pva__summary">
                <AdherenceRing
                  value={displayPvaAdherence(pva)}
                  label={portalTx(locale, "pvaAdherence")}
                />
                <div className="coach-pva__kpis">
                  <p className="coach-pva__label">{portalTx(locale, "pvaAdherence")}</p>
                  <dl className="coach-pva__counts">
                    <div>
                      <dt>{portalTx(locale, "prescribed")}</dt>
                      <dd className="tabular-nums">{pva.prescribed_sessions}</dd>
                    </div>
                    <div>
                      <dt>{portalTx(locale, "completed")}</dt>
                      <dd className="tabular-nums">{pva.completed_sessions}</dd>
                    </div>
                    <div>
                      <dt>{portalTx(locale, "partial")}</dt>
                      <dd className="tabular-nums">{pva.partial_sessions}</dd>
                    </div>
                    <div>
                      <dt>{portalTx(locale, "missed")}</dt>
                      <dd className="tabular-nums">{pva.missed_sessions}</dd>
                    </div>
                    {pva.pending_sessions ? (
                      <div>
                        <dt>{portalTx(locale, "pending")}</dt>
                        <dd className="tabular-nums">{pva.pending_sessions}</dd>
                      </div>
                    ) : null}
                  </dl>
                </div>
              </div>

              {pva.sessions.length === 0 ? (
                <p className="coach-empty">{portalTx(locale, "pvaEmpty")}</p>
              ) : (
                <div className="coach-pva__sessions">
                  {(visible ?? []).map((session, index) => (
                    <PvaSessionCard
                      key={`${session.date}-${session.title}-${session.log_id ?? `na${index}`}`}
                      defaultOpen={index === openIndex}
                      session={session}
                      locale={locale}
                      onSaveNote={onSaveNote}
                    />
                  ))}
                  {pva.sessions.length > SESSION_PREVIEW ? (
                    <button
                      type="button"
                      className="btn btn--soft coach-add"
                      onClick={() => setShowAll((prev) => !prev)}
                    >
                      {showAll
                        ? portalTx(locale, "showFewerSessions")
                        : `${portalTx(locale, "showAllSessions")} (${pva.sessions.length})`}
                    </button>
                  ) : null}
                </div>
              )}
            </article>
          ) : null}

          <div className="coach-split">
            <article className="coach-block">
              <h3>{portalTx(locale, "prs")}</h3>
              {report.prs === null ? (
                <p className="coach-private">{privateLabel(locale)}</p>
              ) : report.prs.length === 0 ? (
                <p className="coach-empty">{portalTx(locale, "noPrs")}</p>
              ) : (
                <ul className="coach-list">
                  {report.prs.map((pr) => (
                    <li key={`${pr.exercise}-${pr.date}-${pr.value}`}>
                      <strong>{pr.exercise}</strong>
                      <span className="tabular-nums">
                        {pr.value} {pr.unit} · {formatDay(pr.date, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="coach-block">
              <h3>{portalTx(locale, "sessions")}</h3>
              {report.recent_sessions === null ? (
                <p className="coach-private">{privateLabel(locale)}</p>
              ) : report.recent_sessions.length === 0 ? (
                <p className="coach-empty">{portalTx(locale, "noSessions")}</p>
              ) : (
                <ul className="coach-list coach-list--sessions">
                  {report.recent_sessions.map((session) => {
                    const logId = sessionLogId(session, pva);
                    const note =
                      session.coach_note ??
                      pva?.sessions.find((row) => row.log_id === logId)?.coach_note ??
                      null;
                    const notedAt =
                      session.coach_noted_at ??
                      pva?.sessions.find((row) => row.log_id === logId)?.coach_noted_at ??
                      null;
                    // Notes already live in the comparison above; do not repeat the editor.
                    const noteAbove = logId != null && pvaLogIds.has(logId);
                    return (
                      <li key={`${session.date}-${session.muscle_groups}-${logId ?? "na"}`}>
                        <div className="coach-session">
                          <strong>{session.muscle_groups || portalTx(locale, "titleUnplanned")}</strong>
                          <span className="tabular-nums">
                            {formatDay(session.date, locale)} · {session.duration} min ·{" "}
                            {Math.round(session.total_volume_kg).toLocaleString(
                              locale === "en" ? "en-US" : "es-MX",
                            )}{" "}
                            kg
                          </span>
                          {noteAbove ? null : logId && onSaveNote ? (
                            <CoachNoteComposer
                              key={`${logId}-${note ?? ""}-${notedAt ?? ""}`}
                              logId={logId}
                              note={note}
                              notedAt={notedAt}
                              collapsed
                              onSave={onSaveNote}
                            />
                          ) : note ? (
                            <p className="coach-note__body">{note}</p>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          </div>

          {report.readiness?.trend?.length ? (
            <article className="coach-block">
              <h3>{portalTx(locale, "readiness")}</h3>
              <ul className="coach-trend">
                {report.readiness.trend.map((point) => (
                  <li key={point.date}>
                    <span className="tabular-nums">{formatDay(point.date, locale)}</span>
                    <span className="tabular-nums">
                      {portalTx(locale, "energy")} {point.energy ?? "—"}
                    </span>
                    <span className="tabular-nums">
                      {portalTx(locale, "sleep")} {point.sleep_hours == null ? "—" : `${point.sleep_hours} h`}
                    </span>
                    <span>{readinessLevel(point.readiness, locale)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}

          <article className="coach-block">
            <h3>{portalTx(locale, "injuries")}</h3>
            {report.injuries === null ? (
              <p className="coach-private">{privateLabel(locale)}</p>
            ) : (
              <>
                <p>{injuryListLabel(report.injuries.injuries, locale)}</p>
                {report.injuries.injury_detail ? (
                  <p className="coach-stat__meta">
                    {portalTx(locale, "detail")}: {report.injuries.injury_detail}
                  </p>
                ) : null}
                {report.injuries.avoid_exercises ? (
                  <p className="coach-stat__meta">
                    {portalTx(locale, "avoid")}: {report.injuries.avoid_exercises}
                  </p>
                ) : null}
              </>
            )}
          </article>
        </>
      ) : null}
    </section>
  );
}
