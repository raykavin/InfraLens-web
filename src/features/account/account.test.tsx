import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { loadPreferences } from '@/hooks/usePreferences'
import { fail, mockApi, ok, renderWithProviders } from '@/test/utils'
import { AccountPage } from './AccountPage'

describe('Minha conta', () => {
  it('shows the account and saves preferences in it', async () => {
    const patches: unknown[] = []
    mockApi({
      'GET /account/push': () => ok({ enabled: false, firebase: null, devices: [] }),
      'PATCH /account/preferences': (body) => {
        patches.push(body)
        return ok({ values: (body as { values: object }).values, updated_at: '2026-12-01T10:00:00Z' })
      },
    })
    await loadPreferences(1) // what AuthGate does after sign-in
    const user = userEvent.setup()
    renderWithProviders(<AccountPage />, '/account')

    expect(await screen.findByText('ana')).toBeInTheDocument()
    expect(screen.getByText('Administrador')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Escuro' }))
    expect(screen.getByRole('button', { name: 'Escuro' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: '7 dias' }))
    // One request or two, depending on how fast the clicks run; batching itself is covered in usePreferences.test.ts.
    const saved = () => Object.assign({}, ...patches.map((p) => (p as { values: object }).values))
    await waitFor(() => expect(saved()).toEqual({ theme: 'dark', 'charts.period': '7d' }))
    // Shown by the appearance preferences and by the push ones ("O que receber").
    expect(await screen.findAllByText(/Salvas na sua conta em/)).toHaveLength(2)
  }, 15_000) // the heaviest page (every time zone is an option): slow when all test files run in parallel

  it('changes the password, showing a wrong current one next to its field', async () => {
    const bodies: unknown[] = []
    let answer = fail(400, [{ code: 'ERR_VALIDATION', message: 'is incorrect', details: { field: 'current_password' } }])
    mockApi({
      'GET /account/push': () => ok({ enabled: false, firebase: null, devices: [] }),
      'POST /account/password': (body) => {
        bodies.push(body)
        return answer
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<AccountPage />, '/account')

    const section = await screen.findByRole('region', { name: 'Alterar senha' })
    await user.type(within(section).getByLabelText('Senha atual'), 'errada')
    await user.type(within(section).getByLabelText('Nova senha'), 'uma nova senha longa')
    await user.type(within(section).getByLabelText('Confirmar a nova senha'), 'uma nova senha longa')
    await user.click(within(section).getByRole('button', { name: 'Alterar senha' }))
    expect(await within(section).findByText('Senha atual incorreta')).toBeInTheDocument()
    expect(within(section).getByLabelText('Senha atual')).toHaveAttribute('aria-invalid', 'true')

    answer = { status: 204, body: undefined } as unknown as typeof answer
    await user.clear(within(section).getByLabelText('Senha atual'))
    await user.type(within(section).getByLabelText('Senha atual'), 'a senha atual certa')
    await user.click(within(section).getByRole('button', { name: 'Alterar senha' }))
    await waitFor(() => expect(within(section).getByLabelText('Senha atual')).toHaveValue(''))
    expect(bodies.at(-1)).toEqual({ current_password: 'a senha atual certa', new_password: 'uma nova senha longa' })
  })
})
