import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { getKeyOperation, installKey, installKeysBulk, removeKey, type BulkInstallBody, type InstallBody, type RemoveBody } from './api'

/** Progress arrives through SSE; polling is the fallback while running. */
export function useKeyOperation(id: string | undefined) {
  return useQuery({
    queryKey: ['key-operation', id],
    queryFn: ({ signal }) => getKeyOperation(id ?? '', signal),
    enabled: Boolean(id),
    refetchInterval: (q) => (q.state.data?.status === 'running' ? 2000 : false),
  })
}

export function useStartKeyOperation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { kind: 'install'; body: InstallBody } | { kind: 'remove'; body: RemoveBody }) =>
      args.kind === 'install' ? installKey(args.body) : removeKey(args.body),
    onSuccess: (op) => qc.setQueryData(['key-operation', op.id], op),
  })
}

/** Several operations at once (bulk install); same polling fallback. */
export function useKeyOperations(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: ['key-operation', id],
      queryFn: ({ signal }: { signal: AbortSignal }) => getKeyOperation(id, signal),
      refetchInterval: (q: { state: { data?: { status: string } } }) => (q.state.data?.status === 'running' ? 2000 : false),
    })),
  })
}

export function useStartBulkInstall() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: BulkInstallBody) => installKeysBulk(body),
    onSuccess: (res) => {
      for (const op of res.operations) qc.setQueryData(['key-operation', op.id], op)
    },
  })
}
