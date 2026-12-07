import { Mic, MicOff, Pause, Play, SkipBack, SkipForward, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useA11y } from "@/lib/a11y-settings"
import { useReader } from "@/lib/reader"
import { sttSupported } from "@/lib/speech"

const RATES = [0.75, 1, 1.25, 1.5, 2]

/** Barra flotante de lectura en voz alta: sobre la navegación inferior (móvil) o en la esquina inferior derecha. */
export function ReaderBar() {
  const r = useReader()
  const { settings, update } = useA11y()
  if (r.status === "idle") return null

  const seg = r.segments[r.index]
  const nextRate = RATES[(RATES.indexOf(settings.ttsRate) + 1) % RATES.length] ?? 1

  return (
    <section
      aria-label="Lectura en voz alta"
      className="fixed inset-x-0 bottom-[var(--nav-h)] z-40 mx-auto max-w-2xl px-3 pb-2 tablet:inset-x-auto tablet:right-4 tablet:bottom-4 tablet:mx-0 tablet:w-[min(28rem,calc(100vw-2rem))] tablet:p-0"
    >
      <div className="rounded-2xl border-2 border-primary bg-card p-3 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="font-bold">
            {r.status === "playing" ? "Leyendo en voz alta" : "Lectura en pausa"}
            <span className="sr-only">: {r.title}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {r.paragraphCount > 1 ? `Párrafo ${(seg?.paragraph ?? 0) + 1} de ${r.paragraphCount}` : r.title}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
          <Button variant="ghost" size="icon" onClick={r.prev} aria-label="Frase anterior"><SkipBack aria-hidden="true" /></Button>
          <Button size="icon-lg" onClick={r.toggle} aria-label={r.status === "playing" ? "Pausar" : "Continuar"}>
            {r.status === "playing" ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={r.next} aria-label="Frase siguiente"><SkipForward aria-hidden="true" /></Button>
          <Button variant="outline" onClick={() => update({ ttsRate: nextRate })} aria-label={`Velocidad ${settings.ttsRate}×. Cambiar a ${nextRate}×`}>
            {settings.ttsRate.toFixed(settings.ttsRate % 1 ? 2 : 1)}×
          </Button>
          {sttSupported && (
            <Button
              variant={r.voiceControl ? "default" : "outline"}
              size="icon"
              aria-pressed={r.voiceControl}
              aria-label="Control por voz"
              onClick={r.toggleVoiceControl}
            >
              {r.voiceControl ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={r.stop} aria-label="Detener lectura"><Square aria-hidden="true" /></Button>
        </div>
        {r.voiceControl && (
          <p className="mt-1 text-center text-sm text-muted-foreground">
            Di: «pausa», «sigue», «repite», «siguiente», «anterior», «más lento».
            {r.lastVoiceCommand && <> Último comando: <strong>{r.lastVoiceCommand}</strong>.</>}
          </p>
        )}
      </div>
    </section>
  )
}
