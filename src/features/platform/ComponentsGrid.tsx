import { Database, KeyRound, Recycle, Send, Server, Boxes, Cpu } from 'lucide-react'
import type { PlatformCollector, PlatformStatus } from '@/api/types'
import { formatBytes, formatDuration, formatNumber, formatRelative, unavailable } from '@/lib/format'
import { platformStateLabel } from '@/lib/labels'
import { ComponentCard, type Fact } from './ComponentCard'
import { shown } from './platformState'
import { PlatformStateMark } from './PlatformStateMark'

const ms = (v: number) => `${formatNumber(v < 10 ? Math.round(v * 10) / 10 : Math.round(v))} ms`

function collectorFacts(c: PlatformCollector, now: number): Fact[] {
  return [
    { label: 'Servidores', value: formatNumber(c.servers) },
    { label: 'Em execução', value: `${formatNumber(c.in_flight)} de ${formatNumber(c.max_concurrent)}` },
    { label: 'Atrasadas', value: formatNumber(c.delayed) },
    { label: 'Último ciclo', value: formatRelative(c.last_tick_at, now) },
    { label: 'Intervalo', value: formatDuration(c.interval_seconds) },
    { label: 'Erros internos', value: formatNumber(c.errors), title: 'Desde o início do coletor' },
  ]
}

/** Each component of the platform; while the data is stale every state shows as unknown. */
export function ComponentsGrid({ status: s, stale, now }: { status: PlatformStatus; stale: boolean; now: number }) {
  const a = s.application
  const d = s.database
  const n = s.notifications
  const r = s.retention
  const au = s.auth
  const ssh = s.collectors.find((c) => c.id === 'ssh')
  const docker = s.collectors.find((c) => c.id === 'docker')
  return (
    <section aria-labelledby="platform-components" className="space-y-3">
      <h2 id="platform-components" className="text-md font-semibold">
        Componentes da plataforma
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        <ComponentCard
          id="cmp-api"
          title="API"
          icon={Cpu}
          verdict={shown(a, stale)}
          facts={[
            { label: 'Versão', value: a.version || unavailable },
            { label: 'Em execução há', value: formatDuration(a.uptime_seconds) },
            { label: 'Memória do processo', value: formatBytes(a.memory_bytes), title: `Heap: ${formatBytes(a.heap_bytes)}` },
            { label: 'Goroutines', value: formatNumber(a.goroutines) },
            { label: 'Conexões ao vivo', value: formatNumber(a.event_subscribers), title: 'Navegadores recebendo atualizações (SSE)' },
          ]}
        />
        <ComponentCard
          id="cmp-db"
          title="Banco de dados"
          icon={Database}
          verdict={shown(d, stale)}
          facts={[
            { label: 'Latência (ping)', value: d.reachable ? ms(d.latency_ms) : unavailable },
            { label: 'Conexões em uso', value: `${formatNumber(d.in_use)} de ${formatNumber(d.open_connections)}` },
            { label: 'Ociosas', value: formatNumber(d.idle) },
            { label: 'Esperas por conexão', value: formatNumber(d.wait_count), title: `Tempo total de espera: ${ms(d.wait_ms)}` },
          ]}
        />
        {ssh && (
          <ComponentCard id="cmp-ssh" title="Coletor SSH" icon={Server} verdict={shown(ssh, stale)} facts={collectorFacts(ssh, now)} />
        )}
        {docker && (
          <ComponentCard id="cmp-docker" title="Coletor Docker" icon={Boxes} verdict={shown(docker, stale)} facts={collectorFacts(docker, now)} />
        )}
        <ComponentCard
          id="cmp-notifications"
          title="Notificações"
          icon={Send}
          verdict={shown(n, stale)}
          facts={[
            { label: 'Workers', value: n.workers_running ? `${formatNumber(n.workers)} ativos` : 'Parados' },
            { label: 'Último envio', value: formatRelative(n.last_send_at, now) },
            { label: 'Na fila', value: n.queue ? formatNumber(n.queue.queued) : unavailable },
            { label: 'Atrasadas', value: n.queue ? formatNumber(n.queue.overdue) : unavailable },
          ]}
        >
          <ul className="space-y-1.5 border-t pt-3" aria-label={`Canais nas últimas ${n.window_hours} h`}>
            {n.channels.map((c) => {
              const v = shown(c, stale)
              return (
                <li key={c.id} className="flex min-w-0 items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{c.id === 'webhook' ? 'Webhook' : 'Push'}</p>
                    <p className="num text-xs text-muted-foreground">
                      {formatNumber(c.accepted)} aceitas, {formatNumber(c.failed)} com falha
                    </p>
                  </div>
                  <PlatformStateMark state={v.state} className="shrink-0 text-xs" />
                </li>
              )
            })}
          </ul>
        </ComponentCard>
        <ComponentCard
          id="cmp-retention"
          title="Retenção de dados"
          icon={Recycle}
          verdict={shown(r, stale)}
          facts={[
            { label: 'Última execução', value: formatRelative(r.last_run_at, now) },
            { label: 'Registros removidos', value: r.last_run_at ? formatNumber(r.removed) : unavailable },
            { label: 'Intervalo', value: formatDuration(r.interval_seconds) },
          ]}
        />
        <ComponentCard
          id="cmp-auth"
          title="Autenticação"
          icon={KeyRound}
          verdict={shown(au, stale)}
          facts={[
            { label: 'Modo', value: au.sso ? 'SSO (OIDC)' : 'Sem SSO' },
            ...(au.sso
              ? [{ label: 'Provedor', value: au.provider_ready ? platformStateLabel.normal : 'Inacessível' }]
              : []),
            { label: 'Sessões ativas', value: au.active_sessions == null ? unavailable : formatNumber(au.active_sessions) },
            ...(au.sso
              ? [{ label: 'Revalidações falhando', value: au.revalidation_failing == null ? unavailable : formatNumber(au.revalidation_failing) }]
              : []),
          ]}
        />
      </div>
    </section>
  )
}
