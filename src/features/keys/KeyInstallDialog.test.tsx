import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { KeyOperation, Server } from '@/api/types'
import { Button } from '@/components/ui/button'
import { mockApi, ok, renderWithProviders } from '@/test/utils'
import { KeyInstallDialog } from './KeyInstallDialog'

const server = (over: Partial<Server> = {}): Server => ({
  id: 5,
  name: 'web-01',
  description: '',
  host: '10.0.0.5',
  port: 4412,
  username: 'monitor',
  credential_id: null,
  credential: null,
  tags: [],
  monitoring_enabled: true,
  docker_enabled: false,
  archived_at: null,
  host_key_status: 'unknown',
  host_key_fingerprint: '',
  pending_host_key_fingerprint: '',
  host_key_verified_at: null,
  created_at: '2026-06-01T00:00:00Z',
  updated_at: '2026-06-01T00:00:00Z',
  ...over,
})

const emptyPage = ok({ data: [], total: 0, page: 1, per_page: 100, total_pages: 0, has_next: false, has_prev: false })

describe('KeyInstallDialog', () => {
  it('requires a confirmed host identity, then sends the temporary password once and shows progress', async () => {
    let current = server()
    const installs: unknown[] = []
    const op: KeyOperation = {
      id: 'op1',
      kind: 'install',
      server_id: 5,
      server_name: 'web-01',
      credential_id: 9,
      remote_user: 'monitor',
      status: 'succeeded',
      steps: [
        { name: 'verify_host_identity', status: 'done' },
        { name: 'install_public_key', status: 'done' },
        { name: 'verify_new_key', status: 'done' },
      ],
      started_at: '2026-06-01T00:00:00Z',
    }
    mockApi({
      'POST /servers/search': () => emptyPage,
      'POST /credentials/search': () => emptyPage,
      'GET /servers/5': () => ok({ server: current, status: {}, filesystems: [], installations: [], recent_collections: [] }),
      'POST /servers/5/host-key/scan': () =>
        ok({ status: 'unknown', presented_fingerprint: 'SHA256:abc', presented_algorithm: 'ssh-ed25519', trusted_fingerprint: '' }),
      'POST /servers/5/host-key/trust': (body) => {
        expect(body).toEqual({ fingerprint: 'SHA256:abc' })
        current = server({ host_key_status: 'trusted', host_key_fingerprint: 'SHA256:abc' })
        return ok(current)
      },
      'POST /key-operations/install': (body) => {
        installs.push(body)
        return ok(op)
      },
      'GET /key-operations/op1': () => ok(op),
    })
    const user = userEvent.setup()
    renderWithProviders(<KeyInstallDialog serverId={5} credentialId={9} trigger={<Button>Instalar</Button>} />)
    await user.click(screen.getByRole('button', { name: 'Instalar' }))

    expect(await screen.findByLabelText('Usuário remoto')).toHaveValue('monitor')
    await user.type(screen.getByLabelText('Senha do usuário remoto'), 'temp-pass')
    const submit = screen.getByRole('button', { name: 'Instalar chave' })
    expect(submit).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Consultar chave do host' }))
    expect(await screen.findByText('SHA256:abc')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'A impressão digital confere' }))
    const confirm = await screen.findByRole('alertdialog')
    await user.click(within(confirm).getByRole('button', { name: 'Confirmar identidade' }))

    expect(await screen.findByText('Identidade confirmada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Instalar chave' }))

    expect(await screen.findByText('Concluído com sucesso')).toBeInTheDocument()
    expect(installs).toEqual([
      { server_id: 5, credential_id: 9, remote_user: 'monitor', access: { password: 'temp-pass' }, use_for_monitoring: true },
    ])
    expect(screen.queryByDisplayValue('temp-pass')).not.toBeInTheDocument()
  })
})
