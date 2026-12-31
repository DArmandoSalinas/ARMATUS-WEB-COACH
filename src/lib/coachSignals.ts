import { injuryListLabel } from "./coachPortalConsent";
import { formatDay } from "./coachPortalDates";
import type { Locale } from "./i18n";
import { recordLabel, type WeightUnit } from "./weightUnit";
import type { CoachSignal, CoachStatus, LinkedAthlete } from "./coachPortalTypes";

export type SignalAction = "assign" | "sessions" | null;

export type SignalView = {
  code: string;
  tone: CoachSignal["tone"];
  text: string;
  /** What a coach would usually do about it. */
  next: string;
  action: SignalAction;
};

const STATUSES: CoachStatus[] = ["attention", "watch", "quiet", "on_track"];

export const STATUS_LABEL: Record<Locale, Record<CoachStatus, string>> = {
  es: { attention: "Atender hoy", watch: "Vigilar", quiet: "Sin actividad", on_track: "Al día" },
  en: { attention: "Act today", watch: "Watch", quiet: "No activity", on_track: "On track" },
};

const num = (value: unknown): number => (typeof value === "number" ? value : Number(value) || 0);
const str = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** "Missed" or "Faltó" as a whole word: not "Missedith", nor "Missed-rep". */
const MISSED_WORD = /^(missed|falt[oó])(?![\p{L}\p{N}\p{M}_]|[-'’]\p{L})[\s:.,–—-]*/iu;
const JUST_A_WORKOUT =
  /^(?:(?:an?|the|un|una|el|la)\s+)?(?:workout|session|training|entreno|entrenamiento|sesi[oó]n)$/i;

/**
 * Some titles already say the workout was missed, in either language. This takes that
 * part out, so the signal can say it once and in the coach's language.
 */
function missedTitle(raw: string, locale: Locale): { name: string; al: boolean } {
  let name = raw.normalize("NFC");
  let said: Locale | null = null;
  let al = false;
  for (let match = MISSED_WORD.exec(name); match; match = MISSED_WORD.exec(name)) {
    said = match[1].toLowerCase() === "missed" ? "en" : "es";
    name = name.slice(match[0].length);
    if (said === "es") {
      const link = /^(al?)(?:\s+|$)/i.exec(name);
      al = link?.[1].toLowerCase() === "al";
      if (link) name = name.slice(link[0].length);
    }
  }
  if (!said) return { name: raw, al: false };
  // "Missed the long run" in Spanish: the article would be left in the wrong language.
  // Lowercase only, so "A Day" stays whole.
  if (said !== locale) name = name.replace(/^(?:an?|the|el|la|los|las)\s+/, "");
  if (JUST_A_WORKOUT.test(name)) name = "";
  return { name, al: al && said === "es" && name !== "" };
}

export function signalView(signal: CoachSignal, locale: Locale, unit: WeightUnit = "kg"): SignalView | null {
  const p = signal.params ?? {};
  const n = num(p.count);
  const t = (es: string, en: string) => (locale === "es" ? es : en);
  const say = (text: string, next: string, action: SignalAction = null): SignalView => ({
    code: signal.code,
    tone: signal.tone,
    text,
    next,
    action,
  });
  switch (signal.code) {
    case "low_readiness": {
      const bits = [
        p.energy == null ? "" : t("energía " + num(p.energy) + " de 10", "energy " + num(p.energy) + " out of 10"),
        p.sleep_hours == null ? "" : t("durmió ", "slept ") + num(p.sleep_hours) + " h",
      ].filter(Boolean);
      return say(
        t("Recuperación baja", "Low readiness") + (bits.length ? ": " + bits.join(", ") : ""),
        t("Hoy le conviene menos carga o menos series.", "Less load or fewer sets would suit today."),
        "assign",
      );
    }
    case "inactive":
      return say(
        num(p.days) + t(" días sin entrenar", " days without training"),
        t("Mándale un entreno corto para retomar.", "Send a short workout to restart."),
        "assign",
      );
    case "never_logged":
      return say(
        t("Todavía no registra su primer entreno", "Has not logged a first workout yet"),
        t("Asígnale el primero.", "Assign the first one."),
        "assign",
      );
    case "volume_spike":
      return say(
        t("Levantó " + num(p.pct) + "% más que en una semana normal", "Lifted " + num(p.pct) + "% more than in a normal week"),
        t("Si no fue a propósito, aligera los próximos días.", "If that was not planned, ease the next few days."),
        "sessions",
      );
    case "missed_sessions": {
      const day = str(p.date) ? " (" + formatDay(str(p.date), locale) + ")" : "";
      const { name, al } = missedTitle(str(p.title), locale);
      return say(
        n > 1
          ? t("Faltó a " + n + " entrenos en 7 días", "Missed " + n + " workouts in 7 days") +
              (name && day ? t(", el último ", ", latest ") + name + day : "")
          : t(al ? "Faltó al " : "Faltó a ", "Missed ") + (name || t("un entreno", "a workout")) + day,
        t("Pregunta qué pasó y mándalo otra vez si hace falta.", "Ask what happened and send it again if needed."),
        "sessions",
      );
    }
    case "stalled_lift":
      return say(
        str(p.exercise) + t(" no avanza desde hace 3 entrenos", " has not moved in 3 workouts"),
        t(
          "Suma repeticiones antes que peso, o da una semana ligera.",
          "Add reps before weight, or give a lighter week.",
        ),
        "assign",
      );
    case "injury": {
      const list = Array.isArray(p.injuries) ? p.injuries.map(String) : [];
      return say(
        t("Lesión activa: ", "Active injury: ") + injuryListLabel(list, locale),
        t("Revisa los ejercicios antes de asignar.", "Check the exercises before you assign."),
      );
    }
    case "needs_note":
      return say(
        n === 1
          ? t("1 entreno espera tu nota", "1 workout is waiting for your note")
          : t(n + " entrenos esperan tu nota", n + " workouts are waiting for your note"),
        t("Una línea basta: el atleta la ve en su app.", "One line is enough: the athlete sees it in the app."),
        "sessions",
      );
    case "nothing_planned":
      return say(
        t("No tiene nada programado", "Nothing is scheduled"),
        t("Asigna su próximo entreno.", "Assign the next workout."),
        "assign",
      );
    case "new_prs": {
      const value = p.value == null ? "" : " (" + recordLabel(num(p.value), str(p.unit), unit, locale) + ")";
      const lead =
        n > 1
          ? t(n + " PRs esta semana, el último en ", n + " PRs this week, latest in ")
          : t("PR esta semana en ", "PR this week in ");
      return say(
        lead + str(p.exercise) + value,
        t("Felicítalo en la nota de ese entreno.", "Say well done in that workout’s note."),
        "sessions",
      );
    }
    case "on_plan":
      return say(
        t("Hizo " + num(p.done) + " entrenos del plan en 7 días", "Did " + num(p.done) + " planned workouts in 7 days"),
        t("Va bien. Mantén el plan.", "Going well. Keep the plan."),
      );
    default:
      return null;
  }
}

type SignalConsent = { readiness?: boolean; injuries?: boolean } | null;

/** Drops what the athlete chose not to share, wherever a signal is about to be used. */
export function sharedSignals(
  signals: CoachSignal[] | null | undefined,
  consent?: SignalConsent,
): CoachSignal[] {
  return (signals ?? []).filter((signal) => {
    if (signal.code === "low_readiness" && consent?.readiness === false) return false;
    if (signal.code === "injury" && consent?.injuries === false) return false;
    return true;
  });
}

export function signalViews(
  signals: CoachSignal[] | null | undefined,
  locale: Locale,
  unit: WeightUnit = "kg",
  consent?: SignalConsent,
): SignalView[] {
  return sharedSignals(signals, consent)
    .map((signal) => signalView(signal, locale, unit))
    .filter((view): view is SignalView => view !== null);
}

export function statusOf(athlete: Pick<LinkedAthlete, "status">): CoachStatus {
  return athlete.status && STATUSES.includes(athlete.status) ? athlete.status : "quiet";
}

/** Whoever needs the coach first goes on top. */
export function byPriority(athletes: LinkedAthlete[]): LinkedAthlete[] {
  return [...athletes].sort(
    (a, b) =>
      STATUSES.indexOf(statusOf(a)) - STATUSES.indexOf(statusOf(b)) ||
      (b.signals?.length ?? 0) - (a.signals?.length ?? 0) ||
      (a.name ?? "").localeCompare(b.name ?? ""),
  );
}

export function statusCounts(athletes: LinkedAthlete[]): Array<{ status: CoachStatus; count: number }> {
  return STATUSES.map((status) => ({
    status,
    count: athletes.filter((row) => statusOf(row) === status).length,
  })).filter((row) => row.count > 0);
}
