"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { tx } from "@/lib/i18n";
import { BrandMark } from "./BrandMark";
import { LocaleToggle, useLocale } from "./LocaleToggle";
import { ThemeToggle } from "./ThemeToggle";

type SiteTopbarProps = {
  end?: ReactNode;
  /** Inside the coach portal the link to it is noise. */
  portal?: boolean;
};

export function SiteTopbar({ end, portal = false }: SiteTopbarProps) {
  const locale = useLocale();
  return (
    <header className="site-topbar no-print">
      <Link href="/coach" className="site-topbar__brand" aria-label="ARMATUS Coach Portal">
        <BrandMark size="compact" />
      </Link>
      <div className="site-topbar__end">
        {end}
        {portal ? null : (
          <Link href="/coach" className="site-topbar__portal">
            {tx(locale, "navPortal")}
          </Link>
        )}
        <LocaleToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}
