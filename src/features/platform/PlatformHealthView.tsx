import { TriangleAlert } from 'lucide-react'
import type { UseQueryResult } from '@tanstack/react-query'
import type { PlatformStatus } from '@/api/types'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { formatClock, formatNumber, formatRelative } from '@/lib/format'
import { auditOperationLabel, platformStateLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { ComponentsGrid } from './ComponentsGrid'
import { CoverageNote } from './CoverageNote'
import { FleetPanel } from './FleetPanel'
import { STALE_MS } from './hooks'
import { platformStateStyle, shown } from './platformState'
import { PlatformStateMark } from './PlatformStateMark'
import { ProblemsList } from './ProblemsList'
import { ProcessingTable } from './ProcessingTable'
import { TrafficPanel } from './TrafficPanel'

/** The platform's own state, large enough to read across a room, and what is wrong. */
function PlatformHeadline({ status: s, stale }: { status: PlatformStatus; stale: boolean }) {
  const v = shown({ state: s.state, reasons: [] }, stale)
  const Icon = platformStateStyle[v.state].icon
  const off = s.problems.filter((p) => p.component !== 'fleet')
  return (
    <section
      aria-label={`Plataforma: ${platformStateLabel[v.state]}`}
      className={cn('panel flex min-w-0 flex-col gap-4 rounded-xl border-l-[6px] p-5', platformStateStyle[v.state].rail)}
    >
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">Plataforma</p>
        <p className="flex items-center gap-3 text-hero font-semibold tracking-tight">
          <Icon aria-hidden className={cn('size-10 shrink-0', platformStateStyle[v.state].text)} />
          {platformStateLabel[v.state]}
        </p>
      </div>
      <div className="space-y-2">
        <h2 className="meta-label">Pontos de atenção</h2>
        {stale ? (
          <p className="text-sm font-medium">Sem dados recentes da API: nenhum estado pode ser confirmado.</p>
        ) : (
          <ProblemsList problems={off} />
        )}
      </div>
    </section>
  )
}

/** Failed audited operations of the window, without who did them. */
function RecentFailures({ status: s }: { status: PlatformStatus }) {
  const a = s.audit_failures
  const by = s.notifications.by_status
  return (
    <section aria-labelledby="platform-failures" className="panel flex min-w-0 flex-col gap-3 rounded-xl p-4">
      <h2 id="platform-failures" className="text-md font-semibold">
        Falhas recentes ({a.window_hours} h)
      </h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <dt className="meta-label">Operações com falha</dt>
          <dd className="num text-metric leading-none font-semibold">{a.known ? formatNumber(a.total) : '—'}</dd>
        </div>
        <div>
          <dt className="meta-label">Entregas sem sucesso</dt>
          <dd className="num text-metric leading-none font-semibold">
            {by ? formatNumber((by.failed ?? 0) + (by.exhausted ?? 0)) : '—'}
          </dd>
        </div>
      </dl>
      {a.known && a.operations.length > 0 && (
        <ul className="space-y-1 border-t pt-3 text-sm" aria-label="Operações com mais falhas">
          {a.operations.map((o) => (
            <li key={o.operation} className="flex min-w-0 items-baseline justify-between gap-3">
              <span className="min-w-0 [overflow-wrap:anywhere]">{auditOperationLabel(o.operation)}</span>
              <span className="num shrink-0 text-muted-foreground">
                {formatNumber(o.count)}× (última {formatRelative(o.last_at)})
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * The health of the monitoring platform itself (API, database, collectors,
 * notifications, retention, sign-in): the secondary view of the Central.
 * When the API stops answering, every state shows unknown instead of the last one.
 */
export function PlatformHealthView({ q, now }: { q: UseQueryResult<PlatformStatus>; now: number }) {
  const data = q.data
  const stale = data !== undefined && (q.isError || now - q.dataUpdatedAt > STALE_MS)
  const headline = data ? shown({ state: data.state, reasons: [] }, stale).state : null
  return (
    <>
      {/* One short announcement when the platform's state changes, not on every refresh. */}
      <p role="status" className="sr-only">
        {headline && `Estado da plataforma: ${platformStateLabel[headline]}`}
      </p>
      {stale && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning/10 px-4 py-3 text-sm font-medium">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-status-warning" />
          <span>
            A API não responde desde {formatClock(new Date(q.dataUpdatedAt).toISOString())}. Os estados abaixo ficam
            indeterminados até a próxima resposta.
          </span>
        </div>
      )}

      {q.isPending ? (
        <LoadingState rows={6} label="Carregando o estado da plataforma…" />
      ) : !data ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} title="Não foi possível carregar o estado da plataforma" />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <PlatformHeadline status={data} stale={stale} />
            <FleetPanel fleet={data.fleet} verdict={shown(data.fleet, stale)} now={now} />
          </div>
          <ComponentsGrid status={data} stale={stale} now={now} />
          <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <TrafficPanel requests={data.requests} verdict={shown(data.requests, stale)} />
            <RecentFailures status={data} />
          </div>
          <ProcessingTable status={data} now={now} />
          <CoverageNote />
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <PlatformStateMark state="unknown" className="text-xs" /> significa que o estado não pôde ser determinado com
            dados reais; nunca é tratado como normal.
          </p>
        </>
      )}
    </>
  )
}
