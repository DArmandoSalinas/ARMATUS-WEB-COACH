export type Locale = "es" | "en";

export const LOCALE_KEY = "armatus-locale";
export const LOCALE_EVENT = "armatus-locale";

export function readLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_KEY);
    if (saved === "en" || saved === "es") return saved;
    // First visit: the browser's language, same as armatus.app.
    return /^es/i.test(window.navigator?.language || "es") ? "es" : "en";
  } catch {
    return "es";
  }
}

export function applyLocale(locale: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("lang", locale);
}

export function setLocale(locale: Locale) {
  try {
    window.localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    /* private mode / quota */
  }
  applyLocale(locale);
  window.dispatchEvent(new Event(LOCALE_EVENT));
}

export function subscribeLocale(onChange: () => void) {
  const wrap = () => {
    applyLocale(readLocale());
    onChange();
  };
  window.addEventListener(LOCALE_EVENT, wrap);
  window.addEventListener("storage", wrap);
  return () => {
    window.removeEventListener(LOCALE_EVENT, wrap);
    window.removeEventListener("storage", wrap);
  };
}

export const LOCALE_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("${LOCALE_KEY}");if(t==="en"||(t!=="es"&&!/^es/i.test(navigator.language||"es"))){document.documentElement.setAttribute("lang","en");}}catch(e){}})();`;

const es = {
  dark: "Oscuro",
  light: "Claro",
  themeGroup: "Apariencia de la página",
  localeGroup: "Idioma",
  navPortal: "Portal",
  sloganA: "La rutina no se improvisa.",
  sloganB: "Se arma con el coach.",
  homeTitle: "Studio para coaches.",
  homeLead:
    "El coach llena la ficha, genera la rutina, ajusta o pide cambios, y entrega PDF, WhatsApp o un link de lectura para el atleta.",
  ctaCreate: "Crear rutina",
  ctaPortal: "Portal de coaches",
  lastRoutineQuiet: "Última rutina de este navegador",
  flow: "Flujo",
  flow1t: "Ficha",
  flow1d: "Atleta, objetivo, equipo y bloques. La ficha se guarda sola.",
  flow2t: "Forja",
  flow2d: "Texto biomecánico + bocetos ARMATUS.",
  flow3t: "Entrega",
  flow3d: "PDF, WhatsApp o link de lectura.",
  recentTitle: "Rutinas recientes",
  archive: "Rutinas",
  archiveHint: "Protocolos de este navegador",
  archiveBase: "Como base",
  filterAll: "Todos",
  filterAthlete: "Atleta",
  filterLevel: "Nivel",
  filterKeywords: "Buscar",
  filterKeywordsPh: "Atleta, objetivo o palabra…",
  open: "Abrir",
  useAsBase: "Usar como base",
  delete: "Borrar",
  deleteConfirm: "¿Borrar la rutina de",
  copying: "Copiando…",

  composerEyebrow: "Ficha de rutina",
  composerTitle: "Llena la ficha.",
  composerAccent: "Nosotros la forjamos.",
  composerLead:
    "Lista los ejercicios. El video de YouTube va en la misma línea del ejercicio. En Instrucciones dile a la IA cómo escribir el texto que verá el atleta.",
  coach: "Coach",
  coachPh: "Nombre del coach",
  modeForm: "Ficha",
  modeBrief: "Brief libre",
  client: "Atleta",
  clientPh: "Nombre o alias",
  objective: "Objetivo",
  objectivePh: "Fuerza, prevención de lesión, hipertrofia…",
  level: "Nivel",
  levelBeg: "Principiante",
  levelMid: "Intermedio",
  levelAdv: "Avanzado",
  equipment: "Equipo disponible",
  equipmentPh: "Mancuernas, barra, ligas, peso corporal…",
  duration: "Duración",
  durationPh: "Solo si el coach la fija",
  frequency: "Frecuencia",
  frequencyPh: "Ej. 2× por semana",
  warmup: "Calentamiento",
  warmupPh: `90/90 hip switch — 2 × 6/lado
World’s greatest stretch — 2 × 5/lado`,
  warmupHelp:
    "Un movimiento por línea, con series si las tienes. Video: pégalo al final de esa misma línea.",
  mainBlock: "Bloque principal",
  mainPh: `Sentadilla libre — 4 × 6 @ RPE 7
