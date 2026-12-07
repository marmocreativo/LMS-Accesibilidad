import { Flame, Trophy, Clock } from "lucide-react"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { courses } from "@/data/courses"
import { usePageTitle } from "@/lib/use-page-title"

const WEEK = [
  { day: "Lunes", min: 25 },
  { day: "Martes", min: 40 },
  { day: "Miércoles", min: 0 },
  { day: "Jueves", min: 30 },
  { day: "Viernes", min: 15 },
]

export default function ProgressPage() {
  usePageTitle("Progreso")
  const done = courses.reduce((a, c) => a + c.completedLessons, 0)
  const total = courses.reduce((a, c) => a + c.totalLessons, 0)
  const weekTotal = WEEK.reduce((a, d) => a + d.min, 0)
  const max = Math.max(...WEEK.map((d) => d.min))

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Tu progreso</h1>

      <ul className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
        {[
          { icon: Trophy, label: "Clases terminadas", value: `${done} de ${total}` },
          { icon: Flame, label: "Racha", value: "4 días" },
          { icon: Clock, label: "Esta semana", value: `${weekTotal} min` },
        ].map((s) => (
          <li key={s.label} className="flex items-center gap-3 rounded-2xl border bg-card p-4">
            <s.icon className="size-7 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-bold">{s.value}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="grid items-start gap-6 desktop:grid-cols-2 desktop:gap-10">
      <section aria-labelledby="por-curso" className="space-y-3">
        <h2 id="por-curso" className="text-2xl font-bold">Por curso</h2>
        <ul className="space-y-4">
          {courses.map((c) => {
            const pct = Math.floor((c.completedLessons / c.totalLessons) * 100)
            return (
              <li key={c.id}>
                <Progress value={pct} aria-valuetext={`${c.title}: ${pct} por ciento`}>
                  <ProgressLabel className="text-base">{c.title}</ProgressLabel>
                  <ProgressValue className="text-base">{() => `${pct} %`}</ProgressValue>
                </Progress>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Gráfica con tabla equivalente: la información no depende de la imagen */}
      <section aria-labelledby="semana" className="space-y-3">
        <h2 id="semana" className="text-2xl font-bold">Minutos de estudio por día</h2>
        <div className="flex h-40 items-end gap-3 rounded-2xl border p-4" aria-hidden="true" data-decorative>
          {WEEK.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-t-md bg-primary" style={{ height: `${max ? (d.min / max) * 100 : 0}%`, minHeight: d.min ? 4 : 0 }} />
              <span className="text-xs">{d.day.slice(0, 3)}</span>
            </div>
          ))}
        </div>
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Minutos de estudio por día de esta semana</caption>
          <thead>
            <tr className="border-b-2"><th scope="col" className="py-2">Día</th><th scope="col" className="py-2 text-right">Minutos</th></tr>
          </thead>
          <tbody>
            {WEEK.map((d) => (
              <tr key={d.day} className="border-b"><th scope="row" className="py-2 font-normal">{d.day}</th><td className="py-2 text-right">{d.min}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      </div>
    </div>
  )
}
