import type { AssignBatchItem, AssignBatchResult } from "./coachPortalTypes";

/** One send: the exact body and the key that lets the server recognise a repeat of it. */
export type BatchAttempt = { key: string; items: AssignBatchItem[] };

/**
 * The same workouts keep the same key, so sending them again can never duplicate
 * them. Any change to the workout, date, weights or athletes is a new send.
 */
export function batchAttempt(
  previous: BatchAttempt | null,
  items: AssignBatchItem[],
  newKey: () => string = () => crypto.randomUUID(),
): BatchAttempt {
  if (previous && JSON.stringify(previous.items) === JSON.stringify(items)) return previous;
  return { key: newKey(), items };
}

const DONE = new Set(["done", "already_done", "completed"]);
const SENT = new Set(["ok", "sent", "assigned", "created", "success", "duplicate", "already_assigned"]);
const FAILED = new Set(["failed", "error", "rejected", "skipped", "forbidden", "not_found"]);

function stateOf(row: Record<string, unknown>): AssignBatchResult["state"] {
  const status = String(row.status ?? "").trim().toLowerCase();
  if (row.ok === false || row.success === false || row.error || FAILED.has(status)) return "failed";
  if (row.already_done === true || DONE.has(status)) return "done";
  if (row.ok === true || row.success === true || Number(row.assignment_id) > 0 || SENT.has(status)) return "sent";
  return "unconfirmed";
}

/** One answer per athlete asked for. Silence is never reported as sent. */
export function normalizeBatchResults(raw: unknown, items: AssignBatchItem[]): AssignBatchResult[] {
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rows = (Array.isArray(body.results) ? body.results : []).filter(
    (row): row is Record<string, unknown> => Boolean(row) && typeof row === "object",
  );
  return items.map(({ athlete_id }) => {
    const row = rows.find((item) => Number(item.athlete_id) === athlete_id);
    return { athlete_id, state: row ? stateOf(row) : "unconfirmed" };
  });
}
