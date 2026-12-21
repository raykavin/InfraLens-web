import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { AccessCatalog, User } from '@/api/types'
import { fail, mockApi, ok, renderWithProviders, sessionAs } from '@/test/utils'
import { AccessPage } from './AccessPage'

const catalog: AccessCatalog = {
  profiles: [
    { id: 'viewer', permissions: ['monitoring:read', 'account:self'] },
    { id: 'operator', permissions: ['monitoring:read', 'servers:write'] },
    { id: 'admin', permissions: ['monitoring:read', 'settings:write', 'users:write'] },
  ],
}

const user = (over: Partial<User>): User => ({
  id: 2,
  username: 'bruno',
  name: 'Bruno Lima',
  email: '',
  profile: 'viewer',
  disabled: false,
  locked: false,
  locked_until: null,
  has_password: true,
  password_changed_at: null,
  last_login_at: null,
  created_at: '2026-12-01T10:00:00Z',
  ...over,
})

describe('Acessos', () => {
  it('shows what each profile allows, and no accounts to someone who may not see them', async () => {
    mockApi({ 'GET /auth/session': () => ok(sessionAs('operator')), 'GET /access': () => ok(catalog) })
    renderWithProviders(<AccessPage />, '/access')

    const admin = await screen.findByRole('region', { name: 'Administrador' })
    expect(within(admin).getByText('Alterar as configurações gerais')).toBeInTheDocument()
    expect(within(admin).getByText('Administrar usuários e senhas')).toBeInTheDocument()
    expect(within(admin).queryByText('Seu perfil')).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /Operador/ })).getByText('Seu perfil')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /Usuários/ })).not.toBeInTheDocument()
  })

  it('lets administrators create an account and reset a password', async () => {
    const created: unknown[] = []
    const resets: unknown[] = []
    let users = [user({ id: 1, username: 'ana', name: 'Ana Souza', profile: 'admin', last_login_at: '2026-12-17T10:00:00Z' }), user({ locked: true, locked_until: '2026-12-17T12:15:00Z' })]
    mockApi({
      'GET /auth/session': () => ok(sessionAs('admin')),
      'GET /access': () => ok(catalog),
      'GET /users': () => ok(users),
      'POST /users': (body) => {
        created.push(body)
        const u = user({ id: 3, username: 'carla', profile: 'operator' })
        users = [...users, u]
        return { status: 201, body: { success: true, data: u } }
      },
      'POST /users/2/password': (body) => {
        resets.push(body)
        return { status: 204, body: undefined }
      },
    })
    const ue = userEvent.setup()
    renderWithProviders(<AccessPage />, '/access')

    const table = await screen.findByRole('table', { name: 'Usuários da plataforma' })
    expect(within(table).getByText('(você)')).toBeInTheDocument()
    expect(within(table).getByText(/Bloqueada até/)).toBeInTheDocument()

    await ue.click(screen.getByRole('button', { name: 'Novo usuário' }))
    const dialog = await screen.findByRole('dialog')
    await ue.type(within(dialog).getByLabelText('Usuário'), 'carla')
    await ue.click(within(dialog).getByRole('button', { name: 'Operador' }))
    await ue.type(within(dialog).getByLabelText('Senha inicial'), 'senha inicial longa')
    await ue.type(within(dialog).getByLabelText('Confirmar a senha'), 'outra coisa')
    await ue.click(within(dialog).getByRole('button', { name: 'Criar usuário' }))
    expect(await within(dialog).findByText('As senhas não conferem')).toBeInTheDocument()
    expect(created).toHaveLength(0)

    await ue.clear(within(dialog).getByLabelText('Confirmar a senha'))
    await ue.type(within(dialog).getByLabelText('Confirmar a senha'), 'senha inicial longa')
    await ue.click(within(dialog).getByRole('button', { name: 'Criar usuário' }))
    await waitFor(() =>
      expect(created).toEqual([{ username: 'carla', name: '', email: '', profile: 'operator', password: 'senha inicial longa' }]),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await ue.click(screen.getByRole('button', { name: 'Redefinir a senha de bruno' }))
    const reset = await screen.findByRole('dialog')
    await ue.type(within(reset).getByLabelText('Nova senha'), 'nova senha do bruno')
    await ue.type(within(reset).getByLabelText('Confirmar a senha'), 'nova senha do bruno')
    await ue.click(within(reset).getByRole('button', { name: 'Redefinir senha' }))
    await waitFor(() => expect(resets).toEqual([{ password: 'nova senha do bruno' }]))
  })

  it('never offers administrators to demote or disable themselves', async () => {
    mockApi({
      'GET /auth/session': () => ok(sessionAs('admin')),
      'GET /access': () => ok(catalog),
      'GET /users': () => ok([user({ id: 1, username: 'ana', profile: 'admin' })]),
      'PATCH /users/1': () => fail(409, [{ code: 'ERR_OWN_ACCOUNT', message: "you can't disable or change the profile of your own account" }]),
    })
    const ue = userEvent.setup()
    renderWithProviders(<AccessPage />, '/access')

    await ue.click(await screen.findByRole('button', { name: 'Editar ana' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('switch', { name: 'Conta ativa' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Visualizador' })).toBeDisabled()
  })
})
