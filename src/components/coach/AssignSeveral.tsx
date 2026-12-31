"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleToggle";
import { SiteTopbar } from "@/components/SiteTopbar";
import { batchAttempt, type BatchAttempt } from "@/lib/coachBatch";
import { portalTx } from "@/lib/coachPortalCopy";
import { formatDay } from "@/lib/coachPortalDates";
import { isAbortPortalError, isAuthPortalError, portalErrorMessage } from "@/lib/coachPortalErrors";
import {
  buildWorkoutPayload,
  convertDrafts,
  emptyWorkoutExercises,
  exercisesFromTemplate,
  todayIsoDate,
  workoutPayloadReady,
} from "@/lib/coachPortalPlan";
import { matchesSearch } from "@/lib/coachRoster";
import { expireCoachSession, signOutCoach } from "@/lib/coachPortalSession";
import { byPriority, signalViews } from "@/lib/coachSignals";
import { copySource, scheduledOn, suggestLoad } from "@/lib/coachStarts";
import type { AthleteReport, LinkedAthlete, WorkoutExerciseDraft } from "@/lib/coachPortalTypes";
import { readSaved, saveWorkout, serverSaved, subscribeSaved } from "@/lib/savedWorkouts";
import { asUnit, loadLabel, sharedUnit, suggestUnit, type WeightUnit } from "@/lib/weightUnit";
import { DateField, ExerciseRows } from "./AssignComposer";
import { weekLine } from "./AthleteRoster";
import { UnitToggle, useUnit } from "./UnitToggle";
import { useCoachPortalClient, useCoachSessionReady, useCoachToken } from "./useCoachPortal";

/** Reports asked for at the same time while the weights are looked up. */
const PARALLEL = 4;

type Result = { state: "sending" | "sent" | "done" | "failed"; message?: string };
type Line = {
  athlete: LinkedAthlete;
  report: AthleteReport | null;
  /** One draft per exercise, in the order of the workout. */
  rows: WorkoutExerciseDraft[];
};

