import { todayIsoDate } from "./coachPortalPlan";
import { portalTx } from "./coachPortalCopy";
import type { Locale } from "./i18n";

const tag = (locale: Locale) => (locale === "en" ? "en-US" : "es-MX");

/** Calendar dates ("2026-12-24") are formatted as-is, never shifted by time zone. */
export function formatDay(
  iso: string | null | undefined,
  locale: Locale,
  now = new Date(),
): string {
  const day = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day || "—";
  if (day === todayIsoDate(now)) return portalTx(locale, "today");
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (day === todayIsoDate(next)) return portalTx(locale, "tomorrow");
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(tag(locale), {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) === String(now.getFullYear()) ? {} : { year: "numeric" }),
  });
}

export function formatRange(start: string, end: string, locale: Locale): string {
  const fmt = (iso: string) =>
    new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(tag(locale), {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return `${fmt(start)} – ${fmt(end)}`;
}

/** Server timestamps are UTC, sometimes without a zone suffix. Show the viewer's day. */
export function formatStamp(iso: string | null | undefined, locale: Locale): string {
  const raw = String(iso || "").trim();
  if (!raw) return "—";
  const parsed = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/.test(raw) ? raw : `${raw}Z`);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  return formatDay(todayIsoDate(parsed), locale);
}
