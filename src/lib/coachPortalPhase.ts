import type { Locale } from "./i18n";
import type { ReportPlan } from "./coachPortalTypes";

const EN: Record<string, string> = {
  hypertrophy_accumulation: "Hypertrophy accumulation",
  hypertrophy: "Hypertrophy",
  strength_intensification: "Strength intensification",
  strength_peaking: "Strength peaking",
  strength: "Strength",
  endurance_base: "Endurance base",
  endurance_build: "Endurance build",
  sport_in_season: "In-season sport",
  general_fitness: "General fitness",
  deload: "Deload",
  maintenance: "Maintenance",
  peaking: "Peaking",
  taper: "Taper",
  accumulation: "Accumulation",
  intensification: "Intensification",
  realization: "Realization",
};

const ES: Record<string, string> = {
  hypertrophy_accumulation: "Acumulación de hipertrofia",
  hypertrophy: "Hipertrofia",
  strength_intensification: "Intensificación de fuerza",
  strength_peaking: "Pico de fuerza",
  strength: "Fuerza",
  endurance_base: "Base de resistencia",
  endurance_build: "Construcción de resistencia",
  sport_in_season: "Deporte en temporada",
  general_fitness: "Fitness general",
  deload: "Descarga",
  maintenance: "Mantenimiento",
  peaking: "Pico",
  taper: "Puesta a punto",
  accumulation: "Acumulación",
  intensification: "Intensificación",
  realization: "Realización",
};

function phaseKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[-\s]+/g, "_").replace(/_+/g, "_");
}

function titleCasePhase(raw: string): string {
  return raw
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/** Human-readable overload phase. Never leak raw snake_case to coaches. */
export function formatOverloadPhase(
  raw: string | null | undefined,
  locale: Locale,
  labels?: Pick<ReportPlan, "phase_label" | "phase_label_es"> | null,
): string {
  if (locale === "es" && labels?.phase_label_es?.trim()) {
    return labels.phase_label_es.trim();
  }
  if (locale !== "es" && labels?.phase_label?.trim()) {
    return labels.phase_label.trim();
  }
  const text = String(raw || "").trim();
  if (!text) return "—";
  const mapped = (locale === "es" ? ES : EN)[phaseKey(text)];
  if (mapped) return mapped;
  if (!text.includes("_")) return text;
  return titleCasePhase(text);
}
