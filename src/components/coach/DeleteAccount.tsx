"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { isAuthPortalError, portalErrorMessage } from "@/lib/coachPortalErrors";
import { expireCoachSession, writeCoachFlash } from "@/lib/coachPortalSession";
import { useCoachPortalClient } from "./useCoachPortal";

/** Discreet self-serve account deletion with an explicit confirmation step. */
export function DeleteAccount() {
  const locale = useLocale();
  const client = useCoachPortalClient();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await client.deleteAccount();
      writeCoachFlash(portalTx(locale, "deleteAccountDone"));
      expireCoachSession();
    } catch (err) {
      setError(portalErrorMessage(locale, err));
      if (isAuthPortalError(err)) expireCoachSession(portalErrorMessage(locale, err));
      setBusy(false);
    }
  }

  return (
    <section className="coach-delete" aria-label={portalTx(locale, "deleteAccount")}>
      {confirming ? (
        <>
          <p role="alert">{portalTx(locale, "deleteAccountConfirm")}</p>
          {error ? <div className="alert-error" role="alert">{error}</div> : null}
          <div className="coach-delete__row">
            <button
              type="button"
              className="btn btn--danger"
              disabled={busy}
              onClick={handleDelete}
            >
              {busy ? portalTx(locale, "deletingAccount") : portalTx(locale, "deleteAccountYes")}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                setError(null);
              }}
            >
              {portalTx(locale, "cancel")}
            </button>
          </div>
        </>
      ) : (
        <div className="coach-delete__idle">
          <p className="coach-help">{portalTx(locale, "deleteAccountHelp")}</p>
          <button
            type="button"
            className="coach-link-btn coach-delete__trigger"
            onClick={() => setConfirming(true)}
          >
            {portalTx(locale, "deleteAccount")}
          </button>
        </div>
      )}
    </section>
  );
}
