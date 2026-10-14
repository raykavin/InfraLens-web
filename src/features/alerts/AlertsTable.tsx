import { useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { Pagination } from '@/components/Pagination'
import { SeverityBadge } from '@/components/SeverityBadge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PAGE_SIZE } from '@/lib/constants'
import { alertHref, alertScope, alertSeconds, alertValue } from '@/lib/alerts'
import { formatDateTime, formatDuration } from '@/lib/format'
import { alertKindLabel, alertKinds, resolutionLabel } from '@/lib/labels'
import { AlertDetailDialog } from './AlertDetailDialog'
import { useAlerts } from './hooks'

const ALL = 'all'

/** Alert list with filters; scoped to one server (serverId) or one container identity (resource). */
export function AlertsTable({ serverId, resource, initialSeverity }: { serverId?: number; resource?: string; initialSeverity?: string }) {
  const [status, setStatus] = useState('open')
  const [severity, setSeverity] = useState(initialSeverity === 'critical' || initialSeverity === 'warning' ? initialSeverity : ALL)
  const [kind, setKind] = useState(ALL)
  const [page, setPage] = useState(1)
  const q = useAlerts({
    server_id: serverId,
    resource,
    status: status === ALL ? undefined : status,
    severity: severity === ALL ? undefined : severity,
    kind: kind === ALL ? undefined : kind,
    page: { page, per_page: PAGE_SIZE },
  })
  const filter = (fn: (v: string) => void) => (v: string) => {
    fn(v)
    setPage(1)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Select value={status} onValueChange={filter(setStatus)}>
          <SelectTrigger aria-label="Situação" className="w-full sm:w-auto sm:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Abertos</SelectItem>
            <SelectItem value="resolved">Resolvidos</SelectItem>
            <SelectItem value={ALL}>Todos</SelectItem>
          </SelectContent>
        </Select>
        <Select value={severity} onValueChange={filter(setSeverity)}>
          <SelectTrigger aria-label="Severidade" className="w-full sm:w-auto sm:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas as severidades</SelectItem>
            <SelectItem value="critical">Crítico</SelectItem>
            <SelectItem value="warning">Alerta</SelectItem>
          </SelectContent>
        </Select>
        <Select value={kind} onValueChange={filter(setKind)}>
          <SelectTrigger aria-label="Tipo" className="w-full sm:w-auto sm:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os tipos</SelectItem>
            {alertKinds.map((k) => (
              <SelectItem key={k} value={k}>
                {alertKindLabel(k)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        <EmptyState
          title={status === 'open' ? 'Nenhum alerta aberto' : 'Nenhum alerta encontrado'}
          description={status === 'open' ? 'Todos os limites estão sendo respeitados.' : 'Ajuste os filtros.'}
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border" aria-busy={q.isFetching}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Severidade</TableHead>
                  <TableHead>Tipo</TableHead>
                  {!serverId && <TableHead>Servidor</TableHead>}
                  <TableHead>Escopo</TableHead>
                  <TableHead className="text-right">Valor / limite</TableHead>
                  <TableHead>Aberto em</TableHead>
                  <TableHead className="text-right">Duração</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.data.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <SeverityBadge severity={a.severity} />
                    </TableCell>
                    <TableCell>
                      {alertKindLabel(a.kind)}
                      {a.resource && (
                        <div className="max-w-56 truncate text-xs text-muted-foreground" title={a.resource}>
                          {a.resource}
                        </div>
                      )}
                    </TableCell>
                    {!serverId && (
                      <TableCell>
                        {a.server ? (
                          <Link className="underline-offset-4 hover:underline" to={`/servers/${a.server.id}`}>
                            {a.server.name}
                          </Link>
                        ) : (
                          `#${a.server_id}`
                        )}
                      </TableCell>
                    )}
                    <TableCell className="text-sm">{alertScope(a) === 'container' ? 'Container' : 'Host'}</TableCell>
                    <TableCell className="num text-right whitespace-nowrap">{alertValue(a)}</TableCell>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(a.opened_at)}</TableCell>
                    <TableCell className="num text-right whitespace-nowrap">{formatDuration(alertSeconds(a))}</TableCell>
                    <TableCell>
                      {a.status === 'open' ? 'Aberto' : `Resolvido (${resolutionLabel(a.resolution).toLowerCase()})`}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Button variant="ghost" size="sm" asChild>
                        <Link to={alertHref(a)}>
                          Investigar<span className="sr-only"> o alerta de {alertKindLabel(a.kind)}</span>
                        </Link>
                      </Button>
                      <AlertDetailDialog
                        id={a.id}
                        kind={a.kind}
                        resource={a.resource}
                        trigger={
                          <Button variant="ghost" size="sm">
                            Detalhes<span className="sr-only"> do alerta de {alertKindLabel(a.kind)}</span>
                          </Button>
                        }
                      />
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
