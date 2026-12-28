import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { DELETE, GET } from "../app/api/portal/[...path]/route";
import { GET as getSharedReport } from "../app/informe/[token]/route";
import {
  forwardUpstreamResponse,
  isNullBodyStatus,
} from "./coachPortalProxy";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("null-body upstream forwarding", () => {
  it("recognizes HTTP statuses that cannot carry a body", () => {
    assert.equal(isNullBodyStatus(204), true);
    assert.equal(isNullBodyStatus(205), true);
    assert.equal(isNullBodyStatus(304), true);
    assert.equal(isNullBodyStatus(200), false);
    assert.equal(isNullBodyStatus(401), false);
  });

  it("forwards 204/205/304 without throwing or inventing a body", async () => {
    for (const status of [204, 205, 304]) {
      const forwarded = await forwardUpstreamResponse(
        new Response(null, { status }),
      );
      assert.equal(forwarded.status, status);
      assert.equal(await forwarded.text(), "");
      assert.equal(forwarded.headers.get("content-type"), null);
    }
  });

  it("still forwards JSON bodies for ordinary statuses", async () => {
    const forwarded = await forwardUpstreamResponse(
      new Response(JSON.stringify({ detail: "Not authenticated." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );
    assert.equal(forwarded.status, 401);
    assert.equal(forwarded.headers.get("content-type"), "application/json");
    assert.deepEqual(await forwarded.json(), { detail: "Not authenticated." });
  });
});

describe("portal proxy route", () => {
  it("forwards DELETE /auth/account 204 instead of returning 502", async () => {
    globalThis.fetch = (async (input, init) => {
      assert.match(String(input), /\/auth\/account$/);
      assert.equal(init?.method, "DELETE");
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("Authorization"), "Bearer jwt-coach");
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    const res = await DELETE(
      new Request("https://www.armatus.space/api/portal/auth/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer jwt-coach" },
      }),
      { params: Promise.resolve({ path: ["auth", "account"] }) },
    );

    assert.equal(res.status, 204);
    assert.equal(await res.text(), "");
  });

  it("forwards 205 and 304 without mapping them to upstream unavailable", async () => {
    for (const status of [205, 304]) {
      globalThis.fetch = (async () => new Response(null, { status })) as typeof fetch;
      const res = await GET(
        new Request("https://www.armatus.space/api/portal/api/coach-portal/me"),
        { params: Promise.resolve({ path: ["api", "coach-portal", "me"] }) },
      );
      assert.equal(res.status, status);
      assert.equal(await res.text(), "");
    }
  });

  it("still returns JSON error bodies from upstream", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ detail: "Not authenticated." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    const res = await DELETE(
      new Request("https://www.armatus.space/api/portal/auth/account", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ path: ["auth", "account"] }) },
    );

    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { detail: "Not authenticated." });
  });
});

describe("shared report proxy", () => {
  it("forwards a 304 without turning it into 502", async () => {
    globalThis.fetch = (async () => new Response(null, { status: 304 })) as typeof fetch;
    const res = await getSharedReport(
      new Request("https://www.armatus.space/informe/share-token"),
      { params: Promise.resolve({ token: "share-token" }) },
    );
    assert.equal(res.status, 304);
    assert.equal(res.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.equal(await res.text(), "");
  });

  it("renders a dark HTML page when the report link is invalid or expired", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ detail: "Report link is invalid or expired." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    const res = await getSharedReport(
      new Request("https://www.armatus.space/informe/expired-token?lang=en"),
      { params: Promise.resolve({ token: "expired-token" }) },
    );
    const html = await res.text();
    assert.equal(res.status, 404);
    assert.match(res.headers.get("content-type") || "", /text\/html/);
    assert.equal(res.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.match(html, /This report is no longer available/);
    assert.match(html, /https:\/\/www.armatus.space/);
    assert.doesNotMatch(html, /Report link is invalid or expired/);
    assert.doesNotMatch(html, /"detail"/);
  });
});
