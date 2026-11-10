import { useCallback } from 'react'
import { getPreference, setPreference, usePreference } from './usePreferences'

const pick = <T extends string>(v: unknown, fallback: T, allowed: readonly T[]): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback

/** Reads a preference; anything missing or not allowed falls back to the default. */
export function readPreference<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  return pick(getPreference(key), fallback, allowed)
}

/**
 * A view preference (layout, density, theme) saved in the user's account
 * (see usePreferences). Only values from `allowed` are accepted back, so a
 * tampered or stale entry can't put the UI in an unknown state. Choosing the
 * default removes the key.
 */
export function usePersistentState<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const value = pick(usePreference(key), fallback, allowed)
  const set = useCallback((next: T) => setPreference(key, next === fallback ? null : next), [key, fallback])
  return [value, set] as const
}
