import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, ApiError, errorMessage } from '@/api/client'
import type { Logout, Permission, Session } from '@/api/types'
import { disablePushHere } from '@/features/account/push'

export const sessionKey = ['session'] as const

/** The signed-in user and their effective permissions, re-read periodically to follow SSO role changes. */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => api.get<Session>('/auth/session', signal),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  })
}

/** Whether the signed-in user holds a permission. Decides what to render only: the API enforces every operation. */
export function useCan(): (perm: Permission) => boolean {
  const { data } = useSession()
  return (perm) => data?.permissions.includes(perm) ?? false
}

export function isUnauthenticated(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401
}

/**
 * Turns push off in this browser (best effort, never holding sign-out for
 * more than a few seconds), ends the session, then leaves through the
 * provider's logout when it has one.
 */
export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      await Promise.race([disablePushHere().catch(() => undefined), new Promise((done) => setTimeout(done, 3000))])
      return api.post<Logout>('/auth/logout')
    },
    onSuccess: (r) => window.location.assign(r.logout_url || '/login'),
    onError: (err) => toast.error(errorMessage(err)),
  })
}
