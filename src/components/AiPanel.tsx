import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Loader2, Mic, Minus, Plus, Send, Sparkles, Undo2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { A11yControls } from "@/components/A11yControls"
import { EmergencyTools, TOOLS } from "@/components/Emergency"
import { CURRENT, courses, findLesson, lessonSegments } from "@/data/courses"
import { useA11y } from "@/lib/a11y-settings"
import { hasGemini, runAgent, type AgentActions, type Destination, type EmergencyKind } from "@/lib/agent"
import { useAnnounce } from "@/lib/announcer"
import { useAppState, type ChatMessage } from "@/lib/app-state"
import { segmentsFromElement, useReader } from "@/lib/reader"
import { createRecognizer, sttSupported } from "@/lib/speech"
import { cn } from "@/lib/utils"

const SUGGESTIONS = [
  "No alcanzo a leer bien el texto",
  "Léeme esta clase en voz alta",
  "Explícame esta clase más fácil",
  "Dame otro ejemplo de pendiente",
  "¿Por qué la pendiente es negativa cuando la recta baja?",
]

const FOLLOW_UPS = ["Otro ejemplo", "Ejercicio similar", "Explícalo más fácil"]

const ROUTES: Record<Destination, string> = {
  inicio: "/",
  cursos: "/cursos",
  progreso: "/progreso",
  mensajes: "/mensajes",
  ajustes: "/ajustes",
  clase_actual: `/cursos/${CURRENT.courseId}/clase/${CURRENT.lessonId}`,
}

function screenName(path: string) {
  if (path.includes("/clase/")) return "Clase"
  return ({ "/": "Inicio", "/cursos": "Cursos", "/progreso": "Progreso", "/mensajes": "Mensajes", "/ajustes": "Ajustes de accesibilidad" } as Record<string, string>)[path] ?? path
}

/** Acciones reales de la app que el agente puede invocar. */
function useAgentActions(closePanel: () => void, emergencies: { current: EmergencyKind[] }): AgentActions {
  const { update, undo } = useA11y()
  const reader = useReader()
  const navigate = useNavigate()
  const location = useLocation()
  const app = useAppState()

  return {
    adjust: update,
    undo,
    read: (target) => {
      if (target === "clase") {
        const found = app.lesson ? { lesson: app.lesson } : findLesson(CURRENT.courseId, CURRENT.lessonId)
        if (!found) return "No hay clase disponible."
        if (!location.pathname.includes("/clase/")) navigate(ROUTES.clase_actual)
        reader.start(lessonSegments(found.lesson), `Clase ${found.lesson.number}`)
        closePanel()
        return `Leyendo la clase ${found.lesson.number} en voz alta, resaltando cada frase.`
      }
      closePanel()
      window.setTimeout(() => reader.start(segmentsFromElement(document.getElementById("contenido")), screenName(location.pathname)), 300)
      return "Leyendo la pantalla actual en voz alta."
    },
    readControl: (a) => {
      const map = { pausa: reader.pause, continuar: reader.resume, detener: reader.stop, repetir: reader.repeat, siguiente: reader.next, anterior: reader.prev }
      map[a]()
      return `Lectura: ${a}.`
    },
    summarize: (mode) => {
      if (!location.pathname.includes("/clase/")) navigate(ROUTES.clase_actual)
      app.requestSummary(mode)
      closePanel()
      return mode === "quiz" ? "Abrí un quiz de práctica en la clase." : "Mostré el resumen en la clase."
    },
    navigate: (dest) => {
      navigate(ROUTES[dest] ?? "/")
      closePanel()
      return `Abrí ${dest.replace("_", " ")}.`
    },
    emergency: (kind, reason) => {
      // No se cierra el panel: el consejo del asistente queda visible al confirmar o cancelar
      app.requestEmergency(kind, reason)
      emergencies.current.push(kind)
      return "Se mostró la ventana de confirmación al estudiante. Aún no se ejecutó nada."
    },
  }
}

