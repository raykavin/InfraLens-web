import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Webhook } from '@/api/types'
import { useSession } from '@/features/auth/hooks'
import { fail, mockApi, ok, renderWithProviders, sessionAs } from '@/test/utils'
import { WebhooksPage } from './WebhooksPage'

const policy = () => ok({ max_timeout_seconds: 10, max_attempts: 5, max_headers: 10, private_networks: ['10.20.30.0/24'] })
const hook: Webhook = {
  id: 7,
  name: 'Chat de operações',
  description: 'Canal #ops',
  url: 'https://chat.example.com/hooks/ops',
  enabled: true,
  header_names: ['Authorization'],
  timeout_seconds: 5,
  max_attempts: 3,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
  updated_by: 'Ana Souza',
}
const page = (data: Webhook[]) =>
  ok({ data, total: data.length, page: 1, per_page: 20, total_pages: data.length ? 1 : 0, has_next: false, has_prev: false })

type User = ReturnType<typeof userEvent.setup>

/** Pastes instead of typing key by key: the same events for these fields, much faster. */
async function fill(user: User, label: string, text: string) {
  await user.click(screen.getByLabelText(label))
  await user.paste(text)
}

async function openNewForm(user: User) {
  renderWithProviders(<WebhooksPage />, '/notifications/webhooks')
  expect(await screen.findByText('Nenhum webhook cadastrado')).toBeInTheDocument()
  await user.click((await screen.findAllByRole('button', { name: 'Novo webhook' }))[0])
  await fill(user, 'Nome', 'Tickets')
  await fill(user, 'URL de destino', 'https://tickets.example.com/in')
}

function SessionLoaded() {
  return useSession().data ? <p>sessão carregada</p> : null
}

