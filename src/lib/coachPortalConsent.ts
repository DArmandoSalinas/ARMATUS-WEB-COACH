import type { Locale } from "./i18n";
import type { CoachConsent } from "./coachPortalTypes";

export const PRIVATE_COPY = {
  es: "Tu atleta no lo comparte",
  en: "Not shared by your athlete",
} as const;

export function privateLabel(locale: Locale): string {
  return PRIVATE_COPY[locale];
}

export function isPrivateValue(value: unknown): boolean {
  return value === null || value === undefined;
}

/** Consent-hidden fields arrive as `null` — never invent a metric. */
export function displayShared<T>(
  value: T | null | undefined,
  locale: Locale,
  format: (value: T) => string = String,
): string {
  if (value === null || value === undefined) return privateLabel(locale);
  return format(value);
}

export function defaultConsent(): CoachConsent {
  return { logs: true, readiness: true, plan: true, injuries: true };
}

export function consentFromUnknown(raw: unknown): CoachConsent {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    logs: src.logs !== false,
    readiness: src.readiness !== false,
    plan: src.plan !== false,
    injuries: src.injuries !== false,
  };
}

/** The app stores its injury chips in English; free text stays as written. */
const INJURY_ES: Record<string, string> = {
  "lower back": "Zona lumbar",
  knee: "Rodilla",
  shoulder: "Hombro",
  wrist: "Muñeca",
  ankle: "Tobillo",
  neck: "Cuello",
  hip: "Cadera",
  elbow: "Codo",
};

export function injuryListLabel(
  injuries: string[] | null | undefined,
  locale: Locale,
): string {
  if (injuries === null || injuries === undefined) return privateLabel(locale);
  const cleaned = injuries
    .map((item) => String(item).trim())
    .filter((item) => item && item.toLowerCase() !== "none");
  if (cleaned.length === 0) {
    return locale === "en" ? "No injuries flagged" : "Sin lesiones marcadas";
  }
  return cleaned
    .map((item) => (locale === "es" ? (INJURY_ES[item.toLowerCase()] ?? item) : item))
    .join(", ");
}
