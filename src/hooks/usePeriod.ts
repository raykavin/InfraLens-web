import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePersistentState } from './usePersistentState'

export const periodPresets = { '1h': 3600e3, '24h': 86400e3, '7d': 7 * 86400e3 } as const
export type PeriodRange = keyof typeof periodPresets | 'custom'
export const chartPeriods = ['1h', '24h', '7d'] as const

/** The user's default chart period (Minha conta). */
export function useDefaultPeriod() {
  return usePersistentState<(typeof chartPeriods)[number]>('charts.period', '24h', chartPeriods)
}

const minute = () => Math.floor(Date.now() / 60_000) * 60_000

/** datetime-local value (local time) for an epoch. */
export const toLocalInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

/**
 * The period of a history view, kept in the URL (range, from, to) so it
 * survives reloads, is shared by every chart of the page and can be opened
 * from an alert or incident link. Without one, the user's default period
 * applies. Preset windows end now and move once a minute; a custom window
 * stays fixed.
 */
export function usePeriod() {
  const [defaultRange] = useDefaultPeriod()
  const [params, setParams] = useSearchParams()
  const raw = params.get('range')
  const range: PeriodRange = raw === 'custom' || (raw && raw in periodPresets) ? (raw as PeriodRange) : defaultRange
  const [now, setNow] = useState(minute)
  useEffect(() => {
    if (range === 'custom') return
    const t = setInterval(() => setNow(minute()), 60_000)
    return () => clearInterval(t)
  }, [range])

  const customFrom = Date.parse(params.get('from') ?? '')
  const customTo = Date.parse(params.get('to') ?? '')
  const from = range === 'custom' ? customFrom : now - periodPresets[range]
  const to = range === 'custom' ? customTo : now
  const valid = Number.isFinite(from) && Number.isFinite(to) && from < to

  const update = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(patch)) {
          if (v === null) next.delete(k)
          else next.set(k, v)
        }
        return next
      },
      { replace: true },
    )

  return {
    range,
    from: new Date(valid ? from : 0),
    to: new Date(valid ? to : 0),
    valid,
    setRange: (r: PeriodRange) =>
      r === 'custom'
        ? update({ range: 'custom', from: new Date(valid ? from : now - periodPresets['24h']).toISOString(), to: new Date(valid ? to : now).toISOString() })
        : update({ range: r === defaultRange ? null : r, from: null, to: null }),
    setCustom: (f: Date, t: Date) => update({ range: 'custom', from: f.toISOString(), to: t.toISOString() }),
  }
}

/** Query string that opens a history view on [from, to] (alert and incident links). */
export function periodQuery(from: Date | string, to: Date | string): string {
  return new URLSearchParams({ range: 'custom', from: new Date(from).toISOString(), to: new Date(to).toISOString() }).toString()
}
