"use client";

import { useMemo, useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import {
  displayShared,
  injuryListLabel,
  privateLabel,
} from "@/lib/coachPortalConsent";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatPlanSummary } from "@/lib/coachPortalPhase";
import {
  displayPvaAdherence,
  exerciseStatusCopyKey,
  formatActualLoad,
  formatLoad,
  normalizePrescribedVsActual,
  reportHasCheckins,
  sessionLogId,
  sessionStatusCopyKey,
} from "@/lib/coachPortalReport";
import type {
  AthleteReport,
  CoachNoteResponse,
  PvaSession,
  ReportWindow,
} from "@/lib/coachPortalTypes";
import { CoachNoteComposer } from "./CoachNoteComposer";

const WINDOWS: ReportWindow[] = [7, 30, 90];

function trendLabel(trend: string, locale: "es" | "en"): string {
  if (trend === "up") return portalTx(locale, "trendUp");
  if (trend === "down") return portalTx(locale, "trendDown");
  return portalTx(locale, "trendFlat");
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
}: {
  session: PvaSession;
  locale: "es" | "en";
  onSaveNote?: (logId: number, note: string) => Promise<CoachNoteResponse>;
}) {
  const [open, setOpen] = useState(session.status === "partial" || session.status === "missed");
  return (
    <article className="coach-pva-session">
      <button
        type="button"
        className="coach-pva-session__toggle"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>
          <strong>{session.title}</strong>
          <span className="coach-stat__meta tabular-nums">
            {session.date}
            {session.source ? ` · ${session.source}` : ""}
          </span>
        </span>
        <span className="coach-pva-session__aside">
          <span className={statusClass(session.status)}>
            {portalTx(locale, sessionStatusCopyKey(session.status))}
          </span>
          <span className="coach-pva-session__hint">
            {portalTx(locale, open ? "collapseSession" : "expandSession")}
          </span>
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
                  {session.exercises.map((exercise) => (
                    <tr key={`${session.date}-${exercise.name}`}>
                      <td data-label={portalTx(locale, "exercise")}>{exercise.name}</td>
                      <td className="tabular-nums" data-label={portalTx(locale, "target")}>
                        {formatLoad(
                          exercise.prescribed_sets,
                          exercise.prescribed_reps,
                          exercise.prescribed_weight,
                          exercise.prescribed_unit,
                        )}
                      </td>
                      <td className="tabular-nums" data-label={portalTx(locale, "logged")}>
                        {formatActualLoad(exercise)}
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
            <p className="coach-empty">{portalTx(locale, "pvaEmpty")}</p>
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
              coachName={session.coach_name}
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
    () => normalizePrescribedVsActual(report?.prescribed_vs_actual),
    [report?.prescribed_vs_actual],
  );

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
            {report.period_start} → {report.period_end}
          </p>

          <div className="coach-report__grid">
            <article className="coach-stat">
              <h3>{portalTx(locale, "adherence7").replace("7d", `${days}d`)}</h3>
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
                    {portalTx(locale, "streak")}: {report.adherence.current_streak ?? "—"}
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
                      {report.readiness.avg_energy ?? "—"} {portalTx(locale, "energy")}
                    </p>
                    <p className="coach-stat__meta tabular-nums">
                      {portalTx(locale, "sleep")}: {report.readiness.avg_sleep_hours ?? "—"}h
                      {" · "}
                      {portalTx(locale, "stress")}: {report.readiness.stress_level ?? "—"}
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
                  <p className="coach-stat__meta">
                    {report.plan.has_plan
                      ? report.plan.key_lifts.length
                        ? report.plan.key_lifts.join(", ")
                        : report.plan.generated_at
                          ? report.plan.generated_at.slice(0, 10)
                          : portalTx(locale, "activePlan")
                      : portalTx(locale, "noPlan")}
                  </p>
                </>
              ) : (
                <p className="coach-private">{privateLabel(locale)}</p>
              )}
            </article>
          </div>

          {pva ? (
            <article className="coach-block coach-pva">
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
                  </dl>
                </div>
              </div>

              {pva.sessions.length === 0 ? (
                <p className="coach-empty">{portalTx(locale, "pvaEmpty")}</p>
              ) : (
                <div className="coach-pva__sessions">
                  {pva.sessions.map((session) => (
                    <PvaSessionCard
                      key={`${session.date}-${session.title}-${session.log_id ?? "na"}`}
                      session={session}
                      locale={locale}
                      onSaveNote={onSaveNote}
                    />
                  ))}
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
                        {pr.value} {pr.unit} · {pr.date}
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
                    return (
                      <li key={`${session.date}-${session.muscle_groups}-${logId ?? "na"}`}>
                        <div className="coach-session">
                          <strong>{session.muscle_groups || session.session_kind}</strong>
                          <span className="tabular-nums">
                            {session.date} · {session.duration} min · {Math.round(session.total_volume_kg)} kg
                          </span>
                          {logId && onSaveNote ? (
                            <CoachNoteComposer
                              key={`${logId}-${note ?? ""}-${notedAt ?? ""}`}
                              logId={logId}
                              note={note}
                              notedAt={notedAt}
                              coachName={session.coach_name}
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
                    <span className="tabular-nums">{point.date}</span>
                    <span className="tabular-nums">
                      {portalTx(locale, "energy")} {point.energy ?? "—"}
                    </span>
                    <span className="tabular-nums">
                      {portalTx(locale, "sleep")} {point.sleep_hours ?? "—"}h
                    </span>
                    <span>{point.readiness || "—"}</span>
                  </li>
                ))}
              </ul>
            </article>
          ) : report.readiness === null ? (
            <article className="coach-block">
              <h3>{portalTx(locale, "readiness")}</h3>
              <p className="coach-private">{privateLabel(locale)}</p>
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
