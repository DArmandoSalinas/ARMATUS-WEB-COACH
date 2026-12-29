"use client";

import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { signalViews } from "@/lib/coachSignals";
import { formatNumber, loadLabel, nextToUnit } from "@/lib/weightUnit";
import type { AthleteReport, LiftTrend, WeekRhythm } from "@/lib/coachPortalTypes";
import { useUnit } from "./UnitToggle";

/** The few things to act on, before any numbers. */
export function FocusCard({
  report,
  onAction,
}: {
  report: AthleteReport;
  onAction: (action: "assign" | "sessions") => void;
}) {
  const locale = useLocale();
  const views = signalViews(report.signals, locale, useUnit(), report.consent);
  if (!views.length) return null;
  return (
    <section className="coach-block coach-focus" aria-labelledby="coach-focus-title">
      <h2 id="coach-focus-title">{portalTx(locale, "focusTitle")}</h2>
      <ul>
        {views.map((view) => (
          <li key={view.code} className={`coach-focus__item coach-focus__item--${view.tone}`}>
            <div>
              <strong>{view.text}</strong>
              <p>{view.next}</p>
            </div>
            {view.action ? (
              <button
                type="button"
                className="btn btn--soft"
                onClick={() => view.action && onAction(view.action)}
              >
                {portalTx(locale, view.action === "assign" ? "goAssign" : "goSessions")}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const clean = values.filter((value) => Number.isFinite(value));
  if (clean.length < 2) return null;
  const lo = Math.min(...clean);
  const span = Math.max(...clean) - lo;
  const pts = clean.map((v, i) => [
    4 + (i * 92) / (clean.length - 1),
    span ? 26 - ((v - lo) / span) * 20 : 16,
  ]);
  const [x, y] = pts[pts.length - 1];
  return (
    <svg className="coach-spark" viewBox="0 0 100 32" aria-hidden="true">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} />
      <circle cx={x} cy={y} r="3.5" />
    </svg>
  );
}

function changeLabel(change: number, locale: "es" | "en"): string {
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";
  return `${sign}${formatNumber(Math.abs(change), locale)}%`;
}

export function LiftTrends({ lifts, days }: { lifts: LiftTrend[] | null | undefined; days: number }) {
  const locale = useLocale();
  const unit = useUnit();
  if (!lifts) return null;
  return (
    <article className="coach-block">
      <h3>{portalTx(locale, "liftsTitle")}</h3>
      <p className="coach-help">{portalTx(locale, "liftsHelp").replace("{n}", String(Math.max(days, 30)))}</p>
      {lifts.length === 0 ? (
        <p className="coach-empty">{portalTx(locale, "liftsEmpty")}</p>
      ) : (
        <ul className="coach-lifts">
          {lifts.map((lift) => {
            const change = Number.isFinite(lift.change_pct) ? (lift.change_pct as number) : 0;
            const tone = lift.stalled ? "warn" : change >= 1 ? "good" : "flat";
            const lastWeight = lift.last?.weight_kg;
            const lastReps = lift.last?.reps;
            return (
              <li key={lift.key || lift.name} className={`coach-lift coach-lift--${tone}`}>
                <div className="coach-lift__name">
                  <strong>{lift.name}</strong>
                  <span>
                    {lift.stalled ? portalTx(locale, "liftStalled") : changeLabel(change, locale)}
                    {" · "}
                    {lift.sessions ?? 0} {portalTx(locale, "liftSessions")}
                  </span>
                </div>
                <Sparkline values={(lift.points ?? []).map((p) => p.e1rm)} />
                <dl>
                  <div>
                    <dt>{portalTx(locale, "liftLast")}</dt>
                    <dd className="tabular-nums">
                      {lastWeight == null ? "—" : `${loadLabel(lastWeight, unit, locale)} × ${lastReps ?? "—"}`}
                    </dd>
                  </div>
                  {lift.next && lastWeight != null ? (
                    <div>
                      <dt>{portalTx(locale, "liftNext")}</dt>
                      <dd className="tabular-nums">
                        {formatNumber(nextToUnit(lift.next.change === "reps" ? lastWeight : lift.next.weight_kg, lastWeight, unit), locale)} {unit} × {lift.next.reps}
                        {lift.next.change === "reps" ? ` ${portalTx(locale, "liftEverySet")}` : ""}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

export function WeeklyRhythm({
  weeks,
  goal,
}: {
  weeks: WeekRhythm[] | null | undefined;
  goal: number | null;
}) {
  const locale = useLocale();
  if (!weeks?.length || !weeks.some((w) => w.sessions)) return null;
  const top = Math.max(goal ?? 0, ...weeks.map((w) => (Number.isFinite(w.sessions) ? w.sessions : 0)), 1);
  return (
    <article className="coach-block">
      <h3>{portalTx(locale, "rhythmTitle")}</h3>
      <p className="coach-help">
        {goal
          ? portalTx(locale, "rhythmHelp").replace("{n}", String(goal))
          : portalTx(locale, "rhythmHelpNoGoal")}
      </p>
      <ol className="coach-rhythm">
        {weeks.map((week, i) => {
          const met = goal ? week.sessions >= goal : week.sessions > 0;
          const now = i === weeks.length - 1;
          return (
            <li
              key={week.week_start}
              className={met ? "is-met" : undefined}
              aria-label={`${formatDay(week.week_start, locale)}: ${week.sessions}`}
            >
              <span className="coach-rhythm__n tabular-nums">{Number.isFinite(week.sessions) ? week.sessions : 0}</span>
              <span className="coach-rhythm__bar">
                <span style={{ height: `${((Number.isFinite(week.sessions) ? week.sessions : 0) / top) * 100}%` }} />
              </span>
              <span className="coach-rhythm__label tabular-nums">
                {now
                  ? portalTx(locale, "rhythmNow")
                  : new Date(`${week.week_start}T12:00:00`).toLocaleDateString(
                      locale === "en" ? "en-US" : "es-MX",
                      { day: "numeric", month: "short" },
                    )}
              </span>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