describe('Webhooks', () => {
  it('creates a webhook with a generated secret and a custom header', async () => {
    const bodies: unknown[] = []
    mockApi({
      'POST /webhooks/search': () => page([]),
      'GET /webhooks/policy': policy,
      'POST /webhooks': (body) => {
        bodies.push(body)
        return { status: 201, body: { success: true, data: { ...hook, id: 8 } } }
      },
    })
    const user = userEvent.setup()
    await openNewForm(user)

    expect(screen.getByText(/redes liberadas: 10\.20\.30\.0\/24/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gerar' }))
    const secret = (screen.getByLabelText('Segredo de assinatura') as HTMLInputElement).value
    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/)
    await user.click(screen.getByRole('button', { name: 'Adicionar cabeçalho' }))
    await fill(user, 'Nome do cabeçalho 1', 'Authorization')
    await fill(user, 'Valor do cabeçalho 1', 'Bearer t0k3n')
    expect(screen.getByLabelText('Tempo limite por tentativa (s)')).toHaveValue(5)
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toEqual({
      name: 'Tickets',
      description: '',
      url: 'https://tickets.example.com/in',
      enabled: true,
      secret,
      headers: [{ name: 'Authorization', value: 'Bearer t0k3n' }],
      timeout_seconds: 5,
      max_attempts: 3,
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows the API field errors in Portuguese next to their fields and focuses the first one', async () => {
    mockApi({
      'POST /webhooks/search': () => page([]),
      'GET /webhooks/policy': policy,
      'POST /webhooks': () =>
        fail(400, [
          { code: 'invalid_field', message: 'points to a private address outside the allowed networks', details: { field: 'url' } },
          { code: 'invalid_field', message: 'is required', details: { field: 'secret' } },
        ]),
    })
    const user = userEvent.setup()
    await openNewForm(user)
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    const url = screen.getByLabelText('URL de destino')
    expect(await screen.findByText('Aponta para um endereço privado fora das redes liberadas')).toBeInTheDocument()
    expect(url).toHaveAttribute('aria-invalid', 'true')
    await waitFor(() => expect(url).toHaveFocus())
    expect(screen.getByLabelText('Segredo de assinatura')).toHaveAccessibleDescription(/Obrigatório$/)
  })

  it('points a repeated name to the name field', async () => {
    mockApi({
      'POST /webhooks/search': () => page([]),
      'GET /webhooks/policy': policy,
      'POST /webhooks': () => fail(409, [{ code: 'ERR_CONFLICT', message: 'A record with the same name already exists' }]),
    })
    const user = userEvent.setup()
    await openNewForm(user)
    await user.click(screen.getByRole('button', { name: 'Gerar' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Já existe um webhook com esse nome')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the stored secret and header values unless they are replaced', async () => {
    const bodies: unknown[] = []
    mockApi({
      'POST /webhooks/search': () => page([hook]),
      'GET /webhooks/policy': policy,
      'PATCH /webhooks/7': (body) => {
        bodies.push(body)
        return ok(hook)
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<WebhooksPage />, '/notifications/webhooks')
    await user.click(await screen.findByRole('button', { name: 'Editar Chat de operações' }))

    expect(screen.getByLabelText('Segredo de assinatura')).toHaveValue('')
    expect(screen.getByLabelText('Nome do cabeçalho 1')).toHaveValue('Authorization')
    expect(screen.getByLabelText('Valor do cabeçalho 1')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ secret: null, headers: [{ name: 'Authorization', value: null }] })
  })

  it('asks for a value again when a stored header is renamed', async () => {
    const bodies: unknown[] = []
    mockApi({
      'POST /webhooks/search': () => page([hook]),
      'GET /webhooks/policy': policy,
      'PATCH /webhooks/7': (body) => {
        bodies.push(body)
        return ok(hook)
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<WebhooksPage />, '/notifications/webhooks')
    await user.click(await screen.findByRole('button', { name: 'Editar Chat de operações' }))
    const name = screen.getByLabelText('Nome do cabeçalho 1')
    await user.clear(name)
    await user.paste('X-Token')

    expect(screen.getByLabelText('Valor do cabeçalho 1')).not.toHaveAttribute('placeholder', 'Mantido')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ headers: [{ name: 'X-Token', value: '' }] })
  })

  it('offers a retry when the list cannot be loaded', async () => {
    let calls = 0
    mockApi({
      'POST /webhooks/search': () => (++calls === 1 ? fail(500, [{ code: 'ERR_INTERNAL', message: 'Internal error' }]) : page([hook])),
      'GET /webhooks/policy': policy,
    })
    const user = userEvent.setup()
    renderWithProviders(<WebhooksPage />, '/notifications/webhooks')

    await user.click(await screen.findByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Chat de operações')).toBeInTheDocument()
  })

  it('sends the form once while it is being saved', async () => {
    let finish = () => {}
    let posts = 0
    mockApi({
      'POST /webhooks/search': () => page([]),
      'GET /webhooks/policy': policy,
      'POST /webhooks': async () => {
        posts++
        await new Promise<void>((done) => (finish = done))
        return { status: 201, body: { success: true, data: { ...hook, id: 8 } } }
      },
    })
    const user = userEvent.setup()
    await openNewForm(user)
    await user.click(screen.getByRole('button', { name: 'Gerar' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('button', { name: 'Salvando…' })).toBeDisabled()
    await user.type(screen.getByLabelText('Nome'), '{Enter}')
    expect(posts).toBe(1)
    finish()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(posts).toBe(1)
  })

  it('sends a test event only on an explicit click and shows the answer', async () => {
    let sent = 0
    mockApi({
      'POST /webhooks/search': () => page([hook]),
      'GET /webhooks/policy': policy,
      'POST /webhooks/7/test': () => {
        sent++
        return ok({
          outcome: 'blocked',
          status: 0,
          duration_ms: 3,
          error: 'destination address not allowed by the network policy',
          response: '',
          sent_at: '2026-12-06T10:00:00Z',
          delivery_id: 'dlv-123',
        })
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<WebhooksPage />, '/notifications/webhooks')
    await user.click(await screen.findByRole('button', { name: 'Testar Chat de operações' }))
    expect(sent).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Enviar teste' }))

    expect(await screen.findByText('Bloqueado pela política de rede')).toBeInTheDocument()
    expect(screen.getByText('Sem resposta')).toBeInTheDocument()
    expect(screen.getByText('Endereço de destino não permitido pela política de rede')).toBeInTheDocument()
    expect(screen.getByText('dlv-123')).toBeInTheDocument()
    expect(sent).toBe(1)
  })

  it('removes a webhook only after confirmation', async () => {
    let deleted = 0
    mockApi({
      'POST /webhooks/search': () => page(deleted ? [] : [hook]),
      'GET /webhooks/policy': policy,
      'DELETE /webhooks/7': () => {
        deleted++
        return { status: 204, body: undefined }
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<WebhooksPage />, '/notifications/webhooks')
    await user.click(await screen.findByRole('button', { name: 'Remover Chat de operações' }))
    expect(deleted).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Remover' }))

    expect(await screen.findByText('Nenhum webhook cadastrado')).toBeInTheDocument()
    expect(deleted).toBe(1)
  })

  it('offers no changes without notifications:write', async () => {
    const admin = sessionAs('admin')
    mockApi({
      'GET /auth/session': () => ok({ ...admin, permissions: admin.permissions.filter((p) => p !== 'notifications:write') }),
      'POST /webhooks/search': () => page([hook]),
      'GET /webhooks/policy': policy,
    })
    renderWithProviders(
      <>
        <SessionLoaded />
        <WebhooksPage />
      </>,
      '/notifications/webhooks',
    )

    expect(await screen.findByText('Chat de operações')).toBeInTheDocument()
    expect(await screen.findByText('sessão carregada')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Novo webhook|Editar|Testar|Remover/ })).not.toBeInTheDocument()
  })
})
