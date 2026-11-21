import { useState, type ReactNode } from 'react'
import { CircleCheck, CircleX, Send, ShieldAlert } from 'lucide-react'
import { errorMessage } from '@/api/client'
import type { Webhook, WebhookTestResult } from '@/api/types'
import { CopyButton } from '@/components/CopyButton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { formatDateTime } from '@/lib/format'
import { sendErrorLabel, sendOutcomeLabel } from '@/lib/labels'
import { badgeClass, badgeIconClass } from '@/lib/status'
import { cn } from '@/lib/utils'
import { useTestWebhook } from './hooks'

const outcomeStyle = {
  accepted: { icon: CircleCheck, color: 'text-status-good' },
  failed: { icon: CircleX, color: 'text-status-critical' },
  rejected: { icon: CircleX, color: 'text-status-critical' },
  blocked: { icon: ShieldAlert, color: 'text-status-critical' },
}

function Item({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn('min-w-0', wide && 'sm:col-span-2')}>
      <dt className="meta-label">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  )
}

function Result({ r }: { r: WebhookTestResult }) {
  const s = outcomeStyle[r.outcome] ?? outcomeStyle.failed
  const Icon = s.icon
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      <Item label="Resultado">
        <span className={badgeClass}>
          <Icon aria-hidden className={cn(badgeIconClass, s.color)} />
          {sendOutcomeLabel[r.outcome] ?? r.outcome}
        </span>
      </Item>
      <Item label="Resposta HTTP">
        <span className="num">{r.status || 'Sem resposta'}</span>
      </Item>
      <Item label="Duração">
        <span className="num">{r.duration_ms} ms</span>
      </Item>
      <Item label="Enviado em">
        <span className="num">{formatDateTime(r.sent_at)}</span>
      </Item>
      <Item label="ID da entrega (X-InfraLens-Delivery)" wide>
        <span className="flex flex-wrap items-center gap-2">
          <code className="font-mono text-xs break-all">{r.delivery_id}</code>
          <CopyButton value={r.delivery_id} label="Copiar" />
        </span>
      </Item>
      {r.error && (
        <Item label="Motivo" wide>
          {sendErrorLabel(r.error)}
        </Item>
      )}
      {r.response && (
        <Item label="Início da resposta" wide>
          <pre className="max-h-40 overflow-auto rounded-md border bg-surface-2 p-2 font-mono text-xs break-all whitespace-pre-wrap">{r.response}</pre>
        </Item>
      )}
    </dl>
  )
}

/** Sends a signed test event on an explicit click and shows what the destination answered. */
export function WebhookTestDialog({ webhook, trigger }: { webhook: Webhook; trigger: ReactNode }) {
  const [open, setOpen] = useState(false)
  const test = useTestWebhook()
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) test.reset()
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Testar {webhook.name}</DialogTitle>
          <DialogDescription>
            Envia agora um evento de teste assinado (tipo test), em uma única tentativa, mesmo com o webhook desativado. O envio fica
            registrado na auditoria.
          </DialogDescription>
        </DialogHeader>
        <div aria-live="polite" className="space-y-3">
          {test.isError && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(test.error)}</AlertDescription>
            </Alert>
          )}
          {test.data && <Result r={test.data} />}
        </div>
        <DialogFooter>
          <Button onClick={() => test.mutate(webhook.id)} disabled={test.isPending}>
            <Send aria-hidden /> {test.isPending ? 'Enviando…' : test.data ? 'Enviar de novo' : 'Enviar teste'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
