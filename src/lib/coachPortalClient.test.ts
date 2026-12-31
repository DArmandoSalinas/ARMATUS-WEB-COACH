import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createCoachPortalClient } from "./coachPortalClient";
import { classifyPortalError, CoachPortalError } from "./coachPortalErrors";
import {
  buildWeeklyPlanPayload,
  buildWorkoutPayload,
  displayDayFocus,
  emptyWeekDraft,
  normalizeInviteCode,
  weekdayLabel,
} from "./coachPortalPlan";
import { displayShared, privateLabel } from "./coachPortalConsent";
import { joinPortalTarget, portalPathAllowed } from "./coachPortalProxy";
import { armatusApiBaseUrl, DEFAULT_ARMATUS_API_URL } from "./armatusApi";

type Call = { url: string; init?: RequestInit };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("coach portal client", () => {
  it("logs in through the same-origin proxy and stores no password", async () => {
    const calls: Call[] = [];
    const client = createCoachPortalClient({
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return jsonResponse(200, {
          access_token: "jwt-1",
          token_type: "bearer",
        });
      },
    });
    const result = await client.login("coach@example.com", "Secret1234");
    assert.equal(result.access_token, "jwt-1");
    assert.equal(calls[0]?.url, "/api/portal/auth/login");
    assert.equal(calls[0]?.init?.method, "POST");
    const headers = new Headers(calls[0]?.init?.headers);
    assert.equal(headers.get("Authorization"), null);
  });

  it("sends the bearer token and normalizes invite codes", async () => {
    const calls: Call[] = [];
    const client = createCoachPortalClient({
      getToken: () => "jwt-coach",
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return jsonResponse(200, {
          linked: true,
          athlete_id: 44,
          athlete: { athlete_id: 44, name: "Luis" },
        });
      },
    });
    await client.linkAthlete(" k7m2pq ");
    const headers = new Headers(calls[0]?.init?.headers);
    assert.equal(headers.get("Authorization"), "Bearer jwt-coach");
    assert.equal(calls[0]?.url, "/api/portal/api/coach-portal/link");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      invite_code: "K7M2PQ",
    });
  });

  it("maps link error statuses to crisp kinds", async () => {
    const cases: Array<[number, string, string]> = [
      [400, "You cannot link to your own invite code.", "self_link"],
      [404, "Invite code is invalid or expired.", "invalid_code"],
      [409, "This athlete is already linked to a coach.", "already_linked"],
      [429, "Too many link attempts. Please try again later.", "rate_limit"],
    ];
    for (const [status, detail, kind] of cases) {
      const client = createCoachPortalClient({
        getToken: () => "jwt",
        fetchImpl: async () => jsonResponse(status, { detail }),
      });
      await assert.rejects(
        () => client.linkAthlete("K7M2PQ"),
        (err: unknown) => {
          assert.ok(err instanceof CoachPortalError);
          assert.equal(err.status, status);
          assert.equal(err.kind, kind);
          return true;
        },
      );
    }
  });

  it("maps a 403 on assign-plan to missing plan consent, not on roster loads", () => {
    assert.equal(
      classifyPortalError(403, "Plan not shared", "/api/coach-portal/athletes/44/assign-plan"),
      "plan_consent",
    );
    assert.equal(
      classifyPortalError(403, "Forbidden", "/api/coach-portal/me"),
      "unavailable",
    );
  });

  it("posts workout and weekly plan assignment payloads", async () => {
    const bodies: unknown[] = [];
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: async (_url, init) => {
        bodies.push(JSON.parse(String(init?.body)));
        return jsonResponse(200, {
          kind: "workout",
          assignment_id: 9,
          notes: "",
        });
      },
    });

    const workout = buildWorkoutPayload({
      title: "Hinge day",
      focus: "Posterior chain",
      notes: "RDL first, no conventional deadlift.",
      scheduled_date: "2026-12-21",
      exercises: [{ name: "RDL", sets: 3, reps: "6" }],
    });
    await client.assignPlan(44, workout);
    assert.deepEqual(bodies[0], {
      kind: "workout",
      title: "Hinge day",
      focus: "Posterior chain",
      notes: "RDL first, no conventional deadlift.",
      scheduled_date: "2026-12-21",
      workout: { title: "Hinge day", main: [{ name: "RDL", sets: 3, reps: "6" }] },
    });

    const week = buildWeeklyPlanPayload({
      notes: "Hinge emphasis on Friday.",
      days: [
        { day: "Monday", type: "Training", focus: "Push — chest", muscles: "Chest" },
        { day: "Tuesday", type: "Training", focus: "Pull — back", muscles: "Back" },
        { day: "Wednesday", type: "Training", focus: "Legs — squat", muscles: "Quads" },
        { day: "Thursday", type: "Rest", focus: "Rest", muscles: "" },
        { day: "Friday", type: "Training", focus: "Hinge — RDL", muscles: "Hamstrings" },
        { day: "Saturday", type: "Training", focus: "Upper — accessories", muscles: "Arms" },
        { day: "Sunday", type: "Rest", focus: "Rest", muscles: "" },
      ],
    });
    await client.assignPlan(44, week);
    const posted = bodies[1] as { kind: string; plan_text: string; notes: string };
    assert.equal(posted.kind, "weekly_plan");
    assert.equal(posted.notes, "Hinge emphasis on Friday.");
    assert.match(posted.plan_text, /```schedule/);
    assert.match(posted.plan_text, /"Monday"/);
    assert.match(posted.plan_text, /"Friday"/);
  });

  it("keeps English weekday keys in the weekly plan payload", () => {
    const days = emptyWeekDraft().map((day) =>
      day.day === "Sunday"
        ? { ...day, focus: "Descanso" }
        : { ...day, focus: day.focus || "Push" },
    );
    const payload = buildWeeklyPlanPayload({ notes: "", days });
    assert.match(payload.plan_text, /"Monday"/);
    assert.match(payload.plan_text, /"Sunday"/);
    assert.match(payload.plan_text, /"Rest"/);
    assert.doesNotMatch(payload.plan_text, /Lunes|Domingo|Descanso/);
    assert.equal(weekdayLabel("es", "Monday"), "Lunes");
    assert.equal(displayDayFocus("es", { type: "Rest", focus: "Rest" }), "Descanso");
  });

  it("requests the selected report window", async () => {
    const calls: Call[] = [];
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: async (url) => {
        calls.push({ url });
        return jsonResponse(200, { window_days: 90, adherence: null });
      },
    });
    const report = await client.report(44, 90);
    assert.match(
      calls[0]?.url ?? "",
      /^\/api\/portal\/api\/coach-portal\/athletes\/44\/report\?days=90&client_date=\d{4}-\d{2}-\d{2}&tz_offset_minutes=-?\d+$/,
    );
    assert.equal(report.adherence, null);
    assert.equal(report.window_days, 90);
  });

  it("aborts a stale report request without treating it as a timeout", async () => {
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: (_url, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
          });
        }),
    });
    const ctrl = new AbortController();
    const pending = client.report(44, 7, ctrl.signal);
    ctrl.abort();
    await assert.rejects(
      () => pending,
      (err: unknown) => {
        assert.ok(err instanceof CoachPortalError);
        assert.equal(err.detail, "aborted");
        return true;
      },
    );
  });

  it("posts a coach session note through the portal proxy", async () => {
    const calls: Call[] = [];
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return jsonResponse(200, {
          log_id: 91,
          coach_note: "Add a pause.",
          coach_noted_at: "2026-12-20T12:00:00Z",
          coach_name: "Diego",
        });
      },
    });
    const saved = await client.saveSessionNote(44, 91, "Add a pause.");
    assert.equal(calls[0]?.url, "/api/portal/api/coach-portal/athletes/44/logs/91/note");
    assert.equal(calls[0]?.init?.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { note: "Add a pause." });
    assert.equal(saved.coach_note, "Add a pause.");
  });

  it("treats account deletion 204 No Content as success", async () => {
    const calls: Call[] = [];
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return new Response(null, { status: 204 });
      },
    });
    await client.deleteAccount();
    assert.equal(calls[0]?.url, "/api/portal/auth/account");
    assert.equal(calls[0]?.init?.method, "DELETE");
    const headers = new Headers(calls[0]?.init?.headers);
    assert.equal(headers.get("Authorization"), "Bearer jwt");
  });

  it("treats unlink 204 No Content as success", async () => {
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: async () => new Response(null, { status: 204 }),
    });
    await client.unlink(44);
  });
});

describe("consent-null handling", () => {
  it("renders private copy when the athlete hid a field", () => {
    assert.equal(displayShared(null, "en"), privateLabel("en"));
    assert.equal(
      displayShared(null, "es"),
      "Tu atleta no lo comparte",
    );
    assert.equal(displayShared(75, "en", (n) => `${n}%`), "75%");
  });
});

describe("invite + proxy helpers", () => {
  it("uppercases and trims invite codes", () => {
    assert.equal(normalizeInviteCode(" k7-m2 pq "), "K7M2PQ");
    assert.equal(normalizeInviteCode("K7M2PQ99"), "K7M2PQ");
  });

  it("allowlists only coach portal routes", () => {
    assert.equal(portalPathAllowed("POST", "auth/login"), true);
    assert.equal(portalPathAllowed("GET", "api/coach-portal/athletes/44/report"), true);
    assert.equal(portalPathAllowed("POST", "api/coach-portal/athletes/44/logs/91/note"), true);
    assert.equal(portalPathAllowed("DELETE", "api/coach-portal/athletes/44"), true);
    assert.equal(portalPathAllowed("POST", "api/coach-portal/assign-batch"), true);
    assert.equal(portalPathAllowed("GET", "api/coach-portal/assign-batch"), false);
    assert.equal(portalPathAllowed("PATCH", "api/coach-portal/athletes/44/assignments/7"), true);
    assert.equal(portalPathAllowed("DELETE", "api/coach-portal/athletes/44/assignments/7"), true);
    assert.equal(portalPathAllowed("PATCH", "api/coach-portal/athletes/44"), false);
    assert.equal(portalPathAllowed("GET", "auth/export"), false);
    assert.equal(portalPathAllowed("DELETE", "auth/account"), true);
    assert.equal(portalPathAllowed("GET", "auth/account"), false);
    assert.equal(portalPathAllowed("POST", "plan/generate"), false);
  });

  it("joins proxy targets without path traversal segments", () => {
    assert.equal(
      joinPortalTarget(
        "https://api.example.test/",
        ["api", "coach-portal", "athletes", "44", "report"],
        "?days=30",
      ),
      "https://api.example.test/api/coach-portal/athletes/44/report?days=30",
    );
    assert.equal(
      joinPortalTarget("https://api.example.test", ["auth", "..", "login"], ""),
      "https://api.example.test/auth/login",
    );
  });

  it("defaults the API origin and honors env overrides", () => {
    assert.equal(armatusApiBaseUrl({}), DEFAULT_ARMATUS_API_URL);
    assert.equal(
      armatusApiBaseUrl({ ARMATUS_API_URL: "https://example.test/" }),
      "https://example.test",
    );
    assert.equal(
      armatusApiBaseUrl({
        NEXT_PUBLIC_ARMATUS_API_URL: "https://public.example.test",
      }),
      "https://public.example.test",
    );
    assert.equal(
      armatusApiBaseUrl({ ARMATUS_API_URL: "not-a-url" }),
      DEFAULT_ARMATUS_API_URL,
    );
    assert.equal(
      armatusApiBaseUrl({ ARMATUS_API_URL: "ftp://files.example.test" }),
      DEFAULT_ARMATUS_API_URL,
    );
  });
});
