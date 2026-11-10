import { configureFormat, isTimeZone } from '@/lib/format'
import { getPreference, usePreference } from './usePreferences'

function options(timeZone: unknown, order: unknown) {
  return {
    timeZone: typeof timeZone === 'string' && isTimeZone(timeZone) ? timeZone : undefined,
    dateOrder: order === 'iso' ? ('iso' as const) : ('br' as const),
  }
}

/** Applies the stored time zone and date order before the first render. */
export function applyStoredFormat() {
  configureFormat(options(getPreference('format.timeZone'), getPreference('format.date')))
}

/**
 * Applies the user's time zone and date order and returns a key that changes
 * with them, so the content can be rendered again with the new formatters.
 */
export function useFormatPreferences(): string {
  const o = options(usePreference('format.timeZone'), usePreference('format.date'))
  // Idempotent, and it must happen before the children format anything: done during render, not in an effect.
  configureFormat(o)
  return `${o.timeZone ?? ''}|${o.dateOrder}`
}
