"use client";

import { useMemo, useSyncExternalStore } from "react";
import { createCoachPortalClient } from "@/lib/coachPortalClient";
import {
  peekCoachFlash,
  readCoachToken,
  subscribeCoachSession,
} from "@/lib/coachPortalSession";

function serverToken(): string | null {
  return null;
}

export function useCoachToken(): string | null {
  return useSyncExternalStore(subscribeCoachSession, readCoachToken, serverToken);
}

function serverFlash(): string | null {
  return null;
}

/** Session-expired or post-action notice waiting on the sign-in / roster screen. */
export function useCoachFlash(): string | null {
  return useSyncExternalStore(subscribeCoachSession, peekCoachFlash, serverFlash);
}

function subscribeSessionReady() {
  return () => undefined;
}

function clientSessionReady(): boolean {
  return true;
}

function serverSessionReady(): boolean {
  return false;
}

/** False during SSR/hydration so a stored JWT is not treated as signed-out. */
export function useCoachSessionReady(): boolean {
  return useSyncExternalStore(
    subscribeSessionReady,
    clientSessionReady,
    serverSessionReady,
  );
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
