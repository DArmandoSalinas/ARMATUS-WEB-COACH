"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { displayShared } from "@/lib/coachPortalConsent";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { todayIsoDate } from "@/lib/coachPortalPlan";
import { formatAthleteGoal } from "@/lib/coachPortalPhase";
import { readinessLevel, rosterHasCheckin } from "@/lib/coachPortalReport";
import {
  byPriority,
  signalViews,
  STATUS_LABEL,
  statusCounts,
  statusOf,
} from "@/lib/coachSignals";
import type { CoachStatus, LinkedAthlete } from "@/lib/coachPortalTypes";

function formatPct(value: number, locale: "es" | "en"): string {
  return `${value.toLocaleString(locale === "en" ? "en-US" : "es-MX", {
    maximumFractionDigits: 1,
  })}%`;
}

function lastWorkoutLabel(
  athlete: LinkedAthlete,
  locale: "es" | "en",
): string {
  if (athlete.last_workout === null && athlete.consent.logs === false) {
    return displayShared(null, locale);
  }
  if (!athlete.last_workout) return portalTx(locale, "noWorkout");
  const w = athlete.last_workout;
  const volume =
    typeof w.total_volume_kg === "number"
      ? ` · ${Math.round(w.total_volume_kg).toLocaleString(
          locale === "en" ? "en-US" : "es-MX",
        )} kg`
      : "";
  return `${formatDay(w.date, locale)} · ${w.muscle_groups || "—"}${volume}`;
}

function readinessLabel(athlete: LinkedAthlete, locale: "es" | "en"): string {
  if (athlete.readiness === null) return displayShared(null, locale);
  if (!rosterHasCheckin(athlete.readiness)) return portalTx(locale, "noCheckins");
  const checkin = athlete.readiness.last_checkin;
  if (checkin?.readiness) {
    return `${readinessLevel(checkin.readiness, locale)} · ${formatDay(checkin.date, locale)}`;
  }
  const sleep = checkin?.sleep_hours;
  const bits = [
    sleep != null ? `${portalTx(locale, "sleep")} ${sleep} h` : null,
    checkin?.energy != null
      ? `${portalTx(locale, "energy")} ${checkin.energy}`
      : null,
  ].filter(Boolean);
  return bits.join(" · ") || portalTx(locale, "noCheckins");
}

/** The last seven days, oldest first, with today at the end. */
function WeekDots({ days, locale }: { days: string[]; locale: "es" | "en" }) {
  const trained = new Set(days);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return {
      iso: todayIsoDate(d),
      letter: d.toLocaleDateString(locale === "en" ? "en-US" : "es-MX", { weekday: "narrow" }),
    };
  });
  return (
    <div
      className="coach-dots"
      role="img"
      aria-label={`${portalTx(locale, "trainedDays")}: ${trained.size}`}
    >
      {week.map((day) => (
        <span key={day.iso} className={trained.has(day.iso) ? "is-on" : undefined}>
          {day.letter}
        </span>
      ))}
    </div>
  );
}

export function AthleteRoster({ athletes }: { athletes: LinkedAthlete[] }) {
  const locale = useLocale();
  const [filter, setFilter] = useState<CoachStatus | "all">("all");

  if (athletes.length === 0) {
    return <p className="coach-empty">{portalTx(locale, "rosterEmpty")}</p>;
  }

  const counts = statusCounts(athletes);
  // The chosen group can empty out after a refresh; show everyone then.
  const active = counts.some((row) => row.status === filter) ? filter : "all";
  const visible = byPriority(athletes).filter(
    (row) => active === "all" || statusOf(row) === active,
  );
  const chip = (key: CoachStatus | "all", label: string, count: number) => (
    <button
      key={key}
      type="button"
      className={`coach-chip${active === key ? " is-on" : ""}`}
      aria-pressed={active === key}
      onClick={() => setFilter(key)}
    >
      {label} <span className="tabular-nums">{count}</span>
    </button>
  );

  return (
    <>
    {counts.length > 1 ? (
      <div className="coach-auth__tabs coach-filter" role="group" aria-label={portalTx(locale, "filterLabel")}>
        {chip("all", portalTx(locale, "filterAll"), athletes.length)}
        {counts.map((row) => chip(row.status, STATUS_LABEL[locale][row.status], row.count))}
      </div>
    ) : null}
    <div className="coach-roster">
      {visible.map((athlete) => {
        const status = statusOf(athlete);
        const views = signalViews(athlete.signals, locale);
        return (
          <article
            key={athlete.athlete_id}
            className={`coach-card coach-card--${status}`}
          >
            <div className="coach-card__head">
              <div>
                <h2 className="coach-card__name">
                  {athlete.name?.trim() ||
                    `${portalTx(locale, "unnamedAthlete")} ${athlete.athlete_id}`}
                </h2>
                <p className="coach-card__goal">
                  {formatAthleteGoal(athlete.goal, locale) || portalTx(locale, "noGoal")}
                </p>
              </div>
              <span className={`coach-pill coach-pill--status-${status}`}>
                {status === "quiet" && !athlete.consent.logs
                  ? portalTx(locale, "statusPrivate")
                  : STATUS_LABEL[locale][status]}
              </span>
            </div>

            {views.length ? (
              <ul className="coach-signals">
                {views.slice(0, 3).map((view) => (
                  <li key={view.code} className={`coach-signal coach-signal--${view.tone}`}>
                    {view.text}
                  </li>
                ))}
              </ul>
            ) : status === "on_track" ? (
              <p className="coach-help">{portalTx(locale, "goodToGo")}</p>
            ) : null}

            {athlete.trained_days ? <WeekDots days={athlete.trained_days} locale={locale} /> : null}

            <dl className="coach-metrics">
              <div>
                <dt>{portalTx(locale, "adherence7")}</dt>
                <dd className="tabular-nums">
                  {displayShared(athlete.adherence_7d_pct, locale, (n) =>
                    formatPct(n, locale),
                  )}
                </dd>
              </div>
              <div>
                <dt>{portalTx(locale, "sessions7")}</dt>
                <dd className="tabular-nums">
                  {displayShared(athlete.sessions_7d, locale)}
                </dd>
              </div>
              <div>
                <dt>{portalTx(locale, "lastWorkout")}</dt>
                <dd>{lastWorkoutLabel(athlete, locale)}</dd>
              </div>
              <div>
                <dt>{portalTx(locale, "readiness")}</dt>
                <dd>{readinessLabel(athlete, locale)}</dd>
              </div>
            </dl>

            <Link
              href={`/coach/${athlete.athlete_id}`}
              className="btn btn--soft coach-card__open"
            >
              {portalTx(locale, "openAthlete")}
            </Link>
          </article>
        );
      })}
    </div>
    </>
  );
}
