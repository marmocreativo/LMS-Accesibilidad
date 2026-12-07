import { Link } from "react-router-dom"
import { CheckCircle2, Circle, CircleDot, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { CURRENT, courses, type Lesson } from "@/data/courses"
import { useAppState } from "@/lib/app-state"
import { usePageTitle } from "@/lib/use-page-title"
import { ButtonLink } from "@/components/ButtonLink"

export const STATUS = {
  completada: { label: "Completada", icon: CheckCircle2, className: "text-success" },
  "en-curso": { label: "En curso", icon: CircleDot, className: "text-primary" },
  pendiente: { label: "Por hacer", icon: Circle, className: "text-muted-foreground" },
} satisfies Record<Lesson["status"], unknown>

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"
}

export default function Home() {
  usePageTitle("Inicio")
  const app = useAppState()
  const course = courses[0]
  const module = course.modules[0]
  const current = module.lessons.find((l) => l.id === CURRENT.lessonId)!
  const pct = Math.floor((course.completedLessons / course.totalLessons) * 100)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{greeting()}</h1>
        <p className="text-lg text-muted-foreground">Sigue donde te quedaste</p>
      </div>

      <Card className="border-2 border-primary">
        <CardHeader>
          <p className="font-semibold text-muted-foreground">{course.title}</p>
          <CardTitle className="text-2xl">
            <h2>Módulo {module.number} · {module.title}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Progress value={pct} aria-valuetext={`${pct} por ciento completado, ${course.completedLessons} de ${course.totalLessons} clases`}>
            <ProgressLabel>{pct} % completado</ProgressLabel>
            <ProgressValue>{() => `${course.completedLessons} de ${course.totalLessons} clases`}</ProgressValue>
          </Progress>
          <ButtonLink to={`/cursos/${course.id}/clase/${current.id}`} size="lg" className="w-full no-underline">
            Continuar clase {current.number}
          </ButtonLink>
        </CardContent>
      </Card>

      <section aria-labelledby="clases-h" className="space-y-3">
        <h2 id="clases-h" className="text-2xl font-bold">Clases del módulo</h2>
        <ol className="space-y-2">
          {module.lessons.map((l) => {
            const s = STATUS[l.status]
            return (
              <li key={l.id}>
                <Link
                  to={`/cursos/${course.id}/clase/${l.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 py-3 text-foreground no-underline hover:bg-muted"
                  aria-current={l.id === current.id ? "step" : undefined}
                >
                  <s.icon className={`size-6 shrink-0 ${s.className}`} aria-hidden="true" />
                  <span className="flex-1">
                    <span className="font-bold">{l.number}</span> {l.title}
                  </span>
                  <span className={`text-sm font-semibold ${s.className}`}>{s.label}</span>
                </Link>
              </li>
            )
          })}
        </ol>
      </section>

      <aside aria-labelledby="ia-hint" className="flex items-start gap-3 rounded-2xl bg-secondary p-4 text-secondary-foreground" data-secondary>
        <Sparkles className="mt-1 size-6 shrink-0" aria-hidden="true" />
        <div className="space-y-2">
          <h2 id="ia-hint" className="text-lg font-bold">¿Te ayudo con esta clase?</h2>
          <p>Toca el botón IA para leer, resumir o preguntar.</p>
          <Button variant="outline" onClick={() => app.openAi()} aria-haspopup="dialog">Abrir asistente</Button>
        </div>
      </aside>
    </div>
  )
}
