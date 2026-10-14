import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fail, mockApi, ok, renderWithProviders } from '@/test/utils'
import { AlertsTable } from './AlertsTable'

const page = <T,>(data: T[]) => ok({ data, total: data.length, page: 1, per_page: 20, total_pages: 1, has_next: false, has_prev: false })

describe('AlertsTable view states', () => {
  it('shows the empty state for no open alerts', async () => {
    mockApi({ 'POST /alerts/search': () => page([]) })
    renderWithProviders(<AlertsTable />)
    expect(screen.getByRole('status')).toHaveTextContent('Carregando')
    expect(await screen.findByText('Nenhum alerta aberto')).toBeInTheDocument()
  })

  it('shows an error with retry, then the data', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let calls = 0
    mockApi({
      'POST /alerts/search': () =>
        ++calls === 1
          ? fail(500, [])
          : page([
              {
                id: 1,
                server: { id: 3, name: 'db-01', host: 'db' },
                server_id: 3,
                kind: 'disk',
                resource: '/var',
                severity: 'critical',
                status: 'open',
                value: 93.5,
                threshold: 90,
                message: '',
                opened_at: '2026-06-01T10:00:00Z',
                last_seen_at: '2026-06-01T10:05:00Z',
                resolved_at: null,
                resolution: '',
              },
            ]),
    })
    const user = userEvent.setup()
    renderWithProviders(<AlertsTable />)

    expect(await screen.findByRole('alert')).toHaveTextContent('erro no servidor')
    await user.click(screen.getByRole('button', { name: /Tentar novamente/ }))

    expect(await screen.findByRole('link', { name: 'db-01' })).toHaveAttribute('href', '/servers/3')
    expect(screen.getByText('Crítico')).toBeInTheDocument()
    expect(screen.getByText('/var')).toBeInTheDocument()
  })
})
