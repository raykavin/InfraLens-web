import { Link, useParams } from 'react-router'
import { Clock } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { ContainerDetail, ContainerEvent, ContainerPolicy } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AlertsTable } from '@/features/alerts/AlertsTable'
import { formatBytes, formatDateTime, formatNumber, formatRelative } from '@/lib/format'
import { containerEventLabel, containerStateLabel, dockerStateLabel, healthLabel } from '@/lib/labels'
import { useCan } from '@/features/auth/hooks'
import { CpuValue, MemoryValue } from './ContainerBadges'
import { ContainerVitals } from './ContainerVitals'
import { ContainerHistorySection } from './ContainerHistorySection'
import { useContainer, useSetContainerPolicy } from './hooks'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  )
}

function Policy({ c }: { c: ContainerDetail }) {
  const m = useSetContainerPolicy()
  const locked = !useCan()('containers:write') || m.isPending
  const set = (patch: Partial<ContainerPolicy>) =>
    m.mutate(
      {
        id: c.id,
        policy: { expect_running: c.expect_running, ignore_alerts: c.ignore_alerts, unhealthy_alerts: c.unhealthy_alerts, ...patch },
      },
      { onError: (e) => toast.error(errorMessage(e)) },
    )
  const unhealthy = c.unhealthy_alerts === null ? 'default' : c.unhealthy_alerts ? 'on' : 'off'
  return (
    <Card>
      <CardHeader>
        <CardTitle>Preferências</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex items-center gap-2">
          <Switch id="ct-expect" checked={c.expect_running} disabled={locked} onCheckedChange={(v) => set({ expect_running: v })} />
          <Label htmlFor="ct-expect">Deve ficar em execução</Label>
        </div>
        <p className="text-muted-foreground">Gera o alerta “Container parado” quando ele não estiver em execução.</p>
        <div className="flex items-center gap-2">
          <Switch id="ct-ignore" checked={c.ignore_alerts} disabled={locked} onCheckedChange={(v) => set({ ignore_alerts: v })} />
          <Label htmlFor="ct-ignore">Ignorar alertas deste container</Label>
        </div>
        <div className="space-y-1.5">
          <p className="font-medium">Alerta quando o health check falhar</p>
          <SegmentedControl
            label="Alerta quando o health check falhar"
            value={unhealthy}
            disabled={locked}
            onChange={(v) => set({ unhealthy_alerts: v === 'default' ? null : v === 'on' })}
            options={[
              { value: 'default', label: `Padrão (${c.unhealthy_alerts_global ? 'alertar' : 'não alertar'})` },
              { value: 'on', label: 'Alertar' },
              { value: 'off', label: 'Não alertar' },
            ]}
          />
          <p className="text-muted-foreground">
            O padrão vem de Configurações gerais. Sem alerta, o container continua aparecendo como unhealthy
            {c.health === 'none' ? '; este container não tem health check' : ''}.
          </p>
        </div>
        <p className="text-muted-foreground">
          As preferências valem para a identidade <code>{c.identity_key}</code> e continuam após recriações. Passam a valer na próxima
          coleta.
        </p>
      </CardContent>
    </Card>
  )
}

function eventDetail(e: ContainerEvent): string {
  switch (e.kind) {
    case 'stopped':
      return `código de saída ${e.count}`
    case 'restarted':
      return `${e.count} reinício(s)`
    case 'health_changed':
      return `${healthLabel(e.from)} → ${healthLabel(e.to)}`
    case 'state_changed':
      return `${containerStateLabel(e.from)} → ${containerStateLabel(e.to)}`
    default:
      return ''
  }
}

/** Poll events only bound the change between two collections; Docker events carry Docker's own time. */
function eventTime(e: ContainerEvent): string {
  if (e.source === 'docker') return formatDateTime(e.occurred_at)
  return e.not_before ? `entre ${formatDateTime(e.not_before)} e ${formatDateTime(e.occurred_at)}` : `até ${formatDateTime(e.occurred_at)}`
}

