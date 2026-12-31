"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { todayIsoDate } from "@/lib/coachPortalPlan";
import { formatAthleteGoal } from "@/lib/coachPortalPhase";
import {
  matchesFilter,
  matchesSearch,
  ROSTER_FILTERS,
  rosterAction,
  type RosterFilter,
} from "@/lib/coachRoster";
import { byPriority, signalViews, STATUS_LABEL, statusCounts, statusOf } from "@/lib/coachSignals";
import type { LinkedAthlete } from "@/lib/coachPortalTypes";
import type { Locale } from "@/lib/i18n";
import { useUnit } from "./UnitToggle";

/** Fewer athletes than this fit on one screen; search and filters would be noise. */
const TOOLS_FROM = 4;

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
function WeekStrip({ athlete, locale }: { athlete: LinkedAthlete; locale: Locale }) {
  const line = weekLine(athlete, locale);
  if (!line) return null;
  if (!athlete.last_workout || !athlete.trained_days) return <p className="roster-week__none">{line}</p>;
  const trained = new Set(athlete.trained_days);
  // The roster names one missed day, the latest; the reason line gives the total.
  const missed = athlete.signals?.find((signal) => signal.code === "missed_sessions")?.params?.date;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const iso = todayIsoDate(d);
    return {
      iso,
      letter: d.toLocaleDateString(locale === "en" ? "en-US" : "es-MX", { weekday: "narrow" }),
      state: trained.has(iso) ? "is-on" : iso === missed ? "is-missed" : undefined,
    };
  });
  return (
    <div className="roster-week" role="img" aria-label={line ?? undefined} title={line ?? undefined}>
      <span className="roster-week__days">
        {week.map((day) => (
          <span key={day.iso} className={day.state}>
            {day.state === "is-missed" ? "×" : day.letter}
          </span>
        ))}
      </span>
      <span className="roster-week__count tabular-nums">
        {athlete.sessions_7d ?? 0}
        {athlete.planned_per_week ? "/" + athlete.planned_per_week : ""}
      </span>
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

function RosterRow({ athlete }: { athlete: LinkedAthlete }) {
  const locale = useLocale();
  const unit = useUnit();
  const [main, ...rest] = signalViews(athlete.signals, locale, unit, athlete.consent);
  const action = rosterAction(athlete);
  const name =
    athlete.name?.trim() || portalTx(locale, "unnamedAthlete") + " " + athlete.athlete_id;
  return (
    <li className={"roster-row roster-row--" + statusOf(athlete)}>
      <div className="roster-row__who">
        <h3>
          <Link href={"/coach/" + athlete.athlete_id}>{name}</Link>
        </h3>
        <p>{formatAthleteGoal(athlete.goal, locale) || portalTx(locale, "noGoal")}</p>
      </div>
      <div className="roster-row__why">
        {main ? (
          <p className={"roster-why roster-why--" + main.tone}>{main.text}</p>
        ) : !athlete.consent.logs ? (
          <p className="roster-why">{portalTx(locale, "statusPrivate")}</p>
        ) : null}
        {rest.length ? (
          <p className="roster-row__also">{rest.slice(0, 2).map((view) => view.text).join(" · ")}</p>
        ) : null}
      </div>
      <WeekStrip athlete={athlete} locale={locale} />
      <Link
        href={action.href}
        className={"roster-row__act" + (action.label === "actOpen" ? " is-quiet" : "")}
        aria-label={portalTx(locale, action.label) + ": " + name}
      >
        {portalTx(locale, action.label)}
      </Link>
    </li>
  );
}

export function AthleteRoster({ athletes }: { athletes: LinkedAthlete[] }) {
  const locale = useLocale();
  const [filter, setFilter] = useState<RosterFilter>("all");
  const [query, setQuery] = useState("");

  const filters = ROSTER_FILTERS.map((row) => ({
    ...row,
    count: athletes.filter((athlete) => matchesFilter(athlete, row.key)).length,
  })).filter((row) => row.count > 0);
  // The chosen group can empty out after a refresh; show everyone then.
  const active = filters.some((row) => row.key === filter) ? filter : "all";
  const visible = byPriority(athletes).filter(
    (athlete) => matchesFilter(athlete, active) && matchesSearch(athlete, query),
  );
  const narrowed = active !== "all" || query.trim() !== "";
  const assignable = visible.filter((athlete) => athlete.consent.plan !== false);
  const several =
    narrowed && assignable.length
      ? "/coach/assign?ids=" + assignable.map((athlete) => athlete.athlete_id).join(",")
      : "/coach/assign";

  return (
    <div className="roster">
      {athletes.length >= TOOLS_FROM ? (
        <div className="roster-tools">
          <label className="roster-search">
            <span className="sr-only">{portalTx(locale, "searchAthlete")}</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.5" />
              <path d="m13 13 4.5 4.5" />
            </svg>
            <input
              type="search"
              value={query}
              autoComplete="off"
              placeholder={portalTx(locale, "searchAthlete")}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <Link href={several} className="btn btn--primary roster-several">
            {narrowed && assignable.length > 1
              ? portalTx(locale, "assignThese").replace("{n}", String(assignable.length))
              : portalTx(locale, "assignSeveral")}
          </Link>
          <div className="roster-filters" role="group" aria-label={portalTx(locale, "filterLabel")}>
            {filters.map((row) => (
              <button
                key={row.key}
                type="button"
                className={"roster-filter" + (active === row.key ? " is-on" : "")}
                aria-pressed={active === row.key}
                onClick={() => setFilter(row.key)}
              >
                {portalTx(locale, row.label)} <span className="tabular-nums">{row.count}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div className="roster-empty" role="status">
          <p>{portalTx(locale, "noMatches")}</p>
          <button
            type="button"
            className="btn btn--soft"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            {portalTx(locale, "showEveryone")}
          </button>
        </div>
      ) : null}

      {statusCounts(visible).map(({ status, count }) => (
        <section key={status} className={"roster-group roster-group--" + status}>
          <h2>
            {STATUS_LABEL[locale][status]} <span className="tabular-nums">{count}</span>
          </h2>
          <ul>
            {visible
              .filter((athlete) => statusOf(athlete) === status)
              .map((athlete) => (
                <RosterRow key={athlete.athlete_id} athlete={athlete} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