function MessageBubble({ m, onUndo, onText, onEmergency }: { m: ChatMessage; onUndo: () => void; onText: (d: number) => void; onEmergency: (k: EmergencyKind) => void }) {
  const isUser = m.role === "user"
  return (
    <li className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div
        className={
          isUser
            ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-primary-foreground"
            : `max-w-[92%] rounded-2xl rounded-bl-sm border-2 px-4 py-3 ${m.error ? "border-destructive" : "border-border bg-card"}`
        }
      >
        <p className="sr-only">{isUser ? "Tú dijiste:" : "El asistente dijo:"}</p>
        {m.text.split(/\n+/).map((line, i) =>
          line.startsWith("- ") ? (
            <p key={i} className="pl-4 -indent-3">• {line.slice(2)}</p>
          ) : (
            <p key={i} className={i ? "mt-2" : ""}>{line}</p>
          ),
        )}
        {!!m.adjustments?.length && (
          <div className="mt-3 space-y-2 border-t pt-3">
            <p className="text-sm text-muted-foreground">{m.adjustments.join(", ")}.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onText(0.1)} aria-label="Aumentar texto"><Plus aria-hidden="true" />Texto</Button>
              <Button size="sm" variant="outline" onClick={() => onText(-0.1)} aria-label="Reducir texto"><Minus aria-hidden="true" />Texto</Button>
              <Button size="sm" variant="secondary" onClick={onUndo}><Undo2 aria-hidden="true" />Deshacer</Button>
            </div>
          </div>
        )}
        {!!m.emergencies?.length && (
          <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
            {m.emergencies.map((k) => {
              const tool = TOOLS.find((t) => t.kind === k)
              return tool ? (
                <Button key={k} variant={tool.danger ? "destructive" : "outline"} onClick={() => onEmergency(k)} aria-haspopup="dialog">
                  <tool.icon aria-hidden="true" /> {tool.title}
                </Button>
              ) : null
            })}
          </div>
        )}
      </div>
    </li>
  )
}

