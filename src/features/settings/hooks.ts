import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/api/client'
import type { AuditEvent, Page, PageRequest, Settings, SettingsRequest, SystemInfo } from '@/api/types'

export function useSystemInfo() {
  return useQuery({ queryKey: ['system'], queryFn: ({ signal }) => api.get<SystemInfo>('/system', signal) })
}

export function useAudit(req: { query: string; page: PageRequest }) {
  return useQuery({
    queryKey: ['audit', req],
    queryFn: ({ signal }) => api.post<Page<AuditEvent>>('/audit/search', req, signal),
    placeholderData: keepPreviousData,
  })
}

/** Operational settings: config.yml defaults with the global overrides. */
export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: ({ signal }) => api.get<Settings>('/settings', signal) })
}

/**
 * A save cancels reads in flight (an older answer must not replace the saved
 * version) and, when refused because someone else saved first, reloads it.
 */
function saving(qc: ReturnType<typeof useQueryClient>, queryKey: unknown[]) {
  return {
    onMutate: () => qc.cancelQueries({ queryKey }),
    onError: (e: unknown) => {
      if (e instanceof ApiError && e.status === 409) void qc.invalidateQueries({ queryKey })
    },
  }
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: SettingsRequest) => api.put<Settings>('/settings', req),
    ...saving(qc, ['settings']),
    onSuccess: (data) => {
      qc.setQueryData(['settings'], data)
      void qc.invalidateQueries({ queryKey: ['system'] })
      void qc.invalidateQueries({ queryKey: ['server-settings'] })
    },
  })
}

/** A server's exceptions (host alert thresholds) over the global values. */
export function useServerSettings(serverId: number) {
  return useQuery({
    queryKey: ['server-settings', serverId],
    queryFn: ({ signal }) => api.get<Settings>(`/servers/${serverId}/settings`, signal),
  })
}

export function useUpdateServerSettings(serverId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: SettingsRequest) => api.put<Settings>(`/servers/${serverId}/settings`, req),
    ...saving(qc, ['server-settings', serverId]),
    onSuccess: (data) => qc.setQueryData(['server-settings', serverId], data),
  })
}
