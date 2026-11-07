import { useQuery, QueryClientProvider } from '@tanstack/react-query'
import { act, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { Layout } from '@/app/Layout'
import { createQueryClient } from '@/app/queryClient'
import { TooltipProvider } from '@/components/ui/tooltip'
import { getPreference } from '@/hooks/usePreferences'
import { fail, mockApi, ok, renderWithProviders, sessionAs } from '@/test/utils'
import { AuthGate } from './AuthGate'
import { useLogout } from './hooks'
import { UserBlock } from './UserBlock'
import { LoginPage } from './LoginPage'

const noSession = () => fail(401, [{ code: 'ERR_MISSING_TOKEN', message: 'Authorization token is missing or malformed' }])

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname + l.search}</p>
}

// Path and query only: the API origin depends on VITE_API_BASE_URL.
const loginHref = () => {
  const u = new URL(screen.getByRole('link', { name: 'Entrar com SSO' }).getAttribute('href') ?? '', 'http://app.test')
  return u.pathname + u.search
}

describe('LoginPage', () => {
  it('explains a denied login and starts the SSO flow back to the requested page', async () => {
    mockApi({ 'GET /auth/session': noSession })
    renderWithProviders(<LoginPage />, '/login?erro=sem-acesso&next=%2Fservers%2F3%3Ftab%3Ddocker')
    expect(await screen.findByRole('alert')).toHaveTextContent('não tem um perfil de acesso')
    expect(loginHref()).toBe('/api/v1/auth/login?redirect_uri=%2Fservers%2F3%3Ftab%3Ddocker')
  })

  it('never offers an external destination', () => {
    mockApi({ 'GET /auth/session': noSession })
    renderWithProviders(<LoginPage />, '/login?next=%2F%2Fevil.test%2F')
    expect(loginHref()).toBe('/api/v1/auth/login?redirect_uri=%2F')
  })

  it('goes straight to the destination when already signed in', async () => {
    mockApi({})
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Where />} />
      </Routes>,
      '/login?next=%2Falerts',
    )
    expect(await screen.findByTestId('where')).toHaveTextContent('/alerts')
  })
})

function Servers() {
  const q = useQuery({ queryKey: ['servers'], queryFn: ({ signal }) => api.post('/servers/search', {}, signal) })
  return <p>{q.isError ? 'falhou' : 'aplicação'}</p>
}

// The real query client: its 401 handling is part of what is tested.
function renderApp(route: string) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/login" element={<Where />} />
          <Route
            path="*"
            element={
              <AuthGate>
                <Servers />
              </AuthGate>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AuthGate', () => {
  it('sends a visitor without a session to the login page, keeping the current page', async () => {
    mockApi({ 'GET /auth/session': noSession })
    renderApp('/servers?tag=web')
    expect(await screen.findByTestId('where')).toHaveTextContent('/login?next=%2Fservers%3Ftag%3Dweb')
  })

  it('leaves for the login page when the session ends while in use (any 401)', async () => {
    let sessions = 0
    mockApi({
      'GET /auth/session': () => (sessions++ === 0 ? ok(sessionAs('viewer')) : noSession()),
      'POST /servers/search': noSession,
    })
    renderApp('/servers')
    expect(await screen.findByTestId('where')).toHaveTextContent('/login?next=%2Fservers&sessao=encerrada')
  })
})

describe('Layout', () => {
  it('shows only the menus the profile can use, the user and the sign-out action', async () => {
    vi.stubGlobal(
      'EventSource',
      class {
        readyState = 0
        addEventListener() {}
        removeEventListener() {}
        close() {}
      },
    )
    const logouts: unknown[] = []
    mockApi({
      'GET /auth/session': () => ok(sessionAs('viewer')),
      'POST /auth/logout': (b) => {
        logouts.push(b)
        return ok({ logout_url: '' })
      },
    })
    render(
      <QueryClientProvider client={createQueryClient()}>
        <TooltipProvider>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<p>início</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    )
    const aside = within(document.querySelector('aside') as HTMLElement)
    expect(await aside.findByText('Ana Souza')).toBeInTheDocument()
    expect(aside.getByText('Visualizador')).toBeInTheDocument()
    expect(aside.getByRole('link', { name: 'Servidores' })).toBeInTheDocument()
    expect(aside.queryByRole('link', { name: 'Credenciais SSH' })).not.toBeInTheDocument()

    const assign = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign })
    await userEvent.setup().click(aside.getByRole('button', { name: 'Sair' }))
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/login'))
    expect(logouts).toHaveLength(1)
  })
})

