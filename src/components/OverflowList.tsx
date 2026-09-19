import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Scrollable list that shows a cue while rows remain below, so a cut-off list never looks complete. */
export function OverflowList({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null)
  const [state, setState] = useState({ overflows: false, more: false })
  const check = () => {
    const el = ref.current
    if (!el) return
    const overflows = el.scrollHeight > el.clientHeight + 4
    const more = el.scrollTop + el.clientHeight < el.scrollHeight - 4
    setState((s) => (s.overflows === overflows && s.more === more ? s : { overflows, more }))
  }
  // Rows arrive and change with live updates: re-measure after every render (cheap) and on resize.
  useEffect(check)
  useEffect(() => {
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  return (
    <div className="min-h-0">
      <div className="relative">
        <ul ref={ref} onScroll={check} className={cn('overflow-auto', className)}>
          {children}
        </ul>
        {state.more && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-t from-card to-transparent" />}
      </div>
      {/* Its own line under the list (never over a row); kept while the list overflows so the panel doesn't jump at the end. */}
      {state.overflows && (
        <p aria-hidden className={cn('flex items-center justify-center gap-1 pt-1.5 text-xs font-semibold text-muted-foreground', !state.more && 'invisible')}>
          <ChevronDown className="size-3.5" /> mais abaixo
        </p>
      )}
    </div>
  )
}
