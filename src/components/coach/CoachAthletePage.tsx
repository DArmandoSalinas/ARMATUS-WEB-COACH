"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleToggle";
import { SiteTopbar } from "@/components/SiteTopbar";
import { portalTx } from "@/lib/coachPortalCopy";
import {
  CoachPortalError,
  portalErrorMessage,
} from "@/lib/coachPortalErrors";
import {
  clearCoachToken,
  coachAthleteRouteGate,
  writeCoachFlash,
} from "@/lib/coachPortalSession";
import { formatAthleteGoal } from "@/lib/coachPortalPhase";
import { applyCoachNoteToReport } from "@/lib/coachPortalReport";
import type {
  AssignPlanPayload,
  AthleteReport,
  CoachNoteResponse,
  LinkedAthlete,
  ReportWindow,
} from "@/lib/coachPortalTypes";
import { nextSessionDate } from "@/lib/coachPortalPlan";
import { AssignComposer } from "./AssignComposer";
import { FocusCard } from "./AthleteInsight";
import { AthleteReportPanel } from "./AthleteReportPanel";
import { CoachToast } from "./CoachToast";
import {
  useCoachPortalClient,
  useCoachSessionReady,
  useCoachToken,
} from "./useCoachPortal";

function AthleteDetail({ athleteId }: { athleteId: number }) {
  const locale = useLocale();
  const router = useRouter();
  const client = useCoachPortalClient();
  const [athlete, setAthlete] = useState<LinkedAthlete | null>(null);
  const [report, setReport] = useState<AthleteReport | null>(null);
  const [days, setDays] = useState<ReportWindow>(30);
  const [ready, setReady] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const loadAthlete = useCallback(async () => {
    const list = await client.listAthletes();
    const found =
      (list.athletes ?? []).find((row) => row.athlete_id === athleteId) ?? null;
    setAthlete(found);
    if (!found) {
      throw new CoachPortalError(404, "not_linked", "Athlete is not linked.");
    }
    return found;
  }, [client, athleteId]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      loadAthlete()
        .then(() => client.report(athleteId, 30))
        .then((next) => {
          if (!cancelled) setReport(next);
        })
        .catch((err) => {
          if (cancelled) return;
          setError(portalErrorMessage(locale, err));
          if (
            err &&
            typeof err === "object" &&
            "kind" in err &&
            (err as { kind: string }).kind === "auth"
          ) {
            clearCoachToken();
            router.replace("/coach");
          }
        })
        .finally(() => {
          if (!cancelled) setReady(true);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [athleteId, client, loadAthlete, locale, router]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // The athlete may log a set while this tab is in the background.
  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      client.report(athleteId, days).then(setReport).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [athleteId, client, days, ready]);

  async function handleDays(next: ReportWindow) {
    setDays(next);
    setReportLoading(true);
    setError(null);
    try {
      setReport(await client.report(athleteId, next));
    } catch (err) {
      setError(portalErrorMessage(locale, err));
    } finally {
      setReportLoading(false);
    }
  }

  async function handleAssign(payload: AssignPlanPayload): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await client.assignPlan(athleteId, payload);
      setToast(portalTx(locale, "assignedOk"));
      try {
        setReport(await client.report(athleteId, days));
      } catch {
        /* assignment already succeeded; keep the previous report */
      }
      return true;
    } catch (err) {
      setError(portalErrorMessage(locale, err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveNote(logId: number, note: string): Promise<CoachNoteResponse> {
    const result = await client.saveSessionNote(athleteId, logId, note);
    setReport((prev) => (prev ? applyCoachNoteToReport(prev, result) : prev));
    setToast(
      result.coach_note
        ? portalTx(locale, "noteSaved")
        : portalTx(locale, "noteCleared"),
    );
    return result;
  }

  async function handleUnlink() {
    setBusy(true);
    setError(null);
    try {
      await client.unlink(athleteId);
      writeCoachFlash(portalTx(locale, "unlinkedOk"));
      router.push("/coach");
    } catch (err) {
      setError(portalErrorMessage(locale, err));
    } finally {
      setBusy(false);
      setConfirmUnlink(false);
    }
  }

  if (!ready) {
    return (
      <div className="coach-boot">
        <div className="loading-core" />
        <p>{portalTx(locale, "loading")}</p>
      </div>
    );
  }

  // Unlinked, or the first load failed: there is nothing to act on here.
  if (!athlete) {
    return (
      <>
        <div className="alert-error" role="alert">{error}</div>
        <Link href="/coach" className="btn btn--soft coach-add">
          {portalTx(locale, "backRoster")}
        </Link>
      </>
    );
  }

  return (
    <>
      <header className="coach-hero">
        <p className="field-kicker">{portalTx(locale, "portal")}</p>
        <h1>
          {athlete?.name ||
            report?.athlete_name ||
            `${portalTx(locale, "unnamedAthlete")} ${athleteId}`}
        </h1>
        <p>
          {formatAthleteGoal(athlete?.goal || report?.goal, locale) ||
            portalTx(locale, "noGoal")}
        </p>
      </header>

      {error ? <div className="alert-error">{error}</div> : null}

      {report ? <FocusCard report={report} /> : null}

      <AthleteReportPanel
        report={report}
        days={days}
        loading={reportLoading}
        onDays={handleDays}
        onSaveNote={handleSaveNote}
      />

      <AssignComposer
        planAllowed={athlete?.consent.plan !== false}
        busy={busy}
        onAssign={handleAssign}
        templates={report?.session_templates}
        weekTemplate={report?.week_template}
        defaultDate={nextSessionDate(report)}
      />

      <section className="coach-unlink">
        <h2>{portalTx(locale, "manage")}</h2>
        {confirmUnlink ? (
          <>
            <p>{portalTx(locale, "unlinkConfirm")}</p>
            <div className="coach-unlink__row">
              <button
                type="button"
                className="btn btn--danger"
                disabled={busy}
                onClick={handleUnlink}
              >
                {busy ? portalTx(locale, "unlinking") : portalTx(locale, "unlink")}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setConfirmUnlink(false)}
              >
                {portalTx(locale, "cancel")}
              </button>
            </div>
          </>
        ) : (
          <div className="coach-unlink__idle">
            <p className="coach-help">{portalTx(locale, "unlinkHelp")}</p>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => setConfirmUnlink(true)}
            >
              {portalTx(locale, "unlink")}
            </button>
          </div>
        )}
      </section>
      <CoachToast message={toast} />
    </>
  );
}

export function CoachAthletePage({ athleteId }: { athleteId: string }) {
  const locale = useLocale();
  const router = useRouter();
  const token = useCoachToken();
  const sessionReady = useCoachSessionReady();
  const id = Number(athleteId);
  const gate = coachAthleteRouteGate({
    sessionReady,
    token,
    athleteId,
  });

  useEffect(() => {
    if (gate === "redirect") {
      router.replace("/coach");
    }
  }, [gate, router]);

  return (
    <main className="relative z-10 flex min-h-dvh flex-col">
      <SiteTopbar
        end={
          <Link href="/coach" className="btn btn--ghost coach-signout">
            {portalTx(locale, "backRoster")}
          </Link>
        }
      />
      <div className="coach-shell">
        {gate === "allow" && token ? (
          <AthleteDetail key={`${token}:${id}`} athleteId={id} />
        ) : (
          <div className="coach-boot">
            <div className="loading-core" />
            <p>{portalTx(locale, "loading")}</p>
          </div>
        )}
      </div>
    </main>
  );
}
