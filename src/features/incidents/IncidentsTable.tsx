import { useState } from 'react'
import { Link } from 'react-router'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { Pagination } from '@/components/Pagination'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { periodQuery } from '@/hooks/usePeriod'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PAGE_SIZE } from '@/lib/constants'
import { formatDateTime, formatDuration } from '@/lib/format'
import { errorCategoryLabel, resolutionLabel } from '@/lib/labels'
import { useIncidents } from './hooks'

const ALL = 'all'

/** Incident timeline; scoped to one server when serverId is set. */
export function IncidentsTable({ serverId }: { serverId?: number }) {
  const [status, setStatus] = useState(ALL)
  const [page, setPage] = useState(1)
  const q = useIncidents({
    server_id: serverId,
    status: status === ALL ? undefined : status,
    page: { page, per_page: PAGE_SIZE },
  })

  return (
    <div className="space-y-4">
      <Select
        value={status}
        onValueChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
      >
        <SelectTrigger aria-label="Situação" className="w-full sm:w-auto sm:min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Todos</SelectItem>
          <SelectItem value="open">Em aberto</SelectItem>
          <SelectItem value="resolved">Encerrados</SelectItem>
        </SelectContent>
      </Select>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        <EmptyState title="Nenhum incidente" description="Nenhuma indisponibilidade confirmada no período registrado." />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border" aria-busy={q.isFetching}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Situação</TableHead>
                  {!serverId && <TableHead>Servidor</TableHead>}
                  <TableHead>Causa</TableHead>
                  <TableHead>Primeira falha</TableHead>
                  <TableHead>Confirmado</TableHead>
                  <TableHead>Encerrado</TableHead>
                  <TableHead className="text-right">Duração</TableHead>
                  <TableHead className="text-right">Falhas</TableHead>
                  <TableHead>
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.data.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>
                      {i.status === 'open' ? (
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <CircleAlert aria-hidden className="size-4 text-status-critical" /> Em aberto
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <CircleCheck aria-hidden className="size-4 text-status-good" /> Encerrado
                        </span>
                      )}
                    </TableCell>
                    {!serverId && (
                      <TableCell>
                        {i.server ? (
                          <Link className="underline-offset-4 hover:underline" to={`/servers/${i.server.id}`}>
                            {i.server.name}
                          </Link>
                        ) : (
                          `#${i.server_id}`
                        )}
                      </TableCell>
                    )}
                    <TableCell>
                      {errorCategoryLabel(i.cause)}
                      {i.cause_message && <div className="max-w-64 truncate text-xs text-muted-foreground" title={i.cause_message}>{i.cause_message}</div>}
                    </TableCell>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(i.first_failure_at)}</TableCell>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(i.confirmed_at)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {i.ended_at ? formatDateTime(i.ended_at) : '—'}
                      {i.resolution && <div className="text-xs text-muted-foreground">{resolutionLabel(i.resolution)}</div>}
                    </TableCell>
                    <TableCell className="num text-right">{formatDuration(i.duration_seconds)}</TableCell>
                    <TableCell className="num text-right">{i.failure_count}</TableCell>
                    <TableCell>
                      <Link
                        className="text-sm whitespace-nowrap underline-offset-4 hover:underline"
                        to={`/servers/${i.server_id}?tab=metrics&${periodQuery(
                          new Date(Date.parse(i.first_failure_at) - 30 * 60_000),
                          i.ended_at ? new Date(Math.min(Date.now(), Date.parse(i.ended_at) + 30 * 60_000)) : new Date(),
                        )}`}
                      >
                        Ver métricas<span className="sr-only"> do período do incidente #{i.id}</span>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination page={page} totalPages={q.data.total_pages} total={q.data.total} onPage={setPage} />
        </>
      )}
    </div>
  )
}
