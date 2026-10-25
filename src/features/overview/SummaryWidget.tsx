import { Link } from 'react-router'
import { Activity, Boxes, CircleAlert, Server } from 'lucide-react'
import { availabilityStates, type Availability, type Overview } from '@/api/types'
import { SeverityBadge } from '@/components/SeverityBadge'
import { StateBadge } from '@/components/StateBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { useSystemInfo } from '@/features/settings/hooks'
import { formatDateTime, formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'

function Tile({ icon: Icon, eyebrow, children }: { icon: typeof Server; eyebrow: string; children: React.ReactNode }) {
  return (
    <section aria-label={eyebrow} className="panel flex min-w-0 flex-col gap-3 rounded-xl p-4">
      <h2 className="eyebrow flex items-center gap-1.5">
        <Icon aria-hidden className="size-3.5" /> {eyebrow}
      </h2>
      {children}
    </section>
  )
}

function Big({ value, unit, className }: { value: React.ReactNode; unit?: string; className?: string }) {
  return (
    <p className={cn('num text-metric leading-none font-semibold tracking-tight', className)}>
      {value}
      {unit && <small className="ml-1.5 font-sans text-xs font-medium tracking-normal text-muted-foreground">{unit}</small>}
    </p>
  )
}

/** Infrastructure summary: servers by state, alerts by severity, containers and freshness. */
export function SummaryWidget({ o }: { o: Overview }) {
  const system = useSystemInfo()
  const collector = system.data?.collector
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tile icon={Server} eyebrow="Servidores">
        <Big value={o.servers} unit="cadastrados ativos" />
        <ul className="space-y-1 text-sm">
          {availabilityStates
            .filter((s) => (o.by_state[s] ?? 0) > 0)
            .map((s: Availability) => (
              <li key={s} className="flex items-center justify-between gap-2">
                <StateBadge state={s} className="min-w-0 truncate text-sm" />
                <span className="num font-semibold">{o.by_state[s]}</span>
              </li>
            ))}
        </ul>
      </Tile>
      <Tile icon={CircleAlert} eyebrow="Alertas abertos">
        <div className="flex items-end gap-5">
          <div>
            <Big value={o.alerts.critical} className={o.alerts.critical > 0 ? 'text-status-critical' : 'text-muted-foreground'} />
            <SeverityBadge severity="critical" className="mt-1 flex text-xs" />
          </div>
          <div>
            <Big value={o.alerts.warning} className={o.alerts.warning > 0 ? undefined : 'text-muted-foreground'} />
            <SeverityBadge severity="warning" className="mt-1 flex text-xs" />
          </div>
          <div>
            <Big value={o.open_incidents} className={o.open_incidents > 0 ? undefined : 'text-muted-foreground'} />
            <span className="mt-1 block text-xs font-medium">Incidentes</span>
          </div>
        </div>
        <p className="mt-auto text-xs text-muted-foreground">
          {o.oldest_incident_at ? `Incidente mais antigo desde ${formatRelative(o.oldest_incident_at)}` : 'Nenhum incidente de disponibilidade aberto'}
        </p>
      </Tile>
      <Tile icon={Boxes} eyebrow="Containers">
        <Big value={o.containers.running} unit={`de ${o.containers.total} em execução`} />
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <dt className="text-muted-foreground">Unhealthy</dt>
            <dd className={cn('num text-base font-semibold', o.containers.unhealthy > 0 && 'text-status-critical')}>{o.containers.unhealthy}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Parados</dt>
            <dd className="num text-base font-semibold">{o.containers.stopped}</dd>
          </div>
        </dl>
        <Link to="/containers?problems=1" className="mt-auto text-xs text-info-text underline-offset-4 hover:underline">
          Ver containers com problema
        </Link>
      </Tile>
      <Tile icon={Activity} eyebrow="Última atualização">
        <p className="text-xl font-semibold" title={formatDateTime(o.last_collection_at)}>
          {formatRelative(o.last_collection_at)}
        </p>
        {collector ? (
          <dl className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="text-muted-foreground">Coletor</dt>
              <dd className={cn('font-semibold', !collector.running && 'text-status-critical')}>{collector.running ? 'Em execução' : 'Parado'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Em andamento</dt>
              <dd className="num font-semibold">
                {collector.in_flight}/{collector.max_concurrent}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Atrasados</dt>
              <dd className={cn('num font-semibold', collector.delayed > 0 && 'text-status-warning')}>{collector.delayed}</dd>
            </div>
          </dl>
        ) : system.isError ? (
          <p className="text-xs text-muted-foreground">Estado do coletor indisponível.</p>
        ) : (
          <Skeleton className="h-9" />
        )}
      </Tile>
    </div>
  )
}
