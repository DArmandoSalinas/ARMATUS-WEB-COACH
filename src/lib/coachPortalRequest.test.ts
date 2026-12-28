import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRequestGate, mergeAbortSignals } from "./coachPortalRequest";

describe("request gate", () => {
  it("marks only the latest ticket as current", () => {
    const gate = createRequestGate();
    const first = gate.next();
    const second = gate.next();
    assert.equal(first.isCurrent(), false);
    assert.equal(first.signal.aborted, true);
    assert.equal(second.isCurrent(), true);
    gate.abort();
    assert.equal(second.isCurrent(), false);
  });

  it("aborts the merged signal when the caller cancels", () => {
    const timeout = new AbortController();
    const caller = new AbortController();
    const merged = mergeAbortSignals(timeout.signal, caller.signal);
    caller.abort();
    assert.equal(merged.aborted, true);
    assert.equal(timeout.signal.aborted, false);
  });
});
