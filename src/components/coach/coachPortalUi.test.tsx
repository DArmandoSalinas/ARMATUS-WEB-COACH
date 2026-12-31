import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AssignComposer } from "./AssignComposer";
import { AddAthlete } from "./AddAthlete";
import { SessionsView, SummaryView } from "./AthleteReportPanel";
import { AthleteRoster, weekLine } from "./AthleteRoster";
import { authFormError, CoachAuthForm } from "./CoachAuthForm";
import { assignmentChanges, UpcomingWorkouts } from "./UpcomingWorkouts";
import { portalTx } from "@/lib/coachPortalCopy";
import { CoachLanding } from "./CoachLanding";
import { CoachNoteComposer } from "./CoachNoteComposer";
import { FirstSteps } from "./FirstSteps";
import type { AthleteReport, LinkedAthlete } from "@/lib/coachPortalTypes";

const report: AthleteReport = {
  athlete_name: "Luis",
  window_days: 30,
  period_start: "2026-11-21",
  period_end: "2026-12-20",
  generated_at: "2026-12-20T12:00:00Z",
  goal: "Hypertrophy",
  adherence: {
    rate_pct: 75,
    sessions_completed: 9,
    expected_sessions: 12,
    active_days: 9,
    current_streak: 2,
    planned_sessions_per_week: 3,
  },
  volume: {
    total_volume_kg: 12000,
    total_sets: 80,
    total_minutes: 420,
    sessions: 9,
    trend: "up",
    first_half_volume_kg: 5000,
    second_half_volume_kg: 7000,
  },
  prs: [],
  readiness: {
    checkin_count: 4,
    avg_energy: 7,
    avg_sleep_hours: 7.5,
    profile_sleep_hours: 7,
    stress_level: "low",
    fatigue_level: null,
    trend: [],
  },
  plan: {
    has_plan: true,
    generated_at: "2026-12-01T00:00:00Z",
    phase: "hypertrophy_accumulation",
    key_lifts: ["RDL"],
    weekly_hard_sets: 16,
  },
  injuries: {
    injuries: [],
    injury_detail: "",
    avoid_exercises: "",
    chronic_conditions: "",
  },
  recent_sessions: [
    {
      date: "2026-12-18",
      muscle_groups: "Posterior",
      duration: 55,
      intensity: 8,
      total_sets: 14,
      total_volume_kg: 4100,
      session_kind: "strength",
      notes: "",
      log_id: 91,
    },
  ],
  prescribed_vs_actual: {
    adherence_pct: 66.7,
    prescribed_sessions: 3,
    completed_sessions: 1,
    partial_sessions: 1,
    missed_sessions: 1,
    sessions: [
      {
        date: "2026-12-18",
        title: "Hinge day",
        source: "coach",
        status: "partial",
        log_id: 91,
        coach_notes: "Controla la bajada, 2 RIR.",
        coach_note: "Keep the bar close.",
        coach_noted_at: "2026-12-19T10:00:00Z",
        exercises: [
          {
            name: "RDL",
            prescribed_sets: 3,
            prescribed_reps: "6",
            prescribed_weight: 80,
            prescribed_unit: "kg",
            actual_sets: 3,
            actual_reps: 16,
            actual_set_reps: [6, 5, 5],
            actual_weight: 80,
            status: "under",
          },
          {
            name: "Hip thrust",
            prescribed_sets: 3,
            prescribed_reps: "8",
            prescribed_weight: 90,
            prescribed_unit: "kg",
            actual_sets: 4,
            actual_reps: 32,
            actual_set_reps: [8, 8, 8, 8],
            actual_weight: 95,
            status: "exceeded",
          },
        ],
      },
    ],
  },
  consent: { logs: true, readiness: true, plan: true, injuries: true },
};

/** Both report tabs, as a coach would read them. */
function renderReport(data: AthleteReport): string {
  const shared = { report: data, days: 30 as const, loading: false, onDays: () => undefined };
  return [
    renderToStaticMarkup(createElement(SummaryView, shared)),
    renderToStaticMarkup(
      createElement(SessionsView, {
        ...shared,
        onSaveNote: async () => ({ log_id: 91, coach_note: null, coach_noted_at: null, coach_name: null }),
      }),
    ),
  ].join("");
}

