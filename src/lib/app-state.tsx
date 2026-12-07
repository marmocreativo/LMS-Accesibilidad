import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react"
import type { Content } from "@google/genai"
import type { EmergencyKind, SummaryMode } from "./agent"
import type { Lesson } from "@/data/courses"

export interface ChatMessage {
  id: number
  role: "user" | "assistant"
  text: string
  adjustments?: string[]
  /** Acciones de emergencia que el agente preparó en este turno */
  emergencies?: EmergencyKind[]
  error?: boolean
}

interface AppState {
  aiOpen: boolean
  setAiOpen: (open: boolean) => void
  aiTab: string
  setAiTab: (tab: string) => void
  openAi: (tab?: string) => void

  chat: ChatMessage[]
  addMessage: (m: Omit<ChatMessage, "id">) => void
  history: Content[]
  setHistory: (h: Content[]) => void

  lesson: Lesson | null
  setLesson: (l: Lesson | null) => void

  summaryRequest: { mode: SummaryMode; n: number } | null
  requestSummary: (mode: SummaryMode) => void

  emergency: { kind: EmergencyKind; reason?: string } | null
  requestEmergency: (kind: EmergencyKind, reason?: string) => void
  clearEmergency: () => void
}

const Ctx = createContext<AppState | null>(null)
let nextId = 1

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [aiOpen, setAiOpen] = useState(false)
  const [aiTab, setAiTab] = useState("chat")
  const [chat, setChat] = useState<ChatMessage[]>([])
  const [history, setHistory] = useState<Content[]>([])
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [summaryRequest, setSummaryRequest] = useState<AppState["summaryRequest"]>(null)
  const [emergencyQueue, setEmergencyQueue] = useState<NonNullable<AppState["emergency"]>[]>([])
  const emergency = emergencyQueue[0] ?? null

  const addMessage = useCallback((m: Omit<ChatMessage, "id">) => setChat((c) => [...c, { ...m, id: nextId++ }]), [])
  const openAi = useCallback((tab = "chat") => { setAiTab(tab); setAiOpen(true) }, [])
  const requestSummary = useCallback((mode: SummaryMode) => setSummaryRequest((s) => ({ mode, n: (s?.n ?? 0) + 1 })), [])
  // Cola: si el agente pide varias acciones, se confirman una por una (911 primero)
  const requestEmergency = useCallback((kind: EmergencyKind, reason?: string) =>
    setEmergencyQueue((q) => q.some((e) => e.kind === kind) ? q : [...q, { kind, reason }].sort((a, b) => Number(b.kind === "llamar_911") - Number(a.kind === "llamar_911"))), [])
  const clearEmergency = useCallback(() => setEmergencyQueue((q) => q.slice(1)), [])

  const value = useMemo<AppState>(() => ({
    aiOpen, setAiOpen, aiTab, setAiTab, openAi,
    chat, addMessage, history, setHistory,
    lesson, setLesson,
    summaryRequest, requestSummary,
    emergency, requestEmergency, clearEmergency,
  }), [aiOpen, aiTab, openAi, chat, addMessage, history, lesson, summaryRequest, requestSummary, emergency, requestEmergency, clearEmergency])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAppState() {
  const c = useContext(Ctx)
  if (!c) throw new Error("useAppState debe usarse dentro de AppStateProvider")
  return c
}
