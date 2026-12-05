import { Link } from 'react-router'
import type { PlatformState, ServerListItem, TrendPoint } from '@/api/types'
import { MetricBar } from '@/components/MetricBar'
import { Sparkline } from '@/components/Sparkline'
import { formatDuration, formatNumber, formatRelative, unavailable } from '@/lib/format'
import { errorCategoryLabel } from '@/lib/labels'
import type { Thresholds } from '@/lib/status'
import { cn } from '@/lib/utils'
import { tierState, type NocHealth } from './noc'
import { ago, reasonsText } from './nocText'
import { platformStateStyle } from './platformState'
import { PlatformStateMark } from './PlatformStateMark'

type Props = {
  s: ServerListItem
  health: NocHealth
  thresholds: Thresholds
  trend?: TrendPoint[]
  now: number
  /** The list is too old to vouch for any state: every card shows unknown, without glow. */
  stale: boolean
}

/** One server on the NOC wall: its state and why, CPU, memory and fullest disk, uptime and load. */
export function NocServerCard({ s, health, thresholds: t, trend, now, stale }: Props) {
  const st = s.status
  const tier = health.tier
  const state: PlatformState = stale ? 'unknown' : tierState(tier, s)
  const down = tier === 'unavailable'
  const id = `noc-${s.id}`
  return (
    <article
      aria-labelledby={id}
      data-tier={tier}
      className={cn(
        'panel relative flex w-full min-w-0 flex-col gap-3 rounded-xl border-l-[3px] p-4 transition-shadow',
        platformStateStyle[state].rail,
        !stale && tier === 'critical' && 'glow-critical',
        !stale && down && 'border-status-critical/60',
        tier === 'idle' && 'opacity-70',
      )}
    >
      <header className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={id} className="truncate text-md leading-tight font-semibold" title={s.name}>
            {/* The whole card is one link to the server, with one tab stop. */}
            <Link
              to={`/servers/${s.id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {s.name}
            </Link>
          </h3>
          <p className="num truncate text-xs text-muted-foreground" title={`${s.host}:${s.port}`}>
            {s.host}
          </p>
        </div>
        <PlatformStateMark state={state} className="shrink-0" />
      </header>

      {health.reasons.length > 0 && (
        <p className={cn('text-sm [overflow-wrap:anywhere]', tier === 'critical' || down ? 'font-semibold' : 'text-muted-foreground')}>
          {reasonsText(health.reasons)}
        </p>
      )}

      {down ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-status-critical/30 bg-status-critical/5 p-3">
          <div className="col-span-2 min-w-0">
            <dt className="meta-label">Fora do ar há</dt>
            <dd className="num text-metric leading-none font-semibold text-status-critical">
              {st.first_failure_at ? formatDuration((now - new Date(st.first_failure_at).getTime()) / 1000) : unavailable}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="meta-label">Causa</dt>
            <dd className="text-sm font-medium [overflow-wrap:anywhere]">{errorCategoryLabel(st.last_error_category)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="meta-label">Último sucesso</dt>
            <dd className="text-sm font-medium">{formatRelative(st.last_success_at, now)}</dd>
          </div>
        </dl>
      ) : (
        <div className="space-y-2.5">
          <MetricBar label="CPU" value={st.cpu_percent} warning={t.cpu.warning} critical={t.cpu.critical} stale={st.stale} />
          <MetricBar label="Memória" value={st.memory_percent} warning={t.memory.warning} critical={t.memory.critical} stale={st.stale} />
          <MetricBar
            label="Disco"
            name="Disco mais ocupado"
            detail={st.disk_max_mount || undefined}
            value={st.disk_max_percent}
            warning={t.disk.warning}
            critical={t.disk.critical}
            stale={st.stale}
          />
        </div>
      )}

      {trend && trend.length > 1 && !down && (
        <Sparkline
          label={`CPU e memória de ${s.name} na última hora`}
          className="h-7 w-full"
          max={100}
          series={[
            { label: 'CPU', color: 'var(--series-1)', values: trend.map((p) => p.cpu) },
            { label: 'Memória', color: 'var(--series-2)', values: trend.map((p) => p.mem) },
          ]}
        />
      )}

      <dl className="mt-auto grid grid-cols-3 gap-2 border-t pt-3">
        <div className="min-w-0">
          <dt className="meta-label">Tempo ligado</dt>
          <dd className="num truncate text-sm font-medium">{down ? unavailable : formatDuration(st.uptime_seconds)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="meta-label">Carga (1 min)</dt>
          <dd className="num truncate text-sm font-medium" title={st.cpu_count ? `${st.cpu_count} CPUs` : undefined}>
            {st.load1 == null ? unavailable : formatNumber(Math.round(st.load1 * 100) / 100)}
            {st.cpu_count ? <span className="text-xs text-muted-foreground">/{st.cpu_count}</span> : null}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="meta-label">Última coleta</dt>
          <dd className="truncate text-sm font-medium" title={formatRelative(st.last_collection_at, now)}>
            {ago(st.last_collection_at, now)}
          </dd>
        </div>
      </dl>
    </article>
  )
}
