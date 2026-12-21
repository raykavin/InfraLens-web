import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { NotificationRecipient, NotificationRule, Webhook } from '@/api/types'
import { fail, mockApi, ok, renderWithProviders } from '@/test/utils'
import { RulesPage } from './RulesPage'

const page = <T,>(data: T[]) =>
  ok({ data, total: data.length, page: 1, per_page: 20, total_pages: data.length ? 1 : 0, has_next: false, has_prev: false })

const webhook = (id: number, name: string, enabled = true): Webhook => ({
  id,
  name,
  description: '',
  url: `https://hooks.example.com/${id}`,
  enabled,
  header_names: [],
  timeout_seconds: 5,
  max_attempts: 3,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
  updated_by: 'Ana Souza',
})

const recipients: NotificationRecipient[] = [
  { id: 1, name: 'Ana Souza', email: 'ana@example.test', alerts: true, containers: true, devices: 2, disabled: false, last_login_at: '2026-12-01T10:00:00Z' },
  { id: 2, name: 'Bruno Lima', email: '', alerts: false, containers: false, devices: 1, disabled: false, last_login_at: '2026-12-01T10:00:00Z' },
  { id: 3, name: 'Carla Dias', email: '', alerts: true, containers: false, devices: 0, disabled: false, last_login_at: null },
]

const rule: NotificationRule = {
  id: 1,
  name: 'Produção',
  description: 'Plantão',
  enabled: true,
  kinds: ['cpu', 'container_stopped'],
  min_severity: 'critical',
  on_open: true,
  on_change: false,
  on_recovery: true,
  server_ids: [4],
  tags: ['prod'],
  compose_projects: [],
  services: [],
  containers: [],
  cooldown_seconds: 0,
  repeat_seconds: 900,
  webhook_ids: [7, 8],
  user_ids: [1],
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
  updated_by: 'Ana Souza',
}

const choices = {
  'POST /webhooks/search': () => page([webhook(7, 'Chat de operações'), webhook(8, 'Pager', false)]),
  'POST /servers/search': () => page([{ id: 4, name: 'web-01', host: '10.0.0.4' }]),
  'GET /notification-rules/recipients': () => ok(recipients),
}

type User = ReturnType<typeof userEvent.setup>

async function openNewForm(user: User) {
  renderWithProviders(<RulesPage />, '/notifications/rules')
  expect(await screen.findByText('Nenhuma regra cadastrada')).toBeInTheDocument()
  await user.click((await screen.findAllByRole('button', { name: 'Nova regra' }))[0])
  await user.click(screen.getByLabelText('Nome'))
  await user.paste('Produção')
  await screen.findByLabelText(/^Carla Dias/) // the choices loaded
}

