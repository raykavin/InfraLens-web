import { api } from '@/api/client'
import type {
  Container,
  ContainerDetail,
  ContainerHistory,
  ContainerPolicy,
  ContainerTrendPoint,
  Page,
  PageRequest,
  Server,
  ServerDocker,
  Trends,
} from '@/api/types'

export type ContainerSort = 'name' | 'server' | 'state' | 'cpu' | 'memory' | 'restarts' | 'last_seen'

export type ContainerSearch = {
  server_id?: number
  query?: string
  states?: string[]
  health?: string
  include_removed?: boolean
  problems_only?: boolean
  sort?: ContainerSort
  order?: 'asc' | 'desc'
  page: PageRequest
}

export const searchContainers = (req: ContainerSearch, signal?: AbortSignal) =>
  api.post<Page<Container>>('/containers/search', req, signal)
export const getContainer = (id: number, signal?: AbortSignal) => api.get<ContainerDetail>(`/containers/${id}`, signal)
export const getServerDocker = (id: number, signal?: AbortSignal) => api.get<ServerDocker>(`/servers/${id}/docker`, signal)
export const setServerDocker = (id: number, enabled: boolean) => api.patch<Server>(`/servers/${id}/docker`, { enabled })
export const setContainerPolicy = (id: number, body: ContainerPolicy) =>
  api.patch<ContainerPolicy>(`/containers/${id}/policy`, body)

export function getContainerHistory(id: number, from: Date, to: Date, signal?: AbortSignal) {
  const q = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })
  return api.get<ContainerHistory>(`/containers/${id}/history?${q.toString()}`, signal)
}

export const getContainerTrends = (ids: number[], minutes: number, signal?: AbortSignal) =>
  api.post<Trends<ContainerTrendPoint>>('/containers/trends', { ids, minutes }, signal)
