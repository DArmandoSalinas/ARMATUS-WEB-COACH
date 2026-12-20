"use client";

import { useLocale } from "@/components/LocaleToggle";
import {
  displayShared,
  injuryListLabel,
  privateLabel,
} from "@/lib/coachPortalConsent";
import { portalTx } from "@/lib/coachPortalCopy";
import type { AthleteReport, ReportWindow } from "@/lib/coachPortalTypes";

const WINDOWS: ReportWindow[] = [7, 30, 90];

function trendLabel(trend: string, locale: "es" | "en"): string {
  if (trend === "up") return portalTx(locale, "trendUp");
  if (trend === "down") return portalTx(locale, "trendDown");
  return portalTx(locale, "trendFlat");
}

export function AthleteReportPanel({
  report,
  days,
  loading,
  onDays,
}: {
  report: AthleteReport | null;
  days: ReportWindow;
  loading: boolean;
  onDays: (days: ReportWindow) => void;
}) {
  const locale = useLocale();

  return (
    <section className="coach-report">
      <div className="coach-report__bar">
        <h2>{portalTx(locale, "report")}</h2>
        <div className="coach-auth__tabs" role="tablist" aria-label={portalTx(locale, "report")}>
          {WINDOWS.map((window) => (
            <button
              key={window}
              type="button"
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
                    {Math.round(report.volume.total_volume_kg).toLocaleString()} kg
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
                <p className="coach-private">{privateLabel(locale)}</p>
              )}
            </article>

            <article className="coach-stat">
              <h3>{portalTx(locale, "plan")}</h3>
              {report.plan ? (
                <>
                  <p className="coach-stat__value">
                    {report.plan.has_plan
                      ? report.plan.phase || portalTx(locale, "plan")
                      : "—"}
                  </p>
                  <p className="coach-stat__meta">
                    {report.plan.key_lifts.length
                      ? report.plan.key_lifts.join(", ")
                      : portalTx(locale, "keyLifts")}
                  </p>
                </>
              ) : (
                <p className="coach-private">{privateLabel(locale)}</p>
              )}
            </article>
          </div>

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
                <ul className="coach-list">
                  {report.recent_sessions.map((session) => (
                    <li key={`${session.date}-${session.muscle_groups}`}>
                      <strong>{session.muscle_groups || session.session_kind}</strong>
                      <span className="tabular-nums">
                        {session.date} · {session.duration} min · {Math.round(session.total_volume_kg)} kg
                      </span>
                    </li>
                  ))}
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
