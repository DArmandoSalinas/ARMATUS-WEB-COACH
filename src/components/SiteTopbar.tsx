"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { portalTx } from "@/lib/coachPortalCopy";
import { BrandMark } from "./BrandMark";
import { LocaleToggle, useLocale } from "./LocaleToggle";
import { ThemeToggle } from "./ThemeToggle";

type SiteTopbarProps = {
  /** Always visible, such as the way back. */
  lead?: ReactNode;
  /** Account controls; on a phone they fold into the settings button. */
  end?: ReactNode;
  /** Coach screens: quiet controls, one row on a phone. */
  portal?: boolean;
};

export function SiteTopbar({ lead, end, portal = false }: SiteTopbarProps) {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const controls = (
    <>
      {end}
      <LocaleToggle />
      <ThemeToggle />
    </>
  );
  return (
    <header className={"site-topbar no-print" + (portal ? " site-topbar--portal" : "")}>
      <Link href="/coach" className="site-topbar__brand" aria-label="ARMATUS Coach Studio">
        <BrandMark size="compact" />
      </Link>
      <div className="site-topbar__end">
        {lead}
        {portal ? (
          <>
            <button
              type="button"
              className="site-topbar__menu"
              aria-expanded={open}
              aria-controls="site-settings"
              onClick={() => setOpen((prev) => !prev)}
            >
              {portalTx(locale, "menu")}
            </button>
            <div id="site-settings" className={"site-topbar__settings" + (open ? " is-open" : "")}>
              {controls}
            </div>
          </>
        ) : (
          controls
        )}
      </div>
    </header>
  );
}
