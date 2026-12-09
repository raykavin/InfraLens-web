import type { ReactNode } from 'react'
import type { PlatformStatus, PlatformVerdict } from '@/api/types'
import { SectionHead } from '@/components/SectionHead'
import { Sparkline } from '@/components/Sparkline'
import { formatDateTime, formatNumber, formatPercent, unavailable } from '@/lib/format'
import { platformReasonLabel } from '@/lib/labels'
import { PlatformStateMark } from './PlatformStateMark'

type Requests = PlatformStatus['requests']

function Tile({ label, value, unit, detail, chart }: { label: string; value: string; unit?: string; detail: ReactNode; chart: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg border bg-surface-2 p-3">
      <p className="meta-label">{label}</p>
      <p className="num text-metric leading-none font-semibold tracking-tight">
        {value}
        {unit && <small className="ml-1.5 font-sans text-xs font-medium tracking-normal text-muted-foreground">{unit}</small>}
      </p>
      <p className="text-xs text-muted-foreground">{detail}</p>
      {chart}
    </div>
  )
}

/**
 * The API traffic counted in memory: the last minutes as headline numbers,
 * the last hour as trend lines. Minutes before the process started are gaps,
 * never zeros.
 */
export function TrafficPanel({ requests: r, verdict }: { requests: Requests; verdict: PlatformVerdict }) {
  const since = new Date(r.since).getTime()
  const measured = r.minutes.map((m) => new Date(m.at).getTime() + 60_000 > since)
  const series = (pick: (m: Requests['minutes'][number]) => number | null) => r.minutes.map((m, i) => (measured[i] ? pick(m) : null))
  const w = r.window
  const perMinute = w.requests / Math.max(1, r.window_minutes)
  const errorRate = w.requests > 0 ? (w.server_errors / w.requests) * 100 : null
  const line = (label: string, values: (number | null)[]) => (
    <Sparkline label={label} className="h-8 w-full" series={[{ label, color: 'var(--series-1)', values }]} />
  )
  return (
    <section aria-labelledby="platform-traffic" className="panel flex min-w-0 flex-col gap-4 rounded-xl p-4">
      <SectionHead
        id="platform-traffic"
        title="Requisições da API"
        subtitle={`Últimos ${r.window_minutes} min nos números; a última hora nas linhas. Contadas desde ${formatDateTime(r.since)}, sem as atualizações ao vivo.`}
        aside={<PlatformStateMark state={verdict.state} />}
      />
      {verdict.reasons.length > 0 && (
        <p className="text-sm text-muted-foreground">{verdict.reasons.map(platformReasonLabel).join('; ')}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Tile
          label="Volume"
          value={formatNumber(Math.round(perMinute * 10) / 10)}
          unit="req/min"
          detail={`${formatNumber(w.requests)} nos últimos ${r.window_minutes} min`}
          chart={line('Requisições por minuto na última hora', series((m) => m.requests))}
        />
        <Tile
          label="Latência (p95)"
          value={w.requests > 0 ? formatNumber(Math.round(w.p95_ms)) : unavailable}
          unit="ms"
          detail={w.requests > 0 ? `Média de ${formatNumber(Math.round(w.avg_ms))} ms` : 'Sem requisições no período'}
          // A minute without requests has no latency: a gap, not 0 ms.
          chart={line('Latência p95 por minuto na última hora, em milissegundos', series((m) => (m.requests > 0 ? m.p95_ms : null)))}
        />
        <Tile
          label="Erros do servidor (5xx)"
          value={formatPercent(errorRate == null ? null : Math.round(errorRate * 10) / 10)}
          detail={`${formatNumber(w.server_errors)} 5xx e ${formatNumber(w.client_errors)} 4xx`}
          chart={line('Erros 5xx por minuto na última hora', series((m) => m.server_errors))}
        />
      </div>
    </section>
  )
}
