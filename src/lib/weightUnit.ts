import type { Locale } from "./i18n";

export type WeightUnit = "kg" | "lb";

const KG_PER_LB = 0.45359237;

export function asUnit(raw: unknown): WeightUnit | null {
  const text = String(raw ?? "").trim().toLowerCase();
  if (text === "lb" || text === "lbs") return "lb";
  return text === "kg" ? "kg" : null;
}

/**
 * A load in the coach's unit, one decimal. The API stores kilograms rounded to
 * 0.1, so 135 lb arrives as 134.9; anything that close to a whole pound or a
 * 2.5 lb plate step is that step.
 */
export function toUnit(value: number, unit: WeightUnit, stored: unknown = "kg"): number {
  if (!Number.isFinite(value)) return Number.NaN;
  const from = asUnit(stored) ?? "kg";
  if (from === unit) return Math.round(value * 10) / 10;
  if (unit === "kg") return Math.round(value * KG_PER_LB * 10) / 10;
  const pounds = value / KG_PER_LB;
  const step = [Math.round(pounds), Math.round(pounds / 2.5) * 2.5].find(
    (n) => Math.abs(pounds - n) <= 0.12,
  );
  return step ?? Math.round(pounds * 10) / 10;
}

/** The suggested load on plates that exist. Pounds move in steps of 2.5, and always up. */
export function nextToUnit(nextKg: number, lastKg: number, unit: WeightUnit): number {
  if (unit === "kg" || nextKg === lastKg) return toUnit(nextKg, unit);
  const pounds = Math.round(nextKg / KG_PER_LB / 2.5) * 2.5;
  const last = toUnit(lastKg, unit);
  return nextKg > lastKg && pounds <= last ? (Math.floor(last / 2.5) + 1) * 2.5 : pounds;
}

/** What the API stores for a load typed in this unit. */
export function toKilograms(value: number, unit: WeightUnit): number {
  return unit === "kg" ? value : Math.round(value * KG_PER_LB * 100) / 100;
}

export function formatNumber(value: number, locale: Locale, digits = 1): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString(locale === "en" ? "en-US" : "es-MX", { maximumFractionDigits: digits });
}

export function loadLabel(
  value: number,
  unit: WeightUnit,
  locale: Locale,
  stored: unknown = "kg",
): string {
  return formatNumber(toUnit(value, unit, stored), locale) + " " + unit;
}

export function volumeLabel(kg: number, unit: WeightUnit, locale: Locale): string {
  if (!Number.isFinite(kg)) return "—";
  return formatNumber(unit === "lb" ? kg / KG_PER_LB : kg, locale, 0) + " " + unit;
}

/** Records can also be reps or time; only loads are converted. */
export function recordLabel(
  value: number,
  stored: string | null | undefined,
  unit: WeightUnit,
  locale: Locale,
): string {
  if (!asUnit(stored || "kg")) return (formatNumber(value, locale) + " " + stored).trim();
  return loadLabel(value, unit, locale, stored || "kg");
}

/* ---- The coach's choice ---- */

const UNIT_KEY = "armatus-coach-unit";
const UNIT_EVENT = "armatus-coach-unit";
let suggested: WeightUnit | null = null;

function savedUnit(): WeightUnit | null {
  try {
    return asUnit(window.localStorage.getItem(UNIT_KEY));
  } catch {
    return null;
  }
}

/** What the coach picked, else what the athlete trains in, else kilograms. */
export function readUnit(): WeightUnit {
  return savedUnit() ?? suggested ?? "kg";
}

export function saveUnit(unit: WeightUnit) {
  suggested = unit;
  try {
    window.localStorage.setItem(UNIT_KEY, unit);
  } catch {
    /* private mode / quota */
  }
  window.dispatchEvent(new Event(UNIT_EVENT));
}

export function suggestUnit(unit: WeightUnit | null) {
  if (suggested === unit) return;
  suggested = unit;
  window.dispatchEvent(new Event(UNIT_EVENT));
}

export function subscribeUnit(onChange: () => void) {
  window.addEventListener(UNIT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(UNIT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The unit every athlete shares, or null when they differ or have not said. */
export function sharedUnit(athletes: Array<{ weight_unit?: string | null }>): WeightUnit | null {
  const units = new Set(athletes.map((row) => asUnit(row.weight_unit)).filter(Boolean));
  return units.size === 1 ? ([...units][0] as WeightUnit) : null;
}
