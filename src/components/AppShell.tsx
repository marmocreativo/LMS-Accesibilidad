import { useEffect, useLayoutEffect, useRef } from "react"
import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { Accessibility, BarChart3, BookOpen, Home, Mail, Sparkles, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AiPanel } from "@/components/AiPanel"
import { EmergencyDialog } from "@/components/Emergency"
import { ReaderBar } from "@/components/ReaderBar"
import { messages } from "@/data/courses"
import { useA11y } from "@/lib/a11y-settings"
import { useAnnounce } from "@/lib/announcer"
import { useAppState } from "@/lib/app-state"
import { useReader } from "@/lib/reader"
import { cn } from "@/lib/utils"
import { ButtonLink } from "@/components/ButtonLink"

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean; badge?: number }[] = [
  { to: "/", label: "Inicio", icon: Home, end: true },
  { to: "/cursos", label: "Cursos", icon: BookOpen },
  { to: "/progreso", label: "Progreso", icon: BarChart3 },
  { to: "/mensajes", label: "Mensajes", icon: Mail, badge: messages.filter((m) => m.unread).length },
]

/**
 * Con texto grande (≥150 %) una barra fija taparía casi media pantalla (WCAG 1.4.10).
 * En ese modo la navegación pasa al final de la página y el botón de IA queda flotante,
 * siempre visible.
 */
function BottomNav({ large }: { large: boolean }) {
  const app = useAppState()
  const ref = useRef<HTMLElement>(null)

  // Expone la altura real de la barra (cambia con el tamaño de texto) para posicionar lo demás
  useLayoutEffect(() => {
    const el = ref.current
    const root = document.documentElement
    if (large) { root.style.setProperty("--nav-h", "0px"); return }
    if (!el) return
    const ro = new ResizeObserver(() => root.style.setProperty("--nav-h", `${el.offsetHeight}px`))
    ro.observe(el)
    return () => ro.disconnect()
  }, [large])

  const aiButton = (
    <Button
      onClick={() => app.openAi()}
      aria-haspopup="dialog"
      aria-expanded={app.aiOpen}
      className={large ? "fixed right-3 bottom-3 z-50 size-auto min-h-16 min-w-16 flex-col gap-0 rounded-2xl border-2 border-background px-3 shadow-lg" : "h-full min-h-14 w-full flex-col gap-0.5 rounded-xl text-xs"}
    >
      <Sparkles className="size-6" aria-hidden="true" />
      <span>IA<span className="sr-only">: asistente</span></span>
    </Button>
  )

  return (
    <>
    {large && aiButton}
    <nav ref={ref} aria-label="Principal" className={large ? "border-t-2 bg-card pb-24" : "fixed inset-x-0 bottom-0 z-40 border-t-2 bg-card pb-[env(safe-area-inset-bottom)]"}>
      <ul className={cn("mx-auto grid max-w-2xl items-stretch gap-1 px-2 py-1.5", large ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-5")} role="list">
        {NAV.map(({ to, label, icon: Icon, end, badge }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-center text-xs font-semibold no-underline in-data-[large-text=true]:flex-row in-data-[large-text=true]:justify-start in-data-[large-text=true]:gap-3 in-data-[large-text=true]:px-4 in-data-[large-text=true]:text-base",
                  isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <Icon className="size-6" aria-hidden="true" strokeWidth={isActive ? 2.6 : 2} />
                    {!!badge && (
                      <span className="absolute -top-1.5 -right-2.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[0.7rem] leading-5 text-destructive-foreground" aria-hidden="true">
                        {badge}
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                  {!!badge && <span className="sr-only">, {badge} sin leer</span>}
                  {isActive && <span aria-hidden="true" className="h-1 w-6 rounded-full bg-current" />}
                </>
              )}
            </NavLink>
          </li>
        ))}
        {!large && <li>{aiButton}</li>}
      </ul>
    </nav>
    </>
  )
}

/** Mueve el foco al encabezado principal y anuncia la nueva página (SPA accesible). */
function useRouteFocus() {
  const { pathname } = useLocation()
  const announce = useAnnounce()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const t = window.setTimeout(() => {
      const h1 = document.querySelector<HTMLElement>("#contenido h1")
      if (h1) {
        h1.tabIndex = -1
        h1.focus({ preventScroll: false })
        announce(`Página: ${h1.innerText}`)
      }
      window.scrollTo({ top: 0 })
    }, 50)
    return () => window.clearTimeout(t)
  }, [pathname, announce])
}

export function AppShell() {
  useRouteFocus()
  const reader = useReader()
  const app = useAppState()
  const { settings } = useA11y()
  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <button type="button" className="skip-link" onClick={() => app.openAi()}>
        Abrir asistente de IA
      </button>
      <header className="sticky top-0 z-30 in-data-[large-text=true]:static border-b bg-background/95 supports-backdrop-filter:backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <Link to="/" className="flex min-h-11 items-center gap-2 text-lg font-bold text-foreground no-underline">
            <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground" aria-hidden="true">A</span>
            Aula<span className="sr-only">, inicio</span>
          </Link>
          <ButtonLink to="/ajustes" variant="outline" className="no-underline">
            <Accessibility aria-hidden="true" />
            <span className="in-data-[large-text=true]:sr-only">Accesibilidad</span>
          </ButtonLink>
        </div>
      </header>
      <main
        id="contenido"
        tabIndex={-1}
        className="mx-auto max-w-2xl px-4 pt-4 outline-none"
        style={{ paddingBottom: `calc(var(--nav-h, 5rem) + ${reader.status !== "idle" ? "11rem" : "1.5rem"})` }}
      >
        <Outlet />
      </main>
      <ReaderBar />
      <BottomNav large={settings.textScale >= 1.5} />
      <AiPanel />
      <EmergencyDialog />
    </>
  )
}