function tomorrow(): string {
  const now = new Date();
  return todayIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

function Several({ ids }: { ids: number[] }) {
  const locale = useLocale();
  const router = useRouter();
  const unit = useUnit();
  const client = useCoachPortalClient();
  const saved = useSyncExternalStore(subscribeSaved, readSaved, serverSaved);
  const reports = useRef(new Map<number, AthleteReport>());
  const sendLock = useRef(false);
  const sendAttempt = useRef<BatchAttempt | null>(null);
  /** True once the form has its starting workout, or the coach began their own. */
  const opened = useRef(false);

  const [athletes, setAthletes] = useState<LinkedAthlete[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<Set<number>>(() => new Set(ids));
  const [query, setQuery] = useState("");
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [sourceReport, setSourceReport] = useState<AthleteReport | null>(null);
  const [source, setSource] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(tomorrow);
  const [notes, setNotes] = useState("");
  const [exercises, setExercises] = useState<WorkoutExerciseDraft[]>(emptyWorkoutExercises);
  const [hint, setHint] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [checking, setChecking] = useState(false);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [sending, setSending] = useState(false);
  const [typedIn, setTypedIn] = useState<WeightUnit>(unit);

  if (typedIn !== unit) {
    // The coach switched units with loads already on screen.
    setTypedIn(unit);
    setLines(lines && lines.map((line) => ({ ...line, rows: convertDrafts(line.rows, typedIn, unit) })));
  }

  const leaveIfSignedOut = useCallback(
    (err: unknown) => {
      if (!isAuthPortalError(err)) return false;
      expireCoachSession(portalErrorMessage(locale, err));
      router.replace("/coach");
      return true;
    },
    [locale, router],
  );

  const use = useCallback((key: string, name: string, rows: WorkoutExerciseDraft[]) => {
    opened.current = true;
    setSource(key);
    setTitle(name);
    // Loads are per athlete, so none is carried over from whoever did it first.
    setExercises(rows.map(({ name: ex, sets, reps }) => ({ name: ex, sets, reps, weight: "" })));
    setHint(null);
    setJustSaved(false);
  }, []);

  /** The coach typed before a starting workout arrived: leave their text alone. */
  function typing() {
    if (!opened.current) setSource("blank");
    opened.current = true;
    setJustSaved(false);
  }

  useEffect(() => {
    const ctrl = new AbortController();
    client
      .listAthletes(ctrl.signal)
      .then((list) => {
        const rows = byPriority(list.athletes);
        const allowed = new Set(rows.filter((row) => row.consent.plan !== false).map((row) => row.athlete_id));
        setAthletes(rows);
        setPicked((prev) => new Set([...prev].filter((id) => allowed.has(id))));
        const from = copySource(rows, ids);
        setSourceId(from?.athlete_id ?? null);
        // Open on something ready to send: a saved workout, else the latest one to copy.
        const ready = readSaved()[0];
        if (!opened.current && ready) {
          use("saved:" + ready.id, ready.title, ready.exercises.map((ex) => ({ ...ex, weight: "" })));
        } else if (!opened.current && !from) {
          use("blank", "", emptyWorkoutExercises());
        }
        suggestUnit(asUnit(sharedUnit(rows)));
      })
      .catch((err) => {
        if (isAbortPortalError(err)) return;
        if (!leaveIfSignedOut(err)) setError(portalErrorMessage(locale, err));
      });
    return () => ctrl.abort();
  }, [attempt, client, ids, leaveIfSignedOut, locale, use]);

  const reportOf = useCallback(
    async (id: number, signal?: AbortSignal) => {
      const known = reports.current.get(id);
      if (known) return known;
      const next = await client.report(id, 30, signal);
      reports.current.set(id, next);
      return next;
    },
    [client],
  );

  useEffect(() => {
    if (sourceId == null) return;
    const ctrl = new AbortController();
    reportOf(sourceId, ctrl.signal)
      .then((next) => {
        if (ctrl.signal.aborted) return;
        setSourceReport(next);
        if (opened.current) return;
        const latest = next.session_templates?.[0];
        // The unit does not matter here: `use` drops the loads.
        if (latest) use("past:" + sourceId + ":" + latest.title, latest.title, exercisesFromTemplate(latest, "kg"));
        else use("blank", "", emptyWorkoutExercises());
      })
      .catch((err) => {
        if (isAbortPortalError(err)) return;
        if (!leaveIfSignedOut(err) && !opened.current) use("blank", "", emptyWorkoutExercises());
      });
    return () => ctrl.abort();
  }, [leaveIfSignedOut, reportOf, sourceId, use]);

  if (!athletes) {
    return error ? (
      <>
        <div className="alert-error" role="alert">{error}</div>
        <button
          type="button"
          className="btn btn--soft coach-add"
          onClick={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        >
          {portalTx(locale, "retry")}
        </button>
      </>
    ) : (
      <div className="coach-boot">
        <div className="loading-core" />
        <p>{portalTx(locale, "loading")}</p>
      </div>
    );
  }

  const canPick = (row: LinkedAthlete) => row.consent.plan !== false;
  const nameOf = (row: LinkedAthlete) =>
    row.name?.trim() || portalTx(locale, "unnamedAthlete") + " " + row.athlete_id;
  const shown = athletes.filter((row) => matchesSearch(row, query));
  const pickable = shown.filter(canPick);
  const allShown = pickable.length > 0 && pickable.every((row) => picked.has(row.athlete_id));
  const chosen = athletes.filter((row) => picked.has(row.athlete_id));
  const withHistory = athletes.filter((row) => row.consent.logs && row.last_workout);

  function save() {
    const id = saveWorkout(title, exercises);
    setJustSaved(id != null);
    setHint(id == null ? portalTx(locale, "saveNeeds") : null);
    if (id != null) setSource("saved:" + id);
  }

  async function toReview() {
    if (checking) return;
    const draft = buildWorkoutPayload({ title, notes, unit, scheduled_date: date, exercises });
    if (!workoutPayloadReady(draft)) return setHint(portalTx(locale, "needExercises"));
    if (!date || date < todayIsoDate()) return setHint(portalTx(locale, "pastDate"));
    if (!chosen.length) return setHint(portalTx(locale, "selectedNone"));
    setHint(null);
    setChecking(true);
    const found = new Map<number, AthleteReport | null>();
    const queue = [...chosen];
    let signedOut = false;
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let next = queue.shift(); next && !signedOut; next = queue.shift()) {
          try {
            found.set(next.athlete_id, await reportOf(next.athlete_id));
          } catch (err) {
            // Without history the coach can still type the weights.
            found.set(next.athlete_id, null);
            if (leaveIfSignedOut(err)) signedOut = true;
          }
        }
      }),
    );
    setChecking(false);
    if (signedOut) return;
    const rows = exercises.filter((ex) => ex.name.trim());
    setLines(
      chosen.map((athlete) => {
        const report = found.get(athlete.athlete_id) ?? null;
        return {
          athlete,
          report,
          rows: rows.map((ex) => {
            const own = suggestLoad(report, ex.name, unit);
            return { ...ex, weight: own?.weight ?? "", last: own?.last };
          }),
        };
      }),
    );
    setResults({});
    window.scrollTo({ top: 0 });
  }

  function setWeight(athleteId: number, index: number, weight: string) {
    setLines(
      (prev) =>
        prev?.map((line) =>
          line.athlete.athlete_id === athleteId
            ? { ...line, rows: line.rows.map((row, i) => (i === index ? { ...row, weight } : row)) }
            : line,
        ) ?? null,
    );
  }

  /**
   * One request for everyone. A retry repeats the very same body under the same key,
   * so whoever already has the workout does not get it again.
   */
  async function send(targets: Line[], retry = false) {
    if (sendLock.current) return;
    sendLock.current = true;
    const current =
      retry && sendAttempt.current
        ? sendAttempt.current
        : batchAttempt(
            sendAttempt.current,
            targets.map((line) => ({
              ...buildWorkoutPayload({ title, notes, unit, scheduled_date: date, exercises: line.rows }),
              athlete_id: line.athlete.athlete_id,
            })),
          );
    sendAttempt.current = current;
    setSending(true);
    /** Marks everyone still without the workout; a confirmed send is never taken back. */
    const mark = (resultOf: (id: number) => Result) =>
      setResults((prev) => {
        const next = { ...prev };
        for (const { athlete_id: id } of current.items) {
          if (prev[id]?.state !== "sent" && prev[id]?.state !== "done") next[id] = resultOf(id);
        }
        return next;
      });
    mark(() => ({ state: "sending" }));
    try {
      const answers = new Map(
        (await client.assignCoachWorkoutsBatch(current)).map((row) => [row.athlete_id, row.state]),
      );
      mark((id) => {
        const state = answers.get(id);
        if (state === "sent" || state === "done") return { state };
        return {
          state: "failed",
          message: portalTx(locale, state === "failed" ? "sendRejected" : "sendUnconfirmed"),
        };
      });
    } catch (err) {
      const message = portalErrorMessage(locale, err);
      mark(() => ({ state: "failed", message }));
      leaveIfSignedOut(err);
    } finally {
      sendLock.current = false;
      setSending(false);
      window.scrollTo({ top: 0 });
    }
  }

  /** Back to the form. Sending the same thing again keeps its key; any edit gets a new one. */
  function backToForm() {
    setLines(null);
    setResults({});
  }

  function startAnother() {
    const sentTo = new Set(
      Object.entries(results)
        .filter(([, result]) => result.state === "sent" || result.state === "done")
        .map(([id]) => Number(id)),
    );
    setAthletes(
      (prev) =>
        prev?.map((row) =>
          sentTo.has(row.athlete_id)
            ? { ...row, upcoming_dates: [...(row.upcoming_dates ?? []), date] }
            : row,
        ) ?? null,
    );
    sendAttempt.current = null;
    // Reports now include what was just sent.
    reports.current.clear();
    backToForm();
    setPicked(new Set());
  }

  if (lines) {
    const states = lines.map((line) => results[line.athlete.athlete_id]?.state);
    const ok = states.filter((state) => state === "sent" || state === "done").length;
    const failed = lines.filter((line) => results[line.athlete.athlete_id]?.state === "failed");
    const started = states.some(Boolean);
    const finished = started && !sending;
    const shownTitle = buildWorkoutPayload({ title, notes, unit, scheduled_date: date, exercises }).title;
    const count = (key: "sentAll" | "sentSome", n: number) =>
      portalTx(locale, key).replace("{n}", String(n)).replace("{m}", String(lines.length));
    return (
      <>
        <header className="coach-hero" aria-live="polite">
          <h1>
            {!finished
              ? portalTx(locale, "reviewTitle")
              : failed.length
                ? count("sentSome", ok)
                : ok === 1
                  ? portalTx(locale, "sentAllOne")
                  : count("sentAll", ok)}
          </h1>
          <p>
            <strong className="several-what">
              {shownTitle} · {formatDay(date, locale)}
            </strong>
          </p>
          <p>{portalTx(locale, !finished ? "reviewLead" : failed.length ? "sentSomeHelp" : "sentHelp")}</p>
        </header>

        <ul className="several-review">
          {lines.map((line) => {
            const { athlete, report } = line;
            const id = athlete.athlete_id;
            const result = results[id];
            const unknown = line.rows.filter((row) => !row.last).length;
            const busy = scheduledOn(report, date);
            const care = signalViews(athlete.signals, locale, unit, athlete.consent)
              .filter((view) => view.code === "low_readiness" || view.code === "injury")
              .map((view) => view.text);
            const flags = [
              ...care,
              busy
                ? portalTx(locale, "reviewBusyDay").replace("{title}", busy)
                : athlete.upcoming_dates?.includes(date)
                  ? portalTx(locale, "busyDay")
                  : null,
              !report
                ? portalTx(locale, "reviewFailed")
                : unknown
                  ? portalTx(locale, "reviewNoLift")
                      .replace("{n}", String(unknown))
                      .replace("{m}", String(line.rows.length))
                  : null,
            ].filter(Boolean);
            return (
              <li key={id} className={result ? "is-" + result.state : undefined}>
                <div className="several-review__who">
                  <strong>{nameOf(athlete)}</strong>
                  {flags.map((flag) => (
                    <p key={flag}>{flag}</p>
                  ))}
                  {result?.state === "failed" ? <p className="several-review__error">{result.message}</p> : null}
                </div>
                <div className="several-review__loads">
                  {line.rows.map((row, i) => (
                    <label key={i} className="several-load">
                      <span className="several-load__name">{row.name}</span>
                      <span className="several-load__box">
                        <input
                          inputMode="decimal"
                          maxLength={7}
                          value={row.weight ?? ""}
                          placeholder="—"
                          disabled={started}
                          aria-label={`${nameOf(athlete)}, ${row.name}, ${portalTx(locale, "weight")} (${unit})`}
                          onChange={(e) => setWeight(id, i, e.target.value.replace(/[^\d.,]/g, ""))}
                        />
                        <small className="tabular-nums">
                          {unit} · {row.sets}×{row.reps}
                        </small>
                      </span>
                      <small className="several-load__last tabular-nums">
                        {row.last
                          ? `${portalTx(locale, "lastTime")}: ${loadLabel(row.last.weight_kg, unit, locale)} × ${row.last.reps}`
                          : "\u00a0"}
                      </small>
                    </label>
                  ))}
                </div>
                {result ? (
                  <span className={"several-review__state is-" + result.state}>
                    {result.state === "sent"
                      ? portalTx(locale, "sentState")
                      : result.state === "done"
                        ? portalTx(locale, "sentAlready")
                        : result.state === "failed"
                          ? portalTx(locale, "failedState")
                          : portalTx(locale, "sending")}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>

        <div className="several-bar">
          {finished ? (
            <>
              {failed.length ? (
                <button type="button" className="btn btn--primary" onClick={() => send(lines, true)}>
                  {portalTx(locale, "retryFailed").replace("{n}", String(failed.length))}
                </button>
              ) : (
                <Link href="/coach" className="btn btn--primary">
                  {portalTx(locale, "backRoster")}
                </Link>
              )}
              <button type="button" className="btn btn--soft" onClick={ok ? startAnother : backToForm}>
                {portalTx(locale, ok ? "assignAnother" : "back")}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--primary" disabled={sending} onClick={() => send(lines)}>
                {sending
                  ? portalTx(locale, "sending")
                  : lines.length === 1
                    ? portalTx(locale, "sendToOne")
                    : portalTx(locale, "sendToMany").replace("{n}", String(lines.length))}
              </button>
              <button type="button" className="btn btn--soft" disabled={sending} onClick={() => setLines(null)}>
                {portalTx(locale, "back")}
              </button>
            </>
          )}
        </div>
      </>
    );
  }

  const option = (key: string, label: string, meta: string, rows: WorkoutExerciseDraft[], name = label) => (
    <button
      key={key}
      type="button"
      className={"coach-start__opt" + (source === key ? " is-on" : "")}
      aria-pressed={source === key}
      onClick={() => use(key, name, rows)}
    >
      <strong>{label}</strong>
      {meta ? <span>{meta}</span> : null}
    </button>
  );
  const templates = sourceReport?.session_templates ?? [];

  return (
    <>
      <header className="coach-hero">
        <h1>{portalTx(locale, "severalTitle")}</h1>
        <p>{portalTx(locale, "severalLead")}</p>
      </header>

      <div className="several">
        <section className="coach-assign several__workout" aria-labelledby="several-workout">
          <h2 id="several-workout">{portalTx(locale, "severalWorkout")}</h2>

          {saved.length ? (
            <div className="coach-start" role="group" aria-label={portalTx(locale, "savedGroup")}>
              <p className="coach-start__label">{portalTx(locale, "savedGroup")}</p>
              <div className="coach-start__row">
                {saved.map((row) =>
                  option(
                    "saved:" + row.id,
                    row.title,
                    row.exercises.length + " " + portalTx(locale, "exercise").toLowerCase() + (row.exercises.length === 1 ? "" : "s"),
                    row.exercises.map((ex) => ({ ...ex, weight: "" })),
                  ),
                )}
              </div>
            </div>
          ) : null}

          <div className="coach-start">
            <div className="several__from">
              <label htmlFor="several-from" className="coach-start__label">
                {portalTx(locale, saved.length ? "severalFrom" : "severalFromOnly")}
              </label>
              <select
                id="several-from"
                value={sourceId ?? ""}
                onChange={(e) => {
                  setSourceReport(null);
                  setSourceId(Number(e.target.value) || null);
                }}
              >
                {withHistory.map((row) => (
                  <option key={row.athlete_id} value={row.athlete_id}>
                    {nameOf(row)}
                  </option>
                ))}
              </select>
            </div>
            <div className="coach-start__row">
              {templates.map((row) =>
                option(
                  "past:" + sourceId + ":" + row.title,
                  row.title,
                  formatDay(row.date, locale),
                  exercisesFromTemplate(row, unit),
                ),
              )}
              {option("blank", portalTx(locale, "startBlank"), "", emptyWorkoutExercises(), "")}
            </div>
            {sourceReport && !templates.length ? (
              <p className="coach-help">{portalTx(locale, "severalNoHistory")}</p>
            ) : null}
          </div>

          <div className="coach-assign__form">
            <div className="coach-form-row several__basics">
              <label className="coach-field">
                <span>{portalTx(locale, "workoutTitle")}</span>
                <input
                  value={title}
                  maxLength={120}
                  placeholder={portalTx(locale, "titlePh")}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    typing();
                  }}
                />
              </label>
              <DateField value={date} onChange={setDate} />
            </div>
            <ExerciseRows
              rows={exercises}
              unit={unit}
              keepOne
              withWeight={false}
              onChange={(rows) => {
                setExercises(rows);
                typing();
              }}
            />
            <label className="coach-field">
              <span>{portalTx(locale, "assignmentNote")}</span>
              <textarea
                rows={2}
                maxLength={4000}
                value={notes}
                placeholder={portalTx(locale, "notesPh")}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            <div className="several__save">
              <button type="button" className="btn btn--soft" onClick={save}>
                {portalTx(locale, "saveWorkout")}
              </button>
              <p className="coach-help" role="status">
                {justSaved ? portalTx(locale, "savedWorkout") : ""}
              </p>
            </div>
          </div>
        </section>

        <section className="coach-assign several__who" aria-labelledby="several-who">
          <div className="several__who-head">
            <h2 id="several-who">
              {portalTx(locale, "severalWho")} <span className="tabular-nums">{chosen.length || ""}</span>
            </h2>
            <button
              type="button"
              className="coach-link-btn"
              onClick={() =>
                setPicked((prev) => {
                  const next = new Set(prev);
                  for (const row of pickable) {
                    if (allShown) next.delete(row.athlete_id);
                    else next.add(row.athlete_id);
                  }
                  return next;
                })
              }
            >
              {portalTx(locale, allShown ? "selectNone" : "selectAll")}
            </button>
          </div>
          <label className="roster-search">
            <span className="sr-only">{portalTx(locale, "searchAthlete")}</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.5" />
              <path d="m13 13 4.5 4.5" />
            </svg>
            <input
              type="search"
              value={query}
              autoComplete="off"
              placeholder={portalTx(locale, "searchAthlete")}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <ul className="several-list">
            {shown.map((row) => {
              const why = signalViews(row.signals, locale, unit, row.consent)[0];
              const busy = canPick(row) && row.upcoming_dates?.includes(date);
              return (
                <li key={row.athlete_id}>
                  <label className={canPick(row) ? undefined : "is-off"}>
                    <input
                      type="checkbox"
                      checked={picked.has(row.athlete_id)}
                      disabled={!canPick(row)}
                      onChange={(e) =>
                        setPicked((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(row.athlete_id);
                          else next.delete(row.athlete_id);
                          return next;
                        })
                      }
                    />
                    <span>
                      <strong>{nameOf(row)}</strong>
                      <small>
                        {!canPick(row)
                          ? portalTx(locale, "noPlanConsent")
                          : why?.text ?? weekLine(row, locale) ?? portalTx(locale, "statusPrivate")}
                      </small>
                      {busy ? <small className="several-list__busy">{portalTx(locale, "busyDay")}</small> : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {shown.length ? null : <p className="coach-empty">{portalTx(locale, "noMatches")}</p>}
        </section>
      </div>

      {hint ? <div className="alert-error" role="alert">{hint}</div> : null}
      <div className="several-bar">
        <p className="tabular-nums">
          {chosen.length
            ? portalTx(locale, chosen.length === 1 ? "countOne" : "countMany").replace("{n}", String(chosen.length)) +
              " · " +
              formatDay(date, locale)
            : portalTx(locale, "selectedNone")}
        </p>
        <button type="button" className="btn btn--primary" disabled={checking || !chosen.length} onClick={toReview}>
          {portalTx(locale, checking ? "reviewLoading" : "review")}
        </button>
      </div>
    </>
  );
}

export function AssignSeveral({ ids }: { ids: string }) {
  const locale = useLocale();
  const router = useRouter();
  const token = useCoachToken();
  const ready = useCoachSessionReady();
  const list = useMemo(
    () => ids.split(",").map(Number).filter((id) => Number.isInteger(id) && id > 0),
    [ids],
  );

  useEffect(() => {
    if (ready && !token) router.replace("/coach");
  }, [ready, router, token]);

  return (
    <main className="relative z-10 flex min-h-dvh flex-col">
      <SiteTopbar
        portal
        lead={
          <Link href="/coach" className="btn btn--ghost coach-signout">
            ← {portalTx(locale, "backRoster")}
          </Link>
        }
        end={
          <>
            <button type="button" className="btn btn--ghost coach-signout" onClick={signOutCoach}>
              {portalTx(locale, "signOut")}
            </button>
            <UnitToggle />
          </>
        }
      />
      <div className="coach-shell">
        {ready && token ? (
          <Several key={token} ids={list} />
        ) : (
          <div className="coach-boot">
            <div className="loading-core" />
            <p>{portalTx(locale, "loading")}</p>
          </div>
        )}
      </div>
    </main>
  );
}
