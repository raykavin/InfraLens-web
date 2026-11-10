import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { SystemInfo } from '@/api/types'
import { defaultThresholds, type Thresholds } from '@/lib/status'

/** Alert thresholds in use (from /system); backend defaults until loaded. */
export function useThresholds(): { host: Thresholds; docker: Thresholds } {
  // Same key as useSystemInfo, so both share one cached request.
  const q = useQuery({ queryKey: ['system'], queryFn: ({ signal }) => api.get<SystemInfo>('/system', signal) })
  return {
    host: { ...defaultThresholds, ...q.data?.alerts.thresholds },
    docker: { cpu: { warning: 85, critical: 95 }, memory: { warning: 85, critical: 95 }, ...q.data?.docker.thresholds },
  }
}
