import { Link } from 'react-router'
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Clock, Pin, BellOff, HeartOff, LayoutGrid, Table2 } from 'lucide-react'
import type { Container, ContainerTrendPoint } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Sparkline } from '@/components/Sparkline'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSearchState } from '@/hooks/useSearchState'
import { PAGE_SIZE } from '@/lib/constants'
import { formatDateTime, formatRelative } from '@/lib/format'
import { containerStateLabel, containerStates, healthLabel } from '@/lib/labels'
import type { ContainerSort } from './api'
import { ContainerStateBadge, CpuValue, HealthBadge, MemoryValue } from './ContainerBadges'
import { containerGroupings, useContainerGrouping, useContainers, useContainerTrends, useContainerView } from './hooks'

const ALL = 'all'
const defaults = { query: '', state: ALL, health: ALL, sort: 'name', order: 'asc', problems: '', removed: '' }

const sorts: { value: ContainerSort; label: string }[] = [
  { value: 'name', label: 'Nome' },
  { value: 'server', label: 'Servidor' },
  { value: 'state', label: 'Estado' },
  { value: 'cpu', label: 'CPU' },
  { value: 'memory', label: 'Memória' },
  { value: 'restarts', label: 'Reinícios' },
  { value: 'last_seen', label: 'Visto por último' },
]

type Grouping = (typeof containerGroupings)[number]

/** Groups one page of containers, keeping the API order inside each group. */
function group(list: Container[], by: Grouping): { key: string; title: string; items: Container[] }[] {
  if (by === 'none') return [{ key: 'all', title: '', items: list }]
  const out = new Map<string, { key: string; title: string; items: Container[] }>()
  for (const c of list) {
    const key = by === 'server' ? `s${c.server_id}` : `${c.server_id}/${c.compose_project}`
    const server = c.server?.name ?? `#${c.server_id}`
    const title = by === 'server' ? server : c.compose_project ? `${c.compose_project} · ${server}` : `Sem projeto Compose · ${server}`
    if (!out.has(key)) out.set(key, { key, title, items: [] })
    out.get(key)?.items.push(c)
  }
  return [...out.values()]
}

/** CPU (per CPU, no fixed top) and memory (bytes) on separate scales: never one axis for both. */
function Trend({ c, points }: { c: Container; points?: ContainerTrendPoint[] }) {
  if (!points) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <div className="grid w-full max-w-48 grid-cols-2 gap-2">
      <Sparkline className="h-6 w-full" label={`CPU de ${c.name} na última hora`} series={[{ label: 'CPU', color: 'var(--series-1)', values: points.map((p) => p.cpu) }]} />
      <Sparkline className="h-6 w-full" label={`Memória de ${c.name} na última hora`} series={[{ label: 'Memória', color: 'var(--series-2)', values: points.map((p) => p.mem) }]} />
    </div>
  )
}

function Flags({ c }: { c: Container }) {
  return (
    <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
      {c.expect_running && (
        <span className="inline-flex items-center gap-1">
          <Pin aria-hidden className="size-3" /> Deve ficar em execução
        </span>
      )}
      {c.ignore_alerts && (
        <span className="inline-flex items-center gap-1">
          <BellOff aria-hidden className="size-3" /> Alertas ignorados
        </span>
      )}
      {!c.ignore_alerts && c.unhealthy_alerts === false && (
        <span className="inline-flex items-center gap-1">
          <HeartOff aria-hidden className="size-3" /> Sem alerta de health check
        </span>
      )}
      {c.stale && (
        <span className="inline-flex items-center gap-1" title={`Última amostra ${formatDateTime(c.last_sample_at)}`}>
          <Clock aria-hidden className="size-3" /> Dados desatualizados
        </span>
      )}
    </div>
  )
}

