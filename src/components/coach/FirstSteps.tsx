"use client";

import Link from "next/link";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import type { LinkedAthlete, PvaExercise } from "@/lib/coachPortalTypes";
import { SetTable } from "./PlannedVsDone";

const demo = (
  name: string,
  sets: number,
  reps: number,
  weight: number,
  done: number[],
  rir: number,
  status: string,
): PvaExercise => ({
  name,
  prescribed_sets: sets,
  prescribed_reps: String(reps),
  prescribed_weight: weight,
  prescribed_unit: "kg",
  actual_sets: done.length,
  actual_reps: null,
  actual_set_reps: done,
  actual_weight: weight,
  actual_set_weights: done.map(() => weight),
  actual_rir: rir,
  status,
});

/** A made-up workout, always labelled as an example, to show the one view that matters. */
export function ExampleResult() {
  const locale = useLocale();
  return (
    <SetTable
      exercises={[
        demo(portalTx(locale, "previewLift"), 4, 6, 65, [6, 6, 6, 5], 1, "under"),
        demo(portalTx(locale, "previewLift2"), 4, 8, 55, [8, 8, 8, 8], 2, "hit"),
      ]}
    />
  );
}

/**
 * From no athletes to the first result, in three steps. Each step reads the
 * roster: linked, something scheduled, first workout logged.
 */
export function FirstSteps({ athlete }: { athlete: LinkedAthlete | null }) {
  const locale = useLocale();
  const seen = Boolean(athlete?.last_workout);
  const scheduled =
    seen || Boolean(athlete && !athlete.signals?.some((signal) => signal.code === "nothing_planned"));
  const now = !athlete ? 0 : !scheduled ? 1 : 2;
  const steps = [
    { label: portalTx(locale, "stepLink"), done: Boolean(athlete) },
    {
      label: portalTx(locale, "stepSend"),
      done: scheduled,
      action: athlete ? { text: portalTx(locale, "stepSendNow"), href: `/coach/${athlete.athlete_id}?tab=assign` } : null,
    },
    {
      label: portalTx(locale, "stepSee"),
      done: seen,
      help: seen ? null : portalTx(locale, "stepSeeWait"),
      action: seen && athlete ? { text: portalTx(locale, "stepSeeNow"), href: `/coach/${athlete.athlete_id}` } : null,
    },
  ];
  return (
    <section className="first-steps" aria-label={portalTx(locale, "stepsTitle")}>
      <ol>
        {steps.map((step, i) => (
          <li
            key={step.label}
            className={step.done ? "is-done" : i === now ? "is-now" : undefined}
            aria-current={i === now ? "step" : undefined}
          >
            <span className="first-steps__mark" aria-hidden="true">
              {step.done ? "✓" : i + 1}
            </span>
            <div>
              <strong>{step.label}</strong>
              {step.help && i === now ? <p>{step.help}</p> : null}
              {step.action && i === now ? (
                <Link className="btn btn--primary" href={step.action.href}>
                  {step.action.text}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
