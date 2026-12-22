import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type Option<T extends string> = { value: T; label: string; icon?: LucideIcon }
type Props<T extends string> = {
  label: string
  value: T
  options: Option<T>[]
  onChange: (v: T) => void
  iconOnly?: boolean
  disabled?: boolean
  id?: string
  /** A visible label to name the group by, instead of `label`. */
  labelledBy?: string
  describedBy?: string
}

/** Small exclusive choice (view, density, theme): a group of pressed-state buttons. */
export function SegmentedControl<T extends string>({ label, value, options, onChange, iconOnly, disabled, id, labelledBy, describedBy }: Props<T>) {
  return (
    <div
      id={id}
      role="group"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="inline-flex h-(--h) shrink-0 items-center rounded-lg border bg-control p-[3px]"
    >
      {options.map((o) => {
        const Icon = o.icon
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            aria-label={iconOnly ? o.label : undefined}
            title={iconOnly ? o.label : undefined}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-full min-w-7 items-center justify-center gap-1.5 rounded-md px-2.5 text-sm font-medium outline-none transition-colors',
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              active ? 'bg-raised text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              'disabled:cursor-not-allowed disabled:opacity-60',
            )}
          >
            {Icon && <Icon aria-hidden className="size-4" />}
            {!iconOnly && o.label}
          </button>
        )
      })}
    </div>
  )
}
