import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Filter and pagination state kept in the URL, so views can be shared and
 * survive reloads. Changing a filter resets the page to 1.
 */
export function useSearchState<K extends string>(defaults: Record<K, string>) {
  const [params, setParams] = useSearchParams()
  const values = {} as Record<K, string>
  for (const k of Object.keys(defaults) as K[]) values[k] = params.get(k) ?? defaults[k]
  const page = Math.max(1, Number(params.get('page')) || 1)

  const set = useCallback(
    (patch: Partial<Record<K | 'page', string>>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch) as [string, string | undefined][]) {
            if (v === undefined || v === '' || v === defaults[k as K]) next.delete(k)
            else next.set(k, v)
          }
          if (!('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams, defaults],
  )

  return { values, page, set }
}
