import { useEffect, useId, useState, type ReactNode } from "react"
import { Minus, Plus, RotateCcw, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { LABELS, TEXT_SCALE_MAX, TEXT_SCALE_MIN, useA11y, type A11ySettings } from "@/lib/a11y-settings"
import { useAnnounce } from "@/lib/announcer"
import { getSpanishVoices, ttsSupported } from "@/lib/speech"

/** Grupo de opciones con <fieldset>/<legend> nativos para que el lector anuncie el grupo. */
function Choice<K extends keyof typeof LABELS>({
  legend,
  field,
  hint,
}: {
  legend: string
  field: K
  hint?: string
}) {
  const { settings, update } = useA11y()
  const announce = useAnnounce()
  const id = useId()
  const options = LABELS[field] as Record<string, string>
  return (
    <fieldset className="space-y-3 rounded-xl border p-4">
      <legend className="px-1 text-lg font-bold">{legend}</legend>
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
      <RadioGroup
        value={settings[field as keyof A11ySettings] as string}
        onValueChange={(v) => {
          const changes = update({ [field]: v } as Partial<A11ySettings>)
          if (changes.length) announce(`${changes.join(", ")}.`)
        }}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="gap-1"
      >
        {Object.entries(options).map(([value, label]) => (
          <Label
            key={value}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted has-data-checked:bg-accent has-data-checked:text-accent-foreground has-data-checked:font-bold"
          >
            <RadioGroupItem value={value} aria-labelledby={`${id}-${value}`} />
            <span id={`${id}-${value}`}>{label}</span>
          </Label>
        ))}
      </RadioGroup>
    </fieldset>
  )
}

function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
      <div>
        <Label htmlFor={id} id={`${id}-l`} className="text-lg font-bold">{label}</Label>
        <p id={`${id}-d`} className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} aria-labelledby={`${id}-l`} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-d`} className="mt-1" />
    </div>
  )
}

function Section({ title, level, children }: { title: string; level: 2 | 3; children: ReactNode }) {
  const H = level === 2 ? "h2" : "h3"
  const id = useId()
  return (
    <section className="space-y-3" aria-labelledby={id}>
      <H id={id} className="text-xl font-bold">{title}</H>
      {children}
    </section>
  )
}

export function TextSizeControl({ compact = false }: { compact?: boolean }) {
  const { settings, update } = useA11y()
  const announce = useAnnounce()
  const pct = Math.round(settings.textScale * 100)
  const set = (v: number) => {
    const c = update({ textScale: v })
    if (c.length) announce(`${c[0]}.`)
  }
  return (
    <div className="space-y-3">
      {!compact && <p className="text-lg font-bold" id="text-size-label">Tamaño del texto: {pct} %</p>}
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={() => set(settings.textScale - 0.1)} disabled={settings.textScale <= TEXT_SCALE_MIN} aria-label="Reducir texto">
          <Minus aria-hidden="true" />
        </Button>
        <Slider
          className="flex-1"
          min={TEXT_SCALE_MIN}
          max={TEXT_SCALE_MAX}
          step={0.1}
          value={[settings.textScale]}
          onValueChange={(v) => set(Array.isArray(v) ? v[0] : v)}
          thumbLabel="Tamaño del texto"
          valueText={(v) => `${Math.round(v * 100)} por ciento`}
        />
        <Button variant="outline" size="icon" onClick={() => set(settings.textScale + 0.1)} disabled={settings.textScale >= TEXT_SCALE_MAX} aria-label="Aumentar texto">
          <Plus aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

function VoiceControls() {
  const { settings, update } = useA11y()
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(getSpanishVoices)
  const selectId = useId()
  useEffect(() => {
    if (!ttsSupported) return
    const fn = () => setVoices(getSpanishVoices())
    window.speechSynthesis.addEventListener("voiceschanged", fn)
    return () => window.speechSynthesis.removeEventListener("voiceschanged", fn)
  }, [])
  if (!ttsSupported) return <p className="rounded-xl border p-4">Tu navegador no permite la lectura en voz alta.</p>
  return (
    <div className="space-y-4 rounded-xl border p-4">
      <div className="space-y-2">
        <p className="text-lg font-bold">Velocidad de la voz: {settings.ttsRate.toFixed(2)}×</p>
        <Slider
          min={0.5}
          max={2}
          step={0.25}
          value={[settings.ttsRate]}
          onValueChange={(v) => update({ ttsRate: Array.isArray(v) ? v[0] : v })}
          thumbLabel="Velocidad de la voz"
          valueText={(v) => `${v} por`}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={selectId} className="text-lg font-bold">Voz</Label>
        <select
          id={selectId}
          className="block min-h-11 w-full rounded-lg border-2 border-input bg-background px-3 text-base"
          value={settings.ttsVoice ?? ""}
          onChange={(e) => update({ ttsVoice: e.target.value || null })}
        >
          <option value="">Automática (español)</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
          ))}
        </select>
      </div>
    </div>
  )
}

export function A11yControls({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const { settings, update, undo, canUndo, reset } = useA11y()
  const announce = useAnnounce()
  const toggle = (patch: Partial<A11ySettings>) => {
    const c = update(patch)
    if (c.length) announce(`${c.join(", ")}.`)
  }
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!canUndo} onClick={() => { const r = undo(); announce(r?.length ? `Deshecho: ${r.join(", ")}.` : "Cambio deshecho.") }}>
          <Undo2 aria-hidden="true" /> Deshacer último cambio
        </Button>
        <Button variant="ghost" onClick={() => { reset(); announce("Ajustes restablecidos.") }}>
          <RotateCcw aria-hidden="true" /> Restablecer
        </Button>
      </div>

      {/* Consulta de contenedor: 2 columnas solo si hay espacio (página de ajustes en pantalla ancha), 1 en el panel */}
      <div className="@container">
      <div className="grid items-start gap-8 @3xl:grid-cols-2">
      <Section level={headingLevel} title="Lectura">
        <div className="rounded-xl border p-4"><TextSizeControl /></div>
        <Choice legend="Espaciado del texto" field="spacing" hint="El modo máximo usa los valores de WCAG 1.4.12: interlineado 1.5 o más, letras 0.12, palabras 0.16." />
        <Choice legend="Tipo de letra" field="font" hint="Atkinson Hyperlegible está diseñada para baja visión." />
      </Section>

      <Section level={headingLevel} title="Color y contraste">
        <Choice legend="Tema" field="theme" />
        <Choice legend="Daltonismo" field="cvd" hint="Cambia los colores de éxito, error y foco. Los estados siempre llevan icono y texto." />
      </Section>

      <Section level={headingLevel} title="Movimiento y distracciones">
        <Choice legend="Animaciones" field="motion" />
        <Toggle label="Pantalla simplificada" description="Oculta decoraciones e información secundaria." checked={settings.simple} onChange={(v) => toggle({ simple: v })} />
        <Toggle label="Foco reforzado" description="Hace más grueso el contorno al navegar con teclado o switch." checked={settings.focusStrong} onChange={(v) => toggle({ focusStrong: v })} />
      </Section>

      <Section level={headingLevel} title="Voz">
        <VoiceControls />
        <Toggle label="Leer respuestas del asistente" description="El asistente lee en voz alta cada respuesta." checked={settings.autoReadAi} onChange={(v) => toggle({ autoReadAi: v })} />
      </Section>
      </div>
      </div>

      <p className="text-sm text-muted-foreground">Tus ajustes se guardan en tu perfil de este dispositivo.</p>
    </div>
  )
}
