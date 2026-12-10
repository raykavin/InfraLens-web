import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlatformStatus, ServerListItem } from '@/api/types'
import { RequirePermission } from '@/features/auth/RequirePermission'
import { getPreference } from '@/hooks/usePreferences'
import { fail, mockApi, ok, renderWithProviders, sessionAs } from '@/test/utils'
import { PlatformPage } from './PlatformPage'

const at = '2026-12-11T12:00:00Z'
const verdict = { state: 'normal' as const, reasons: [] }
const collector = (id: 'ssh' | 'docker') => ({
  ...verdict,
  id,
  running: true,
  started_at: at,
  last_tick_at: at,
  last_refresh_at: at,
  servers: 3,
  in_flight: 1,
  delayed: 0,
  completed: 120,
  errors: 0,
  max_concurrent: 10,
  interval_seconds: 60,
})

function status(over: Partial<PlatformStatus> = {}): PlatformStatus {
  return {
    generated_at: new Date().toISOString(),
    state: 'normal',
    problems: [],
    application: { ...verdict, version: '1.0.0', started_at: at, uptime_seconds: 3600, goroutines: 40, memory_bytes: 3e7, heap_bytes: 1e7, cpus: 4, event_subscribers: 2 },
    requests: {
      ...verdict,
      reasons: ['low_volume'],
      since: at,
      window_minutes: 5,
      window: { at, requests: 12, client_errors: 1, server_errors: 0, avg_ms: 4, p95_ms: 10 },
      minutes: [],
    },
    database: { ...verdict, reachable: true, latency_ms: 1.2, open_connections: 4, in_use: 1, idle: 3, wait_count: 0, wait_ms: 0 },
    collectors: [collector('ssh'), collector('docker')],
    notifications: {
      ...verdict,
      workers_running: true,
      workers: 8,
      last_dispatch_at: at,
      last_send_at: at,
      queue: { outbox: 0, outbox_oldest_at: null, queued: 0, overdue: 0 },
      window_hours: 24,
      by_status: { accepted: 5 },
      channels: [
        { ...verdict, id: 'webhook', accepted: 5, failed: 0, pending: 0, suppressed: 0 },
        { state: 'unknown', reasons: ['no_recent_deliveries'], id: 'push', accepted: 0, failed: 0, pending: 0, suppressed: 0 },
      ],
    },
    retention: { ...verdict, last_run_at: at, removed: 10, failed: false, interval_seconds: 3600 },
    auth: { ...verdict, reasons: ['no_sso'], sso: false, provider_ready: null, active_sessions: 1, revalidation_failing: null },
    key_operations: { running: 0, succeeded: 1, failed: 0 },
    fleet: {
      ...verdict,
      servers: 3,
      by_state: { up: 3 },
      alerts: { warning: 0, critical: 0 },
      open_incidents: 0,
      oldest_incident_at: null,
      last_collection_at: at,
      containers: null,
    },
    audit_failures: { known: true, window_hours: 24, total: 0, operations: [] },
    ...over,
  }
}

type Reply = ReturnType<typeof ok> | ReturnType<typeof fail>

/** The Central as the profile, on the platform view unless another route is given. */
function renderAs(profile: 'viewer' | 'operator', reply: () => Reply, route = '/platform?vista=plataforma', extra: Record<string, () => Reply> = {}) {
  const api = mockApi({ 'GET /auth/session': () => ok(sessionAs(profile)), 'GET /platform/status': reply, ...extra })
  renderWithProviders(
    <RequirePermission perm="platform:read">
      <PlatformPage />
    </RequirePermission>,
    route,
  )
  return api
}

