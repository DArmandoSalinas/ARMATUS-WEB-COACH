"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { tx } from "@/lib/i18n";
import { BrandMark } from "./BrandMark";
import { LocaleToggle, useLocale } from "./LocaleToggle";
import { RecentRoutines } from "./RecentRoutines";
import { ThemeToggle } from "./ThemeToggle";

type SiteTopbarProps = {
  end?: ReactNode;
};

export function SiteTopbar({ end }: SiteTopbarProps) {
  const locale = useLocale();
  return (
    <>
      <header className="site-topbar no-print">
        <Link href="/" className="site-topbar__brand" aria-label="ARMATUS Coach Studio">
          <BrandMark size="compact" />
        </Link>
        <div className="site-topbar__end">
          {end}
          <Link href="/coach" className="site-topbar__portal">
            {tx(locale, "navPortal")}
          </Link>
          <LocaleToggle />
          <ThemeToggle />
        </div>
      </header>
      <RecentRoutines />
    </>
  );
}