Single-Leg RDL — 3 × 8/lado  https://www.youtube.com/watch?v=2C-uNgKwP6o
Plancha Copenhagen — 3 × 20–30 s/lado`,
  mainHelp:
    "Un ejercicio por línea. El link de YouTube va aquí, junto al nombre — no en Instrucciones. Así queda en esa tarjeta.",
  constraints: "Lesiones o restricciones",
  constraintsPh: "Hombro sensible, sin carga axial, evitar flexión lumbar…",
  notes: "Instrucciones para el texto",
  notesPh:
    "Textos cortos para un adulto. Explica biomecánica y el beneficio para su objetivo. Errores concretos, no genéricos. No inventes duración.",
  notesHelp:
    "Aquí no van videos. Dile cómo debe hablar cada tarjeta: tono, qué explicar, para quién.",
  fichaGuide1: "Lista. Un ejercicio por línea, con series si las tienes.",
  fichaGuide2:
    "Video. Pega el YouTube al final de la línea de ese ejercicio. Ejemplo: Single-Leg RDL  https://youtu.be/…",
  fichaGuide3:
    "Texto. En Instrucciones pide tono y contenido: simple, biomecánica, errores, beneficio para running…",
  voiceSimple: "Simple para adultos",
  voiceSimpleText:
    "Textos cortos, sin jerga, para un adulto que no es coach. Misma precisión.",
  voiceBio: "Más biomecánica",
  voiceBioText:
    "En propósito y pasos explica qué músculo trabaja, por qué esa variante y el equipo exacto.",
  voiceBenefit: "Beneficio al objetivo",
  voiceBenefitText:
    "Cada beneficio debe ligar el ejercicio al objetivo del atleta, no un texto genérico.",
  freeBrief: "Brief libre",
  freeBriefPh:
    "Pega el brief. Videos: en la misma línea del ejercicio. Al final, dile cómo escribir (simple, biomecánica, errores, beneficio).",
  useExample: "Usar ejemplo",
  generate: "Generar rutina",
  generating: "Generando…",
  hintCoach: "Escribe tu nombre de coach para habilitar Generar.",
  hintBrief:
    "Completa atleta, objetivo y al menos un bloque — o pega un brief libre.",
  statusReady: "Listo para generar",
  statusText: "Componiendo explicación biomecánica…",
  statusOpen: "Texto listo. Abriendo la rutina; los bocetos siguen en segundo plano.",
  statusBocetos: "Generando bocetos ARMATUS…",
  statusBocetosFail: "boceto(s) pendiente(s): se pueden reintentar en cada ejercicio.",
  statusPublish: "Publicando link compartible…",
  statusDone: "Rutina lista",
  statusError: "Error — puedes volver a generar",
  errorCoach: "Escribe el nombre del coach antes de generar.",
  errorCredits:
    "Se acabaron los créditos de OpenAI. Recarga saldo en platform.openai.com → Billing y vuelve a generar.",
  errorQuota:
    "El almacenamiento del navegador estaba lleno. Ya lo liberamos: vuelve a generar la rutina.",
  errorTimeout:
    "Si el brief es muy largo, acórtalo un poco e intenta de nuevo.",
  readyForm: "Ficha lista",

  routineFor: "Rutina para",
  leadClara:
    "Rutina clara: dosificación, cómo hacerlo, errores a evitar y bocetos — fácil de leer en pantalla o en el PDF.",
  leadStudio:
    "Protocolo biomecánico con dosificación, ejecución técnica, errores comunes y bocetos ARMATUS — listo para enviar al atleta.",
  startRoutine: "Empezar rutina",
  pdfBusy: "Generando PDF…",
  pdfClara: "Descargar PDF claro",
  pdfStudio: "Descargar PDF",
  share: "Compartir",
  publishing: "Publicando…",
  shareLabel: "Link de esta rutina",
  copyLink: "Copiar link",
  shareHint:
    "Copiar funciona ya. Compartir publica bocetos para otro navegador o el atleta. Si falla con token de Blob, falta BLOB_READ_WRITE_TOKEN en Vercel.",
  copyOk:
    "Link copiado. En otro navegador solo funciona si ya publicaste con Compartir.",
  blocks: "Bloques",
  durationChip: "Duración",
  frequencyChip: "Frecuencia",
  levelChip: "Nivel",
  close: "Cerrar",
  editHint: "Modo edición: ajusta textos, orden y bocetos.",
  claraHint:
    "Apariencia clara: blanco y naranja, letra cómoda. El PDF usa el mismo modo.",
  studioHint:
    "Apariencia oscura: negro y naranja. Cambia a Claro arriba a la derecha.",
  edit: "Editar",
  exitEdit: "Salir de edición",
  askChanges: "Pedir cambios",
  hideChanges: "Ocultar cambios",
  save: "Guardar",
  newRoutine: "Nueva rutina",
  cleanView: "Vista limpia",
  exercisesNav: "Ejercicios",
  dupFail: "No se pudo duplicar la rutina en este navegador.",
  hideDraft: "Hay un pedido sin aplicar. ¿Ocultar igual?",
  blobFail: "No se pudo publicar. Revisa que Blob tenga el token read-write.",
  shareFail: "No se pudo compartir la rutina.",
  shareReady: "Listo. Link listo para enviar:\n{url}",
  shareText: "Rutina para {name}",
  footerFor: "para",
  pdfFail: "No se pudo generar el PDF.",
  regenTextFail: "Error al regenerar texto",
  regenImageFail: "Error al regenerar boceto",

  reviseTitle: "Pedir cambios",
  reviseLead:
    "Describe el ajuste. Variaciones = un sustituto por ejercicio (en vez de X, haz Y), no ejercicios nuevos. Si pides una nota, aparece un recuadro en la ficha.",
  revisePh: `Ejemplos:
