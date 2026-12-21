import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { SectionHead } from '@/components/SectionHead'
import { Badge } from '@/components/ui/badge'
import { useCan, useSession } from '@/features/auth/hooks'
import { permissionLabel, profileLabel } from '@/lib/labels'
import { useAccessCatalog } from './hooks'
import { UsersSection } from './UsersSection'

/** The accounts (for administrators) and what each built-in profile allows. */
export function AccessPage() {
  const q = useAccessCatalog()
  const can = useCan()
  const session = useSession().data
  const mine = new Set<string>(session?.profiles ?? [])

  return (
    <>
      <PageHeader eyebrow="Plataforma" title="Acessos" description="Os usuários da plataforma e o que cada perfil permite." />
      <div className="space-y-4">
        {can('users:read') && <UsersSection />}
        {session && (
          <p className="text-sm">
            Seu acesso: <span className="font-medium">{session.profiles.map((p) => profileLabel[p] ?? p).join(', ') || 'nenhum perfil'}</span>.
          </p>
        )}
        {q.isPending ? (
          <LoadingState rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-3">
            {q.data.profiles.map((p) => (
              <section key={p.id} aria-labelledby={`profile-${p.id}`} className="panel space-y-4 rounded-xl p-5">
                <SectionHead
                  id={`profile-${p.id}`}
                  eyebrow="Perfil"
                  title={profileLabel[p.id] ?? p.id}
                  aside={mine.has(p.id) ? <Badge variant="secondary">Seu perfil</Badge> : undefined}
                />
                <div>
                  <h3 className="meta-label">Permissões ({p.permissions.length})</h3>
                  <ul className="mt-1 space-y-1 text-sm">
                    {p.permissions.map((perm) => (
                      <li key={perm}>{permissionLabel[perm] ?? perm}</li>
                    ))}
                  </ul>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
