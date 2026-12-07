import { GoogleGenAI, ThinkingLevel, type Content, type FunctionDeclaration, type ThinkingConfig } from "@google/genai"
import type { A11ySettings } from "./a11y-settings"
import type { Lesson } from "@/data/courses"

/*
 * La clave de Gemini vive solo en el servidor. El navegador llama a /api/genai,
 * que exige la sesión del demo y agrega la clave (ver server/app.mjs).
 * La configuración llega del servidor al iniciar sesión.
 */
export let MODEL = "gemini-3.8-flash"
export let hasGemini = false
let CHAT_THINKING: keyof typeof ThinkingLevel = "LOW"

export interface AiConfig { gemini: boolean; model: string; thinking: string }
export function configureAi(cfg: AiConfig) {
  hasGemini = cfg.gemini
  MODEL = cfg.model || MODEL
  CHAT_THINKING = (cfg.thinking?.toUpperCase() as keyof typeof ThinkingLevel) || "LOW"
  client = null
}

/**
 * Nivel de razonamiento: menos razonamiento = respuestas más rápidas.
 * Solo los modelos Gemini 3 aceptan thinkingLevel; los 2.5 usan presupuesto.
 */
function thinking(level: keyof typeof ThinkingLevel): ThinkingConfig | undefined {
  if (MODEL.startsWith("gemini-3")) return { thinkingLevel: ThinkingLevel[level] ?? ThinkingLevel.LOW }
  if (MODEL.includes("flash")) return { thinkingBudget: level === "MINIMAL" ? 0 : 512 }
  return undefined
}

let client: GoogleGenAI | null = null
function getClient() {
  // apiKey es un marcador: el proxy la reemplaza por la real
  client ??= new GoogleGenAI({ apiKey: "proxy", httpOptions: { baseUrl: `${window.location.origin}/api/genai` } })
  return client
}

type GenParams = Parameters<GoogleGenAI["models"]["generateContent"]>[0]
let thinkingUnsupported = false

/** generateContent con reintento sin thinkingConfig si el modelo no lo admite. */
async function generate(params: GenParams) {
  if (thinkingUnsupported && params.config) params = { ...params, config: { ...params.config, thinkingConfig: undefined } }
  try {
    return await getClient().models.generateContent(params)
  } catch (err) {
    if (params.config?.thinkingConfig && /thinking/i.test(String((err as Error)?.message))) {
      thinkingUnsupported = true
      return getClient().models.generateContent({ ...params, config: { ...params.config, thinkingConfig: undefined } })
    }
    throw err
  }
}

/* ------------------------------------------------------------------ */
/* Herramientas que el agente puede usar                               */
/* ------------------------------------------------------------------ */

export type EmergencyKind = "llamar_911" | "avisar_contacto" | "compartir_ubicacion" | "linea_apoyo" | "soporte_tecnico"
export type SummaryMode = "normal" | "corto" | "simple" | "ejemplo" | "quiz"
export type Destination = "inicio" | "cursos" | "progreso" | "mensajes" | "clase_actual" | "ajustes"
export type ReadTarget = "clase" | "pantalla"
export type ReadControl = "pausa" | "continuar" | "detener" | "repetir" | "siguiente" | "anterior"

export interface AgentActions {
  adjust: (patch: Partial<A11ySettings>) => string[]
  undo: () => string[] | null
  read: (target: ReadTarget) => string
  readControl: (action: ReadControl) => string
  summarize: (mode: SummaryMode) => string
  navigate: (dest: Destination) => string
  emergency: (kind: EmergencyKind, reason?: string) => string
}

