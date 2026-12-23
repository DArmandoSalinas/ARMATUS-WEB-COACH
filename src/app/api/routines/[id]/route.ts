import { NextResponse } from "next/server";
import { apiLocale, tx } from "@/lib/i18n";
import { fetchRemoteRoutine } from "@/lib/remoteRoutine";

export const maxDuration = 30;

type Ctx = { params: Promise<{ id: string }> };

/** Fetch a published routine by id (for other browsers / shared links). */
export async function GET(req: Request, ctx: Ctx) {
  const locale = apiLocale(new URL(req.url).searchParams.get("locale"));
  try {
    const { id } = await ctx.params;
    const routine = await fetchRemoteRoutine(id);
    if (!routine) {
      return NextResponse.json(
        { error: tx(locale, "apiMissingRoutine") },
        { status: 404 },
      );
    }
    return NextResponse.json({ routine });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : tx(locale, "apiLoadFail");
    console.error("[api/routines GET]", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
