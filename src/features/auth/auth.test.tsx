import { useQuery, QueryClientProvider } from '@tanstack/react-query'
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react'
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

/** The login route and, elsewhere, where the app went. */
function renderLogin(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    route,
  )
}

describe('LoginPage', () => {
  it('signs in with a username and password and goes back to the requested page', async () => {
    let signedIn = false
    const logins: unknown[] = []
    mockApi({
      'GET /auth/session': () => (signedIn ? ok(sessionAs('viewer')) : noSession()),
      'GET /auth/setup': () => ok({ required: false }),
      'POST /auth/login': (body) => {
        logins.push(body)
        signedIn = true
        return { status: 204, body: undefined }
      },
    })
    const user = userEvent.setup()
    renderLogin('/login?next=%2Fservers%2F3%3Ftab%3Ddocker&sessao=encerrada')

    expect(await screen.findByText(/Sua sessão terminou/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Usuário'), 'ana')
    await user.type(screen.getByLabelText('Senha'), 'senha longa da ana')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByTestId('where')).toHaveTextContent('/servers/3?tab=docker')
    expect(logins).toEqual([{ username: 'ana', password: 'senha longa da ana' }])
  })

  it('explains wrong credentials and a disabled account', async () => {
    let answer = fail(401, [{ code: 'ERR_INVALID_CREDENTIALS', message: 'Invalid username or password' }])
    mockApi({
      'GET /auth/session': noSession,
      'GET /auth/setup': () => ok({ required: false }),
      'POST /auth/login': () => answer,
    })
    const user = userEvent.setup()
    renderLogin('/login')

    await user.type(await screen.findByLabelText('Usuário'), 'ana')
    await user.type(screen.getByLabelText('Senha'), 'errada')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuário ou senha incorretos')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())

    answer = fail(403, [{ code: 'ERR_ACCOUNT_DISABLED', message: 'This account is disabled' }])
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText(/Esta conta está desativada/)).toBeInTheDocument()
  })

  it('creates the administrator at the first access', async () => {
    let signedIn = false
    const setups: unknown[] = []
    mockApi({
      'GET /auth/session': () => (signedIn ? ok(sessionAs('admin')) : noSession()),
      'GET /auth/setup': () => ok({ required: !signedIn }),
      'POST /auth/setup': (body) => {
        setups.push(body)
        signedIn = true
        return { status: 204, body: undefined }
      },
    })
    const user = userEvent.setup()
    renderLogin('/login')

    expect(await screen.findByRole('heading', { name: 'Criar o administrador' })).toBeInTheDocument()
    expect(screen.getByText(/será a administradora da plataforma/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Usuário'), 'admin')
    await user.type(screen.getByLabelText('Nome'), 'Ana Souza')
    await user.type(screen.getByLabelText('Senha'), 'uma senha bem longa')
    await user.type(screen.getByLabelText('Confirmar a senha'), 'outra senha')
    await user.click(screen.getByRole('button', { name: 'Criar administrador e entrar' }))
    expect(await screen.findByText('As senhas não conferem')).toBeInTheDocument()
    expect(setups).toHaveLength(0)

    await user.clear(screen.getByLabelText('Confirmar a senha'))
    await user.type(screen.getByLabelText('Confirmar a senha'), 'uma senha bem longa')
    await user.click(screen.getByRole('button', { name: 'Criar administrador e entrar' }))
    expect(await screen.findByTestId('where')).toHaveTextContent('/')
    expect(setups).toEqual([{ username: 'admin', name: 'Ana Souza', password: 'uma senha bem longa' }])
  })

  it('never goes to an external destination', async () => {
    let signedIn = false
    mockApi({
      'GET /auth/session': () => (signedIn ? ok(sessionAs('viewer')) : noSession()),
      'GET /auth/setup': () => ok({ required: false }),
      'POST /auth/login': () => {
        signedIn = true
        return { status: 204, body: undefined }
      },
    })
    const user = userEvent.setup()
    renderLogin('/login?next=%2F%2Fevil.test%2F')
    await user.type(await screen.findByLabelText('Usuário'), 'ana')
    await user.type(screen.getByLabelText('Senha'), 'senha longa da ana')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByTestId('where')).toHaveTextContent(/^\/$/)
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
        return { status: 204, body: undefined }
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
  it('shows the user, their profile and the sign-out', async () => {
    mockApi({ 'GET /auth/session': () => ok(sessionAs('admin')) })
    renderWithProviders(<UserBlock />)
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument()
    expect(screen.getByText('Administrador')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument()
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
