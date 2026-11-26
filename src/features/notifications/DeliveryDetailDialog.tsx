import type { ReactNode, RefObject } from 'react'
import type { DeliveryDetail } from '@/api/types'
import { CopyButton } from '@/components/CopyButton'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime } from '@/lib/format'
import { alertKindLabel, channelLabel, notificationEventLabel, sendErrorLabel, sendOutcomeLabel } from '@/lib/labels'
import { DeliveryStatusBadge } from './DeliveryStatusBadge'
import { useDelivery } from './hooks'

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="meta-label">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  )
}

function Detail({ d }: { d: DeliveryDetail }) {
  const subject = [d.server_name, d.kind && alertKindLabel(d.kind), d.resource].filter(Boolean).join(' · ')
  const payload = JSON.stringify(d.payload, null, 2)
  return (
    // min-w-0: a grid item of the dialog, so long values scroll inside instead of widening it.
    <div className="min-w-0 space-y-5">
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <Item label="Situação">
          <DeliveryStatusBadge status={d.status} />
        </Item>
        <Item label="Tentativas">
          <span className="num">
            {d.attempts} de {d.max_attempts}
          </span>
          {d.next_attempt_at && <span className="block text-xs text-muted-foreground">Próxima em {formatDateTime(d.next_attempt_at)}</span>}
        </Item>
        <Item label="Evento">
          {notificationEventLabel(d.event_type)}
          {subject && <span className="block text-xs text-muted-foreground">{subject}</span>}
        </Item>
        <Item label="Destino">
          {channelLabel[d.channel]} · {d.destination}
        </Item>
        <Item label="Regras">{d.rules.length ? d.rules.map((r) => r.name).join(', ') : '—'}</Item>
        <Item label="ID da entrega">
          <span className="flex items-center gap-2">
            <code className="min-w-0 font-mono text-xs break-all">{d.public_id}</code>
            <CopyButton value={d.public_id} label="Copiar ID" />
          </span>
        </Item>
        <Item label="Criada em">
          <span className="num">{formatDateTime(d.created_at)}</span>
        </Item>
        <Item label="Concluída em">
          <span className="num">{d.completed_at ? formatDateTime(d.completed_at) : '—'}</span>
        </Item>
      </dl>

      <section aria-labelledby="delivery-attempts" className="space-y-2">
        <h3 id="delivery-attempts" className="text-sm font-medium">
          Tentativas
        </h3>
        {d.attempt_log.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {d.status === 'suppressed'
              ? 'Não enviada: o destino atingiu o limite de envios da janela e recebeu um aviso único no lugar.'
              : 'Nenhuma tentativa ainda.'}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">Nº</TableHead>
                  <TableHead>Início</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead className="text-right">HTTP</TableHead>
                  <TableHead className="text-right">Duração</TableHead>
                  <TableHead>Detalhe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.attempt_log.map((a) => (
                  <TableRow key={a.number}>
                    <TableCell className="num text-right">{a.number}</TableCell>
                    <TableCell className="num whitespace-nowrap">{formatDateTime(a.started_at)}</TableCell>
                    <TableCell className="whitespace-nowrap">{sendOutcomeLabel[a.outcome] ?? a.outcome}</TableCell>
                    <TableCell className="num text-right">{a.status || '—'}</TableCell>
                    <TableCell className="num text-right whitespace-nowrap">{a.duration_ms} ms</TableCell>
                    <TableCell className="max-w-72 min-w-40 text-xs break-words whitespace-normal">
                      {/* "HTTP 503" only repeats the HTTP column. */}
                      {a.error && a.error !== `HTTP ${a.status}` && <span className="block">{sendErrorLabel(a.error)}</span>}
                      {a.response && <code className="block font-mono break-all text-muted-foreground">{a.response}</code>}
                      {!a.error && !a.response && '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section aria-labelledby="delivery-payload" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 id="delivery-payload" className="text-sm font-medium">
            Conteúdo enviado
          </h3>
          <CopyButton value={payload} label="Copiar JSON" />
        </div>
        {/* Focusable so the keyboard can scroll it. */}
        <pre
          tabIndex={0}
          role="region"
          aria-labelledby="delivery-payload"
          className="max-h-72 overflow-auto rounded-lg border bg-surface-2/40 p-3 font-mono text-xs"
        >
          {payload}
        </pre>
      </section>
    </div>
  )
}

type Props = {
  id: number | null
  onClose: () => void
  /** Focused again on close: the dialog has no trigger of its own to return to. */
  opener: RefObject<HTMLElement | null>
}

/** One delivery with every attempt and what it sends; open while id is set. */
export function DeliveryDetailDialog({ id, onClose, opener }: Props) {
  const q = useDelivery(id)
  return (
    <Dialog open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[90svh] overflow-y-auto sm:max-w-4xl"
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          opener.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Entrega</DialogTitle>
          <DialogDescription>
            Entregue pelo menos uma vez: uma nova tentativa ou uma resposta perdida pode repetir o envio. O destino reconhece a repetição pelo
            ID da entrega (cabeçalho X-InfraLens-Delivery).
          </DialogDescription>
        </DialogHeader>
        {q.isPending ? <LoadingState rows={4} /> : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <Detail d={q.data} />}
      </DialogContent>
    </Dialog>
  )
}