describe('Regras de notificação', () => {
  it('creates a rule for several webhooks and users and says who would receive nothing', async () => {
    const bodies: unknown[] = []
    let answer = () => {}
    const answered = new Promise<void>((resolve) => (answer = resolve))
    mockApi({
      ...choices,
      'POST /notification-rules/search': () => page([]),
      'POST /notification-rules': async (body) => {
        bodies.push(body)
        await answered
        return { status: 201, body: { success: true, data: { ...rule, ...(body as object) } } }
      },
    })
    const user = userEvent.setup()
    await openNewForm(user)

    expect(screen.getByText(/O perfil não permite ver alertas/)).toBeInTheDocument() // Bruno: a profile without alerts
    expect(screen.getByText(/Nenhum navegador com push/)).toBeInTheDocument() // Carla: no browser yet
    expect(screen.getByText(/Sem acesso a containers/)).toBeInTheDocument() // Carla: every kind includes containers
    expect(screen.getByRole('checkbox', { name: 'Carla Dias' })).toHaveAccessibleDescription(/Nenhum navegador com push/)
    expect(screen.getByText(/Desativado: não recebe eventos/)).toBeInTheDocument() // the Pager webhook

    await user.click(screen.getByLabelText('CPU'))
    await user.click(screen.getByLabelText('Container parado'))
    await user.click(screen.getByRole('button', { name: 'Só crítico' }))
    await user.click(screen.getByLabelText(/^Mudança de severidade/))
    await user.click(screen.getByLabelText(/^web-01/))
    await user.click(screen.getByLabelText('Tags'))
    await user.paste('prod, web')
    await user.clear(screen.getByLabelText('Intervalo mínimo entre aberturas (minutos)'))
    await user.type(screen.getByLabelText('Intervalo mínimo entre aberturas (minutos)'), '10')
    await user.click(screen.getByLabelText(/^Chat de operações/))
    await user.click(screen.getByLabelText(/^Pager/))
    await user.click(screen.getByLabelText(/^Ana Souza/))
    await user.click(screen.getByLabelText(/^Carla Dias/))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('button', { name: 'Salvando…' })).toBeDisabled()
    answer()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(bodies).toEqual([
      {
        name: 'Produção',
        description: '',
        enabled: true,
        kinds: ['cpu', 'container_stopped'],
        min_severity: 'critical',
        on_open: true,
        on_change: true,
        on_recovery: true,
        server_ids: [4],
        tags: ['prod', 'web'],
        compose_projects: [],
        services: [],
        containers: [],
        cooldown_seconds: 600,
        repeat_seconds: 0,
        webhook_ids: [7, 8],
        user_ids: [1, 3],
      },
    ])
  }, 15_000) // about 3 s of interactions alone: slow when all test files run in parallel

  it('covers every container unless the user chooses some, and then wants at least one', async () => {
    const bodies: { compose_projects: string[]; services: string[]; containers: string[] }[] = []
    mockApi({
      ...choices,
      'POST /notification-rules/search': () => page([]),
      'POST /notification-rules': (body) => {
        bodies.push(body as (typeof bodies)[number])
        return { status: 201, body: { success: true, data: { ...rule, ...(body as object) } } }
      },
    })
    const user = userEvent.setup()
    await openNewForm(user)
    await user.click(screen.getByLabelText(/^Ana Souza/))

    const scope = screen.getByRole('group', { name: 'Containers que a regra acompanha' })
    expect(within(scope).getByRole('button', { name: 'Todos os containers' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/sem precisar listá-los/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Projetos Compose')).not.toBeInTheDocument()

    await user.click(within(scope).getByRole('button', { name: 'Só os escolhidos' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    const projects = screen.getByLabelText('Projetos Compose')
    expect(await screen.findByText(/Informe pelo menos um projeto, serviço ou container/)).toBeInTheDocument()
    await waitFor(() => expect(projects).toHaveFocus())
    expect(bodies).toHaveLength(0)

    await user.type(projects, 'shop')
    expect(screen.queryByText(/Informe pelo menos um projeto/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ compose_projects: ['shop'], services: [], containers: [] })
  })

  it('opens a rule with Docker filters on the chosen ones, and drops them when switched to every container', async () => {
    const bodies: unknown[] = []
    const filtered = { ...rule, compose_projects: ['shop'], containers: ['shop-web-1'] }
    mockApi({
      ...choices,
      'POST /notification-rules/search': () => page([filtered]),
      'PATCH /notification-rules/1': (body) => {
        bodies.push(body)
        return ok({ ...filtered, ...(body as object) })
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<RulesPage />, '/notifications/rules')
    expect(await screen.findByText('1 servidor · tags prod · Docker shop, shop-web-1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Editar Produção' }))

    const scope = await screen.findByRole('group', { name: 'Containers que a regra acompanha' })
    expect(within(scope).getByRole('button', { name: 'Só os escolhidos' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Projetos Compose')).toHaveValue('shop')
    await user.click(within(scope).getByRole('button', { name: 'Todos os containers' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ compose_projects: [], services: [], containers: [] })
  })

  it('shows the errors of the API next to the fields', async () => {
    mockApi({
      ...choices,
      'POST /notification-rules/search': () => page([]),
      'POST /notification-rules': () =>
        fail(400, [
          { code: 'ERR_VALIDATION', message: 'an enabled rule needs at least one webhook or user', details: { field: 'webhook_ids' } },
          { code: 'ERR_VALIDATION', message: 'must be 0 or between 900 and 604800', details: { field: 'repeat_seconds' } },
        ]),
    })
    const user = userEvent.setup()
    await openNewForm(user)
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Uma regra ativa precisa de pelo menos um webhook ou usuário')).toBeInTheDocument()
    expect(screen.getByLabelText('Lembrete enquanto aberto (minutos)')).toHaveAccessibleDescription(/Use 0 ou de 15 a 10080 minutos/)
    expect(screen.getByLabelText(/^Chat de operações/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Nome')).toHaveValue('Produção') // the input is kept
  })

  it('focuses the error of a list with nothing to tick', async () => {
    mockApi({
      ...choices,
      'POST /webhooks/search': () => page([]),
      'POST /notification-rules/search': () => page([]),
      'POST /notification-rules': () =>
        fail(400, [{ code: 'ERR_VALIDATION', message: 'an enabled rule needs at least one webhook or user', details: { field: 'webhook_ids' } }]),
    })
    const user = userEvent.setup()
    await openNewForm(user)
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    const error = await screen.findByText('Uma regra ativa precisa de pelo menos um webhook ou usuário')
    await waitFor(() => expect(error).toHaveFocus())
  })

  it('retries a list of choices that failed to load without saving the form', async () => {
    let calls = 0
    const saves: unknown[] = []
    mockApi({
      ...choices,
      'POST /servers/search': () => (++calls === 1 ? fail(500, [{ code: 'ERR_INTERNAL', message: 'boom' }]) : choices['POST /servers/search']()),
      'POST /notification-rules/search': () => page([]),
      'POST /notification-rules': (body) => {
        saves.push(body)
        return ok(rule)
      },
    })
    const user = userEvent.setup()
    await openNewForm(user)
    await user.click(await screen.findByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByLabelText(/^web-01/)).toBeInTheDocument()
    expect(saves).toEqual([])
  })

  it('shows an error with a retry when the rules cannot be loaded', async () => {
    let calls = 0
    mockApi({ 'POST /notification-rules/search': () => (++calls === 1 ? fail(500, [{ code: 'ERR_INTERNAL', message: 'boom' }]) : page([rule])) })
    const user = userEvent.setup()
    renderWithProviders(<RulesPage />, '/notifications/rules')

    await user.click(await screen.findByRole('button', { name: /Tentar novamente/ }))
    expect(await screen.findByText('Produção')).toBeInTheDocument()
  })

  it('lists the rules with triggers, scope and recipients, and removes one', async () => {
    const removed: string[] = []
    mockApi({
      'POST /notification-rules/search': () => page(removed.length ? [] : [rule]),
      'DELETE /notification-rules/1': () => {
        removed.push('1')
        return { status: 204, body: undefined }
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<RulesPage />, '/notifications/rules')

    const row = (await screen.findByText('Produção')).closest('tr') as HTMLElement
    expect(within(row).getByText('CPU, Container parado')).toBeInTheDocument()
    expect(within(row).getByText('Só crítico · abertura, recuperação · lembrete a cada 15 min')).toBeInTheDocument()
    expect(within(row).getByText('1 servidor · tags prod · todos os containers')).toBeInTheDocument()
    expect(within(row).getByText('2 webhooks')).toBeInTheDocument()
    expect(within(row).getByText('1 usuário')).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: 'Remover Produção' }))
    await user.click(await screen.findByRole('button', { name: 'Remover' }))
    expect(await screen.findByText('Nenhuma regra cadastrada')).toBeInTheDocument()
    expect(removed).toEqual(['1'])
  })
})
