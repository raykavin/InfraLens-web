import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteCredential,
  generateCredentials,
  getCredential,
  importCredential,
  rotateCredential,
  searchCredentials,
  setCredentialStatus,
  updateCredential,
  type CredentialSearch,
  type ImportBody,
} from './api'

export function useCredentials(req: CredentialSearch) {
  return useQuery({
    queryKey: ['credentials', req],
    queryFn: ({ signal }) => searchCredentials(req, signal),
    placeholderData: keepPreviousData,
  })
}

export function useCredential(id: number) {
  return useQuery({ queryKey: ['credential', id], queryFn: ({ signal }) => getCredential(id, signal) })
}

function useCredentialMutation<A, R>(fn: (args: A) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['credentials'] })
      void qc.invalidateQueries({ queryKey: ['credential'] })
      void qc.invalidateQueries({ queryKey: ['server'] })
      void qc.invalidateQueries({ queryKey: ['servers'] })
    },
  })
}

export const useGenerateCredentials = () =>
  useCredentialMutation((items: { name: string; description: string }[]) => generateCredentials(items))
export const useImportCredential = () => useCredentialMutation((body: ImportBody) => importCredential(body))
export const useUpdateCredential = () =>
  useCredentialMutation(({ id, name, description }: { id: number; name: string; description: string }) =>
    updateCredential(id, { name, description }),
  )
export const useSetCredentialStatus = () =>
  useCredentialMutation(({ id, enabled }: { id: number; enabled: boolean }) => setCredentialStatus(id, enabled))
export const useDeleteCredential = () => useCredentialMutation((id: number) => deleteCredential(id))
export const useRotateCredential = () => useCredentialMutation((id: number) => rotateCredential(id))
