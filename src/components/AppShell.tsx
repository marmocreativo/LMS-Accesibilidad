import { useEffect, useLayoutEffect, useRef } from "react"
import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { Accessibility, BarChart3, BookOpen, Home, Mail, Sparkles, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AiPanel } from "@/components/AiPanel"
import { EmergencyDialog } from "@/components/Emergency"
import { ReaderBar } from "@/components/ReaderBar"
import { messages } from "@/data/courses"
import { useA11y, type Layout } from "@/lib/a11y-settings"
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

/** Estilo de cada forma de navegación: barra inferior (móvil), riel (tablet) y barra lateral (escritorio). */
type NavMode = "bar" | "bar-large" | "rail" | "sidebar"

const itemClass: Record<NavMode, string> = {
  bar: "min-h-14 flex-col justify-center gap-0.5 px-1 py-1 text-center text-xs",
  "bar-large": "min-h-14 flex-row justify-start gap-3 px-4 py-1 text-base",
  rail: "min-h-16 flex-col justify-center gap-1 px-1 py-2 text-center text-xs",
  sidebar: "min-h-12 flex-row justify-start gap-3 px-3 py-2 text-base",
}

function NavItems({ mode }: { mode: NavMode }) {
  return (
    <>
      {NAV.map(({ to, label, icon: Icon, end, badge }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "flex items-center rounded-xl font-semibold no-underline",
                itemClass[mode],
                isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative shrink-0">
                  <Icon className="size-6" aria-hidden="true" strokeWidth={isActive ? 2.6 : 2} />
                  {!!badge && mode !== "sidebar" && (
                    <span className="absolute -top-1.5 -right-2.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[0.7rem] leading-5 text-destructive-foreground" aria-hidden="true">
                      {badge}
                    </span>
                  )}
                </span>
                <span className={mode === "sidebar" ? "flex-1" : undefined}>{label}</span>
                {!!badge && mode === "sidebar" && (
                  <span className="grid min-w-6 place-items-center rounded-full bg-destructive px-1.5 text-sm leading-6 text-destructive-foreground" aria-hidden="true">
                    {badge}
                  </span>
                )}
                {!!badge && <span className="sr-only">, {badge} sin leer</span>}
                {isActive && mode !== "sidebar" && <span aria-hidden="true" className="h-1 w-6 rounded-full bg-current" />}
              </>
            )}
          </NavLink>
        </li>
      ))}
    </>
  )
}

function AiButton({ mode }: { mode: NavMode }) {
  const app = useAppState()
  const cls: Record<NavMode, string> = {
    bar: "h-full min-h-14 w-full flex-col gap-0.5 rounded-xl text-xs",
    "bar-large": "fixed right-3 bottom-3 z-50 size-auto min-h-16 min-w-16 flex-col gap-0 rounded-2xl border-2 border-background px-3 shadow-lg",
    rail: "size-auto min-h-16 w-full flex-col gap-1 rounded-xl px-1 py-2 text-xs",
    sidebar: "h-auto min-h-12 w-full justify-start gap-3 rounded-xl px-3 text-base",
  }
  return (
    <Button onClick={() => app.openAi()} aria-haspopup="dialog" aria-expanded={app.aiOpen} className={cls[mode]}>
      <Sparkles className="size-6" aria-hidden="true" />
      {mode === "sidebar" ? (
        <span>Asistente de IA</span>
      ) : (
        <span>IA<span className="sr-only">: asistente</span></span>
      )}
    </Button>
  )
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      className={cn(
        "flex min-h-11 items-center gap-2 text-lg font-bold text-foreground no-underline",
        compact && "flex-col gap-0.5 text-sm",
      )}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground" aria-hidden="true">A</span>
      Aula<span className="sr-only">, inicio</span>
    </Link>
  )
}

/**
 * Móvil: barra fija inferior. Con texto grande (≥150 %) una barra fija taparía casi media
 * pantalla (WCAG 1.4.10), así que pasa al final de la página y el botón de IA queda flotante.
 */
