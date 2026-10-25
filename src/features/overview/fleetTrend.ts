import type { TrendPoint, Trends } from '@/api/types'
import type { ChartRow } from '@/components/TimeSeriesChart'

const stats = (values: (number | null)[]) => {
  const known = values.filter((v): v is number => v != null)
  if (known.length === 0) return { avg: null, max: null }
  return { avg: known.reduce((a, b) => a + b, 0) / known.length, max: Math.max(...known) }
}

/**
 * Fleet utilization per bucket: average and maximum CPU and memory across
 * the servers that have a sample in it. `attempts` is how many servers
 * reported; a bucket nobody reported stays a gap (null), never zero.
 */
export function fleetRows(t: Trends<TrendPoint>): ChartRow[] {
  const series = Object.values(t.series)
  const n = Math.max(0, ...series.map((s) => s.length))
  const rows: ChartRow[] = []
  for (let i = 0; i < n; i++) {
    const points = series.map((s) => s[i]).filter((p): p is TrendPoint => p != null)
    const start = points[0]?.start
    if (!start) continue
    const cpu = stats(points.map((p) => p.cpu))
    const mem = stats(points.map((p) => p.mem))
    rows.push({
      t: Date.parse(start),
      attempts: points.filter((p) => p.cpu != null || p.mem != null).length,
      cpu: cpu.avg,
      cpuMax: cpu.max,
      mem: mem.avg,
      memMax: mem.max,
    })
  }
  return rows
}
