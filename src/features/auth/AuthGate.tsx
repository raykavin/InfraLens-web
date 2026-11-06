import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Navigate, useLocation } from 'react-router'
import { ErrorState } from '@/components/ErrorState'
import { BrandMark } from '@/components/BrandMark'
import { loadPreferences } from '@/hooks/usePreferences'
import { isUnauthenticated, useSession } from './hooks'

/** Splash while the session and preferences load: the mark and a thin progress line. */
function Waiting({ label }: { label: string }) {
  return (
    <main className="grid-backdrop grid min-h-svh place-items-center px-4">
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-5">
        <BrandMark />
        <span aria-hidden className="relative h-0.5 w-44 overflow-hidden rounded-full bg-border">
          <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-primary motion-safe:animate-[progress-sweep_1.2s_ease-in-out_infinite]" />
        </span>
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
    </main>
  )
}

/**
 * Loads the user's preferences before the first screen (no flash of another
 * theme or layout); re-read when the tab regains focus, to follow changes
 * made in other browsers. A failed load keeps this browser's copy.
 */
function PreferencesGate({ userId, children }: { userId: number; children: ReactNode }) {
  const q = useQuery({
    queryKey: ['account', 'preferences', userId],
    queryFn: ({ signal }) => loadPreferences(userId, signal),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: 1,
  })
  return q.isPending ? <Waiting label="Carregando suas preferências…" /> : children
}

/** Renders the application only with a valid session; without one, goes to the login page and back here afterwards. */
export function AuthGate({ children }: { children: ReactNode }) {
  const q = useSession()
  const location = useLocation()
  if (isUnauthenticated(q.error)) {
    const params = new URLSearchParams({ next: location.pathname + location.search })
    if (q.data) params.set('sessao', 'encerrada') // it ended while in use
    return <Navigate to={`/login?${params}`} replace />
  }
  // A failed re-read keeps the application on screen; only a first failure blocks it.
  if (q.data) return <PreferencesGate userId={q.data.user.id}>{children}</PreferencesGate>
  if (!q.isError) return <Waiting label="Verificando a sessão…" />
  return (
    <main className="mx-auto grid min-h-svh w-full max-w-md content-center px-4">
      <ErrorState error={q.error} title="Não foi possível verificar a sessão" onRetry={() => void q.refetch()} />
    </main>
  )
}
