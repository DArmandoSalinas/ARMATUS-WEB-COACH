export const COACH_TOKEN_KEY = "armatus-coach-jwt";
export const COACH_SESSION_EVENT = "armatus-coach-session";
export const COACH_FLASH_KEY = "armatus-coach-flash";

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readCoachToken(): string | null {
  try {
    const token = storage()?.getItem(COACH_TOKEN_KEY)?.trim();
    return token || null;
  } catch {
    return null;
  }
}

export function writeCoachToken(token: string) {
  const value = token.trim();
  try {
    if (value) storage()?.setItem(COACH_TOKEN_KEY, value);
    else storage()?.removeItem(COACH_TOKEN_KEY);
  } catch {
    /* private mode / quota */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(COACH_SESSION_EVENT));
  }
}

export function clearCoachToken() {
  writeCoachToken("");
}

export function clearCoachFlash() {
  writeCoachFlash("");
}

/** Drop the JWT. Pass a flash to show it on the sign-in screen; omit it to keep an existing flash. */
export function expireCoachSession(flash?: string) {
  if (typeof flash === "string") writeCoachFlash(flash);
  clearCoachToken();
}

export function signOutCoach() {
  clearCoachFlash();
  clearCoachToken();
}

function notifyCoachSession() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(COACH_SESSION_EVENT));
  }
}

export function writeCoachFlash(message: string) {
  const value = message.trim();
  try {
    if (value) window.sessionStorage.setItem(COACH_FLASH_KEY, value);
    else window.sessionStorage.removeItem(COACH_FLASH_KEY);
  } catch {
    /* private mode / quota */
  }
  notifyCoachSession();
}

export function peekCoachFlash(): string | null {
  try {
    return window.sessionStorage.getItem(COACH_FLASH_KEY)?.trim() || null;
  } catch {
    return null;
  }
}

export function takeCoachFlash(): string | null {
  const value = peekCoachFlash();
  try {
    window.sessionStorage.removeItem(COACH_FLASH_KEY);
  } catch {
    /* private mode / quota */
  }
  if (value) notifyCoachSession();
  return value;
}

export function subscribeCoachSession(onChange: () => void) {
  const wrap = () => onChange();
  window.addEventListener(COACH_SESSION_EVENT, wrap);
  window.addEventListener("storage", wrap);
  return () => {
    window.removeEventListener(COACH_SESSION_EVENT, wrap);
    window.removeEventListener("storage", wrap);
  };
}

export type CoachAthleteGate = "wait" | "redirect" | "allow";

/** Wait for the client token read before sending a signed-in coach away. */
export function coachAthleteRouteGate(input: {
  sessionReady: boolean;
  token: string | null;
  athleteId: string;
}): CoachAthleteGate {
  if (!input.sessionReady) return "wait";
  const id = Number(input.athleteId);
  if (!input.token || !Number.isInteger(id) || id <= 0) return "redirect";
  return "allow";
}
