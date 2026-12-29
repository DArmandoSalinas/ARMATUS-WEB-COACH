"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { todayIsoDate } from "@/lib/coachPortalPlan";
import { formatAthleteGoal } from "@/lib/coachPortalPhase";
import {
  byPriority,
  signalViews,
  STATUS_LABEL,
  statusCounts,
  statusOf,
} from "@/lib/coachSignals";
import type { CoachStatus, LinkedAthlete } from "@/lib/coachPortalTypes";
import type { Locale } from "@/lib/i18n";
import { useUnit } from "./UnitToggle";

/** "3 of 4 workouts in 7 days · Last: today, Upper". */
export function weekLine(athlete: LinkedAthlete, locale: Locale): string | null {
  if (!athlete.consent.logs) return null;
  const last = athlete.last_workout;
  if (!last) return portalTx(locale, "noWorkout");
  const done = athlete.sessions_7d ?? 0;
  const goal = athlete.planned_per_week;
  const count = portalTx(locale, goal ? "weekOf" : done === 1 ? "weekOne" : "weekMany")
    .replace("{n}", String(done))
    .replace("{m}", String(goal ?? ""));
  // Spanish writes day names in lower case, English does not; "today" is lower case in both.
  const day = formatDay(last.date, locale);
  const lastDay = locale === "en" && day !== portalTx(locale, "today") ? day : day.charAt(0).toLowerCase() + day.slice(1);
  return (
    count +
    " · " +
    portalTx(locale, "lastWorkout") +
    ": " +
    lastDay +
    (last.muscle_groups ? ", " + last.muscle_groups : "")
  );
}

/** The last seven days, oldest first, with today at the end. */
function WeekDots({ days, locale }: { days: string[]; locale: Locale }) {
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
      aria-label={portalTx(locale, "trainedDays") + ": " + trained.size}
    >
      {week.map((day) => (
        <span key={day.iso} className={trained.has(day.iso) ? "is-on" : undefined}>
          {day.letter}
        </span>
      ))}
    </div>
  );
}

export function StatusPill({ athlete }: { athlete: Pick<LinkedAthlete, "status" | "consent"> }) {
  const locale = useLocale();
  const status = statusOf(athlete);
  return (
    <span className={"coach-pill coach-pill--status-" + status}>
      {status === "quiet" && !athlete.consent.logs
        ? portalTx(locale, "statusPrivate")
        : STATUS_LABEL[locale][status]}
    </span>
  );
}

export function AthleteRoster({ athletes }: { athletes: LinkedAthlete[] }) {
  const locale = useLocale();
  const unit = useUnit();
  const [filter, setFilter] = useState<CoachStatus | "all">("all");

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
      className={"coach-chip" + (active === key ? " is-on" : "")}
      aria-pressed={active === key}
      onClick={() => setFilter(key)}
    >
      {label} <span className="tabular-nums">{count}</span>
    </button>
  );

  return (
    <>
      {athletes.length > 3 && counts.length > 1 ? (
        <div className="coach-auth__tabs coach-filter" role="group" aria-label={portalTx(locale, "filterLabel")}>
          {chip("all", portalTx(locale, "filterAll"), athletes.length)}
          {counts.map((row) => chip(row.status, STATUS_LABEL[locale][row.status], row.count))}
        </div>
      ) : null}
      <div className="coach-roster">
        {visible.map((athlete) => {
          const status = statusOf(athlete);
          const views = signalViews(athlete.signals, locale, unit, athlete.consent);
          const line = weekLine(athlete, locale);
          return (
            <Link
              key={athlete.athlete_id}
              href={"/coach/" + athlete.athlete_id}
              className={"coach-card coach-card--" + status}
            >
              <div className="coach-card__head">
                <div>
                  <h2 className="coach-card__name">
                    {athlete.name?.trim() ||
                      portalTx(locale, "unnamedAthlete") + " " + athlete.athlete_id}
                  </h2>
                  <p className="coach-card__goal">
                    {formatAthleteGoal(athlete.goal, locale) || portalTx(locale, "noGoal")}
                  </p>
                </div>
                <StatusPill athlete={athlete} />
              </div>

              {views.length ? (
                <ul className="coach-signals">
                  {views.slice(0, 3).map((view) => (
                    <li key={view.code} className={"coach-signal coach-signal--" + view.tone}>
                      {view.text}
                    </li>
                  ))}
                </ul>
              ) : null}

              {athlete.trained_days ? <WeekDots days={athlete.trained_days} locale={locale} /> : null}
              {line ? <p className="coach-card__line tabular-nums">{line}</p> : null}
            </Link>
          );
        })}
      </div>
    </>
  );
}
