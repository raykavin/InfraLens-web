import { CircleCheck, CircleMinus, CircleX, Clock, LoaderCircle, type LucideIcon } from 'lucide-react'
import type { DeliveryStatus } from '@/api/types'
import { deliveryStatusLabel } from '@/lib/labels'
import { badgeClass, badgeIconClass } from '@/lib/status'

const look: Record<DeliveryStatus, { icon: LucideIcon; tone: string }> = {
  pending: { icon: Clock, tone: 'text-status-neutral' },
  processing: { icon: LoaderCircle, tone: 'text-status-neutral' },
  accepted: { icon: CircleCheck, tone: 'text-status-good' },
  failed: { icon: CircleX, tone: 'text-status-critical' },
  exhausted: { icon: CircleX, tone: 'text-status-critical' },
  suppressed: { icon: CircleMinus, tone: 'text-status-warning' },
}

/** A delivery's state, always with icon and text. */
export function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  const { icon: Icon, tone } = look[status] ?? look.pending
  return (
    <span className={badgeClass}>
      <Icon aria-hidden className={`${badgeIconClass} ${tone}`} /> {deliveryStatusLabel[status] ?? status}
    </span>
  )
}