describe("athlete report tabs", () => {
  it("renders prescribed vs actual, human phase labels, and the note composer", () => {
    const html = renderReport(report);
    assert.match(html, /Completó 1 de 3 entrenos · 1 a medias · 1 sin hacer/);
    assert.match(html, /50%/);
    assert.match(html, /Hinge day/);
    assert.match(html, /RDL/);
    assert.match(html, /Por debajo/);
    assert.match(html, /Superado/);
    assert.match(html, /Acumulación de hipertrofia/);
    assert.doesNotMatch(html, /hypertrophy_accumulation/);
    assert.match(html, /Tu nota/);
    assert.match(html, /Keep the bar close/);
    assert.match(html, /6\/5\/5/);
    assert.match(html, /Indicaciones/);
    assert.match(html, /Controla la bajada, 2 RIR/);
  });

  it("hides profile readiness defaults when there are no check-ins", () => {
    const html = renderReport({
          ...report,
          readiness: {
            checkin_count: 0,
            avg_energy: null,
            avg_sleep_hours: 7,
            profile_sleep_hours: 7,
            stress_level: "Moderate",
            fatigue_level: null,
            trend: [],
          },
        });
    assert.match(html, /No ha respondido cómo se siente/);
    assert.doesNotMatch(html, /Sueño: 7 h/);
    assert.doesNotMatch(html, /Estrés: Moderate/);
  });

  it("shows an active weekly plan when the API has a plan without a phase", () => {
    const html = renderReport({
          ...report,
          plan: {
            has_plan: true,
            generated_at: "2026-12-22T12:00:00Z",
            phase: null,
            key_lifts: [],
            weekly_hard_sets: null,
          },
        });
    assert.match(html, /Tiene plan/);
    assert.doesNotMatch(html, /Plan<\/h3>\s*<p class="coach-stat__value">—/);
  });

  it("does not treat an assignment note as editable coach feedback", () => {
    const html = renderReport({
          ...report,
          recent_sessions: [],
          prescribed_vs_actual: {
            adherence_pct: 100,
            prescribed_sessions: 1,
            completed_sessions: 0,
            partial_sessions: 1,
            missed_sessions: 0,
            sessions: [
              {
                date: "2026-12-22",
                title: "Bench",
                source: "coach",
                status: "partial",
                log_id: 77,
                coach_notes: "Controla la bajada, 2 RIR.",
                coach_note: null,
                exercises: [
                  {
                    name: "Bench Press",
                    prescribed_sets: 3,
                    prescribed_reps: "8",
                    prescribed_weight: 60,
                    prescribed_unit: "kg",
                    actual_sets: 3,
                    actual_reps: 23,
                    actual_set_reps: [8, 8, 7],
                    actual_weight: 60,
                    status: "under",
                  },
                ],
              },
            ],
          },
        });
    assert.match(html, /50%/);
    assert.doesNotMatch(html, /100%/);
    assert.match(html, /3×8\/8\/7/);
    assert.doesNotMatch(html, /3×23/);
    assert.match(html, /Indicaciones/);
    assert.match(html, /Controla la bajada, 2 RIR/);
    assert.match(html, /Guardar nota/);
    assert.doesNotMatch(html, /Borrar nota/);
  });

  it("shows per-set weights and RIR when the session logged them", () => {
    const html = renderReport({
      ...report,
      prescribed_vs_actual: {
        adherence_pct: 100,
        prescribed_sessions: 1,
        completed_sessions: 1,
        sessions: [
          {
            date: "2026-12-18",
            title: "Torso A",
            status: "completed",
            log_id: 12,
            exercises: [
              {
                name: "Press de banca",
                prescribed_sets: 4,
                prescribed_reps: "8",
                prescribed_weight: 80,
                actual_sets: 4,
                actual_set_reps: [8, 8, 8, 8],
                actual_weight: 80,
                actual_set_weights: [80, 80, 80, 77.5],
                actual_set_rir: [2, 2, 2, 1],
                status: "hit",
              },
            ],
          },
        ],
      },
    });
    assert.match(html, /80\/80\/80\/77.5 kg/);
    assert.match(html, /RIR 2\/2\/2\/1/);
  });

  it("reads a single partial session as partly done next to the 50% ring", () => {
    const html = renderReport({
      ...report,
      prescribed_vs_actual: {
        adherence_pct: 50,
        prescribed_sessions: 1,
        completed_sessions: 0,
        partial_sessions: 1,
        missed_sessions: 0,
        sessions: [
          {
            date: "2026-12-22",
            title: "Bench",
            status: "partial",
            exercises: [],
          },
        ],
      },
    });
    assert.match(html, /50%/);
    assert.match(html, /1 a medias de 1 planeado/);
    assert.doesNotMatch(html, /Hizo 0 de 1/);
    assert.doesNotMatch(html, /Completó 0 de 1/);
  });

  it("renders a partial backend report without crashing or showing NaN", () => {
    const html = renderReport({
      ...report,
      volume: {
        ...report.volume!,
        total_volume_kg: Number.NaN,
        total_sets: undefined as unknown as number,
      },
      plan: {
        has_plan: true,
        generated_at: null,
        phase: null,
        key_lifts: undefined as unknown as string[],
        weekly_hard_sets: null,
      },
      lifts: [
        {
          key: "rdl",
          name: "RDL",
          sessions: 2,
          last: null as unknown as NonNullable<AthleteReport["lifts"]>[number]["last"],
          change_pct: Number.NaN,
          stalled: false,
          next: { weight_kg: Number.NaN, reps: 8, change: "load" },
          points: null as unknown as Array<{ date: string; e1rm: number }>,
        },
      ],
      weekly: [{ week_start: "2026-12-15", sessions: Number.NaN, volume_kg: 1, minutes: 1 }],
      prescribed_vs_actual: {
        prescribed_sessions: 1,
        completed_sessions: 1,
        sessions: [
          {
            date: "2026-12-18",
            title: "T".repeat(160),
            status: "completed",
            log_id: 91,
            exercises: [
              {
                name: "E".repeat(160),
                prescribed_sets: 3,
                prescribed_reps: "8.5",
                prescribed_weight: 80.25,
                prescribed_unit: "kg",
                actual_sets: 3,
                actual_reps: 8.5,
                actual_set_reps: [8.5, 8, 7.5],
                actual_weight: 80.25,
                status: "hit",
              },
            ],
          },
        ],
      },
    });
    assert.match(html, /Tiene plan/);
    assert.match(html, /8.5\/8\/7.5/);
    assert.doesNotMatch(html, /NaN/);
    assert.doesNotMatch(html, /Infinity/);
    assert.doesNotMatch(html, /undefined/);
  });

  it("stays quiet when prescribed_vs_actual is missing", () => {
    const html = renderReport({ ...report, prescribed_vs_actual: null, plan: { ...report.plan!, phase: "hypertrophy_accumulation" } });
    assert.doesNotMatch(html, /Lo planeado/);
    assert.match(html, /Acumulación de hipertrofia/);
  });
});

