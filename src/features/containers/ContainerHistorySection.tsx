import { useMemo, useState } from 'react'
import type { ContainerEvent, ContainerHistory } from '@/api/types'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PeriodPicker } from '@/components/PeriodPicker'
import { TimeSeriesChart, type ChartMarker, type ChartRow, type ChartSeries, type ChartThreshold } from '@/components/TimeSeriesChart'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { usePeriod } from '@/hooks/usePeriod'
import { useThresholds } from '@/hooks/useThresholds'
import { formatBytes, formatDateTime, formatDuration, formatNumber, formatPercent } from '@/lib/format'
import { containerEventLabel } from '@/lib/labels'
import { useContainerHistory } from './hooks'

const color = (i: number) => `var(--series-${i})`
const rate = (v: number | null) => (v == null ? formatBytes(v) : `${formatBytes(v)}/s`)
// Axis ticks without "/s" (it is in the chart title) so they fit the axis width.
const perSecond = (v: number) => formatBytes(v)
/** Events that explain a break or a reset in the series. */
const markerKinds = new Set(['started', 'stopped', 'restarted', 'recreated', 'removed'])

const cpu: ChartSeries[] = [{ key: 'cpu', label: 'CPU (% por CPU)', color: color(1), format: formatPercent, maxKey: 'cpuMax' }]
const mem: ChartSeries[] = [{ key: 'mem', label: 'Memória usada', color: color(1), format: formatBytes, maxKey: 'memMax' }]
const memPct: ChartSeries[] = [{ key: 'memPct', label: 'Memória do limite (máx.)', color: color(1), format: formatPercent }]
const net: ChartSeries[] = [
  { key: 'rx', label: 'Recebido', color: color(1), format: rate },
  { key: 'tx', label: 'Enviado', color: color(2), format: rate },
]
const blk: ChartSeries[] = [
  { key: 'rd', label: 'Leitura', color: color(1), format: rate },
  { key: 'wr', label: 'Escrita', color: color(2), format: rate },
]
const pids: ChartSeries[] = [{ key: 'pids', label: 'Processos (máx.)', color: color(1), format: formatNumber }]

function Charts({ h, events, id }: { h: ContainerHistory; events: ContainerEvent[]; id: number }) {
  const [asTable, setAsTable] = useState(false)
  const { docker } = useThresholds()
  const domain: [number, number] = [Date.parse(h.from), Date.parse(h.to)]
  const markers: ChartMarker[] = events
    .filter((e) => markerKinds.has(e.kind))
    .map((e) => ({ t: Date.parse(e.occurred_at), label: `${containerEventLabel(e.kind)} ${formatDateTime(e.occurred_at)}` }))
    .filter((m) => m.t >= domain[0] && m.t <= domain[1])
  const common = { domain, range: (domain[1] - domain[0]) / 1000, markers, syncId: `container-${id}` }
  const limits = (t: { warning: number; critical: number } | undefined): ChartThreshold[] =>
    t
      ? [
          { value: t.warning, label: `Alerta ${t.warning}%`, tone: 'warning' },
          { value: t.critical, label: `Crítico ${t.critical}%`, tone: 'critical' },
        ]
      : []
  const rows = useMemo<ChartRow[]>(
    () =>
      h.points.map((p) => ({
        t: Date.parse(p.start),
        attempts: p.samples, // the tooltip reads "attempts" to mark empty buckets
        cpu: p.cpu_avg,
        cpuMax: p.cpu_max,
        mem: p.mem_avg,
        memMax: p.mem_max,
        memPct: p.mem_percent_max,
        rx: p.net_rx_rate,
        tx: p.net_tx_rate,
        rd: p.blk_read_rate,
        wr: p.blk_write_rate,
        pids: p.pids_max,
      })),
    [h.points],
  )
  const hasLimit = h.points.some((p) => p.mem_percent_max != null)
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
          {asTable ? 'Ver gráficos' : 'Ver como tabela'}
        </Button>
      </div>
      {asTable ? (
        <div className="max-h-96 overflow-auto rounded-lg border">
          <Table>
            <caption className="sr-only">Histórico do container por intervalo</caption>
            <TableHeader>
              <TableRow>
                <TableHead>Início do intervalo</TableHead>
                <TableHead className="text-right">CPU méd./máx.</TableHead>
                <TableHead className="text-right">Memória méd./máx.</TableHead>
                <TableHead className="text-right">Rede rx/tx</TableHead>
                <TableHead className="text-right">Disco leitura/escrita</TableHead>
                <TableHead className="text-right">PIDs</TableHead>
                <TableHead className="text-right">Amostras</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {h.points.map((p) => (
                <TableRow key={p.start}>
                  <TableCell className="num whitespace-nowrap">{formatDateTime(p.start)}</TableCell>
                  <TableCell className="num text-right">
                    {formatPercent(p.cpu_avg)} / {formatPercent(p.cpu_max)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {formatBytes(p.mem_avg)} / {formatBytes(p.mem_max)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {rate(p.net_rx_rate)} / {rate(p.net_tx_rate)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {rate(p.blk_read_rate)} / {rate(p.blk_write_rate)}
                  </TableCell>
                  <TableCell className="num text-right">{formatNumber(p.pids_max)}</TableCell>
                  <TableCell className="num text-right">{p.samples}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {/* Container CPU is per CPU: 200% = two full CPUs, so the axis is not clamped to 100. */}
          <TimeSeriesChart title="CPU (% médio; 100% = 1 CPU)" rows={rows} series={cpu} tick={(v) => `${v}%`} thresholds={limits(docker.cpu)} {...common} />
          <TimeSeriesChart title="Memória usada (média)" rows={rows} series={mem} tick={formatBytes} {...common} />
          {hasLimit && (
            <TimeSeriesChart title="Memória em relação ao limite (% máximo)" rows={rows} series={memPct} percent thresholds={limits(docker.memory)} {...common} />
          )}
          <TimeSeriesChart title="Rede (bytes/s, média)" rows={rows} series={net} tick={perSecond} {...common} />
          <TimeSeriesChart title="Disco (bytes/s, média)" rows={rows} series={blk} tick={perSecond} {...common} />
          <TimeSeriesChart title="Processos" rows={rows} series={pids} {...common} />
        </div>
      )}
    </div>
  )
}

export function ContainerHistorySection({ containerId, events }: { containerId: number; events: ContainerEvent[] }) {
  const period = usePeriod()
  const q = useContainerHistory(containerId, period.from, period.to, period.valid)
  const samples = q.data?.points.reduce((n, p) => n + p.samples, 0) ?? 0

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <CardTitle>
          Histórico
          {q.isPlaceholderData && <span className="ml-2 text-xs font-normal text-muted-foreground">Atualizando…</span>}
        </CardTitle>
        <PeriodPicker period={period} idPrefix="ct-hist" />
      </CardHeader>
      <CardContent className="space-y-4">
        {!period.valid ? (
          <p role="alert" className="text-sm text-destructive">
            Informe um período válido: o início deve ser anterior ao fim.
          </p>
        ) : q.isPending ? (
          <LoadingState rows={3} label="Carregando histórico…" />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : samples === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma métrica neste período (container parado ou não medido).</p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              {samples} amostras; cada ponto resume {formatDuration(q.data.bucket_seconds)}. Períodos parado ou sem coleta aparecem como
              lacunas, nunca como zero. Taxas são calculadas pelo tempo real entre leituras.
            </p>
            <Charts h={q.data} events={events} id={containerId} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
