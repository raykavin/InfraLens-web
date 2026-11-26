import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { deliveryStatuses, type Delivery, type DeliveryChannel, type DeliveryStatus } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSearchState } from '@/hooks/useSearchState'
import { PAGE_SIZE } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { alertKindLabel, channelLabel, deliveryStatusLabel, notificationEventLabel, sendErrorLabel } from '@/lib/labels'
import { DeliveryDetailDialog } from './DeliveryDetailDialog'
import { DeliveryStatusBadge } from './DeliveryStatusBadge'
import { useDeliveries } from './hooks'

const ALL = 'all'
const defaults = { query: '', status: ALL, channel: ALL }
const channels: DeliveryChannel[] = ['webhook', 'push']

const isStatus = (v: string): v is DeliveryStatus => (deliveryStatuses as readonly string[]).includes(v)
const isChannel = (v: string): v is DeliveryChannel => (channels as string[]).includes(v)

function Row({ d, onOpen }: { d: Delivery; onOpen: (opener: HTMLElement) => void }) {
  const subject = [d.server_name, d.kind && alertKindLabel(d.kind), d.resource].filter(Boolean).join(' · ')
  // An error answer already starts with its status ("HTTP 503"); a send without an answer has status 0.
  const reply = d.last_error ? sendErrorLabel(d.last_error) : d.last_status ? `HTTP ${d.last_status}` : ''
  const rules = d.rules.map((r) => r.name).join(', ')
  // Long values are cut here, with the full text on hover; the detail dialog shows everything.
  return (
    <TableRow>
      <TableCell className="num whitespace-nowrap">{formatDateTime(d.created_at)}</TableCell>
      <TableCell>
        <div className="max-w-48 truncate">{notificationEventLabel(d.event_type)}</div>
        {subject && (
          <div className="max-w-48 truncate text-xs text-muted-foreground" title={subject}>
            {subject}
          </div>
        )}
      </TableCell>
      <TableCell>
        <div className="max-w-48 truncate" title={d.destination}>
          {d.destination}
        </div>
        <div className="text-xs text-muted-foreground">{channelLabel[d.channel]}</div>
      </TableCell>
      <TableCell>
        <div className="max-w-36 truncate text-sm" title={rules || undefined}>
          {rules || '—'}
        </div>
      </TableCell>
      <TableCell>
        <DeliveryStatusBadge status={d.status} />
        <div className="num max-w-52 truncate text-xs text-muted-foreground" title={reply || undefined}>
          <span>
            {d.attempts} de {d.max_attempts} {d.max_attempts === 1 ? 'tentativa' : 'tentativas'}
          </span>
          {reply && (
            <>
              {' · '}
              <span>{reply}</span>
            </>
          )}
        </div>
      </TableCell>
      <TableCell className="text-right">
        <Button variant="ghost" size="sm" onClick={(e) => onOpen(e.currentTarget)}>
          Detalhes<span className="sr-only"> da entrega para {d.destination}</span>
        </Button>
      </TableCell>
    </TableRow>
  )
}

export function DeliveriesPage() {
  const { values: v, page, set } = useSearchState(defaults)
  const status = isStatus(v.status) ? v.status : undefined
  const channel = isChannel(v.channel) ? v.channel : undefined
  const q = useDeliveries({ query: v.query || undefined, status, channel, page: { page, per_page: PAGE_SIZE } })
  const [open, setOpen] = useState<number | null>(null)
  const opener = useRef<HTMLElement>(null)
  const filtered = Boolean(v.query || status || channel)

  return (
    <>
      <PageHeader
        eyebrow="Notificações"
        title="Entregas"
        description="Cada notificação enviada a um webhook ou navegador, com as tentativas e as falhas. Falhas temporárias são repetidas com espera crescente até o limite de tentativas."
      />
      <section aria-label="Entregas" className="panel space-y-4 rounded-xl p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <div className="min-w-0 sm:flex-1">
            <SearchInput label="Buscar por servidor, destino ou regra" value={v.query} onChange={(query) => set({ query })} />
          </div>
          <Select value={status ?? ALL} onValueChange={(s) => set({ status: s })}>
            <SelectTrigger aria-label="Situação" className="w-full sm:w-auto sm:min-w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas as situações</SelectItem>
              {deliveryStatuses.map((s) => (
                <SelectItem key={s} value={s}>
                  {deliveryStatusLabel[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={channel ?? ALL} onValueChange={(c) => set({ channel: c })}>
            <SelectTrigger aria-label="Canal" className="w-full sm:w-auto sm:min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos os canais</SelectItem>
              {channels.map((c) => (
                <SelectItem key={c} value={c}>
                  {channelLabel[c]}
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
          filtered ? (
            <EmptyState title="Nenhuma entrega encontrada" description="Ajuste a busca ou os filtros." />
          ) : (
            <EmptyState
              title="Nenhuma entrega ainda"
              description="As entregas aparecem aqui quando um alerta atende a uma regra ativa com destinatários."
              action={
                <Button variant="outline" asChild>
                  <Link to="/notifications/rules">Ver regras</Link>
                </Button>
              }
            />
          )
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border" aria-busy={q.isFetching}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Criada em</TableHead>
                    <TableHead>Evento</TableHead>
                    <TableHead>Destino</TableHead>
                    <TableHead>Regras</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {q.data.data.map((d) => (
                    <Row
                      key={d.id}
                      d={d}
                      onOpen={(el) => {
                        opener.current = el
                        setOpen(d.id)
                      }}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pagination page={page} totalPages={q.data.total_pages} total={q.data.total} onPage={(p) => set({ page: String(p) })} />
          </>
        )}
      </section>
      <DeliveryDetailDialog id={open} onClose={() => setOpen(null)} opener={opener} />
    </>
  )
}