describe("CoachNoteComposer", () => {
  it("renders save controls for a logged session", () => {
    const html = renderToStaticMarkup(
      createElement(CoachNoteComposer, {
        logId: 91,
        note: null,
        onSave: async () => ({
          log_id: 91,
          coach_note: "Nice session",
          coach_noted_at: "2026-12-20T12:00:00Z",
          coach_name: "Diego",
        }),
      }),
    );
    assert.match(html, /Tu nota/);
    assert.match(html, /Guardar nota/);
    assert.match(html, /maxLength="1000"|maxlength="1000"/);
  });
});

describe("AthleteRoster triage", () => {
  it("says why an athlete needs the coach", () => {
    const athletes: LinkedAthlete[] = [
      {
        athlete_id: 44,
        status: "attention",
        signals: [{ code: "inactive", tone: "bad", params: { days: 9 } }],
        trained_days: [],
        name: "Luis",
        goal: "Hypertrophy",
        adherence_7d_pct: 0,
        sessions_7d: 0,
        last_workout: null,
        readiness: null,
        injury_flag: false,
        injuries: [],
        consent: { logs: true, readiness: true, plan: true, injuries: true },
        linked_at: null,
      },
    ];
    const html = renderToStaticMarkup(createElement(AthleteRoster, { athletes }));
    assert.match(html, /Atender hoy/);
    assert.match(html, /9 días sin entrenar/);
  });

  it("localizes goals and hides default readiness when there are no check-ins", () => {
    const athletes: LinkedAthlete[] = [
      {
        athlete_id: 64,
        name: "QA Athlete",
        goal: "strength",
        adherence_7d_pct: 40,
        sessions_7d: 1,
        last_workout: null,
        readiness: {
          sleep_hours: 7,
          stress_level: "Moderate",
          last_checkin: null,
        },
        injury_flag: false,
        injuries: [],
        consent: { logs: true, readiness: true, plan: true, injuries: true },
        linked_at: null,
      },
    ];
    const html = renderToStaticMarkup(createElement(AthleteRoster, { athletes }));
    assert.match(html, /Fuerza/);
    assert.doesNotMatch(html, />strength</);
    assert.match(html, /Todavía no registra entrenos/);
    assert.doesNotMatch(html, /7h · Moderate/);
    assert.doesNotMatch(html, /Nada pendiente/);
  });
});

