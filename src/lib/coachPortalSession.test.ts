import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  coachAthleteRouteGate,
  expireCoachSession,
  peekCoachFlash,
  signOutCoach,
  writeCoachFlash,
  writeCoachToken,
} from "./coachPortalSession";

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

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

describe("coach session cleanup", () => {
  it("keeps an expiry flash, and logout wipes token plus leftover athlete flash", () => {
    const local = memoryStorage();
    const session = memoryStorage();
    const previousWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: local,
        sessionStorage: session,
        dispatchEvent() {
          return true;
        },
      },
    });
    try {
      writeCoachToken("jwt-a");
      writeCoachFlash("Atleta quitado.");
      expireCoachSession("La sesión expiró. Vuelve a entrar.");
      assert.equal(local.getItem("armatus-coach-jwt"), null);
      assert.equal(peekCoachFlash(), "La sesión expiró. Vuelve a entrar.");

      writeCoachToken("jwt-b");
      writeCoachFlash("Cuenta eliminada.");
      expireCoachSession();
      assert.equal(peekCoachFlash(), "Cuenta eliminada.");

      writeCoachToken("jwt-c");
      writeCoachFlash("Atleta quitado.");
      signOutCoach();
      assert.equal(local.getItem("armatus-coach-jwt"), null);
      assert.equal(peekCoachFlash(), null);
    } finally {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: previousWindow,
      });
    }
  });
});
