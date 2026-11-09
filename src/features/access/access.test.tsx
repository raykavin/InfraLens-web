import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AccessCatalog } from '@/api/types'
import { mockApi, ok, renderWithProviders, sessionAs } from '@/test/utils'
import { AccessPage } from './AccessPage'

const catalog: AccessCatalog = {
  issuer: 'https://sso.example.test/realms/infra',
  roles_claim: 'roles',
  revalidate_seconds: 300,
  profiles: [
    { id: 'viewer', permissions: ['monitoring:read', 'account:self'], sso_roles: ['il-viewer'] },
    { id: 'operator', permissions: ['monitoring:read', 'servers:write'], sso_roles: ['il-operator'] },
    { id: 'admin', permissions: ['monitoring:read', 'settings:write'], sso_roles: ['il-admin', 'ops-leads'] },
  ],
}

describe('Acessos', () => {
  it('explains that roles are assigned in the SSO and what each profile allows', async () => {
    mockApi({ 'GET /auth/session': () => ok(sessionAs('operator')), 'GET /access': () => ok(catalog) })
    renderWithProviders(<AccessPage />, '/access')

    expect(await screen.findByText('Os acessos são atribuídos no SSO')).toBeInTheDocument()
    expect(screen.getByText(catalog.issuer)).toBeInTheDocument()
    expect(screen.getByText(/no máximo 5min/)).toBeInTheDocument()

    const admin = screen.getByRole('region', { name: 'Administrador' })
    expect(within(admin).getByText('ops-leads')).toBeInTheDocument()
    expect(within(admin).getByText('Alterar as configurações gerais')).toBeInTheDocument()
    expect(within(admin).queryByText('Seu perfil')).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /Operador/ })).getByText('Seu perfil')).toBeInTheDocument()
  })
})
