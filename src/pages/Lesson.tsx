import { Fragment, useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ChevronLeft, ChevronRight, FileText, Headphones, MessageCircleQuestion, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SlopeGraph } from "@/components/SlopeGraph"
import { SummaryPanel } from "@/components/SummaryPanel"
import { findLesson, lessonSegments, splitSentences } from "@/data/courses"
import type { SummaryMode } from "@/lib/agent"
import { useAppState } from "@/lib/app-state"
import { useReader } from "@/lib/reader"
import { usePageTitle } from "@/lib/use-page-title"
import { cn } from "@/lib/utils"
import { ButtonLink } from "@/components/ButtonLink"

export default function LessonPage() {
  const { courseId = "", lessonId = "" } = useParams()
  const found = findLesson(courseId, lessonId)
  const app = useAppState()
  const reader = useReader()
  const [summaryMode, setSummaryMode] = useState<SummaryMode | null>(null)
  usePageTitle(found ? `Clase ${found.lesson.number}: ${found.lesson.title}` : "Clase no encontrada")

  const { setLesson, summaryRequest } = app
  useEffect(() => {
    setLesson(found?.lesson ?? null)
    return () => setLesson(null)
  }, [found?.lesson, setLesson])

  // El agente puede pedir un resumen o quiz
  useEffect(() => {
    if (summaryRequest) setSummaryMode(summaryRequest.mode)
  }, [summaryRequest])

  // Mantiene visible la frase que se está leyendo
  useEffect(() => {
    if (!reader.currentId) return
    document.querySelector(`[data-seg="${reader.currentId}"]`)?.scrollIntoView({ block: "center", behavior: "auto" })
  }, [reader.currentId])

  if (!found) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold">Clase no encontrada</h1>
        <Link to="/cursos">Volver a cursos</Link>
      </div>
    )
  }
  const { course, module, lesson } = found
  const idx = module.lessons.findIndex((l) => l.id === lesson.id)
  const prev = module.lessons[idx - 1]
  const next = module.lessons[idx + 1]
  const readingThis = reader.status !== "idle" && reader.title === `Clase ${lesson.number}`
  const seg = (id: string) => cn(reader.currentId === id && "reading-current")

  return (
    <article className="space-y-6" aria-labelledby="lesson-title">
      <nav aria-label="Ruta de navegación">
        <Link to="/cursos" className="inline-flex min-h-11 items-center gap-1 font-semibold">
          <ChevronLeft className="size-5" aria-hidden="true" /> {course.title}
        </Link>
      </nav>

      <header className="space-y-1">
        <p className="font-semibold text-muted-foreground">Módulo {module.number} · Clase {lesson.number} · {lesson.minutes} min</p>
        <h1 id="lesson-title" className="text-3xl leading-tight font-bold">
          <span data-seg="title" className={seg("title")}>{lesson.title}</span>
        </h1>
      </header>

      <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Herramientas de la clase">
        <Button
          variant={readingThis ? "default" : "outline"}
          aria-pressed={readingThis}
          onClick={() => (readingThis ? reader.stop() : reader.start(lessonSegments(lesson), `Clase ${lesson.number}`))}
        >
          <Headphones aria-hidden="true" /> {readingThis ? "Detener lectura" : "Escuchar"}
        </Button>
        <Button variant="outline" onClick={() => setSummaryMode("normal")} aria-expanded={!!summaryMode} aria-controls="resumen">
          <FileText aria-hidden="true" /> Resumir
        </Button>
        <Button variant="outline" onClick={() => app.openAi()} aria-haspopup="dialog">
          <MessageCircleQuestion aria-hidden="true" /> Preguntar
        </Button>
      </div>

      <div id="resumen">
        {summaryMode && <SummaryPanel lesson={lesson} mode={summaryMode} onMode={setSummaryMode} onClose={() => setSummaryMode(null)} />}
      </div>

      {/* Escritorio: texto a la izquierda y la figura fija a la derecha mientras se lee */}
      <div className="grid items-start gap-6 desktop:grid-cols-[minmax(0,1fr)_24rem] desktop:gap-10">
      <div className="max-w-[70ch] space-y-4 text-lg">
        {lesson.paragraphs.map((p, i) => (
          <Fragment key={i}>
            <p>
              {splitSentences(p).map((s, j) => (
                <Fragment key={j}>
                  <span data-seg={`p${i}-s${j}`} className={seg(`p${i}-s${j}`)}>{s}</span>{" "}
                </Fragment>
              ))}
            </p>
            {i === 0 && lesson.formula && (
              <p className="rounded-xl bg-muted py-4 text-center font-mono text-3xl font-bold" aria-label={`Fórmula: y igual a m por x más b`}>
                {lesson.formula}
              </p>
            )}
          </Fragment>
        ))}
      </div>

      {lesson.figure && (
        <figure className="space-y-3 rounded-2xl border p-4 desktop:sticky desktop:top-8 desktop:max-h-[calc(100dvh-4rem)] desktop:overflow-y-auto">
          <SlopeGraph {...lesson.figure} />
          <figcaption className="space-y-2">
            <p className="font-bold">Figura: {lesson.figure.alt}</p>
            <details className={cn("rounded-xl bg-secondary p-3 text-secondary-foreground", reader.currentId === "figure" && "reading-current")} data-seg="figure">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                <Sparkles className="size-5" aria-hidden="true" /> Descripción de la IA
              </summary>
              <p className="mt-2">{lesson.figure.description}</p>
            </details>
          </figcaption>
        </figure>
      )}
      </div>

      <nav aria-label="Clases del módulo" className="grid gap-2 tablet:grid-cols-2">
        {prev ? (
          <ButtonLink to={`/cursos/${course.id}/clase/${prev.id}`} variant="outline" className="h-auto justify-start py-3 text-left">
            <ChevronLeft aria-hidden="true" />
            <span><span className="block text-sm font-normal">Anterior</span>{prev.number} {prev.title}</span>
          </ButtonLink>
        ) : <span />}
        {next && (
          <ButtonLink to={`/cursos/${course.id}/clase/${next.id}`} className="h-auto justify-end py-3 text-right">
            <span><span className="block text-sm font-normal">Siguiente</span>{next.number} {next.title}</span>
            <ChevronRight aria-hidden="true" />
          </ButtonLink>
        )}
      </nav>
    </article>
  )
}
