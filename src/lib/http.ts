import { readLocale, tx } from "./i18n";

/** Client fetch with a hard timeout so Generate / Revisar never looks dead. */
export const FETCH_TIMEOUT_MS = 115_000;

function clientLocale() {
  try {
    return typeof window === "undefined" ? "es" : readLocale();
  } catch {
    return "es" as const;
  }
}

export async function fetchJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<{ ok: boolean; status: number; data: T }> {
  const { timeoutMs = FETCH_TIMEOUT_MS, signal, ...rest } = init;
  const ctrl = new AbortController();

  if (signal) {
    if (signal.aborted) ctrl.abort(signal.reason);
    else {
      signal.addEventListener("abort", () => ctrl.abort(signal.reason), {
        once: true,
      });
    }
  }

  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...rest, signal: ctrl.signal });
    let data: T;
    try {
      data = (await res.json()) as T;
    } catch {
      throw new Error(tx(clientLocale(), "fetchBadJson"));
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    if (isAbortError(err)) {
      throw new Error(tx(clientLocale(), "fetchTimeout"));
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && err.name === "AbortError")
  );
}
