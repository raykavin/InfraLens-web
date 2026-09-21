import type { Collection } from '@/api/types'

/** The newest collection before the current sample with a value: the gauge's "previous reading". */
export function previousReading(cols: Collection[], before: string | null, pick: (c: Collection) => number | null): number | null {
  const limit = before ? Date.parse(before) : Infinity
  const sorted = [...cols].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
  for (const c of sorted) {
    const v = pick(c)
    if (v != null && Date.parse(c.started_at) < limit) return v
  }
  return null
}
