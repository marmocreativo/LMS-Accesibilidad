import { useEffect, useId, useRef, useState } from "react"
import { CheckCircle2, Lightbulb, Loader2, Sparkles, X, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type { Lesson } from "@/data/courses"
import { generateQuiz, generateSummary, type QuizQuestion, type Summary, type SummaryMode } from "@/lib/agent"
import { useAnnounce } from "@/lib/announcer"

const MODE_LABEL: Record<SummaryMode, string> = {
  normal: "Resumen de la clase",
  corto: "Resumen corto",
  simple: "Explicación más simple",
  ejemplo: "Resumen con ejemplo",
  quiz: "Quiz de práctica",
}

function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [checked, setChecked] = useState(false)
  const announce = useAnnounce()
  const base = useId()
  const score = questions.filter((q, i) => answers[i] === q.correcta).length
  const missing = questions.length - Object.keys(answers).length

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (missing > 0) { announce(`Te faltan ${missing} preguntas por contestar.`, "assertive"); return }
        setChecked(true)
        announce(`Obtuviste ${score} de ${questions.length} respuestas correctas.`)
      }}
    >
      {questions.map((q, i) => {
        const ok = answers[i] === q.correcta
        return (
          <fieldset key={i} className="space-y-2 rounded-xl border p-4" aria-describedby={checked ? `${base}-fb${i}` : undefined}>
            <legend className="px-1 font-bold">{i + 1}. {q.pregunta}</legend>
            <RadioGroup value={answers[i] !== undefined ? String(answers[i]) : ""} onValueChange={(v) => setAnswers((a) => ({ ...a, [i]: Number(v) }))} disabled={checked}>
              {q.opciones.map((op, j) => (
                <Label key={j} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted has-data-checked:bg-accent">
                  <RadioGroupItem value={String(j)} aria-labelledby={`${base}-q${i}o${j}`} />
                  <span id={`${base}-q${i}o${j}`}>{op}</span>
                </Label>
              ))}
            </RadioGroup>
            {checked && (
              <p id={`${base}-fb${i}`} className={`flex items-start gap-2 font-semibold ${ok ? "text-success" : "text-destructive"}`}>
                {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" /> : <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />}
                <span>{ok ? "Correcto." : `Incorrecto. La respuesta es: ${q.opciones[q.correcta]}.`} <span className="font-normal text-foreground">{q.explicacion}</span></span>
              </p>
            )}
          </fieldset>
        )
      })}
      {checked ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-lg font-bold">Resultado: {score} de {questions.length}</p>
          <Button type="button" variant="outline" onClick={() => { setAnswers({}); setChecked(false) }}>Intentar de nuevo</Button>
        </div>
      ) : (
        <Button type="submit">Comprobar respuestas</Button>
      )}
    </form>
  )
}

export function SummaryPanel({ lesson, mode, onMode, onClose }: { lesson: Lesson; mode: SummaryMode; onMode: (m: SummaryMode) => void; onClose: () => void }) {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const announce = useAnnounce()
  const id = useId()

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    const job = mode === "quiz"
      ? generateQuiz(lesson).then((q) => { if (alive) { setQuiz(q); setSummary(null) } })
      : generateSummary(lesson, mode).then((s) => { if (alive) { setSummary(s); setQuiz(null) } })
    job
      .then(() => alive && announce(`${MODE_LABEL[mode]} listo.`))
      .catch((e) => { console.error(e); if (alive) setError("No se pudo generar con la IA. Intenta de nuevo.") })
      .finally(() => alive && setLoading(false))
    headingRef.current?.focus()
    return () => { alive = false }
  }, [lesson, mode, announce])

  const words = summary ? [...summary.puntos, summary.una_frase, summary.ejemplo ?? ""].join(" ").split(/\s+/).length : 0
  const seconds = Math.max(10, Math.round((words / 180) * 60 / 5) * 5)

  return (
    <section aria-labelledby={`${id}-h`} aria-busy={loading} className="space-y-4 rounded-2xl border-2 border-primary bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id={`${id}-h`} ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold">
            <Sparkles className="size-5 text-primary" aria-hidden="true" /> {MODE_LABEL[mode]} {lesson.number}
          </h2>
          <p className="text-sm text-muted-foreground">Generado por IA{summary && ` · ${seconds} s de lectura`}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Cerrar resumen"><X aria-hidden="true" /></Button>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-5 animate-spin" aria-hidden="true" /> Generando…</p>
      )}
      {error && <p role="alert" className="font-semibold text-destructive">{error}</p>}

      {!loading && summary && (
        <>
          <ol className="space-y-3">
            {summary.puntos.map((p, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary font-bold text-secondary-foreground" aria-hidden="true">{i + 1}</span>
                <span className="pt-0.5">{p}</span>
              </li>
            ))}
          </ol>
          <div className="rounded-xl bg-muted p-3">
            <p className="text-sm font-bold tracking-wide uppercase">En una frase</p>
            <p>{summary.una_frase}</p>
          </div>
          {summary.ejemplo && (
            <div className="flex gap-3 rounded-xl border p-3">
              <Lightbulb className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <p><strong>Ejemplo: </strong>{summary.ejemplo}</p>
            </div>
          )}
        </>
      )}
      {!loading && quiz && <Quiz questions={quiz} />}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Otras versiones">
        {(["corto", "simple", "ejemplo", "quiz"] as SummaryMode[]).filter((m) => m !== mode).map((m) => (
          <Button key={m} variant="outline" size="sm" onClick={() => onMode(m)} disabled={loading}>
            {{ corto: "Más corto", simple: "Explicar más simple", ejemplo: "Con un ejemplo", quiz: "Hacer un quiz", normal: "Resumen" }[m]}
          </Button>
        ))}
        {mode !== "normal" && <Button variant="ghost" size="sm" onClick={() => onMode("normal")} disabled={loading}>Resumen normal</Button>}
      </div>
    </section>
  )
}
