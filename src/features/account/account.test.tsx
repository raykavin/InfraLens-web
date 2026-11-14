import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { loadPreferences } from '@/hooks/usePreferences'
import { mockApi, ok, renderWithProviders } from '@/test/utils'
import { AccountPage } from './AccountPage'

describe('Minha conta', () => {
  it('shows the SSO identity and saves preferences in the account', async () => {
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

    expect(await screen.findByText('ana-sub')).toBeInTheDocument()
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
})
