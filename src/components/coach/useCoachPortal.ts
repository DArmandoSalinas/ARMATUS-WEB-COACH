"use client";

import { useMemo, useSyncExternalStore } from "react";
import { createCoachPortalClient } from "@/lib/coachPortalClient";
import {
  readCoachToken,
  subscribeCoachSession,
} from "@/lib/coachPortalSession";

function serverToken(): string | null {
  return null;
}

export function useCoachToken(): string | null {
  return useSyncExternalStore(subscribeCoachSession, readCoachToken, serverToken);
}

export function useCoachPortalClient() {
  const token = useCoachToken();
  return useMemo(
    () =>
      createCoachPortalClient({
        getToken: () => token,
      }),
    [token],
  );
}
