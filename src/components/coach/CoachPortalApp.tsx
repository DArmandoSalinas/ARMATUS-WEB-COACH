"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleToggle";
import { SiteTopbar } from "@/components/SiteTopbar";
import { createCoachPortalClient } from "@/lib/coachPortalClient";
import { portalTx } from "@/lib/coachPortalCopy";
import {
  isAbortPortalError,
  isAuthPortalError,
  portalErrorMessage,
} from "@/lib/coachPortalErrors";
import { asUnit, sharedUnit, suggestUnit } from "@/lib/weightUnit";
import {
  clearCoachFlash,
  expireCoachSession,
  readCoachToken,
  signOutCoach,
  takeCoachFlash,
  writeCoachFlash,
  writeCoachToken,
} from "@/lib/coachPortalSession";
import { createRequestGate } from "@/lib/coachPortalRequest";
import { statusOf } from "@/lib/coachSignals";
import type { CoachMe, LinkedAthlete } from "@/lib/coachPortalTypes";
import { AddAthlete } from "./AddAthlete";
import { AthleteRoster } from "./AthleteRoster";
import { CoachAuthForm } from "./CoachAuthForm";
import { CoachLanding } from "./CoachLanding";
import { DeleteAccount } from "./DeleteAccount";
import { ExampleResult, FirstSteps } from "./FirstSteps";
import { CoachToast } from "./CoachToast";
import { UnitToggle } from "./UnitToggle";
import {
  useCoachFlash,
  useCoachPortalClient,
  useCoachSessionReady,
  useCoachToken,
} from "./useCoachPortal";

