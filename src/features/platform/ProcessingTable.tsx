import type { PlatformStatus } from '@/api/types'
import { SectionHead } from '@/components/SectionHead'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatNumber, formatRelative, unavailable } from '@/lib/format'
import { cn } from '@/lib/utils'

type Row = { name: string; scope: string; running: number | null; pending: number | null; done: number | null; failed: number | null }

function Count({ value, alarm }: { value: number | null; alarm?: boolean }) {
  return (
    <TableCell className={cn('num text-right', alarm && value != null && value > 0 && 'font-semibold text-status-critical')}>
      {value == null ? unavailable : formatNumber(value)}
    </TableCell>
  )
}

/** Every background process of the platform: running, waiting, done and failed. */
export function ProcessingTable({ status: s, now }: { status: PlatformStatus; now: number }) {
  const [ssh, docker] = [s.collectors.find((c) => c.id === 'ssh'), s.collectors.find((c) => c.id === 'docker')]
  const n = s.notifications
  const by = n.by_status
  const k = s.key_operations
  const rows: Row[] = [
    ssh && { name: 'Coletas SSH', scope: 'desde o início', running: ssh.in_flight, pending: ssh.delayed, done: ssh.completed, failed: ssh.errors },
    docker && {
      name: 'Coletas Docker',
      scope: 'desde o início',
      running: docker.in_flight,
      pending: docker.delayed,
      done: docker.completed,
      failed: docker.errors,
    },
    {
      name: 'Entregas de notificação',
      scope: `últimas ${n.window_hours} h`,
      running: by ? (by.processing ?? 0) : null,
      pending: by ? (by.pending ?? 0) : null,
      done: by ? (by.accepted ?? 0) : null,
      failed: by ? (by.failed ?? 0) + (by.exhausted ?? 0) : null,
    },
    { name: 'Instalação e remoção de chaves', scope: 'últimos 30 min', running: k.running, pending: null, done: k.succeeded, failed: k.failed },
  ].filter((r): r is Row => Boolean(r))
  const q = n.queue
  return (
    <section aria-labelledby="platform-processing" className="panel flex min-w-0 flex-col gap-3 rounded-xl p-4">
      <SectionHead id="platform-processing" title="Processamentos" subtitle="Falhas das coletas são erros do próprio coletor; servidores inacessíveis aparecem no ambiente monitorado." />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Processo</TableHead>
              <TableHead className="text-right">Em execução</TableHead>
              <TableHead className="text-right">Pendentes</TableHead>
              <TableHead className="text-right">Concluídos</TableHead>
              <TableHead className="text-right">Com falha</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.name}>
                <TableCell>
                  <span className="font-medium">{r.name}</span> <span className="text-xs text-muted-foreground">({r.scope})</span>
                </TableCell>
                <Count value={r.running} />
                <Count value={r.pending} />
                <Count value={r.done} />
                <Count value={r.failed} alarm />
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="meta-label">Eventos de alerta aguardando envio</dt>
          <dd className="num text-sm font-medium">
            {q ? formatNumber(q.outbox) : unavailable}
            {q?.outbox_oldest_at && <span className="text-muted-foreground"> (o mais antigo {formatRelative(q.outbox_oldest_at, now)})</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="meta-label">Entregas na fila</dt>
          <dd className="num text-sm font-medium">{q ? formatNumber(q.queued) : unavailable}</dd>
        </div>
        <div className="min-w-0">
          <dt className="meta-label">Entregas atrasadas na fila</dt>
          <dd className={cn('num text-sm font-medium', q && q.overdue > 0 && 'text-status-critical')}>{q ? formatNumber(q.overdue) : unavailable}</dd>
        </div>
      </dl>
    </section>
  )
}