/** A server as the API lists it, with what the wall reads. */
function listed(id: number, name: string, st: Partial<ServerListItem['status']> = {}, alerts = { warnings: 0, criticals: 0 }) {
  return {
    id,
    name,
    host: `10.0.0.${id}`,
    port: 22,
    open_warnings: alerts.warnings,
    open_criticals: alerts.criticals,
    docker: null,
    status: {
      state: 'up',
      stale: false,
      cpu_percent: 20,
      memory_percent: 30,
      disk_max_percent: 40,
      disk_max_mount: '/',
      uptime_seconds: 86_400,
      load1: 0.5,
      cpu_count: 4,
      last_collection_at: new Date().toISOString(),
      first_failure_at: null,
      last_success_at: new Date().toISOString(),
      last_error_category: '',
      ...st,
    },
  }
}

function wall(servers: unknown[], platform: () => Reply = () => ok(status())) {
  return renderAs('operator', platform, '/platform', {
    'POST /servers/search': () => ok({ data: servers, total: servers.length, page: 1, per_page: 100, total_pages: 1, has_next: false, has_prev: false }),
    'GET /servers/trends': () => ok({ from: at, to: at, bucket_seconds: 60, series: {} }),
    'GET /system': () => ok({ alerts: { thresholds: {} }, docker: { thresholds: {} } }),
  })
}

afterEach(() => {
  vi.useRealTimers()
})

describe('PlatformPage: servers wall', () => {
  it('shows every server most urgent first, saying why', async () => {
    wall([
      listed(1, 'web-calm'),
      listed(2, 'db-full', { disk_max_percent: 92, disk_max_mount: '/var' }),
      listed(3, 'edge-down', { state: 'unreachable', first_failure_at: '2026-12-11T11:00:00Z', last_error_category: 'timeout' }),
      listed(4, 'app-busy', { cpu_percent: 88 }),
    ])
    const cards = await screen.findAllByRole('article')
    expect(cards.map((c) => within(c).getByRole('heading').textContent)).toEqual(['db-full', 'edge-down', 'app-busy', 'web-calm'])
    expect(cards[0]).toHaveTextContent('Crítico')
    expect(cards[0]).toHaveTextContent('Disco 92%')
    expect(cards[0]).not.toHaveTextContent('a partir de')
    expect(cards[1]).toHaveTextContent('Indisponível')
    expect(cards[1]).toHaveTextContent('Fora do ar há')
    expect(cards[2]).toHaveTextContent('Atenção')
    expect(cards[3]).toHaveTextContent('Normal')
    const counts = screen.getByRole('list', { name: 'Servidores por estado' })
    expect(within(counts).getAllByRole('listitem').map((t) => t.textContent)).toEqual([
      'Críticos1',
      'Indisponíveis1',
      'Atenção1',
      'Normais1',
      'Pausados ou sem dados0',
    ])
  })

  it('shows the servers as a table in the same order, and keeps the choice', async () => {
    wall([
      listed(1, 'web-calm'),
      listed(2, 'db-full', { disk_max_percent: 92, disk_max_mount: '/var' }),
      listed(3, 'edge-down', { state: 'unreachable', first_failure_at: '2026-12-11T11:00:00Z', last_error_category: 'timeout' }),
    ])
    const user = userEvent.setup()
    const layout = await screen.findByRole('group', { name: 'Visualização dos servidores' })
    await user.click(within(layout).getByRole('button', { name: 'Tabela' }))

    const table = await screen.findByRole('table', { name: 'Servidores, do mais urgente ao mais tranquilo' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getByRole('link').textContent)).toEqual(['db-full', 'edge-down', 'web-calm'])
    expect(rows[0]).toHaveTextContent('Crítico')
    expect(rows[0]).toHaveTextContent('Disco 92%')
    expect(rows[1]).toHaveTextContent('Fora do ar há')
    expect(screen.queryAllByRole('article')).toHaveLength(0)
    expect(within(layout).getByRole('button', { name: 'Tabela' })).toHaveAttribute('aria-pressed', 'true')
    expect(getPreference('platform.layout')).toBe('table')
  })

  it('warns that server data may be old when the monitoring platform has a problem', async () => {
    wall([listed(1, 'web-calm')], () =>
      ok(status({ state: 'critical', problems: [{ component: 'collector.ssh', state: 'critical', reasons: ['stalled'] }] })),
    )
    expect(await screen.findByText('Plataforma de monitoramento:')).toBeInTheDocument()
    expect(screen.getByText(/Coletor SSH\. Os dados dos servidores podem estar desatualizados/)).toBeInTheDocument()
  })
})