• Baja la intensidad a principiante y reduce series
• Cambia el Single-Leg RDL por bridge unipodal
• Añade variaciones: en vez de cada ejercicio, un sustituto
• Pon una nota que explique la posición de la cadera
• Regenera los bocetos del calentamiento
• Haz los textos más simples para adultos`,
  apply: "Aplicar cambios",
  applying: "Aplicando…",
  reviseReady: "Listo para revisar",
  whatChanged: "Qué cambió",
  shortcutBeginner: "Bajar a principiante",
  shortcutAdult: "Textos para adultos",
  shortcutWarmup: "Bocetos del calentamiento",
  shortcutVariations: "Variaciones (sustitutos)",
  shortcutNote: "Nota extra",
  shortcutBeginnerPrompt:
    "Baja toda la rutina a nivel principiante: menos series, RPE más bajo y descansos más holgados. Conserva los ejercicios.",
  shortcutAdultPrompt:
    "Acorta y simplifica los textos para que un adulto los lea sin fatiga: menos jerga, frases cortas, misma precisión biomecánica.",
  shortcutWarmupPrompt:
    "Regenera solo los bocetos de los ejercicios de calentamiento. No cambies el texto ni el bloque principal.",
  shortcutVariationsPrompt:
    "Añade VARIACIONES de sustitución, no ejercicios nuevos. Conserva los mismos ejercicios e ids. En CADA uno rellena variation con 1–2 frases: «En vez de [este ejercicio], puedes hacer [alternativa del mismo patrón] — cuándo usarla». No cambies dosis ni bocetos.",
  shortcutNotePrompt:
    "Añade una CAJA DE NOTA (campo note) en cada ejercicio con una explicación extra clara para el atleta (qué sentir, qué evitar). No alargues el intro. No añadas ejercicios. No regeneres bocetos.",
  miniVariation: "Sustituto (en vez de)",
  miniVariationPh: "Ej. liga en vez de mancuerna",
  miniNote: "Explicación extra",
  miniNotePh: "Ej. por qué no adelantar la rodilla",
  variationLabel: "En vez de esto",
  noteLabel: "Nota",

  up: "Subir",
  down: "Bajar",
  regenText: "Regenerar texto",
  regenTextBusy: "Regenerando…",
  regenImage: "Regenerar boceto",
  regenImageBusy: "Boceto…",
  remove: "Eliminar",
  doseLabel: "Dosificación recomendada",
  sketchPending: "Boceto pendiente",
  sketchRetry: "Reintentar boceto",
  sketchBusy: "Generando boceto…",
  sketchLabel: "Boceto",
  sketchProgress: "Generando boceto {done}/{total}…",
  badgeAria: "Bloque o badge",
  nameEnPh: "Nombre en inglés (opcional)",
  setsRepsAria: "Series y repeticiones",
  rpePh: "RPE (opcional)",
  restPh: "Descanso (opcional)",
  restAria: "Descanso",
  sketchCaptionPh: "Caption del boceto",
  musclesAria: "Músculos, separados por coma",
  mistakePh: "Error {n}",
  removeMistakeAria: "Quitar error",
  supportAria: "Enlaces de apoyo",
  supportPh: "Una URL por línea. Opcional: Etiqueta | https://youtube.com/...",
  watchYoutube: "Ver en YouTube",
  apiNeedPrompt: "El prompt es obligatorio.",
  apiNeedCoach: "El nombre del coach es obligatorio.",
  apiNeedExercise: "Falta el nombre del ejercicio.",
  apiNeedRegenText: "Faltan el ejercicio o el contexto de la rutina.",
  apiNeedRoutine: "Falta la rutina actual.",
  apiNeedChange: "Escribe qué quieres cambiar.",
  apiNeedImage: "Faltan la rutina, el ejercicio o la imagen.",
  apiBadRoutine: "La rutina no es válida.",
  apiMissingRoutine: "Rutina no encontrada en el servidor.",
  apiGenerateFail: "Error al generar la rutina.",
  apiReviseFail: "Error al aplicar los cambios.",
  apiRegenTextFail: "Error al regenerar el texto.",
  apiRegenImageFail: "Error al regenerar el boceto.",
  apiPublishFail: "No se pudo publicar la rutina.",
  apiUploadFail: "No se pudo subir la imagen.",
  apiLoadFail: "Error al cargar la rutina.",
  apiBlobMissing:
    "Falta BLOB_READ_WRITE_TOKEN. En Vercel Blob marca “Add a read-write token”.",
  apiBadImage: "Imagen inválida.",
  apiLocalImages: "Quedan imágenes locales sin subir. Reintenta Compartir.",
  apiNoRoutineText: "La IA no devolvió contenido de rutina.",
  apiNoRevised: "La IA no devolvió la rutina revisada.",
  apiNoRevisedExercises: "La revisión no devolvió ejercicios.",
  apiNoBoceto:
    "No hay boceto en librería y falta OPENAI_API_KEY / FAL_KEY (o falló la generación).",
  apiFalEmpty: "fal.ai no devolvió imagen.",
  apiNeedOpenAi:
    "Falta la clave de OpenAI en el servidor. Configúrala y vuelve a intentar.",
  apiNeedImageKey:
    "No se pudo dibujar el boceto. Revisa la clave de imágenes e inténtalo de nuevo.",
  generateFail: "No se pudo generar la rutina",
  unknownError: "Error desconocido",
  reviseApplying: "Aplicando cambios…",
  reviseApplyingText: "Aplicando cambios de texto…",
  reviseClaraOnly:
    "Listo: activé la apariencia clara (blanco y naranja). El PDF usa el mismo modo.",
  reviseDone: "Cambios aplicados",
  reviseDoneClara: "Cambios aplicados. Versión clara activada.",
  revisePending:
    "Cambios aplicados. {count} boceto(s) pendiente(s) — pulsa Reintentar boceto en el ejercicio.",
  reviseFail: "No se pudieron aplicar los cambios",
  publishUploading: "Subiendo boceto {done}/{total}…",
  publishBusy: "Publicando rutina…",
  fetchBadJson: "El servidor respondió sin JSON válido.",
  fetchTimeout:
    "La operación tardó más de 2 minutos. Revisa la conexión e intenta de nuevo.",
  purpose: "Propósito y enfoque",
  muscles: "Enfoque muscular",
  howTo: "Cómo ejecutarlo",
  mistakes: "Errores comunes",
  benefit: "Beneficio",
  support: "Apoyo adicional",
  supportEmpty: "Sin enlaces de apoyo.",
  addMistake: "Añadir error",
  removeMistake: "Quitar",

  errTitle: "Algo falló",
  errBody:
    "La rutina en pantalla no se perdió si ya estaba guardada. Vuelve a intentar o abre el studio de nuevo.",
  retry: "Reintentar",
  home: "Inicio",
  notFound: "Página no encontrada",
  notFoundBody:
    "Esa ruta no existe en Coach Studio. Vuelve al inicio o crea una rutina.",
  loadingRoutine: "Cargando rutina…",
  missingTitle: "Rutina no encontrada",
  missingBody:
    "Este link aún no está publicado en la nube, o la rutina solo existía en el navegador del coach. Pide que vuelva a abrirla y pulse Compartir.",
  draftSaved: "Ficha guardada en este navegador",
  clearDraft: "Vaciar ficha",
  doseSheet: "Hoja de dosis",
  copyDose: "Copiar dosis",
  whatsapp: "WhatsApp",
  doseCopied: "Dosis copiada. Pégala en WhatsApp o en una nota.",
  athleteLink: "Link de lectura (atleta)",
  copyAthlete: "Copiar link de lectura",
  athleteHint:
    "Ese link abre la rutina sin botones de coach: el adulto lee y descarga el PDF.",
  athleteBanner: "Vista de lectura. El atleta no ve edición ni pedidos de cambio.",
  openCoachView: "Abrir vista coach",
  undoChange: "Deshacer último pedido",
  undoNone: "No hay un pedido reciente para deshacer.",
  undoOk: "Se restauró la versión anterior.",
  searchRecent: "Buscar atleta, objetivo o palabra",
  noRecentMatch: "Ninguna rutina coincide con esa búsqueda.",
  pdfDose: "Dosificación",
  pdfContents: "Contenido",
  pdfToc: "Índice de bloques",
  pdfSketch: "Boceto",
  pdfReady: "Protocolo listo para entrenar",
  pdfIndex: "Índice",
  pdfIndexNext: "el índice va en la página siguiente",
  pdfStrength: "Protocolo de fuerza",
  pdfClaraMark: "versión clara",
} as const;

const en: { [K in keyof typeof es]: string } = {
  dark: "Dark",
  light: "Light",
  themeGroup: "Page appearance",
  localeGroup: "Language",
  navPortal: "Portal",
  sloganA: "The session is not improvised.",
  sloganB: "It is built with the coach.",
  homeTitle: "Studio for coaches.",
  homeLead:
    "The coach fills the card, generates the session, edits or asks for changes, and delivers a PDF, WhatsApp card, or a reading link for the athlete.",
  ctaCreate: "Create session",
  ctaPortal: "Coach portal",
  lastRoutineQuiet: "Last session in this browser",
  flow: "Flow",
  flow1t: "Card",
  flow1d: "Athlete, goal, equipment, and blocks. The card saves itself.",
  flow2t: "Forge",
  flow2d: "Biomechanics copy + ARMATUS sketches.",
  flow3t: "Deliver",
  flow3d: "PDF, WhatsApp, or a reading link.",
  recentTitle: "Recent sessions",
  archive: "Routines",
  archiveHint: "Protocols in this browser",
  archiveBase: "As base",
  filterAll: "All",
  filterAthlete: "Athlete",
  filterLevel: "Level",
  filterKeywords: "Search",
  filterKeywordsPh: "Athlete, goal, or keyword…",
  open: "Open",
  useAsBase: "Use as base",
  delete: "Delete",
  deleteConfirm: "Delete the session for",
  copying: "Copying…",

  composerEyebrow: "Session card",
  composerTitle: "Fill the card.",
  composerAccent: "We forge it.",
  composerLead:
    "List the exercises. Put the YouTube video on that exercise’s line. In Copy instructions, tell the AI how to write the text the athlete will read.",
  coach: "Coach",
  coachPh: "Coach name",
  modeForm: "Card",
  modeBrief: "Free brief",
  client: "Athlete",
  clientPh: "Name or alias",
  objective: "Goal",
  objectivePh: "Strength, injury prevention, hypertrophy…",
  level: "Level",
  levelBeg: "Beginner",
  levelMid: "Intermediate",
  levelAdv: "Advanced",
  equipment: "Available equipment",
  equipmentPh: "Dumbbells, barbell, bands, bodyweight…",
  duration: "Duration",
  durationPh: "Only if the coach sets it",
  frequency: "Frequency",
  frequencyPh: "e.g. 2× per week",
  warmup: "Warm-up",
  warmupPh: `90/90 hip switch — 2 × 6/side
