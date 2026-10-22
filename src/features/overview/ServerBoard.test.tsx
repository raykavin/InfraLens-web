import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getPreference } from '@/hooks/usePreferences'
import type { ServerListItem, Status } from '@/api/types'
import { mockApi, ok, renderWithProviders } from '@/test/utils'
import { ServerBoard } from './ServerBoard'

const status: Status = {
  state: 'up',
  consecutive_failures: 0,
  first_failure_at: null,
  last_success_at: null,
  last_failure_at: null,
  last_collection_at: null,
  last_result: 'success',
  last_error_category: '',
  last_error_message: '',
  open_incident_id: null,
  last_sample_at: null,
  stale: false,
  cpu_percent: 12,
  memory_percent: 40,
  swap_percent: null,
  disk_max_percent: 91,
  load1: 0.5,
  cpu_count: 4,
  hostname: '',
  os_name: '',
  kernel_version: '',
  architecture: '',
  uptime_seconds: 3600,
  iowait_percent: null,
  load5: null,
  load15: null,
  mem_total_bytes: null,
  mem_avail_bytes: null,
  swap_total_bytes: null,
  swap_used_bytes: null,
  disk_max_mount: '/var',
  disk_max_avail_bytes: null,
  boot_time: null,
  last_duration_ms: null,
}
const server = (id: number, name: string): ServerListItem => ({
  id,
  name,
  description: '',
  host: `${name}.lan`,
  port: 22,
  username: 'monitor',
  credential_id: null,
  credential: null,
  tags: ['prod', 'web', 'eu', 'extra'],
  monitoring_enabled: true,
  docker_enabled: false,
  archived_at: null,
  host_key_status: 'trusted',
  host_key_fingerprint: '',
  pending_host_key_fingerprint: '',
  host_key_verified_at: null,
  created_at: '',
  updated_at: '',
  status,
  open_warnings: 0,
  open_criticals: 1,
  docker: null,
})

describe('ServerBoard', () => {

  it('renders cards, switches to the table and remembers the choice; trends come in one request', async () => {
    const data = [server(1, 'web-01'), server(2, 'web-02')]
    const fetchMock = mockApi({
      'POST /servers/search': () => ok({ data, total: 2, page: 1, per_page: 48, total_pages: 1, has_next: false, has_prev: false }),
      'GET /servers/tags': () => ok([]),
      'GET /system': () => ok({ alerts: { thresholds: {} }, docker: { thresholds: {} } }),
      'GET /servers/trends': () => ok({ from: '', to: '', bucket_seconds: 120, series: { 1: [{ start: '', cpu: 10, mem: null }] } }),
    })
    renderWithProviders(<ServerBoard />)

    expect(await screen.findByRole('article', { name: 'web-01' })).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Disco mais ocupado de web-01 (/var)' })).toBeInTheDocument()
    expect(screen.getAllByText('+2')).toHaveLength(2) // third and fourth tags folded

    await userEvent.click(screen.getByRole('button', { name: 'Tabela' }))
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(getPreference('overview.view')).toBe('table')

    const trendCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/servers/trends'))
    expect(trendCalls).toHaveLength(1)
  })
})
