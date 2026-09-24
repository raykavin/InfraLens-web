import { Link } from 'react-router'
import type { History, ServerDetail } from '@/api/types'
import { AvailabilityBar } from '@/components/AvailabilityBar'
import { EmptyState } from '@/components/EmptyState'
import { Gauge } from '@/components/Gauge'
import { MetricBar } from '@/components/MetricBar'
import { SectionHead } from '@/components/SectionHead'
import { TimeSeriesChart, type ChartRow } from '@/components/TimeSeriesChart'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AlertsTable } from '@/features/alerts/AlertsTable'
import { useSystemInfo } from '@/features/settings/hooks'
import { useMinute } from '@/hooks/useMinute'
import { useThresholds } from '@/hooks/useThresholds'
import { formatBytes, formatDateTime, formatDuration, formatNumber, formatPercent, formatRelative, formatSpan } from '@/lib/format'
import { availabilityLabel } from '@/lib/labels'
import { availabilityTone, toneText } from '@/lib/status'
import { cn } from '@/lib/utils'
import { availabilitySegments, incidentStats, segmentStateText, windowAvailability } from './availability'
import { useHistory } from './hooks'
import { previousReading } from './readings'

const DAY = 86_400_000

/** A labelled fact; `mono` for technical strings (kernel, addresses), the UI face otherwise. */
function Fact({ label, mono, children }: { label: string; mono?: boolean; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="meta-label">{label}</dt>
      <dd className={cn('mt-1 break-words', mono ? 'font-mono text-sm' : 'num')}>{children}</dd>
    </div>
  )
}

