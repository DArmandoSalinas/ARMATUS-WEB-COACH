import { NextResponse } from "next/server";
import { apiLocale, tx } from "@/lib/i18n";
import type { Routine } from "@/lib/types";
import { publishRoutineJson } from "@/lib/remoteRoutine";

export const maxDuration = 60;

/** Publish lean routine JSON (images must already be remote URLs). */
export async function POST(req: Request) {
  let locale = apiLocale(undefined);
  try {
    const body = (await req.json()) as { routine?: Routine; locale?: string };
    locale = apiLocale(body.locale);
    const routine = body.routine;
    if (!routine?.id || !Array.isArray(routine.exercises)) {
      return NextResponse.json(
        { error: tx(locale, "apiBadRoutine") },
        { status: 400 },
      );
    }

    const result = await publishRoutineJson(routine, locale);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || tx(locale, "apiPublishFail") },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      id: routine.id,
      blobUrl: result.url,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : tx(locale, "apiPublishFail");
    console.error("[api/routines POST]", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
