"use client";

import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";

const HIGHLIGHTS = [
  ["highlightCode", "highlightCodeBody"],
  ["highlightTriage", "highlightTriageBody"],
  ["highlightShare", "highlightShareBody"],
  ["highlightFree", "highlightFreeBody"],
] as const;

/** Product value beside the sign-in card: what Coach Studio is, before an account. */
export function CoachLanding() {
  const locale = useLocale();
  return (
    <section className="coach-landing" aria-labelledby="coach-landing-title">
      <p className="field-kicker">{portalTx(locale, "landingKicker")}</p>
      <h1 id="coach-landing-title" className="coach-landing__title">
        {portalTx(locale, "landingTitle")}
      </h1>
      <p className="coach-landing__lead">{portalTx(locale, "landingLead")}</p>
      <p className="coach-landing__free">{portalTx(locale, "landingFree")}</p>

      <article className="coach-preview" aria-label={portalTx(locale, "previewKicker")}>
        <header className="coach-preview__head">
          <span>{portalTx(locale, "previewKicker")}</span>
          <strong>{portalTx(locale, "previewSession")}</strong>
        </header>
        <div className="coach-preview__row">
          <span>{portalTx(locale, "previewLift")}</span>
          <dl>
            <div>
              <dt>{portalTx(locale, "previewPlan")}</dt>
              <dd className="tabular-nums">{portalTx(locale, "previewPlanLoad")}</dd>
            </div>
            <div>
              <dt>{portalTx(locale, "previewDid")}</dt>
              <dd className="tabular-nums">{portalTx(locale, "previewDidLoad")}</dd>
            </div>
          </dl>
        </div>
        <p className="coach-preview__adherence tabular-nums">{portalTx(locale, "previewAdherence")}</p>
      </article>

      <ul className="coach-landing__highlights">
        {HIGHLIGHTS.map(([title, body]) => (
          <li key={title}>
            <strong>{portalTx(locale, title)}</strong>
            <span>{portalTx(locale, body)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
