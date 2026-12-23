import { NextResponse } from "next/server";
import { apiLocale, tx } from "@/lib/i18n";
import { generateRoutineFromPrompt } from "@/lib/openai";
import { openaiPublicMessage, openaiRouteStatus } from "@/lib/openaiError";

export const maxDuration = 300;

export async function POST(req: Request) {
  let locale = apiLocale(undefined);
  try {
    const body = (await req.json()) as {
      prompt?: string;
      coachName?: string;
      locale?: string;
    };
    locale = apiLocale(body.locale);
    const prompt = body.prompt?.trim();
    const coachName = body.coachName?.trim() || "";

    if (!prompt) {
      return NextResponse.json(
        { error: tx(locale, "apiNeedPrompt") },
        { status: 400 },
      );
    }

    if (!coachName) {
      return NextResponse.json(
        { error: tx(locale, "apiNeedCoach") },
        { status: 400 },
      );
    }

    const routine = await generateRoutineFromPrompt(prompt, coachName, locale);
    return NextResponse.json({ routine });
  } catch (err) {
    const message = openaiPublicMessage(
      err,
      tx(locale, "apiGenerateFail"),
      locale,
    );
    console.error("[api/generate]", err);
    return NextResponse.json({ error: message }, { status: openaiRouteStatus(err) });
  }
}
