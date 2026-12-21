import { CircleCheck, CircleOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { NotificationRule } from '@/api/types'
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
import { formatDateTime, formatDuration } from '@/lib/format'
import { alertKindLabel } from '@/lib/labels'
import { badgeClass, badgeIconClass } from '@/lib/status'
import { useCan } from '@/features/auth/hooks'
import { useDeleteRule, useRules } from './hooks'
import { RuleFormDialog } from './RuleFormDialog'
import { coversDocker } from './ruleKinds'

const defaults = { query: '' }

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Rule intervals are set in minutes: "15 min", "2 h", "1 h 30 min", "7 dias". */
function interval(seconds: number): string {
  if (seconds % 60) return formatDuration(seconds)
  const m = seconds / 60
  if (m % 1440 === 0) return count(m / 1440, 'dia', 'dias')
  if (m < 60) return `${m} min`
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`
}

function when(r: NotificationRule): string {
  const moments = [r.on_open && 'abertura', r.on_change && 'mudança de severidade', r.on_recovery && 'recuperação'].filter(Boolean)
  const parts = [r.min_severity === 'critical' ? 'Só crítico' : 'Alerta e crítico', moments.join(', ')]
  if (r.repeat_seconds) parts.push(`lembrete a cada ${interval(r.repeat_seconds)}`)
  if (r.cooldown_seconds) parts.push(`intervalo mínimo de ${interval(r.cooldown_seconds)}`)
  return parts.join(' · ')
}

function scope(r: NotificationRule): string {
  const parts: string[] = []
  if (r.server_ids.length) parts.push(count(r.server_ids.length, 'servidor', 'servidores'))
  if (r.tags.length) parts.push(`tags ${r.tags.join(', ')}`)
  const docker = [...r.compose_projects, ...r.services, ...r.containers]
  if (docker.length) parts.push(`Docker ${docker.join(', ')}`)
  const servers = parts.length ? parts.join(' · ') : 'Todos os servidores'
  return docker.length === 0 && coversDocker(r.kinds) ? `${servers} · todos os containers` : servers
}

function Status({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <span className={badgeClass}>
      <CircleCheck aria-hidden className={`${badgeIconClass} text-status-good`} /> Ativa
    </span>
  ) : (
    <span className={badgeClass}>
      <CircleOff aria-hidden className={`${badgeIconClass} text-status-neutral`} /> Desativada
    </span>
  )
}

function Row({ r, write }: { r: NotificationRule; write: boolean }) {
  const del = useDeleteRule()
  const kinds = r.kinds.length ? r.kinds.map(alertKindLabel).join(', ') : 'Todos os tipos'
  return (
    <TableRow>
      {/* Cells don't wrap by default and ignore max-width: long texts wrap inside capped blocks. */}
      <TableCell className="whitespace-normal">
        <div className="max-w-64 font-medium break-words">{r.name}</div>
        {r.description && <div className="max-w-64 text-xs break-words text-muted-foreground">{r.description}</div>}
      </TableCell>
      <TableCell className="whitespace-normal">
        <div className="max-w-80 break-words">{kinds}</div>
        <div className="max-w-80 text-xs break-words text-muted-foreground">{when(r)}</div>
      </TableCell>
      <TableCell className="whitespace-normal">
        <div className="max-w-64 text-sm break-words">{scope(r)}</div>
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        <div>{count(r.webhook_ids.length, 'webhook', 'webhooks')}</div>
        <div>{count(r.user_ids.length, 'usuário', 'usuários')}</div>
      </TableCell>
      <TableCell>
        <Status enabled={r.enabled} />
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <div className="num">{formatDateTime(r.updated_at)}</div>
        {r.updated_by && <div className="text-xs text-muted-foreground">{r.updated_by}</div>}
      </TableCell>
      {write && (
        <TableCell className="text-right whitespace-nowrap">
          <RuleFormDialog
            rule={r}
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Editar ${r.name}`} title="Editar">
                <Pencil aria-hidden />
              </Button>
            }
          />
          <ConfirmDialog
            title={`Remover ${r.name}?`}
            description="Os próximos alertas deixam de gerar entregas por esta regra. O histórico de entregas é mantido."
            confirmLabel="Remover"
            destructive
            onConfirm={() =>
              del.mutate(r.id, {
                onSuccess: () => toast.success('Regra removida'),
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Remover ${r.name}`} title="Remover" disabled={del.isPending}>
                <Trash2 aria-hidden />
              </Button>
            }
          />
        </TableCell>
      )}
    </TableRow>
  )
}

export function RulesPage() {
  const { values: v, page, set } = useSearchState(defaults)
  const q = useRules({ query: v.query || undefined, page: { page, per_page: PAGE_SIZE } })
  const write = useCan()('notifications:write')
  const create = write && (
    <RuleFormDialog
      trigger={
        <Button>
          <Plus aria-hidden /> Nova regra
        </Button>
      }
    />
  )

  return (
    <>
      <PageHeader
        eyebrow="Notificações"
        title="Regras"
        description="Quais alertas viram notificações e para quem: gatilhos, filtros, repetição e os webhooks e usuários que recebem. Uma mudança vale para o próximo evento."
        actions={create || undefined}
      />
      <section aria-label="Regras" className="panel space-y-4 rounded-xl p-5">
        <SearchInput label="Buscar por nome ou descrição" value={v.query} onChange={(query) => set({ query })} />
        {q.isPending ? (
          <LoadingState />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.total === 0 ? (
          v.query ? (
            <EmptyState title="Nenhuma regra encontrada" description="Ajuste a busca." />
          ) : (
            <EmptyState
              title="Nenhuma regra cadastrada"
              description={
                write
                  ? 'Sem regras, os alertas ficam só na plataforma. Crie uma para avisar webhooks e os navegadores da equipe.'
                  : 'Sem regras, os alertas ficam só na plataforma. Um administrador pode criar regras para avisar webhooks e os navegadores da equipe.'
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
                    <TableHead>Gatilhos</TableHead>
                    <TableHead>Escopo</TableHead>
                    <TableHead>Destinatários</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Alterada em</TableHead>
                    {write && (
                      <TableHead className="text-right">
                        <span className="sr-only">Ações</span>
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {q.data.data.map((r) => (
                    <Row key={r.id} r={r} write={write} />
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
