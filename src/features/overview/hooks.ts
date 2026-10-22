import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { usePersistentState } from '@/hooks/usePersistentState'
import type { Overview, TrendPoint, Trends } from '@/api/types'

export function useOverview() {
  return useQuery({ queryKey: ['overview'], queryFn: ({ signal }) => api.get<Overview>('/overview', signal) })
}

/** CPU and memory sparklines of every server in one request (never one per card). */
export function useServerTrends(minutes = 60) {
  return useQuery({
    queryKey: ['server-trends', minutes],
    // A bucket closes once a minute; refetching on every collection event would storm with many servers.
    refetchInterval: 60_000,
    queryFn: ({ signal }) => api.get<Trends<TrendPoint>>(`/servers/trends?minutes=${minutes}`, signal),
    placeholderData: keepPreviousData,
  })
}

export const serverViews = ['grid', 'table'] as const
export const serverDensities = ['comfortable', 'compact'] as const

/** The overview board's view and density, saved in the user's account (also set in Minha conta). */
export const useServerView = () => usePersistentState('overview.view', 'grid', serverViews)
export const useServerDensity = () => usePersistentState('overview.density', 'comfortable', serverDensities)
