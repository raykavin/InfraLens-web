import { Link } from 'react-router'
import { availabilityStates, type PlatformStatus, type PlatformVerdict } from '@/api/types'
import { SectionHead } from '@/components/SectionHead'
import { StateBadge } from '@/components/StateBadge'
import { formatNumber, formatRelative, unavailable } from '@/lib/format'
import { platformReasonLabel, platformStateLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { platformStateStyle } from './platformState'
import { PlatformStateMark } from './PlatformStateMark'

function Figure({ label, value, alarm }: { label: string; value: number | null; alarm?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="meta-label">{label}</dt>
      <dd className={cn('num text-metric leading-none font-semibold tracking-tight', alarm && value != null && value > 0 && 'text-status-critical')}>
        {value == null ? unavailable : formatNumber(value)}
      </dd>
    </div>
  )
}

/** The monitored servers, judged apart from the platform: a fleet problem is not a platform failure. */
export function FleetPanel({ fleet: f, verdict, now }: { fleet: PlatformStatus['fleet']; verdict: PlatformVerdict; now: number }) {
  const states = availabilityStates.filter((st) => (f.by_state?.[st] ?? 0) > 0)
  return (
    <section
      aria-label={`Ambiente monitorado: ${platformStateLabel[verdict.state]}`}
      className={cn('panel flex min-w-0 flex-col gap-4 rounded-xl border-l-[6px] p-5', platformStateStyle[verdict.state].rail)}
    >
      <SectionHead
        id="platform-fleet"
        eyebrow="Ambiente monitorado"
        title={<PlatformStateMark state={verdict.state} className="text-metric" iconClassName="size-7" />}
        subtitle={f.last_collection_at ? `Última coleta ${formatRelative(f.last_collection_at, now)}` : undefined}
      />
      {verdict.reasons.length > 0 && <p className="text-sm font-medium">{verdict.reasons.map(platformReasonLabel).join('; ')}</p>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        <Figure label="Servidores" value={f.servers} />
        <Figure label="Alertas críticos" value={f.alerts?.critical ?? null} alarm />
        <Figure label="Alertas de atenção" value={f.alerts?.warning ?? null} />
        <Figure label="Incidentes abertos" value={f.open_incidents} alarm />
      </dl>
      {states.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Servidores por estado">
          {states.map((st) => (
            <li key={st} className="flex items-center gap-1.5">
              <StateBadge state={st} />
              <span className="num text-sm font-semibold">{formatNumber(f.by_state?.[st] ?? 0)}</span>
            </li>
          ))}
        </ul>
      )}
      {f.containers && f.containers.total > 0 && (
        <p className="text-sm text-muted-foreground">
          Containers: {formatNumber(f.containers.running)} em execução, {formatNumber(f.containers.stopped)} parados,{' '}
          {formatNumber(f.containers.unhealthy)} com falha de saúde.
        </p>
      )}
      <nav aria-label="Ir para o ambiente monitorado" className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
        <Link className="underline underline-offset-4 hover:text-foreground/80" to="/alerts">
          Ver alertas
        </Link>
        <Link className="underline underline-offset-4 hover:text-foreground/80" to="/incidents">
          Ver incidentes
        </Link>
        <Link className="underline underline-offset-4 hover:text-foreground/80" to="/servers">
          Ver servidores
        </Link>
      </nav>
    </section>
  )
}
