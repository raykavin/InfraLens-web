import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ContainerPolicy } from '@/api/types'
import { usePersistentState } from '@/hooks/usePersistentState'
import {
  getContainer,
  getContainerHistory,
  getContainerTrends,
  getServerDocker,
  searchContainers,
  setContainerPolicy,
  setServerDocker,
  type ContainerSearch,
} from './api'

export function useContainers(req: ContainerSearch, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['containers', req],
    queryFn: ({ signal }) => searchContainers(req, signal),
    placeholderData: keepPreviousData,
  })
}

export function useContainer(id: number) {
  return useQuery({ queryKey: ['container', id], queryFn: ({ signal }) => getContainer(id, signal), enabled: id > 0 })
}

export function useServerDocker(serverId: number) {
  return useQuery({ queryKey: ['server-docker', serverId], queryFn: ({ signal }) => getServerDocker(serverId, signal) })
}

export function useContainerHistory(id: number, from: Date, to: Date, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['container-history', id, from.toISOString(), to.toISOString()],
    queryFn: ({ signal }) => getContainerHistory(id, from, to, signal),
    placeholderData: keepPreviousData,
  })
}

function useDockerMutation<A, R>(fn: (args: A) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of [['containers'], ['container'], ['server-docker'], ['server'], ['servers'], ['alerts']]) {
        void qc.invalidateQueries({ queryKey: key })
      }
    },
  })
}

export const useSetServerDocker = () =>
  useDockerMutation(({ id, enabled }: { id: number; enabled: boolean }) => setServerDocker(id, enabled))
export const useSetContainerPolicy = () =>
  useDockerMutation(({ id, policy }: { id: number; policy: ContainerPolicy }) => setContainerPolicy(id, policy))

/** Sparklines of one page of containers in a single request (at most 100 IDs). */
export function useContainerTrends(ids: number[], minutes = 60) {
  return useQuery({
    enabled: ids.length > 0,
    queryKey: ['container-trends', ids, minutes],
    // A bucket closes once a minute; refetching on every collection event would storm with many servers.
    refetchInterval: 60_000,
    queryFn: ({ signal }) => getContainerTrends(ids, minutes, signal),
    placeholderData: keepPreviousData,
  })
}

export const containerViews = ['table', 'grid'] as const
export const containerGroupings = ['none', 'server', 'project'] as const

/** The container list's view and grouping, saved in the user's account (also set in Minha conta). */
export const useContainerView = () => usePersistentState('containers.view', 'table', containerViews)
export const useContainerGrouping = () => usePersistentState('containers.group', 'none', containerGroupings)
