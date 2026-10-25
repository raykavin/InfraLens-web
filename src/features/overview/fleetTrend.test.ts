import { describe, expect, it } from 'vitest'
import { fleetRows } from './fleetTrend'

describe('fleetRows', () => {
  it('averages and maxes the servers that reported, keeping empty buckets as gaps', () => {
    const rows = fleetRows({
      from: '',
      to: '',
      bucket_seconds: 120,
      series: {
        1: [
          { start: '2026-06-01T12:00:00Z', cpu: 10, mem: 50 },
          { start: '2026-06-01T12:02:00Z', cpu: null, mem: null },
        ],
        2: [
          { start: '2026-06-01T12:00:00Z', cpu: 30, mem: null },
          { start: '2026-06-01T12:02:00Z', cpu: null, mem: null },
        ],
      },
    })
    expect(rows[0]).toMatchObject({ attempts: 2, cpu: 20, cpuMax: 30, mem: 50, memMax: 50 })
    expect(rows[1]).toMatchObject({ attempts: 0, cpu: null, mem: null })
  })
})
