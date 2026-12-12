import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Container, ContainerDetail, DockerStatus, Server } from '@/api/types'
import { mockApi, ok, renderWithProviders } from '@/test/utils'
import { CpuValue, MemoryValue } from './ContainerBadges'
import { ContainerDetailPage } from './ContainerDetailPage'
import { DockerTab } from './DockerTab'

const GiB = 1024 ** 3
const page = <T,>(data: T[]) => ok({ data, total: data.length, page: 1, per_page: 100, total_pages: 1, has_next: false, has_prev: false })

const container = (over: Partial<Container>): Container => ({
  id: 1,
  server_id: 7,
  server: { id: 7, name: 'docker-01', host: '10.0.0.7' },
  container_id: 'a'.repeat(64),
  name: 'web',
  identity_key: 'compose:shop/web/1',
  image: 'nginx:1.27',
  image_tag: '1.27',
  image_id: 'sha256:abc',
  compose_project: 'shop',
  compose_service: 'web',
  state: 'running',
  health: 'healthy',
  created_at: '2026-12-01T10:00:00Z',
  started_at: '2026-12-01T10:00:01Z',
  finished_at: null,
  exit_code: null,
  restart_count: 0,
  restart_policy: 'unless-stopped',
  cpu_limit: null,
  memory_limit_bytes: null,
  replaces_id: null,
  first_seen_at: '2026-12-01T10:01:00Z',
  last_seen_at: '2026-12-04T10:00:00Z',
  removed_at: null,
  last_sample_at: '2026-12-04T10:00:00Z',
  cpu_percent: 150,
  cpu_capacity: 4,
  mem_used_bytes: GiB,
  mem_limit_bytes: 8 * GiB,
  mem_limit_source: 'host',
  mem_percent: 12.5,
  net_rx_rate: 1024,
  net_tx_rate: 2048,
  blk_read_rate: 0,
  blk_write_rate: 0,
  pids: 12,
  expect_running: false,
  ignore_alerts: false,
  unhealthy_alerts: null,
  docker_state: 'ok',
  stale: false,
  ...over,
})

const status: DockerStatus = {
  state: 'ok',
  stale: false,
  engine_version: '27.3.1',
  api_version: '1.47',
  host_cpus: 4,
  host_memory_bytes: 8 * GiB,
  last_collection_at: '2026-12-04T10:00:00Z',
  last_success_at: '2026-12-04T10:00:00Z',
  last_error_category: '',
  last_error_message: '',
  consecutive_failures: 0,
  duration_ms: 300,
  containers_total: 3,
  containers_running: 2,
  containers_unhealthy: 0,
  stats_missing: 0,
}

const server = { id: 7, name: 'docker-01', archived_at: null } as Server

describe('container metric cells', () => {
  it('shows missing metrics as unavailable, never as zero', () => {
    const c = container({ state: 'exited', cpu_percent: null, cpu_capacity: null, mem_used_bytes: null })
    render(
      <>
        <CpuValue c={c} />
        <MemoryValue c={c} />
      </>,
    )
    expect(screen.getAllByText('—')).toHaveLength(2)
    expect(screen.queryByText(/^0/)).not.toBeInTheDocument()
  })

  it('shows CPU above 100% and memory against host or explicit limit', () => {
    const { rerender } = render(<CpuValue c={container({})} />)
    expect(screen.getByText('150%')).toBeInTheDocument()
    // cpu_capacity is a CPU count (backend contract): 4 CPUs = 400%
    expect(screen.getByText('de 400% possíveis')).toBeInTheDocument()
    rerender(<MemoryValue c={container({})} />)
    expect(screen.getByText(/sem limite \(host 8 GiB\)/)).toBeInTheDocument()
    rerender(<MemoryValue c={container({ mem_limit_source: 'explicit', mem_limit_bytes: 2 * GiB, mem_percent: 50 })} />)
    expect(screen.getByText('50% de 2 GiB')).toBeInTheDocument()
  })
})

