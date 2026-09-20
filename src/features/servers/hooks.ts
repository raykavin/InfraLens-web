import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ServerInput } from '@/api/types'
import {
  createServer,
  getHistory,
  getServer,
  listServerTags,
  scanHostKey,
  searchServers,
  setArchived,
  setMonitoring,
  testConnection,
  trustHostKey,
  updateServer,
  type ServerSearch,
} from './api'

export function useServers(req: ServerSearch) {
  return useQuery({
    queryKey: ['servers', req],
    queryFn: ({ signal }) => searchServers(req, signal),
    placeholderData: keepPreviousData,
  })
}

export function useServer(id: number) {
  return useQuery({ queryKey: ['server', id], queryFn: ({ signal }) => getServer(id, signal), enabled: id > 0 })
}

export function useServerTags() {
  return useQuery({ queryKey: ['server-tags'], queryFn: ({ signal }) => listServerTags(signal) })
}

/** History of a window; maxPoints caps the buckets (e.g. 1 for a window's availability only). */
export function useHistory(id: number, from: Date, to: Date, enabled = true, maxPoints?: number) {
  return useQuery({
    enabled,
    queryKey: ['history', id, from.toISOString(), to.toISOString(), maxPoints],
    queryFn: ({ signal }) => getHistory(id, from, to, signal, maxPoints),
    placeholderData: keepPreviousData,
  })
}

/** Mutations refresh every server-related view on success. */
function useServerMutation<A, R>(fn: (args: A) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['servers'] })
      void qc.invalidateQueries({ queryKey: ['server'] })
      void qc.invalidateQueries({ queryKey: ['server-tags'] })
      void qc.invalidateQueries({ queryKey: ['overview'] })
      void qc.invalidateQueries({ queryKey: ['credential'] })
    },
  })
}

export const useSaveServer = () =>
  useServerMutation(({ id, body }: { id?: number; body: ServerInput }) =>
    id ? updateServer(id, body) : createServer(body),
  )
export const useSetMonitoring = () =>
  useServerMutation(({ id, enabled }: { id: number; enabled: boolean }) => setMonitoring(id, enabled))
export const useSetArchived = () =>
  useServerMutation(({ id, archived }: { id: number; archived: boolean }) => setArchived(id, archived))
export const useScanHostKey = () => useServerMutation((id: number) => scanHostKey(id))
export const useTrustHostKey = () =>
  useServerMutation(({ id, fingerprint }: { id: number; fingerprint: string }) => trustHostKey(id, fingerprint))
export const useTestConnection = () => useServerMutation((id: number) => testConnection(id))
