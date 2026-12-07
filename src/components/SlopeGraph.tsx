import { useId } from "react"

/** Gráfica de y = mx + b con descripción textual equivalente (WCAG 1.1.1). */
export function SlopeGraph({ slope, intercept, alt, description }: { slope: number; intercept: number; alt: string; description: string }) {
  const id = "g" + useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const S = 24 // px por unidad
  const R = 5 // rango -5..5
  const W = S * R * 2
  const toX = (x: number) => (x + R) * S
  const toY = (y: number) => (R - y) * S
  const x1 = -R, x2 = R
  const ticks = Array.from({ length: R * 2 + 1 }, (_, i) => i - R)

  return (
    <svg
      viewBox={`-8 -8 ${W + 16} ${W + 16}`}
      role="img"
      aria-labelledby={`${id}-t ${id}-d`}
      className="mx-auto w-full max-w-xs text-foreground"
    >
      <title id={`${id}-t`}>{alt}</title>
      <desc id={`${id}-d`}>{description}</desc>
      <clipPath id={`${id}-c`}><rect x={0} y={0} width={W} height={W} /></clipPath>
      {ticks.map((t) => (
        <g key={t} className="text-border" stroke="currentColor" strokeWidth={1}>
          <line x1={toX(t)} y1={0} x2={toX(t)} y2={W} />
          <line x1={0} y1={toY(t)} x2={W} y2={toY(t)} />
        </g>
      ))}
      {/* Ejes */}
      <line x1={0} y1={toY(0)} x2={W} y2={toY(0)} stroke="currentColor" strokeWidth={2} />
      <line x1={toX(0)} y1={0} x2={toX(0)} y2={W} stroke="currentColor" strokeWidth={2} />
      <text x={W - 4} y={toY(0) - 6} textAnchor="end" fontSize={14} fill="currentColor" fontWeight={700}>x</text>
      <text x={toX(0) + 6} y={14} fontSize={14} fill="currentColor" fontWeight={700}>y</text>
      {/* Triángulo de pendiente: avanza 1, sube m */}
      <path
        d={`M${toX(1)} ${toY(slope + intercept)} L${toX(2)} ${toY(slope + intercept)} L${toX(2)} ${toY(2 * slope + intercept)}`}
        fill="none"
        stroke="var(--ring)"
        strokeWidth={3}
        strokeDasharray="6 4"
      />
      <text x={toX(1.5)} y={toY(slope + intercept) + 18} textAnchor="middle" fontSize={13} fill="currentColor">1</text>
      <text x={toX(2) + 8} y={toY(1.5 * slope + intercept) + 4} fontSize={13} fill="currentColor">{slope}</text>
      {/* Recta */}
      <line x1={toX(x1)} y1={toY(slope * x1 + intercept)} x2={toX(x2)} y2={toY(slope * x2 + intercept)} stroke="var(--primary)" strokeWidth={4} clipPath={`url(#${id}-c)`} />
      {/* Ordenada al origen */}
      <circle cx={toX(0)} cy={toY(intercept)} r={6} fill="var(--primary)" stroke="var(--background)" strokeWidth={2} />
      <text x={toX(0) - 10} y={toY(intercept) + 5} textAnchor="end" fontSize={14} fill="currentColor" fontWeight={700}>(0, {intercept})</text>
    </svg>
  )
}
