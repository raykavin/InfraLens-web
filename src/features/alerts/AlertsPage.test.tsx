import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { mockApi, ok, renderWithProviders } from '@/test/utils'
import { AlertsPage } from './AlertsPage'

const page = <T,>(data: T[]) => ok({ data, total: data.length, page: 1, per_page: 20, total_pages: 1, has_next: false, has_prev: false })

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname + l.search}</p>
}

describe('AlertsPage', () => {
  it('opens the alert a link points to and forgets it once closed', async () => {
    mockApi({
      'POST /alerts/search': () => page([]),
      'GET /alerts/7': () =>
        ok({
          alert: {
            id: 7,
            server: { id: 3, name: 'web-01' },
            server_id: 3,
            kind: 'disk',
            resource: '/var',
            severity: 'critical',
            status: 'open',
            value: 96,
            threshold: 90,
            message: 'Disco /var em 96%',
            opened_at: '2026-12-11T10:00:00Z',
            last_seen_at: '2026-12-11T10:05:00Z',
            resolved_at: null,
            resolution: '',
            container_id: null,
          },
          events: [],
        }),
    })
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <AlertsPage />
        <Where />
      </>,
      '/alerts?alerta=7&severity=critical',
    )

    const dialog = await screen.findByRole('dialog')
    expect(await screen.findByText('Disco /var em 96%')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('web-01')
    expect(screen.getByRole('heading', { name: /Alerta de .* \(\/var\)/ })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByTestId('where')).toHaveTextContent('/alerts?severity=critical')
  })

  it('ignores a link that is not an alert id', async () => {
    mockApi({ 'POST /alerts/search': () => page([]) })
    renderWithProviders(<AlertsPage />, '/alerts?alerta=abc')
    expect(await screen.findByText('Nenhum alerta aberto')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
