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
