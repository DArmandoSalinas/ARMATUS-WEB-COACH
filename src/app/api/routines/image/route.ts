import { NextResponse } from "next/server";
import { apiLocale, tx } from "@/lib/i18n";
import { publishExerciseImage } from "@/lib/remoteRoutine";

export const maxDuration = 60;

/** Upload a single exercise image to Blob. */
export async function POST(req: Request) {
  let locale = apiLocale(undefined);
  try {
    const body = (await req.json()) as {
      routineId?: string;
      exerciseId?: string;
      dataUrl?: string;
      locale?: string;
    };
    locale = apiLocale(body.locale);
    const routineId = body.routineId?.trim();
    const exerciseId = body.exerciseId?.trim();
    const dataUrl = body.dataUrl?.trim();
    if (!routineId || !exerciseId || !dataUrl?.startsWith("data:")) {
      return NextResponse.json(
        { error: tx(locale, "apiNeedImage") },
        { status: 400 },
      );
    }

    const result = await publishExerciseImage({
      routineId,
      exerciseId,
      dataUrl,
      locale,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 503 });
    }
    return NextResponse.json({ ok: true, url: result.url });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : tx(locale, "apiUploadFail");
    console.error("[api/routines/image]", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
