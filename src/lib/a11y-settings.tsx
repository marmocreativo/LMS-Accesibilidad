import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"

export type ThemeSetting = "system" | "light" | "dark" | "hc-light" | "hc-dark"
export type CvdSetting = "none" | "protan" | "deutan" | "tritan"
export type MotionSetting = "system" | "reduce" | "full"
export type SpacingSetting = "normal" | "medium" | "wide"
export type FontSetting = "atkinson" | "system" | "serif" | "mono"

export interface A11ySettings {
  /** 1 = 100 %, 2 = 200 % */
  textScale: number
  theme: ThemeSetting
  cvd: CvdSetting
  motion: MotionSetting
  spacing: SpacingSetting
  font: FontSetting
  simple: boolean
  focusStrong: boolean
  ttsRate: number
  ttsVoice: string | null
  /** Leer en voz alta automáticamente las respuestas del asistente */
  autoReadAi: boolean
}

export const DEFAULT_SETTINGS: A11ySettings = {
  textScale: 1,
  theme: "system",
  cvd: "none",
  motion: "system",
  spacing: "normal",
  font: "atkinson",
  simple: false,
  focusStrong: false,
  ttsRate: 1,
  ttsVoice: null,
  autoReadAi: false,
}

export const TEXT_SCALE_MIN = 0.9
export const TEXT_SCALE_MAX = 2
const STORAGE_KEY = "lms-a11y-perfil"

export const LABELS = {
  theme: {
    system: "Según el sistema",
    light: "Claro",
    dark: "Oscuro",
    "hc-light": "Alto contraste claro",
    "hc-dark": "Alto contraste oscuro",
  },
  cvd: {
    none: "Sin ajuste",
    protan: "Protanopia (rojo)",
    deutan: "Deuteranopia (verde)",
    tritan: "Tritanopia (azul)",
  },
  motion: { system: "Según el sistema", reduce: "Reducir animaciones", full: "Animaciones completas" },
  spacing: { normal: "Normal", medium: "Amplio", wide: "Máximo (WCAG 1.4.12)" },
  font: { atkinson: "Atkinson Hyperlegible", system: "Del sistema", serif: "Con remates (serif)", mono: "Monoespaciada" },
} as const

function clampScale(n: number) {
  return Math.round(Math.min(TEXT_SCALE_MAX, Math.max(TEXT_SCALE_MIN, n)) * 10) / 10
}

function load(): A11ySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    /* perfil corrupto: se usan valores por defecto */
  }
  return DEFAULT_SETTINGS
}

function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const fn = () => setMatch(mq.matches)
    mq.addEventListener("change", fn)
    return () => mq.removeEventListener("change", fn)
  }, [query])
  return match
}

/** Describe en lenguaje natural lo que cambió (para anunciarlo y para el agente). */
export function describeChanges(prev: A11ySettings, next: A11ySettings): string[] {
  const out: string[] = []
  if (prev.textScale !== next.textScale) out.push(`Texto al ${Math.round(next.textScale * 100)} %`)
  if (prev.theme !== next.theme) out.push(`tema ${LABELS.theme[next.theme].toLowerCase()}`)
  if (prev.cvd !== next.cvd) out.push(next.cvd === "none" ? "paleta de color estándar" : `paleta para ${LABELS.cvd[next.cvd].toLowerCase()}`)
  if (prev.motion !== next.motion) out.push(next.motion === "reduce" ? "animaciones reducidas" : next.motion === "full" ? "animaciones completas" : "animaciones según el sistema")
  if (prev.spacing !== next.spacing) out.push(`espaciado ${LABELS.spacing[next.spacing].toLowerCase()}`)
  if (prev.font !== next.font) out.push(`fuente ${LABELS.font[next.font]}`)
  if (prev.simple !== next.simple) out.push(next.simple ? "pantalla simplificada" : "pantalla completa")
  if (prev.focusStrong !== next.focusStrong) out.push(next.focusStrong ? "foco reforzado" : "foco normal")
  if (prev.ttsRate !== next.ttsRate) out.push(`voz a ${next.ttsRate}×`)
  if (prev.autoReadAi !== next.autoReadAi) out.push(next.autoReadAi ? "lectura automática de respuestas" : "sin lectura automática")
  return out
}

