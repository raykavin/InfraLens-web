import { Link } from 'react-router'
import { CircleAlert } from 'lucide-react'
import { ErrorState } from '@/components/ErrorState'
import { OverflowList } from '@/components/OverflowList'
import { SectionHead } from '@/components/SectionHead'
import { SeverityBadge } from '@/components/SeverityBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { useAlerts } from '@/features/alerts/hooks'
import { useIncidents } from '@/features/incidents/hooks'
import { alertHref, alertScope, alertSeconds, alertValue } from '@/lib/alerts'
import { formatDuration } from '@/lib/format'
import { alertKindLabel, errorCategoryLabel } from '@/lib/labels'
import type { WidgetHeight } from './dashboardLayout'

const ROWS = 12
const listHeight: Record<WidgetHeight, string> = { sm: 'max-h-64', md: 'max-h-96', lg: 'max-h-[36rem]' }

/** Open incidents, then open alerts by severity and longest duration, each linking to where to investigate. */
export function AttentionWidget({ height }: { height: WidgetHeight }) {
  const alerts = useAlerts({ status: 'open', page: { page: 1, per_page: ROWS } })
  const incidents = useIncidents({ status: 'open', page: { page: 1, per_page: ROWS } })
  const loading = alerts.isPending || incidents.isPending
  const error = alerts.error ?? incidents.error
  const total = (alerts.data?.total ?? 0) + (incidents.data?.total ?? 0)

  return (
    <section aria-labelledby="attention-title" className="panel flex h-full min-w-0 flex-col gap-3 rounded-xl p-5">
      <SectionHead
        id="attention-title"
        eyebrow="Monitoramento"
        title="Precisa de atenção"
        tag={total > 0 ? total : undefined}
        subtitle="Incidentes abertos, depois alertas por severidade e maior duração."
        aside={
          <Link to="/alerts" className="text-xs font-semibold text-info-text underline-offset-4 hover:underline">
            Todos os alertas
          </Link>
        }
      />
      {loading ? (
        <div className="space-y-2" role="status" aria-busy="true" aria-label="Carregando alertas">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void alerts.refetch()
            void incidents.refetch()
          }}
        />
      ) : total === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhum alerta ou incidente aberto.</p>
      ) : (
        <OverflowList className={`-mx-1 divide-y px-1 text-sm ${listHeight[height]}`}>
          {incidents.data?.data.map((i) => (
            <li key={`i${i.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 py-2">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <CircleAlert aria-hidden className="size-4 text-status-critical" /> Incidente
              </span>
              <div className="min-w-0">
                <Link to={`/servers/${i.server_id}?tab=incidents`} className="block truncate font-semibold underline-offset-4 hover:underline">
                  {i.server?.name ?? `#${i.server_id}`}
                </Link>
                <p className="truncate text-xs text-muted-foreground">Host · {errorCategoryLabel(i.cause)}</p>
              </div>
              <span className="num text-xs text-muted-foreground">há {formatDuration(i.duration_seconds)}</span>
            </li>
          ))}
          {alerts.data?.data.map((a) => (
            <li key={`a${a.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 py-2">
              <SeverityBadge severity={a.severity} className="text-sm" />
              <div className="min-w-0">
                <Link to={alertHref(a)} className="block truncate font-semibold underline-offset-4 hover:underline">
                  {a.server?.name ?? `#${a.server_id}`}
                  <span className="font-normal text-muted-foreground"> · {alertKindLabel(a.kind)}</span>
                </Link>
                <p className="truncate text-xs text-muted-foreground" title={a.resource}>
                  {alertScope(a) === 'container' ? 'Container' : 'Host'}
                  {a.resource && ` ${a.resource}`} · <span className="num">{alertValue(a)}</span>
                </p>
              </div>
              <span className="num text-xs text-muted-foreground">há {formatDuration(alertSeconds(a))}</span>
            </li>
          ))}
        </OverflowList>
      )}
    </section>
  )
}