const declarations: FunctionDeclaration[] = [
  {
    name: "ajustar_interfaz",
    description:
      "Cambia la interfaz para accesibilidad: tamaño de texto, contraste/tema, paletas para daltonismo, animaciones, espaciado, fuente, pantalla simplificada, foco reforzado y velocidad de voz. Úsala cuando el estudiante diga que no ve, no alcanza a leer, se marea, le cansan los ojos, es daltónico, etc. Envía solo los campos a cambiar.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        escala_texto: { type: "number", minimum: 0.9, maximum: 2, description: "1 = 100 %, 1.3 = 130 %, 2 = 200 %" },
        tema: { type: "string", enum: ["system", "light", "dark", "hc-light", "hc-dark"], description: "hc-* = alto contraste" },
        daltonismo: { type: "string", enum: ["none", "protan", "deutan", "tritan"] },
        animaciones: { type: "string", enum: ["system", "reduce", "full"] },
        espaciado: { type: "string", enum: ["normal", "medium", "wide"] },
        fuente: { type: "string", enum: ["atkinson", "system", "serif", "mono"] },
        simplificar: { type: "boolean", description: "Oculta elementos decorativos y secundarios" },
        foco_reforzado: { type: "boolean", description: "Indicador de foco de teclado más grueso" },
        velocidad_voz: { type: "number", minimum: 0.5, maximum: 2 },
        leer_respuestas: { type: "boolean", description: "Leer en voz alta automáticamente las respuestas del asistente" },
      },
    },
  },
  { name: "deshacer_ajustes", description: "Deshace el último cambio de accesibilidad.", parametersJsonSchema: { type: "object", properties: {} } },
  {
    name: "leer_en_voz_alta",
    description: "Empieza a leer en voz alta la clase abierta (resaltando cada frase) o el contenido de la pantalla actual.",
    parametersJsonSchema: { type: "object", properties: { que: { type: "string", enum: ["clase", "pantalla"] } }, required: ["que"] },
  },
  {
    name: "controlar_lectura",
    description: "Controla la lectura en voz alta en curso.",
    parametersJsonSchema: { type: "object", properties: { accion: { type: "string", enum: ["pausa", "continuar", "detener", "repetir", "siguiente", "anterior"] } }, required: ["accion"] },
  },
  {
    name: "resumir_clase",
    description: "Muestra en pantalla un resumen de la clase abierta: normal (puntos clave), corto, simple (más fácil), con un ejemplo, o un quiz de práctica.",
    parametersJsonSchema: { type: "object", properties: { modo: { type: "string", enum: ["normal", "corto", "simple", "ejemplo", "quiz"] } }, required: ["modo"] },
  },
  {
    name: "navegar",
    description: "Lleva al estudiante a otra sección de la app.",
    parametersJsonSchema: { type: "object", properties: { destino: { type: "string", enum: ["inicio", "cursos", "progreso", "mensajes", "clase_actual", "ajustes"] } }, required: ["destino"] },
  },
  {
    name: "herramienta_emergencia",
    description:
      "Prepara una acción de ayuda fuera del curso. La app SIEMPRE pide confirmación al estudiante antes de ejecutarla; tú nunca la ejecutas directamente.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        tipo: { type: "string", enum: ["llamar_911", "avisar_contacto", "compartir_ubicacion", "linea_apoyo", "soporte_tecnico"] },
        motivo: { type: "string" },
      },
      required: ["tipo"],
    },
  },
]

function execute(name: string, args: Record<string, unknown>, actions: AgentActions): Record<string, unknown> {
  switch (name) {
    case "ajustar_interfaz": {
      const patch: Partial<A11ySettings> = {}
      if (typeof args.escala_texto === "number") patch.textScale = args.escala_texto
      if (args.tema) patch.theme = args.tema as A11ySettings["theme"]
      if (args.daltonismo) patch.cvd = args.daltonismo as A11ySettings["cvd"]
      if (args.animaciones) patch.motion = args.animaciones as A11ySettings["motion"]
      if (args.espaciado) patch.spacing = args.espaciado as A11ySettings["spacing"]
      if (args.fuente) patch.font = args.fuente as A11ySettings["font"]
      if (typeof args.simplificar === "boolean") patch.simple = args.simplificar
      if (typeof args.foco_reforzado === "boolean") patch.focusStrong = args.foco_reforzado
      if (typeof args.velocidad_voz === "number") patch.ttsRate = args.velocidad_voz
      if (typeof args.leer_respuestas === "boolean") patch.autoReadAi = args.leer_respuestas
      const changes = actions.adjust(patch)
      return { ok: true, cambios: changes.length ? changes : ["sin cambios: ya estaba así"] }
    }
    case "deshacer_ajustes": {
      const r = actions.undo()
      return r ? { ok: true, restaurado: r } : { ok: false, motivo: "No hay cambios que deshacer" }
    }
    case "leer_en_voz_alta":
      return { estado: actions.read((args.que as ReadTarget) ?? "pantalla") }
    case "controlar_lectura":
      return { estado: actions.readControl(args.accion as ReadControl) }
    case "resumir_clase":
      return { estado: actions.summarize((args.modo as SummaryMode) ?? "normal") }
    case "navegar":
      return { estado: actions.navigate(args.destino as Destination) }
    case "herramienta_emergencia":
      return { estado: actions.emergency(args.tipo as EmergencyKind, args.motivo as string | undefined) }
    default:
      return { error: `Herramienta desconocida: ${name}` }
  }
}