function Chat({ closePanel }: { closePanel: () => void }) {
  const app = useAppState()
  const { settings, update, undo } = useA11y()
  const reader = useReader()
  const announce = useAnnounce()
  const location = useLocation()
  const emergencies = useRef<EmergencyKind[]>([])
  const actions = useAgentActions(closePanel, emergencies)
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const inputId = useId()
  const appRef = useRef(app)
  appRef.current = app
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
    // Con texto grande el que hace scroll es el panel completo
    const sheet = el?.closest<HTMLElement>("[data-slot=sheet-content]")
    if (sheet && document.documentElement.dataset.largeText === "true") sheet.scrollTop = sheet.scrollHeight
  }, [app.chat.length, busy])

  const send = useCallback(async (raw: string) => {
    const msg = raw.trim()
    if (!msg || busy) return
    setText("")
    app.addMessage({ role: "user", text: msg })
    setBusy(true)
    emergencies.current = []
    try {
      const turn = await runAgent(app.history, msg, { screen: screenName(location.pathname), lesson: app.lesson, settings }, actions)
      app.setHistory(turn.history)
      app.addMessage({ role: "assistant", text: turn.reply, adjustments: turn.adjustments, emergencies: [...emergencies.current] })
      if (settings.autoReadAi) reader.say(turn.reply)
      // Si el panel se cerró para mostrar algo (lectura, resumen, navegación), anuncia la respuesta
      else if (!appRef.current.aiOpen) announce(turn.reply)
    } catch (err) {
      console.error(err)
      const text = "No pude conectarme con el asistente. Revisa tu conexión o la clave de Gemini e intenta de nuevo."
      app.addMessage({ role: "assistant", text, error: true })
      announce(text, "assertive")
    } finally {
      setBusy(false)
    }
  }, [busy, app, location.pathname, settings, actions, reader, announce])

  const dictate = () => {
    const rec = createRecognizer()
    if (!rec) return
    setListening(true)
    announce("Escuchando. Habla ahora.")
    rec.onresult = (e) => {
      const said = e.results[0][0].transcript
      setText(said)
      announce(`Entendí: ${said}`)
    }
    rec.onerror = () => announce("No te escuché. Intenta de nuevo.", "assertive")
    rec.onend = () => setListening(false)
    rec.start()
  }

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(text) }
  const last = app.chat[app.chat.length - 1]

  return (
    <>
    <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 in-data-[large-text=true]:flex-none in-data-[large-text=true]:overflow-visible">
      {!hasGemini && (
        <p className="rounded-xl border-2 border-warning p-3 text-sm">
          <strong>Modo demostración:</strong> sin clave de Gemini el asistente solo entiende peticiones básicas.
        </p>
      )}

      {app.chat.length === 0 ? (
        <div className="space-y-3">
          <p className="text-lg">Hola, ¿en qué te ayudo? Prueba con:</p>
          <ul className="flex flex-col gap-2" aria-label="Sugerencias">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <Button variant="secondary" className="h-auto w-full justify-start py-2.5 text-left font-normal" onClick={() => void send(s)}>
                  «{s}»
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div role="log" aria-label="Conversación con el asistente" aria-live="polite">
        <ol className="flex flex-col gap-3">
          {app.chat.map((m) => (
            <MessageBubble
              key={m.id}
              m={m}
              onUndo={() => { const r = undo(); announce(r ? "Cambios deshechos." : "No hay nada que deshacer.") }}
              onEmergency={(k) => app.requestEmergency(k)}
              onText={(d) => { const c = update({ textScale: settings.textScale + d }); if (c.length) announce(`${c[0]}.`) }}
            />
          ))}
        </ol>
        </div>
      )}

      {busy && (
        <p className="flex items-center gap-2 text-muted-foreground" role="status">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> El asistente está pensando…
        </p>
      )}

      {last?.role === "assistant" && !busy && !last.error && !last.adjustments?.length && !last.emergencies?.length && (
        <div className="flex flex-wrap gap-2" aria-label="Seguir con">
          {FOLLOW_UPS.map((f) => (
            <Button key={f} size="sm" variant="outline" onClick={() => void send(f)}>{f}</Button>
          ))}
          <a
            className="inline-flex min-h-11 items-center px-2 font-semibold"
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent((app.lesson?.title ?? "pendiente de una recta") + " explicación")}`}
            target="_blank"
            rel="noreferrer"
          >
            Ver un video<span className="sr-only"> (abre en una pestaña nueva)</span>
          </a>
        </div>
      )}

    </div>
      <form onSubmit={onSubmit} className="space-y-2 border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <label htmlFor={inputId} className="font-bold">Escribe tu duda</label>
        <div className="flex items-end gap-2">
          <Textarea
            id={inputId}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text) } }}
            rows={2}
            className="min-h-12 flex-1 border-2 border-input text-base"
            aria-describedby={`${inputId}-hint`}
          />
          {sttSupported && (
            <Button type="button" variant="outline" size="icon" onClick={dictate} disabled={listening} aria-label={listening ? "Escuchando…" : "Dictar por voz"}>
              <Mic aria-hidden="true" className={listening ? "text-destructive" : ""} />
            </Button>
          )}
          <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Enviar">
            <Send aria-hidden="true" />
          </Button>
        </div>
        <p id={`${inputId}-hint`} className="text-sm text-muted-foreground">Enter envía · Mayús + Enter agrega una línea.</p>
      </form>
    </>
  )
}

export function AiPanel() {
  const app = useAppState()
  const close = useCallback(() => app.setAiOpen(false), [app])
  const lessonCtx = app.lesson ?? findLesson(CURRENT.courseId, CURRENT.lessonId)?.lesson
  const course = courses[0]
  const mobile = useA11y().layout === "mobile"

  return (
    <Sheet open={app.aiOpen} onOpenChange={app.setAiOpen}>
      {/*
        Normal: encabezado fijo y cada pestaña hace su propio scroll.
        Texto grande (≥150 %): todo el panel hace scroll y solo queda fija la barra con Cerrar,
        para que el contenido nunca se quede sin espacio y siempre se pueda salir.
      */}
      {/* Móvil: hoja inferior. Tablet y escritorio: panel lateral derecho de altura completa. */}
      <SheetContent
        side={mobile ? "bottom" : "right"}
        showCloseButton={false}
        className={cn(
          "flex flex-col gap-0 overflow-hidden p-0 in-data-[large-text=true]:overflow-y-auto",
          mobile
            ? "mx-auto max-h-[92dvh] max-w-2xl rounded-t-3xl data-[side=bottom]:h-[92dvh]"
            : "border-l-2 data-[side=right]:w-[min(30rem,100vw)] data-[side=right]:sm:max-w-none",
        )}
      >
        <div className="bg-popover px-5 pt-4 in-data-[large-text=true]:sticky in-data-[large-text=true]:top-0 in-data-[large-text=true]:z-10 in-data-[large-text=true]:border-b in-data-[large-text=true]:pb-2">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="flex min-w-0 items-center gap-2 [overflow-wrap:normal]">
              <Sparkles className="size-6 shrink-0 text-primary in-data-[large-text=true]:hidden" aria-hidden="true" /> Asistente del curso
            </SheetTitle>
            <SheetClose render={<Button variant="ghost" size="icon" className="shrink-0" aria-label="Cerrar asistente" />}>
              <X aria-hidden="true" />
            </SheetClose>
          </div>
        </div>
        <SheetDescription className="border-b px-5 pt-0.5 pb-3 in-data-[large-text=true]:pt-2">
          Contexto: {course.title} · Clase {lessonCtx?.number} · {lessonCtx?.title}
        </SheetDescription>
        <Tabs value={app.aiTab} onValueChange={(v) => app.setAiTab(String(v))} className="flex min-h-0 flex-1 flex-col gap-0 in-data-[large-text=true]:flex-none">
          <TabsList className="mx-5 mt-3 w-auto self-stretch">
            <TabsTrigger value="chat">Conversar</TabsTrigger>
            <TabsTrigger value="ajustes">Accesibilidad</TabsTrigger>
            <TabsTrigger value="herramientas">Ayuda</TabsTrigger>
          </TabsList>
          <TabsContent value="chat" className="flex min-h-0 flex-1 flex-col text-base in-data-[large-text=true]:flex-none"><Chat closePanel={close} /></TabsContent>
          <TabsContent value="ajustes" className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-base in-data-[large-text=true]:flex-none in-data-[large-text=true]:overflow-visible"><A11yControls headingLevel={3} /></TabsContent>
          <TabsContent value="herramientas" className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-base in-data-[large-text=true]:flex-none in-data-[large-text=true]:overflow-visible">
            <h3 className="mb-3 text-xl font-bold">Herramientas extra</h3>
            <EmergencyTools />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}
