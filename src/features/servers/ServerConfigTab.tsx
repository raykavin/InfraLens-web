import { Link } from 'react-router'
import { Archive, ArchiveRestore } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { ServerDetail } from '@/api/types'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { SectionHead } from '@/components/SectionHead'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatPercent } from '@/lib/format'
import { errorCategoryLabel, groupLabel } from '@/lib/labels'
import { useCan } from '@/features/auth/hooks'
import { useServerSettings, useUpdateServerSettings } from '@/features/settings/hooks'
import { SettingsForm } from '@/features/settings/SettingsForm'
import { HostIdentity } from './HostIdentity'
import { useSetArchived, useSetMonitoring } from './hooks'

const resultLabel = { success: 'Sucesso', partial: 'Parcial', failure: 'Falha' } as const
const installLabel = { installed: 'Instalada', failed: 'Falhou', removed: 'Removida' } as const

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  )
}

function Exceptions({ serverId, canEdit }: { serverId: number; canEdit: boolean }) {
  const q = useServerSettings(serverId)
  const update = useUpdateServerSettings(serverId)
  if (q.isPending) return <LoadingState rows={3} />
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  return <SettingsForm settings={q.data} inherited="valor global" own="Exceção" canEdit={canEdit} pairs save={update.mutateAsync} />
}

/** Connection, host identity, monitoring switch, alert exceptions, archive, installed keys and recent collections. */
export function ServerConfigTab({ d }: { d: ServerDetail }) {
  const s = d.server
  const can = useCan()
  const write = can('servers:write')
  const monitoring = useSetMonitoring()
  const archive = useSetArchived()
  const archived = s.archived_at !== null
  const onError = (e: unknown) => toast.error(errorMessage(e))

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Conexão</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Field label="Endereço">
                {s.host}:{s.port}
              </Field>
              <Field label="Usuário">{s.username}</Field>
              <Field label="Credencial">
                {s.credential && can('credentials:read') ? (
                  <Link to={`/credentials/${s.credential.id}`} className="underline-offset-4 hover:underline">
                    {s.credential.name}
                    {s.credential.status === 'disabled' && ' (desativada)'}
                  </Link>
                ) : s.credential ? (
                  `${s.credential.name}${s.credential.status === 'disabled' ? ' (desativada)' : ''}`
                ) : (
                  'Nenhuma'
                )}
              </Field>
              <Field label="Tags">{s.tags.length ? s.tags.join(', ') : '—'}</Field>
              {s.description && (
                <div className="col-span-2">
                  <Field label="Descrição">{s.description}</Field>
                </div>
              )}
            </dl>
            <HostIdentity server={s} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Monitoramento</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {!archived && (
              <div className="flex items-center gap-2">
                <Switch
                  id="mon-toggle"
                  checked={s.monitoring_enabled}
                  disabled={!write || monitoring.isPending}
                  onCheckedChange={(enabled) => monitoring.mutate({ id: s.id, enabled }, { onError })}
                />
                <Label htmlFor="mon-toggle">Coletar métricas deste servidor</Label>
              </div>
            )}
            {write && (
              <p className="text-muted-foreground">
                Arquivar interrompe as coletas e encerra incidentes e alertas abertos; o histórico é preservado.
              </p>
            )}
            {!write ? null : archived ? (
              <Button variant="outline" disabled={archive.isPending} onClick={() => archive.mutate({ id: s.id, archived: false }, { onError })}>
                <ArchiveRestore aria-hidden /> Restaurar
              </Button>
            ) : (
              <ConfirmDialog
                title={`Arquivar ${s.name}?`}
                description="As coletas param, incidentes e alertas abertos são encerrados e o histórico é preservado. É possível restaurar depois."
                confirmLabel="Arquivar"
                destructive
                onConfirm={() => archive.mutate({ id: s.id, archived: true }, { onError })}
                trigger={
                  <Button variant="outline" disabled={archive.isPending}>
                    <Archive aria-hidden /> Arquivar
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="exceptions-title" className="panel space-y-4 rounded-xl p-5">
        <SectionHead
          id="exceptions-title"
          eyebrow="Exceções"
          title="Limites de alerta deste servidor"
          subtitle="Substituem os limites globais nos alertas deste servidor a partir da próxima coleta; alerta e crítico são definidos juntos."
        />
        <Exceptions serverId={s.id} canEdit={write} />
      </section>
      <section aria-labelledby="keys-title" className="panel space-y-4 rounded-xl p-5">
        <SectionHead id="keys-title" eyebrow="Acesso SSH" title="Chaves instaladas" />
        {d.installations.length === 0 ? (
          <EmptyState title="Nenhuma chave instalada pela plataforma" description="Use “Instalar chave” para instalar uma credencial neste servidor." />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Credencial</TableHead>
                  <TableHead>Usuário remoto</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Validada em</TableHead>
                  <TableHead>Último erro</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.installations.map((k) => (
                  <TableRow key={`${k.credential_id}-${k.remote_user}`}>
                    <TableCell>
                      <Link to={`/credentials/${k.credential_id}`} className="underline-offset-4 hover:underline">
                        Credencial #{k.credential_id}
                      </Link>
                    </TableCell>
                    <TableCell>{k.remote_user}</TableCell>
                    <TableCell>{installLabel[k.status]}</TableCell>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(k.verified_at)}</TableCell>
                    <TableCell className="max-w-64 truncate text-sm" title={k.last_error}>
                      {k.last_error || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section aria-labelledby="cols-title" className="panel space-y-4 rounded-xl p-5">
        <SectionHead id="cols-title" eyebrow="Coleta SSH" title="Coletas recentes" />
        {d.recent_collections.length === 0 ? (
          <EmptyState title="Nenhuma coleta ainda" description="Confirme a identidade do host e associe uma credencial para iniciar." />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Início</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead className="text-right">Duração</TableHead>
                  <TableHead className="text-right">CPU</TableHead>
                  <TableHead className="text-right">Memória</TableHead>
                  <TableHead>Detalhe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.recent_collections.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(c.started_at)}</TableCell>
                    <TableCell>{resultLabel[c.result]}</TableCell>
                    <TableCell className="num text-right">{c.duration_ms} ms</TableCell>
                    <TableCell className="num text-right">{formatPercent(c.cpu_percent)}</TableCell>
                    <TableCell className="num text-right">{formatPercent(c.mem_percent)}</TableCell>
                    <TableCell className="text-sm">
                      {c.error_category && errorCategoryLabel(c.error_category)}
                      {c.missing.length > 0 && <div className="text-muted-foreground">Sem: {c.missing.map(groupLabel).join(', ')}</div>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  )
}