World’s greatest stretch — 2 × 5/side`,
  warmupHelp:
    "One movement per line, with sets if you have them. Video: paste it at the end of that same line.",
  mainBlock: "Main block",
  mainPh: `Back squat — 4 × 6 @ RPE 7
Single-Leg RDL — 3 × 8/side  https://www.youtube.com/watch?v=2C-uNgKwP6o
Copenhagen plank — 3 × 20–30 s/side`,
  mainHelp:
    "One exercise per line. The YouTube link goes here, next to the name — not in Copy instructions. That is how it lands on that card.",
  constraints: "Injuries or constraints",
  constraintsPh: "Sensitive shoulder, no axial load, avoid lumbar flexion…",
  notes: "Copy instructions",
  notesPh:
    "Short copy for an adult. Explain biomechanics and the benefit for their goal. Concrete mistakes, not generic ones. Do not invent duration.",
  notesHelp:
    "Do not paste videos here. Tell the AI how each card should speak: tone, what to explain, who it is for.",
  fichaGuide1: "List. One exercise per line, with sets if you have them.",
  fichaGuide2:
    "Video. Paste YouTube at the end of that exercise’s line. Example: Single-Leg RDL  https://youtu.be/…",
  fichaGuide3:
    "Copy. In Copy instructions ask for tone and content: simple, biomechanics, mistakes, running-specific benefit…",
  voiceSimple: "Simple for adults",
  voiceSimpleText:
    "Short copy, no jargon, for an adult who is not a coach. Same precision.",
  voiceBio: "More biomechanics",
  voiceBioText:
    "In purpose and steps, explain which muscle works, why this variation, and the exact equipment.",
  voiceBenefit: "Benefit for the goal",
  voiceBenefitText:
    "Each benefit must tie the exercise to the athlete’s goal, not a generic line.",
  freeBrief: "Free brief",
  freeBriefPh:
    "Paste the brief. Videos: on the same line as the exercise. At the end, say how to write (simple, biomechanics, mistakes, benefit).",
  useExample: "Use example",
  generate: "Generate session",
  generating: "Generating…",
  hintCoach: "Enter your coach name to enable Generate.",
  hintBrief:
    "Fill athlete, goal, and at least one block — or paste a free brief.",
  statusReady: "Ready to generate",
  statusText: "Writing biomechanics copy…",
  statusOpen: "Copy ready. Opening the session; sketches continue in the background.",
  statusBocetos: "Generating ARMATUS sketches…",
  statusBocetosFail: "sketch(es) pending: retry on each exercise.",
  statusPublish: "Publishing shareable link…",
  statusDone: "Session ready",
  statusError: "Error — you can generate again",
  errorCoach: "Enter the coach name before generating.",
  errorCredits:
    "OpenAI credits ran out. Add billing at platform.openai.com → Billing, then generate again.",
  errorQuota:
    "Browser storage was full. We freed it: generate the session again.",
  errorTimeout: "If the brief is very long, shorten it and try again.",
  readyForm: "Card ready",

  routineFor: "Session for",
  leadClara:
    "Clear session: dosing, how to do it, mistakes to avoid, and sketches — easy to read on screen or in the PDF.",
  leadStudio:
    "Biomechanics protocol with dosing, technique, common mistakes, and ARMATUS sketches — ready to send to the athlete.",
  startRoutine: "Start session",
  pdfBusy: "Building PDF…",
  pdfClara: "Download light PDF",
  pdfStudio: "Download PDF",
  share: "Share",
  publishing: "Publishing…",
  shareLabel: "Link to this session",
  copyLink: "Copy link",
  shareHint:
    "Copy works now. Share uploads sketches for another browser or the athlete. If you see a Blob token error, BLOB_READ_WRITE_TOKEN is missing on Vercel.",
  copyOk:
    "Link copied. It only works in another browser after you press Share.",
  blocks: "Blocks",
  durationChip: "Duration",
  frequencyChip: "Frequency",
  levelChip: "Level",
  close: "Close",
  editHint: "Edit mode: adjust copy, order, and sketches.",
  claraHint:
    "Light appearance: white and orange, comfortable type. The PDF uses the same mode.",
  studioHint:
    "Dark appearance: black and orange. Switch to Light at the top right.",
  edit: "Edit",
  exitEdit: "Exit edit",
  askChanges: "Request changes",
  hideChanges: "Hide changes",
  save: "Save",
  newRoutine: "New session",
  cleanView: "Clean view",
  exercisesNav: "Exercises",
  dupFail: "Could not duplicate the session in this browser.",
  hideDraft: "There is an unapplied request. Hide anyway?",
  blobFail: "Could not publish. Check that Blob has a read-write token.",
  shareFail: "Could not share the session.",
  shareReady: "Ready. Link ready to send:\n{url}",
  shareText: "Session for {name}",
  footerFor: "for",
  pdfFail: "Could not build the PDF.",
  regenTextFail: "Could not regenerate copy",
  regenImageFail: "Could not regenerate sketch",

  reviseTitle: "Request changes",
  reviseLead:
    "Describe the adjustment. Variations = one substitute per exercise (instead of X, do Y), not extra exercises. If you ask for a note, a box appears on the card.",
  revisePh: `Examples:
