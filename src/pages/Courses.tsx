import { Link } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { courses } from "@/data/courses"
import { STATUS } from "./Home"
import { usePageTitle } from "@/lib/use-page-title"

export default function Courses() {
  usePageTitle("Cursos")
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Mis cursos</h1>
      <ul className="grid items-start gap-4 tablet:grid-cols-2">
        {courses.map((c) => {
          const pct = Math.floor((c.completedLessons / c.totalLessons) * 100)
          return (
            <li key={c.id}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl"><h2>{c.title}</h2></CardTitle>
                  <p className="text-muted-foreground">{c.teacher}</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Progress value={pct} aria-valuetext={`${pct} por ciento, ${c.completedLessons} de ${c.totalLessons} clases`}>
                    <ProgressLabel>{pct === 100 ? "Curso terminado" : `${pct} % completado`}</ProgressLabel>
                    <ProgressValue>{() => `${c.completedLessons}/${c.totalLessons} clases`}</ProgressValue>
                  </Progress>
                  {c.modules.map((m) => (
                    <section key={m.id} aria-label={`Módulo ${m.number}`}>
                      <h3 className="mb-2 font-bold">Módulo {m.number} · {m.title}</h3>
                      <ul className="space-y-1">
                        {m.lessons.map((l) => {
                          const s = STATUS[l.status]
                          return (
                            <li key={l.id}>
                              <Link to={`/cursos/${c.id}/clase/${l.id}`} className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-muted">
                                <s.icon className={`size-5 shrink-0 ${s.className}`} aria-hidden="true" />
                                <span className="flex-1">{l.number} {l.title}</span>
                                <span className="sr-only">, {s.label}</span>
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))}
                  {!c.modules.length && <p className="text-sm text-muted-foreground" data-secondary>Contenido de muestra no disponible en el prototipo.</p>}
                </CardContent>
              </Card>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
