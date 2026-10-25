import { Link } from 'react-router'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { ErrorState } from '@/components/ErrorState'
import { OverflowList } from '@/components/OverflowList'
import { SectionHead } from '@/components/SectionHead'
import { Skeleton } from '@/components/ui/skeleton'
import { useIncidents } from '@/features/incidents/hooks'
import { formatDateTime, formatDuration, formatRelative } from '@/lib/format'
import { errorCategoryLabel } from '@/lib/labels'
import type { WidgetHeight } from './dashboardLayout'

const listHeight: Record<WidgetHeight, string> = { sm: 'max-h-64', md: 'max-h-96', lg: 'max-h-[36rem]' }

/** Most recent availability incidents, open and closed, with server, cause and duration. */
export function IncidentsWidget({ height }: { height: WidgetHeight }) {
  const q = useIncidents({ page: { page: 1, per_page: 10 } })
  return (
    <section aria-labelledby="incidents-title" className="panel flex h-full min-w-0 flex-col gap-3 rounded-xl p-5">
      <SectionHead
        id="incidents-title"
        eyebrow="Disponibilidade"
        title="Incidentes recentes"
        subtitle="Mais recentes primeiro, abertos e encerrados."
        aside={
          <Link to="/incidents" className="text-xs font-semibold text-info-text underline-offset-4 hover:underline">
            Todos
          </Link>
        }
      />
      {q.isPending ? (
        <div className="space-y-2" role="status" aria-busy="true" aria-label="Carregando incidentes">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhum incidente registrado.</p>
      ) : (
        <OverflowList className={`-mx-1 divide-y px-1 text-sm ${listHeight[height]}`}>
          {q.data.data.map((i) => (
            <li key={i.id} className="flex items-start gap-2.5 py-2">
              {i.status === 'open' ? (
                <CircleAlert aria-label="Em aberto" className="mt-0.5 size-4 shrink-0 text-status-critical" />
              ) : (
                <CircleCheck aria-label="Encerrado" className="mt-0.5 size-4 shrink-0 text-status-good" />
              )}
              <div className="min-w-0 flex-1">
                <Link to={`/servers/${i.server_id}?tab=incidents`} className="block truncate font-semibold underline-offset-4 hover:underline">
                  {i.server?.name ?? `#${i.server_id}`}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {i.status === 'open' ? 'Em aberto' : 'Encerrado'} · {errorCategoryLabel(i.cause)}
                </p>
              </div>
              <div className="shrink-0 text-right text-xs">
                <p className="num font-semibold">{formatDuration(i.duration_seconds)}</p>
                <p className="text-muted-foreground" title={formatDateTime(i.first_failure_at)}>
                  {formatRelative(i.first_failure_at)}
                </p>
              </div>
            </li>
          ))}
        </OverflowList>
      )}
    </section>
  )
}
