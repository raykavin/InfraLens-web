import type { Alert } from '@/api/types'
import { periodQuery } from '@/hooks/usePeriod'
import { formatNumber, formatPercent } from './format'

const percentKinds = new Set(['cpu', 'memory', 'swap', 'disk', 'inodes', 'container_cpu', 'container_memory'])
const countUnit: Record<string, string> = {
  unavailable: 'falhas',
  collection_failure: 'coletas',
  docker_collection: 'falhas',
  container_restarts: 'reinícios',
}

/** "92% / limite 90%" with the unit of the alert kind; state alerts have no numeric value. */
export function alertValue(a: Pick<Alert, 'kind' | 'value' | 'threshold'>): string {
  if (percentKinds.has(a.kind)) return `${formatPercent(a.value)} / limite ${formatPercent(a.threshold)}`
  const unit = countUnit[a.kind]
  return unit ? `${formatNumber(a.value)} ${unit} / limite ${formatNumber(a.threshold)}` : '—'
}

/** Seconds the alert has been (or was) open. */
export function alertSeconds(a: Pick<Alert, 'opened_at' | 'resolved_at'>, now = Date.now()): number {
  const end = a.resolved_at ? Date.parse(a.resolved_at) : now
  return Math.max(0, (end - Date.parse(a.opened_at)) / 1000)
}

/** Host failure vs container impact. */
export const alertScope = (a: Pick<Alert, 'kind'>): 'host' | 'container' =>
  a.kind.startsWith('container_') || a.kind === 'docker_collection' ? 'container' : 'host'

/**
 * Where to investigate: the container page for container alerts, otherwise
 * the server's Métricas tab on a window around the alert (30 min before,
 * until its end or now).
 */
export function alertHref(a: Alert, now = Date.now()): string {
  if (a.container_id != null) return `/containers/${a.container_id}?${periodQuery(...window(a, now))}`
  if (a.kind === 'unavailable' || a.kind === 'collection_failure') return `/servers/${a.server_id}?tab=incidents`
  return `/servers/${a.server_id}?tab=metrics&${periodQuery(...window(a, now))}`
}

function window(a: Alert, now: number): [Date, Date] {
  const from = Date.parse(a.opened_at) - 30 * 60_000
  const to = Math.min(now, (a.resolved_at ? Date.parse(a.resolved_at) : now) + 10 * 60_000)
  return [new Date(from), new Date(Math.max(to, from + 60 * 60_000))]
}
