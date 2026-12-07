import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { configureAi, type AiConfig } from "@/lib/agent"

type State = "checking" | "locked" | "ready"

export async function logout() {
  await fetch("/api/logout", { method: "POST" }).catch(() => {})
  window.location.assign("/")
}

/** Pseudo login del demo: sin la clave de acceso no se muestra la app ni responde la IA. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>("checking")

  useEffect(() => {
    fetch("/api/session")
      .then(async (r) => {
        if (!r.ok) throw new Error()
        configureAi((await r.json()) as AiConfig)
        setState("ready")
      })
      .catch(() => setState("locked"))
  }, [])

  if (state === "ready") return <>{children}</>
  if (state === "checking")
    return (
      <main className="grid min-h-dvh place-items-center" aria-busy="true">
        <p className="flex items-center gap-2 text-lg" role="status">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> Cargando…
        </p>
      </main>
    )
  return <LoginScreen onSuccess={() => setState("ready")} />
}

function LoginScreen({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => {
    document.title = "Acceso al demo · Aula LMS"
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!password) {
      setError("Escribe la clave de acceso.")
      inputRef.current?.focus()
      return
    }
    setBusy(true)
    setError(null)
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data.error || "No se pudo entrar. Intenta de nuevo.")
      configureAi(data as AiConfig)
      onSuccess()
    } catch (err) {
      setError(err instanceof Error && err.message !== "Failed to fetch" ? err.message : "No hay conexión con el servidor.")
      inputRef.current?.focus()
      inputRef.current?.select()
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="space-y-6 rounded-3xl border-2 bg-card p-6 shadow-sm">
        <div className="space-y-3">
          <span className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground" aria-hidden="true">
            <LockKeyhole className="size-7" />
          </span>
          <h1 className="text-3xl font-bold">Aula LMS · Demo</h1>
          <p className="text-muted-foreground">Prototipo de LMS móvil accesible con asistente de IA. Escribe la clave que te compartieron para probarlo.</p>
        </div>

        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={id} className="text-lg font-bold">Clave de acceso</Label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id={id}
                type={show ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!error}
                aria-describedby={error ? `${id}-err` : undefined}
                className="min-h-12 w-full min-w-0 flex-1 rounded-lg border-2 border-input bg-background px-3 text-lg aria-invalid:border-destructive"
              />
              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                onClick={() => setShow((s) => !s)}
                aria-pressed={show}
                aria-label="Mostrar clave"
              >
                {show ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
            {error && (
              <p id={`${id}-err`} role="alert" className="font-semibold text-destructive">
                {error}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <><Loader2 className="animate-spin" aria-hidden="true" /> Verificando…</> : "Entrar al demo"}
          </Button>
        </form>
      </div>
    </main>
  )
}
