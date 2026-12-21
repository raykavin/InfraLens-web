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
        description="Seu perfil é definido por um administrador da plataforma, em Acessos. Peça a ele se precisar desta área."
      />
    </>
  )
}
