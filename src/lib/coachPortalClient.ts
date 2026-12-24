import {
  CoachPortalError,
  classifyPortalError,
  extractApiDetail,
} from "./coachPortalErrors";
import { clientDateQuery, normalizeInviteCode } from "./coachPortalPlan";
import type {
  AssignPlanPayload,
  AssignPlanResponse,
  AthleteReport,
  AthletesResponse,
  AuthTokenResponse,
  CoachMe,
  CoachNoteResponse,
  LinkAthleteResponse,
  ReportWindow,
  UnlinkResponse,
} from "./coachPortalTypes";
import { clampCoachNote } from "./coachPortalReport";

export const PORTAL_PROXY_PREFIX = "/api/portal";
export const PORTAL_TIMEOUT_MS = 20_000;

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export type CoachPortalClientOptions = {
  fetchImpl?: FetchLike;
  getToken?: () => string | null;
  timeoutMs?: number;
};

function joinUrl(path: string): string {
  return `${PORTAL_PROXY_PREFIX}${path.startsWith("/") ? path : `/${path}`}`;
}

async function parseBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { detail: text };
  }
}

export function createCoachPortalClient(options: CoachPortalClientOptions = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? PORTAL_TIMEOUT_MS;

  async function request<T>(
    path: string,
    init: RequestInit & { auth?: boolean } = {},
  ): Promise<T> {
    const { auth = true, headers, ...rest } = init;
    const token = auth ? options.getToken?.() ?? null : null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const merged = new Headers(headers);
    if (!merged.has("Content-Type") && rest.body) {
      merged.set("Content-Type", "application/json");
    }
    if (token) merged.set("Authorization", `Bearer ${token}`);

    try {
      const res = await fetchImpl(joinUrl(path), {
        ...rest,
        headers: merged,
        signal: ctrl.signal,
      });
      const data = await parseBody(res);
      if (!res.ok) {
        const detail = extractApiDetail(data);
        throw new CoachPortalError(
          res.status,
          classifyPortalError(res.status, detail, path),
          detail || `HTTP ${res.status}`,
        );
      }
      if (data == null) {
        throw new CoachPortalError(res.status, "unavailable", "empty");
      }
      return data as T;
    } catch (err) {
      if (err instanceof CoachPortalError) throw err;
      if (
        (err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        throw new CoachPortalError(0, "network", "timeout");
      }
      throw new CoachPortalError(
        0,
        "network",
        err instanceof Error ? err.message : "network",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    login(email: string, password: string) {
      return request<AuthTokenResponse>("/auth/login", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email, password }),
      });
    },
    register(email: string, password: string) {
      return request<AuthTokenResponse>("/auth/register", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email, password }),
      });
    },
    /** Also saves the name athletes see, when given. */
    activate(name?: string) {
      return request<{ account_kind: string; user_id: number }>(
        "/api/coach-portal/activate",
        {
          method: "POST",
          body: JSON.stringify(name?.trim() ? { name: name.trim() } : {}),
        },
      );
    },
    me() {
      return request<CoachMe>("/api/coach-portal/me");
    },
    listAthletes() {
      return request<AthletesResponse>(`/api/coach-portal/athletes?${clientDateQuery()}`);
    },
    linkAthlete(inviteCode: string) {
      return request<LinkAthleteResponse>("/api/coach-portal/link", {
        method: "POST",
        body: JSON.stringify({ invite_code: normalizeInviteCode(inviteCode) }),
      });
    },
    report(athleteId: number, days: ReportWindow) {
      return request<AthleteReport>(
        `/api/coach-portal/athletes/${athleteId}/report?days=${days}&${clientDateQuery()}`,
      );
    },
    assignPlan(athleteId: number, payload: AssignPlanPayload) {
      return request<AssignPlanResponse>(
        `/api/coach-portal/athletes/${athleteId}/assign-plan?${clientDateQuery()}`,
        { method: "POST", body: JSON.stringify(payload) },
      );
    },
    unlink(athleteId: number) {
      return request<UnlinkResponse>(
        `/api/coach-portal/athletes/${athleteId}`,
        { method: "DELETE" },
      );
    },
    saveSessionNote(athleteId: number, logId: number, note: string) {
      return request<CoachNoteResponse>(
        `/api/coach-portal/athletes/${athleteId}/logs/${logId}/note`,
        {
          method: "POST",
          body: JSON.stringify({ note: clampCoachNote(note) }),
        },
      );
    },
  };
}

export type CoachPortalClient = ReturnType<typeof createCoachPortalClient>;
