import { NextResponse } from "next/server";
import { armatusApiBaseUrl } from "@/lib/armatusApi";
import {
  joinPortalTarget,
  portalPathAllowed,
} from "@/lib/coachPortalProxy";

export const maxDuration = 30;
export const dynamic = "force-dynamic";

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

  const init: RequestInit = {
    method: req.method,
    headers,
    cache: "no-store",
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.text();
  }

  try {
    const upstream = await fetch(target, init);
    const body = await upstream.text();
    const out = new NextResponse(body, { status: upstream.status });
    const upstreamType = upstream.headers.get("content-type");
    if (upstreamType) out.headers.set("Content-Type", upstreamType);
    return out;
  } catch (err) {
    console.error("[api/portal]", err);
    return NextResponse.json(
      { detail: "Coach portal upstream unavailable." },
      { status: 502 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const DELETE = proxy;
