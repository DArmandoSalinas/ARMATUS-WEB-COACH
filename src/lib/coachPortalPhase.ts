import type { Locale } from "./i18n";
import type { ReportPlan } from "./coachPortalTypes";

const GOAL_EN: Record<string, string> = {
  strength: "Strength",
  hypertrophy: "Hypertrophy",
  "build muscle": "Build muscle",
  build_muscle: "Build muscle",
  "lose weight": "Lose weight",
  lose_weight: "Lose weight",
  fat_loss: "Fat loss",
  "fat loss": "Fat loss",
  "improve endurance": "Improve endurance",
  improve_endurance: "Improve endurance",
  endurance: "Endurance",
  "increase flexibility": "Increase flexibility",
  increase_flexibility: "Increase flexibility",
  flexibility: "Flexibility",
  "general fitness": "General fitness",
  general_fitness: "General fitness",
  "sport performance": "Sport performance",
  sport_performance: "Sport performance",
};

const GOAL_ES: Record<string, string> = {
  strength: "Fuerza",
  hypertrophy: "Hipertrofia",
  "build muscle": "Ganar músculo",
  build_muscle: "Ganar músculo",
  "lose weight": "Perder peso",
  lose_weight: "Perder peso",
  fat_loss: "Pérdida de grasa",
  "fat loss": "Pérdida de grasa",
  "improve endurance": "Mejorar resistencia",
  improve_endurance: "Mejorar resistencia",
  endurance: "Resistencia",
  "increase flexibility": "Ganar flexibilidad",
  increase_flexibility: "Ganar flexibilidad",
  flexibility: "Flexibilidad",
  "general fitness": "Fitness general",
  general_fitness: "Fitness general",
  "sport performance": "Rendimiento deportivo",
  sport_performance: "Rendimiento deportivo",
};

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

/** Localize stored athlete goal values such as `strength` or `Build muscle`. */
export function formatAthleteGoal(
  raw: string | null | undefined,
  locale: Locale,
): string | null {
  const text = String(raw || "").trim();
  if (!text) return null;
  const key = phaseKey(text);
  const mapped = (locale === "es" ? GOAL_ES : GOAL_EN)[key] ??
    (locale === "es" ? GOAL_ES : GOAL_EN)[text.toLowerCase()];
  if (mapped) return mapped;
  const phase = (locale === "es" ? ES : EN)[key];
  if (phase) return phase;
  return text;
}

export function formatPlanSummary(
  plan: ReportPlan | null | undefined,
  locale: Locale,
  copy: { activePlan: string; noPlan: string },
): string {
  if (!plan) return copy.noPlan;
  if (!plan.has_plan) return copy.noPlan;
  const phase = formatOverloadPhase(plan.phase, locale, plan);
  if (phase && phase !== "—") return phase;
  return copy.activePlan;
}
