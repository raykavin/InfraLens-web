import type { PlatformState } from '@/api/types'
import { platformStateLabel } from '@/lib/labels'
import { badgeClass, badgeIconClass } from '@/lib/status'
import { cn } from '@/lib/utils'
import { platformStateStyle } from './platformState'

type Props = { state: PlatformState; className?: string; iconClassName?: string }

/** An operational state as icon + label, like StateBadge for servers. */
export function PlatformStateMark({ state, className, iconClassName }: Props) {
  const s = platformStateStyle[state]
  const Icon = s.icon
  return (
    <span className={cn(badgeClass, className)}>
      <Icon aria-hidden className={cn(badgeIconClass, s.text, iconClassName)} />
      {platformStateLabel[state]}
    </span>
  )
}
