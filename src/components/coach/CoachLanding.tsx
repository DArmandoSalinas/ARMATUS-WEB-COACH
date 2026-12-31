"use client";

import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { ExampleResult } from "./FirstSteps";

const HIGHLIGHTS = [
  ["highlightTriage", "highlightTriageBody"],
  ["highlightCode", "highlightCodeBody"],
  ["highlightShare", "highlightShareBody"],
] as const;

const WHO = [
  ["previewName1", "previewWhy1", "actLighterShort"],
  ["previewName2", "previewWhy2", "actSend"],
  ["previewName3", "previewWhy3", "actAgainShort"],
] as const;

/** Product value beside the sign-in card: what Coach Studio is, before an account. */
export function CoachLanding({ onStart }: { onStart?: (mode: "signin" | "register") => void }) {
  const locale = useLocale();
  return (
    <section className="coach-landing" aria-labelledby="coach-landing-title">
      <p className="field-kicker">{portalTx(locale, "landingKicker")}</p>
      <h1 id="coach-landing-title" className="coach-landing__title">
        {portalTx(locale, "landingTitle")}
      </h1>
      <p className="coach-landing__lead">{portalTx(locale, "landingLead")}</p>
      <div className="coach-landing__cta">
        <button type="button" className="btn btn--primary" onClick={() => onStart?.("register")}>
          {portalTx(locale, "landingCta")}
        </button>
        <button type="button" className="coach-link-btn" onClick={() => onStart?.("signin")}>
          {portalTx(locale, "landingSignIn")}
        </button>
      </div>
      <p className="coach-landing__free">
        {portalTx(locale, "landingFree")} {portalTx(locale, "addNeeds")}
      </p>

      <article className="coach-preview" aria-label={portalTx(locale, "exampleTag")}>
        <header className="coach-preview__head">
          <h2>{portalTx(locale, "needMany").replace("{n}", "3")}</h2>
          <span className="example-tag">{portalTx(locale, "exampleTag")}</span>
        </header>
        <ul className="coach-preview__who">
          {WHO.map(([name, why, act]) => (
            <li key={name}>
              <strong>{portalTx(locale, name)}</strong>
              <span>{portalTx(locale, why)}</span>
              <em>{portalTx(locale, act)}</em>
            </li>
          ))}
        </ul>
        <header className="coach-preview__head">
          <h2>{portalTx(locale, "previewKicker")}</h2>
          <span>{portalTx(locale, "previewSession")}</span>
        </header>
        <ExampleResult />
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
