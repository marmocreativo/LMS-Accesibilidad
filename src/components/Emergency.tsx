import { useState } from "react"
import { HeartHandshake, MapPin, Phone, ShieldAlert, UserRound, Wrench, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { EmergencyKind } from "@/lib/agent"
import { useAnnounce } from "@/lib/announcer"
import { useAppState } from "@/lib/app-state"

interface ToolInfo {
  kind: EmergencyKind
  title: string
  subtitle: string
  icon: LucideIcon
  confirmTitle: string
  confirmText: string
  confirmLabel: string
  danger?: boolean
}

const TRUSTED_CONTACT = "Mamá"
const SUPPORT_LINE = "800 911 2000"

export const TOOLS: ToolInfo[] = [
  {
    kind: "llamar_911", title: "Llamada de emergencia", subtitle: "Marca al 911 · te pide confirmar", icon: Phone, danger: true,
    confirmTitle: "¿Llamar al 911?", confirmText: "Se abrirá el marcador de tu teléfono con el número 911.", confirmLabel: "Sí, llamar al 911",
  },
  {
    kind: "avisar_contacto", title: "Avisar a contacto de confianza", subtitle: `Envía un aviso a ${TRUSTED_CONTACT}`, icon: UserRound,
    confirmTitle: `¿Avisar a ${TRUSTED_CONTACT}?`, confirmText: `Se enviará: «Necesito ayuda. Te escribo desde la app de la escuela.»`, confirmLabel: "Sí, enviar aviso",
  },
  {
    kind: "compartir_ubicacion", title: "Compartir mi ubicación", subtitle: "Con tu contacto de confianza", icon: MapPin,
    confirmTitle: "¿Compartir tu ubicación?", confirmText: `Tu navegador te pedirá permiso. Luego se enviará tu ubicación a ${TRUSTED_CONTACT}.`, confirmLabel: "Sí, compartir",
  },
  {
    kind: "linea_apoyo", title: "Línea de apoyo emocional", subtitle: `Línea de la Vida · ${SUPPORT_LINE}`, icon: HeartHandshake,
    confirmTitle: "¿Llamar a la Línea de la Vida?", confirmText: `Atención gratuita y confidencial las 24 horas: ${SUPPORT_LINE}.`, confirmLabel: "Sí, llamar",
  },
  {
    kind: "soporte_tecnico", title: "Soporte técnico", subtitle: "Problemas con la app o tu cuenta", icon: Wrench,
    confirmTitle: "¿Abrir un reporte de soporte?", confirmText: "Se enviará un reporte a soporte técnico de tu escuela con la pantalla actual.", confirmLabel: "Sí, enviar reporte",
  },
]

export function EmergencyTools() {
  const { requestEmergency, setAiOpen } = useAppState()
  return (
    <div className="space-y-3">
      <ul className="space-y-2" role="list">
        {TOOLS.map((t) => (
          <li key={t.kind}>
            <Button
              variant={t.danger ? "destructive" : "outline"}
              className="h-auto w-full justify-start gap-4 px-4 py-3 text-left"
              onClick={() => { setAiOpen(false); requestEmergency(t.kind) }}
              aria-haspopup="dialog"
            >
              <t.icon className="size-6" aria-hidden="true" />
              <span className="flex flex-col items-start">
                <span className="text-lg">{t.title}</span>
                <span className="text-sm font-normal">{t.subtitle}</span>
              </span>
            </Button>
          </li>
        ))}
      </ul>
      <p className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm">
        <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        El asistente nunca llama ni comparte tu ubicación sin tu confirmación.
      </p>
    </div>
  )
}

/** Diálogo global de confirmación (WCAG 3.3.4: prevención de errores en acciones importantes). */
export function EmergencyDialog() {
  const { emergency, clearEmergency } = useAppState()
  const announce = useAnnounce()
  const [result, setResult] = useState<string | null>(null)
  const tool = TOOLS.find((t) => t.kind === emergency?.kind)

  const confirm = () => {
    if (!tool) return
    switch (tool.kind) {
      case "llamar_911":
        window.location.href = "tel:911"
        setResult("Abriendo el marcador con el 911.")
        break
      case "linea_apoyo":
        window.location.href = `tel:${SUPPORT_LINE.replace(/\s/g, "")}`
        setResult(`Abriendo el marcador con la Línea de la Vida, ${SUPPORT_LINE}.`)
        break
      case "avisar_contacto":
        setResult(`Aviso enviado a ${TRUSTED_CONTACT}. (Simulado en este prototipo.)`)
        break
      case "soporte_tecnico":
        setResult("Reporte enviado a soporte técnico. Te responderán en Mensajes. (Simulado.)")
        break
      case "compartir_ubicacion":
        if (!navigator.geolocation) { setResult("Tu dispositivo no permite obtener la ubicación."); break }
        setResult("Obteniendo tu ubicación…")
        navigator.geolocation.getCurrentPosition(
          (p) => {
            const msg = `Ubicación enviada a ${TRUSTED_CONTACT}: ${p.coords.latitude.toFixed(4)}, ${p.coords.longitude.toFixed(4)}. (Simulado.)`
            setResult(msg); announce(msg)
          },
          () => { const m = "No se pudo obtener la ubicación. Revisa el permiso del navegador."; setResult(m); announce(m, "assertive") },
          { timeout: 10000 },
        )
        return
    }
  }

  return (
    <Dialog
      open={!!tool}
      onOpenChange={(open) => { if (!open) { clearEmergency(); setResult(null) } }}
      key={emergency?.kind}
    >
      {tool && (
        <DialogContent role="alertdialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{result ? tool.title : tool.confirmTitle}</DialogTitle>
            <DialogDescription>{result ? "" : tool.confirmText}</DialogDescription>
          </DialogHeader>
          {result ? (
            <p role="status" className="text-lg font-bold">{result}</p>
          ) : (
            emergency?.reason && <p className="text-sm text-muted-foreground">Motivo detectado: «{emergency.reason}»</p>
          )}
          <DialogFooter>
            {result ? (
              <DialogClose render={<Button />}>Entendido</DialogClose>
            ) : (
              <>
                <DialogClose render={<Button variant="outline" />}>Cancelar</DialogClose>
                <Button variant={tool.danger ? "destructive" : "default"} onClick={confirm}>{tool.confirmLabel}</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}
