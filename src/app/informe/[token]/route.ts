import { armatusApiBaseUrl } from "@/lib/armatusApi";
import { forwardUpstreamResponse } from "@/lib/coachPortalProxy";
import { informeErrorResponse } from "@/lib/informeErrorPage";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Ctx = { params: Promise<{ token: string }> };

const UPSTREAM_TIMEOUT_MS = 25_000;

/**
 * Shared athlete reports open on our own domain; the API renders the page.
 * Served through this handler (instead of an external rewrite) so the privacy
 * headers below are always present: the link must not be indexed and its token
 * must not leak through the Referer header.
 */
export async function GET(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const search = new URL(req.url).search;
  const target =
    armatusApiBaseUrl() +
    "/api/coach-reports/share/" +
    encodeURIComponent(token) +
    search;
  const headers = new Headers();
  const accept = req.headers.get("accept");
  if (accept) headers.set("Accept", accept);

  const privacy = {
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "private, no-store",
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstream = await fetch(target, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (upstream.status === 404 || upstream.status === 410) {
      return informeErrorResponse(req, "invalid", 404, privacy);
    }
    if (!upstream.ok && upstream.status !== 304) {
      return informeErrorResponse(req, "unavailable", upstream.status >= 500 ? 502 : upstream.status, privacy);
    }
    return forwardUpstreamResponse(
      upstream,
      "text/html; charset=utf-8",
      privacy,
    );
  } catch (err) {
    console.error("[informe]", err);
    return informeErrorResponse(req, "unavailable", 502, privacy);
  } finally {
    clearTimeout(timer);
  }
}
