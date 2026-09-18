import { OctagonAlert, TriangleAlert } from 'lucide-react'
import type { Severity } from '@/api/types'
import { severityLabel } from '@/lib/labels'
import { badgeClass, badgeIconClass } from '@/lib/status'
import { cn } from '@/lib/utils'

/** Alert severity: icon + text, never color alone. */
export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const critical = severity === 'critical'
  const Icon = critical ? OctagonAlert : TriangleAlert
  return (
    <span className={cn(badgeClass, className)}>
      <Icon aria-hidden className={cn(badgeIconClass, critical ? 'text-status-critical' : 'text-status-warning')} />
      {severityLabel[severity]}
    </span>
  )
}
