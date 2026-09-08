import { Skeleton } from '@/components/ui/skeleton'

/** Placeholder rows with an accessible label; keeps layout stable. */
export function LoadingState({ rows = 4, label = 'Carregando…' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  )
}
