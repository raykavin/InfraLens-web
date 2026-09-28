import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { CredentialStatus } from '@/api/types'
import { useSearchState } from '@/hooks/useSearchState'
import { PAGE_SIZE } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { useCan } from '@/features/auth/hooks'
import { CredentialStatusLabel } from './CredentialStatusLabel'
import { GenerateDialog } from './GenerateDialog'
import { ImportDialog } from './ImportDialog'
import { useCredentials } from './hooks'

const ALL = 'all'
const defaults = { query: '', status: ALL }

export function CredentialsPage() {
  const { values: v, page, set } = useSearchState(defaults)
  const q = useCredentials({
    query: v.query || undefined,
    status: v.status === ALL ? undefined : (v.status as CredentialStatus),
    page: { page, per_page: PAGE_SIZE },
  })
  const can = useCan()
  const actions = can('credentials:write') && (
    <>
      <GenerateDialog />
      <ImportDialog />
    </>
  )

  return (
    <>
      <PageHeader
        eyebrow="Acesso SSH"
        title="Credenciais SSH"
        description="Pares de chaves usados no monitoramento. Uma credencial pode ser exclusiva de um servidor ou compartilhada entre vários."
        actions={actions || undefined}
      />
      <section aria-label="Credenciais" className="panel space-y-4 rounded-xl p-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput label="Buscar por nome ou impressão digital" value={v.query} onChange={(query) => set({ query })} />
        <Select value={v.status} onValueChange={(status) => set({ status })}>
          <SelectTrigger aria-label="Situação" className="w-full sm:w-auto sm:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas</SelectItem>
            <SelectItem value="active">Ativas</SelectItem>
            <SelectItem value="disabled">Desativadas</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        v.query || v.status !== ALL ? (
          <EmptyState title="Nenhuma credencial encontrada" description="Ajuste a busca ou os filtros." />
        ) : (
          <EmptyState
            title="Nenhuma credencial cadastrada"
            description="Gere um par de chaves Ed25519 ou importe uma chave existente."
            action={actions && <div className="flex gap-2">{actions}</div>}
          />
        )
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border" aria-busy={q.isFetching}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Algoritmo</TableHead>
                  <TableHead>Impressão digital</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Servidores</TableHead>
                  <TableHead>Criada em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.data.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link to={`/credentials/${c.id}`} className="block max-w-56 truncate font-medium underline-offset-4 hover:underline" title={c.name}>
                        {c.name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{c.origin === 'generated' ? 'Gerada' : 'Importada'}</div>
                    </TableCell>
                    <TableCell>{c.algorithm}</TableCell>
                    <TableCell>
                      <code className="font-mono text-xs break-all">{c.fingerprint}</code>
                    </TableCell>
                    <TableCell>
                      <CredentialStatusLabel status={c.status} />
                    </TableCell>
                    <TableCell className="num text-right">{c.server_count ?? '—'}</TableCell>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(c.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination page={page} totalPages={q.data.total_pages} total={q.data.total} onPage={(p) => set({ page: String(p) })} />
        </>
      )}
      </section>
    </>
  )
}
