"use client";

import { SiteTopbar } from "@/components/SiteTopbar";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";

export function CoachLoadingScreen() {
  const locale = useLocale();
  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <SiteTopbar portal />
      <div className="flex flex-1 items-center justify-center">
        <div className="coach-boot">
          <div className="loading-core" />
          <p>{portalTx(locale, "loading")}</p>
        </div>
      </div>
    </div>
  );
}
