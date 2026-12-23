import { isStaleLibraryBoceto, resolveBocetoPath } from "./bocetoMatch";
import { fetchJson } from "./http";
import { tx, txFill, type Locale } from "./i18n";
import { isOpenAiCreditsError } from "./openaiError";
import type { Exercise, Routine } from "./types";

export type BocetoFillProgress = (msg: string) => void;

export type BocetoFillResult = {
  routine: Routine;
  failedNames: string[];
};

export type BocetoFillOptions = {
  /** Skip library matches and request a fresh AI drawing. */
  forceAi?: boolean;
  /** These exercise ids must be redrawn even if a previous image exists. */
  forceIds?: string[];
  /** Fired as soon as each exercise gets an image (library or AI). */
  onExercise?: (exercise: Exercise) => void;
  locale?: Locale;
};

async function mapPool<T>(
  count: number,
  concurrency: number,
  worker: (index: number) => Promise<T>,
): Promise<T[]> {
  const results: T[] = new Array(count);
  let next = 0;
  const n = Math.min(Math.max(1, concurrency), Math.max(1, count));
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (true) {
        const i = next++;
        if (i >= count) return;
        results[i] = await worker(i);
      }
    }),
  );
  return results;
}

/**
 * Client-side: attach library/AI bocetos for exercises missing images.
 * Used after generate (server defers AI) and after revise.
 */
export async function fillMissingBocetos(
  previous: Routine | null,
  revised: Routine,
  onProgress?: BocetoFillProgress,
  opts?: BocetoFillOptions,
): Promise<BocetoFillResult> {
  const prevById = new Map(
    (previous?.exercises ?? []).map((ex) => [ex.id, ex]),
  );
  const forceIds = new Set(opts?.forceIds ?? []);
  const forceAll = opts?.forceAi === true && forceIds.size === 0;
  const failedNames: string[] = [];
  const exercises: Exercise[] = revised.exercises.map((ex) => ({ ...ex }));
  const pending: number[] = [];
  const locale = opts?.locale ?? "es";

  for (let i = 0; i < exercises.length; i++) {
    const ex = exercises[i];
    const prev = prevById.get(ex.id);
    const mustRegen = forceAll || forceIds.has(ex.id);

    if (!mustRegen) {
      const keptUrl = prev?.imageDataUrl || ex.imageDataUrl;
      if (
        keptUrl &&
        !isStaleLibraryBoceto({ ...ex, imageDataUrl: keptUrl })
      ) {
        if (prev?.imageDataUrl) {
          exercises[i] = { ...ex, imageDataUrl: prev.imageDataUrl };
        }
        continue;
      }
    }

    const skipLibrary = mustRegen && opts?.forceAi === true;
    if (!skipLibrary) {
      const path = resolveBocetoPath(ex.name, {
        nameEn: ex.nameEn,
        sketchCaption: ex.sketchCaption,
        intro: ex.intro,
        purpose: ex.purpose,
      });
      if (path) {
        exercises[i] = { ...ex, imageDataUrl: path };
        opts?.onExercise?.(exercises[i]);
        continue;
      }
    }
    pending.push(i);
  }

  let completed = 0;
  let creditsGone = false;
  if (pending.length > 0) {
    onProgress?.(txFill(locale, "sketchProgress", { done: 0, total: pending.length }));
    await mapPool(pending.length, 3, async (slot) => {
      const i = pending[slot];
      const ex = exercises[i];
      const mustRegen = forceAll || forceIds.has(ex.id);
      const skipLibrary = mustRegen && opts?.forceAi === true;

      if (creditsGone) {
        exercises[i] = mustRegen ? { ...ex, imageDataUrl: undefined } : ex;
        if (!exercises[i].imageDataUrl) failedNames.push(ex.name);
        completed += 1;
        onProgress?.(
          txFill(locale, "sketchProgress", {
            done: completed,
            total: pending.length,
          }),
        );
        return;
      }

      try {
        const { ok, data } = await fetchJson<{
          error?: string;
          imageDataUrl?: string;
        }>("/api/regenerate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            forceAi: skipLibrary,
            locale,
            exercise: {
              name: ex.name,
              nameEn: ex.nameEn,
              sketchCaption: ex.sketchCaption,
              intro: ex.intro,
              purpose: ex.purpose,
              muscles: ex.muscles,
              steps: ex.steps,
              commonMistakes: ex.commonMistakes,
            },
          }),
        });
        if (!ok || !data.imageDataUrl) {
          throw new Error(data.error || tx(locale, "regenImageFail"));
        }
        exercises[i] = { ...ex, imageDataUrl: data.imageDataUrl };
        opts?.onExercise?.(exercises[i]);
      } catch (err) {
        if (isOpenAiCreditsError(err)) creditsGone = true;
        exercises[i] = mustRegen ? { ...ex, imageDataUrl: undefined } : ex;
        if (!exercises[i].imageDataUrl) failedNames.push(ex.name);
      } finally {
        completed += 1;
        onProgress?.(
          txFill(locale, "sketchProgress", {
            done: completed,
            total: pending.length,
          }),
        );
      }
    });
  }

  return { routine: { ...revised, exercises }, failedNames };
}
