import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Delivery, DeliveryDetail } from '@/api/types'
import { fail, mockApi, ok, renderWithProviders } from '@/test/utils'
import { DeliveriesPage } from './DeliveriesPage'

const page = <T,>(data: T[]) =>
  ok({ data, total: data.length, page: 1, per_page: 20, total_pages: data.length ? 1 : 0, has_next: false, has_prev: false })

const exhausted: Delivery = {
  id: 31,
  public_id: 'Q2VJ7XK4',
  event_type: 'alert.opened',
  alert_id: 9,
  rules: [{ id: 1, name: 'Produção' }],
  server_id: 4,
  server_name: 'web-01',
  kind: 'disk',
  resource: '/var',
  severity: 'critical',
  channel: 'webhook',
  destination: 'Chat de operações',
  webhook_id: 7,
  user_id: null,
  status: 'exhausted',
  attempts: 2,
  max_attempts: 2,
  next_attempt_at: null,
  last_status: 503,
  last_error: 'HTTP 503',
  created_at: '2026-12-01T10:00:00Z',
  completed_at: '2026-12-01T10:01:00Z',
}

const detail: DeliveryDetail = {
  ...exhausted,
  payload: { id: 'Q2VJ7XK4', type: 'alert.opened' },
  attempt_log: [
    { number: 1, started_at: '2026-12-01T10:00:00Z', duration_ms: 120, outcome: 'failed', status: 0, error: 'timed out', response: '' },
    { number: 2, started_at: '2026-12-01T10:01:00Z', duration_ms: 80, outcome: 'failed', status: 503, error: 'HTTP 503', response: 'busy' },
  ],
}

describe('Entregas', () => {
  it('lists deliveries filtered from the link with their state and last answer', async () => {
    const searches: unknown[] = []
    mockApi({
      'POST /notification-deliveries/search': (body) => {
        searches.push(body)
        return page([exhausted])
      },
    })
    renderWithProviders(<DeliveriesPage />, '/notifications/deliveries?status=exhausted&channel=webhook')

    const table = await screen.findByRole('table')
    expect(within(table).getByText('Chat de operações')).toBeInTheDocument()
    expect(within(table).getByText('Tentativas esgotadas')).toBeInTheDocument()
    expect(within(table).getByText('2 de 2 tentativas')).toBeInTheDocument()
    expect(within(table).getByText('HTTP 503')).toBeInTheDocument()
    expect(within(table).getByText('web-01 · Disco · /var')).toBeInTheDocument()
    expect(searches[0]).toEqual({ status: 'exhausted', channel: 'webhook', page: { page: 1, per_page: 20 } })
  })

  it('opens a delivery with every attempt and what it sends', async () => {
    mockApi({
      'POST /notification-deliveries/search': () => page([exhausted]),
      'GET /notification-deliveries/31': () => ok(detail),
    })
    const user = userEvent.setup()
    renderWithProviders(<DeliveriesPage />, '/notifications/deliveries')

    await user.click(await screen.findByRole('button', { name: /Detalhes/ }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Q2VJ7XK4')).toBeInTheDocument()
    expect(within(dialog).getByText('Tempo limite esgotado')).toBeInTheDocument()
    expect(within(dialog).getByText('busy')).toBeInTheDocument()
    expect(within(dialog).getByText(/"type": "alert.opened"/)).toBeInTheDocument()
    expect(within(dialog).getByText(/pelo menos uma vez/)).toBeInTheDocument()
  })

  it('gives the focus back to its button when the detail closes', async () => {
    mockApi({
      'POST /notification-deliveries/search': () => page([exhausted]),
      'GET /notification-deliveries/31': () => ok(detail),
    })
    const user = userEvent.setup()
    renderWithProviders(<DeliveriesPage />, '/notifications/deliveries')

    const button = await screen.findByRole('button', { name: /Detalhes/ })
    await user.click(button)
    expect(await within(await screen.findByRole('dialog')).findByText('Q2VJ7XK4')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(button).toHaveFocus()
  })

  it('shows an error with a retry when the history cannot be loaded', async () => {
    let calls = 0
    mockApi({
      'POST /notification-deliveries/search': () => (++calls === 1 ? fail(500, [{ code: 'ERR_INTERNAL', message: 'boom' }]) : page([exhausted])),
    })
    const user = userEvent.setup()
    renderWithProviders(<DeliveriesPage />, '/notifications/deliveries')

    await user.click(await screen.findByRole('button', { name: /Tentar novamente/ }))
    expect(await screen.findByText('Chat de operações')).toBeInTheDocument()
  })

  it('tells an empty history apart from a search without results', async () => {
    mockApi({ 'POST /notification-deliveries/search': () => page([]) })
    renderWithProviders(<DeliveriesPage />, '/notifications/deliveries')
    expect(await screen.findByText('Nenhuma entrega ainda')).toBeInTheDocument()
  })
})
