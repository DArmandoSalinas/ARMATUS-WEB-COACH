"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMark } from "./BrandMark";
import { LocaleToggle } from "./LocaleToggle";
import { ThemeToggle } from "./ThemeToggle";

type SiteTopbarProps = {
  end?: ReactNode;
  /** Kept so existing coach screens can mark themselves as the portal. */
  portal?: boolean;
};

export function SiteTopbar({ end }: SiteTopbarProps) {
  return (
    <header className="site-topbar no-print">
      <Link href="/coach" className="site-topbar__brand" aria-label="ARMATUS Coach Studio">
        <BrandMark size="compact" />
      </Link>
      <div className="site-topbar__end">
        {end}
        <LocaleToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}
