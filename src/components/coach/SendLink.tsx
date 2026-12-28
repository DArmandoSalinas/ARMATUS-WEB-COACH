"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";

/** A text the coach sends from their own apps: copy it, or open WhatsApp with it. */
export function SendLink({ value, message, multiline = false }: {
  /** Shown and copied. */
  value: string;
  /** What WhatsApp opens with. */
  message: string;
  multiline?: boolean;
}) {
  const locale = useLocale();
  const box = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimer.current != null) window.clearTimeout(copiedTimer.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      box.current?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    if (copiedTimer.current != null) window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 2500);
  }

  const shared = {
    ref: box,
    readOnly: true,
    value,
    "aria-label": portalTx(locale, "toSend"),
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => e.target.select(),
  };

  return (
    <div className="coach-send">
      <div className="coach-field">
        {multiline ? <textarea className="coach-send__message" rows={7} {...shared} /> : <input {...shared} />}
      </div>
      <div className="coach-send__row">
        <button type="button" className="btn btn--soft" onClick={copy} aria-live="polite">
          {portalTx(locale, copied ? "copied" : "copy")}
        </button>
        <a
          className="btn btn--soft"
          href={"https://wa.me/?text=" + encodeURIComponent(message)}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp
        </a>
      </div>
    </div>
  );
}
