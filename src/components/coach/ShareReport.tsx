"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatStamp } from "@/lib/coachPortalDates";
import { portalErrorMessage } from "@/lib/coachPortalErrors";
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

  async function create() {
    setBusy(true);
    setError(null);
    try {
      setShare(await client.shareReport(athleteId, days));
    } catch (err) {
      setError(portalErrorMessage(locale, err));
    } finally {
      setBusy(false);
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
