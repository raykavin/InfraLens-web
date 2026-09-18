import { formatPercent } from '@/lib/format'
import { cn } from '@/lib/utils'

type Props = { value: number | null; label: string; warning?: number; critical?: number; className?: string }

/** Percentage as text plus a thin bar; the number is always visible. */
export function UsageMeter({ value, label, warning = 80, critical = 90, className }: Props) {
  const level = value == null ? 'none' : value >= critical ? 'critical' : value >= warning ? 'warning' : 'ok'
  return (
    <div className={cn('min-w-20 space-y-1', className)}>
      <span className="text-sm tabular-nums">{formatPercent(value)}</span>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value == null ? 'indisponível' : formatPercent(value)}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            'h-full rounded-full',
            level === 'critical' && 'bg-status-critical',
            level === 'warning' && 'bg-status-warning',
            level === 'ok' && 'bg-foreground/60',
          )}
          style={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%` }}
        />
      </div>
    </div>
  )
}
