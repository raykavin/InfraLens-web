import { CircleCheck, CircleHelp, CircleX, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { useServerTrends } from '@/features/overview/hooks'
import { useThresholds } from '@/hooks/useThresholds'
import { formatClock, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { SERVERS_STALE_MS, useNocServers, type WallLayout } from './hooks'
import { countTiers, sortByUrgency, type NocTier } from './noc'
import { NocServerCard } from './NocServerCard'
import { NocServerTable } from './NocServerTable'

const tiles: { tier: NocTier; label: string; icon: LucideIcon; tone: string }[] = [
  { tier: 'critical', label: 'Críticos', icon: OctagonAlert, tone: 'text-status-critical' },
  { tier: 'unavailable', label: 'Indisponíveis', icon: CircleX, tone: 'text-status-critical' },
  { tier: 'attention', label: 'Atenção', icon: TriangleAlert, tone: 'text-status-warning' },
  { tier: 'normal', label: 'Normais', icon: CircleCheck, tone: 'text-status-good' },
  { tier: 'idle', label: 'Pausados ou sem dados', icon: CircleHelp, tone: 'text-status-neutral' },
]

/**
 * The servers as a NOC wall: a count per state, then one card (or table
 * row) per server, the most urgent first (critical, unavailable, attention,
 * normal, idle; by resource pressure within each). The order follows every
 * refresh.
 */
export function ServersWall({ now, layout }: { now: number; layout: WallLayout }) {
  const q = useNocServers()
  // A list too old to vouch for: every state shows unknown until the next answer.
  const stale = q.data !== undefined && (q.isError || now - q.dataUpdatedAt > SERVERS_STALE_MS)
  const { host } = useThresholds()
  const trends = useServerTrends(60)
  if (q.isPending) return <LoadingState rows={6} label="Carregando os servidores…" />
  if (!q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} title="Não foi possível carregar os servidores" />
  if (q.data.length === 0) {
    return <EmptyState title="Nenhum servidor cadastrado" description="Cadastre servidores em Servidores para acompanhá-los aqui." />
  }

  const servers = sortByUrgency(q.data, host)
  const counts = countTiers(servers)
  return (
    <div className="space-y-5">
      {/* One short announcement when the number of critical servers changes. */}
      <p role="status" className="sr-only">
        {stale ? 'Dados dos servidores desatualizados' : `Servidores críticos: ${counts.critical}; indisponíveis: ${counts.unavailable}`}
      </p>
      {stale && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning/10 px-4 py-3 text-sm font-medium">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-status-warning" />
          <span>
            A lista de servidores não se atualiza desde {formatClock(new Date(q.dataUpdatedAt).toISOString())}. Os estados
            abaixo ficam indeterminados até a próxima resposta.
          </span>
        </div>
      )}
      <ul aria-label="Servidores por estado" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {tiles.map(({ tier, label, icon: Icon, tone }) => {
          const n = counts[tier]
          const hot = !stale && n > 0 && tier === 'critical'
          return (
            <li key={tier} className={cn('panel flex min-w-0 items-center gap-3 rounded-xl p-4', hot && 'glow-critical')}>
              <Icon aria-hidden className={cn('size-7 shrink-0', n > 0 && !stale ? tone : 'text-faint')} />
              <div className="min-w-0">
                <p className="eyebrow truncate">{label}</p>
                <p className={cn('num text-metric leading-none font-semibold', n > 0 && !stale && tier !== 'normal' && tier !== 'idle' && tone)}>
                  {formatNumber(n)}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
      {layout === 'table' ? (
        <NocServerTable servers={servers} thresholds={host} now={now} stale={stale} />
      ) : (
        <ul aria-label="Servidores, do mais urgente ao mais tranquilo" className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
          {servers.map((s) => (
            <li key={s.id} className="flex">
              <NocServerCard s={s} health={s.health} thresholds={host} trend={trends.data?.series[s.id]} now={now} stale={stale} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
