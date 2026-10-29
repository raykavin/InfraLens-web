import { describe, expect, it } from 'vitest'
import { defaultLayout, isDefaultLayout, moveWidget, sanitizeLayout, setWidget, stepWidget, widgetIds } from './dashboardLayout'

const ids = (l: ReturnType<typeof defaultLayout>) => l.map((w) => w.id)

describe('dashboard layout', () => {
  it('moves a widget to an index and steps it among visible widgets', () => {
    const l = moveWidget(defaultLayout(), 'servers', 0)
    expect(ids(l)[0]).toBe('servers')
    const hidden = setWidget(defaultLayout(), 'pressure', { hidden: true })
    // attention → skips the hidden pressure widget and lands after trends
    const stepped = ids(stepWidget(hidden, 'attention', 1))
    expect(stepped.indexOf('attention')).toBe(stepped.indexOf('trends') + 1)
    expect(stepWidget(defaultLayout(), 'summary', -1)).toEqual(defaultLayout())
  })

  it('sanitizes stored layouts: drops unknown and duplicate entries, resets invalid sizes, appends missing widgets', () => {
    const l = sanitizeLayout([
      { id: 'servers', size: 'third', height: 'xl', hidden: true },
      { id: 'servers', size: 'full' },
      { id: 'evil', size: 'full' },
      { id: 'trends', size: 'half', height: 'lg', hidden: 'yes' },
    ])
    expect(ids(l).slice(0, 2)).toEqual(['servers', 'trends'])
    expect(l[0]).toEqual({ id: 'servers', size: 'full', height: 'md', hidden: true })
    expect(l[1]).toEqual({ id: 'trends', size: 'half', height: 'lg', hidden: false })
    expect(new Set(ids(l))).toEqual(new Set(widgetIds))
    expect(sanitizeLayout('nope')).toEqual(defaultLayout())
  })

  it('knows when the layout is the default', () => {
    expect(isDefaultLayout(defaultLayout())).toBe(true)
    expect(isDefaultLayout(setWidget(defaultLayout(), 'trends', { height: 'lg' }))).toBe(false)
  })
})
