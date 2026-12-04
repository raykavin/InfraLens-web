import { describe, expect, it } from 'vitest'
import type { Availability, ServerListItem } from '@/api/types'
import { defaultThresholds } from '@/lib/status'
import { fullscreenZoom } from './hooks'
import { countTiers, nocHealth, sortByUrgency } from './noc'

const t = { ...defaultThresholds } // cpu/memory 85/95, disk 80/90

type Over = {
  state?: Availability
  cpu?: number | null
  mem?: number | null
  disk?: number | null
  stale?: boolean
  warnings?: number
  criticals?: number
  down?: string | null
}

/** A server as the API lists it, with only what the wall reads set. */
function server(name: string, o: Over = {}): ServerListItem {
  return {
    id: name.length,
    name,
    open_warnings: o.warnings ?? 0,
    open_criticals: o.criticals ?? 0,
    status: {
      state: o.state ?? 'up',
      stale: o.stale ?? false,
      cpu_percent: o.cpu === undefined ? 10 : o.cpu,
      memory_percent: o.mem === undefined ? 20 : o.mem,
      disk_max_percent: o.disk === undefined ? 30 : o.disk,
      first_failure_at: o.down ?? null,
    },
  } as unknown as ServerListItem // the rest of the item is not read by the rules
}

describe('nocHealth', () => {
  it('is critical when a resource reaches its critical threshold or a critical alert is open', () => {
    expect(nocHealth(server('a', { disk: 91 }), t)).toMatchObject({
      tier: 'critical',
      reasons: [{ kind: 'resource', resource: 'disk', level: 'critical', limit: 90 }],
    })
    expect(nocHealth(server('a', { criticals: 1 }), t).tier).toBe('critical')
  })

  it('needs attention at a warning threshold, a warning alert, degraded collections or stale readings', () => {
    expect(nocHealth(server('a', { mem: 86 }), t).tier).toBe('attention')
    expect(nocHealth(server('a', { warnings: 2 }), t).tier).toBe('attention')
    expect(nocHealth(server('a', { state: 'degraded' }), t).tier).toBe('attention')
    expect(nocHealth(server('a', { stale: true }), t)).toMatchObject({ tier: 'attention', reasons: [{ kind: 'stale' }] })
  })

  it('tells unavailable and idle servers apart from healthy ones', () => {
    expect(nocHealth(server('a', { state: 'unreachable' }), t).tier).toBe('unavailable')
    expect(nocHealth(server('a', { state: 'auth_error' }), t).tier).toBe('unavailable')
    expect(nocHealth(server('a', { state: 'disabled' }), t).tier).toBe('idle')
    expect(nocHealth(server('a', { state: 'pending', cpu: null, mem: null, disk: null }), t).tier).toBe('idle')
    expect(nocHealth(server('a'), t)).toMatchObject({ tier: 'normal', reasons: [] })
  })

  it('lists critical reasons before warnings and measures pressure against the critical threshold', () => {
    const h = nocHealth(server('a', { cpu: 90, disk: 95 }), t)
    expect(h.reasons.map((r) => (r.kind === 'resource' ? `${r.resource}:${r.level}` : r.kind))).toEqual(['disk:critical', 'cpu:warning'])
    expect(h.pressure).toBeCloseTo(95 / 90)
  })
})

describe('sortByUrgency', () => {
  it('puts critical first, then unavailable, attention, normal and idle', () => {
    const order = sortByUrgency(
      [
        server('normal'),
        server('idle', { state: 'disabled' }),
        server('attention', { cpu: 88 }),
        server('down', { state: 'unreachable', down: '2026-12-11T10:00:00Z' }),
        server('critical', { mem: 97 }),
      ],
      t,
    ).map((s) => s.name)
    expect(order).toEqual(['critical', 'down', 'attention', 'normal', 'idle'])
  })

  it('orders each tier by resource pressure, the longest outage first among unavailable servers', () => {
    const order = sortByUrgency(
      [
        server('low', { cpu: 20 }),
        server('high', { disk: 75 }),
        server('mid', { mem: 60 }),
        server('down-recent', { state: 'unreachable', down: '2026-12-11T11:00:00Z' }),
        server('down-old', { state: 'unreachable', down: '2026-12-11T09:00:00Z' }),
      ],
      t,
    ).map((s) => s.name)
    expect(order).toEqual(['down-old', 'down-recent', 'high', 'mid', 'low'])
  })

  it('keeps the order steady for small changes: within a 5% step, alphabetical', () => {
    const a = sortByUrgency([server('beta', { cpu: 41.3 }), server('alfa', { cpu: 40.1 })], t).map((s) => s.name)
    const b = sortByUrgency([server('beta', { cpu: 40.2 }), server('alfa', { cpu: 41.4 })], t).map((s) => s.name)
    expect(a).toEqual(['alfa', 'beta'])
    expect(b).toEqual(a)
  })

  it('counts the servers of each tier', () => {
    const list = sortByUrgency([server('a', { cpu: 99 }), server('b'), server('c'), server('d', { state: 'pending' })], t)
    expect(countTiers(list)).toEqual({ critical: 1, unavailable: 0, attention: 0, normal: 2, idle: 1 })
  })
})

describe('fullscreenZoom', () => {
  it('keeps the wall as laid out up to 1700 px, then scales with the screen up to twice', () => {
    expect(fullscreenZoom(1366)).toBe(1)
    expect(fullscreenZoom(1920)).toBe(1.13)
    expect(fullscreenZoom(2560)).toBe(1.51)
    expect(fullscreenZoom(3840)).toBe(2)
    expect(fullscreenZoom(7680)).toBe(2)
  })
})
