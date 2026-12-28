"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatStamp } from "@/lib/coachPortalDates";
import { isAuthPortalError, portalErrorMessage } from "@/lib/coachPortalErrors";
import { expireCoachSession } from "@/lib/coachPortalSession";
import type { ReportShare, ReportWindow } from "@/lib/coachPortalTypes";
import { useCoachPortalClient } from "./useCoachPortal";
import { SendLink } from "./SendLink";
import { useUnit } from "./UnitToggle";

/** A link to the report, in the language and unit the coach is looking at. */
export function ShareReport({ athleteId, days }: { athleteId: number; days: ReportWindow }) {
  const locale = useLocale();
  const unit = useUnit();
  const client = useCoachPortalClient();
  const [share, setShare] = useState<ReportShare | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shareSeq = useRef(0);
  const daysRef = useRef(days);

  useEffect(() => {
    daysRef.current = days;
  }, [days]);

  async function create() {
    if (busy) return;
    const seq = ++shareSeq.current;
    const requestedDays = days;
    setBusy(true);
    setError(null);
    try {
      const next = await client.shareReport(athleteId, requestedDays);
      if (seq !== shareSeq.current || requestedDays !== daysRef.current) return;
      setShare(next);
    } catch (err) {
      if (seq !== shareSeq.current || requestedDays !== daysRef.current) return;
      setError(portalErrorMessage(locale, err));
      if (isAuthPortalError(err)) expireCoachSession(portalErrorMessage(locale, err));
    } finally {
      if (seq === shareSeq.current) setBusy(false);
    }
  }

  if (!share || share.period_days !== days) {
    return (
      <>
        <button type="button" className="btn btn--soft coach-share-btn" disabled={busy} onClick={create}>
          {portalTx(locale, busy ? "sharing" : "shareReport")}
        </button>
        {error ? <p className="coach-note__error" role="alert">{error}</p> : null}
      </>
    );
  }

  const url = share.url + "?unit=" + unit + "&lang=" + locale;
  return (
    <div className="coach-share" role="status">
      <SendLink value={url} message={url} />
      <p className="coach-help">
        {portalTx(locale, "shareHelp").replace("{date}", formatStamp(share.expires_at, locale))}{" "}
        <a href={url} target="_blank" rel="noreferrer">{portalTx(locale, "shareOpen")}</a>
      </p>
    </div>
  );
}
