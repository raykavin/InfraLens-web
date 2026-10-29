// Layout of the overview's customizable panel: which widgets, in what order,
// how wide, how tall and whether hidden. Pure functions; the hook persists it.

export const widgetIds = ['summary', 'attention', 'pressure', 'trends', 'incidents', 'servers'] as const
export type WidgetId = (typeof widgetIds)[number]

/** Width on a wide screen (12-column grid); tablets and phones stack widgets. */
export const widgetSizes = ['third', 'half', 'two-thirds', 'full'] as const
export type WidgetSize = (typeof widgetSizes)[number]

/** Height of chart and list widgets. */
export const widgetHeights = ['sm', 'md', 'lg'] as const
export type WidgetHeight = (typeof widgetHeights)[number]

export type WidgetState = { id: WidgetId; size: WidgetSize; height: WidgetHeight; hidden: boolean }
export type DashboardLayout = WidgetState[]

type Meta = { label: string; sizes: readonly WidgetSize[]; size: WidgetSize; resizableHeight: boolean }

export const widgetMeta: Record<WidgetId, Meta> = {
  summary: { label: 'Resumo da infraestrutura', sizes: ['full'], size: 'full', resizableHeight: false },
  attention: { label: 'Precisa de atenção', sizes: ['half', 'two-thirds', 'full'], size: 'two-thirds', resizableHeight: true },
  pressure: { label: 'Maior pressão', sizes: ['third', 'half', 'full'], size: 'third', resizableHeight: false },
  trends: { label: 'Tendência de utilização', sizes: ['half', 'two-thirds', 'full'], size: 'two-thirds', resizableHeight: true },
  incidents: { label: 'Incidentes recentes', sizes: ['third', 'half', 'full'], size: 'third', resizableHeight: true },
  servers: { label: 'Servidores', sizes: ['full'], size: 'full', resizableHeight: false },
}

export const sizeLabel: Record<WidgetSize, string> = { third: '1/3', half: '1/2', 'two-thirds': '2/3', full: 'Inteira' }
export const heightLabel: Record<WidgetHeight, string> = { sm: 'Baixa', md: 'Média', lg: 'Alta' }

export function defaultLayout(): DashboardLayout {
  return widgetIds.map((id) => ({ id, size: widgetMeta[id].size, height: 'md', hidden: false }))
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/**
 * Rebuilds a layout from stored JSON (a trust boundary): unknown widgets,
 * duplicates and invalid sizes are dropped or reset, and widgets missing
 * from the stored layout (e.g. added by an update) are appended visible.
 */
export function sanitizeLayout(raw: unknown): DashboardLayout {
  if (!Array.isArray(raw)) return defaultLayout()
  const seen = new Set<WidgetId>()
  const out: DashboardLayout = []
  for (const item of raw) {
    if (!isObject(item) || !widgetIds.includes(item.id as WidgetId) || seen.has(item.id as WidgetId)) continue
    const id = item.id as WidgetId
    const meta = widgetMeta[id]
    seen.add(id)
    out.push({
      id,
      size: meta.sizes.includes(item.size as WidgetSize) ? (item.size as WidgetSize) : meta.size,
      height: widgetHeights.includes(item.height as WidgetHeight) ? (item.height as WidgetHeight) : 'md',
      hidden: item.hidden === true,
    })
  }
  for (const w of defaultLayout()) if (!seen.has(w.id)) out.push(w)
  return out
}

/** Moves a widget to an index of the layout (other widgets keep their order). */
export function moveWidget(layout: DashboardLayout, id: WidgetId, to: number): DashboardLayout {
  const from = layout.findIndex((w) => w.id === id)
  if (from < 0) return layout
  const next = [...layout]
  const [w] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, w)
  return next
}

/** Moves a widget one step among the visible widgets (keyboard alternative to dragging). */
export function stepWidget(layout: DashboardLayout, id: WidgetId, delta: -1 | 1): DashboardLayout {
  const visible = layout.filter((w) => !w.hidden)
  const i = visible.findIndex((w) => w.id === id)
  const neighbor = visible[i + delta]
  if (i < 0 || !neighbor) return layout
  return moveWidget(layout, id, layout.findIndex((w) => w.id === neighbor.id))
}

export function setWidget(layout: DashboardLayout, id: WidgetId, patch: Partial<Omit<WidgetState, 'id'>>): DashboardLayout {
  return layout.map((w) => (w.id === id ? { ...w, ...patch } : w))
}

export const isDefaultLayout = (layout: DashboardLayout) => JSON.stringify(layout) === JSON.stringify(defaultLayout())
