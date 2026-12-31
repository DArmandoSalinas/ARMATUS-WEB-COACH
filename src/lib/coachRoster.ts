import { sharedSignals, statusOf } from "./coachSignals";
import type { PortalCopyKey } from "./coachPortalCopy";
import type { CoachSignal, LinkedAthlete } from "./coachPortalTypes";

export type RosterFilter = "all" | "attention" | "missed" | "unscheduled" | "note" | "on_track";

/** Every filter reads what GET /athletes already sends; none needs the backend. */
export const ROSTER_FILTERS: Array<{ key: RosterFilter; label: PortalCopyKey }> = [
  { key: "all", label: "filterAll" },
  { key: "attention", label: "filterAttention" },
  { key: "missed", label: "filterMissed" },
  { key: "unscheduled", label: "filterUnscheduled" },
  { key: "note", label: "filterNote" },
  { key: "on_track", label: "filterOnTrack" },
];

const SIGNAL_OF: Partial<Record<RosterFilter, string>> = {
  missed: "missed_sessions",
  unscheduled: "nothing_planned",
  note: "needs_note",
};

export function matchesFilter(athlete: LinkedAthlete, filter: RosterFilter): boolean {
  if (filter === "all") return true;
  const code = SIGNAL_OF[filter];
  if (code) return (athlete.signals ?? []).some((signal) => signal.code === code);
  return statusOf(athlete) === filter;
}

/** Lower case and without accents, so "sofia" finds "Sofía". */
export function plainText(raw: string | null | undefined): string {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesSearch(athlete: Pick<LinkedAthlete, "name">, query: string): boolean {
  const name = plainText(athlete.name);
  return plainText(query)
    .split(" ")
    .every((word) => name.includes(word));
}

export type RosterAction = { label: PortalCopyKey; href: string };

/** The one thing to do about this athlete, one click from the roster. */
export function rosterAction(athlete: LinkedAthlete): RosterAction {
  const base = "/coach/" + athlete.athlete_id;
  const open: RosterAction = { label: "actOpen", href: base };
  const signal: CoachSignal | undefined = sharedSignals(athlete.signals, athlete.consent)[0];
  const canAssign = athlete.consent.plan !== false;
  const assign = (label: PortalCopyKey, start = ""): RosterAction =>
    canAssign ? { label, href: base + "?tab=assign" + (start ? "&start=" + start : "") } : open;
  switch (signal?.code) {
    case "low_readiness":
      return assign("actLighterShort", "today");
    case "missed_sessions":
      return assign("actAgainShort", "missed");
    case "inactive":
    case "never_logged":
    case "nothing_planned":
    case "stalled_lift":
      return assign("actSend");
    case "needs_note":
      return { label: "actNote", href: base + "?tab=sessions" };
    case "volume_spike":
      return { label: "goSessions", href: base + "?tab=sessions" };
    default:
      return open;
  }
}
