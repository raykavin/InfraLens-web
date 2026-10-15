import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Incident, Page, PageRequest } from '@/api/types'

export type IncidentSearch = {
  server_id?: number
  status?: string
  cause?: string
  from?: string
  to?: string
  page: PageRequest
}

export function useIncidents(req: IncidentSearch) {
  return useQuery({
    queryKey: ['incidents', req],
    queryFn: ({ signal }) => api.post<Page<Incident>>('/incidents/search', req, signal),
    placeholderData: keepPreviousData,
  })
}
