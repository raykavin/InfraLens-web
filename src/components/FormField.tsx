import { cloneElement, type ReactElement } from 'react'
import { Label } from '@/components/ui/label'

type ControlProps = { id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }

type Props = {
  id: string
  label: string
  error?: string
  hint?: string
  children: ReactElement<ControlProps>
}

/** Label, control, hint and error wired with aria-describedby/invalid. */
export function FormField({ id, label, error, hint, children }: Props) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
