import { Link } from 'react-router'
import type { PlatformState, ServerListItem } from '@/api/types'
import { MetricBar } from '@/components/MetricBar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDuration, formatNumber, formatRelative, unavailable } from '@/lib/format'
import { errorCategoryLabel } from '@/lib/labels'
import type { Thresholds } from '@/lib/status'
import { cn } from '@/lib/utils'
import { tierState, type NocHealth } from './noc'
import { ago, reasonsText } from './nocText'
import { platformStateStyle } from './platformState'
import { PlatformStateMark } from './PlatformStateMark'

type Props = {
  /** Already in wall order, most urgent first. */
  servers: (ServerListItem & { health: NocHealth })[]
  thresholds: Thresholds
  now: number
  /** The list is too old to vouch for any state: every row shows unknown. */
  stale: boolean
}

/** The NOC wall as a table: one row per server, in the same order and with the same reasons as the cards. */
export function NocServerTable({ servers, thresholds: t, now, stale }: Props) {
  return (
    <div className="panel overflow-x-auto rounded-xl">
      <Table>
        <caption className="sr-only">Servidores, do mais urgente ao mais tranquilo</caption>
        <TableHeader>
          <TableRow>
            <TableHead>Estado</TableHead>
            <TableHead>Servidor</TableHead>
            <TableHead className="min-w-44">Motivo</TableHead>
            <TableHead className="min-w-32">CPU</TableHead>
            <TableHead className="min-w-32">Memória</TableHead>
            <TableHead className="min-w-40">Disco mais ocupado</TableHead>
            <TableHead className="text-right">Carga (1 min)</TableHead>
            <TableHead className="text-right">Tempo ligado</TableHead>
            <TableHead>Última coleta</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {servers.map((s) => {
            const st = s.status
            const tier = s.health.tier
            const state: PlatformState = stale ? 'unknown' : tierState(tier, s)
            const down = tier === 'unavailable'
            const urgent = !stale && (tier === 'critical' || down)
            return (
              <TableRow key={s.id} data-tier={tier} className={cn(urgent && 'bg-status-critical/5', tier === 'idle' && 'opacity-70')}>
                <TableCell className={cn('border-l-[3px]', platformStateStyle[state].rail)}>
                  <PlatformStateMark state={state} />
                </TableCell>
                <TableCell className="max-w-56">
                  <Link to={`/servers/${s.id}`} className="block truncate font-medium underline-offset-4 hover:underline" title={s.name}>
                    {s.name}
                  </Link>
                  <div className="num truncate text-xs text-muted-foreground" title={`${s.host}:${s.port}`}>
                    {s.host}
                  </div>
                </TableCell>
                <TableCell className={cn('max-w-72 text-sm [overflow-wrap:anywhere] whitespace-normal', urgent ? 'font-semibold' : 'text-muted-foreground')}>
                  {s.health.reasons.length > 0 ? reasonsText(s.health.reasons) : '—'}
                </TableCell>
                {down ? (
                  <TableCell colSpan={3} className="text-sm whitespace-normal">
                    <span className="font-semibold text-status-critical">
                      Fora do ar há{' '}
                      <span className="num">
                        {st.first_failure_at ? formatDuration((now - new Date(st.first_failure_at).getTime()) / 1000) : unavailable}
                      </span>
                    </span>
                    <span className="text-muted-foreground">
                      {' '}
                      · {errorCategoryLabel(st.last_error_category)} · último sucesso {formatRelative(st.last_success_at, now)}
                    </span>
                  </TableCell>
                ) : (
                  <>
                    <TableCell>
                      <MetricBar label="" name={`CPU de ${s.name}`} value={st.cpu_percent} warning={t.cpu.warning} critical={t.cpu.critical} stale={st.stale} />
                    </TableCell>
                    <TableCell>
                      <MetricBar
                        label=""
                        name={`Memória de ${s.name}`}
                        value={st.memory_percent}
                        warning={t.memory.warning}
                        critical={t.memory.critical}
                        stale={st.stale}
                      />
                    </TableCell>
                    <TableCell>
                      <MetricBar
                        label={st.disk_max_mount}
                        name={`Disco mais ocupado de ${s.name}`}
                        value={st.disk_max_percent}
                        warning={t.disk.warning}
                        critical={t.disk.critical}
                        stale={st.stale}
                      />
                    </TableCell>
                  </>
                )}
                <TableCell className="num text-right whitespace-nowrap" title={st.cpu_count ? `${st.cpu_count} CPUs` : undefined}>
                  {down || st.load1 == null ? unavailable : formatNumber(Math.round(st.load1 * 100) / 100)}
                  {!down && st.cpu_count ? <span className="text-muted-foreground"> / {st.cpu_count}</span> : null}
                </TableCell>
                <TableCell className="num text-right whitespace-nowrap">{down ? unavailable : formatDuration(st.uptime_seconds)}</TableCell>
                <TableCell className="text-sm whitespace-nowrap" title={formatRelative(st.last_collection_at, now)}>
                  {ago(st.last_collection_at, now)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
