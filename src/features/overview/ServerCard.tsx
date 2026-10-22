import { Link } from 'react-router'
import { Boxes, Clock } from 'lucide-react'
import type { Availability, ServerListItem, TrendPoint } from '@/api/types'
import { MetricBar } from '@/components/MetricBar'
import { SeverityBadge } from '@/components/SeverityBadge'
import { Sparkline } from '@/components/Sparkline'
import { StateBadge } from '@/components/StateBadge'
import { formatBytes, formatWhen, formatDateTime, formatDuration, formatNumber, formatPercent } from '@/lib/format'
import type { Thresholds } from '@/lib/status'
import { cn } from '@/lib/utils'

/** Left rail in the same tone as the state icon (StateBadge). */
const rail: Record<Availability, string> = {
  pending: 'border-l-status-neutral',
  up: 'border-l-status-good',
  degraded: 'border-l-status-serious',
  unreachable: 'border-l-status-critical',
  auth_error: 'border-l-status-critical',
  disabled: 'border-l-status-neutral',
}
// Two tags fit a card's width without shrinking into unreadable stubs; the rest goes to "+N".
const MAX_TAGS = 2

type Props = { s: ServerListItem; trend?: TrendPoint[]; thresholds: Thresholds; compact: boolean }

/** One server at a glance: state, CPU/memory/fullest disk, trend, load, uptime, containers and alerts. */
export function ServerCard({ s, trend, thresholds: t, compact }: Props) {
  const st = s.status
  const state = st.state as Availability
  const extraTags = s.tags.length - MAX_TAGS
  return (
    <article
      aria-labelledby={`srv-${s.id}`}
      className={cn('panel relative flex w-full min-w-0 flex-col gap-3 rounded-xl border-l-[3px] p-4 transition-shadow hover:shadow-pop', rail[state])}
    >
      <header className="min-w-0 space-y-1">
        <div className="min-w-0">
          <h3 id={`srv-${s.id}`} className="truncate text-md font-semibold" title={s.name}>
            {/* The link covers the card so the whole card is one target, with one tab stop. */}
            <Link to={`/servers/${s.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {s.name}
            </Link>
          </h3>
          <p className="num truncate text-xs text-muted-foreground" title={`${s.host}:${s.port}`}>
            {s.host}:{s.port}
          </p>
        </div>
        {/* State on its own line: a long label never truncates the server name. */}
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <StateBadge state={state} className="text-xs" />
          {/* Compact cards have no meta slot: staleness goes next to the state. */}
          {compact && st.stale && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <Clock aria-hidden className="size-3.5" /> Último valor conhecido
            </span>
          )}
        </p>
      </header>

      {/* Fixed one-line meta slot (staleness, then tags; also when empty) so metrics line up across a row of cards. */}
      {!compact && (
        <div className="flex h-[22px] min-w-0 flex-nowrap items-center gap-2 overflow-hidden">
        {st.stale && (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Clock aria-hidden className="size-3.5" /> Último valor conhecido
          </span>
        )}
        <ul className="flex min-w-0 flex-nowrap items-center gap-1 overflow-hidden" aria-label={s.tags.length ? 'Tags' : 'Sem tags'}>
          {s.tags.slice(0, MAX_TAGS).map((tag) => (
            <li key={tag} className="max-w-28 shrink-0 truncate rounded-full border bg-surface-3 px-2 py-px text-xs text-muted-foreground" title={tag}>
              {tag}
            </li>
          ))}
          {extraTags > 0 && (
            <li className="shrink-0 px-1 text-xs text-muted-foreground">
              +{extraTags}
              <span className="sr-only">: {s.tags.slice(MAX_TAGS).join(', ')}</span>
            </li>
          )}
        </ul>
        </div>
      )}

      <div className="space-y-2">
        <MetricBar label="CPU" name={`CPU de ${s.name}`} value={st.cpu_percent} warning={t.cpu.warning} critical={t.cpu.critical} stale={st.stale} />
        <MetricBar
          label="Memória"
          name={`Memória de ${s.name}`}
          value={st.memory_percent}
          warning={t.memory.warning}
          critical={t.memory.critical}
          stale={st.stale}
          detail={!compact && st.mem_total_bytes != null ? formatBytes(st.mem_total_bytes) : undefined}
        />
        <MetricBar
          label={st.disk_max_mount ? `Disco ${st.disk_max_mount}` : 'Disco'}
          name={`Disco mais ocupado de ${s.name}${st.disk_max_mount ? ` (${st.disk_max_mount})` : ''}`}
          value={st.disk_max_percent}
          warning={t.disk.warning}
          critical={t.disk.critical}
          stale={st.stale}
          detail={!compact && st.disk_max_avail_bytes != null ? `${formatBytes(st.disk_max_avail_bytes)} livres` : undefined}
        />
      </div>

      {!compact && (
        <>
          {/* Fixed-height trend slot: with or without data the facts below stay aligned. */}
          <div className="h-[46px]">
            {trend?.some((p) => p.cpu != null || p.mem != null) ? (
              <>
                <Sparkline
                  className="h-7 w-full"
                  max={100}
                  label={`Tendência de CPU e memória de ${s.name} na última hora`}
                  series={[
                    { label: 'CPU', color: 'var(--series-1)', values: trend.map((p) => p.cpu) },
                    { label: 'Memória', color: 'var(--series-2)', values: trend.map((p) => p.mem) },
                  ]}
                />
                <p className="flex gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden className="inline-block h-0.5 w-2.5 bg-[var(--series-1)]" /> CPU
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden className="inline-block h-0.5 w-2.5 bg-[var(--series-2)]" /> Memória
                  </span>
                  <span className="ml-auto">última hora</span>
                </p>
              </>
            ) : (
              <p className="flex h-full items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
                {trend ? 'Sem coletas válidas na última hora' : 'Tendência indisponível'}
              </p>
            )}
          </div>
          <dl className="grid grid-cols-3 gap-2 text-xs">
            <div className="min-w-0">
              <dt className="meta-label" title="Carga média de 1 minuto">
                Carga 1m
              </dt>
              <dd className="num">{formatNumber(st.load1)}</dd>
              {st.cpu_count ? <dd className="text-muted-foreground">de {st.cpu_count} CPUs</dd> : null}
            </div>
            <div className="min-w-0">
              <dt className="meta-label">iowait</dt>
              <dd className="num">{formatPercent(st.iowait_percent)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="meta-label">Uptime</dt>
              <dd className="num truncate">{formatDuration(st.uptime_seconds)}</dd>
            </div>
          </dl>
        </>
      )}

      <footer className="mt-auto space-y-1.5 border-t pt-2 text-xs text-muted-foreground">
        {s.open_criticals + s.open_warnings > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {s.open_criticals > 0 && (
              <span className="num inline-flex items-center gap-1 text-foreground">
                <SeverityBadge severity="critical" className="text-xs" /> {s.open_criticals}
              </span>
            )}
            {s.open_warnings > 0 && (
              <span className="num inline-flex items-center gap-1 text-foreground">
                <SeverityBadge severity="warning" className="text-xs" /> {s.open_warnings}
              </span>
            )}
          </div>
        )}
        {s.docker && (
          <p>
            <span className="whitespace-nowrap">
              <Boxes aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
              <span className="num">
                {s.docker.running}/{s.docker.total}
              </span>{' '}
              containers
            </span>
            {s.docker.unhealthy > 0 && (
              <>
                {' '}
                <span className="num whitespace-nowrap text-status-critical">· {s.docker.unhealthy} unhealthy</span>
              </>
            )}
            {s.docker.stale && (
              <>
                {' '}
                <span className="whitespace-nowrap">· Docker desatualizado</span>
              </>
            )}
          </p>
        )}
        {/* z-10 lifts the exact-time tooltip above the card-wide link. */}
        <p
          className="relative z-10 flex flex-wrap items-center justify-end gap-x-1"
          title={`Última amostra válida: ${formatDateTime(st.last_sample_at)} · última tentativa de coleta: ${formatDateTime(st.last_collection_at)}`}
        >
          <span className="whitespace-nowrap">
            amostra válida <span className="num text-foreground">{formatWhen(st.last_sample_at)}</span>
          </span>
        </p>
      </footer>
    </article>
  )
}
