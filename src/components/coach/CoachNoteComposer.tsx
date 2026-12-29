"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatStamp } from "@/lib/coachPortalDates";
import { CoachPortalError } from "@/lib/coachPortalErrors";
import {
  COACH_NOTE_MAX,
  clampCoachNote,
} from "@/lib/coachPortalReport";
import type { CoachNoteResponse } from "@/lib/coachPortalTypes";

export function CoachNoteComposer({
  logId,
  note,
  notedAt,
  onSave,
  collapsed = false,
}: {
  logId: number;
  note: string | null;
  notedAt?: string | null;
  /** Start as a single button instead of an open text box. */
  collapsed?: boolean;
  onSave: (logId: number, note: string) => Promise<CoachNoteResponse>;
}) {
  const locale = useLocale();
  const saved = note?.trim() || "";
  const [editing, setEditing] = useState(!saved && !collapsed);
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function persist(next: string) {
    const clean = clampCoachNote(next).trim();
    if (next.length > COACH_NOTE_MAX) {
      setError(portalTx(locale, "noteTooLong"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await onSave(logId, clean);
      const stored = result.coach_note?.trim() || "";
      setDraft(stored);
      setEditing(!stored && !collapsed);
    } catch (err) {
      if (err instanceof CoachPortalError && (err.status === 404 || err.status === 405 || err.kind === "unavailable")) {
        setError(portalTx(locale, "noteUnavailable"));
      } else {
        setError(portalTx(locale, "noteFailed"));
      }
    } finally {
      setBusy(false);
    }
  }

  if (!editing && !saved) {
    return (
      <button
        type="button"
        className="btn btn--soft coach-add"
        onClick={() => setEditing(true)}
      >
        + {portalTx(locale, "addNote")}
      </button>
    );
  }

  return (
    <div className="coach-note">
      <div className="coach-note__head">
        <h4>{portalTx(locale, "coachNote")}</h4>
        {notedAt ? (
          <span className="coach-note__meta tabular-nums">
            {portalTx(locale, "notedAt")}: {formatStamp(notedAt, locale)}
          </span>
        ) : null}
      </div>

      {!editing && saved ? (
        <>
          <p className="coach-note__body">{saved}</p>
          <div className="coach-note__row">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setDraft(saved);
                setEditing(true);
                setError(null);
              }}
            >
              {portalTx(locale, "editNote")}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              disabled={busy}
              onClick={() => persist("")}
            >
              {portalTx(locale, "clearNote")}
            </button>
          </div>
        </>
      ) : (
        <>
          <label className="coach-field">
            <span className="sr-only">{portalTx(locale, "coachNote")}</span>
            <textarea
              value={draft}
              maxLength={COACH_NOTE_MAX}
              rows={3}
              placeholder={portalTx(locale, "coachNotePh")}
              onChange={(e) => setDraft(clampCoachNote(e.target.value))}
            />
          </label>
          <small className="coach-help">{portalTx(locale, "coachNoteHelp")}</small>
          <div className="coach-note__row">
            <button
              type="button"
              className="btn btn--soft"
              disabled={busy || draft.trim() === saved}
              onClick={() => persist(draft)}
            >
              {busy ? portalTx(locale, "savingNote") : portalTx(locale, "saveNote")}
            </button>
            {saved || collapsed ? (
              <button
                type="button"
                className="btn btn--ghost"
                disabled={busy}
                onClick={() => {
                  setDraft(saved);
                  setEditing(false);
                  setError(null);
                }}
              >
                {portalTx(locale, "cancel")}
              </button>
            ) : null}
            <span className="coach-note__count tabular-nums">
              {draft.length}/{COACH_NOTE_MAX}
            </span>
          </div>
        </>
      )}

      {error ? <p className="coach-note__error" role="alert">{error}</p> : null}
    </div>
  );
}