describe('DockerTab', () => {
  it('asks for confirmation before enabling and shows the prerequisites', async () => {
    const bodies: unknown[] = []
    mockApi({
      'GET /servers/7/docker': () => ok({ server_id: 7, enabled: false, status: { ...status, state: 'disabled' } }),
      'PATCH /servers/7/docker': (body) => {
        bodies.push(body)
        return ok(server)
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<DockerTab server={server} />)

    expect(await screen.findByText('Acesso ao Docker equivale a root')).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Monitoramento Docker' }))
    expect(bodies).toHaveLength(0)
    await user.click(await screen.findByRole('button', { name: 'Ativar' }))
    await screen.findByText('Acesso ao Docker equivale a root')
    expect(bodies).toEqual([{ enabled: true }])
  })

  it('groups the inventory by Compose project and totals absolute memory', async () => {
    mockApi({
      'GET /servers/7/docker': () => ok({ server_id: 7, enabled: true, status }),
      'POST /containers/search': () =>
        page([
          container({ id: 1 }),
          container({ id: 2, name: 'db', compose_service: 'db', mem_used_bytes: 2 * GiB, cpu_percent: 50 }),
          container({ id: 3, name: 'cron', compose_project: '', compose_service: '', state: 'exited', cpu_percent: null, mem_used_bytes: null }),
        ]),
    })
    renderWithProviders(<DockerTab server={server} />)

    const shop = await screen.findByRole('region', { name: 'Projeto Compose shop' })
    expect(within(shop).getByText('web')).toBeInTheDocument()
    expect(within(shop).getByText('db')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Sem Compose' })).getByText('cron')).toBeInTheDocument()
    expect(screen.getByText('3 GiB')).toBeInTheDocument()
    expect(screen.getByText('2 CPU')).toBeInTheDocument()
    expect(screen.getByText('2 de 3')).toBeInTheDocument()
  })
})

describe('ContainerDetailPage', () => {
  const detail = (over: Partial<ContainerDetail>): ContainerDetail => ({
    ...container({}),
    ports: [{ container: '80/tcp', host_ip: '0.0.0.0', host_port: '8080' }],
    networks: [{ name: 'shop_default', ip_address: '172.18.0.2' }],
    mounts: [{ type: 'volume', source: 'shop_data', destination: '/data', read_only: true }],
    docker: status,
    unhealthy_alerts_global: true,
    events: [
      { kind: 'restarted', source: 'poll', occurred_at: '2026-12-04T10:00:00Z', not_before: '2026-12-04T09:59:00Z', from: '', to: '', count: 2 },
      { kind: 'started', source: 'docker', occurred_at: '2026-12-01T10:00:01Z', not_before: null, from: '', to: '', count: 0 },
    ],
    ...over,
  })

  const renderPage = () =>
    renderWithProviders(
      <Routes>
        <Route path="/containers/:id" element={<ContainerDetailPage />} />
      </Routes>,
      '/containers/1',
    )

  it('shows poll events as a window and docker events as exact times', async () => {
    mockApi({
      'GET /containers/1': () => ok(detail({})),
      'GET /containers/1/history': () => ok({ from: '', to: '', bucket_seconds: 60, points: [] }),
      'POST /alerts/search': () => page([]),
    })
    renderPage()

    expect(await screen.findByText(/^entre /)).toBeInTheDocument()
    expect(screen.getByText('Coleta (aproximado)')).toBeInTheDocument()
    expect(screen.getByText('2 reinício(s)')).toBeInTheDocument()
    expect(screen.getByText(/80\/tcp ← 0.0.0.0:8080/)).toBeInTheDocument()
    expect(screen.getByText(/somente leitura/)).toBeInTheDocument()
  })

  it('scopes alerts to the container identity and saves both preferences', async () => {
    const alertBodies: unknown[] = []
    const policyBodies: unknown[] = []
    mockApi({
      'GET /containers/1': () => ok(detail({ ignore_alerts: true })),
      'GET /containers/1/history': () => ok({ from: '', to: '', bucket_seconds: 60, points: [] }),
      'POST /alerts/search': (body) => {
        alertBodies.push(body)
        return page([])
      },
      'PATCH /containers/1/policy': (body) => {
        policyBodies.push(body)
        return ok(body)
      },
    })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('switch', { name: 'Deve ficar em execução' }))
    expect(policyBodies).toEqual([{ expect_running: true, ignore_alerts: true, unhealthy_alerts: null }])
    expect(alertBodies[0]).toMatchObject({ server_id: 7, resource: 'compose:shop/web/1' })
  })

  it('lets a container decide whether a failing health check alerts, against the global default', async () => {
    const policyBodies: unknown[] = []
    let current = detail({ health: 'unhealthy' })
    mockApi({
      'GET /containers/1': () => ok(current),
      'GET /containers/1/history': () => ok({ from: '', to: '', bucket_seconds: 60, points: [] }),
      'POST /alerts/search': () => page([]),
      'PATCH /containers/1/policy': (body) => {
        policyBodies.push(body)
        current = { ...current, ...(body as Partial<ContainerDetail>) }
        return ok(body)
      },
    })
    const user = userEvent.setup()
    renderPage()

    const choice = await screen.findByRole('group', { name: 'Alerta quando o health check falhar' })
    expect(within(choice).getByRole('button', { name: 'Padrão (alertar)' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(within(choice).getByRole('button', { name: 'Não alertar' }))
    await waitFor(() => expect(policyBodies).toEqual([{ expect_running: false, ignore_alerts: false, unhealthy_alerts: false }]))
    await waitFor(() => expect(within(choice).getByRole('button', { name: 'Não alertar' })).toHaveAttribute('aria-pressed', 'true'))

    await user.click(within(choice).getByRole('button', { name: 'Padrão (alertar)' }))
    await waitFor(() => expect(policyBodies.at(-1)).toEqual({ expect_running: false, ignore_alerts: false, unhealthy_alerts: null }))
  })
})
