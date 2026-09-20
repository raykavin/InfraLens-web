import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Profile } from '@/api/types'
import { mockApi, ok, renderWithProviders, sessionAs } from '@/test/utils'
import { ServersPage } from './ServersPage'

const emptyPage = ok({ data: [], total: 0, page: 1, per_page: 20, total_pages: 0, has_next: false, has_prev: false })

async function renderAs(profile: Profile) {
  mockApi({
    'GET /auth/session': () => ok(sessionAs(profile)),
    'POST /servers/search': () => emptyPage,
    'GET /servers/tags': () => ok([]),
  })
  renderWithProviders(<ServersPage />, '/servers')
  await screen.findByRole('heading', { name: 'Servidores' })
  await screen.findByText(/Nenhum servidor/)
}

describe('ServersPage actions follow the profile', () => {
  it('a viewer only reads', async () => {
    await renderAs('viewer')
    expect(screen.queryByRole('button', { name: /Novo servidor/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Instalar chave em massa/ })).not.toBeInTheDocument()
  })

  it('an operator registers servers but does not install keys', async () => {
    await renderAs('operator')
    expect((await screen.findAllByRole('button', { name: /Novo servidor/ })).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Instalar chave em massa/ })).not.toBeInTheDocument()
  })

  it('an administrator also installs keys', async () => {
    await renderAs('admin')
    expect(await screen.findByRole('button', { name: /Instalar chave em massa/ })).toBeInTheDocument()
  })
})
