import { describe, expect, it } from 'vitest'
import type { Collection } from '@/api/types'
import { previousReading } from './readings'

// Partial fixture: previousReading only reads started_at and the picked field.
const col = (started_at: string, cpu: number | null): Collection => ({ started_at, cpu_percent: cpu }) as Collection

describe('previousReading', () => {
  it('takes the newest value before the current sample, skipping gaps', () => {
    const cols = [col('2026-06-01T12:03:00Z', 50), col('2026-06-01T12:02:00Z', null), col('2026-06-01T12:01:00Z', 30)]
    expect(previousReading(cols, '2026-06-01T12:03:00Z', (c) => c.cpu_percent)).toBe(30)
  })

  it('is null when nothing earlier has a value', () => {
    expect(previousReading([col('2026-06-01T12:03:00Z', 50)], '2026-06-01T12:03:00Z', (c) => c.cpu_percent)).toBeNull()
  })
})
