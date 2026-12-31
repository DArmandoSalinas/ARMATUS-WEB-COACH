import type { Locale } from "./i18n";

export type PortalErrorKind =
  | "auth"
  | "credentials"
  | "register"
  | "self_link"
  | "invalid_code"
  | "already_linked"
  | "rate_limit"
  | "plan_consent"
  | "not_linked"
  | "assignment_gone"
  | "conflict"
  | "validation"
  | "unavailable"
  | "network"
  | "unknown";

export class CoachPortalError extends Error {
  status: number;
  kind: PortalErrorKind;
  detail: string;

  constructor(status: number, kind: PortalErrorKind, detail: string) {
    super(detail);
    this.name = "CoachPortalError";
    this.status = status;
    this.kind = kind;
    this.detail = detail;
  }
}

export function extractApiDetail(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const detail = (data as { detail?: unknown; error?: unknown }).detail
    ?? (data as { error?: unknown }).error;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg: unknown }).msg);
        }
        return "";
      })
      .filter(Boolean)
      .join(" ");
  }
  if (detail && typeof detail === "object" && "msg" in detail) {
    return String((detail as { msg: unknown }).msg);
  }
  return "";
}

export function classifyPortalError(
  status: number,
  detail: string,
  path: string,
): PortalErrorKind {
  const text = detail.toLowerCase();
  if (status === 401) {
    return path.includes("/auth/") ? "credentials" : "auth";
  }
  if (status === 429) return "rate_limit";
  const batch = path.includes("/assign-batch");
  const assignment = path.includes("/assignments/");
  if (status === 409) return batch || assignment ? "conflict" : "already_linked";
  if (status === 403) {
    return path.includes("/assign-plan") || batch || assignment ? "plan_consent" : "unavailable";
  }
  if (status === 404 || status === 405) {
    if (assignment) {
      // A bare "Not Found" is a route the server does not have, not a missing workout.
      return status === 405 || !text || text === "not found" ? "unavailable" : "assignment_gone";
    }
    if (path.includes("/link")) return "invalid_code";
    if (path.includes("/logs/") && path.includes("/note")) return "unavailable";
    if (path.includes("/athletes/")) return "not_linked";
    return "unavailable";
  }
  if (status === 400) {
    if (text.includes("own invite") || text.includes("yourself")) return "self_link";
    if (path.includes("/auth/register")) return "register";
    if (path.includes("/link")) return "invalid_code";
    return "validation";
  }
  if (status === 422) return "validation";
  if (status >= 500) return "unavailable";
  return "unknown";
}

const MESSAGES: Record<Locale, Record<PortalErrorKind, string>> = {
  es: {
    auth: "La sesión expiró. Vuelve a entrar.",
    credentials: "Correo o contraseña incorrectos.",
    register: "No se pudo crear la cuenta. Revisa el correo y usa al menos 10 caracteres, con letra y número.",
    self_link: "No puedes vincular tu propio código de invitación.",
    invalid_code: "Ese código no es válido o ya expiró. Pide al atleta uno nuevo.",
    already_linked: "Este atleta ya está vinculado a un coach. Debe desconectarse primero.",
    rate_limit: "Demasiados intentos. Espera un momento y vuelve a probar.",
    plan_consent: "El atleta no compartió el plan. No se puede asignar un entrenamiento.",
    not_linked: "Ese atleta no está vinculado a tu cuenta.",
    assignment_gone: "Ese entreno ya no está programado.",
    conflict: "Esto cambió mientras tanto, o tu atleta ya lo entrenó. Recarga la página y revísalo antes de intentar de nuevo.",
    validation: "Revisa los datos e inténtalo de nuevo.",
    unavailable: "El portal de coaches no está disponible ahora. Inténtalo en un momento.",
    network: "No hay conexión con ARMATUS. Revisa la red e inténtalo de nuevo.",
    unknown: "Algo falló. Inténtalo de nuevo.",
  },
  en: {
    auth: "Your session expired. Sign in again.",
    credentials: "Invalid email or password.",
    register: "Could not create the account. Check the email and use at least 10 characters with a letter and a number.",
    self_link: "You cannot link your own invite code.",
    invalid_code: "That code is invalid or expired. Ask the athlete for a new one.",
    already_linked: "This athlete is already linked to a coach. They must disconnect first.",
    rate_limit: "Too many attempts. Wait a moment and try again.",
    plan_consent: "The athlete has not shared plan access. A workout cannot be assigned.",
    not_linked: "That athlete is not linked to your account.",
    assignment_gone: "That workout is no longer scheduled.",
    conflict: "This changed in the meantime, or your athlete already trained it. Reload the page and check it before trying again.",
    validation: "Check the details and try again.",
    unavailable: "The coach portal is unavailable right now. Try again shortly.",
    network: "Could not reach ARMATUS. Check the connection and try again.",
    unknown: "Something failed. Try again.",
  },
};

export function isAuthPortalError(error: unknown): boolean {
  return error instanceof CoachPortalError && error.kind === "auth";
}

export function isAbortPortalError(error: unknown): boolean {
  return error instanceof CoachPortalError && error.detail === "aborted";
}

export function isNotLinkedError(error: unknown): boolean {
  return (
    error instanceof CoachPortalError &&
    (error.kind === "not_linked" || error.status === 404)
  );
}

export function portalErrorMessage(
  locale: Locale,
  error: unknown,
): string {
  if (error instanceof CoachPortalError) {
    if (error.kind === "register" && error.detail) {
      const detail = error.detail.toLowerCase();
      if (detail.includes("already registered")) {
        return locale === "en"
          ? "That email is already registered. Sign in instead."
          : "Ese correo ya está registrado. Entra con tu cuenta.";
      }
    }
    return MESSAGES[locale][error.kind];
  }
  if (error instanceof Error && error.message) return error.message;
  return MESSAGES[locale].unknown;
}
