import { useMemo, useState } from 'react'
import type { History } from '@/api/types'
import { TimeSeriesChart, type ChartRow, type ChartSeries, type ChartThreshold } from '@/components/TimeSeriesChart'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatBytes, formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import type { Thresholds } from '@/lib/status'

const color = (i: number) => `var(--series-${(i % 8) + 1})`
const rate = (v: number | null) => (v == null ? '—' : `${formatBytes(v)}/s`)
const count = (v: number | null) => (v == null ? '—' : formatNumber(v))
// Axis ticks without "/s" (it is in the chart title) so they fit the axis width.
const perSecond = (v: number) => formatBytes(v)
/** At most 8 series per chart (one per categorical slot); the table keeps the full metrics. */
const MAX_SERIES = 8

type Props = { history: History; thresholds: Thresholds; cpuCount: number | null; syncId: string }

const limits = (t: { warning: number; critical: number } | undefined, name: string): ChartThreshold[] =>
  t
    ? [
        { value: t.warning, label: `${name}: alerta ${t.warning}%`, tone: 'warning' },
        { value: t.critical, label: `${name}: crítico ${t.critical}%`, tone: 'critical' },
      ]
    : []

/** Pivots per-device buckets onto the metric bucket starts; a device without a bucket stays a gap. */
function pivot<B extends { start: string }>(
  starts: number[],
  buckets: B[],
  name: (b: B) => string,
  fields: Record<string, (b: B) => number | null>,
): { rows: ChartRow[]; names: string[] } {
  const names = [...new Set(buckets.map(name))]
  const byStart = new Map<number, ChartRow>(starts.map((t) => [t, { t } as ChartRow]))
  for (const b of buckets) {
    const row = byStart.get(Date.parse(b.start))
    if (!row) continue
    const i = names.indexOf(name(b))
    for (const [prefix, get] of Object.entries(fields)) row[`${prefix}${i}`] = get(b)
  }
  return { rows: [...byStart.values()], names }
}

/** Two series (a/b) per device, capped to MAX_SERIES. */
const pairs = (names: string[], a: [string, string], b: [string, string], format: (v: number | null) => string): ChartSeries[] =>
  names
    .flatMap((n, i) => [
      { key: `${a[0]}${i}`, label: `${n} ${a[1]}`, color: color(i * 2), format },
      { key: `${b[0]}${i}`, label: `${n} ${b[1]}`, color: color(i * 2 + 1), format },
    ])
    .slice(0, MAX_SERIES)

