import { CircleCheck, CircleDashed, CircleHelp, CircleOff, CircleX, KeyRound, TriangleAlert } from 'lucide-react'
import type { Availability } from '@/api/types'
import { availabilityLabel } from '@/lib/labels'
import { badgeClass, badgeIconClass } from '@/lib/status'
import { cn } from '@/lib/utils'

const style: Record<Availability, { icon: typeof CircleCheck; color: string }> = {
  pending: { icon: CircleDashed, color: 'text-status-neutral' },
  up: { icon: CircleCheck, color: 'text-status-good' },
  degraded: { icon: TriangleAlert, color: 'text-status-serious' },
  unreachable: { icon: CircleX, color: 'text-status-critical' },
  auth_error: { icon: KeyRound, color: 'text-status-critical' },
  disabled: { icon: CircleOff, color: 'text-status-neutral' },
}

type Props = { state: Availability; className?: string }

/** Availability state: icon + text, never color alone. */
export function StateBadge({ state, className }: Props) {
  const s = style[state] ?? { icon: CircleHelp, color: 'text-status-neutral' }
  const Icon = s.icon
  return (
    <span className={cn(badgeClass, className)}>
      <Icon aria-hidden className={cn(badgeIconClass, s.color)} />
      {availabilityLabel[state] ?? state}
    </span>
  )
}