function Timeline({ events }: { events: ContainerEvent[] }) {
  if (events.length === 0) return <EmptyState title="Nenhum evento registrado" />
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Quando</TableHead>
            <TableHead>Evento</TableHead>
            <TableHead>Detalhe</TableHead>
            <TableHead>Origem do horário</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {events.map((e) => (
            <TableRow key={`${e.kind}-${e.occurred_at}-${e.source}`}>
              <TableCell className="text-sm whitespace-nowrap">{eventTime(e)}</TableCell>
              <TableCell>{containerEventLabel(e.kind)}</TableCell>
              <TableCell className="text-sm">{eventDetail(e)}</TableCell>
              <TableCell className="text-sm text-muted-foreground">{e.source === 'docker' ? 'Docker' : 'Coleta (aproximado)'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function ContainerDetailPage() {
  const id = Number(useParams().id)
  const q = useContainer(Number.isInteger(id) ? id : 0)

  if (!Number.isInteger(id) || id <= 0) return <EmptyState title="Container não encontrado" />
  if (q.isPending) return <LoadingState rows={6} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />

  const c = q.data
  return (
    <>
      <nav aria-label="Trilha" className="eyebrow [overflow-wrap:anywhere]">
        <Link to="/containers" className="hover:underline">
          Containers
        </Link>{' '}
        /{' '}
        {c.server && (
          <>
            <Link to={`/servers/${c.server.id}`} className="hover:underline">
              {c.server.name}
            </Link>{' '}
            /{' '}
          </>
        )}
        {c.name}
      </nav>
      <PageHeader
        title={c.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="num min-w-0 break-all">{c.image}</span>
            {c.compose_project && <span>Compose {c.compose_project} / {c.compose_service}</span>}
            <span>
              {c.removed_at ? 'Removido' : 'Visto'} {formatRelative(c.removed_at ?? c.last_seen_at)}
            </span>
          </span>
        }
      />

      {c.stale && (
        <Alert>
          <Clock aria-hidden />
          <AlertTitle>Dados desatualizados (Docker: {dockerStateLabel[c.docker_state] ?? c.docker_state})</AlertTitle>
          <AlertDescription>
            Último inventário bem-sucedido em {formatDateTime(c.docker.last_success_at)}. Estado e métricas abaixo podem não refletir o
            container agora.
          </AlertDescription>
        </Alert>
      )}
      {c.removed_at && (
        <Alert>
          <AlertTitle>Container removido em {formatDateTime(c.removed_at)}</AlertTitle>
          <AlertDescription>O histórico desta instância é mantido. Uma recriação aparece como outra instância.</AlertDescription>
        </Alert>
      )}

      <ContainerVitals c={c} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Informações</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Field label="ID">
                <code className="text-xs break-all">{c.container_id}</code>
              </Field>
              <Field label="Imagem">
                {c.image}
                {c.image_id && <code className="block text-xs break-all text-muted-foreground">{c.image_id}</code>}
              </Field>
              <Field label="Compose">{c.compose_project ? `${c.compose_project} / ${c.compose_service}` : '—'}</Field>
              <Field label="Política de reinício">{c.restart_policy || '—'}</Field>
              <Field label="Criado">{formatDateTime(c.created_at)}</Field>
              <Field label="Iniciado">{formatDateTime(c.started_at)}</Field>
              <Field label="Finalizado">{formatDateTime(c.finished_at)}</Field>
              <Field label="Código de saída">{c.exit_code ?? '—'}</Field>
              <Field label="Reinícios (Docker)">{c.restart_count}</Field>
              <Field label="Primeira vez visto">{formatDateTime(c.first_seen_at)}</Field>
              {c.replaces_id && (
                <Field label="Recriado a partir de">
                  <Link to={`/containers/${c.replaces_id}`} className="underline-offset-4 hover:underline">
                    instância anterior
                  </Link>
                </Field>
              )}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Consumo e limites</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Field label="CPU">
                <CpuValue c={c} />
              </Field>
              <Field label="Memória">
                <MemoryValue c={c} />
              </Field>
              <Field label="Processos">{formatNumber(c.pids)}</Field>
              <Field label="Rede rx / tx">
                {formatBytes(c.net_rx_rate)}/s · {formatBytes(c.net_tx_rate)}/s
              </Field>
              <Field label="Disco leitura / escrita">
                {formatBytes(c.blk_read_rate)}/s · {formatBytes(c.blk_write_rate)}/s
              </Field>
              <Field label="Última amostra">{formatDateTime(c.last_sample_at)}</Field>
            </dl>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Field label="Limite de CPU">{c.cpu_limit != null ? `${formatNumber(c.cpu_limit)} CPU` : 'Sem limite (CPUs do host)'}</Field>
              <Field label="Limite de memória">
                {c.memory_limit_bytes != null ? formatBytes(c.memory_limit_bytes) : 'Sem limite (memória do host)'}
              </Field>
            </dl>
            <p className="text-xs text-muted-foreground">
              CPU é medida por CPU: 200% = dois núcleos inteiros. Memória exclui cache de página recuperável. Métricas ausentes aparecem como
              “—”, nunca como zero.
            </p>
          </CardContent>
        </Card>
      </div>

      <Policy c={c} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Portas</CardTitle>
          </CardHeader>
          <CardContent>
            {c.ports.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma porta exposta.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {c.ports.map((p) => (
                  <li key={`${p.container}-${p.host_ip ?? ''}-${p.host_port ?? ''}`} className="tabular-nums">
                    {p.container}
                    {p.host_port && ` ← ${p.host_ip || '*'}:${p.host_port}`}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Redes</CardTitle>
          </CardHeader>
          <CardContent>
            {c.networks.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma rede.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {c.networks.map((n) => (
                  <li key={n.name}>
                    {n.name} {n.ip_address && <span className="text-muted-foreground tabular-nums">{n.ip_address}</span>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Montagens</CardTitle>
          </CardHeader>
          <CardContent>
            {c.mounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma montagem.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {c.mounts.map((m) => (
                  <li key={m.destination} className="break-all">
                    {m.destination} <span className="text-muted-foreground">({m.type}{m.read_only ? ', somente leitura' : ''})</span>
                    {m.source && <span className="block text-xs text-muted-foreground">{m.source}</span>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <ContainerHistorySection containerId={c.id} events={c.events} />

      <section aria-labelledby="ct-events" className="space-y-2">
        <h2 id="ct-events" className="text-md font-semibold">
          Linha do tempo
        </h2>
        <Timeline events={c.events} />
      </section>

      <section aria-labelledby="ct-alerts" className="space-y-2">
        <h2 id="ct-alerts" className="text-md font-semibold">
          Alertas
        </h2>
        <AlertsTable serverId={c.server_id} resource={c.identity_key} />
      </section>
    </>
  )
}
