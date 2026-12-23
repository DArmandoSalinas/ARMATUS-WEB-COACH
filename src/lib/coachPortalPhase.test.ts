import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatAthleteGoal,
  formatOverloadPhase,
  formatPlanSummary,
} from "./coachPortalPhase";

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

describe("formatAthleteGoal", () => {
  it("localizes stored English goal values", () => {
    assert.equal(formatAthleteGoal("strength", "es"), "Fuerza");
    assert.equal(formatAthleteGoal("strength", "en"), "Strength");
    assert.equal(formatAthleteGoal("Build muscle", "es"), "Ganar músculo");
    assert.equal(formatAthleteGoal("Hypertrophy", "es"), "Hipertrofia");
    assert.equal(formatAthleteGoal("custom goal", "es"), "custom goal");
    assert.equal(formatAthleteGoal("", "es"), null);
  });
});

describe("formatPlanSummary", () => {
  it("shows an active plan even when a coach weekly plan has no phase", () => {
    assert.equal(
      formatPlanSummary(
        {
          has_plan: true,
          generated_at: "2026-12-22T00:00:00Z",
          phase: null,
          key_lifts: [],
          weekly_hard_sets: null,
        },
        "es",
        { activePlan: "Plan activo", noPlan: "Sin plan" },
      ),
      "Plan activo",
    );
    assert.equal(
      formatPlanSummary(
        {
          has_plan: false,
          generated_at: null,
          phase: null,
          key_lifts: [],
          weekly_hard_sets: null,
        },
        "en",
        { activePlan: "Active plan", noPlan: "No plan" },
      ),
      "No plan",
    );
  });
});