function CoachDashboard({ token }: { token: string }) {
  const locale = useLocale();
  const router = useRouter();
  const client = useCoachPortalClient();
  const [me, setMe] = useState<CoachMe | null>(null);
  const [athletes, setAthletes] = useState<LinkedAthlete[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const gate = useMemo(() => createRequestGate(), []);

  const loadRoster = useCallback(async (signal?: AbortSignal) => {
    const profile = await client.me(signal);
    if (signal?.aborted) return;
    setMe(profile);
    let next = profile;
    if (profile.account_kind !== "coach") {
      await client.activate();
      next = await client.me(signal);
      if (signal?.aborted) return;
      setMe(next);
    }
    const list = await client.listAthletes(signal);
    if (signal?.aborted) return;
    setAthletes(list.athletes ?? []);
    suggestUnit(asUnit(next.weight_unit) ?? sharedUnit(list.athletes ?? []));
  }, [client]);

  const refreshRoster = useCallback(() => {
    const ticket = gate.next();
    setReady(false);
    setLoadFailed(false);
    setError(null);
    loadRoster(ticket.signal)
      .catch((err) => {
        if (!ticket.isCurrent() || isAbortPortalError(err)) return;
        setLoadFailed(true);
        setError(portalErrorMessage(locale, err));
        if (isAuthPortalError(err)) expireCoachSession(portalErrorMessage(locale, err));
      })
      .finally(() => {
        if (!ticket.isCurrent()) return;
        // A 401 already wrote the sign-in flash; do not consume it as a roster toast.
        if (readCoachToken()) {
          const flash = takeCoachFlash();
          if (flash) setToast(flash);
        }
        setReady(true);
      });
  }, [gate, loadRoster, locale]);

  useEffect(() => {
    const timer = window.setTimeout(() => refreshRoster(), 0);
    return () => {
      gate.abort();
      window.clearTimeout(timer);
    };
  }, [token, refreshRoster, gate]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function handleName(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await client.activate({ name });
      setMe(await client.me());
      setEditingName(false);
      setToast(portalTx(locale, "nameSaved"));
    } catch (err) {
      setError(portalErrorMessage(locale, err));
      if (isAuthPortalError(err)) expireCoachSession(portalErrorMessage(locale, err));
    } finally {
      setBusy(false);
    }
  }

  async function handleLink(code: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setLinkError(null);
    try {
      const linked = await client.linkAthlete(code);
      // Straight to the new athlete, where the first workout is written.
      writeCoachFlash(portalTx(locale, "linkedOk"));
      router.push(
        "/coach/" + linked.athlete_id + (linked.athlete.consent.plan === false ? "" : "?tab=assign"),
      );
    } catch (err) {
      setLinkError(portalErrorMessage(locale, err));
      if (isAuthPortalError(err)) expireCoachSession(portalErrorMessage(locale, err));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="coach-boot">
        <div className="loading-core" />
        <p>{portalTx(locale, "loading")}</p>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <>
        <div className="alert-error" role="alert">
          {error || portalTx(locale, "loadFailed")}
        </div>
        <button type="button" className="btn btn--soft coach-add" onClick={refreshRoster}>
          {portalTx(locale, "retry")}
        </button>
      </>
    );
  }

  const urgent = athletes.filter((row) => statusOf(row) === "attention").length;
  const starting = athletes.length <= 1;
  const heading = !athletes.length
    ? portalTx(locale, "welcome") + (me?.name ? ", " + me.name.split(" ")[0] : "")
    : urgent
      ? portalTx(locale, urgent === 1 ? "needOne" : "needMany").replace("{n}", String(urgent))
      : portalTx(locale, "roster");

  return (
    <>
      <header className="coach-hero coach-hero--roster">
        <h1>{heading}</h1>
        {editingName ? (
          <form className="coach-name" onSubmit={handleName}>
            <label className="coach-field">
              <span className="sr-only">{portalTx(locale, "yourName")}</span>
              <input
                autoFocus
                autoComplete="name"
                maxLength={100}
                value={name}
                placeholder={portalTx(locale, "yourName")}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button type="submit" className="btn btn--soft" disabled={busy || !name.trim()}>
              {portalTx(locale, "save")}
            </button>
            <button
              type="button"
              className="btn btn--soft"
              onClick={() => setEditingName(false)}
            >
              {portalTx(locale, "cancel")}
            </button>
          </form>
        ) : (
          <p className="coach-seen">
            {athletes.length ? (
              <span className="coach-seen__count">
                {portalTx(locale, athletes.length === 1 ? "countOne" : "countMany").replace(
                  "{n}",
                  String(athletes.length),
                )}
              </span>
            ) : null}
            <span>
              {me?.name ? (
                <>
                  {portalTx(locale, "seenAs")} <strong>{me.name}</strong>
                </>
              ) : (
                portalTx(locale, "yourNameHelp")
              )}
            </span>
            {me?.name_editable || !me?.name ? (
              <button
                type="button"
                className="coach-link-btn"
                onClick={() => {
                  setName(me?.name ?? "");
                  setEditingName(true);
                }}
              >
                {portalTx(locale, me?.name ? "editNote" : "addName")}
              </button>
            ) : null}
          </p>
        )}
      </header>

      {error ? <div className="alert-error" role="alert">{error}</div> : null}

      {starting ? <FirstSteps athlete={athletes[0] ?? null} /> : null}
      {athletes.length ? <AthleteRoster athletes={athletes} /> : null}
      {!athletes.length ? (
        <div className="first-day">
          <AddAthlete
            first
            busy={busy}
            error={linkError}
            onLink={handleLink}
            onEdit={() => setLinkError(null)}
          />
          <aside className="coach-block first-day__example">
            <span className="example-tag">{portalTx(locale, "exampleTag")}</span>
            <h2>{portalTx(locale, "exampleTitle")}</h2>
            <p className="coach-help">{portalTx(locale, "exampleBody")}</p>
            <ExampleResult />
          </aside>
        </div>
      ) : adding ? (
        <AddAthlete
          first={false}
          busy={busy}
          error={linkError}
          onLink={handleLink}
          onEdit={() => setLinkError(null)}
        />
      ) : (
        <button type="button" className="btn btn--soft coach-add" onClick={() => setAdding(true)}>
          + {portalTx(locale, "addAthlete")}
        </button>
      )}
      <DeleteAccount />
      <CoachToast message={toast} />
    </>
  );
}

export function CoachPortalApp() {
  const locale = useLocale();
  const token = useCoachToken();
  const sessionReady = useCoachSessionReady();
  const sessionNotice = useCoachFlash();
  const client = useCoachPortalClient();
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<unknown>(null);
  const [auth, setAuth] = useState<{ mode: "signin" | "register"; asked: number }>({ mode: "signin", asked: 0 });

  // The landing buttons sit above the form on a phone: bring it into view, ready to type.
  useEffect(() => {
    if (!auth.asked) return;
    const card = document.getElementById("coach-auth");
    card?.querySelector("input")?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: "nearest" });
  }, [auth]);

  async function handleAuth(
    mode: "signin" | "register",
    email: string,
    password: string,
    name: string,
  ) {
    if (busy) return;
    setBusy(true);
    setAuthError(null);
    try {
      const result =
        mode === "register"
          ? await client.register(email, password)
          : await client.login(email, password);
      if (!result.access_token?.trim()) {
        throw new Error(portalTx(locale, "activateFail"));
      }
      if (mode === "register") {
        // The account exists either way; the name can be set later from the roster.
        await createCoachPortalClient({ getToken: () => result.access_token })
          .activate({ name })
          .catch(() => undefined);
      }
      clearCoachFlash();
      writeCoachToken(result.access_token);
    } catch (err) {
      setAuthError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative z-10 flex min-h-dvh flex-col">
      <SiteTopbar
        portal
        end={
          sessionReady && token ? (
            <>
              <button
                type="button"
                className="btn btn--ghost coach-signout"
                onClick={() => {
                  signOutCoach();
                  setAuthError(null);
                }}
              >
                {portalTx(locale, "signOut")}
              </button>
              <UnitToggle />
            </>
          ) : null
        }
      />

      <div className="coach-shell">
        {!sessionReady ? (
          <div className="coach-boot">
            <div className="loading-core" />
            <p>{portalTx(locale, "loading")}</p>
          </div>
        ) : !token ? (
          <div className="coach-landing-shell">
            <CoachLanding
              onStart={(mode) => {
                setAuthError(null);
                setAuth((prev) => ({ mode, asked: prev.asked + 1 }));
              }}
            />
            <CoachAuthForm
              key={auth.asked}
              startMode={auth.mode}
              busy={busy}
              error={
                authError
                  ? portalErrorMessage(locale, authError)
                  : sessionNotice
              }
              onSubmit={handleAuth}
              onClearError={() => {
                setAuthError(null);
                clearCoachFlash();
              }}
            />
          </div>
        ) : (
          <CoachDashboard key={token} token={token} />
        )}
      </div>

      <footer className="coach-legal">
        <a href={`https://www.armatus.app/legal/privacy?lang=${locale === "en" ? "en" : "es"}`}>
          {portalTx(locale, "legalPrivacy")}
        </a>
        <span aria-hidden="true">·</span>
        <a href={`https://www.armatus.app/legal/terms?lang=${locale === "en" ? "en" : "es"}`}>
          {portalTx(locale, "legalTerms")}
        </a>
      </footer>
    </main>
  );
}
