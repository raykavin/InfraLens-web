import { cn } from '@/lib/utils'

export type AvailabilityState = 'up' | 'degraded' | 'down' | 'none'
type Item = { key: string; state: AvailabilityState; label: string }

const tone: Record<AvailabilityState, string> = {
  up: 'bg-status-good',
  degraded: 'bg-status-warning',
  down: 'bg-status-critical',
  none: 'bg-muted',
}
const stateLabel: Record<AvailabilityState, string> = {
  up: 'Disponível',
  degraded: 'Falhas de coleta',
  down: 'Indisponível',
  none: 'Sem observação',
}

/**
 * Availability by interval as thin segments. Each segment names its period
 * and state (tooltip and accessible label); "no observation" is grey, never
 * green or red, and a legend below repeats the states present as text.
 */
export function AvailabilityBar({ items, summary, className }: { items: Item[]; summary: string; className?: string }) {
  const present = (Object.keys(tone) as AvailabilityState[]).filter((s) => items.some((i) => i.state === s))
  return (
    <div className={cn('space-y-2', className)}>
      <ul aria-label={summary} className="flex h-7 items-stretch gap-[3px]">
        {items.map((i) => (
          <li key={i.key} title={i.label} aria-label={i.label} className={cn('min-w-[3px] flex-1 rounded-[3px]', tone[i.state])} />
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-hidden>
        {present.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn('inline-block size-2 rounded-[2px]', tone[s])} />
            {stateLabel[s]}
          </span>
        ))}
      </p>
    </div>
  )
}
