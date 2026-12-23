import { NextResponse } from "next/server";
import { apiLocale, tx } from "@/lib/i18n";
import { reviseRoutineText } from "@/lib/openai";
import type { Routine } from "@/lib/types";
import { openaiPublicMessage, openaiRouteStatus } from "@/lib/openaiError";

export const maxDuration = 120;

export async function POST(req: Request) {
  let locale = apiLocale(undefined);
  try {
    const body = (await req.json()) as {
      locale?: string;
      routine?: Routine;
      changePrompt?: string;
    };
    locale = apiLocale(body.locale);

    const changePrompt = body.changePrompt?.trim();
    if (!body.routine) {
      return NextResponse.json(
        { error: tx(locale, "apiNeedRoutine") },
        { status: 400 },
      );
    }
    if (!changePrompt) {
      return NextResponse.json(
        { error: tx(locale, "apiNeedChange") },
        { status: 400 },
      );
    }

    const lean: Routine = {
      ...body.routine,
      exercises: body.routine.exercises.map((ex) => ({
        ...ex,
        imageDataUrl: undefined,
      })),
    };

    const result = await reviseRoutineText(lean, changePrompt);
    return NextResponse.json({
      routine: result.routine,
      imageRegenIds: result.imageRegenIds,
    });
  } catch (err) {
    const message = openaiPublicMessage(
      err,
      tx(locale, "apiReviseFail"),
      locale,
    );
    console.error("[api/revise]", err);
    return NextResponse.json({ error: message }, { status: openaiRouteStatus(err) });
  }
}
