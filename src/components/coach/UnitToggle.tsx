"use client";

import { useSyncExternalStore } from "react";
import { useLocale } from "@/components/LocaleToggle";
import { portalTx } from "@/lib/coachPortalCopy";
import { readUnit, saveUnit, subscribeUnit, type WeightUnit } from "@/lib/weightUnit";
import { isAuthPortalError, portalErrorMessage } from "@/lib/coachPortalErrors";
import { expireCoachSession } from "@/lib/coachPortalSession";
import { useCoachPortalClient } from "./useCoachPortal";

export function useUnit(): WeightUnit {
  return useSyncExternalStore(subscribeUnit, readUnit, () => "kg");
}

export function UnitToggle() {
  const locale = useLocale();
  const unit = useUnit();
  const client = useCoachPortalClient();

  function pick(next: WeightUnit) {
    saveUnit(next);
    // Also on the account, so another device opens in the same unit.
    client.activate({ weight_unit: next }).catch((err) => {
      if (isAuthPortalError(err)) expireCoachSession(portalErrorMessage(locale, err));
    });
  }

  return (
    <div className="theme-toggle" role="group" aria-label={portalTx(locale, "unitGroup")}>
      {(["kg", "lb"] as const).map((value) => (
        <button
          key={value}
          type="button"
          className={["theme-toggle__btn", unit === value ? "is-on" : ""].join(" ").trim()}
          aria-pressed={unit === value}
          onClick={() => pick(value)}
        >
          {value.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