/** Server history on one synced time axis: CPU/iowait, memory/swap, load, disk I/O, network and filesystems. */
export function HistoryCharts({ history: h, thresholds, cpuCount, syncId }: Props) {
  const [asTable, setAsTable] = useState(false)
  const domain: [number, number] = [Date.parse(h.from), Date.parse(h.to)]
  const common = {
    domain,
    range: (domain[1] - domain[0]) / 1000,
    syncId,
    spans: h.incidents.map((i) => ({ start: Date.parse(i.start), end: Date.parse(i.end), label: `Incidente #${i.id}` })),
    markers: h.reboots.map((r) => ({ t: Date.parse(r), label: `Reinicialização ${formatDateTime(r)}` })),
  }

  const c = useMemo(() => {
    const starts = h.metrics.map((m) => Date.parse(m.start))
    const rows: ChartRow[] = h.metrics.map((m) => ({
      t: Date.parse(m.start),
      attempts: m.attempts,
      cpu: m.cpu_avg,
      cpuMax: m.cpu_max,
      iowait: m.iowait_avg,
      iowaitMax: m.iowait_max,
      mem: m.mem_avg,
      memMax: m.mem_max,
      swap: m.swap_avg,
      swapMax: m.swap_max,
      load: m.load1_avg,
      loadMax: m.load1_max,
    }))
    return {
      rows,
      disk: pivot(starts, h.disks, (b) => b.device, { r: (b) => b.read_avg, w: (b) => b.write_avg }),
      net: pivot(starts, h.networks, (b) => b.interface, {
        rx: (b) => b.rx_avg,
        tx: (b) => b.tx_avg,
        err: (b) => b.errors,
        drop: (b) => b.drops,
      }),
      fs: pivot(starts, h.filesystems, (b) => b.mount_point, { fs: (b) => b.used_max }),
    }
  }, [h])
  const hasNetErrors = h.networks.some((b) => (b.errors ?? 0) + (b.drops ?? 0) > 0)

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
          {asTable ? 'Ver gráficos' : 'Ver como tabela'}
        </Button>
      </div>
      {asTable ? (
        <div className="max-h-[32rem] overflow-auto rounded-lg border">
          <Table>
            <caption className="sr-only">Histórico por intervalo: médias e máximos</caption>
            <TableHeader>
              <TableRow>
                <TableHead>Início do intervalo</TableHead>
                <TableHead className="text-right">CPU méd./máx.</TableHead>
                <TableHead className="text-right">iowait méd./máx.</TableHead>
                <TableHead className="text-right">Memória méd./máx.</TableHead>
                <TableHead className="text-right">Swap méd./máx.</TableHead>
                <TableHead className="text-right">Carga méd./máx.</TableHead>
                <TableHead className="text-right">Coletas (falhas)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {h.metrics.map((m) => (
                <TableRow key={m.start}>
                  <TableCell className="num whitespace-nowrap">{formatDateTime(m.start)}</TableCell>
                  <TableCell className="num text-right">
                    {formatPercent(m.cpu_avg)} / {formatPercent(m.cpu_max)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {formatPercent(m.iowait_avg)} / {formatPercent(m.iowait_max)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {formatPercent(m.mem_avg)} / {formatPercent(m.mem_max)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {formatPercent(m.swap_avg)} / {formatPercent(m.swap_max)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {formatNumber(m.load1_avg)} / {formatNumber(m.load1_max)}
                  </TableCell>
                  <TableCell className="num text-right">
                    {m.attempts} ({m.failures})
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <TimeSeriesChart
            title="CPU e iowait (% médio)"
            rows={c.rows}
            series={[
              { key: 'cpu', label: 'CPU', color: color(0), format: formatPercent, maxKey: 'cpuMax' },
              { key: 'iowait', label: 'iowait', color: color(1), format: formatPercent, maxKey: 'iowaitMax' },
            ]}
            percent
            thresholds={limits(thresholds.cpu, 'CPU')}
            {...common}
          />
          <TimeSeriesChart
            title="Memória e swap (% médio)"
            rows={c.rows}
            series={[
              { key: 'mem', label: 'Memória', color: color(0), format: formatPercent, maxKey: 'memMax' },
              { key: 'swap', label: 'Swap', color: color(1), format: formatPercent, maxKey: 'swapMax' },
            ]}
            percent
            thresholds={limits(thresholds.memory, 'Memória')}
            {...common}
          />
          <TimeSeriesChart
            title={`Carga média de 1 minuto${cpuCount ? ` (${cpuCount} CPUs)` : ''}`}
            rows={c.rows}
            series={[{ key: 'load', label: 'Carga (1 min)', color: color(0), format: formatNumber, maxKey: 'loadMax' }]}
            thresholds={cpuCount ? [{ value: cpuCount, label: `Carga = ${cpuCount} (número de CPUs)`, tone: 'warning' }] : undefined}
            {...common}
          />
          {c.disk.names.length > 0 && (
            <TimeSeriesChart
              title="I/O de disco por dispositivo (bytes/s, média)"
              rows={c.disk.rows}
              series={pairs(c.disk.names, ['r', 'leitura'], ['w', 'escrita'], rate)}
              tick={perSecond}
              {...common}
            />
          )}
          {c.net.names.length > 0 && (
            <TimeSeriesChart
              title="Rede por interface (bytes/s, média)"
              rows={c.net.rows}
              series={pairs(c.net.names, ['rx', 'recebido'], ['tx', 'enviado'], rate)}
              tick={perSecond}
              {...common}
            />
          )}
          {hasNetErrors && (
            <TimeSeriesChart
              title="Erros e descartes de rede (por intervalo)"
              rows={c.net.rows}
              series={pairs(c.net.names, ['err', 'erros'], ['drop', 'descartes'], count)}
              {...common}
            />
          )}
          {c.fs.names.length > 0 && (
            <TimeSeriesChart
              title="Ocupação por ponto de montagem (% máximo)"
              rows={c.fs.rows}
              series={c.fs.names.slice(0, MAX_SERIES).map((m, i) => ({ key: `fs${i}`, label: m, color: color(i), format: formatPercent }))}
              percent
              thresholds={limits(thresholds.disk, 'Disco')}
              {...common}
            />
          )}
        </div>
      )}
    </div>
  )
}
