"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";

type Mode = "signin" | "register";

const SUPPORT_MAIL = "mailto:masdas.aipro@gmail.com";

export type AuthFormError =
  | "needName"
  | "needEmail"
  | "needPassword"
  | "needPasswordRegister"
  | "needTerms";

/** The first thing to fix before the form may be sent, or null when it is ready. */
export function authFormError(form: {
  mode: Mode;
  name: string;
  email: string;
  password: string;
  accepted: boolean;
}): AuthFormError | null {
  const registering = form.mode === "register";
  if (registering && !form.name.trim()) return "needName";
  if (!form.email.trim()) return "needEmail";
  if (!form.password) return "needPassword";
  if (
    registering &&
    (form.password.length < 10 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
  ) {
    return "needPasswordRegister";
  }
  if (registering && !form.accepted) return "needTerms";
  return null;
}

export function CoachAuthForm({
  busy,
  error,
  onSubmit,
  onClearError,
  startMode = "signin",
}: {
  /** The landing buttons remount the form in the mode they name. */
  startMode?: Mode;
  busy: boolean;
  error: string | null;
  onSubmit: (mode: Mode, email: string, password: string, name: string) => Promise<void>;
  onClearError?: () => void;
}) {
  const locale = useLocale();
  const [mode, setMode] = useState<Mode>(startMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [forgot, setForgot] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [localError, setLocalError] = useState<AuthFormError | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setForgot(false);
    setLocalError(null);
    onClearError?.();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = authFormError({ mode, name, email, password, accepted });
    setLocalError(problem);
    if (problem) return;
    await onSubmit(mode, email.trim(), password, name.trim());
  }

  const termsError = localError === "needTerms";
  // The terms error sits beside its checkbox instead of here.
  const shownError = termsError ? null : localError ? portalTx(locale, localError) : error;

  return (
    <section className="coach-auth panel" id="coach-auth">
      <p className="field-kicker">{portalTx(locale, "portal")}</p>
      <h2 className="coach-auth__title">
        {portalTx(locale, mode === "register" && !forgot ? "portalTitleRegister" : "portalTitle")}
      </h2>
      <p className="coach-auth__lead">
        {portalTx(locale, mode === "register" && !forgot ? "portalLeadRegister" : "portalLead")}
      </p>

      {forgot ? null : (
        <div className="coach-auth__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={`coach-chip${mode === "signin" ? " is-on" : ""}`}
            onClick={() => switchMode("signin")}
          >
            {portalTx(locale, "signIn")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={`coach-chip${mode === "register" ? " is-on" : ""}`}
            onClick={() => switchMode("register")}
          >
            {portalTx(locale, "register")}
          </button>
        </div>
      )}

      {forgot && mode === "signin" ? (
        <div className="coach-forgot" role="region" aria-labelledby="coach-forgot-title">
          <h3 id="coach-forgot-title">{portalTx(locale, "forgotTitle")}</h3>
          <p>{portalTx(locale, "forgotHelp")}</p>
          <a className="btn btn--primary" href={SUPPORT_MAIL}>
            {portalTx(locale, "forgotEmail")}
          </a>
          <button type="button" className="coach-link-btn" onClick={() => setForgot(false)}>
            {portalTx(locale, "forgotBack")}
          </button>
        </div>
      ) : (
        <form className="coach-auth__form" onSubmit={handleSubmit} noValidate>
          {mode === "register" ? (
            <label className="coach-field">
              <span>{portalTx(locale, "yourName")}</span>
              <input
                autoComplete="name"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <small className="coach-help">{portalTx(locale, "yourNameHelp")}</small>
            </label>
          ) : null}
          <label className="coach-field">
            <span>{portalTx(locale, "email")}</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="coach-field">
            <span>{portalTx(locale, "password")}</span>
            <input
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              required
              minLength={mode === "register" ? 10 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {mode === "register" ? (
            <p className="field-help">{portalTx(locale, "passwordHint")}</p>
          ) : (
            <button
              type="button"
              className="coach-link-btn coach-auth__forgot"
              onClick={() => {
                setForgot(true);
                setLocalError(null);
                onClearError?.();
              }}
            >
              {portalTx(locale, "forgotPassword")}
            </button>
          )}
          {mode === "register" ? (
            <div className="coach-legal-accept">
              <label>
                <input
                  type="checkbox"
                  required
                  checked={accepted}
                  aria-invalid={termsError ? true : undefined}
                  aria-describedby={termsError ? "coach-terms-error" : undefined}
                  onChange={(e) => {
                    setAccepted(e.target.checked);
                    if (termsError) setLocalError(null);
                  }}
                />
                <span>
                  {portalTx(locale, "legalAcceptBefore")}{" "}
                  <a
                    href={`https://www.armatus.app/legal/terms?lang=${locale === "en" ? "en" : "es"}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {portalTx(locale, "legalAcceptTerms")}
                  </a>{" "}
                  {portalTx(locale, "legalAcceptAnd")}{" "}
                  <a
                    href={`https://www.armatus.app/legal/privacy?lang=${locale === "en" ? "en" : "es"}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {portalTx(locale, "legalAcceptPrivacy")}
                  </a>
                  .
                </span>
              </label>
              {termsError ? (
                <div id="coach-terms-error" className="alert-error" role="alert">
                  {portalTx(locale, "needTerms")}
                </div>
              ) : null}
            </div>
          ) : null}
          {shownError ? <div className="alert-error" role="alert">{shownError}</div> : null}
          {mode === "register" && error && /already registered|ya está registrado/i.test(error) ? (
            <button type="button" className="coach-link-btn" onClick={() => switchMode("signin")}>
              {portalTx(locale, "signInInstead")}
            </button>
          ) : null}
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy
              ? portalTx(locale, mode === "register" ? "registering" : "signingIn")
              : portalTx(locale, mode === "register" ? "register" : "signIn")}
          </button>
        </form>
      )}
    </section>
  );
}
