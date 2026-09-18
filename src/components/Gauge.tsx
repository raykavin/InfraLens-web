import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { formatWhen, formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import { cn } from '@/lib/utils'

type Band = 'normal' | 'warning' | 'critical'

type Props = {
  /** Resource name (CPU, Memória, Disco /var). */
  label: string
  value: number | null
  /** Previous reading, when known: drawn as a dot and compared below. */
  previous?: number | null
  /** Real alert thresholds: they define the operational bands of the arc. */
  warning: number
  critical: number
  /** Context under the value (e.g. "8 CPUs · iowait 0,3%"). */
  caption?: string
  /** When the value was measured. */
  at?: string | null
  className?: string
}

const bandLabel: Record<Band, string> = { normal: 'Normal', warning: 'Atenção', critical: 'Crítico' }
const bandTone: Record<Band, string> = {
  normal: 'var(--status-good)',
  warning: 'var(--status-warning)',
  critical: 'var(--status-critical)',
}

const gaugeBand = (v: number, warning: number, critical: number): Band =>
  v >= critical ? 'critical' : v >= warning ? 'warning' : 'normal'

// Half ring from 0 (left) to 100 (right) in a 200×100 box, radius 80.
const ARC = 'M 20 100 A 80 80 0 0 1 180 100'
const GAP = 1.4 // room between bands, in hundredths of the arc
const clamp = (v: number) => Math.min(100, Math.max(0, v))
const at = (pct: number) => {
  const a = Math.PI * (1 - clamp(pct) / 100)
  return { x: 100 + 80 * Math.cos(a), y: 100 - 80 * Math.sin(a) }
}

/**
 * Segmented half gauge for a 0-100% host metric, after XTrader's meter: the
 * bands come from the real thresholds, the current band is lit and named,
 * a knob marks the value and a dot the previous reading. Value, limits,
 * previous reading, change and time are all printed as text; the change is
 * neutral (up or down), never judged as better or worse.
 */
export function Gauge({ label, value, previous, warning, critical, caption, at: measuredAt, className }: Props) {
  const band = value == null ? null : gaugeBand(value, warning, critical)
  const ranges: { band: Band; from: number; to: number }[] = [
    { band: 'normal', from: 0, to: warning },
    { band: 'warning', from: warning, to: critical },
    { band: 'critical', from: critical, to: 100 },
  ]
  const raw = value != null && previous != null ? value - previous : null
  // Below display precision (0.1 p.p.) counts as unchanged, so it never reads "−0".
  const delta = raw == null ? null : Math.abs(raw) < 0.05 ? 0 : raw
  const knob = value == null ? null : at(value)
  const dot = value != null && previous != null ? at(previous) : null
  const DeltaIcon = delta == null || delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight

  return (
    <figure className={cn('flex min-w-0 flex-col gap-2', className)}>
      <div className="relative mx-auto w-full max-w-60">
        <svg viewBox="0 8 200 102" className="block w-full overflow-visible" aria-hidden focusable="false">
          {ranges.map((r, i) => {
            const start = i === 0 ? r.from : r.from + GAP / 2
            const end = i === ranges.length - 1 ? r.to : r.to - GAP / 2
            const lit = r.band === band
            return (
              <path
                key={r.band}
                d={ARC}
                pathLength={100}
                fill="none"
                strokeWidth={lit ? 14 : 11}
                strokeDasharray={`0 ${start} ${Math.max(0, end - start)} 100`}
                style={{
                  stroke: lit ? bandTone[r.band] : `color-mix(in srgb, ${bandTone[r.band]} 24%, var(--surface-3))`,
                  filter: lit ? `drop-shadow(0 0 5px color-mix(in srgb, ${bandTone[r.band]} 50%, transparent))` : undefined,
                }}
              />
            )
          })}
          {dot && <circle cx={dot.x} cy={dot.y} r="4.5" fill="var(--muted-foreground)" stroke="var(--card)" strokeWidth="2" />}
          {knob && band && <circle cx={knob.x} cy={knob.y} r="8" fill="var(--card)" stroke={bandTone[band]} strokeWidth="4" />}
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1.5">
          <p className={cn('num text-metric leading-none font-semibold tracking-tight', value == null && 'text-muted-foreground')}>
            {value == null ? '—' : formatNumber(value)}
            {value != null && <small className="ml-0.5 text-sm font-medium text-muted-foreground">%</small>}
          </p>
          {band ? (
            <span
              className="inline-flex h-5 items-center gap-1 rounded-full border px-2 text-2xs font-bold tracking-[0.09em] text-foreground uppercase"
              style={{
                borderColor: `color-mix(in srgb, ${bandTone[band]} 40%, transparent)`,
                background: `color-mix(in srgb, ${bandTone[band]} 12%, transparent)`,
              }}
            >
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: bandTone[band] }} />
              {bandLabel[band]}
            </span>
          ) : (
            <span className="text-xs font-semibold text-muted-foreground uppercase">Sem dados</span>
          )}
        </div>
      </div>
      <figcaption className="space-y-1 text-center">
        <span className="block text-sm font-semibold [overflow-wrap:anywhere]">{label}</span>
        <span className="num block text-xs text-muted-foreground">
          alerta {formatPercent(warning)} · crítico {formatPercent(critical)}
        </span>
        {caption && <span className="block text-xs text-muted-foreground">{caption}</span>}
      </figcaption>
      <meter
        className="sr-only"
        min={0}
        max={100}
        low={warning}
        high={critical}
        optimum={0}
        value={value ?? undefined}
        aria-label={`${label}: ${value == null ? 'indisponível' : `${formatPercent(value)}, ${bandLabel[band ?? 'normal'].toLowerCase()}`}; alerta em ${formatPercent(warning)}, crítico em ${formatPercent(critical)}`}
      />
      {(previous != null || measuredAt) && value != null && (
        <dl className="grid grid-cols-3 items-end gap-2 border-t border-dashed pt-2 text-xs">
          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 meta-label">
              <span aria-hidden className="inline-block size-2 rounded-full bg-muted-foreground" />
              Anterior
            </dt>
            <dd className="num mt-0.5">{previous == null ? '—' : formatPercent(previous)}</dd>
          </div>
          <div className="min-w-0 text-right">
            <dt className="meta-label">Variação</dt>
            <dd
              className="num mt-0.5 inline-flex items-center gap-0.5"
              title={delta == null ? undefined : delta > 0 ? 'Aumentou desde a leitura anterior' : delta < 0 ? 'Diminuiu desde a leitura anterior' : 'Igual à leitura anterior'}
            >
              {delta != null && <DeltaIcon aria-hidden className="size-3.5" />}
              {delta == null ? '—' : `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${formatNumber(Math.abs(delta))} p.p.`}
              {delta != null && <span className="sr-only">{delta > 0 ? ' (aumento)' : delta < 0 ? ' (redução)' : ''}</span>}
            </dd>
          </div>
          {measuredAt && (
            <div className="min-w-0 text-right">
              <dt className="meta-label">Medição</dt>
              <dd className="num mt-0.5">
                <time dateTime={measuredAt} title={formatDateTime(measuredAt)}>
                  {formatWhen(measuredAt)}
                </time>
              </dd>
            </div>
          )}
        </dl>
      )}
    </figure>
  )
}
