import { useId, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, RotateCcw } from 'lucide-react'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  heightLabel,
  isDefaultLayout,
  moveWidget,
  setWidget,
  sizeLabel,
  stepWidget,
  widgetHeights,
  widgetMeta,
  type DashboardLayout,
  type WidgetId,
  type WidgetSize,
  type WidgetState,
} from './dashboardLayout'

// Width on wide screens; tablets use two columns, phones one.
const span: Record<WidgetSize, string> = {
  third: 'md:col-span-1 lg:col-span-4',
  half: 'md:col-span-1 lg:col-span-6',
  'two-thirds': 'md:col-span-2 lg:col-span-8',
  full: 'md:col-span-2 lg:col-span-12',
}

type Props = {
  layout: DashboardLayout
  onLayout: (layout: DashboardLayout) => void
  onReset: () => void
  editing: boolean
  onDone: () => void
  /** Renders each widget; the same element is reused when it moves, so its state survives. */
  render: (w: WidgetState) => ReactNode
}

/**
 * The overview's customizable panel, after XTrader's dashboard: widgets in a
 * 12-column grid; in customization mode each one gets a bar to move it (drag
 * by the grip or arrow keys on it), size it and hide it, and a top bar lists
 * hidden widgets and restores the default layout.
 */
export function DashboardGrid({ layout, onLayout, onReset, editing, onDone, render }: Props) {
  const hintId = useId()
  const [drag, setDrag] = useState<{ id: WidgetId; over: WidgetId | null } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const visible = layout.filter((w) => !w.hidden)
  const hidden = layout.filter((w) => w.hidden)

  const position = (next: DashboardLayout, id: WidgetId) => {
    const v = next.filter((w) => !w.hidden)
    return `${widgetMeta[id].label}: posição ${v.findIndex((w) => w.id === id) + 1} de ${v.length}.`
  }
  const commit = (next: DashboardLayout, message: string) => {
    onLayout(next)
    setAnnouncement(message)
  }
  // Moves focus after the DOM updates (a hidden widget's controls disappear).
  const focusLater = (selector: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus())
  const step = (id: WidgetId, delta: -1 | 1) => {
    const next = stepWidget(layout, id, delta)
    commit(next, position(next, id))
  }
  const hide = (id: WidgetId) => {
    const i = visible.findIndex((w) => w.id === id)
    const neighbor = visible[i + 1] ?? visible[i - 1]
    commit(setWidget(layout, id, { hidden: true }), `${widgetMeta[id].label} oculto. Use Mostrar, no topo, para reexibir.`)
    focusLater(neighbor ? `[data-grip="${neighbor.id}"]` : `[data-show="${id}"]`)
  }
  const finish = () => {
    onDone()
    focusLater('[data-customize-toggle]')
  }

  const startDrag = (id: WidgetId) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ id, over: null })
  }
  const moveDrag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-widget]')
    const over = (el?.dataset.widget as WidgetId | undefined) ?? null
    if (over !== drag.over) setDrag({ ...drag, over })
  }
  const endDrag = () => {
    if (drag?.over && drag.over !== drag.id) {
      const next = moveWidget(layout, drag.id, layout.findIndex((w) => w.id === drag.over))
      commit(next, position(next, drag.id))
    }
    setDrag(null)
  }
  const keyMove = (id: WidgetId) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape' && drag) return setDrag(null)
    const delta = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0
    if (!delta) return
    e.preventDefault()
    step(id, delta)
  }

  return (
    <div className="space-y-4">
      {editing && (
        <section aria-label="Personalização do painel" className="panel flex flex-col gap-3 rounded-xl p-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="eyebrow">Personalizando o painel</p>
            <p id={hintId} className="text-xs text-muted-foreground">
              Arraste um bloco pela alça (⋮⋮) e solte sobre outro para trocar a posição, ou foque a alça e use as setas. Ajuste largura e
              altura nos controles do bloco; o olho oculta. Em telas menores os blocos ficam empilhados. As preferências ficam salvas neste
              navegador.
            </p>
          </div>
          {hidden.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Ocultos:</span>
              {hidden.map((w) => (
                <Button
                  key={w.id}
                  data-show={w.id}
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    commit(setWidget(layout, w.id, { hidden: false }), `${widgetMeta[w.id].label} de volta ao painel.`)
                    focusLater(`[data-grip="${w.id}"]`)
                  }}
                >
                  <Eye aria-hidden /> Mostrar {widgetMeta[w.id].label}
                </Button>
              ))}
            </div>
          )}
          <div className="flex shrink-0 gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isDefaultLayout(layout)}
              onClick={() => {
                onReset()
                setAnnouncement('Layout padrão restaurado.')
              }}
            >
              <RotateCcw aria-hidden /> Restaurar padrão
            </Button>
            <Button size="sm" onClick={finish}>
              Concluir
            </Button>
          </div>
        </section>
      )}

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
        {visible.map((w) => {
          const meta = widgetMeta[w.id]
          const target = drag && drag.over === w.id && drag.id !== w.id
          const index = visible.indexOf(w)
          return (
            <li
              key={w.id}
              data-widget={w.id}
              className={cn(
                'flex min-w-0 flex-col',
                span[w.size],
                editing && 'rounded-xl outline-2 outline-offset-2 outline-primary/40 outline-dashed',
                target && 'outline-primary outline-solid',
                drag?.id === w.id && 'opacity-60',
              )}
            >
              {editing && (
                <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border bg-surface-2/80 px-2 py-1.5">
                  <button
                    type="button"
                    data-grip={w.id}
                    aria-label={`Mover ${meta.label}`}
                    aria-describedby={hintId}
                    onPointerDown={startDrag(w.id)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={() => setDrag(null)}
                    onKeyDown={keyMove(w.id)}
                    className="inline-flex h-8 min-w-0 cursor-grab touch-none items-center gap-1.5 rounded-md px-1.5 text-sm font-semibold outline-none select-none hover:bg-(--hover) focus-visible:ring-3 focus-visible:ring-ring active:cursor-grabbing"
                  >
                    <GripVertical aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{meta.label}</span>
                  </button>
                  <div className="ml-auto flex flex-wrap items-center gap-1.5">
                    {/* Buttons as well as drag and arrow keys: touch users without a keyboard can reorder too. */}
                    <Button variant="ghost" size="icon-sm" aria-label={`Mover ${meta.label} para cima`} title="Mover para cima" disabled={index === 0} onClick={() => step(w.id, -1)}>
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Mover ${meta.label} para baixo`}
                      title="Mover para baixo"
                      disabled={index === visible.length - 1}
                      onClick={() => step(w.id, 1)}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    {meta.sizes.length > 1 && (
                      <span className="hidden lg:inline-flex">
                        <SegmentedControl
                          label={`Largura de ${meta.label}`}
                          value={w.size}
                          onChange={(size) => commit(setWidget(layout, w.id, { size }), `${meta.label}: largura ${sizeLabel[size]}.`)}
                          options={meta.sizes.map((s) => ({ value: s, label: sizeLabel[s] }))}
                        />
                      </span>
                    )}
                    {meta.resizableHeight && (
                      <SegmentedControl
                        label={`Altura de ${meta.label}`}
                        value={w.height}
                        onChange={(height) => commit(setWidget(layout, w.id, { height }), `${meta.label}: altura ${heightLabel[height].toLowerCase()}.`)}
                        options={widgetHeights.map((h) => ({ value: h, label: heightLabel[h] }))}
                      />
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Ocultar ${meta.label}`}
                      title="Ocultar o bloco"
                      onClick={() => hide(w.id)}
                    >
                      <EyeOff aria-hidden />
                    </Button>
                  </div>
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col">{render(w)}</div>
            </li>
          )
        })}
      </ul>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}
