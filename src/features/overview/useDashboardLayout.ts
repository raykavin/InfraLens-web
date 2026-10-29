import { useCallback, useMemo } from 'react'
import { setPreference, usePreference } from '@/hooks/usePreferences'
import { defaultLayout, sanitizeLayout, type DashboardLayout } from './dashboardLayout'

const KEY = 'overview.layout'

/** The overview layout, saved in the user's account: every browser shows the same panel. */
export function useDashboardLayout() {
  const stored = usePreference(KEY)
  const layout = useMemo(() => (stored === undefined ? defaultLayout() : sanitizeLayout(stored)), [stored])
  const update = useCallback((next: DashboardLayout) => setPreference(KEY, next), [])
  const reset = useCallback(() => setPreference(KEY, null), [])
  return { layout, update, reset }
}
