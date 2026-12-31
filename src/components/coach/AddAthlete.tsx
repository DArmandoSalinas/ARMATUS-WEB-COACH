"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { inviteCodeReady, normalizeInviteCode } from "@/lib/coachPortalPlan";
import { SendLink } from "./SendLink";

/** The three steps to get an athlete in, with the code box as the last one. */
export function AddAthlete({
  first,
  busy,
  error,
  onLink,
  onEdit,
}: {
  /** No athletes yet: this is the whole screen. */
  first: boolean;
  busy: boolean;
  /** Link failure, shown beside the code field. */
  error?: string | null;
  onLink: (code: string) => void;
  onEdit?: () => void;
}) {
  const locale = useLocale();
  const [code, setCode] = useState("");
  const message = portalTx(locale, "inviteMessage");

  return (
    <section className="coach-block coach-add-athlete" aria-labelledby="add-athlete-title">
      <h2 id="add-athlete-title">{portalTx(locale, first ? "addFirst" : "addAthlete")}</h2>
      {first ? <p className="coach-help coach-add-athlete__needs">{portalTx(locale, "addNeeds")}</p> : null}
      <ol>
        <li>
          <p>{portalTx(locale, "addStep1")}</p>
          <details open={first}>
            <summary>{portalTx(locale, "addMessage")}</summary>
            <SendLink value={message} message={message} multiline />
          </details>
        </li>
        <li>
          <p>{portalTx(locale, "addStep2")}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inviteCodeReady(code)) onLink(code);
            }}
          >
            <label className="coach-field">
              <span>{portalTx(locale, "inviteCode")}</span>
              <input
                className="coach-invite"
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={6}
                placeholder={portalTx(locale, "invitePh")}
                value={code}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "invite-code-error" : undefined}
                onPaste={(e) => {
                  // The browser would cut "K7M-2PQ" at 6 before the dash is removed.
                  e.preventDefault();
                  onEdit?.();
                  setCode(normalizeInviteCode(e.clipboardData.getData("text")));
                }}
                onChange={(e) => {
                  onEdit?.();
                  setCode(normalizeInviteCode(e.target.value));
                }}
              />
            </label>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={busy || !inviteCodeReady(code)}
            >
              {portalTx(locale, busy ? "linking" : "linkAthlete")}
            </button>
            {error ? (
              <div id="invite-code-error" className="alert-error coach-add-athlete__error" role="alert">
                {error}
              </div>
            ) : null}
          </form>
        </li>
      </ol>
    </section>
  );
}
