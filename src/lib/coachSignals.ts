import { injuryListLabel } from "./coachPortalConsent";
import { formatDay } from "./coachPortalDates";
import type { Locale } from "./i18n";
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

export function kg(value: number, locale: Locale): string {
  return value.toLocaleString(locale === "en" ? "en-US" : "es-MX", { maximumFractionDigits: 1 });
}

export function signalView(signal: CoachSignal, locale: Locale): SignalView | null {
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
        t("Baja la carga o las series de hoy.", "Cut load or sets today."),
        "assign",
      );
    }
    case "inactive":
      return say(
        num(p.days) + t(" días sin entrenar", " days without training"),
        t("Mándale una sesión corta para retomar.", "Send a short session to restart."),
        "assign",
      );
    case "never_logged":
      return say(
        t("Todavía no registra su primer entreno", "Has not logged a first workout yet"),
        t("Asígnale la primera sesión.", "Assign the first session."),
        "assign",
      );
    case "volume_spike":
      return say(
        t("Volumen " + num(p.pct) + "% arriba de su semana normal", "Volume " + num(p.pct) + "% above a normal week"),
        t("Si no fue a propósito, aligera los próximos días.", "If that was not planned, ease the next few days."),
        "sessions",
      );
    case "missed_sessions": {
      const day = str(p.date) ? " (" + formatDay(str(p.date), locale) + ")" : "";
      return say(
        n > 1
          ? t("Faltó a " + n + " sesiones en 7 días", "Missed " + n + " sessions in 7 days")
          : t("Faltó a ", "Missed ") + (str(p.title) || t("una sesión", "a session")) + day,
        t("Pregunta qué pasó y muévela de día si hace falta.", "Ask what happened and move it if needed."),
        "sessions",
      );
    }
    case "stalled_lift":
      return say(
        str(p.exercise) + t(" no avanza desde hace 3 sesiones", " has not moved in 3 sessions"),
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
          ? t("1 sesión espera tu nota", "1 session is waiting for your note")
          : t(n + " sesiones esperan tu nota", n + " sessions are waiting for your note"),
        t("Una línea basta: el atleta la ve en su app.", "One line is enough: the athlete sees it in the app."),
        "sessions",
      );
    case "nothing_planned":
      return say(
        t("No tiene nada programado", "Nothing is scheduled"),
        t("Asigna su próxima sesión.", "Assign the next session."),
        "assign",
      );
    case "new_prs": {
      const value = p.value == null ? "" : " (" + kg(num(p.value), locale) + " " + (str(p.unit) || "kg") + ")";
      const lead =
        n > 1
          ? t(n + " PRs esta semana, el último en ", n + " PRs this week, latest in ")
          : t("PR esta semana en ", "PR this week in ");
      return say(
        lead + str(p.exercise) + value,
        t("Felicítalo en la nota de esa sesión.", "Say well done in that session’s note."),
        "sessions",
      );
    }
    case "on_plan":
      return say(
        t("Cumplió " + num(p.done) + " sesiones del plan en 7 días", "Did " + num(p.done) + " planned sessions in 7 days"),
        t("Va bien. Mantén el plan.", "Going well. Keep the plan."),
      );
    default:
      return null;
  }
}

export function signalViews(signals: CoachSignal[] | null | undefined, locale: Locale): SignalView[] {
  return (signals ?? [])
    .map((signal) => signalView(signal, locale))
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
