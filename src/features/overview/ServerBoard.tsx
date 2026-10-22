import { Link } from 'react-router'
import { Clock, LayoutGrid, Rows3, Rows2, Table2 } from 'lucide-react'
import { availabilityStates, type Availability } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { MetricBar } from '@/components/MetricBar'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { SectionHead } from '@/components/SectionHead'
import { SegmentedControl } from '@/components/SegmentedControl'
import { SeverityBadge } from '@/components/SeverityBadge'
import { StateBadge } from '@/components/StateBadge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { ServerSort } from '@/features/servers/api'
import { useServers, useServerTags } from '@/features/servers/hooks'
import { useSearchState } from '@/hooks/useSearchState'
import { useThresholds } from '@/hooks/useThresholds'
import { formatDuration, formatNumber, formatRelative } from '@/lib/format'
import { availabilityLabel } from '@/lib/labels'
import { ServerCard } from './ServerCard'
import { useServerDensity, useServerTrends, useServerView } from './hooks'

const ALL = 'all'
const PER_PAGE = 48
const defaults = { query: '', state: ALL, tag: ALL, severity: ALL, sort: 'name' }
// Name keeps every card in a stable position; utilization orders only when the user picks it.
const sorts: { value: ServerSort; label: string }[] = [
  { value: 'name', label: 'Nome (posição fixa)' },
  { value: 'cpu', label: 'Maior CPU' },
  { value: 'memory', label: 'Maior memória' },
  { value: 'disk', label: 'Disco mais ocupado' },
  { value: 'last_collection', label: 'Coleta mais antiga' },
]

