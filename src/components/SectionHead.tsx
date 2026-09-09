import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props = {
  /** ID of the title, so the section can be labelled by it. */
  id?: string
  /** Short context label over the title. */
  eyebrow?: ReactNode
  title: ReactNode
  /** Muted chip beside the title (a count, a period). */
  tag?: ReactNode
  /** Line under the title (what the numbers cover). */
  subtitle?: ReactNode
  /** Controls at the right of the head. */
  aside?: ReactNode
  /** Heading level; panels inside a page section use h3. */
  as?: 'h2' | 'h3'
  className?: string
}

/** Head of a panel, the same everywhere: eyebrow, title with its tag, subtitle and controls. */
export function SectionHead({ id, eyebrow, title, tag, subtitle, aside, as: H = 'h2', className }: Props) {
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-2', className)}>
      {/* A basis, not 0: when title and controls don't fit side by side, the controls wrap below instead of squeezing the title. */}
      <div className="flex min-w-0 grow basis-48 flex-col items-start gap-1.5">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <H id={id} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-md leading-tight font-semibold">
          {title}
          {tag != null && (
            <span
              className="num max-w-full truncate rounded-full border bg-surface-3 px-2 py-0.5 text-xs font-medium text-muted-foreground"
              title={typeof tag === 'string' ? tag : undefined}
            >
              {tag}
            </span>
          )}
        </H>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {aside && <div className="flex shrink-0 flex-wrap items-center gap-2">{aside}</div>}
    </header>
  )
}
