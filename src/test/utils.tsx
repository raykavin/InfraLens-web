import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import type { Permission, Profile, Session } from '@/api/types'
import { TooltipProvider } from '@/components/ui/tooltip'

export function renderWithProviders(ui: ReactElement, route = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

export const ok = <T,>(data: T) => ({ status: 200, body: { success: true, data } })

const viewer: Permission[] = ['monitoring:read', 'system:read', 'servers:read', 'containers:read', 'alerts:read', 'incidents:read', 'account:self', 'access:read']
const operator: Permission[] = [...viewer, 'servers:write', 'containers:write', 'credentials:read', 'settings:read', 'platform:read']
const admin: Permission[] = [
  ...operator,
  'credentials:write',
  'keys:install',
  'settings:write',
  'notifications:read',
  'notifications:write',
  'users:read',
  'audit:read',
]
const grants: Record<Profile, Permission[]> = { viewer, operator, admin }

/** A session with one built-in profile (mirrors backend internal/domain/access). */
export function sessionAs(profile: Profile): Session {
  return {
    user: { id: 1, subject: 'ana-sub', name: 'Ana Souza', email: 'ana@example.test', username: 'ana' },
    roles: [`il-${profile}`],
    profiles: [profile],
    permissions: grants[profile],
    expires_at: '2030-01-01T00:00:00Z',
    sso: true,
  }
}
export const fail = (status: number, errors: { code: string; message: string; details?: Record<string, unknown> }[]) => ({
  status,
  body: { success: false, errors },
})

type Reply = { status: number; body: unknown } | Promise<{ status: number; body: unknown }>
type Handler = (body: unknown) => Reply

/**
 * Replaces fetch with a router keyed by "METHOD /path" (path after /api/v1,
 * without the query string). Unknown routes fail the test loudly.
 */
export function mockApi(routes: Record<string, Handler>) {
  // Signed in as an administrator with no saved preferences unless the test answers these itself.
  const all: Record<string, Handler> = {
    'GET /auth/session': () => ok(sessionAs('admin')),
    'GET /account/preferences': () => ok({ values: {}, updated_at: null }),
    'PATCH /account/preferences': (body) => ok({ values: (body as { values: Record<string, unknown> }).values, updated_at: '2026-01-01T00:00:00Z' }),
    ...routes,
  }
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost')
    const key = `${init?.method ?? 'GET'} ${url.pathname.replace(/^\/api\/v1/, '')}`
    const handler = all[key]
    if (!handler) throw new Error(`unexpected request ${key}`)
    const reply = await handler(init?.body ? JSON.parse(String(init.body)) : undefined)
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
