import { NextResponse } from "next/server";
import { armatusApiBaseUrl } from "@/lib/armatusApi";
import {
  joinPortalTarget,
  portalPathAllowed,
} from "@/lib/coachPortalProxy";

export const maxDuration = 30;
export const dynamic = "force-dynamic";

/** Stay under maxDuration so a hung Railway host returns 502 instead of a dead function. */
const UPSTREAM_TIMEOUT_MS = 25_000;

type Ctx = { params: Promise<{ path: string[] }> };

async function proxy(req: Request, ctx: Ctx) {
  const { path } = await ctx.params;
  const joined = (path || []).join("/");
  if (!portalPathAllowed(req.method, joined)) {
    return NextResponse.json({ detail: "Not Found" }, { status: 404 });
  }

  const url = new URL(req.url);
  const target = joinPortalTarget(armatusApiBaseUrl(), path, url.search);
  const headers = new Headers();
  headers.set("Accept", "application/json");
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const auth = req.headers.get("authorization");
  if (auth) headers.set("Authorization", auth);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS);
  const init: RequestInit = {
    method: req.method,
    headers,
    cache: "no-store",
    signal: ctrl.signal,
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.text();
  }

  try {
    const upstream = await fetch(target, init);
    const body = await upstream.text();
    const out = new NextResponse(body, { status: upstream.status });
    const upstreamType = upstream.headers.get("content-type");
    out.headers.set(
      "Content-Type",
      upstreamType || "application/json; charset=utf-8",
    );
    return out;
  } catch (err) {
    console.error("[api/portal]", err);
    return NextResponse.json(
      { detail: "Coach portal upstream unavailable." },
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}

export const GET = proxy;
export const POST = proxy;
export const DELETE = proxy;
