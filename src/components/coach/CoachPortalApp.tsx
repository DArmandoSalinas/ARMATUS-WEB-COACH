"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/LocaleToggle";
import { SiteTopbar } from "@/components/SiteTopbar";
import { createCoachPortalClient } from "@/lib/coachPortalClient";
import { portalTx } from "@/lib/coachPortalCopy";
import { portalErrorMessage } from "@/lib/coachPortalErrors";
import { asUnit, sharedUnit, suggestUnit } from "@/lib/weightUnit";
import {
  clearCoachToken,
  takeCoachFlash,
  writeCoachToken,
} from "@/lib/coachPortalSession";
import type { CoachMe, LinkedAthlete } from "@/lib/coachPortalTypes";
import { AddAthlete } from "./AddAthlete";
import { AthleteRoster } from "./AthleteRoster";
import { CoachAuthForm } from "./CoachAuthForm";
import { DeleteAccount } from "./DeleteAccount";
import { CoachToast } from "./CoachToast";
import { UnitToggle } from "./UnitToggle";
import {
  useCoachPortalClient,
  useCoachSessionReady,
  useCoachToken,
} from "./useCoachPortal";

function CoachDashboard({ token }: { token: string }) {
  const locale = useLocale();
  const client = useCoachPortalClient();
  const [me, setMe] = useState<CoachMe | null>(null);
  const [athletes, setAthletes] = useState<LinkedAthlete[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);

  const loadRoster = useCallback(async () => {
    const profile = await client.me();
    setMe(profile);
    if (profile.account_kind !== "coach") {
      await client.activate();
      setMe(await client.me());
    }
    const list = await client.listAthletes();
    setAthletes(list.athletes ?? []);
    suggestUnit(asUnit(profile.weight_unit) ?? sharedUnit(list.athletes ?? []));
  }, [client]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      loadRoster()
        .catch((err) => {
          if (cancelled) return;
          setError(portalErrorMessage(locale, err));
          if (
            err &&
            typeof err === "object" &&
            "kind" in err &&
            (err as { kind: string }).kind === "auth"
          ) {
            clearCoachToken();
          }
        })
        .finally(() => {
          if (cancelled) return;
          const flash = takeCoachFlash();
          if (flash) setToast(flash);
          setReady(true);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [token, loadRoster, locale]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function handleName(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await client.activate({ name });
      setMe(await client.me());
      setEditingName(false);
      setToast(portalTx(locale, "nameSaved"));
    } catch (err) {
      setError(portalErrorMessage(locale, err));
    } finally {
      setBusy(false);
    }
  }

  async function handleLink(code: string) {
    setBusy(true);
    setError(null);
    try {
      const linked = await client.linkAthlete(code);
      setAdding(false);
      setAthletes((prev) => {
        const rest = prev.filter((a) => a.athlete_id !== linked.athlete_id);
        return [linked.athlete, ...rest];
      });
      setToast(portalTx(locale, "linkedOk"));
    } catch (err) {
      setError(portalErrorMessage(locale, err));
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

  return (
    <>
      <header className="coach-hero">
        <h1>
          {athletes.length
            ? portalTx(locale, "roster")
            : portalTx(locale, "welcome") + (me?.name ? ", " + me.name.split(" ")[0] : "")}
        </h1>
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
          <p>
            {me?.name ? (
              <>
                {portalTx(locale, "seenAs")} <strong>{me.name}</strong>
              </>
            ) : (
              portalTx(locale, "yourNameHelp")
            )}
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

      {athletes.length ? <AthleteRoster athletes={athletes} /> : null}
      {adding || !athletes.length ? (
        <AddAthlete first={!athletes.length} busy={busy} onLink={handleLink} />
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
  const client = useCoachPortalClient();
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<unknown>(null);

  async function handleAuth(
    mode: "signin" | "register",
    email: string,
    password: string,
    name: string,
  ) {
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
                  clearCoachToken();
                  setAuthError(null);
                }}
              >
                {portalTx(locale, "signOut")}
              </button>
              <UnitToggle />
            </>
          ) : (
            <Link href="/" className="btn btn--ghost coach-signout">
              {portalTx(locale, "homeStudio")}
            </Link>
          )
        }
      />

      <div className="coach-shell">
        {!sessionReady ? (
          <div className="coach-boot">
            <div className="loading-core" />
            <p>{portalTx(locale, "loading")}</p>
          </div>
        ) : !token ? (
          <CoachAuthForm
            busy={busy}
            error={authError ? portalErrorMessage(locale, authError) : null}
            onSubmit={handleAuth}
            onClearError={() => setAuthError(null)}
          />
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
