import type { ReactNode } from 'react'
import { formatPercent } from '@/lib/format'
import { toneBg, usageTone } from '@/lib/status'
import { cn } from '@/lib/utils'

type Props = {
  label: ReactNode
  /** Accessible name when label is not plain text. */
  name?: string
  value: number | null
  warning: number
  critical: number
  /** Text after the value (e.g. free space); always visible, never only on hover. */
  detail?: ReactNode
  /** Last known value from an old sample: neutral bar and muted figure, so it never reads as live. */
  stale?: boolean
  className?: string
}

/**
 * Percentage bar with the warning/critical thresholds marked on the track.
 * The number is always printed; the fill is clamped to the track, the text
 * is not. Unknown values show "—" and an empty track.
 */
export function MetricBar({ label, name, value, warning, critical, detail, stale, className }: Props) {
  const tone = usageTone(value, warning, critical)
  const text = formatPercent(value)
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="min-w-0 truncate text-muted-foreground">{label}</span>
        <span className="num shrink-0">
          <span className={cn('font-semibold', (value == null || stale) && 'text-muted-foreground')}>{text}</span>
          {detail && <span className="text-muted-foreground"> · {detail}</span>}
        </span>
      </div>
      <div
        role="meter"
        aria-label={name ?? (typeof label === 'string' ? label : undefined)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value == null ? 'indisponível' : `${text}${stale ? ' (último valor conhecido)' : ''}; alerta em ${formatPercent(warning)}, crítico em ${formatPercent(critical)}`}
        className="relative mt-1.5 h-1.5 rounded-full bg-surface-3"
      >
        {value != null && (
          <div
            className={cn('absolute inset-y-0 left-0 rounded-full', stale ? 'bg-muted-foreground/40' : toneBg[tone])}
            style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
          />
        )}
        {[warning, critical].map((t, i) => (
          <span key={i} aria-hidden className="absolute -inset-y-0.5 w-px bg-muted-foreground/70" style={{ left: `${t}%` }} />
        ))}
      </div>
    </div>
  )
}
