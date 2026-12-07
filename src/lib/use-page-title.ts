import { useEffect } from "react"

/** Título de página único y descriptivo (WCAG 2.4.2). */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Aula LMS`
  }, [title])
}
