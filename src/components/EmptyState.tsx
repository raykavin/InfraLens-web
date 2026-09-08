import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

type Props = { title: string; description?: ReactNode; action?: ReactNode }

/** Says what is missing and, when possible, what to do next. */
export function EmptyState({ title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed bg-surface-2/60 px-6 py-12 text-center">
      <span aria-hidden className="mb-1 grid size-12 place-items-center rounded-lg border bg-card text-brand-text shadow-card">
        <Inbox className="size-5" />
      </span>
      <p className="text-md font-semibold tracking-[-0.01em]">{title}</p>
      {description && <div className="max-w-prose text-sm text-muted-foreground">{description}</div>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}
