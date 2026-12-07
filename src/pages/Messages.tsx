import { messages } from "@/data/courses"
import { usePageTitle } from "@/lib/use-page-title"

export default function Messages() {
  usePageTitle("Mensajes")
  const unread = messages.filter((m) => m.unread).length
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Mensajes</h1>
        <p className="text-muted-foreground">{unread} sin leer</p>
      </div>
      <ul className="grid items-start gap-3 desktop:grid-cols-2">
        {messages.map((m) => (
          <li key={m.id}>
            <article className={`rounded-2xl border-2 p-4 ${m.unread ? "border-primary bg-card" : "border-border"}`} aria-labelledby={`msg-${m.id}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h2 id={`msg-${m.id}`} className="text-lg font-bold">
                  {m.unread && <span className="mr-2 rounded-md bg-primary px-2 py-0.5 text-sm text-primary-foreground">No leído</span>}
                  {m.subject}
                </h2>
                <p className="text-sm text-muted-foreground"><time>{m.time}</time></p>
              </div>
              <p className="font-semibold">{m.from}</p>
              <p className="mt-1">{m.preview}</p>
            </article>
          </li>
        ))}
      </ul>
    </div>
  )
}