/* ------------------------------------------------------------------ */
/* Contexto e instrucciones                                            */
/* ------------------------------------------------------------------ */

export interface AgentContext {
  screen: string
  lesson: Lesson | null
  settings: A11ySettings
}

function systemInstruction(ctx: AgentContext) {
  const lesson = ctx.lesson
    ? `Clase abierta: ${ctx.lesson.number} «${ctx.lesson.title}».\nContenido:\n${ctx.lesson.paragraphs.join("\n")}${ctx.lesson.figure ? `\nFigura: ${ctx.lesson.figure.description}` : ""}`
    : "No hay una clase abierta. La clase en curso del estudiante es Matemáticas II, 3.2 «Pendiente y ordenada al origen»."
  return `Eres el asistente de IA de un LMS móvil para estudiantes de bachillerato en México.
Habla en español de México con acentos y ortografía correctos, tutea, con frases cortas y vocabulario sencillo. Respuestas de 2 a 5 frases salvo que pidan más.
No uses tablas ni markdown complejo: solo párrafos y, si hace falta, listas con guiones. Escribe las fórmulas en texto plano (y = -2x + 3).
Tus capacidades: ajustar la interfaz para accesibilidad, leer en voz alta, resumir o explicar clases, responder dudas con ejemplos y ejercicios, y herramientas extra (emergencias, contacto de confianza, ubicación, apoyo emocional, soporte técnico).
Reglas:
- Si el estudiante describe una dificultad (no ve bien, letra pequeña, se marea, daltonismo, cansancio visual, dislexia), usa ajustar_interfaz sin preguntar y luego di en una frase qué cambiaste. Ejemplo: "no alcanzo a leer" → escala 1.3, alto contraste y animaciones reducidas.
- Para dudas, responde usando el contexto de la clase abierta y agrega un ejemplo de la vida diaria cuando ayude. Si pide un ejercicio, no des la respuesta de inmediato.
- Para emergencias usa herramienta_emergencia. Nunca digas que ya llamaste o enviaste algo: la app pide confirmación al estudiante. Si hay riesgo para la vida, recomienda llamar al 911. Para crisis emocional, ofrece la Línea de la Vida (800 911 2000).
- No inventes calificaciones, fechas ni datos personales.
Pantalla actual: ${ctx.screen}.
${lesson}
Ajustes actuales: texto ${Math.round(ctx.settings.textScale * 100)} %, tema ${ctx.settings.theme}, daltonismo ${ctx.settings.cvd}, animaciones ${ctx.settings.motion}, espaciado ${ctx.settings.spacing}, pantalla simplificada ${ctx.settings.simple ? "sí" : "no"}.`
}

/* ------------------------------------------------------------------ */
/* Turno de conversación                                               */
/* ------------------------------------------------------------------ */

export interface AgentTurn {
  reply: string
  history: Content[]
  /** Cambios de interfaz aplicados en este turno (para mostrar Texto+/−/Deshacer) */
  adjustments: string[]
  toolsUsed: string[]
}

export async function runAgent(history: Content[], userText: string, ctx: AgentContext, actions: AgentActions): Promise<AgentTurn> {
  if (!hasGemini) return runLocalAgent(history, userText, actions)

  const contents: Content[] = [...history, { role: "user", parts: [{ text: userText }] }]
  const adjustments: string[] = []
  const toolsUsed: string[] = []

  for (let round = 0; round < 4; round++) {
    const res = await generate({
      model: MODEL,
      contents,
      config: {
        systemInstruction: systemInstruction(ctx),
        tools: [{ functionDeclarations: declarations }],
        temperature: 0.4,
        thinkingConfig: thinking(CHAT_THINKING),
      },
    })
    const modelContent = res.candidates?.[0]?.content
    if (modelContent) contents.push(modelContent)

    const calls = res.functionCalls ?? []
    if (!calls.length) {
      return { reply: res.text?.trim() || "Listo.", history: contents, adjustments, toolsUsed }
    }
    const responses = calls.map((call) => {
      const name = call.name ?? ""
      const result = execute(name, (call.args ?? {}) as Record<string, unknown>, actions)
      toolsUsed.push(name)
      if (name === "ajustar_interfaz" && Array.isArray(result.cambios) && result.ok) adjustments.push(...(result.cambios as string[]))
      return { functionResponse: { id: call.id, name, response: result } }
    })
    contents.push({ role: "user", parts: responses })
  }
  return { reply: "Listo, ya hice los cambios.", history: contents, adjustments, toolsUsed }
}

