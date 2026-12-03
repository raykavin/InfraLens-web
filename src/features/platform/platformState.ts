import { CircleCheck, CircleHelp, CircleX, OctagonAlert, TriangleAlert, Wrench, type LucideIcon } from 'lucide-react'
import type { PlatformState, PlatformVerdict } from '@/api/types'

/** Icon and tones of each operational state: the icon and the label carry it, never color alone. */
export const platformStateStyle: Record<PlatformState, { icon: LucideIcon; text: string; rail: string }> = {
  normal: { icon: CircleCheck, text: 'text-status-good', rail: 'border-l-status-good' },
  attention: { icon: TriangleAlert, text: 'text-status-warning', rail: 'border-l-status-warning' },
  critical: { icon: OctagonAlert, text: 'text-status-critical', rail: 'border-l-status-critical' },
  unavailable: { icon: CircleX, text: 'text-status-critical', rail: 'border-l-status-critical' },
  maintenance: { icon: Wrench, text: 'text-info', rail: 'border-l-info' },
  unknown: { icon: CircleHelp, text: 'text-status-neutral', rail: 'border-l-status-neutral' },
}

/** What is shown when the data is too old to tell anything: never the last known (maybe healthy) state. */
export const staleVerdict: PlatformVerdict = { state: 'unknown', reasons: ['stale'] }

/** The verdict to show: unknown while the data is stale. */
export function shown(v: PlatformVerdict, stale: boolean): PlatformVerdict {
  return stale ? staleVerdict : v
}
