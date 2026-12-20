export const COACH_TOKEN_KEY = "armatus-coach-jwt";
export const COACH_SESSION_EVENT = "armatus-coach-session";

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

export function subscribeCoachSession(onChange: () => void) {
  const wrap = () => onChange();
  window.addEventListener(COACH_SESSION_EVENT, wrap);
  window.addEventListener("storage", wrap);
  return () => {
    window.removeEventListener(COACH_SESSION_EVENT, wrap);
    window.removeEventListener("storage", wrap);
  };
}