function ContainerCard({ c, points, grouped }: { c: Container; points?: ContainerTrendPoint[]; grouped: boolean }) {
  // Under a group heading (h2) cards are h3; ungrouped they follow the page h1 directly.
  const H = grouped ? 'h3' : 'h2'
  return (
    <article aria-labelledby={`ct-${c.id}`} className="panel relative flex w-full min-w-0 flex-col gap-2 rounded-xl p-4 transition-shadow hover:shadow-pop">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <H id={`ct-${c.id}`} className="truncate font-medium" title={c.name}>
            <Link to={`/containers/${c.id}`} className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {c.name}
            </Link>
          </H>
          <p className="truncate text-xs text-muted-foreground" title={c.image}>
            {c.image}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <ContainerStateBadge c={c} className="text-xs" />
          <HealthBadge health={c.health} showNone />
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div className="min-w-0">
          <dt className="text-muted-foreground">CPU</dt>
          <dd>
            <CpuValue c={c} />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">Memória</dt>
          <dd>
            <MemoryValue c={c} />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">Reinícios</dt>
          <dd className="tabular-nums">{c.restart_count}</dd>
        </div>
      </dl>
      <Trend c={c} points={points} />
      <Flags c={c} />
      <p className="mt-auto border-t pt-2 text-xs text-muted-foreground">
        {c.server?.name ?? `#${c.server_id}`} · {c.removed_at ? 'removido' : 'visto'} {formatRelative(c.removed_at ?? c.last_seen_at)}
      </p>
    </article>
  )
}

