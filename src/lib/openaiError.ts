import { tx, type Locale } from "./i18n";

/** Detect OpenAI billing / empty-credit failures (SDK or raw 429 text). */

export const OPENAI_CREDITS_MESSAGE =
  "Se acabaron los créditos de OpenAI. Recarga saldo en platform.openai.com → Billing y vuelve a intentar.";

export const OPENAI_CREDITS_MESSAGE_EN =
  "OpenAI credits ran out. Add credit at platform.openai.com → Billing and try again.";

export function errorText(err: unknown): string {
  if (typeof err === "string") return err;
  if (err instanceof Error) {
    const extra = [
      err.message,
      (err as { code?: string }).code,
      (err as { status?: number }).status,
      (err as { error?: { message?: string; code?: string } }).error?.message,
      (err as { error?: { code?: string } }).error?.code,
    ]
      .filter(Boolean)
      .join(" ");
    return extra || err.message;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export function isOpenAiCreditsError(err: unknown): boolean {
  const t = errorText(err).toLowerCase();
  return (
    t.includes("no credits remaining") ||
    t.includes("insufficient_quota") ||
    t.includes("insufficient quota") ||
    t.includes("exceeded your current quota") ||
    t.includes("billing_hard_limit") ||
    t.includes("se acabaron los créditos") ||
    t.includes("créditos de openai") ||
    t.includes("openai credits ran out") ||
    (t.includes("429") && (t.includes("credit") || t.includes("billing")))
  );
}

export function openaiRouteStatus(err: unknown): number {
  if (isOpenAiCreditsError(err)) return 402;
  const t = errorText(err);
  if (t.includes("OPENAI_API_KEY") || t.includes("FAL_KEY")) return 503;
  return 502;
}

export function openaiPublicMessage(
  err: unknown,
  fallback: string,
  locale: Locale = "es",
): string {
  if (isOpenAiCreditsError(err)) {
    return locale === "en" ? OPENAI_CREDITS_MESSAGE_EN : OPENAI_CREDITS_MESSAGE;
  }
  const raw = err instanceof Error ? err.message : "";
  if (raw.includes("no está configurada") || raw.includes("OPENAI_API_KEY no")) {
    return tx(locale, "apiNeedOpenAi");
  }
  if (
    raw.includes("No hay boceto en librería") ||
    raw.includes("FAL_KEY")
  ) {
    return tx(locale, "apiNeedImageKey");
  }
  if (locale === "en" && raw) {
    if (raw.includes("no devolvió contenido")) return tx("en", "apiNoRoutineText");
    if (raw.includes("no devolvió la rutina revisada")) {
      return tx("en", "apiNoRevised");
    }
    if (raw.includes("no devolvió ejercicios")) {
      return tx("en", "apiNoRevisedExercises");
    }
    if (raw.includes("fal.ai no devolvió")) return tx("en", "apiFalEmpty");
  }
  return raw || fallback;
}
