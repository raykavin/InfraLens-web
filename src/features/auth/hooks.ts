import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, ApiError, errorMessage } from '@/api/client'
import type { LoginRequest, Permission, Session, SetupRequest, SetupStatus } from '@/api/types'
import { disablePushHere } from '@/features/account/push'
import { appPath } from '@/lib/basePath'

export const sessionKey = ['session'] as const

/** The signed-in user and their effective permissions, re-read periodically to follow profile changes. */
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

/** Signs in with a username and password; the session comes back as an HttpOnly cookie. */
export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: LoginRequest) => api.post<void>('/auth/login', req),
    onSuccess: () => qc.invalidateQueries({ queryKey: sessionKey }),
  })
}

/** Whether the first access (which creates the administrator) is still pending. */
export function useSetupStatus() {
  return useQuery({
    queryKey: ['auth', 'setup'],
    queryFn: ({ signal }) => api.get<SetupStatus>('/auth/setup', signal),
    staleTime: 0,
  })
}

/** The first access: creates the administrator and signs them in. */
export function useSetup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: SetupRequest) => api.post<void>('/auth/setup', req),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['auth', 'setup'] })
      await qc.invalidateQueries({ queryKey: sessionKey })
    },
  })
}

/**
 * Turns push off in this browser (best effort, never holding sign-out for
 * more than a few seconds), ends the session and goes to the login page.
 */
export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      await Promise.race([disablePushHere().catch(() => undefined), new Promise((done) => setTimeout(done, 3000))])
      await api.post<void>('/auth/logout')
    },
    onSuccess: () => window.location.assign(appPath('login')),
    onError: (err) => toast.error(errorMessage(err)),
  })
}
