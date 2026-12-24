"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/LocaleToggle";
import { SiteTopbar } from "@/components/SiteTopbar";
import { createCoachPortalClient } from "@/lib/coachPortalClient";
import { portalTx } from "@/lib/coachPortalCopy";
import { portalErrorMessage } from "@/lib/coachPortalErrors";
import {
  inviteCodeReady,
  normalizeInviteCode,
} from "@/lib/coachPortalPlan";
import {
  clearCoachToken,
  takeCoachFlash,
  writeCoachToken,
} from "@/lib/coachPortalSession";
import type { CoachMe, LinkedAthlete } from "@/lib/coachPortalTypes";
import { AthleteRoster } from "./AthleteRoster";
import { CoachAuthForm } from "./CoachAuthForm";
import { CoachToast } from "./CoachToast";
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
  const [invite, setInvite] = useState("");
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
      await client.activate(name);
      setMe(await client.me());
      setEditingName(false);
      setToast(portalTx(locale, "nameSaved"));
    } catch (err) {
      setError(portalErrorMessage(locale, err));
    } finally {
      setBusy(false);
    }
  }

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteCodeReady(invite)) {
      setError(portalTx(locale, "inviteNeed"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const linked = await client.linkAthlete(invite);
      setInvite("");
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
        <p className="field-kicker">{portalTx(locale, "portal")}</p>
        <h1>{portalTx(locale, "portalTitle")}</h1>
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
                {me.name_editable ? (
                  <button
                    type="button"
                    className="coach-link-btn"
                    onClick={() => {
                      setName(me.name ?? "");
                      setEditingName(true);
                    }}
                  >
                    {portalTx(locale, "editNote")}
                  </button>
                ) : null}
              </>
            ) : null}
            <span className="coach-hero__email">{me?.email ?? "—"}</span>
          </p>
        )}
      </header>

      <form className="coach-linkbar" onSubmit={handleLink}>
        <label className="coach-field">
          <span>{portalTx(locale, "inviteCode")}</span>
          <input
            className="coach-invite"
            inputMode="text"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={12}
            aria-describedby="invite-help"
            placeholder={portalTx(locale, "invitePh")}
            value={invite}
            onChange={(e) => setInvite(normalizeInviteCode(e.target.value))}
          />
        </label>
        <button
          type="submit"
          className="btn btn--primary"
          disabled={busy || !inviteCodeReady(invite)}
        >
          {busy ? portalTx(locale, "linking") : portalTx(locale, "linkAthlete")}
        </button>
        <p id="invite-help" className="coach-help coach-linkbar__help">
          {portalTx(locale, "inviteHelp")}
        </p>
      </form>

      {error ? <div className="alert-error">{error}</div> : null}

      <section className="coach-section">
        <h2 className="coach-section-title">
          {portalTx(locale, "roster")}
          {athletes.length ? ` (${athletes.length})` : ""}
        </h2>
        <AthleteRoster athletes={athletes} />
      </section>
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
          .activate(name)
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
        end={
          sessionReady && token ? (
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
    </main>
  );
}
