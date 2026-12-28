/** Drop stale async work so a slower response cannot overwrite a newer screen. */
export function createRequestGate() {
  let current = 0;
  let controller: AbortController | null = null;

  return {
    next() {
      controller?.abort();
      controller = new AbortController();
      const id = ++current;
      const signal = controller.signal;
      return {
        id,
        signal,
        isCurrent: () => id === current && !signal.aborted,
      };
    },
    abort() {
      controller?.abort();
      controller = null;
      current += 1;
    },
  };
}

export type RequestGate = ReturnType<typeof createRequestGate>;
export type RequestTicket = ReturnType<RequestGate["next"]>;

/** Combine a caller abort with the client's timeout abort. */
export function mergeAbortSignals(
  timeout: AbortSignal,
  caller?: AbortSignal | null,
): AbortSignal {
  if (!caller) return timeout;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([timeout, caller]);
  }
  const merged = new AbortController();
  const abort = () => merged.abort();
  if (timeout.aborted || caller.aborted) {
    merged.abort();
    return merged.signal;
  }
  timeout.addEventListener("abort", abort, { once: true });
  caller.addEventListener("abort", abort, { once: true });
  return merged.signal;
}
