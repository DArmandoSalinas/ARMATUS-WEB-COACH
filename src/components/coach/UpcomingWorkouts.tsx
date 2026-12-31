"use client";

import { useId, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { portalErrorMessage } from "@/lib/coachPortalErrors";
import { todayIsoDate } from "@/lib/coachPortalPlan";
import { normalizeUpcoming } from "@/lib/coachPortalReport";
import type { AssignmentPatch, AthleteReport, UpcomingSession } from "@/lib/coachPortalTypes";
import { DateField } from "./AssignComposer";
import { sessionTitle } from "./AthleteReportPanel";

type Panel = "move" | "edit" | "cancel";

/** Only what changed is sent, so an untouched note can never be overwritten. */
export function assignmentChanges(
  row: UpcomingSession,
  next: { title: string; notes: string },
): AssignmentPatch {
  const title = next.title.trim();
  const notes = next.notes.trim();
  return {
    ...(title !== row.title ? { title } : {}),
    ...(notes !== (row.notes ?? "") ? { notes } : {}),
  };
}

function UpcomingRow({
  row,
  onUpdate,
  onCancel,
}: {
  row: UpcomingSession;
  onUpdate?: (assignmentId: number, patch: AssignmentPatch) => Promise<void>;
  onCancel?: (assignmentId: number) => Promise<void>;
}) {
  const locale = useLocale();
  const panelId = useId();
  const lock = useRef(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [date, setDate] = useState(row.date);
  const [title, setTitle] = useState(row.title);
  const [notes, setNotes] = useState(row.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = sessionTitle(row.title, locale);
  const editable = row.assignment_id > 0 && onUpdate && onCancel;

  function toggle(next: Panel) {
    setError(null);
    setDate(row.date);
    setTitle(row.title);
    setNotes(row.notes ?? "");
    setPanel(panel === next ? null : next);
  }

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      await action();
      setPanel(null);
    } catch (err) {
      setError(portalErrorMessage(locale, err));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!onUpdate) return;
    if (panel === "move" && (!date || date < todayIsoDate())) {
      return setError(portalTx(locale, "pastDate"));
    }
    if (panel === "edit" && !title.trim()) return setError(portalTx(locale, "sentNeedsTitle"));
    const patch: AssignmentPatch =
      panel === "move"
        ? date === row.date ? {} : { scheduled_date: date }
        : assignmentChanges(row, { title, notes });
    if (!Object.keys(patch).length) return setPanel(null);
    void run(() => onUpdate(row.assignment_id, patch));
  }

  const button = (value: Panel, label: string) => (
    <button
      type="button"
      className="coach-link-btn"
      aria-expanded={panel === value}
      aria-controls={panel === value ? panelId : undefined}
      aria-label={label + ": " + name + ", " + formatDay(row.date, locale)}
      disabled={saving}
      onClick={() => toggle(value)}
    >
      {label}
    </button>
  );
  const alert = error ? <div className="alert-error" role="alert">{error}</div> : null;

  return (
    <li>
      <div className="coach-sent__head">
        <strong>{name}</strong>
        <span className="tabular-nums">{formatDay(row.date, locale)}</span>
      </div>
      {row.notes && panel !== "edit" ? <p className="coach-help coach-sent__notes">{row.notes}</p> : null}
      {editable ? (
        <div className="coach-sent__actions">
          {button("move", portalTx(locale, "sentMove"))}
          {button("edit", portalTx(locale, "sentEdit"))}
          {button("cancel", portalTx(locale, "sentCancel"))}
        </div>
      ) : null}

      {editable && panel === "cancel" ? (
        <div id={panelId} className="coach-sent__panel">
          <p>{portalTx(locale, "sentCancelAsk").replace("{title}", () => name)}</p>
          {alert}
          <div className="coach-unlink__row">
            <button
              type="button"
              className="btn btn--danger"
              disabled={saving}
              onClick={() => run(() => onCancel(row.assignment_id))}
            >
              {portalTx(locale, saving ? "sentCanceling" : "sentCancelYes")}
            </button>
            <button type="button" className="btn btn--ghost" disabled={saving} onClick={() => setPanel(null)}>
              {portalTx(locale, "sentCancelNo")}
            </button>
          </div>
        </div>
      ) : editable && panel ? (
        <form id={panelId} className="coach-sent__panel" onSubmit={submit} noValidate>
          {panel === "move" ? (
            <DateField value={date} onChange={setDate} />
          ) : (
            <>
              <label className="coach-field">
                <span>{portalTx(locale, "sentTitle")}</span>
                <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="coach-field">
                <span>{portalTx(locale, "assignmentNote")}</span>
                <textarea rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </>
          )}
          {alert}
          <div className="coach-unlink__row">
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {portalTx(locale, saving ? "sentSaving" : "save")}
            </button>
            <button type="button" className="btn btn--ghost" disabled={saving} onClick={() => setPanel(null)}>
              {portalTx(locale, "back")}
            </button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

/** What the coach already sent for the coming days, with controls to change it. */
export function UpcomingWorkouts({
  report,
  onUpdate,
  onCancel,
}: {
  report: AthleteReport | null;
  /** Left out when the athlete does not share their plan: the list is then read-only. */
  onUpdate?: (assignmentId: number, patch: AssignmentPatch) => Promise<void>;
  onCancel?: (assignmentId: number) => Promise<void>;
}) {
  const locale = useLocale();
  const rows = normalizeUpcoming(report?.upcoming_sessions);
  if (!rows.length) return null;
  return (
    <article className="coach-block coach-upcoming">
      <h3>{portalTx(locale, "upcoming")}</h3>
      <ul className="coach-list">
        {rows.map((row) => (
          <UpcomingRow
            key={[row.assignment_id, row.date].join("-")}
            row={row}
            onUpdate={onUpdate}
            onCancel={onCancel}
          />
        ))}
      </ul>
    </article>
  );
}