export type Layout = "mobile" | "tablet" | "desktop"

/**
 * El diseño se decide con el ancho "efectivo" (ancho de la ventana ÷ escala de texto):
 * con texto al 200 % una tablet usa el diseño móvil y nada se desborda (WCAG 1.4.10).
 */
export function computeLayout(width: number, scale: number): Layout {
  const w = width / (scale || 1)
  return w >= 1024 ? "desktop" : w >= 768 ? "tablet" : "mobile"
}

interface Ctx {
  layout: Layout
  settings: A11ySettings
  resolvedTheme: Exclude<ThemeSetting, "system">
  update: (patch: Partial<A11ySettings>) => string[]
  undo: () => string[] | null
  canUndo: boolean
  reset: () => void
}

const A11yContext = createContext<Ctx | null>(null)

export function A11yProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<A11ySettings>(load)
  const [history, setHistory] = useState<A11ySettings[]>([])
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const [width, setWidth] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])
  const layout = computeLayout(width, settings.textScale)
  useEffect(() => {
    document.documentElement.dataset.layout = layout
  }, [layout])

  const prefersDark = useMedia("(prefers-color-scheme: dark)")
  const prefersMoreContrast = useMedia("(prefers-contrast: more)")

  const resolvedTheme: Ctx["resolvedTheme"] =
    settings.theme !== "system"
      ? settings.theme
      : prefersMoreContrast
        ? prefersDark ? "hc-dark" : "hc-light"
        : prefersDark ? "dark" : "light"

  // Aplica el perfil al elemento <html>
  useEffect(() => {
    const el = document.documentElement
    el.dataset.theme = resolvedTheme
    el.dataset.cvd = settings.cvd
    el.dataset.motion = settings.motion
    el.dataset.spacing = settings.spacing
    el.dataset.font = settings.font
    el.dataset.simple = String(settings.simple)
    el.dataset.focusStrong = String(settings.focusStrong)
    el.dataset.largeText = String(settings.textScale >= 1.5)
    el.style.setProperty("--text-scale", String(settings.textScale))
    el.style.colorScheme = resolvedTheme.includes("dark") ? "dark" : "light"
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  }, [settings, resolvedTheme])

  const update = useCallback((patch: Partial<A11ySettings>) => {
    const prev = settingsRef.current
    const next = { ...prev, ...patch }
    if (patch.textScale !== undefined) next.textScale = clampScale(patch.textScale)
    const changes = describeChanges(prev, next)
    if (changes.length) {
      setHistory((h) => [...h.slice(-19), prev])
      setSettings(next)
    }
    return changes
  }, [])

  const undo = useCallback(() => {
    let result: string[] | null = null
    setHistory((h) => {
      if (!h.length) return h
      const prev = h[h.length - 1]
      result = describeChanges(settingsRef.current, prev)
      setSettings(prev)
      return h.slice(0, -1)
    })
    return result
  }, [])

  const reset = useCallback(() => {
    setHistory((h) => [...h, settingsRef.current])
    setSettings(DEFAULT_SETTINGS)
  }, [])

  const value = useMemo(
    () => ({ layout, settings, resolvedTheme, update, undo, canUndo: history.length > 0, reset }),
    [layout, settings, resolvedTheme, update, undo, history.length, reset],
  )
  return <A11yContext.Provider value={value}>{children}</A11yContext.Provider>
}

export function useA11y() {
  const ctx = useContext(A11yContext)
  if (!ctx) throw new Error("useA11y debe usarse dentro de A11yProvider")
  return ctx
}