/** A top-row card: label, a large value and a muted description. */
function KpiCard({ id, label, aside, children }: { id: string; label: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="panel flex min-w-0 flex-col gap-2 rounded-xl p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-sm font-medium text-muted-foreground">
          {label}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

const rate = (v: number | null) => (v == null ? '—' : `${formatBytes(v)}/s`)
const sum = (a: number | null, b: number | null) => (a == null && b == null ? null : (a ?? 0) + (b ?? 0))
// Display rule: no down time is healthy; any down time is attention, below 99% critical.
const percentTone = (h: History, p: number) => (h.availability.down_seconds === 0 ? 'text-status-good' : p >= 99 ? 'text-status-warning' : 'text-status-critical')

/** Availability of one window, or "—" with the reason when the history doesn't cover it. */
function WindowStat({ title, h, pending }: { title: string; h?: History; pending: boolean }) {
  const a = h ? windowAvailability(h.availability) : null
  return (
    <div className="min-w-0 space-y-1.5">
      <dt className="text-sm font-medium text-muted-foreground">{title}</dt>
      <dd>
        {pending || !h || !a ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <p className={cn('num text-metric font-bold', a.percent == null ? 'text-muted-foreground' : percentTone(h, a.percent))}>
              {a.percent == null ? '—' : formatPercent(a.percent)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {a.insufficient
                ? `Histórico insuficiente: ${formatPercent(h.availability.coverage_percent)} do período observado`
                : `${h.incidents.length} incidente(s), ${formatDuration(h.availability.down_seconds)} indisponível`}
            </p>
          </>
        )}
      </dd>
    </div>
  )
}

/**
 * Current state of the host, after the reference layout: state, last
 * collection and the last 24 hours on top, availability windows, gauges, a
 * 24-hour chart, then load, network and alerts; monitoring and system facts
 * in a side column on wide screens.
 */
export function ServerSummaryTab({ d }: { d: ServerDetail }) {
  const { host } = useThresholds()
  const system = useSystemInfo()
  const now = useMinute()
  const id = d.server.id
  // 24 one-hour segments fit the card width on every screen size.
  const day = useHistory(id, new Date(now - DAY), new Date(now), true, 24)
  const week = useHistory(id, new Date(now - 7 * DAY), new Date(now), true, 1)
  const month = useHistory(id, new Date(now - 30 * DAY), new Date(now), true, 1)
  const st = d.status
  const interval = system.data?.monitoring.collect_interval_seconds
  const memUsed = st.mem_total_bytes != null && st.mem_avail_bytes != null ? st.mem_total_bytes - st.mem_avail_bytes : null
  const loadPerCpu = st.load1 != null && st.cpu_count ? st.load1 / st.cpu_count : null
  const eyebrow = st.stale ? 'Último valor conhecido' : 'Uso atual'
  const prevCpu = previousReading(d.recent_collections, st.last_sample_at, (c) => c.cpu_percent)
  const prevMem = previousReading(d.recent_collections, st.last_sample_at, (c) => c.mem_percent)
  const stateDetail =
    st.state === 'pending'
      ? 'Aguardando a primeira coleta'
      : st.state === 'disabled'
        ? 'Monitoramento desativado'
        : st.consecutive_failures > 0
          ? `${st.consecutive_failures} falha(s) consecutiva(s) desde ${formatRelative(st.first_failure_at)}`
          : `Último sucesso ${formatRelative(st.last_success_at)}`

  const daySegments = day.data ? availabilitySegments(day.data) : []
  const dayAvailability = day.data ? windowAvailability(day.data.availability) : null
  const monthIncidents = month.data ? incidentStats(month.data) : null
  const dayRows: ChartRow[] = (day.data?.metrics ?? []).map((m) => ({
    t: Date.parse(m.start),
    attempts: m.attempts,
    cpu: m.cpu_avg,
    cpuMax: m.cpu_max,
    mem: m.mem_avg,
    memMax: m.mem_max,
  }))

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-6">
        {st.stale && st.last_sample_at && (
          <p className="rounded-lg border border-status-warning/30 bg-status-warning/10 px-4 py-2.5 text-sm">
            Valores da última amostra válida, de {formatDateTime(st.last_sample_at)} ({formatRelative(st.last_sample_at)}). Não são atuais.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          <KpiCard id="k-state" label="Estado atual">
            <p className={cn('text-metric font-bold', toneText[availabilityTone[st.state]])}>{availabilityLabel[st.state]}</p>
            <p className="text-sm text-muted-foreground">{stateDetail}</p>
          </KpiCard>
          <KpiCard id="k-last" label="Última coleta">
            <p className="text-metric font-bold" title={formatDateTime(st.last_collection_at)}>
              {formatRelative(st.last_collection_at)}
            </p>
            <p className="text-sm text-muted-foreground">
              {interval ? `Coleta a cada ${formatDuration(interval)}` : 'Intervalo de coleta indisponível'}
              {st.last_duration_ms != null && ` · duração ${formatNumber(st.last_duration_ms)}\u00a0ms`}
            </p>
          </KpiCard>
          <KpiCard
            id="k-day"
            label="Últimas 24 horas"
            aside={
              dayAvailability && day.data ? (
                <span className={cn('num text-md font-bold', dayAvailability.percent == null ? 'text-muted-foreground' : percentTone(day.data, dayAvailability.percent))}>
                  {dayAvailability.percent == null ? '—' : formatPercent(dayAvailability.percent)}
                </span>
              ) : null
            }
          >
            {day.isPending ? (
              <Skeleton className="h-12" />
            ) : day.isError || !day.data ? (
              <p className="text-sm text-muted-foreground">Não foi possível carregar a disponibilidade.</p>
            ) : (
              <>
                <AvailabilityBar
                  summary={`Disponibilidade das últimas 24 horas em ${daySegments.length} intervalos`}
                  items={daySegments.map((s) => ({
                    key: String(s.start),
                    state: s.state,
                    label: `${formatSpan(s.start, s.end)} · ${segmentStateText[s.state]}${s.attempts ? ` · ${s.attempts} coleta(s)${s.failures ? `, ${s.failures} com falha` : ''}` : ''}`,
                  }))}
                />
                <p className="text-sm text-muted-foreground">
                  {dayAvailability?.insufficient
                    ? `Histórico insuficiente: ${formatPercent(day.data.availability.coverage_percent)} do período observado`
                    : `${day.data.incidents.length} incidente(s), ${formatDuration(day.data.availability.down_seconds)} indisponível`}
                </p>
              </>
            )}
          </KpiCard>
        </div>

        <section aria-labelledby="windows-title" className="panel rounded-xl p-5">
          <h2 id="windows-title" className="sr-only">
            Disponibilidade por período
          </h2>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:[&>*:not(:first-child)]:pl-5">
            <WindowStat title="Últimos 7 dias" h={week.data} pending={week.isPending} />
            <WindowStat title="Últimos 30 dias" h={month.data} pending={month.isPending} />
            <div className="min-w-0 space-y-1.5">
              <dt className="text-sm font-medium text-muted-foreground">Tempo médio entre incidentes</dt>
              <dd>
                <p className="num text-metric font-bold">{monthIncidents?.mtbf == null ? '—' : formatDuration(monthIncidents.mtbf)}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {monthIncidents == null ? '30 dias' : monthIncidents.count === 0 ? 'Sem incidentes em 30 dias' : `${monthIncidents.count} incidente(s) em 30 dias`}
                </p>
              </dd>
            </div>
            <div className="min-w-0 space-y-1.5">
              <dt className="text-sm font-medium text-muted-foreground">Duração média dos incidentes</dt>
              <dd>
                <p className="num text-metric font-bold">{monthIncidents?.mttr == null ? '—' : formatDuration(monthIncidents.mttr)}</p>
                <p className="mt-1 text-sm text-muted-foreground">Até a recuperação, 30 dias</p>
              </dd>
            </div>
          </dl>
        </section>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <section aria-labelledby="g-cpu" className="panel space-y-3 rounded-xl p-5">
            <SectionHead id="g-cpu" eyebrow={eyebrow} title="CPU" tag={st.cpu_count ? `${st.cpu_count} CPUs` : undefined} />
            <Gauge
              label="CPU do host"
              value={st.cpu_percent}
              previous={prevCpu}
              warning={host.cpu.warning}
              critical={host.cpu.critical}
              caption={`iowait ${formatPercent(st.iowait_percent)}`}
              at={st.last_sample_at}
            />
          </section>
          <section aria-labelledby="g-mem" className="panel space-y-3 rounded-xl p-5">
            <SectionHead id="g-mem" eyebrow={eyebrow} title="Memória" tag={st.mem_total_bytes != null ? formatBytes(st.mem_total_bytes) : undefined} />
            <Gauge
              label="Memória usada"
              value={st.memory_percent}
              previous={prevMem}
              warning={host.memory.warning}
              critical={host.memory.critical}
              caption={memUsed != null ? `${formatBytes(memUsed)} usados · ${formatBytes(st.mem_avail_bytes)} disponíveis` : undefined}
              at={st.last_sample_at}
            />
          </section>
          <section aria-labelledby="g-disk" className="panel space-y-3 rounded-xl p-5 sm:col-span-2 lg:col-span-1">
            <SectionHead id="g-disk" eyebrow={eyebrow} title="Disco mais ocupado" tag={st.disk_max_mount || undefined} />
            <Gauge
              label={st.disk_max_mount ? `Ocupação de ${st.disk_max_mount}` : 'Ocupação'}
              value={st.disk_max_percent}
              warning={host.disk.warning}
              critical={host.disk.critical}
              caption={st.disk_max_avail_bytes != null ? `${formatBytes(st.disk_max_avail_bytes)} livres` : undefined}
              at={st.last_sample_at}
            />
          </section>
        </div>

        <section aria-labelledby="day-chart" className="panel space-y-4 rounded-xl p-5">
          <SectionHead
            id="day-chart"
            title="CPU e memória nas últimas 24 horas"
            subtitle="Média por intervalo; o tooltip mostra o máximo. Lacunas indicam ausência de coleta."
            aside={
              <Link to="?tab=metrics" className="text-sm font-medium text-info-text underline-offset-4 hover:underline">
                Todas as métricas
              </Link>
            }
          />
          {day.isPending ? (
            <Skeleton className="h-56" />
          ) : !day.data || day.data.stats.samples === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma coleta válida nas últimas 24 horas.</p>
          ) : (
            <>
              <TimeSeriesChart
                title="CPU e memória (% médio)"
                rows={dayRows}
                series={[
                  { key: 'cpu', label: 'CPU', color: 'var(--series-1)', format: formatPercent, maxKey: 'cpuMax' },
                  { key: 'mem', label: 'Memória', color: 'var(--series-2)', format: formatPercent, maxKey: 'memMax' },
                ]}
                domain={[Date.parse(day.data.from), Date.parse(day.data.to)]}
                range={86_400}
                percent
                height="h-56"
                spans={day.data.incidents.map((i) => ({ start: Date.parse(i.start), end: Date.parse(i.end), label: `Incidente #${i.id}` }))}
              />
              <dl className="grid grid-cols-2 gap-4 border-t pt-4 md:grid-cols-4 md:divide-x md:[&>*:not(:first-child)]:pl-4">
                {[
                  ['CPU média', day.data.stats.cpu_avg],
                  ['CPU máxima', day.data.stats.cpu_max],
                  ['Memória média', day.data.stats.mem_avg],
                  ['Memória máxima', day.data.stats.mem_max],
                ].map(([label, v]) => (
                  <div key={label as string} className="min-w-0">
                    <dd className="num text-xl font-bold">{formatPercent(v as number | null)}</dd>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>

        <section aria-labelledby="load-title" className="panel space-y-4 rounded-xl p-5">
          <SectionHead id="load-title" eyebrow="Host" title="Carga e memória virtual" />
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <Fact label="Carga 1 / 5 / 15 min">
              {formatNumber(st.load1)} / {formatNumber(st.load5)} / {formatNumber(st.load15)}
            </Fact>
            <Fact label="Carga por CPU (1 min)">{loadPerCpu == null ? '—' : formatNumber(loadPerCpu)}</Fact>
            <Fact label="Uptime">{formatDuration(st.uptime_seconds)}</Fact>
            <Fact label="iowait">{formatPercent(st.iowait_percent)}</Fact>
          </dl>
          <MetricBar
            label="Swap"
            value={st.swap_total_bytes === 0 ? null : st.swap_percent}
            warning={host.swap.warning}
            critical={host.swap.critical}
            stale={st.stale}
            detail={
              st.swap_total_bytes === 0
                ? 'sem swap'
                : st.swap_total_bytes != null
                  ? `${formatBytes(st.swap_used_bytes)} de ${formatBytes(st.swap_total_bytes)}`
                  : undefined
            }
          />
        </section>

        <section aria-labelledby="net-title" className="panel space-y-4 rounded-xl p-5">
          <SectionHead id="net-title" eyebrow="Última coleta" title="Rede por interface" tag={d.interfaces.length || undefined} />
          {d.interfaces.length === 0 ? (
            <EmptyState title="Sem dados de rede" description="Aparecem a partir da segunda coleta, que permite calcular taxas." />
          ) : (
            <div className="max-h-80 overflow-auto rounded-lg border" tabIndex={0} role="region" aria-label="Rede por interface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Interface</TableHead>
                    <TableHead className="text-right">Recebido</TableHead>
                    <TableHead className="text-right">Enviado</TableHead>
                    <TableHead className="text-right">Erros</TableHead>
                    <TableHead className="text-right">Descartes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.interfaces.map((n) => (
                    <TableRow key={n.interface}>
                      <TableCell className="font-medium">{n.interface}</TableCell>
                      <TableCell className="num text-right">{rate(n.rx_rate)}</TableCell>
                      <TableCell className="num text-right">{rate(n.tx_rate)}</TableCell>
                      <TableCell className="num text-right">{formatNumber(sum(n.rx_errors, n.tx_errors))}</TableCell>
                      <TableCell className="num text-right">{formatNumber(sum(n.rx_drops, n.tx_drops))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>

        <section aria-labelledby="summary-alerts" className="panel space-y-4 rounded-xl p-5">
          <SectionHead id="summary-alerts" eyebrow="Limites" title="Alertas do servidor" />
          <AlertsTable serverId={id} />
        </section>
      </div>

      <aside className="space-y-6" aria-label="Informações complementares">
        <section aria-labelledby="mon-title" className="panel space-y-4 rounded-xl p-5">
          <SectionHead id="mon-title" eyebrow="Coleta SSH" title="Monitoramento" />
          <dl className="grid grid-cols-2 gap-4 text-sm xl:grid-cols-1">
            <Fact label="Última coleta">{formatRelative(st.last_collection_at)}</Fact>
            <Fact label="Último sucesso">{formatRelative(st.last_success_at)}</Fact>
            <Fact label="Duração da coleta">{st.last_duration_ms == null ? '—' : `${formatNumber(st.last_duration_ms)}\u00a0ms`}</Fact>
            <Fact label="Falhas consecutivas">{st.consecutive_failures}</Fact>
            <Fact label="Intervalo de coleta">{interval ? formatDuration(interval) : '—'}</Fact>
          </dl>
        </section>
        <section aria-labelledby="sys-title" className="panel space-y-4 rounded-xl p-5">
          <SectionHead id="sys-title" eyebrow="Host" title="Sistema" />
          <dl className="grid grid-cols-2 gap-4 text-sm xl:grid-cols-1">
            <Fact label="Hostname" mono>
              {st.hostname || '—'}
            </Fact>
            <Fact label="Distribuição">{st.os_name || '—'}</Fact>
            <Fact label="Kernel" mono>
              {st.kernel_version || '—'}
            </Fact>
            <Fact label="Arquitetura" mono>
              {st.architecture || '—'}
            </Fact>
            <Fact label="Último boot">{formatDateTime(st.boot_time)}</Fact>
          </dl>
        </section>
      </aside>
    </div>
  )
}