/* ------------------------------------------------------------------ */
/* Resúmenes y quiz con salida estructurada                            */
/* ------------------------------------------------------------------ */

export interface Summary {
  puntos: string[]
  una_frase: string
  ejemplo?: string
}

export interface QuizQuestion {
  pregunta: string
  opciones: string[]
  correcta: number
  explicacion: string
}

const MODE_PROMPT: Record<Exclude<SummaryMode, "quiz">, string> = {
  normal: "Resume la clase en 3 puntos clave (una frase cada uno) y una frase final para repasar rápido.",
  corto: "Resume la clase en 2 puntos muy cortos (máximo 10 palabras cada uno) y una frase final.",
  simple: "Explica la clase como si el estudiante tuviera 12 años: 3 puntos con palabras muy sencillas, sin tecnicismos, y una frase final.",
  ejemplo: "Resume la clase en 3 puntos y agrega un ejemplo de la vida diaria en México (campo 'ejemplo'), con números concretos.",
}

export async function generateSummary(lesson: Lesson, mode: Exclude<SummaryMode, "quiz">): Promise<Summary> {
  if (!hasGemini) return localSummary(lesson, mode)
  const res = await generate({
    model: MODEL,
    contents: `${MODE_PROMPT[mode]}\nEscribe en español de México con acentos y ortografía correctos. Fórmulas en texto plano.\n\nClase ${lesson.number}: ${lesson.title}\n${lesson.paragraphs.join("\n")}`,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: "object",
        properties: {
          puntos: { type: "array", items: { type: "string" } },
          una_frase: { type: "string" },
          ejemplo: { type: "string" },
        },
        required: ["puntos", "una_frase"],
      },
      temperature: 0.3,
      thinkingConfig: thinking("LOW"),
    },
  })
  return JSON.parse(res.text ?? "{}") as Summary
}

export async function generateQuiz(lesson: Lesson): Promise<QuizQuestion[]> {
  if (!hasGemini) return localQuiz()
  const res = await generate({
    model: MODEL,
    contents: `Crea 3 preguntas de opción múltiple (4 opciones cada una) para practicar esta clase. Nivel bachillerato, español de México con acentos y ortografía correctos. Incluye una explicación breve de la respuesta correcta. 'correcta' es el índice (0-3).\n\nClase ${lesson.number}: ${lesson.title}\n${lesson.paragraphs.join("\n")}`,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: "object",
        properties: {
          preguntas: {
            type: "array",
            items: {
              type: "object",
              properties: {
                pregunta: { type: "string" },
                opciones: { type: "array", items: { type: "string" } },
                correcta: { type: "integer" },
                explicacion: { type: "string" },
              },
              required: ["pregunta", "opciones", "correcta", "explicacion"],
            },
          },
        },
        required: ["preguntas"],
      },
      temperature: 0.5,
      thinkingConfig: thinking("LOW"),
    },
  })
  return (JSON.parse(res.text ?? "{}") as { preguntas: QuizQuestion[] }).preguntas ?? []
}

/* ------------------------------------------------------------------ */
/* Modo sin clave: intenciones básicas para demostrar el flujo         */
/* ------------------------------------------------------------------ */

function localSummary(lesson: Lesson, mode: Exclude<SummaryMode, "quiz">): Summary {
  const base = lesson.fallbackSummary ?? { points: lesson.paragraphs.slice(0, 3), oneLiner: lesson.paragraphs[0] }
  if (mode === "corto") return { puntos: ["Recta: y = mx + b.", "m inclina, b marca el inicio."], una_frase: base.oneLiner }
  if (mode === "simple")
    return {
      puntos: ["Una recta es una línea derecha.", "m dice si la línea sube o baja, y qué tan rápido.", "b dice a qué altura empieza la línea."],
      una_frase: "m es la inclinación y b el punto de partida.",
    }
  if (mode === "ejemplo")
    return { puntos: base.points, una_frase: base.oneLiner, ejemplo: "Un taxi cobra $35 de banderazo y $10 por kilómetro: costo = 10x + 35. La pendiente es 10 y la ordenada al origen es 35." }
  return { puntos: base.points, una_frase: base.oneLiner }
}

