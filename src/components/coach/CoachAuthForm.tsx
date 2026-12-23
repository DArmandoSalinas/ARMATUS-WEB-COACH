"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";

type Mode = "signin" | "register";

export function CoachAuthForm({
  busy,
  error,
  onSubmit,
  onClearError,
}: {
  busy: boolean;
  error: string | null;
  onSubmit: (mode: Mode, email: string, password: string) => Promise<void>;
  onClearError?: () => void;
}) {
  const locale = useLocale();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState<
    "needEmail" | "needPassword" | "needPasswordRegister" | null
  >(null);

  function switchMode(next: Mode) {
    setMode(next);
    setLocalError(null);
    onClearError?.();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError("needEmail");
      return;
    }
    if (!password) {
      setLocalError("needPassword");
      return;
    }
    if (mode === "register" && password.length < 10) {
      setLocalError("needPasswordRegister");
      return;
    }
    setLocalError(null);
    await onSubmit(mode, trimmedEmail, password);
  }

  const shownError = localError ? portalTx(locale, localError) : error;

  return (
    <section className="coach-auth panel">
      <p className="field-kicker">{portalTx(locale, "portal")}</p>
      <h1 className="coach-auth__title">{portalTx(locale, "portalTitle")}</h1>
      <p className="coach-auth__lead">{portalTx(locale, "portalLead")}</p>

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

      <form className="coach-auth__form" onSubmit={handleSubmit} noValidate>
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
        ) : null}
        {shownError ? <div className="alert-error">{shownError}</div> : null}
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy
            ? portalTx(locale, mode === "register" ? "registering" : "signingIn")
            : portalTx(locale, mode === "register" ? "register" : "signIn")}
        </button>
      </form>
    </section>
  );
}
