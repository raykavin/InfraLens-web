import { CircleCheck, CircleDashed, CircleHelp, CirclePause, CircleStop, CircleX, HeartPulse, RotateCw, Trash2 } from 'lucide-react'
import type { Container } from '@/api/types'
import { formatBytes, formatPercent, unavailable } from '@/lib/format'
import { containerStateLabel, healthLabel } from '@/lib/labels'
import { badgeClass, badgeIconClass } from '@/lib/status'
import { cn } from '@/lib/utils'

const stateStyle: Record<string, { icon: typeof CircleCheck; color: string }> = {
  running: { icon: CircleCheck, color: 'text-status-good' },
  exited: { icon: CircleStop, color: 'text-status-neutral' },
  restarting: { icon: RotateCw, color: 'text-status-serious' },
  paused: { icon: CirclePause, color: 'text-status-neutral' },
  created: { icon: CircleDashed, color: 'text-status-neutral' },
  dead: { icon: CircleX, color: 'text-status-critical' },
}

/** Container state: icon + text, never color alone. Removed wins over the last state. */
export function ContainerStateBadge({ c, className }: { c: Pick<Container, 'state' | 'removed_at'>; className?: string }) {
  const s = c.removed_at
    ? { icon: Trash2, color: 'text-status-neutral' }
    : (stateStyle[c.state] ?? { icon: CircleHelp, color: 'text-status-neutral' })
  const Icon = s.icon
  return (
    <span className={cn(badgeClass, className)}>
      <Icon aria-hidden className={cn(badgeIconClass, s.color)} />
      {c.removed_at ? 'Removido' : containerStateLabel(c.state)}
    </span>
  )
}

const healthColor: Record<string, string> = {
  healthy: 'text-status-good',
  unhealthy: 'text-status-critical',
  starting: 'text-status-warning',
}

/** Health only when the container has a healthcheck; showNone says so explicitly instead of hiding it. */
export function HealthBadge({ health, showNone, className }: { health: string; showNone?: boolean; className?: string }) {
  if (!health || health === 'none') return showNone ? <span className={cn('text-xs text-muted-foreground', className)}>Sem healthcheck</span> : null
  return (
    <span className={cn(badgeClass, 'text-xs', className)}>
      <HeartPulse aria-hidden className={cn(badgeIconClass, healthColor[health] ?? 'text-status-neutral')} />
      {healthLabel(health)}
    </span>
  )
}

/** CPU per CPU (may exceed 100%), with the capacity it can reach. */
export function CpuValue({ c }: { c: Container }) {
  if (c.cpu_percent == null) return <span className="text-muted-foreground">{unavailable}</span>
  return (
    <span className="num">
      {formatPercent(c.cpu_percent)}
      {c.cpu_capacity != null && <span className="block text-xs text-muted-foreground">de {formatPercent(c.cpu_capacity * 100)} possíveis</span>}
    </span>
  )
}

/** Used memory in bytes; percentage only against the container's own limit. */
export function MemoryValue({ c }: { c: Container }) {
  if (c.mem_used_bytes == null) return <span className="text-muted-foreground">{unavailable}</span>
  return (
    <span className="num">
      {formatBytes(c.mem_used_bytes)}
      <span className="block text-xs text-muted-foreground">
        {c.mem_limit_source === 'explicit'
          ? `${formatPercent(c.mem_percent)} de ${formatBytes(c.mem_limit_bytes)}`
          : `sem limite (host ${formatBytes(c.mem_limit_bytes)})`}
      </span>
    </span>
  )
}
