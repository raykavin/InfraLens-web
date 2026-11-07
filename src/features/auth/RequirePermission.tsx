import type { ReactNode } from 'react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import type { Permission } from '@/api/types'
import { useCan } from './hooks'

/** Shows the page only to profiles that hold the permission (the API refuses the rest anyway). */
export function RequirePermission({ perm, children }: { perm: Permission; children: ReactNode }) {
  const can = useCan()
  if (can(perm)) return children
  return (
    <>
      <PageHeader title="Acesso restrito" />
      <EmptyState
        title="Seu perfil não inclui esta área"
        description="Os perfis vêm dos papéis atribuídos a você no SSO. Peça ao administrador do provedor de identidade se precisar deste acesso."
      />
    </>
  )
}
