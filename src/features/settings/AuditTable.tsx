import { CircleCheck, CircleX } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PAGE_SIZE } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { auditOperationLabel } from '@/lib/labels'
import { useAudit } from './hooks'

export function AuditTable() {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const q = useAudit({ query, page: { page, per_page: PAGE_SIZE } })
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Operações administrativas com usuário, data, alvo e resultado. Eventos anteriores ao login por SSO não têm usuário.
      </p>
      <SearchInput
        label="Buscar por operação, alvo ou usuário"
        value={query}
        onChange={(v) => {
          setQuery(v)
          setPage(1)
        }}
      />
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        <EmptyState title="Nenhum evento de auditoria" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border" aria-busy={q.isFetching}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quando</TableHead>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Operação</TableHead>
                  <TableHead>Alvo</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead>Detalhe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.data.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(e.occurred_at)}</TableCell>
                    <TableCell className="max-w-48 truncate" title={e.actor || undefined}>
                      {e.actor || '—'}
                    </TableCell>
                    <TableCell>{auditOperationLabel(e.operation)}</TableCell>
                    <TableCell>
                      <div className="max-w-56 truncate" title={e.target_label || undefined}>
                        {e.target_label || `${e.target_type} #${e.target_id ?? ''}`}
                      </div>
                    </TableCell>
                    <TableCell>
                      {e.result === 'success' ? (
                        <span className="inline-flex items-center gap-1.5">
                          <CircleCheck aria-hidden className="size-4 text-status-good" /> Sucesso
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <CircleX aria-hidden className="size-4 text-status-critical" /> Falha
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-80 truncate text-sm" title={e.detail}>
                      {e.detail || '—'}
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
