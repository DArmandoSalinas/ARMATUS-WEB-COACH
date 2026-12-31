"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleToggle";
import { SiteTopbar } from "@/components/SiteTopbar";
import { portalTx } from "@/lib/coachPortalCopy";
import {
  CoachPortalError,
  isAbortPortalError,
  isAuthPortalError,
  isNotLinkedError,
  portalErrorMessage,
} from "@/lib/coachPortalErrors";
import {
  coachAthleteRouteGate,
  expireCoachSession,
  signOutCoach,
  takeCoachFlash,
  writeCoachFlash,
} from "@/lib/coachPortalSession";
import { createRequestGate } from "@/lib/coachPortalRequest";
import { formatAthleteGoal } from "@/lib/coachPortalPhase";
import { applyCoachNoteToReport } from "@/lib/coachPortalReport";
import type {
  AssignmentPatch,
  AssignPlanPayload,
  AthleteReport,
  CoachNoteResponse,
  LinkedAthlete,
  ReportWindow,
} from "@/lib/coachPortalTypes";
import { asUnit, suggestUnit } from "@/lib/weightUnit";
import { nextSessionDate } from "@/lib/coachPortalPlan";
import { formatDay } from "@/lib/coachPortalDates";
import { draftsFromPlan, plannedStarts, scheduledOn, type PlannedStart } from "@/lib/coachStarts";
import { AssignComposer, type ComposerStart } from "./AssignComposer";
import { FocusCard } from "./AthleteInsight";
import { SessionsView, SummaryView } from "./AthleteReportPanel";
import { UpcomingWorkouts } from "./UpcomingWorkouts";
import { StatusPill } from "./AthleteRoster";
import { PlannedVsDone } from "./PlannedVsDone";
import { ShareReport } from "./ShareReport";
import { UnitToggle, useUnit } from "./UnitToggle";
import { CoachToast } from "./CoachToast";
import {
  useCoachPortalClient,
  useCoachSessionReady,
  useCoachToken,
} from "./useCoachPortal";

export type Tab = "summary" | "sessions" | "assign";
type StartKind = PlannedStart["kind"];

const TABS: Array<[Tab, "tabSummary" | "tabSessions" | "tabAssign"]> = [
  ["summary", "tabSummary"],
  ["sessions", "tabSessions"],
  ["assign", "tabAssign"],
];

