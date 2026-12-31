import type { WorkoutExerciseDraft } from "./coachPortalTypes";

/**
 * Workouts the coach saved to reuse, kept in this browser only.
 * There is no template library in the API yet, so they do not follow the coach
 * to another device. Loads are left out: each athlete gets their own.
 */
export type SavedWorkout = {
  id: string;
  title: string;
  exercises: Array<Pick<WorkoutExerciseDraft, "name" | "sets" | "reps">>;
};

export const SAVED_KEY = "armatus-coach-workouts";
const SAVED_EVENT = "armatus-coach-workouts";
const MAX_SAVED = 30;
const NONE: SavedWorkout[] = [];

let cacheRaw: string | null = null;
let cache: SavedWorkout[] = NONE;

export function parseSaved(raw: string | null): SavedWorkout[] {
  if (!raw) return NONE;
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return NONE;
    return list.filter(
      (row): row is SavedWorkout =>
        Boolean(row) &&
        typeof row.id === "string" &&
        typeof row.title === "string" &&
        Array.isArray(row.exercises) &&
        row.exercises.every((ex: { name?: unknown }) => typeof ex?.name === "string"),
    );
  } catch {
    return NONE;
  }
}

/** Same array until the stored text changes, as useSyncExternalStore needs. */
export function readSaved(): SavedWorkout[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVED_KEY);
  } catch {
    return cache;
  }
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cache = parseSaved(raw);
  }
  return cache;
}

export function serverSaved(): SavedWorkout[] {
  return NONE;
}

/** Saving under a name that exists replaces it. Returns the saved id, or null if the browser refused. */
export function saveWorkout(title: string, exercises: WorkoutExerciseDraft[]): string | null {
  const name = title.trim();
  const rows = exercises
    .filter((ex) => ex.name.trim())
    .map((ex) => ({ name: ex.name.trim(), sets: ex.sets, reps: ex.reps }));
  if (!name || !rows.length) return null;
  const id = name.toLowerCase();
  const next = [{ id, title: name, exercises: rows }, ...readSaved().filter((row) => row.id !== id)];
  return write(next.slice(0, MAX_SAVED)) ? id : null;
}

export function removeSaved(id: string) {
  write(readSaved().filter((row) => row.id !== id));
}

function write(list: SavedWorkout[]): boolean {
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(SAVED_EVENT));
  return true;
}

export function subscribeSaved(onChange: () => void) {
  window.addEventListener(SAVED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SAVED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