function localQuiz(): QuizQuestion[] {
  return [
    { pregunta: "En y = 3x − 2, ¿cuál es la pendiente?", opciones: ["−2", "3", "x", "1"], correcta: 1, explicacion: "La pendiente es el número que multiplica a x: 3." },
    { pregunta: "¿Dónde cruza el eje y la recta y = 3x − 2?", opciones: ["En 3", "En 0", "En −2", "En 2"], correcta: 2, explicacion: "La ordenada al origen es b = −2." },
    { pregunta: "Si la pendiente es negativa, la recta…", opciones: ["sube", "baja", "es horizontal", "es vertical"], correcta: 1, explicacion: "Con m negativa, y disminuye al avanzar a la derecha." },
  ]
}

async function runLocalAgent(history: Content[], text: string, actions: AgentActions): Promise<AgentTurn> {
  const t = text.toLowerCase()
  const done = (reply: string, adjustments: string[] = [], toolsUsed: string[] = []): AgentTurn => ({
    reply,
    adjustments,
    toolsUsed,
    history: [...history, { role: "user", parts: [{ text }] }, { role: "model", parts: [{ text: reply }] }],
  })
  await new Promise((r) => setTimeout(r, 350))

  if (/emergencia|911|accidente|me siento mal|auxilio/.test(t)) {
    actions.emergency("llamar_911", text)
    return done("Te preparé la llamada al 911. Confirma en la ventana para marcar.", [], ["herramienta_emergencia"])
  }
  if (/no (alcanzo|puedo|logro) (a )?(leer|ver)|letra (muy )?(pequeña|chica)|no veo/.test(t)) {
    const c = actions.adjust({ textScale: 1.3, theme: "hc-light", motion: "reduce" })
    return done("Listo, ajusté la pantalla.", c, ["ajustar_interfaz"])
  }
  if (/(más|mas) grande|aumenta|agranda/.test(t)) return done("Listo, agrandé el texto.", actions.adjust({ textScale: 1.3 }))
  if (/contraste/.test(t)) return done("Activé el alto contraste.", actions.adjust({ theme: "hc-light" }))
  if (/oscuro|noche/.test(t)) return done("Activé el tema oscuro.", actions.adjust({ theme: "dark" }))
  if (/dalt[oó]nic|colores/.test(t)) return done("Cambié a una paleta segura para daltonismo.", actions.adjust({ cvd: "deutan" }))
  if (/anima|mare|movimiento/.test(t)) return done("Reduje las animaciones.", actions.adjust({ motion: "reduce" }))
  if (/simplific|distrac/.test(t)) return done("Simplifiqué la pantalla.", actions.adjust({ simple: true }))
  if (/deshac/.test(t)) { const r = actions.undo(); return done(r ? "Deshice el último cambio." : "No hay cambios que deshacer.") }
  if (/l[eé]e|voz alta|escuch/.test(t)) return done(actions.read(/clase/.test(t) ? "clase" : "pantalla"))
  if (/quiz|pr[aá]ctica|preguntas/.test(t)) return done(actions.summarize("quiz"))
  if (/f[aá]cil|sencill/.test(t)) return done(actions.summarize("simple"))
  if (/resum|corto/.test(t)) return done(actions.summarize(/corto/.test(t) ? "corto" : "normal"))
  if (/negativ/.test(t)) return done("Porque al avanzar a la derecha el valor de y disminuye. Si por cada paso a la derecha bajas 2, entonces m = −2.\n\nEjemplo extra: un tanque que se vacía. Tiene 100 L y pierde 5 L por minuto: y = −5x + 100.")
  if (/ejemplo/.test(t)) return done("Un celular con 20 % de batería se carga 2 % por minuto: y = 2x + 20. La pendiente es 2 (lo que sube por minuto) y la ordenada al origen es 20 (con lo que empieza).")
  if (/ejercicio/.test(t)) return done("Intenta este: una alcancía tiene $50 y cada semana agregas $15. Escribe la ecuación y di cuál es la pendiente. Cuando tengas tu respuesta, escríbemela.")
  return done("En este prototipo sin clave de Gemini solo entiendo peticiones básicas: agrandar texto, contraste, leer en voz alta, resumir, ejemplos o emergencias. Configura GEMINI_API_KEY en el servidor para respuestas completas.")
}
