/* Utilidades de Web Speech API: síntesis (TTS) y reconocimiento (STT). */

export const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window

// Tipos mínimos: SpeechRecognition aún no está en lib.dom de TypeScript.
export interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

type RecognitionCtor = new () => RecognitionLike

function getRecognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const sttSupported = typeof window !== "undefined" && getRecognitionCtor() !== null

export function createRecognizer(opts: { continuous?: boolean; interim?: boolean } = {}): RecognitionLike | null {
  const Ctor = getRecognitionCtor()
  if (!Ctor) return null
  const r = new Ctor()
  r.lang = "es-MX"
  r.continuous = opts.continuous ?? false
  r.interimResults = opts.interim ?? false
  return r
}

export function getSpanishVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported) return []
  const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("es"))
  // Primero español de México, luego el resto
  return all.sort((a, b) => Number(b.lang === "es-MX") - Number(a.lang === "es-MX"))
}

export function pickVoice(name: string | null): SpeechSynthesisVoice | undefined {
  const voices = getSpanishVoices()
  return voices.find((v) => v.name === name) ?? voices[0]
}

/** Prepara texto con notación matemática para que la voz lo pronuncie bien. */
export function speakable(text: string): string {
  return text
    .replace(/y = mx \+ b/g, "y igual a m equis más b")
    .replace(/(\d)x/g, "$1 equis")
    .replace(/\bx\b/g, "equis")
    .replace(/−/g, "menos ")
    .replace(/ = /g, " igual a ")
    .replace(/ \+ /g, " más ")
    .replace(/(\d+) %/g, "$1 por ciento")
}