/** Containers of every server with search, filters, sort and URL-backed pagination. */
export function ContainerList() {
  const { values: v, page, set } = useSearchState(defaults)
  const [view, setView] = useContainerView()
  const [grouping, setGrouping] = useContainerGrouping()
  const q = useContainers({
    query: v.query || undefined,
    states: v.state === ALL ? undefined : [v.state],
    health: v.health === ALL ? undefined : v.health,
    problems_only: v.problems === '1' || undefined,
    include_removed: v.removed === '1' || undefined,
    sort: v.sort as ContainerSort,
    order: v.order === 'desc' ? 'desc' : 'asc',
    page: { page, per_page: PAGE_SIZE },
  })
  const trends = useContainerTrends(q.data?.data.map((c) => c.id) ?? [])
  // shortcut: groups only the current page (API order); grouping across pages would need a server-side group sort.
  const groups = q.data ? group(q.data.data, grouping) : []
  const filtered = v.query !== '' || v.state !== ALL || v.health !== ALL || v.problems === '1'

  return (
    <section aria-label="Containers" className="space-y-4">
      <div className="panel flex flex-col gap-3 rounded-xl p-4 lg:flex-row lg:flex-wrap lg:items-center">
        <SearchInput label="Buscar por nome, imagem, projeto ou servidor" value={v.query} onChange={(query) => set({ query })} />
        <Select value={v.state} onValueChange={(state) => set({ state })}>
          <SelectTrigger aria-label="Filtrar por estado" className="w-full sm:w-auto sm:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os estados</SelectItem>
            {containerStates.map((s) => (
              <SelectItem key={s} value={s}>
                {containerStateLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={v.health} onValueChange={(health) => set({ health })}>
          <SelectTrigger aria-label="Filtrar por saúde" className="w-full sm:w-auto sm:min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Qualquer saúde</SelectItem>
            {['healthy', 'unhealthy', 'starting', 'none'].map((h) => (
              <SelectItem key={h} value={h}>
                {healthLabel(h)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1">
          <Select value={v.sort} onValueChange={(sort) => set({ sort })}>
            <SelectTrigger aria-label="Ordenar por" className="w-full sm:w-auto sm:min-w-40">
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
          <Button
            variant="outline"
            size="icon"
            aria-label={v.order === 'desc' ? 'Ordem decrescente; mudar para crescente' : 'Ordem crescente; mudar para decrescente'}
            onClick={() => set({ order: v.order === 'desc' ? 'asc' : 'desc' })}
          >
            {v.order === 'desc' ? <ArrowDownWideNarrow aria-hidden /> : <ArrowUpNarrowWide aria-hidden />}
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="ct-problems" checked={v.problems === '1'} onCheckedChange={(c) => set({ problems: c === true ? '1' : '' })} />
          <Label htmlFor="ct-problems">Somente com problemas</Label>
        </div>
        <SegmentedControl
          label="Agrupar"
          value={grouping}
          onChange={setGrouping}
          options={[
            { value: 'none', label: 'Sem grupos' },
            { value: 'server', label: 'Servidor' },
            { value: 'project', label: 'Compose' },
          ]}
        />
        <SegmentedControl
          label="Visualização"
          value={view}
          onChange={setView}
          iconOnly
          options={[
            { value: 'table', label: 'Tabela', icon: Table2 },
            { value: 'grid', label: 'Grade', icon: LayoutGrid },
          ]}
        />
        <div className="flex items-center gap-2">
          <Checkbox id="ct-removed" checked={v.removed === '1'} onCheckedChange={(c) => set({ removed: c === true ? '1' : '' })} />
          <Label htmlFor="ct-removed">Incluir removidos</Label>
        </div>
      </div>

      {q.isPending ? (
        <LoadingState rows={6} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.total === 0 ? (
        filtered ? (
          <EmptyState title="Nenhum container encontrado" description="Ajuste a busca ou os filtros." />
        ) : (
          <EmptyState
            title="Nenhum container monitorado"
            description="Ative o monitoramento Docker na aba Docker de um servidor. O inventário aparece após a primeira coleta."
          />
        )
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.key} aria-label={g.title || 'Containers'} className="space-y-2">
              {g.title && (
                <h2 className="text-sm font-semibold">
                  {g.title} <span className="font-normal text-muted-foreground tabular-nums">{g.items.length}</span>
                </h2>
              )}
              {view === 'grid' ? (
                <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(16rem,1fr))]">
                  {g.items.map((c) => (
                    <li key={c.id} className="flex">
                      <ContainerCard c={c} points={trends.data?.series[c.id]} grouped={!!g.title} />
                    </li>
                  ))}
                </ul>
              ) : (
              <div className="panel overflow-x-auto rounded-xl" aria-busy={q.isFetching}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Container</TableHead>
                      <TableHead>Servidor</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">CPU</TableHead>
                      <TableHead className="text-right">Memória</TableHead>
                      <TableHead className="text-right">Reinícios</TableHead>
                      <TableHead>Tendência (1 h): CPU · memória</TableHead>
                      <TableHead>Visto por último</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {g.items.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="max-w-72">
                          <Link to={`/containers/${c.id}`} className="block truncate font-medium underline-offset-4 hover:underline focus-visible:underline" title={c.name}>
                            {c.name}
                          </Link>
                          <div className="truncate text-xs text-muted-foreground" title={c.image}>
                            {c.image}
                          </div>
                          {c.compose_project && (
                            <div className="truncate text-xs text-muted-foreground" title={`${c.compose_project} / ${c.compose_service}`}>
                              {c.compose_project} / {c.compose_service}
                            </div>
                          )}
                          <Flags c={c} />
                        </TableCell>
                        <TableCell>
                          {c.server ? (
                            <Link className="underline-offset-4 hover:underline" to={`/servers/${c.server.id}`}>
                              {c.server.name}
                            </Link>
                          ) : (
                            `#${c.server_id}`
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <ContainerStateBadge c={c} />
                            <HealthBadge health={c.health} showNone />
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <CpuValue c={c} />
                        </TableCell>
                        <TableCell className="text-right">
                          <MemoryValue c={c} />
                        </TableCell>
                        <TableCell className="num text-right">{c.restart_count}</TableCell>
                        <TableCell className="min-w-36">
                          <Trend c={c} points={trends.data?.series[c.id]} />
                        </TableCell>
                        <TableCell className="text-sm whitespace-nowrap">{formatRelative(c.removed_at ?? c.last_seen_at)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              )}
            </section>
          ))}
          <Pagination page={page} totalPages={q.data.total_pages} total={q.data.total} onPage={(p) => set({ page: String(p) })} />
        </>
      )}
    </section>
  )
}
