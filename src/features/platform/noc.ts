import type { PlatformState, ServerListItem } from '@/api/types'
import type { Thresholds } from '@/lib/status'

/**
 * Operational state of a server on the NOC wall, from its availability, its
 * CPU, memory and fullest disk against the thresholds, and its open alerts.
 * Ordered from the most to the least urgent.
 */
export const nocTiers = ['critical', 'unavailable', 'attention', 'normal', 'idle'] as const
export type NocTier = (typeof nocTiers)[number]

export type Resource = 'cpu' | 'memory' | 'disk'

/** Why a server is in its tier, as data the card words (never color alone). */
export type NocReason =
  | { kind: 'resource'; resource: Resource; value: number; limit: number; level: 'warning' | 'critical' }
  | { kind: 'alerts'; level: 'warning' | 'critical'; count: number }
  | { kind: 'state'; state: 'unreachable' | 'auth_error' | 'degraded' | 'pending' | 'disabled' }
  | { kind: 'stale' }

export type NocHealth = {
  tier: NocTier
  /** The worst resource relative to its critical threshold (1 = at the threshold); 0 without readings. */
  pressure: number
  reasons: NocReason[]
}

const resources: { key: Resource; pick: (s: ServerListItem) => number | null }[] = [
  { key: 'cpu', pick: (s) => s.status.cpu_percent },
  { key: 'memory', pick: (s) => s.status.memory_percent },
  { key: 'disk', pick: (s) => s.status.disk_max_percent },
]

/** Judges one server. */
export function nocHealth(s: ServerListItem, t: Thresholds): NocHealth {
  const st = s.status
  const reasons: NocReason[] = []
  if (st.state === 'disabled' || st.state === 'pending') {
    return { tier: 'idle', pressure: 0, reasons: [{ kind: 'state', state: st.state }] }
  }
  if (st.state === 'unreachable' || st.state === 'auth_error') {
    return { tier: 'unavailable', pressure: 0, reasons: [{ kind: 'state', state: st.state }] }
  }

  let pressure = 0
  let critical = false
  let attention = false
  for (const r of resources) {
    const value = r.pick(s)
    const limit = t[r.key]
    if (value == null || !limit) continue
    pressure = Math.max(pressure, value / limit.critical)
    if (value >= limit.critical) {
      critical = true
      reasons.push({ kind: 'resource', resource: r.key, value, limit: limit.critical, level: 'critical' })
    } else if (value >= limit.warning) {
      attention = true
      reasons.push({ kind: 'resource', resource: r.key, value, limit: limit.warning, level: 'warning' })
    }
  }
  if (s.open_criticals > 0) {
    critical = true
    reasons.push({ kind: 'alerts', level: 'critical', count: s.open_criticals })
  }
  if (s.open_warnings > 0) {
    attention = true
    reasons.push({ kind: 'alerts', level: 'warning', count: s.open_warnings })
  }
  if (st.state === 'degraded') {
    attention = true
    reasons.push({ kind: 'state', state: 'degraded' })
  }
  // Old readings can't vouch for a healthy server: someone should look.
  if (st.stale) {
    attention = true
    reasons.push({ kind: 'stale' })
  }
  // The most urgent reasons first: critical before warning.
  reasons.sort((a, b) => weight(b) - weight(a))
  return { tier: critical ? 'critical' : attention ? 'attention' : 'normal', pressure, reasons }
}

function weight(r: NocReason): number {
  if (r.kind === 'stale' || r.kind === 'state') return 1
  return r.level === 'critical' ? 3 : 2
}

/**
 * Pressure in steps of 5%, so a few tenths of CPU don't reshuffle the wall
 * at every refresh; within a step the order is alphabetical.
 */
function step(pressure: number): number {
  return Math.floor(pressure * 20)
}

const since = (iso: string | null) => (iso ? new Date(iso).getTime() : Number.POSITIVE_INFINITY)

/** The servers, most urgent first: by tier, then pressure (or outage length), then name. */
export function sortByUrgency<T extends ServerListItem>(servers: T[], t: Thresholds): (T & { health: NocHealth })[] {
  return servers
    .map((s) => ({ ...s, health: nocHealth(s, t) }))
    .sort((a, b) => {
      const tier = nocTiers.indexOf(a.health.tier) - nocTiers.indexOf(b.health.tier)
      if (tier !== 0) return tier
      if (a.health.tier === 'unavailable') {
        // The longest outage first.
        const down = since(a.status.first_failure_at) - since(b.status.first_failure_at)
        if (down !== 0) return down
      } else {
        const p = step(b.health.pressure) - step(a.health.pressure)
        if (p !== 0) return p
      }
      return a.name.localeCompare(b.name, 'pt-BR')
    })
}

/** How many servers are in each tier. */
export function countTiers(servers: { health: NocHealth }[]): Record<NocTier, number> {
  const out = { critical: 0, unavailable: 0, attention: 0, normal: 0, idle: 0 }
  for (const s of servers) out[s.health.tier]++
  return out
}

/** The state a tier shows (icon, label, tone); paused servers read as maintenance. */
export function tierState(tier: NocTier, s: ServerListItem): PlatformState {
  if (tier === 'idle') return s.status.state === 'disabled' ? 'maintenance' : 'unknown'
  return tier
}
