const ALLOWED: Array<{ method: string; pattern: RegExp }> = [
  { method: "POST", pattern: /^auth\/login$/ },
  { method: "POST", pattern: /^auth\/register$/ },
  { method: "DELETE", pattern: /^auth\/account$/ },
  { method: "POST", pattern: /^api\/coach-portal\/activate$/ },
  { method: "GET", pattern: /^api\/coach-portal\/me$/ },
  { method: "POST", pattern: /^api\/coach-portal\/link$/ },
  { method: "GET", pattern: /^api\/coach-portal\/athletes$/ },
  {
    method: "GET",
    pattern: /^api\/coach-portal\/athletes\/\d+\/report$/,
  },
  { method: "POST", pattern: /^api\/coach-portal\/athletes\/\d+\/share$/ },
  {
    method: "POST",
    pattern: /^api\/coach-portal\/athletes\/\d+\/assign-plan$/,
  },
  {
    method: "POST",
    pattern: /^api\/coach-portal\/athletes\/\d+\/logs\/\d+\/note$/,
  },
  { method: "DELETE", pattern: /^api\/coach-portal\/athletes\/\d+$/ },
  { method: "POST", pattern: /^api\/coach-portal\/assign-batch$/ },
  {
    method: "PATCH",
    pattern: /^api\/coach-portal\/athletes\/\d+\/assignments\/\d+$/,
  },
  {
    method: "DELETE",
    pattern: /^api\/coach-portal\/athletes\/\d+\/assignments\/\d+$/,
  },
];

export function portalPathAllowed(method: string, path: string): boolean {
  const clean = path.replace(/^\/+/, "").replace(/\/+$/, "");
  return ALLOWED.some(
    (rule) => rule.method === method.toUpperCase() && rule.pattern.test(clean),
  );
}

export function joinPortalTarget(
  baseUrl: string,
  pathSegments: string[],
  search: string,
): string {
  const path = pathSegments
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .map(encodeURIComponent)
    .join("/");
  const qs = search.startsWith("?") ? search : search ? `?${search}` : "";
  return `${baseUrl.replace(/\/+$/, "")}/${path}${qs}`;
}

/** Fetch/NextResponse reject a body (even "") for these status codes. */
export function isNullBodyStatus(status: number): boolean {
  return status === 204 || status === 205 || status === 304;
}

/**
 * Rebuild an upstream Response for the browser. Null-body statuses must use a
 * null body; passing the empty string from `upstream.text()` throws TypeError
 * and the portal proxy would otherwise map that to 502.
 */
export async function forwardUpstreamResponse(
  upstream: Response,
  fallbackContentType = "application/json; charset=utf-8",
  extraHeaders?: HeadersInit,
): Promise<Response> {
  const headers = new Headers(extraHeaders);
  const upstreamType = upstream.headers.get("content-type");
  if (upstreamType) headers.set("Content-Type", upstreamType);
  else if (!isNullBodyStatus(upstream.status) && !headers.has("Content-Type")) {
    headers.set("Content-Type", fallbackContentType);
  }

  if (isNullBodyStatus(upstream.status)) {
    return new Response(null, { status: upstream.status, headers });
  }

  const body = await upstream.arrayBuffer();
  return new Response(body, { status: upstream.status, headers });
}
