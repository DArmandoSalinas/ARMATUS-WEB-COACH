"use client";

import Link from "next/link";
import { useLocale } from "@/components/LocaleToggle";
import { displayShared, injuryListLabel } from "@/lib/coachPortalConsent";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { formatAthleteGoal } from "@/lib/coachPortalPhase";
import { athleteAttention, readinessLevel, rosterHasCheckin } from "@/lib/coachPortalReport";
import type { LinkedAthlete } from "@/lib/coachPortalTypes";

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

export function AthleteRoster({ athletes }: { athletes: LinkedAthlete[] }) {
  const locale = useLocale();

  if (athletes.length === 0) {
    return <p className="coach-empty">{portalTx(locale, "rosterEmpty")}</p>;
  }

  return (
    <div className="coach-roster">
      {athletes.map((athlete) => {
        const injuryOn = athlete.injury_flag === true;
        const attention = athleteAttention(athlete);
        return (
          <article
            key={athlete.athlete_id}
            className={`coach-card${attention ? " coach-card--attention" : ""}`}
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
              <div className="coach-card__pills">
                {attention ? (
                  <span className="coach-pill coach-pill--attention">
                    {portalTx(locale, "needsCheckIn")}: {" "}
                    {portalTx(
                      locale,
                      attention.kind === "inactive" ? "inactive7d" : "lowAdherence",
                    )}
                  </span>
                ) : null}
                {athlete.injury_flag === null ? (
                  <span className="coach-pill coach-pill--muted">
                    {displayShared(null, locale)}
                  </span>
                ) : injuryOn ? (
                  <span className="coach-pill coach-pill--alert">
                    {portalTx(locale, "injuryAlert")}
                  </span>
                ) : (
                  <span className="coach-pill">{portalTx(locale, "noInjury")}</span>
                )}
              </div>
            </div>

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

            {athlete.injury_flag ? (
              <p className="coach-card__injury">
                {injuryListLabel(athlete.injuries, locale)}
              </p>
            ) : null}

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
  );
}