function BottomNav({ large }: { large: boolean }) {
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

  return (
    <>
      {large && <AiButton mode="bar-large" />}
      <nav ref={ref} aria-label="Principal" className={large ? "border-t-2 bg-card pb-24" : "fixed inset-x-0 bottom-0 z-40 border-t-2 bg-card pb-[env(safe-area-inset-bottom)]"}>
        <ul className={cn("mx-auto grid max-w-2xl items-stretch gap-1 px-2 py-1.5", large ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-5")} role="list">
          <NavItems mode={large ? "bar-large" : "bar"} />
          {!large && <li><AiButton mode="bar" /></li>}
        </ul>
      </nav>
    </>
  )
}

/** Tablet (riel angosto) y escritorio (barra lateral): marca, navegación, IA y accesibilidad. */
function SideNav({ layout }: { layout: Exclude<Layout, "mobile"> }) {
  const sidebar = layout === "desktop"
  const mode: NavMode = sidebar ? "sidebar" : "rail"

  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--nav-h", "0px")
  }, [])

  return (
    <header
      className={cn(
        "sticky top-0 flex h-dvh shrink-0 flex-col gap-4 overflow-y-auto border-r-2 bg-card py-4",
        sidebar ? "w-64 px-4" : "w-32 items-stretch px-2",
      )}
    >
      <div className={sidebar ? "px-1" : "flex justify-center"}>
        <Brand compact={!sidebar} />
      </div>
      <nav aria-label="Principal">
        <ul className="flex flex-col gap-1" role="list">
          <NavItems mode={mode} />
        </ul>
      </nav>
      <AiButton mode={mode} />
      <div className="mt-auto">
        <NavLink
          to="/ajustes"
          className={({ isActive }) =>
            cn(
              "flex items-center rounded-xl border-2 font-semibold no-underline",
              itemClass[mode],
              isActive ? "border-primary bg-accent text-accent-foreground" : "border-border text-foreground hover:bg-muted",
            )
          }
        >
          <Accessibility className="size-6 shrink-0" aria-hidden="true" />
          <span className="[overflow-wrap:normal]">Accesibilidad</span>
        </NavLink>
      </div>
    </header>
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

const MAIN_WIDTH: Record<Layout, string> = {
  mobile: "max-w-2xl px-4 pt-4",
  tablet: "max-w-3xl px-6 pt-6",
  desktop: "max-w-6xl px-8 pt-8",
}

export function AppShell() {
  useRouteFocus()
  const reader = useReader()
  const app = useAppState()
  const { settings, layout } = useA11y()
  const mobile = layout === "mobile"
  const readerPad = reader.status !== "idle" ? "11rem" : "1.5rem"

  const main = (
    <main
      id="contenido"
      tabIndex={-1}
      className={cn("mx-auto w-full outline-none", MAIN_WIDTH[layout])}
      style={{ paddingBottom: mobile ? `calc(var(--nav-h, 5rem) + ${readerPad})` : readerPad === "1.5rem" ? "3rem" : readerPad }}
    >
      <Outlet />
    </main>
  )

  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <button type="button" className="skip-link" onClick={() => app.openAi()}>
        Abrir asistente de IA
      </button>
      {mobile ? (
        <>
          <header className="sticky top-0 z-30 in-data-[large-text=true]:static border-b bg-background/95 supports-backdrop-filter:backdrop-blur">
            <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-2">
              <Brand />
              <ButtonLink to="/ajustes" variant="outline" className="no-underline">
                <Accessibility aria-hidden="true" />
                <span className="in-data-[large-text=true]:sr-only">Accesibilidad</span>
              </ButtonLink>
            </div>
          </header>
          {main}
          <BottomNav large={settings.textScale >= 1.5} />
        </>
      ) : (
        <div className="flex min-h-dvh">
          <SideNav layout={layout} />
          <div className="min-w-0 flex-1">{main}</div>
        </div>
      )}
      <ReaderBar />
      <AiPanel />
      <EmergencyDialog />
    </>
  )
}
