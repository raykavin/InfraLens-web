import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { PlatformVerdict } from '@/api/types'
import { platformReasonLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { platformStateStyle } from './platformState'
import { PlatformStateMark } from './PlatformStateMark'

export type Fact = { label: string; value: ReactNode; title?: string }

type Props = {
  id: string
  title: string
  icon: LucideIcon
  verdict: PlatformVerdict
  facts: Fact[]
  children?: ReactNode
}

/** One component of the platform: its state, why, and the readings behind it. */
export function ComponentCard({ id, title, icon: Icon, verdict, facts, children }: Props) {
  const off = verdict.state !== 'normal'
  return (
    <article
      aria-labelledby={id}
      className={cn('panel flex min-w-0 flex-col gap-3 rounded-xl border-l-[3px] p-4', platformStateStyle[verdict.state].rail)}
    >
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <h3 id={id} className="flex min-w-0 items-center gap-1.5 text-md leading-tight font-semibold">
          <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
        </h3>
        <PlatformStateMark state={verdict.state} />
      </header>
      {verdict.reasons.length > 0 && (
        <ul className={cn('space-y-0.5 text-sm', off ? 'font-medium' : 'text-muted-foreground')}>
          {verdict.reasons.map((r) => (
            <li key={r}>{platformReasonLabel(r)}</li>
          ))}
        </ul>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        {facts.map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="meta-label">{f.label}</dt>
            <dd className="num text-sm font-medium [overflow-wrap:anywhere]" title={f.title}>
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
      {children}
    </article>
  )
}