describe("AddAthlete", () => {
  it("shows the two steps, the code box and a message ready to send", () => {
    const html = renderToStaticMarkup(
      createElement(AddAthlete, { first: true, busy: false, onLink: () => undefined }),
    );
    assert.match(html, /Agrega a tu primer atleta/);
    assert.match(html, /Perfil → Mi coach/);
    assert.match(html, /placeholder="K7M2PQ"/);
    assert.match(html, /Código del atleta/);
    assert.match(html, /maxLength="6"|maxlength="6"/);
    assert.match(html, /wa\.me/);
    assert.match(html, /<details[^>]*open/);
    assert.match(html, /coach-send__message/);
    assert.match(html, /Voy a llevar tu entrenamiento en ARMATUS/);
  });
});

describe("coach landing", () => {
  it("explains Coach Studio before the sign-in card", () => {
    const html = renderToStaticMarkup(createElement(CoachLanding));
    assert.match(html, /Más que otra hoja de cálculo/);
    assert.match(html, /Planeado vs hecho/);
    assert.match(html, /Quién entrenó, quién no y qué sigue/);
    assert.match(html, /1 rep menos/);
    assert.match(html, /Ejemplo/);
    assert.match(html, /Crear cuenta gratis/);
    assert.match(html, /Código de 6 caracteres/);
    assert.match(html, /Gratis para empezar/);
  });

  it("walks a new coach from no athletes to the first result", () => {
    const athlete = (signals: LinkedAthlete["signals"], last: LinkedAthlete["last_workout"]) =>
      ({ athlete_id: 7, name: "Ana", signals, last_workout: last }) as unknown as LinkedAthlete;
    const now = (row: LinkedAthlete | null) =>
      renderToStaticMarkup(createElement(FirstSteps, { athlete: row }));
    assert.match(now(null), /is-now[^>]*aria-current="step"[\s\S]*Agrega a tu atleta/);
    assert.match(now(athlete([{ code: "nothing_planned", tone: "todo" }], null)), /coach\/7\?tab=assign/);
    assert.match(now(athlete([], null)), /Aparece solo cuando registre/);
    const done = { date: "2026-12-29", muscle_groups: "", duration: 1, total_volume_kg: 1 };
    assert.match(now(athlete([], done)), /Ver resultado/);
  });

  it("offers a forgot-password path on the sign-in card", () => {
    const html = renderToStaticMarkup(
      createElement(CoachAuthForm, {
        busy: false,
        error: null,
        onSubmit: async () => undefined,
      }),
    );
    assert.match(html, /Olvidaste tu contraseña/);
    assert.match(html, /Entra a Coach Studio/);
    assert.match(html, /Correo/);
    assert.doesNotMatch(html, />Email</);
  });

  it("requires accepting the terms to create an account, and only then", () => {
    const form = { name: "Ana", email: "ana@example.com", password: "Secret1234" };
    assert.equal(authFormError({ ...form, mode: "register", accepted: false }), "needTerms");
    assert.equal(authFormError({ ...form, mode: "register", accepted: true }), null);
    assert.equal(authFormError({ ...form, mode: "signin", accepted: false }), null);
    assert.equal(
      portalTx("en", "needTerms"),
      "Please accept the Terms of Service and Privacy Policy to continue.",
    );
    assert.equal(
      portalTx("es", "needTerms"),
      "Acepta los Términos de servicio y la Política de privacidad para continuar.",
    );

    const html = (startMode: "signin" | "register") =>
      renderToStaticMarkup(
        createElement(CoachAuthForm, { busy: false, error: null, startMode, onSubmit: async () => undefined }),
      );
    const register = html("register");
    assert.match(register, /<input type="checkbox" required=""\/>/);
    assert.match(register, /legal\/terms[^>]*target="_blank"/);
    assert.match(register, /legal\/privacy[^>]*target="_blank"/);
    assert.doesNotMatch(html("signin"), /type="checkbox"/);
  });
});