describe('PlatformPage: platform view', () => {
  it('shows the platform state, what is wrong (worst first) and the monitored environment apart', async () => {
    renderAs('operator', () =>
      ok(
        status({
          state: 'unavailable',
          problems: [
            { component: 'collector.docker', state: 'unavailable', reasons: ['stopped'] },
            { component: 'notifications', state: 'attention', reasons: ['deliveries_failed'] },
            { component: 'fleet', state: 'critical', reasons: ['servers_unreachable'] },
          ],
          fleet: { ...status().fleet, state: 'critical', reasons: ['servers_unreachable'], by_state: { up: 2, unreachable: 1 } },
        }),
      ),
    )
    const headline = await screen.findByRole('region', { name: 'Plataforma: Indisponível' })
    const problems = within(headline).getByRole('list', { name: 'Pontos de atenção' })
    const items = within(problems).getAllByRole('listitem')
    expect(items).toHaveLength(2) // the fleet is judged in its own panel
    expect(items[0]).toHaveTextContent('Coletor Docker')
    expect(items[0]).toHaveTextContent('Parado')
    expect(items[1]).toHaveTextContent('Entregas recusadas pelo destino (24 h)')

    const fleet = screen.getByRole('region', { name: 'Ambiente monitorado: Crítico' })
    expect(fleet).toHaveTextContent('Servidores indisponíveis')
    expect(screen.getByRole('status')).toHaveTextContent('Estado da plataforma: Indisponível')
  })

  it('never shows a component as healthy when its state is unknown', async () => {
    renderAs('operator', () =>
      ok(
        status({
          state: 'unavailable',
          database: { ...status().database, state: 'unavailable', reasons: ['unreachable'], reachable: false },
          fleet: { ...status().fleet, state: 'unknown', reasons: ['database_unavailable'], servers: null, by_state: null, alerts: null, open_incidents: null },
        }),
      ),
    )
    const db = await screen.findByRole('article', { name: 'Banco de dados' })
    expect(db).toHaveTextContent('Indisponível')
    expect(db).toHaveTextContent('Sem conexão')
    const fleet = screen.getByRole('region', { name: 'Ambiente monitorado: Indeterminado' })
    expect(fleet).toHaveTextContent('Sem dados: banco indisponível')
    expect(within(fleet).getAllByText('—').length).toBeGreaterThan(0)
  })

  it('turns every state unknown when the API stops answering', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let calls = 0
    renderAs('operator', () => (calls++ === 0 ? ok(status()) : fail(503, [{ code: 'UNAVAILABLE', message: 'down' }])))
    await screen.findByRole('region', { name: 'Plataforma: Normal' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000)
    })
    expect(screen.getByRole('alert')).toHaveTextContent('A API não responde desde')
    expect(screen.getByRole('region', { name: 'Plataforma: Indeterminado' })).toHaveTextContent('nenhum estado pode ser confirmado')
    expect(screen.getByRole('article', { name: 'Banco de dados' })).toHaveTextContent('Dados desatualizados')
    expect(screen.getByRole('region', { name: 'Ambiente monitorado: Indeterminado' })).toBeInTheDocument()
  })

  it('is closed to profiles without the operations view', async () => {
    const api = renderAs('viewer', () => ok(status()), '/platform')
    expect(await screen.findByRole('heading', { name: 'Acesso restrito' })).toBeInTheDocument()
    expect(api.mock.calls.some(([url]) => String(url).includes('/platform/status'))).toBe(false)
  })
})
