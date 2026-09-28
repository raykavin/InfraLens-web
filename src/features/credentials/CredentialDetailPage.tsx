import { Link, useNavigate, useParams } from 'react-router'
import { Download, KeyRound, Power, PowerOff, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CopyButton } from '@/components/CopyButton'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BulkKeyInstallDialog } from '@/features/keys/BulkKeyInstallDialog'
import { KeyInstallDialog } from '@/features/keys/KeyInstallDialog'
import { RemoveKeyDialog } from '@/features/keys/RemoveKeyDialog'
import { formatDateTime } from '@/lib/format'
import { useCan } from '@/features/auth/hooks'
import { publicKeyUrl } from './api'
import { CredentialStatusLabel } from './CredentialStatusLabel'
import { EditCredentialDialog } from './EditCredentialDialog'
import { RotateDialog } from './RotateDialog'
import { useCredential, useDeleteCredential, useSetCredentialStatus } from './hooks'

const installLabel = { installed: 'Instalada', failed: 'Falhou', removed: 'Removida' } as const

export function CredentialDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const q = useCredential(id)
  const status = useSetCredentialStatus()
  const del = useDeleteCredential()
  const can = useCan()

  if (q.isPending) return <LoadingState rows={6} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />

  const { credential: c, servers, installations } = q.data
  const serverName = (sid: number) => servers.find((s) => s.id === sid)?.name ?? `Servidor #${sid}`
  const remove = () =>
    del.mutate(c.id, {
      onSuccess: () => {
        toast.success('Credencial removida')
        void navigate('/credentials')
      },
      onError: (e) =>
        toast.error(
          e instanceof ApiError && e.status === 409
            ? 'A credencial está associada a servidores. Associe outra credencial a eles antes de remover.'
            : errorMessage(e),
        ),
    })

  return (
    <>
      <nav aria-label="Trilha" className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
        <Link to="/credentials" className="hover:underline">
          Credenciais SSH
        </Link>{' '}
        / {c.name}
      </nav>
      <PageHeader
        title={c.name}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <CredentialStatusLabel status={c.status} />
            <span className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">{c.description}</span>
          </span>
        }
        actions={
          <>
            {can('keys:install') && (
              <>
                <KeyInstallDialog
                  credentialId={c.id}
                  trigger={
                    <Button disabled={c.status !== 'active'}>
                      <KeyRound aria-hidden /> Instalar em servidor
                    </Button>
                  }
                />
                <BulkKeyInstallDialog
                  credentialId={c.id}
                  trigger={
                    <Button variant="outline" disabled={c.status !== 'active'}>
                      <KeyRound aria-hidden /> Instalar em vários
                    </Button>
                  }
                />
              </>
            )}
            {can('credentials:write') && (
              <>
                <RotateDialog credential={c} />
                <EditCredentialDialog credential={c} />
                {c.status === 'active' ? (
                  <ConfirmDialog
                    title="Desativar credencial?"
                    description="Servidores que a usam deixam de ser coletados (erro de configuração) até receberem outra credencial ou a reativação."
                    confirmLabel="Desativar"
                    destructive
                    onConfirm={() => status.mutate({ id: c.id, enabled: false }, { onError: (e) => toast.error(errorMessage(e)) })}
                    trigger={
                      <Button variant="outline" disabled={status.isPending}>
                        <PowerOff aria-hidden /> Desativar
                      </Button>
                    }
                  />
                ) : (
                  <Button
                    variant="outline"
                    disabled={status.isPending}
                    onClick={() => status.mutate({ id: c.id, enabled: true }, { onError: (e) => toast.error(errorMessage(e)) })}
                  >
                    <Power aria-hidden /> Reativar
                  </Button>
                )}
                <ConfirmDialog
                  title="Remover credencial?"
                  description="A chave privada é apagada da plataforma. Não remove a chave pública dos servidores; use “Remover” nas instalações antes, se necessário."
                  confirmLabel="Remover"
                  destructive
                  onConfirm={remove}
                  trigger={
                    <Button variant="outline" disabled={del.isPending}>
                      <Trash2 aria-hidden /> Remover
                    </Button>
                  }
                />
              </>
            )}
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Chave pública</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs break-all whitespace-pre-wrap">{c.public_key}</pre>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={c.public_key} label="Copiar chave pública" />
            <Button variant="outline" size="sm" asChild>
              <a href={publicKeyUrl(c.id)} download>
                <Download aria-hidden /> Baixar .pub
              </a>
            </Button>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Algoritmo</dt>
              <dd>{c.algorithm}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-muted-foreground">Impressão digital</dt>
              <dd>
                <code className="font-mono text-xs break-all">{c.fingerprint}</code>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Origem</dt>
              <dd>
                {c.origin === 'generated' ? 'Gerada na plataforma' : 'Importada'}
                {c.rotated_from_id && (
                  <>
                    {' '}
                    (rotação de{' '}
                    <Link to={`/credentials/${c.rotated_from_id}`} className="underline-offset-4 hover:underline">
                      #{c.rotated_from_id}
                    </Link>
                    )
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Criada em</dt>
              <dd>{formatDateTime(c.created_at)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Servidores que usam esta credencial ({servers.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {servers.length === 0 ? (
              <EmptyState title="Nenhum servidor associado" description="Associe pelo cadastro do servidor ou instale a chave em um servidor." />
            ) : (
              <ul className="divide-y">
                {servers.map((s) => (
                  <li key={s.id} className="py-2">
                    <Link to={`/servers/${s.id}`} className="font-medium underline-offset-4 hover:underline">
                      {s.name}
                    </Link>{' '}
                    <span className="text-sm text-muted-foreground">{s.host}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Instalações</CardTitle>
          </CardHeader>
          <CardContent>
            {installations.length === 0 ? (
              <EmptyState title="Nenhuma instalação feita pela plataforma" />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Servidor</TableHead>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Situação</TableHead>
                      <TableHead>
                        <span className="sr-only">Ações</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {installations.map((k) => (
                      <TableRow key={`${k.server_id}-${k.remote_user}`}>
                        <TableCell>
                          <Link to={`/servers/${k.server_id}`} className="underline-offset-4 hover:underline">
                            {serverName(k.server_id)}
                          </Link>
                        </TableCell>
                        <TableCell>{k.remote_user}</TableCell>
                        <TableCell>
                          {installLabel[k.status]}
                          <div className="text-xs text-muted-foreground">{formatDateTime(k.updated_at)}</div>
                          {k.last_error && <div className="max-w-64 text-xs whitespace-normal text-destructive [overflow-wrap:anywhere]">{k.last_error}</div>}
                        </TableCell>
                        <TableCell>
                          {k.status === 'installed' && can('keys:install') && (
                            <RemoveKeyDialog
                              serverId={k.server_id}
                              serverName={serverName(k.server_id)}
                              credentialId={c.id}
                              remoteUser={k.remote_user}
                              trigger={
                                <Button variant="ghost" size="sm">
                                  Remover<span className="sr-only"> de {serverName(k.server_id)}</span>
                                </Button>
                              }
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
