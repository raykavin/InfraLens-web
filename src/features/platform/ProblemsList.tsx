import { CircleCheck } from 'lucide-react'
import type { PlatformProblem } from '@/api/types'
import { platformComponentLabel, platformReasonLabel } from '@/lib/labels'
import { PlatformStateMark } from './PlatformStateMark'

/** What needs someone's attention now, the worst first (the API already sorts it). */
export function ProblemsList({ problems }: { problems: PlatformProblem[] }) {
  if (problems.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium">
        <CircleCheck aria-hidden className="size-4 shrink-0 text-status-good" />
        Nenhum ponto de atenção: todos os componentes estão normais.
      </p>
    )
  }
  return (
    <ul className="divide-y" aria-label="Pontos de atenção">
      {problems.map((p) => (
        <li key={p.component} className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 first:pt-0 last:pb-0">
          <PlatformStateMark state={p.state} className="w-32 shrink-0" />
          <span className="font-semibold">{platformComponentLabel(p.component)}</span>
          {p.reasons.length > 0 && (
            <span className="min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {p.reasons.map(platformReasonLabel).join('; ')}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
