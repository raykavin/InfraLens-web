import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PeriodPicker } from '@/components/PeriodPicker'
import { SectionHead } from '@/components/SectionHead'
import { usePeriod } from '@/hooks/usePeriod'
import { useThresholds } from '@/hooks/useThresholds'
import { formatDuration, formatNumber, formatPercent } from '@/lib/format'
import { HistoryCharts } from './HistoryCharts'
import { useHistory } from './hooks'

const Stat = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="meta-label">{label}</dt>
    <dd className="num text-md font-semibold">{children}</dd>
  </div>
)

/** Period statistics and synced charts of one server; the period lives in the URL. */
export function HistorySection({ serverId, cpuCount }: { serverId: number; cpuCount: number | null }) {
  const period = usePeriod()
  const { host } = useThresholds()
  const q = useHistory(serverId, period.from, period.to, period.valid)

  return (
    <section aria-labelledby="history-title" className="panel space-y-4 rounded-xl p-5">
      <SectionHead
        id="history-title"
        eyebrow="Histórico"
        title="Métricas do período"
        subtitle={q.isPlaceholderData ? 'Atualizando…' : 'Médias e máximos por intervalo; lacunas indicam ausência de coleta.'}
        aside={<PeriodPicker period={period} idPrefix="hist" />}
      />
      {!period.valid ? (
        <p role="alert" className="text-sm text-destructive">
          Informe um período válido: o início deve ser anterior ao fim.
        </p>
      ) : q.isPending ? (
        <LoadingState rows={3} label="Carregando histórico…" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-4 rounded-lg border bg-surface-2/50 p-4 text-sm sm:grid-cols-4 lg:grid-cols-7">
            <Stat label="Disponibilidade">{formatPercent(q.data.availability.availability_percent)}</Stat>
            <Stat label="Cobertura monitorada">{formatPercent(q.data.availability.coverage_percent)}</Stat>
            <Stat label="Tempo indisponível">{formatDuration(q.data.availability.down_seconds)}</Stat>
            <Stat label="CPU méd. / máx.">
              {formatPercent(q.data.stats.cpu_avg)} / {formatPercent(q.data.stats.cpu_max)}
            </Stat>
            <Stat label="iowait méd. / máx.">
              {formatPercent(q.data.stats.iowait_avg)} / {formatPercent(q.data.stats.iowait_max)}
            </Stat>
            <Stat label="Memória méd. / máx.">
              {formatPercent(q.data.stats.mem_avg)} / {formatPercent(q.data.stats.mem_max)}
            </Stat>
            <Stat label="Carga méd. / máx.">
              {formatNumber(q.data.stats.load1_avg)} / {formatNumber(q.data.stats.load1_max)}
            </Stat>
          </dl>
          <p className="text-xs text-muted-foreground">
            Estatísticas do período selecionado. {q.data.stats.samples} coletas; cada ponto resume {formatDuration(q.data.bucket_seconds)}.
            Intervalos sem coleta aparecem como lacunas, nunca como zero. Tempo não monitorado:{' '}
            {formatDuration(q.data.availability.unmonitored_seconds)}.
          </p>
          {q.data.stats.samples === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma coleta registrada neste período.</p>
          ) : (
            <HistoryCharts history={q.data} thresholds={host} cpuCount={cpuCount} syncId={`server-${serverId}`} />
          )}
        </>
      )}
    </section>
  )
}
