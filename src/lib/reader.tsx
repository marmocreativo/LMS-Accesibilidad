import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useA11y } from "./a11y-settings"
import { useAnnounce } from "./announcer"
import { createRecognizer, pickVoice, speakable, ttsSupported, type RecognitionLike } from "./speech"

export interface Segment {
  /** id que coincide con data-seg del DOM para resaltar; vacío si no se resalta */
  id: string
  text: string
  paragraph: number
}

type Status = "idle" | "playing" | "paused"

interface ReaderCtx {
  supported: boolean
  status: Status
  title: string
  segments: Segment[]
  index: number
  currentId: string | null
  paragraphCount: number
  start: (segments: Segment[], title: string, from?: number) => void
  pause: () => void
  resume: () => void
  toggle: () => void
  stop: () => void
  next: () => void
  prev: () => void
  repeat: () => void
  /** Lee un texto suelto (p. ej. una respuesta de la IA) */
  say: (text: string) => void
  voiceControl: boolean
  toggleVoiceControl: () => void
  lastVoiceCommand: string | null
}

const ReaderContext = createContext<ReaderCtx | null>(null)

export function ReaderProvider({ children }: { children: ReactNode }) {
  const { settings, update } = useA11y()
  const announce = useAnnounce()
  const [segments, setSegments] = useState<Segment[]>([])
  const [index, setIndex] = useState(0)
  const [status, setStatus] = useState<Status>("idle")
  const [title, setTitle] = useState("")
  const [voiceControl, setVoiceControl] = useState(false)
  const [lastVoiceCommand, setLastVoiceCommand] = useState<string | null>(null)

  const token = useRef(0)
  const segRef = useRef<Segment[]>([])
  const idxRef = useRef(0)
  const statusRef = useRef<Status>("idle")
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  statusRef.current = status

  const speakAt = useCallback((i: number) => {
    if (!ttsSupported) return
    const segs = segRef.current
    const synth = window.speechSynthesis
    const my = ++token.current
    synth.cancel()
    if (i >= segs.length) {
      setStatus("idle")
      announce("Terminó la lectura.")
      return
    }
    idxRef.current = i
    setIndex(i)
    setStatus("playing")
    const u = new SpeechSynthesisUtterance(speakable(segs[i].text))
    u.lang = "es-MX"
    u.rate = settingsRef.current.ttsRate
    const v = pickVoice(settingsRef.current.ttsVoice)
    if (v) u.voice = v
    u.onend = () => {
      if (token.current === my && statusRef.current === "playing") speakAt(i + 1)
    }
    u.onerror = () => {
      if (token.current === my) setStatus("paused")
    }
    synth.speak(u)
  }, [announce])

  const start = useCallback((segs: Segment[], t: string, from = 0) => {
    segRef.current = segs
    setSegments(segs)
    setTitle(t)
    statusRef.current = "playing"
    speakAt(from)
  }, [speakAt])

  const pause = useCallback(() => {
    token.current++
    window.speechSynthesis?.cancel()
    statusRef.current = "paused"
    setStatus("paused")
  }, [])

  const resume = useCallback(() => {
    statusRef.current = "playing"
    speakAt(idxRef.current)
  }, [speakAt])

  const toggle = useCallback(() => (statusRef.current === "playing" ? pause() : resume()), [pause, resume])

  const stop = useCallback(() => {
    token.current++
    window.speechSynthesis?.cancel()
    statusRef.current = "idle"
    setStatus("idle")
    setSegments([])
    segRef.current = []
  }, [])

  const next = useCallback(() => {
    statusRef.current = "playing"
    speakAt(Math.min(idxRef.current + 1, segRef.current.length - 1))
  }, [speakAt])
  const prev = useCallback(() => {
    statusRef.current = "playing"
    speakAt(Math.max(idxRef.current - 1, 0))
  }, [speakAt])
  const repeat = useCallback(() => {
    statusRef.current = "playing"
    speakAt(idxRef.current)
  }, [speakAt])

  const say = useCallback((text: string) => {
    start([{ id: "", text, paragraph: 0 }], "Respuesta del asistente")
  }, [start])

  // Si cambia la velocidad mientras lee, reinicia la frase actual con la nueva velocidad
  const lastRate = useRef(settings.ttsRate)
  useEffect(() => {
    if (lastRate.current !== settings.ttsRate) {
      lastRate.current = settings.ttsRate
      if (statusRef.current === "playing") speakAt(idxRef.current)
    }
  }, [settings.ttsRate, speakAt])

  // Control por voz: "pausa", "sigue", "repite", "siguiente", "anterior", "más lento", "más rápido", "detente"
  const recRef = useRef<RecognitionLike | null>(null)
  const voiceRef = useRef(false)
  const handlers = useRef({ pause, resume, repeat, next, prev, stop })
  handlers.current = { pause, resume, repeat, next, prev, stop }

  useEffect(() => {
    voiceRef.current = voiceControl
    if (!voiceControl) {
      recRef.current?.abort()
      recRef.current = null
      return
    }
    const rec = createRecognizer({ continuous: true })
    if (!rec) {
      setVoiceControl(false)
      announce("Tu navegador no permite control por voz.", "assertive")
      return
    }
    rec.onresult = (e) => {
      const res = e.results[e.results.length - 1]
      if (!res.isFinal) return
      const said = res[0].transcript.toLowerCase().trim()
      const h = handlers.current
      let cmd: string | null = null
      if (/paus|alto|espera/.test(said)) { h.pause(); cmd = "pausa" }
      else if (/detén|deten|para la lectura|stop/.test(said)) { h.stop(); cmd = "detener" }
      else if (/repit|otra vez/.test(said)) { h.repeat(); cmd = "repetir" }
      else if (/siguiente|adelanta/.test(said)) { h.next(); cmd = "siguiente" }
      else if (/anterior|atrás|regresa/.test(said)) { h.prev(); cmd = "anterior" }
      else if (/más lento|despacio/.test(said)) { update({ ttsRate: Math.max(0.5, +(settingsRef.current.ttsRate - 0.25).toFixed(2)) }); cmd = "más lento" }
      else if (/más rápido|rápido/.test(said)) { update({ ttsRate: Math.min(2, +(settingsRef.current.ttsRate + 0.25).toFixed(2)) }); cmd = "más rápido" }
      else if (/sigue|continúa|continua|reanuda|lee/.test(said)) { h.resume(); cmd = "continuar" }
      if (cmd) setLastVoiceCommand(cmd)
    }
    rec.onend = () => {
      // El reconocimiento continuo se corta solo; se reinicia mientras siga activo
      if (voiceRef.current && recRef.current === rec) {
        try { rec.start() } catch { /* ya iniciado */ }
      }
    }
    rec.onerror = (e) => {
      if (e.error === "not-allowed") {
        setVoiceControl(false)
        announce("No hay permiso para usar el micrófono.", "assertive")
      }
    }
    recRef.current = rec
    try { rec.start() } catch { /* ignorar */ }
    return () => { rec.onend = null; rec.abort() }
  }, [voiceControl, announce, update])

  const toggleVoiceControl = useCallback(() => {
    setVoiceControl((v) => {
      announce(v ? "Control por voz desactivado." : "Control por voz activado. Di pausa, sigue, repite, siguiente o anterior.")
      return !v
    })
  }, [announce])

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  const value = useMemo<ReaderCtx>(() => ({
    supported: ttsSupported,
    status, title, segments, index,
    currentId: status !== "idle" ? segments[index]?.id || null : null,
    paragraphCount: segments.length ? segments[segments.length - 1].paragraph + 1 : 0,
    start, pause, resume, toggle, stop, next, prev, repeat, say,
    voiceControl, toggleVoiceControl, lastVoiceCommand,
  }), [status, title, segments, index, start, pause, resume, toggle, stop, next, prev, repeat, say, voiceControl, toggleVoiceControl, lastVoiceCommand])

  return <ReaderContext.Provider value={value}>{children}</ReaderContext.Provider>
}

export function useReader() {
  const ctx = useContext(ReaderContext)
  if (!ctx) throw new Error("useReader debe usarse dentro de ReaderProvider")
  return ctx
}

/** Convierte el texto visible de un contenedor en segmentos leíbles (sin resaltado). */
export function segmentsFromElement(el: HTMLElement | null): Segment[] {
  if (!el) return []
  const blocks = Array.from(el.querySelectorAll<HTMLElement>("h1, h2, h3, p, li, figcaption, [data-read]"))
    .filter((n) => n.offsetParent !== null && !n.closest("[aria-hidden='true'], [data-no-read]"))
  return blocks.map((n, i) => ({ id: "", text: n.innerText.trim(), paragraph: i })).filter((s) => s.text)
}
