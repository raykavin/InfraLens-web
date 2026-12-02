import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { useSession } from '@/features/auth/hooks'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { mockApi, ok, renderWithProviders } from '@/test/utils'
import { usePushInPage, type PageNotice } from './usePushInPage'

/** The page's service worker container: the test plays the worker. */
function fakeWorker() {
  const container = new EventTarget()
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container })
  /** Posts like the worker does, with a reply port; resolves with the page's answer, or null. */
  const post = async (data: unknown) => {
    const replies: unknown[] = []
    // jsdom's MessageEvent only takes its own ports; the page reads data and ports alone.
    const event = Object.assign(new Event('message'), { data, ports: [{ postMessage: (m: unknown) => replies.push(m) }] })
    await act(async () => {
      container.dispatchEvent(event)
    })
    return replies[0] ?? null
  }
  return { post }
}

function Page({ editing = false }: { editing?: boolean }) {
  usePushInPage()
  useUnsavedChanges(editing)
  const session = useSession()
  const location = useLocation()
  return (
    <>
      <p>{session.data ? 'pronto' : 'carregando'}</p>
      <p data-testid="where">{location.pathname + location.search}</p>
      <Toaster />
    </>
  )
}

const notice: PageNotice = {
  title: 'infra-lens · alerta crítico',
  body: 'Abra a plataforma para ver os detalhes.',
  url: '/alerts?alerta=7',
  tag: 'alert-7',
  test: false,
  actions: [
    { action: 'alert', title: 'Ver alerta', url: '/alerts?alerta=7' },
    { action: 'server', title: 'Ver servidor', url: '/servers/3' },
  ],
  alert_id: 7,
  server_id: 3,
  event: 'alert.opened',
  severity: 'critical',
}

const alert7 = {
  alert: {
    id: 7,
    server: { id: 3, name: 'web-01' },
    server_id: 3,
    kind: 'cpu',
    resource: '',
    severity: 'critical',
    status: 'open',
    value: 97,
    threshold: 90,
    message: 'CPU em 97%',
    opened_at: '2026-12-11T10:00:00Z',
    last_seen_at: '2026-12-11T10:05:00Z',
    resolved_at: null,
    resolution: '',
    container_id: null,
  },
  events: [],
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('Push com a plataforma aberta', () => {
  it('shows the notice as a toast with the alert details and opens what its actions point to', async () => {
    const worker = fakeWorker()
    mockApi({ 'GET /alerts/7': () => ok(alert7) })
    const user = userEvent.setup()
    renderWithProviders(<Page />, '/')
    await screen.findByText('pronto')

    expect(await worker.post({ type: 'infra-lens/push', notice })).toBe('shown')
    expect(await screen.findByText('infra-lens · alerta crítico')).toBeInTheDocument()
    expect(await screen.findByText('web-01 · CPU em 97%')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ver servidor' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/servers/3')
  })

  it('keeps the generic text when the alert cannot be read', async () => {
    const worker = fakeWorker()
    mockApi({ 'GET /alerts/7': () => ({ status: 404, body: { success: false, errors: [{ code: 'ERR_NOT_FOUND', message: 'Not found' }] } }) })
    const user = userEvent.setup()
    renderWithProviders(<Page />, '/')
    await screen.findByText('pronto')

    await worker.post({ type: 'infra-lens/push', notice })
    expect(await screen.findByText('Abra a plataforma para ver os detalhes.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver alerta' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/alerts?alerta=7')
  })

  it('goes where a clicked notification points, unless a form has unsaved edits', async () => {
    const worker = fakeWorker()
    mockApi({})
    const { unmount } = renderWithProviders(<Page />, '/')
    await screen.findByText('pronto')

    expect(await worker.post({ type: 'infra-lens/navigate', url: '/servers/3' })).toBe('navigated')
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/servers/3'))
    unmount()

    renderWithProviders(<Page editing />, '/settings')
    await screen.findByText('pronto')
    expect(await worker.post({ type: 'infra-lens/navigate', url: '/servers/3' })).toBe('busy')
    expect(screen.getByTestId('where')).toHaveTextContent('/settings')
  })

  it('ignores links outside the application', async () => {
    const worker = fakeWorker()
    const fetchMock = mockApi({})
    renderWithProviders(<Page />, '/')
    await screen.findByText('pronto')

    expect(await worker.post({ type: 'infra-lens/navigate', url: '//evil.example/x' })).toBeNull()
    expect(await worker.post({ type: 'infra-lens/navigate', url: 'https://evil.example/x' })).toBeNull()
    await worker.post({
      type: 'infra-lens/push',
      notice: { ...notice, alert_id: null, actions: [{ action: 'x', title: 'Sair', url: 'https://evil.example/x' }] },
    })
    expect(screen.getByTestId('where')).toHaveTextContent('/')
    expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.every(([url]) => !String(url).includes('evil'))).toBe(true)
  })
})
