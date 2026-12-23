/** Production FastAPI host for the ARMATUS athlete app + coach portal. */
export const DEFAULT_ARMATUS_API_URL =
  "https://astonishing-reverence-production.up.railway.app";

function trimSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function isHttpOrigin(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Server-side API origin. Prefer ARMATUS_API_URL; NEXT_PUBLIC_ is accepted so
 * existing deploys can share one var. Browser calls go through `/api/portal`
 * because the FastAPI CORS allowlist does not include this web origin.
 * Invalid or non-http values fall back to the Railway production API.
 */
export function armatusApiBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const candidates = [
    env.ARMATUS_API_URL?.trim(),
    env.NEXT_PUBLIC_ARMATUS_API_URL?.trim(),
    DEFAULT_ARMATUS_API_URL,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const trimmed = trimSlash(raw);
    if (isHttpOrigin(trimmed)) return trimmed;
  }
  return DEFAULT_ARMATUS_API_URL;
}
