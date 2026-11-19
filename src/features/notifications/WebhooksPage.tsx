import { CircleCheck, CircleOff, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { Webhook, WebhookPolicy } from '@/api/types'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSearchState } from '@/hooks/useSearchState'
import { PAGE_SIZE } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { badgeClass, badgeIconClass } from '@/lib/status'
import { useCan } from '@/features/auth/hooks'
import { useDeleteWebhook, useWebhookPolicy, useWebhooks } from './hooks'
import { WebhookFormDialog } from './WebhookFormDialog'
import { WebhookTestDialog } from './WebhookTestDialog'

const defaults = { query: '' }

function Status({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <span className={badgeClass}>
      <CircleCheck aria-hidden className={`${badgeIconClass} text-status-good`} /> Ativo
    </span>
  ) : (
    <span className={badgeClass}>
      <CircleOff aria-hidden className={`${badgeIconClass} text-status-neutral`} /> Desativado
    </span>
  )
}

function Row({ w, write, policy }: { w: Webhook; write: boolean; policy?: WebhookPolicy }) {
  const del = useDeleteWebhook()
  return (
    <TableRow>
      {/* Cells don't wrap by default and ignore max-width: long texts wrap or cut inside capped blocks. */}
      <TableCell className="whitespace-normal">
        <div className="max-w-64 font-medium break-words">{w.name}</div>
        {w.description && <div className="max-w-64 text-xs break-words text-muted-foreground">{w.description}</div>}
      </TableCell>
      <TableCell>
        <code className="block max-w-80 truncate font-mono text-xs" title={w.url}>
          {w.url}
        </code>
        {w.header_names.length > 0 && (
          <div className="mt-0.5 max-w-80 truncate text-xs text-muted-foreground" title={w.header_names.join(', ')}>
            Cabeçalhos: {w.header_names.join(', ')}
          </div>
        )}
      </TableCell>
      <TableCell>
        <Status enabled={w.enabled} />
      </TableCell>
      <TableCell className="num text-right">{w.timeout_seconds} s</TableCell>
      <TableCell className="num text-right">{w.max_attempts}</TableCell>
      <TableCell className="whitespace-nowrap">
        <div className="num">{formatDateTime(w.updated_at)}</div>
        {w.updated_by && <div className="text-xs text-muted-foreground">{w.updated_by}</div>}
      </TableCell>
      {write && (
        <TableCell className="text-right whitespace-nowrap">
          <WebhookFormDialog
            webhook={w}
            policy={policy}
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Editar ${w.name}`} title="Editar">
                <Pencil aria-hidden />
              </Button>
            }
          />
          <WebhookTestDialog
            webhook={w}
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Testar ${w.name}`} title="Enviar teste">
                <Send aria-hidden />
              </Button>
            }
          />
          <ConfirmDialog
            title={`Remover ${w.name}?`}
            description="O destino deixa de receber eventos e o segredo e os cabeçalhos são apagados. Não é possível desfazer."
            confirmLabel="Remover"
            destructive
            onConfirm={() =>
              del.mutate(w.id, {
                onSuccess: () => toast.success('Webhook removido'),
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Remover ${w.name}`} title="Remover" disabled={del.isPending}>
                <Trash2 aria-hidden />
              </Button>
            }
          />
        </TableCell>
      )}
    </TableRow>
  )
}

export function WebhooksPage() {
  const { values: v, page, set } = useSearchState(defaults)
  const q = useWebhooks({ query: v.query || undefined, page: { page, per_page: PAGE_SIZE } })
  const policy = useWebhookPolicy().data
  const write = useCan()('notifications:write')
  const create = write && (
    <WebhookFormDialog
      policy={policy}
      trigger={
        <Button>
          <Plus aria-hidden /> Novo webhook
        </Button>
      }
    />
  )

  return (
    <>
      <PageHeader
        eyebrow="Notificações"
        title="Webhooks"
        description="Destinos HTTP que recebem eventos da plataforma em JSON assinado com HMAC-SHA256. Use o envio de teste para conferir o destino e a verificação da assinatura."
        actions={create || undefined}
      />
      <section aria-label="Webhooks" className="panel space-y-4 rounded-xl p-5">
        <SearchInput label="Buscar por nome, descrição ou URL" value={v.query} onChange={(query) => set({ query })} />
        {q.isPending ? (
          <LoadingState />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.total === 0 ? (
          v.query ? (
            <EmptyState title="Nenhum webhook encontrado" description="Ajuste a busca." />
          ) : (
            <EmptyState
              title="Nenhum webhook cadastrado"
              description={
                write
                  ? 'Cadastre um destino HTTP, como um chat ou um sistema de tickets, para receber os eventos da plataforma.'
                  : 'Um administrador pode cadastrar destinos HTTP, como um chat ou um sistema de tickets, para receber os eventos da plataforma.'
              }
              action={create}
            />
          )
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border" aria-busy={q.isFetching}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Destino</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead className="text-right">Tempo limite</TableHead>
                    <TableHead className="text-right">Tentativas</TableHead>
                    <TableHead>Alterado em</TableHead>
                    {write && (
                      <TableHead className="text-right">
                        <span className="sr-only">Ações</span>
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {q.data.data.map((w) => (
                    <Row key={w.id} w={w} write={write} policy={policy} />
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
