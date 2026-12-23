import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { coachAthleteRouteGate } from "./coachPortalSession";

describe("coachAthleteRouteGate", () => {
  it("waits for hydration before treating a missing token as signed out", () => {
    assert.equal(
      coachAthleteRouteGate({
        sessionReady: false,
        token: null,
        athleteId: "64",
      }),
      "wait",
    );
  });

  it("keeps a signed-in coach on the athlete page after the token is read", () => {
    assert.equal(
      coachAthleteRouteGate({
        sessionReady: true,
        token: "jwt-coach",
        athleteId: "64",
      }),
      "allow",
    );
  });

  it("redirects only after hydration confirms there is no token", () => {
    assert.equal(
      coachAthleteRouteGate({
        sessionReady: true,
        token: null,
        athleteId: "64",
      }),
      "redirect",
    );
    assert.equal(
      coachAthleteRouteGate({
        sessionReady: true,
        token: "jwt-coach",
        athleteId: "nope",
      }),
      "redirect",
    );
    assert.equal(
      coachAthleteRouteGate({
        sessionReady: true,
        token: "jwt-coach",
        athleteId: "0",
      }),
      "redirect",
    );
    assert.equal(
      coachAthleteRouteGate({
        sessionReady: true,
        token: "jwt-coach",
        athleteId: "1.5",
      }),
      "redirect",
    );
  });
});
