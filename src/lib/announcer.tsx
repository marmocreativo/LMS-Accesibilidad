import { createContext, useCallback, useContext, useState, type ReactNode } from "react"

type Politeness = "polite" | "assertive"
type Announce = (message: string, politeness?: Politeness) => void

const AnnouncerContext = createContext<Announce>(() => {})

/**
 * Regiones vivas globales para mensajes de estado (WCAG 4.1.3).
 * Se alterna un sufijo invisible para que los lectores de pantalla
 * repitan mensajes idénticos.
 */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [polite, setPolite] = useState("")
  const [assertive, setAssertive] = useState("")

  const announce = useCallback<Announce>((message, politeness = "polite") => {
    const set = politeness === "assertive" ? setAssertive : setPolite
    set("")
    window.setTimeout(() => set(message), 60)
  }, [])

  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {polite}
      </div>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">
        {assertive}
      </div>
    </AnnouncerContext.Provider>
  )
}

export const useAnnounce = () => useContext(AnnouncerContext)