describe("sent workouts", () => {
  const sent = { assignment_id: 7, date: "2027-01-04", title: "Torso A", notes: "Baja lento" };
  const withSent = { ...report, upcoming_sessions: [sent] };
  const change = async () => undefined;

  it("offers move, edit and cancel only when the plan can be changed", () => {
    const html = renderToStaticMarkup(
      createElement(UpcomingWorkouts, { report: withSent, onUpdate: change, onCancel: change }),
    );
    assert.match(html, /Cambiar fecha/);
    assert.match(html, /Editar/);
    assert.match(html, /Cancelar entreno/);
    const readOnly = renderToStaticMarkup(createElement(UpcomingWorkouts, { report: withSent }));
    assert.match(readOnly, /Torso A/);
    assert.doesNotMatch(readOnly, /<button/);
  });

  it("sends only the fields that changed", () => {
    assert.deepEqual(assignmentChanges(sent, { title: "Torso B", notes: "Baja lento" }), { title: "Torso B" });
    assert.deepEqual(assignmentChanges(sent, { title: "Torso A", notes: "" }), { notes: "" });
    assert.deepEqual(assignmentChanges(sent, { title: " Torso A ", notes: "Baja lento" }), {});
  });
});

describe("AssignComposer localization", () => {
  it("shows Spanish weekday labels and rest focus", () => {
    const html = renderToStaticMarkup(
      createElement(AssignComposer, {
        planAllowed: true,
        busy: false,
        initialMode: "weekly_plan",
        onAssign: async () => undefined,
      }),
    );
    assert.match(html, /Lunes/);
    assert.match(html, /Domingo/);
    assert.match(html, /Descanso/);
    assert.doesNotMatch(html, />Monday</);
    assert.doesNotMatch(html, />Sunday</);
  });

  it("starts from the latest past session when one is available", () => {
    const html = renderToStaticMarkup(
      createElement(AssignComposer, {
        planAllowed: true,
        busy: false,
        onAssign: async () => undefined,
        templates: [
          {
            title: "Torso A",
            date: "2026-12-18",
            exercises: [
              {
                name: "Press de banca",
                sets: 4,
                reps: "8",
                weight_kg: 80,
                last_weight_kg: 77.5,
                last_reps: 8,
              },
            ],
          },
        ],
      }),
    );
    assert.match(html, /Torso A/);
    assert.match(html, /value="Torso A"/);
    assert.match(html, /value="Press de banca"/);
    assert.match(html, /Copia los ejercicios, series y repeticiones/);
    assert.match(html, /placeholder="Press de banca"|placeholder="Torso A"/);
  });
});


describe("last workout day", () => {
  it("is capitalized in English and lower case in Spanish", () => {
    const athlete = {
      consent: { logs: true },
      sessions_7d: 2,
      planned_per_week: 4,
      last_workout: { date: "2025-12-23", muscle_groups: "" },
    } as unknown as LinkedAthlete;
    assert.match(weekLine(athlete, "en") ?? "", /: Tue, Dec 23/);
    assert.match(weekLine(athlete, "es") ?? "", /: mar/);
  });
});