describe('Layout sidebar', () => {
  it('collapses to its icons and back with the menu button, keeping the choice', async () => {
    vi.stubGlobal(
      'EventSource',
      class {
        readyState = 0
        addEventListener() {}
        removeEventListener() {}
        close() {}
      },
    )
    mockApi({ 'GET /auth/session': () => ok(sessionAs('operator')) })
    render(
      <QueryClientProvider client={createQueryClient()}>
        <TooltipProvider>
          <MemoryRouter initialEntries={['/servers']}>
            <Routes>
              <Route element={<Layout />}>
                <Route path="servers" element={<p>servidores</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    const sidebar = document.getElementById('app-sidebar') as HTMLElement
    const aside = within(sidebar)
    expect(await aside.findByText('Ana Souza')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Recolher o menu' }))
    const expand = screen.getByRole('button', { name: 'Expandir o menu' })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expect(sidebar).toHaveClass('w-(--sidebar-w-collapsed)')
    // Icons only, still named: the link keeps its label for screen readers and stays the active one.
    expect(aside.getByRole('link', { name: 'Servidores' })).toHaveAttribute('aria-current', 'page')
    expect(aside.getByText('Servidores')).toHaveClass('sr-only')
    expect(aside.getByText('Plataforma')).toHaveClass('sr-only')
    expect(aside.getByRole('button', { name: 'Sair' })).toBeInTheDocument()
    expect(getPreference('layout.sidebar')).toBe('collapsed')

    await user.click(expand)
    expect(screen.getByRole('button', { name: 'Recolher o menu' })).toHaveAttribute('aria-expanded', 'true')
    expect(aside.getByText('Servidores')).not.toHaveClass('sr-only')
    expect(getPreference('layout.sidebar')).toBeUndefined()
  })
})

describe('UserBlock', () => {
  it('says when no SSO is configured and offers no sign-out', async () => {
    mockApi({ 'GET /auth/session': () => ok({ ...sessionAs('admin'), sso: false }) })
    renderWithProviders(<UserBlock />)
    expect(await screen.findByText('SSO não configurado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()
  })
})

describe('useLogout', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker')
    vi.useRealTimers()
  })

  /** A browser with push whose subscription lookup behaves as given (sign-out first turns push off here). */
  function pushBrowser(getRegistration: () => Promise<unknown>) {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('PushManager', class {})
    vi.stubGlobal('Notification', { permission: 'granted' })
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration } })
  }

  function signOut() {
    const logouts: unknown[] = []
    mockApi({
      'POST /auth/logout': (b) => {
        logouts.push(b)
        return ok({ logout_url: '' })
      },
    })
    const assign = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign })
    const client = createQueryClient()
    const { result } = renderHook(() => useLogout(), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    })
    act(() => result.current.mutate())
    return { logouts, assign }
  }

  it('signs out after at most 3 s when turning push off in this browser hangs', async () => {
    vi.useFakeTimers()
    pushBrowser(() => new Promise(() => {}))
    const { logouts, assign } = signOut()

    await vi.advanceTimersByTimeAsync(2_999)
    expect(logouts).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/login'))
    expect(logouts).toHaveLength(1)
  })

  it('signs out at once when turning push off fails', async () => {
    pushBrowser(() => Promise.reject(new Error('service worker unavailable')))
    const { logouts, assign } = signOut()

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/login'), { timeout: 1_000 })
    expect(logouts).toHaveLength(1)
  })
})
