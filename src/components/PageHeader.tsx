import type { ReactNode } from 'react'

type Props = {
  title: string
  /** Short context label over the title (e.g. "Operação", "Cadastro"). */
  eyebrow?: string
  description?: ReactNode
  actions?: ReactNode
}

/** Page identity: eyebrow, title, description and the page's contextual actions. */
export function PageHeader({ title, eyebrow, description, actions }: Props) {
  return (
    <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-2">
        {eyebrow && <p className="kicker">{eyebrow}</p>}
        <h1 className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em] break-words">{title}</h1>
        {description && <div className="max-w-3xl text-sm text-muted-foreground [overflow-wrap:anywhere]">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
