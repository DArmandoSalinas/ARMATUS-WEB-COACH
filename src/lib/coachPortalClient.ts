import {
  CoachPortalError,
  classifyPortalError,
  extractApiDetail,
} from "./coachPortalErrors";
import { clientDateQuery, normalizeInviteCode } from "./coachPortalPlan";
import { normalizeBatchResults, type BatchAttempt } from "./coachBatch";
import type {
  AssignBatchResult,
  AssignmentPatch,
  AssignPlanPayload,
  AssignPlanResponse,
  AthleteReport,
  AthletesResponse,
  AuthTokenResponse,
  CoachMe,
  CoachNoteResponse,
  LinkAthleteResponse,
  ReportShare,
  ReportWindow,
  UnlinkResponse,
} from "./coachPortalTypes";
import { clampCoachNote } from "./coachPortalReport";
import {
  normalizeAthleteReport,
  normalizeAthletesResponse,
  normalizeCoachMe,
  normalizeLinkedAthlete,
} from "./coachPortalNormalize";
import { mergeAbortSignals } from "./coachPortalRequest";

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
    init: RequestInit & { auth?: boolean; allowEmpty?: boolean } = {},
  ): Promise<T> {
    const { auth = true, headers, allowEmpty = false, signal: callerSignal, ...rest } = init;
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
        signal: mergeAbortSignals(ctrl.signal, callerSignal),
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
        if (allowEmpty || res.status === 204 || res.status === 205) {
          return undefined as T;
        }
        throw new CoachPortalError(res.status, "unavailable", "empty");
      }
      return data as T;
    } catch (err) {
      if (err instanceof CoachPortalError) throw err;
      if (
        (err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        throw new CoachPortalError(
          0,
          "network",
          callerSignal?.aborted ? "aborted" : "timeout",
        );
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
    /** Also saves the name athletes see and the coach's unit, when given. */
    activate(profile: { name?: string; weight_unit?: string } = {}) {
      return request<{ account_kind: string; user_id: number }>(
        "/api/coach-portal/activate",
        {
          method: "POST",
          body: JSON.stringify({
            ...(profile.name?.trim() ? { name: profile.name.trim() } : {}),
            ...(profile.weight_unit ? { weight_unit: profile.weight_unit } : {}),
          }),
        },
      );
    },
    async me(signal?: AbortSignal) {
      return normalizeCoachMe(await request<CoachMe>("/api/coach-portal/me", { signal }));
    },
    async listAthletes(signal?: AbortSignal) {
      return normalizeAthletesResponse(
        await request<AthletesResponse>(`/api/coach-portal/athletes?${clientDateQuery()}`, {
          signal,
        }),
      );
    },
    async linkAthlete(inviteCode: string) {
      const linked = await request<LinkAthleteResponse>("/api/coach-portal/link", {
        method: "POST",
        body: JSON.stringify({ invite_code: normalizeInviteCode(inviteCode) }),
      });
      const athlete = normalizeLinkedAthlete(linked.athlete) ?? {
        athlete_id: linked.athlete_id,
        name: null,
        goal: null,
        adherence_7d_pct: null,
        sessions_7d: null,
        last_workout: null,
        readiness: null,
        injury_flag: null,
        injuries: null,
        consent: { logs: true, readiness: true, plan: true, injuries: true },
        linked_at: null,
      };
      return { ...linked, athlete_id: athlete.athlete_id, athlete };
    },
    async report(athleteId: number, days: ReportWindow, signal?: AbortSignal) {
      return normalizeAthleteReport(
        await request<AthleteReport>(
          `/api/coach-portal/athletes/${athleteId}/report?days=${days}&${clientDateQuery()}`,
          { signal },
        ),
      );
    },
    assignPlan(athleteId: number, payload: AssignPlanPayload) {
      return request<AssignPlanResponse>(
        `/api/coach-portal/athletes/${athleteId}/assign-plan?${clientDateQuery()}`,
        { method: "POST", body: JSON.stringify(payload) },
      );
    },
    /** Sends to several athletes at once. Repeating the same attempt never duplicates a workout. */
    async assignCoachWorkoutsBatch(attempt: BatchAttempt): Promise<AssignBatchResult[]> {
      const answer = await request<unknown>(`/api/coach-portal/assign-batch?${clientDateQuery()}`, {
        method: "POST",
        body: JSON.stringify({ idempotency_key: attempt.key, items: attempt.items }),
      });
      return normalizeBatchResults(answer, attempt.items);
    },
    async updateCoachAssignment(athleteId: number, assignmentId: number, patch: AssignmentPatch) {
      await request<unknown>(
        `/api/coach-portal/athletes/${athleteId}/assignments/${assignmentId}?${clientDateQuery()}`,
        { method: "PATCH", body: JSON.stringify(patch), allowEmpty: true },
      );
    },
    async cancelCoachAssignment(athleteId: number, assignmentId: number) {
      await request<unknown>(
        `/api/coach-portal/athletes/${athleteId}/assignments/${assignmentId}?${clientDateQuery()}`,
        { method: "DELETE", allowEmpty: true },
      );
    },
    async shareReport(athleteId: number, days: ReportWindow) {
      const share = await request<ReportShare>(
        `/api/coach-portal/athletes/${athleteId}/share?days=${days}&${clientDateQuery()}`,
        { method: "POST" },
      );
      if (!share?.url?.trim()) {
        throw new CoachPortalError(502, "unavailable", "empty");
      }
      return share;
    },
    /** Permanently deletes the signed-in coach account (backend answers 204). */
    async deleteAccount() {
      await request<void>("/auth/account", { method: "DELETE", allowEmpty: true });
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
