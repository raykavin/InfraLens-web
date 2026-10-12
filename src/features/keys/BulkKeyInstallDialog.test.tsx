import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { KeyOperation } from '@/api/types'
import { Button } from '@/components/ui/button'
import { mockApi, ok, renderWithProviders } from '@/test/utils'
import { BulkKeyInstallDialog } from './BulkKeyInstallDialog'

const item = (id: number, name: string, trusted: boolean, state = 'auth_error') => ({
  id,
  name,
  host: `10.0.0.${id}`,
  port: 4412,
  username: 'monitor',
  host_key_status: trusted ? 'trusted' : 'unknown',
  status: { state },
})
const page = <T,>(data: T[]) => ok({ data, total: data.length, page: 1, per_page: 100, total_pages: 1, has_next: false, has_prev: false })

const op = (id: string, name: string, status: KeyOperation['status'], message = ''): KeyOperation => ({
  id,
  kind: 'install',
  server_id: 0,
  server_name: name,
  credential_id: 9,
  remote_user: 'monitor',
  status,
  message,
  steps: [],
  started_at: '2026-06-01T00:00:00Z',
})

describe('BulkKeyInstallDialog', () => {
  it('installs on the selected eligible servers with one temporary password and reports each result', async () => {
    const bodies: unknown[] = []
    const ops = { a: op('a', 'web-01', 'succeeded'), b: op('b', 'db-01', 'failed', 'SSH authentication failed') }
    mockApi({
      'POST /servers/search': () =>
        page([item(1, 'web-01', true), item(2, 'db-01', true), item(3, 'new-01', false, 'pending'), item(4, 'ok-01', true, 'up')]),
      'POST /credentials/search': () => page([]),
      'POST /key-operations/install-bulk': (body) => {
        bodies.push(body)
        return ok({ operations: [ops.a, ops.b], skipped: [{ server_id: 4, name: 'ok-01', reason: 'server_archived' }] })
      },
      'GET /key-operations/a': () => ok(ops.a),
      'GET /key-operations/b': () => ok(ops.b),
    })
    const user = userEvent.setup()
    renderWithProviders(<BulkKeyInstallDialog credentialId={9} trigger={<Button>Em massa</Button>} />)
    await user.click(screen.getByRole('button', { name: 'Em massa' }))

    expect(await screen.findByRole('checkbox', { name: /new-01/ })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Com erro de autenticação' }))
    expect(screen.getByRole('checkbox', { name: /web-01/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /ok-01/ })).not.toBeChecked()

    const submit = screen.getByRole('button', { name: 'Instalar em 2 servidor(es)' })
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Senha do usuário remoto'), 'temp-pass')
    await user.click(submit)

    expect(await screen.findByText(/1 concluída\(s\) · 1 com falha/)).toBeInTheDocument()
    expect(screen.getByText('SSH authentication failed')).toBeInTheDocument()
    expect(screen.getByText(/Servidor arquivado/)).toBeInTheDocument()
    expect(bodies).toEqual([
      { server_ids: [1, 2], credential_id: 9, remote_user: '', access: { password: 'temp-pass' }, use_for_monitoring: true },
    ])
  })
})
