import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { AccessCatalog, PasswordResetRequest, User, UserCreateRequest, UserUpdateRequest } from '@/api/types'

export function useAccessCatalog() {
  return useQuery({ queryKey: ['access'], queryFn: ({ signal }) => api.get<AccessCatalog>('/access', signal), staleTime: 5 * 60_000 })
}

export function useUsers(enabled: boolean) {
  return useQuery({ queryKey: ['users'], queryFn: ({ signal }) => api.get<User[]>('/users', signal), enabled })
}

function useUsersMutation<A, R>(fn: (args: A) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['users'] })
      void qc.invalidateQueries({ queryKey: ['notification-recipients'] })
    },
  })
}

export const useCreateUser = () => useUsersMutation((req: UserCreateRequest) => api.post<User>('/users', req))

export const useUpdateUser = () =>
  useUsersMutation(({ id, req }: { id: number; req: UserUpdateRequest }) => api.patch<User>(`/users/${id}`, req))

export const useResetPassword = () =>
  useUsersMutation(({ id, req }: { id: number; req: PasswordResetRequest }) => api.post<void>(`/users/${id}/password`, req))
