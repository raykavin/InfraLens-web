import { useQuery } from '@tanstack/react-query'
import { Info } from 'lucide-react'
import { api } from '@/api/client'
import type { AccessCatalog } from '@/api/types'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { SectionHead } from '@/components/SectionHead'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { formatDuration } from '@/lib/format'
import { permissionLabel, profileLabel } from '@/lib/labels'
import { useSession } from '@/features/auth/hooks'

function useAccessCatalog() {
  return useQuery({ queryKey: ['access'], queryFn: ({ signal }) => api.get<AccessCatalog>('/access', signal), staleTime: 5 * 60_000 })
}

/** Built-in profiles, what each allows and which SSO roles grant it. Roles are assigned in the SSO, never here. */
export function AccessPage() {
  const q = useAccessCatalog()
  const session = useSession().data
  const mine = new Set<string>(session?.profiles ?? [])

  return (
    <>
      <PageHeader eyebrow="Plataforma" title="Acessos" description="O que cada perfil permite e quais papéis do SSO o concedem." />
      {q.isPending ? (
        <LoadingState rows={6} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="space-y-4">
          <Alert role="note">
            <Info aria-hidden />
            <AlertTitle>Os acessos são atribuídos no SSO</AlertTitle>
            <AlertDescription>
              <p>
                O perfil vem dos papéis da claim <code>{q.data.roles_claim}</code> emitida por <code className="break-all">{q.data.issuer}</code>.
                Para dar ou retirar um acesso, altere os papéis da pessoa no SSO: a mudança vale na próxima revalidação da sessão (no máximo{' '}
                {formatDuration(q.data.revalidate_seconds)}). Sem um papel reconhecido, o acesso é negado.
              </p>
            </AlertDescription>
          </Alert>
          {session && (
            <p className="text-sm">
              Seu acesso: <span className="font-medium">{session.profiles.map((p) => profileLabel[p] ?? p).join(', ') || 'nenhum perfil'}</span>
              {session.roles.length > 0 && <span className="text-muted-foreground"> (papéis {session.roles.join(', ')})</span>}.
            </p>
          )}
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
                  <h3 className="meta-label">Papéis no SSO que o concedem</h3>
                  {p.sso_roles.length ? (
                    <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                      {p.sso_roles.map((r) => (
                        <li key={r} className="min-w-0 break-all">
                          <code>{r}</code>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-sm">Nenhum papel configurado</p>
                  )}
                </div>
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
        </div>
      )}
    </>
  )
}
