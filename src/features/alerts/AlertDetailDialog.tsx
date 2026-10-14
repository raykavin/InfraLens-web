import type { ReactNode } from 'react'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { SeverityBadge } from '@/components/SeverityBadge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatNumber } from '@/lib/format'
import { alertEventLabel, alertKindLabel, resolutionLabel } from '@/lib/labels'
import { useAlert } from './hooks'

function Detail({ id }: { id: number }) {
  const q = useAlert(id)
  if (q.isPending) return <LoadingState rows={3} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  const { alert: a, events } = q.data
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Servidor</dt>
          <dd>{a.server?.name ?? `#${a.server_id}`}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Severidade atual</dt>
          <dd>
            <SeverityBadge severity={a.severity} />
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Aberto em</dt>
          <dd>{formatDateTime(a.opened_at)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{a.status === 'open' ? 'Última ocorrência' : 'Resolvido em'}</dt>
          <dd>{formatDateTime(a.status === 'open' ? a.last_seen_at : a.resolved_at)}</dd>
        </div>
        {a.status === 'resolved' && (
          <div>
            <dt className="text-muted-foreground">Resolução</dt>
            <dd>{resolutionLabel(a.resolution)}</dd>
          </div>
        )}
      </dl>
      {a.message && <p className="text-sm">{a.message}</p>}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <caption className="sr-only">Histórico do alerta</caption>
          <TableHeader>
            <TableRow>
              <TableHead>Quando</TableHead>
              <TableHead>Evento</TableHead>
              <TableHead>Severidade</TableHead>
              <TableHead className="text-right">Valor / limite</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((e, i) => (
              <TableRow key={i}>
                <TableCell className="num whitespace-nowrap">{formatDateTime(e.occurred_at)}</TableCell>
                <TableCell>{alertEventLabel(e.event)}</TableCell>
                <TableCell>
                  <SeverityBadge severity={e.severity} />
                </TableCell>
                <TableCell className="num text-right">
                  {formatNumber(e.value)} / {formatNumber(e.threshold)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

/** The title, from the list row when it has one, else from the alert (a deep link). */
function Title({ id, kind, resource }: { id: number; kind?: string; resource?: string }) {
  const q = useAlert(kind === undefined ? id : undefined)
  const k = kind ?? q.data?.alert.kind
  const r = resource ?? q.data?.alert.resource ?? ''
  return <DialogTitle>{k ? `Alerta de ${alertKindLabel(k)}${r ? ` (${r})` : ''}` : 'Alerta'}</DialogTitle>
}

type Props = {
  id: number
  kind?: string
  resource?: string
  /** Opens the dialog; without one, the caller controls it through open/onOpenChange. */
  trigger?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function AlertDetailDialog({ id, kind, resource, trigger, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <Title id={id} kind={kind} resource={resource} />
          <DialogDescription>Situação atual e histórico do alerta.</DialogDescription>
        </DialogHeader>
        <Detail id={id} />
      </DialogContent>
    </Dialog>
  )
}
