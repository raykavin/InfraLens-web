import { useMemo } from 'react'
import { ErrorState } from '@/components/ErrorState'
import { SectionHead } from '@/components/SectionHead'
import { SegmentedControl } from '@/components/SegmentedControl'
import { TimeSeriesChart } from '@/components/TimeSeriesChart'
import { Skeleton } from '@/components/ui/skeleton'
import { usePersistentState } from '@/hooks/usePersistentState'
import { formatPercent } from '@/lib/format'
import type { WidgetHeight } from './dashboardLayout'
import { fleetRows } from './fleetTrend'
import { useServerTrends } from './hooks'

const windows = ['60', '360', '1440'] as const
const windowLabel: Record<(typeof windows)[number], string> = { '60': '1 h', '360': '6 h', '1440': '24 h' }
const chartHeight: Record<WidgetHeight, string> = { sm: 'h-40', md: 'h-56', lg: 'h-80' }

/** Fleet CPU and memory over time: average across reporting servers, maximum in the tooltip. */
export function TrendsWidget({ height }: { height: WidgetHeight }) {
  const [win, setWin] = usePersistentState('overview.trendWindow', '60', windows)
  const q = useServerTrends(Number(win))
  const rows = useMemo(() => (q.data ? fleetRows(q.data) : []), [q.data])
  const servers = q.data ? Object.keys(q.data.series).length : 0
  const empty = rows.every((r) => r.cpu == null && r.mem == null)

  return (
    <section aria-labelledby="trends-title" className="panel flex h-full min-w-0 flex-col gap-3 rounded-xl p-5">
      <SectionHead
        id="trends-title"
        eyebrow="Frota"
        title="Tendência de utilização"
        tag={windowLabel[win]}
        subtitle={`Média de CPU e memória entre os servidores com coleta em cada intervalo${servers ? ` (${servers} servidores)` : ''}; o tooltip mostra o máximo e quantos reportaram.`}
        aside={
          <SegmentedControl
            label="Período da tendência"
            value={win}
            onChange={setWin}
            options={windows.map((w) => ({ value: w, label: windowLabel[w] }))}
          />
        }
      />
      {q.isPending ? (
        <Skeleton className={chartHeight[height]} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : empty ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma coleta válida no período.</p>
      ) : (
        <TimeSeriesChart
          title="CPU e memória da frota (% médio)"
          rows={rows}
          series={[
            { key: 'cpu', label: 'CPU média', color: 'var(--series-1)', format: formatPercent, maxKey: 'cpuMax' },
            { key: 'mem', label: 'Memória média', color: 'var(--series-2)', format: formatPercent, maxKey: 'memMax' },
          ]}
          domain={[Date.parse(q.data.from), Date.parse(q.data.to)]}
          range={Number(win) * 60}
          percent
          height={chartHeight[height]}
        />
      )}
    </section>
  )
}