• Drop intensity to beginner and reduce sets
• Swap Single-Leg RDL for a single-leg bridge
• Add variations: instead of each exercise, a substitute
• Add a note explaining hip position
• Regenerate warm-up sketches
• Make the copy simpler for adults`,
  apply: "Apply changes",
  applying: "Applying…",
  reviseReady: "Ready to revise",
  whatChanged: "What changed",
  shortcutBeginner: "Drop to beginner",
  shortcutAdult: "Copy for adults",
  shortcutWarmup: "Warm-up sketches",
  shortcutVariations: "Variations (subs)",
  shortcutNote: "Extra note",
  shortcutBeginnerPrompt:
    "Drop the whole session to beginner: fewer sets, lower RPE, longer rest. Keep the exercises.",
  shortcutAdultPrompt:
    "Shorten and simplify the copy so an adult can read it without fatigue: less jargon, shorter sentences, same biomechanics precision.",
  shortcutWarmupPrompt:
    "Regenerate only the warm-up sketches. Do not change the copy or the main block.",
  shortcutVariationsPrompt:
    "Add SUBSTITUTION variations, not extra exercises. Keep the same exercises and ids. On EACH one fill variation with 1–2 sentences: “Instead of [this], you can do [same-pattern alternative] — when to use it”. Do not change doses or sketches.",
  shortcutNotePrompt:
    "Add a NOTE BOX (field note) on each exercise with a clear extra explanation for the athlete (what to feel, what to avoid). Do not lengthen the intro. Do not add exercises. Do not regenerate sketches.",
  miniVariation: "Substitute (instead of)",
  miniVariationPh: "e.g. band instead of dumbbell",
  miniNote: "Extra explanation",
  miniNotePh: "e.g. why not to let the knee drift forward",
  variationLabel: "Instead you can",
  noteLabel: "Note",

  up: "Up",
  down: "Down",
  regenText: "Regenerate copy",
  regenTextBusy: "Rewriting…",
  regenImage: "Regenerate sketch",
  regenImageBusy: "Sketch…",
  remove: "Remove",
  doseLabel: "Recommended dose",
  sketchPending: "Sketch pending",
  sketchRetry: "Retry sketch",
  sketchBusy: "Generating sketch…",
  sketchLabel: "Sketch",
  sketchProgress: "Generating sketch {done}/{total}…",
  badgeAria: "Block or badge",
  nameEnPh: "English name (optional)",
  setsRepsAria: "Sets and reps",
  rpePh: "RPE (optional)",
  restPh: "Rest (optional)",
  restAria: "Rest",
  sketchCaptionPh: "Sketch caption",
  musclesAria: "Muscles, separated by commas",
  mistakePh: "Mistake {n}",
  removeMistakeAria: "Remove mistake",
  supportAria: "Support links",
  supportPh: "One URL per line. Optional: Label | https://youtube.com/...",
  watchYoutube: "Watch on YouTube",
  apiNeedPrompt: "The prompt is required.",
  apiNeedCoach: "The coach name is required.",
  apiNeedExercise: "The exercise name is required.",
  apiNeedRegenText: "The exercise or routine context is missing.",
  apiNeedRoutine: "The current session is missing.",
  apiNeedChange: "Write what you want to change.",
  apiNeedImage: "The session, exercise, or image is missing.",
  apiBadRoutine: "The session is invalid.",
  apiMissingRoutine: "Session not found on the server.",
  apiGenerateFail: "Could not generate the session.",
  apiReviseFail: "Could not apply the changes.",
  apiRegenTextFail: "Could not regenerate the copy.",
  apiRegenImageFail: "Could not regenerate the sketch.",
  apiPublishFail: "Could not publish the session.",
  apiUploadFail: "Could not upload the image.",
  apiLoadFail: "Could not load the session.",
  apiBlobMissing:
    "BLOB_READ_WRITE_TOKEN is missing. In Vercel Blob, enable “Add a read-write token”.",
  apiBadImage: "Invalid image.",
  apiLocalImages: "Some images are still local. Try Share again.",
  apiNoRoutineText: "The model returned no session copy.",
  apiNoRevised: "The model returned no revised session.",
  apiNoRevisedExercises: "The revision returned no exercises.",
  apiNoBoceto:
    "No library sketch, and OPENAI_API_KEY / FAL_KEY is missing (or generation failed).",
  apiFalEmpty: "fal.ai returned no image.",
  apiNeedOpenAi:
    "The OpenAI key is missing on the server. Add it and try again.",
  apiNeedImageKey:
    "Could not draw the sketch. Check the image key and try again.",
  generateFail: "Could not generate the session",
  unknownError: "Unknown error",
  reviseApplying: "Applying changes…",
  reviseApplyingText: "Applying copy changes…",
  reviseClaraOnly:
    "Done: light appearance is on (white and orange). The PDF uses the same mode.",
  reviseDone: "Changes applied",
  reviseDoneClara: "Changes applied. Light version is on.",
  revisePending:
    "Changes applied. {count} sketch(es) pending — tap Retry sketch on the exercise.",
  reviseFail: "Could not apply the changes",
  publishUploading: "Uploading sketch {done}/{total}…",
  publishBusy: "Publishing session…",
  fetchBadJson: "The server replied without valid JSON.",
  fetchTimeout:
    "The request took more than 2 minutes. Check the connection and try again.",
  purpose: "Purpose and focus",
  muscles: "Muscular focus",
  howTo: "How to perform it",
  mistakes: "Common mistakes",
  benefit: "Benefit",
  support: "Further support",
  supportEmpty: "No support links.",
  addMistake: "Add mistake",
  removeMistake: "Remove",

  errTitle: "Something failed",
  errBody:
    "The session on screen was not lost if it was already saved. Try again or reopen the studio.",
  retry: "Try again",
  home: "Home",
  notFound: "Page not found",
  notFoundBody:
    "That route does not exist in Coach Studio. Go home or create a session.",
  loadingRoutine: "Loading session…",
  missingTitle: "Session not found",
  missingBody:
    "This link is not published yet, or the session only existed in the coach’s browser. Ask them to open it and press Share.",
  draftSaved: "Card saved in this browser",
  clearDraft: "Clear card",
  doseSheet: "Dose sheet",
  copyDose: "Copy dose",
  whatsapp: "WhatsApp",
  doseCopied: "Dose copied. Paste it into WhatsApp or a note.",
  athleteLink: "Reading link (athlete)",
  copyAthlete: "Copy reading link",
  athleteHint:
    "That link opens the session without coach controls: the adult reads and downloads the PDF.",
  athleteBanner: "Reading view. The athlete does not see editing or change requests.",
  openCoachView: "Open coach view",
  undoChange: "Undo last request",
  undoNone: "There is no recent request to undo.",
  undoOk: "The previous version was restored.",
  searchRecent: "Search athlete, goal, or keyword",
  noRecentMatch: "No session matches that search.",
  pdfDose: "Dose",
  pdfContents: "Contents",
  pdfToc: "Block index",
  pdfSketch: "Sketch",
  pdfReady: "Protocol ready to train",
  pdfIndex: "Index",
  pdfIndexNext: "the index is on the next page",
  pdfStrength: "Strength protocol",
  pdfClaraMark: "light version",
};

export const COPY = { es, en } as const;

export type CopyKey = keyof typeof es;

export function tx(locale: Locale, key: CopyKey): string {
  return COPY[locale][key];
}

export function txFill(
  locale: Locale,
  key: CopyKey,
  vars: Record<string, string | number>,
): string {
  return tx(locale, key).replace(/\{(\w+)\}/g, (_, name: string) =>
    String(vars[name] ?? ""),
  );
}

export function apiLocale(value: unknown): Locale {
  return value === "en" ? "en" : "es";
}
