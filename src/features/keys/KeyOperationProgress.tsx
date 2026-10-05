import { CircleCheck, CircleDashed, CircleMinus, CircleX, Loader } from 'lucide-react'
import type { KeyOperation, KeyStep } from '@/api/types'
import { stepLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'

const icons: Record<KeyStep['status'], { icon: typeof CircleCheck; color: string; label: string }> = {
  pending: { icon: CircleDashed, color: 'text-status-neutral', label: 'pendente' },
  running: { icon: Loader, color: 'text-status-neutral animate-spin motion-reduce:animate-none', label: 'em andamento' },
  done: { icon: CircleCheck, color: 'text-status-good', label: 'concluído' },
  failed: { icon: CircleX, color: 'text-status-critical', label: 'falhou' },
  skipped: { icon: CircleMinus, color: 'text-status-neutral', label: 'ignorado' },
}

const outcome = {
  running: 'Em andamento…',
  succeeded: 'Concluído com sucesso',
  failed: 'Falhou; o acesso anterior foi mantido',
} as const

/** Step list of an install/remove operation; updates arrive via SSE or polling. */
export function KeyOperationProgress({ op }: { op: KeyOperation }) {
  return (
    <div className="space-y-3">
      <p className="text-sm">
        <span className="font-medium">{op.server_name}</span> · usuário {op.remote_user}
      </p>
      <ol className="space-y-2" aria-label="Etapas">
        {op.steps.map((s) => {
          const i = icons[s.status]
          const Icon = i.icon
          return (
            <li key={s.name} className="flex gap-2 text-sm">
              <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', i.color)} />
              <div>
                <span className="font-medium">{stepLabel(s.name)}</span> <span className="text-muted-foreground">({i.label})</span>
                {s.message && <p className="text-muted-foreground">{s.message}</p>}
              </div>
            </li>
          )
        })}
      </ol>
      <p
        role="status"
        className={cn(
          'text-sm font-medium',
          op.status === 'succeeded' && 'text-status-good',
          op.status === 'failed' && 'text-destructive',
        )}
      >
        {outcome[op.status]}
        {op.message && op.status !== 'running' ? `: ${op.message}` : ''}
      </p>
    </div>
  )
}
