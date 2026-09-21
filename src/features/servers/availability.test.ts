import { describe, expect, it } from 'vitest'
import type { History } from '@/api/types'
import { availabilitySegments, incidentStats, windowAvailability } from './availability'

// Partial fixture: only the fields the availability helpers read.
const history = (over: Partial<History>): History =>
  ({
    bucket_seconds: 1800,
    metrics: [],
    incidents: [],
    availability: { period_seconds: 86400, monitored_seconds: 86400, down_seconds: 0, unmonitored_seconds: 0, availability_percent: 100, coverage_percent: 100 },
    ...over,
  }) as History

const bucket = (start: string, attempts: number, failures = 0) => ({ start, attempts, failures }) as History['metrics'][number]

describe('availabilitySegments', () => {
  it('tells down (incident), degraded (failures), up and not observed apart', () => {
    const segs = availabilitySegments(
      history({
        metrics: [
          bucket('2026-06-01T10:00:00Z', 30),
          bucket('2026-06-01T10:30:00Z', 30, 2),
          bucket('2026-06-01T11:00:00Z', 30, 30),
          bucket('2026-06-01T11:30:00Z', 0),
        ],
        incidents: [{ id: 1, start: '2026-06-01T11:10:00Z', end: '2026-06-01T11:20:00Z', open: false }],
      }),
    )
    expect(segs.map((s) => s.state)).toEqual(['up', 'degraded', 'down', 'none'])
    expect(segs[0].end - segs[0].start).toBe(1_800_000)
  })
})

describe('windowAvailability', () => {
  it('withholds the percentage when the window is not observed enough', () => {
    const r = history({}).availability
    expect(windowAvailability(r)).toEqual({ percent: 100, insufficient: false })
    expect(windowAvailability({ ...r, coverage_percent: 20 })).toEqual({ percent: null, insufficient: true })
    expect(windowAvailability({ ...r, availability_percent: null, coverage_percent: 0 })).toEqual({ percent: null, insufficient: true })
  })
})

describe('incidentStats', () => {
  it('derives mean time between incidents and mean duration from the window', () => {
    const h = history({
      availability: { period_seconds: 86400, monitored_seconds: 86400, down_seconds: 1200, unmonitored_seconds: 0, availability_percent: 98.6, coverage_percent: 100 },
      incidents: [
        { id: 1, start: '2026-06-01T10:00:00Z', end: '2026-06-01T10:10:00Z', open: false },
        { id: 2, start: '2026-06-01T12:00:00Z', end: '2026-06-01T12:10:00Z', open: false },
      ],
    })
    expect(incidentStats(h)).toEqual({ count: 2, mtbf: (86400 - 1200) / 2, mttr: 600 })
    expect(incidentStats(history({}))).toEqual({ count: 0, mtbf: null, mttr: null })
  })
})