function AthleteDetail({
  athleteId,
  firstTab,
  firstStart,
}: {
  athleteId: number;
  firstTab: Tab;
  firstStart: StartKind | null;
}) {
  const locale = useLocale();
  const unit = useUnit();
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
  const [tab, setTab] = useState<Tab>(firstTab);
  /** Which planned workout the form opens with; `asked` remounts it on a new request. */
  const [start, setStart] = useState<{ kind: StartKind | null; asked: number }>({ kind: firstStart, asked: 0 });
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const reportGate = useMemo(() => createRequestGate(), []);
  const loadedDays = useRef<ReportWindow>(30);
  const unlinkLock = useRef(false);
  const assignLock = useRef(false);

  const expireIfNeeded = useCallback(
    (err: unknown) => {
      if (!isAuthPortalError(err)) return false;
      expireCoachSession(portalErrorMessage(locale, err));
      router.replace("/coach");
      return true;
    },
    [locale, router],
  );

  const loadAthlete = useCallback(async (signal?: AbortSignal) => {
    const [list, me] = await Promise.all([
      client.listAthletes(signal),
      client.me(signal),
    ]);
    if (signal?.aborted) return null;
    const found =
      (list.athletes ?? []).find((row) => row.athlete_id === athleteId) ?? null;
    setAthlete(found);
    if (!found) {
      throw new CoachPortalError(404, "not_linked", "Athlete is not linked.");
    }
    suggestUnit(asUnit(me.weight_unit) ?? asUnit(found.weight_unit));
    return found;
  }, [client, athleteId]);

  const loadReport = useCallback(
    async (nextDays: ReportWindow, opts?: { silent?: boolean }) => {
      const ticket = reportGate.next();
      if (!opts?.silent) {
        setReportLoading(true);
        setError(null);
      }
      try {
        const next = await client.report(athleteId, nextDays, ticket.signal);
        if (!ticket.isCurrent()) return;
        setReport(next);
        loadedDays.current = nextDays;
        setDays(nextDays);
      } catch (err) {
        if (!ticket.isCurrent() || isAbortPortalError(err)) return;
        if (!opts?.silent) {
          setDays(loadedDays.current);
          setError(portalErrorMessage(locale, err));
        }
        expireIfNeeded(err);
      } finally {
        if (ticket.isCurrent() && !opts?.silent) setReportLoading(false);
      }
    },
    [athleteId, client, expireIfNeeded, locale, reportGate],
  );

  useEffect(() => {
    const ticket = reportGate.next();
    const timer = window.setTimeout(() => {
      loadAthlete(ticket.signal)
        .then(() => client.report(athleteId, 30, ticket.signal))
        .then((next) => {
          if (!ticket.isCurrent()) return;
          setReport(next);
          loadedDays.current = 30;
        })
        .catch((err) => {
          if (!ticket.isCurrent() || isAbortPortalError(err)) return;
          setError(portalErrorMessage(locale, err));
          expireIfNeeded(err);
        })
        .finally(() => {
          if (!ticket.isCurrent()) return;
          const flash = takeCoachFlash();
          if (flash) setToast(flash);
          setReady(true);
        });
    }, 0);
    return () => {
      reportGate.abort();
      window.clearTimeout(timer);
    };
  }, [athleteId, client, expireIfNeeded, loadAthlete, locale, reportGate]);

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
      void loadReport(days, { silent: true });
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [days, loadReport, ready]);

  async function handleDays(next: ReportWindow) {
    if (next === days && report) return;
    setDays(next);
    await loadReport(next);
  }

  async function handleAssign(payload: AssignPlanPayload): Promise<boolean> {
    if (assignLock.current || busy) return false;
    assignLock.current = true;
    setBusy(true);
    setError(null);
    try {
      const sent = await client.assignPlan(athleteId, payload);
      setToast(portalTx(locale, sent.already_done ? "assignedDone" : "assignedOk"));
      try {
        const ticket = reportGate.next();
        const next = await client.report(athleteId, loadedDays.current, ticket.signal);
        if (ticket.isCurrent()) setReport(next);
      } catch (err) {
        if (!isAbortPortalError(err)) expireIfNeeded(err);
        /* assignment already succeeded; keep the previous report */
      }
      return true;
    } catch (err) {
      setError(portalErrorMessage(locale, err));
      expireIfNeeded(err);
      return false;
    } finally {
      assignLock.current = false;
      setBusy(false);
    }
  }

  /** Runs one change to a sent workout, shows it at once and reloads the report. */
  async function changeSent(
    assignmentId: number,
    action: () => Promise<void>,
    done: "sentMoved" | "sentEdited" | "sentCanceled",
    patch: AssignmentPatch | null,
  ) {
    let gone = false;
    try {
      await action();
    } catch (err) {
      expireIfNeeded(err);
      // Already removed elsewhere: drop the row instead of leaving it to fail again.
      gone = err instanceof CoachPortalError && err.kind === "assignment_gone";
      if (!gone) throw err;
    }
    setReport((prev) => {
      if (!prev) return prev;
      const rows = prev.upcoming_sessions ?? [];
      return {
        ...prev,
        upcoming_sessions:
          gone || !patch
            ? rows.filter((row) => row.assignment_id !== assignmentId)
            : rows.map((row) =>
                row.assignment_id === assignmentId
                  ? {
                      ...row,
                      date: patch.scheduled_date ?? row.date,
                      title: patch.title ?? row.title,
                      notes: patch.notes ?? row.notes,
                    }
                  : row,
              ),
      };
    });
    setToast(portalTx(locale, gone ? "sentGone" : done));
    await loadReport(loadedDays.current, { silent: true });
  }

  const handleUpdateSent = (assignmentId: number, patch: AssignmentPatch) =>
    changeSent(
      assignmentId,
      () => client.updateCoachAssignment(athleteId, assignmentId, patch),
      patch.scheduled_date ? "sentMoved" : "sentEdited",
      patch,
    );

  const handleCancelSent = (assignmentId: number) =>
    changeSent(
      assignmentId,
      () => client.cancelCoachAssignment(athleteId, assignmentId),
      "sentCanceled",
      null,
    );

  async function handleSaveNote(logId: number, note: string): Promise<CoachNoteResponse> {
    try {
      const result = await client.saveSessionNote(athleteId, logId, note);
      setReport((prev) => (prev ? applyCoachNoteToReport(prev, result) : prev));
      setToast(
        result.coach_note
          ? portalTx(locale, "noteSaved")
          : portalTx(locale, "noteCleared"),
      );
      return result;
    } catch (err) {
      expireIfNeeded(err);
      throw err;
    }
  }

  async function handleUnlink() {
    if (unlinkLock.current || busy) return;
    unlinkLock.current = true;
    setBusy(true);
    setError(null);
    try {
      await client.unlink(athleteId);
      writeCoachFlash(portalTx(locale, "unlinkedOk"));
      router.push("/coach");
    } catch (err) {
      if (isNotLinkedError(err)) {
        writeCoachFlash(portalTx(locale, "unlinkedOk"));
        router.push("/coach");
        return;
      }
      setError(portalErrorMessage(locale, err));
      expireIfNeeded(err);
    } finally {
      unlinkLock.current = false;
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
        <button
          type="button"
          className="btn btn--soft coach-add"
          onClick={() => {
            setReady(false);
            setError(null);
            const ticket = reportGate.next();
            loadAthlete(ticket.signal)
              .then(() => client.report(athleteId, days, ticket.signal))
              .then((next) => {
                if (!ticket.isCurrent()) return;
                setReport(next);
                loadedDays.current = days;
              })
              .catch((err) => {
                if (!ticket.isCurrent() || isAbortPortalError(err)) return;
                setError(portalErrorMessage(locale, err));
                expireIfNeeded(err);
              })
              .finally(() => {
                if (ticket.isCurrent()) setReady(true);
              });
          }}
        >
          {portalTx(locale, "retry")}
        </button>
        <Link href="/coach" className="btn btn--soft coach-add">
          {portalTx(locale, "backRoster")}
        </Link>
      </>
    );
  }

  const canAssign = athlete.consent.plan !== false;
  const planned = plannedStarts(report);
  const starts: ComposerStart[] = planned.map(({ kind, session }) => ({
    key: "plan:" + kind,
    label: session.title,
    meta:
      kind === "today"
        ? portalTx(locale, "startToday")
        : portalTx(locale, "startMissed") + " " + formatDay(session.date, locale),
    title: session.title,
    exercises: draftsFromPlan(session, unit),
  }));

  function openAssign(kind: StartKind | null) {
    setStart((prev) => ({ kind, asked: prev.asked + 1 }));
    setTab("assign");
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <header className="coach-hero coach-hero--athlete">
        <div>
          <h1>
            {athlete.name || `${portalTx(locale, "unnamedAthlete")} ${athleteId}`}
          </h1>
          <p>
            {formatAthleteGoal(athlete.goal, locale) || portalTx(locale, "noGoal")}
            <StatusPill athlete={{ ...athlete, status: report?.status ?? athlete.status }} />
          </p>
        </div>
        <ShareReport athleteId={athleteId} days={days} />
      </header>

      <div className="coach-tabs" role="tablist">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={"tab-" + value}
            aria-selected={tab === value}
            aria-controls="tab-panel"
            tabIndex={tab === value ? 0 : -1}
            onClick={() => setTab(value)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              event.preventDefault();
              const index = TABS.findIndex(([tabValue]) => tabValue === tab);
              const delta = event.key === "ArrowRight" ? 1 : -1;
              const next = TABS[(index + delta + TABS.length) % TABS.length]?.[0];
              if (!next) return;
              setTab(next);
              document.getElementById("tab-" + next)?.focus();
            }}
          >
            {portalTx(locale, label)}
          </button>
        ))}
      </div>

      {error ? <div className="alert-error" role="alert">{error}</div> : null}
      {!report ? (
        <button
          type="button"
          className="btn btn--soft coach-add"
          onClick={() => {
            setReady(false);
            setError(null);
            const ticket = reportGate.next();
            loadAthlete(ticket.signal)
              .then(() => client.report(athleteId, days, ticket.signal))
              .then((next) => {
                if (!ticket.isCurrent()) return;
                setReport(next);
                loadedDays.current = days;
              })
              .catch((err) => {
                if (!ticket.isCurrent() || isAbortPortalError(err)) return;
                setError(portalErrorMessage(locale, err));
                expireIfNeeded(err);
              })
              .finally(() => {
                if (ticket.isCurrent()) setReady(true);
              });
          }}
        >
          {portalTx(locale, "retry")}
        </button>
      ) : null}

      <div id="tab-panel" role="tabpanel" aria-labelledby={"tab-" + tab} className="coach-view">
        {report && tab === "summary" ? (
          <>
            <FocusCard
              report={report}
              planned={planned}
              canAssign={canAssign}
              onAction={(next, kind) => (next === "assign" && kind ? openAssign(kind) : setTab(next))}
            />
            <PlannedVsDone
              report={report}
              onSaveNote={handleSaveNote}
              onSendAgain={
                canAssign && planned.some((row) => row.kind === "missed") ? () => openAssign("missed") : null
              }
              onAll={() => setTab("sessions")}
            />
            <SummaryView report={report} days={days} loading={reportLoading} onDays={handleDays}>
            <section className="coach-unlink">
              <h3>{portalTx(locale, "manage")}</h3>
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
            </SummaryView>
          </>
        ) : null}

        {report && tab === "sessions" ? (
          <SessionsView
            report={report}
            days={days}
            loading={reportLoading}
            onDays={handleDays}
            onSaveNote={handleSaveNote}
          />
        ) : null}

        {/* Stays mounted so a half-written workout survives a look at the summary. */}
        <div hidden={tab !== "assign"} className="coach-view">
          <AssignComposer
            key={start.asked}
            starts={starts}
            startWith={start.kind ? "plan:" + start.kind : null}
            scheduledTitle={(date) => scheduledOn(report, date)}
            planAllowed={canAssign}
            busy={busy}
            onAssign={handleAssign}
            templates={report?.session_templates}
            weekTemplate={report?.week_template}
            defaultDate={nextSessionDate(report)}
            knownLifts={(report?.lifts ?? []).map((lift) => lift.name)}
          />
          <UpcomingWorkouts
            report={report}
            onUpdate={canAssign ? handleUpdateSent : undefined}
            onCancel={canAssign ? handleCancelSent : undefined}
          />
        </div>
      </div>
      <CoachToast message={toast} />
    </>
  );
}

export function CoachAthletePage({
  athleteId,
  tab = "summary",
  start = null,
}: {
  athleteId: string;
  tab?: Tab;
  start?: StartKind | null;
}) {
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
        portal
        lead={
          <Link href="/coach" className="btn btn--ghost coach-signout">
            ← {portalTx(locale, "backRoster")}
          </Link>
        }
        end={
          <>
            <button type="button" className="btn btn--ghost coach-signout" onClick={signOutCoach}>
              {portalTx(locale, "signOut")}
            </button>
            <UnitToggle />
          </>
        }
      />
      <div className="coach-shell">
        {gate === "allow" && token ? (
          <AthleteDetail key={`${token}:${id}`} athleteId={id} firstTab={tab} firstStart={start} />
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
