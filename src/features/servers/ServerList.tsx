import { Link } from 'react-router'
import { Archive, ArchiveRestore, Pencil, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { HostKeyStatus, ServerListItem } from '@/api/types'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSearchState } from '@/hooks/useSearchState'
import { PAGE_SIZE } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { useCan } from '@/features/auth/hooks'
import type { ServerSort } from './api'
import { ServerFormDialog } from './ServerFormDialog'
import { useServers, useServerTags, useSetArchived, useSetMonitoring } from './hooks'

const ALL = 'all'
const defaults = { query: '', tag: ALL, sort: 'name', archived: '' }
const sorts: { value: ServerSort; label: string }[] = [
  { value: 'name', label: 'Nome' },
  { value: 'created_at', label: 'Mais recentes' },
]

const hostKey: Record<HostKeyStatus, { icon: typeof ShieldCheck; label: string; color: string }> = {
  trusted: { icon: ShieldCheck, label: 'Identidade confirmada', color: 'text-status-good' },
  unknown: { icon: ShieldQuestion, label: 'Identidade não confirmada', color: 'text-status-warning' },
  mismatch: { icon: ShieldAlert, label: 'Chave do host mudou', color: 'text-status-critical' },
}

function Row({ s }: { s: ServerListItem }) {
  const can = useCan()
  const write = can('servers:write')
  const monitoring = useSetMonitoring()
  const archive = useSetArchived()
  const archived = s.archived_at !== null
  const onError = (e: unknown) => toast.error(errorMessage(e))
  const hk = hostKey[s.host_key_status]
  const HkIcon = hk.icon
  return (
    <TableRow>
      <TableCell className="max-w-64">
        <Link to={`/servers/${s.id}?tab=config`} className="block truncate font-medium underline-offset-4 hover:underline" title={s.name}>
          {s.name}
        </Link>
        <div className="truncate text-xs text-muted-foreground tabular-nums">
          {s.host}:{s.port}
        </div>
      </TableCell>
      <TableCell className="text-sm">{s.username}</TableCell>
      <TableCell className="max-w-48 truncate text-sm">
        {s.credential && can('credentials:read') ? (
          <Link to={`/credentials/${s.credential.id}`} className="underline-offset-4 hover:underline">
            {s.credential.name}
            {s.credential.status === 'disabled' && ' (desativada)'}
          </Link>
        ) : s.credential ? (
          <span>
            {s.credential.name}
            {s.credential.status === 'disabled' && ' (desativada)'}
          </span>
        ) : (
          <span className="text-muted-foreground">Nenhuma</span>
        )}
      </TableCell>
      <TableCell className="max-w-56">
        <div className="flex flex-wrap gap-1">
          {s.tags.length === 0 && <span className="text-sm text-muted-foreground">—</span>}
          {s.tags.map((t) => (
            <Badge key={t} variant="secondary" className="max-w-32 justify-start" title={t}>
              <span className="truncate">{t}</span>
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell>
        <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
          <HkIcon aria-hidden className={`size-4 ${hk.color}`} /> {hk.label}
        </span>
      </TableCell>
      <TableCell>
        {archived ? (
          <span className="text-sm text-muted-foreground" title={formatDateTime(s.archived_at)}>
            Arquivado
          </span>
        ) : (
          <Switch
            checked={s.monitoring_enabled}
            disabled={!write || monitoring.isPending}
            aria-label={`Monitoramento de ${s.name}`}
            onCheckedChange={(enabled) => monitoring.mutate({ id: s.id, enabled }, { onError })}
          />
        )}
      </TableCell>
      <TableCell className="text-right whitespace-nowrap">
        {write && (
          <>
            <ServerFormDialog
              server={s}
              trigger={
                <Button variant="ghost" size="icon" aria-label={`Editar ${s.name}`} title="Editar">
                  <Pencil aria-hidden />
                </Button>
              }
            />
            {archived ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Restaurar ${s.name}`}
                title="Restaurar"
                disabled={archive.isPending}
                onClick={() => archive.mutate({ id: s.id, archived: false }, { onError })}
              >
                <ArchiveRestore aria-hidden />
              </Button>
            ) : (
              <ConfirmDialog
                title={`Arquivar ${s.name}?`}
                description="As coletas param, incidentes e alertas abertos são encerrados e o histórico é preservado. É possível restaurar depois."
                confirmLabel="Arquivar"
                destructive
                onConfirm={() => archive.mutate({ id: s.id, archived: true }, { onError })}
                trigger={
                  <Button variant="ghost" size="icon" aria-label={`Arquivar ${s.name}`} title="Arquivar" disabled={archive.isPending}>
                    <Archive aria-hidden />
                  </Button>
                }
              />
            )}
          </>
        )}
      </TableCell>
    </TableRow>
  )
}

/** Server registry: create, edit, archive and monitoring switch. Metrics live in the overview. */
export function ServerList({ emptyAction }: { emptyAction?: React.ReactNode }) {
  const { values: v, page, set } = useSearchState(defaults)
  const tags = useServerTags()
  const archived = v.archived === '1'
  const sort = (sorts.some((s) => s.value === v.sort) ? v.sort : 'name') as ServerSort
  const q = useServers({
    query: v.query || undefined,
    tags: v.tag === ALL ? undefined : [v.tag],
    archived_only: archived || undefined,
    sort,
    order: sort === 'created_at' ? 'desc' : 'asc',
    page: { page, per_page: PAGE_SIZE },
  })
  const filtered = v.query !== '' || v.tag !== ALL

  return (
    <section aria-label="Servidores cadastrados" className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <SearchInput label="Buscar por nome, host ou descrição" value={v.query} onChange={(query) => set({ query })} />
        {(tags.data?.length ?? 0) > 0 && (
          <Select value={v.tag} onValueChange={(tag) => set({ tag })}>
            <SelectTrigger aria-label="Filtrar por tag" className="w-full md:w-auto md:max-w-60 md:min-w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas as tags</SelectItem>
              {tags.data?.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={sort} onValueChange={(s) => set({ sort: s })}>
          <SelectTrigger aria-label="Ordenar por" className="w-full md:w-auto md:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sorts.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                Ordenar: {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Checkbox id="srv-archived" checked={archived} onCheckedChange={(c) => set({ archived: c === true ? '1' : '' })} />
          <Label htmlFor="srv-archived">Somente arquivados</Label>
        </div>
      </div>

      {q.isPending ? (
        <LoadingState rows={6} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        filtered || archived ? (
          <EmptyState title="Nenhum servidor encontrado" description="Ajuste a busca ou os filtros." />
        ) : (
          <EmptyState
            title="Nenhum servidor cadastrado"
            description="Cadastre um servidor e associe uma credencial SSH para começar a monitorá-lo."
            action={emptyAction}
          />
        )
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border" aria-busy={q.isFetching}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Servidor</TableHead>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Credencial</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead>Chave do host</TableHead>
                  <TableHead>Monitoramento</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.data.map((s) => (
                  <Row key={s.id} s={s} />
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination page={page} totalPages={q.data.total_pages} total={q.data.total} onPage={(p) => set({ page: String(p) })} />
        </>
      )}
    </section>
  )
}