/** Server grid/table of the overview: filters in the URL, view and density in the user's preferences. */
export function ServerBoard() {
  const { values: v, page, set } = useSearchState(defaults)
  const [view, setView] = useServerView()
  const [density, setDensity] = useServerDensity()
  const { host } = useThresholds()
  const tags = useServerTags()
  const sort = (sorts.some((s) => s.value === v.sort) ? v.sort : 'name') as ServerSort
  const q = useServers({
    query: v.query || undefined,
    states: v.state === ALL ? undefined : [v.state],
    tags: v.tag === ALL ? undefined : [v.tag],
    severity: v.severity === ALL ? undefined : v.severity,
    sort,
    order: sort === 'name' || sort === 'last_collection' ? 'asc' : 'desc',
    page: { page, per_page: PER_PAGE },
  })
  const trends = useServerTrends(60)
  const filtered = v.query !== '' || v.state !== ALL || v.tag !== ALL || v.severity !== ALL
  const compact = density === 'compact'

  return (
    <section aria-labelledby="board-title" className="space-y-3">
      <div className="panel space-y-3 rounded-xl p-4">
      <SectionHead
        id="board-title"
        eyebrow="Frota"
        title="Servidores"
        tag={q.data?.total}
        subtitle={q.isPlaceholderData ? 'Atualizando…' : 'Posições estáveis (por nome); ordene por uso só quando quiser.'}
        aside={
        <div className="flex gap-2">
          <SegmentedControl
            label="Visualização"
            value={view}
            onChange={setView}
            iconOnly
            options={[
              { value: 'grid', label: 'Grade', icon: LayoutGrid },
              { value: 'table', label: 'Tabela', icon: Table2 },
            ]}
          />
          <SegmentedControl
            label="Densidade"
            value={density}
            onChange={setDensity}
            iconOnly
            options={[
              { value: 'comfortable', label: 'Confortável', icon: Rows2 },
              { value: 'compact', label: 'Compacta', icon: Rows3 },
            ]}
          />
        </div>
      
        }
      />
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <SearchInput label="Buscar por nome ou host" value={v.query} onChange={(query) => set({ query })} />
        <Select value={v.state} onValueChange={(state) => set({ state })}>
          <SelectTrigger aria-label="Filtrar por disponibilidade" className="w-full md:w-auto md:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Toda disponibilidade</SelectItem>
            {availabilityStates.map((s) => (
              <SelectItem key={s} value={s}>
                {availabilityLabel[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={v.severity} onValueChange={(severity) => set({ severity })}>
          <SelectTrigger aria-label="Filtrar por severidade de alerta aberto" className="w-full md:w-auto md:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Qualquer alerta</SelectItem>
            <SelectItem value="critical">Com alerta crítico</SelectItem>
            <SelectItem value="warning">Com alerta de atenção</SelectItem>
          </SelectContent>
        </Select>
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
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => set({ query: '', state: ALL, tag: ALL, severity: ALL })}>
            Limpar filtros
          </Button>
        )}
      </div>
      </div>

      {q.isPending ? (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(17rem,1fr))]" role="status" aria-busy="true" aria-label="Carregando servidores">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-56 rounded-lg" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        filtered ? (
          <EmptyState title="Nenhum servidor encontrado" description="Ajuste a busca ou os filtros." />
        ) : (
          <EmptyState
            title="Nenhum servidor cadastrado"
            description="Cadastre servidores na página Servidores para começar a monitorá-los."
            action={
              <Button asChild>
                <Link to="/servers">Ir para Servidores</Link>
              </Button>
            }
          />
        )
      ) : (
        <>
          {view === 'grid' ? (
            <ul
              className={
                compact
                  ? 'grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))]'
                  : 'grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(17rem,1fr))]'
              }
            >
              {q.data.data.map((s) => (
                <li key={s.id} className="flex">
                  <ServerCard s={s} trend={trends.data?.series[s.id]} thresholds={host} compact={compact} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="panel overflow-x-auto rounded-xl">
              <Table className={compact ? '[&_td]:py-1' : undefined}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Servidor</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="min-w-32">CPU</TableHead>
                    <TableHead className="min-w-32">Memória</TableHead>
                    <TableHead className="min-w-40">Disco mais ocupado</TableHead>
                    <TableHead className="text-right">Carga 1 min</TableHead>
                    <TableHead className="text-right">Uptime</TableHead>
                    <TableHead>Alertas</TableHead>
                    <TableHead>Última coleta</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {q.data.data.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="max-w-56">
                        <Link to={`/servers/${s.id}`} className="block truncate font-medium underline-offset-4 hover:underline" title={s.name}>
                          {s.name}
                        </Link>
                        <div className="truncate text-xs text-muted-foreground">
                          {s.host}:{s.port}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StateBadge state={s.status.state as Availability} />
                      </TableCell>
                      <TableCell>
                        <MetricBar label="" name={`CPU de ${s.name}`} value={s.status.cpu_percent} warning={host.cpu.warning} critical={host.cpu.critical} stale={s.status.stale} />
                      </TableCell>
                      <TableCell>
                        <MetricBar
                          label=""
                          name={`Memória de ${s.name}`}
                          value={s.status.memory_percent}
                          warning={host.memory.warning}
                          critical={host.memory.critical}
                          stale={s.status.stale}
                        />
                      </TableCell>
                      <TableCell>
                        <MetricBar
                          label={s.status.disk_max_mount}
                          name={`Disco mais ocupado de ${s.name}`}
                          value={s.status.disk_max_percent}
                          warning={host.disk.warning}
                          critical={host.disk.critical}
                          stale={s.status.stale}
                        />
                      </TableCell>
                      <TableCell className="num text-right whitespace-nowrap">
                        {formatNumber(s.status.load1)}
                        {s.status.cpu_count ? <span className="text-muted-foreground"> / {s.status.cpu_count}</span> : null}
                      </TableCell>
                      <TableCell className="num text-right whitespace-nowrap">{formatDuration(s.status.uptime_seconds)}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5 text-xs">
                          {s.open_criticals > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <SeverityBadge severity="critical" className="text-xs" /> {s.open_criticals}
                            </span>
                          )}
                          {s.open_warnings > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <SeverityBadge severity="warning" className="text-xs" /> {s.open_warnings}
                            </span>
                          )}
                          {s.open_criticals + s.open_warnings === 0 && <span className="text-muted-foreground">Nenhum</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatRelative(s.status.last_collection_at)}
                        {s.status.stale && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock aria-hidden className="size-3" /> Dados desatualizados
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Pagination page={page} totalPages={q.data.total_pages} total={q.data.total} onPage={(p) => set({ page: String(p) })} />
        </>
      )}
    </section>
  )
}
