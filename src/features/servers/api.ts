import { api } from '@/api/client'
import type {
  ConnectionResult,
  History,
  HostKeyCheck,
  Page,
  PageRequest,
  Server,
  ServerDetail,
  ServerInput,
  ServerListItem,
} from '@/api/types'

export type ServerSort = 'name' | 'state' | 'cpu' | 'memory' | 'disk' | 'last_collection' | 'created_at'

export type ServerSearch = {
  query?: string
  states?: string[]
  tags?: string[]
  credential_id?: number
  include_archived?: boolean
  archived_only?: boolean
  problems_only?: boolean
  severity?: string
  sort?: ServerSort
  order?: 'asc' | 'desc'
  page: PageRequest
}

export const searchServers = (req: ServerSearch, signal?: AbortSignal) =>
  api.post<Page<ServerListItem>>('/servers/search', req, signal)
export const getServer = (id: number, signal?: AbortSignal) => api.get<ServerDetail>(`/servers/${id}`, signal)
export const listServerTags = (signal?: AbortSignal) => api.get<string[]>('/servers/tags', signal)
export const createServer = (body: ServerInput) => api.post<Server>('/servers', body)
export const updateServer = (id: number, body: ServerInput) => api.patch<Server>(`/servers/${id}`, body)
export const setMonitoring = (id: number, enabled: boolean) =>
  api.patch<Server>(`/servers/${id}/monitoring`, { enabled })
export const setArchived = (id: number, enabled: boolean) => api.patch<Server>(`/servers/${id}/archive`, { enabled })
export const scanHostKey = (id: number) => api.post<HostKeyCheck>(`/servers/${id}/host-key/scan`)
export const trustHostKey = (id: number, fingerprint: string) =>
  api.post<Server>(`/servers/${id}/host-key/trust`, { fingerprint })
export const testConnection = (id: number) => api.post<ConnectionResult>(`/servers/${id}/test-connection`)

export function getHistory(id: number, from: Date, to: Date, signal?: AbortSignal, maxPoints?: number) {
  const q = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })
  if (maxPoints) q.set('max_points', String(maxPoints))
  return api.get<History>(`/servers/${id}/history?${q.toString()}`, signal)
}
