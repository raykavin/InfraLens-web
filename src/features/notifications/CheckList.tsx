import type { ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export type CheckOption<T extends string | number> = { value: T; label: string; note?: ReactNode }

type Props<T extends string | number> = {
  id: string
  legend: string
  hint?: string
  /** Id of a text outside the list that also describes every box. */
  describedBy?: string
  error?: string
  options: CheckOption<T>[]
  value: T[]
  onChange: (value: T[]) => void
  /** Shown in place of the list when there is nothing to choose. */
  empty?: ReactNode
  columns?: 1 | 2
}

/** Several values picked with checkboxes; the hint and the error are announced with each box. */
export function CheckList<T extends string | number>({ id, legend, hint, describedBy: outer, error, options, value, onChange, empty, columns = 2 }: Props<T>) {
  const describedBy = [outer, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {options.length === 0 ? (
        <div className="text-sm text-muted-foreground">{empty}</div>
      ) : (
        <ul className={cn('grid gap-x-4 gap-y-2.5', columns === 2 && 'sm:grid-cols-2')}>
          {options.map((o) => {
            const box = `${id}-${o.value}`
            return (
              <li key={o.value} className="flex min-w-0 items-start gap-2">
                <Checkbox
                  id={box}
                  className="mt-0.5"
                  checked={value.includes(o.value)}
                  onCheckedChange={(c) => onChange(c === true ? [...value, o.value] : value.filter((v) => v !== o.value))}
                  aria-invalid={error ? true : undefined}
                  // The name is the option alone; its note is read as a description.
                  aria-labelledby={`${box}-name`}
                  aria-describedby={[o.note && `${box}-note`, describedBy].filter(Boolean).join(' ') || undefined}
                />
                <Label htmlFor={box} className="block min-w-0 leading-snug font-normal break-words">
                  <span id={`${box}-name`}>{o.label}</span>
                  {o.note && (
                    <span id={`${box}-note`} className="mt-0.5 block text-xs text-muted-foreground">
                      {o.note}
                    </span>
                  )}
                </Label>
              </li>
            )
          })}
        </ul>
      )}
      {error && (
        // Focus target after a failed save when there is no box to focus.
        <p id={`${id}-error`} className="text-sm text-destructive" tabIndex={-1} data-field-error>
          {error}
        </p>
      )}
    </fieldset>
  )
}
