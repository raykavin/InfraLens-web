import type { AvailabilityReport, History } from '@/api/types'

export type SegmentState = 'up' | 'degraded' | 'down' | 'none'
export type Segment = { start: number; end: number; state: SegmentState; attempts: number; failures: number }

export const segmentStateText: Record<SegmentState, string> = {
  up: 'Disponível',
  degraded: 'Falhas de coleta',
  down: 'Indisponível (incidente)',
  none: 'Sem observação',
}

/** Below this share of the window observed, there isn't enough history to state an availability. */
export const MIN_COVERAGE = 90

/**
 * One segment per history bucket: down when an availability incident
 * overlaps it, none when nothing was collected (not observed is not down),
 * degraded when collections failed without an incident, up otherwise.
 */
export function availabilitySegments(h: History): Segment[] {
  const size = h.bucket_seconds * 1000
  const spans = h.incidents.map((i) => [Date.parse(i.start), Date.parse(i.end)] as const)
  return h.metrics.map((m) => {
    const start = Date.parse(m.start)
    const end = start + size
    const down = spans.some(([s, e]) => s < end && e > start)
    const state: SegmentState = down ? 'down' : m.attempts === 0 ? 'none' : m.failures > 0 ? 'degraded' : 'up'
    return { start, end, state, attempts: m.attempts, failures: m.failures }
  })
}

/** Availability of a window, withheld (null) while the observed coverage is insufficient. */
export function windowAvailability(r: AvailabilityReport): { percent: number | null; insufficient: boolean } {
  const insufficient = r.availability_percent == null || r.coverage_percent < MIN_COVERAGE
  return { percent: insufficient ? null : r.availability_percent, insufficient }
}

/** Incidents in the window, mean time between them (over monitored up time) and their mean duration, in seconds. */
export function incidentStats(h: History): { count: number; mtbf: number | null; mttr: number | null } {
  const count = h.incidents.length
  if (count === 0) return { count, mtbf: null, mttr: null }
  const total = h.incidents.reduce((s, i) => s + (Date.parse(i.end) - Date.parse(i.start)) / 1000, 0)
  const up = h.availability.monitored_seconds - h.availability.down_seconds
  return { count, mtbf: up / count, mttr: total / count }
}
