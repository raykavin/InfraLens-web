import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Alert, AlertDetail, Page, PageRequest } from '@/api/types'

export type AlertSearch = {
  server_id?: number
  status?: string
  severity?: string
  kind?: string
  /** Container identity key; scopes Docker alerts to one container. */
  resource?: string
  query?: string
  page: PageRequest
}

export function useAlerts(req: AlertSearch) {
  return useQuery({
    queryKey: ['alerts', req],
    queryFn: ({ signal }) => api.post<Page<Alert>>('/alerts/search', req, signal),
    placeholderData: keepPreviousData,
  })
}

export function useAlert(id: number | undefined) {
  return useQuery({
    queryKey: ['alert', id],
    queryFn: ({ signal }) => api.get<AlertDetail>(`/alerts/${id ?? 0}`, signal),
    enabled: id !== undefined,
  })
}
