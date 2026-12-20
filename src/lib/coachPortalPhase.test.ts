import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatOverloadPhase } from "./coachPortalPhase";

describe("formatOverloadPhase", () => {
  it("prefers API labels for the active locale", () => {
    assert.equal(
      formatOverloadPhase("hypertrophy_accumulation", "en", {
        phase_label: "Hypertrophy accumulation",
        phase_label_es: "Acumulación de hipertrofia",
      }),
      "Hypertrophy accumulation",
    );
    assert.equal(
      formatOverloadPhase("hypertrophy_accumulation", "es", {
        phase_label: "Hypertrophy accumulation",
        phase_label_es: "Acumulación de hipertrofia",
      }),
      "Acumulación de hipertrofia",
    );
  });

  it("falls back to a human label when older payloads only send phase", () => {
    assert.equal(
      formatOverloadPhase("hypertrophy_accumulation", "en"),
      "Hypertrophy accumulation",
    );
    assert.equal(
      formatOverloadPhase("hypertrophy_accumulation", "es"),
      "Acumulación de hipertrofia",
    );
    assert.equal(formatOverloadPhase("custom_block_name", "en"), "Custom Block Name");
    assert.equal(formatOverloadPhase("Strength", "en"), "Strength");
    assert.equal(formatOverloadPhase(null, "es"), "—");
  });
});
