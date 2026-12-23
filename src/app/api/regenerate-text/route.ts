import { NextResponse } from "next/server";
import { apiLocale, tx } from "@/lib/i18n";
import { regenerateExerciseText } from "@/lib/openai";
import type { Exercise, Level } from "@/lib/types";
import { openaiPublicMessage, openaiRouteStatus } from "@/lib/openaiError";

export const maxDuration = 120;

export async function POST(req: Request) {
  let locale = apiLocale(undefined);
  try {
    const body = (await req.json()) as {
      locale?: string;
      exercise?: Exercise;
      routineContext?: {
        clientName: string;
        objective: string;
        level: Level;
        notes?: string;
      };
    };
    locale = apiLocale(body.locale);

    if (!body.exercise || !body.routineContext) {
      return NextResponse.json(
        { error: tx(locale, "apiNeedRegenText") },
        { status: 400 },
      );
    }

    const exercise = await regenerateExerciseText({
      exercise: { ...body.exercise, imageDataUrl: undefined },
      routineContext: body.routineContext,
    });

    return NextResponse.json({ exercise });
  } catch (err) {
    const message = openaiPublicMessage(
      err,
      tx(locale, "apiRegenTextFail"),
      locale,
    );
    console.error("[api/regenerate-text]", err);
    return NextResponse.json({ error: message }, { status: openaiRouteStatus(err) });
  }
}
