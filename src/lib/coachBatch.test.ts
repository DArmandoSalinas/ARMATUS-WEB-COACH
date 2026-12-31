import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { PATCH } from "../app/api/portal/[...path]/route";
import { batchAttempt, normalizeBatchResults } from "./coachBatch";
import { createCoachPortalClient } from "./coachPortalClient";
import { classifyPortalError, CoachPortalError } from "./coachPortalErrors";
import { normalizeLinkedAthlete } from "./coachPortalNormalize";
import { buildWorkoutPayload } from "./coachPortalPlan";
import { rosterAction } from "./coachRoster";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const item = (athlete_id: number, date = "2027-01-04") => ({
  ...buildWorkoutPayload({
    title: "Upper A",
    notes: "",
    scheduled_date: date,
    exercises: [{ name: "Bench press", sets: 3, reps: "8", weight: "60" }],
  }),
  athlete_id,
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("batch assign", () => {
  it("keeps the key while the send is the same and changes it on any edit", () => {
    let n = 0;
    const key = () => "key-" + ++n;
    const first = batchAttempt(null, [item(1), item(2)], key);
    assert.equal(batchAttempt(first, [item(1), item(2)], key).key, first.key);
    assert.notEqual(batchAttempt(first, [item(1)], key).key, first.key);
    assert.notEqual(batchAttempt(first, [item(1), item(2, "2027-01-05")], key).key, first.key);
    assert.notEqual(batchAttempt(null, [item(1), item(2)], key).key, first.key);
  });

  it("posts the same body and key when a dropped send is retried", async () => {
    const bodies: string[] = [];
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: async (url, init) => {
        assert.match(url, /^\/api\/portal\/api\/coach-portal\/assign-batch\?/);
        assert.equal(init?.method, "POST");
        bodies.push(String(init?.body));
        if (bodies.length === 1) throw new TypeError("network down");
        return json(200, { results: [{ athlete_id: 1, assignment_id: 9 }] });
      },
    });
    const attempt = batchAttempt(null, [item(1)]);
    await assert.rejects(() => client.assignCoachWorkoutsBatch(attempt), CoachPortalError);
    assert.deepEqual(await client.assignCoachWorkoutsBatch(attempt), [{ athlete_id: 1, state: "sent" }]);
    assert.equal(bodies[0], bodies[1]);
    const body = JSON.parse(bodies[0]);
    assert.deepEqual(Object.keys(body), ["idempotency_key", "items"]);
    assert.equal(body.idempotency_key, attempt.key);
    assert.equal(body.items[0].athlete_id, 1);
    assert.equal(body.items[0].workout.main[0].target_weight_kg, 60);
  });

  it("never reports an athlete as sent unless the server said so", () => {
    const states = normalizeBatchResults(
      {
        results: [
          { athlete_id: 1, assignment_id: 5 },
          { athlete_id: 2, already_done: true, assignment_id: 6 },
          { athlete_id: 3, status: "error", error: "Plan not shared" },
          { athlete_id: 4 },
        ],
      },
      [1, 2, 3, 4, 5].map((id) => item(id)),
    ).map((row) => row.state);
    assert.deepEqual(states, ["sent", "done", "failed", "unconfirmed", "unconfirmed"]);
    assert.equal(normalizeBatchResults(null, [item(1)])[0].state, "unconfirmed");
  });
});

describe("changing a sent workout", () => {
  it("patches and deletes the assignment, accepting an empty answer", async () => {
    const calls: Array<[string | undefined, string, unknown]> = [];
    const client = createCoachPortalClient({
      getToken: () => "jwt",
      fetchImpl: async (url, init) => {
        calls.push([init?.method, url.split("?")[0], init?.body && JSON.parse(String(init.body))]);
        return new Response(null, { status: 204 });
      },
    });
    await client.updateCoachAssignment(44, 7, { scheduled_date: "2027-01-05" });
    await client.cancelCoachAssignment(44, 7);
    const path = "/api/portal/api/coach-portal/athletes/44/assignments/7";
    assert.deepEqual(calls, [
      ["PATCH", path, { scheduled_date: "2027-01-05" }],
      ["DELETE", path, undefined],
    ]);
  });

  it("forwards PATCH and its body through the proxy", async () => {
    globalThis.fetch = (async (input, init) => {
      assert.match(String(input), /\/athletes\/44\/assignments\/7$/);
      assert.equal(init?.method, "PATCH");
      assert.equal(init?.body, '{"title":"Upper B"}');
      return json(200, { assignment_id: 7 });
    }) as typeof fetch;
    const path = "api/coach-portal/athletes/44/assignments/7";
    const res = await PATCH(
      new Request("https://www.armatus.space/api/portal/" + path, {
        method: "PATCH",
        body: '{"title":"Upper B"}',
      }),
      { params: Promise.resolve({ path: path.split("/") }) },
    );
    assert.equal(res.status, 200);
  });

  it("tells a removed workout from a server without the route", () => {
    const path = "/api/coach-portal/athletes/44/assignments/7";
    assert.equal(classifyPortalError(404, "Assignment not found.", path), "assignment_gone");
    assert.equal(classifyPortalError(404, "Not Found", path), "unavailable");
    assert.equal(classifyPortalError(409, "Already logged", path), "conflict");
    assert.equal(classifyPortalError(403, "Plan not shared", "/api/coach-portal/assign-batch"), "plan_consent");
  });
});

describe("roster data", () => {
  it("reads upcoming dates and leaves them out when the server does", () => {
    const row = normalizeLinkedAthlete({ athlete_id: 1, upcoming_dates: ["2027-01-04T00:00:00", null] });
    assert.deepEqual(row?.upcoming_dates, ["2027-01-04"]);
    assert.equal(normalizeLinkedAthlete({ athlete_id: 1 })?.upcoming_dates, undefined);
  });

  it("does not hint at low readiness the athlete keeps private", () => {
    const row = normalizeLinkedAthlete({
      athlete_id: 1,
      signals: [{ code: "low_readiness", tone: "bad" }, { code: "needs_note", tone: "todo" }],
      consent: { logs: true, readiness: false, plan: true, injuries: true },
    });
    assert.equal(row && rosterAction(row).label, "actNote");
  });
});
