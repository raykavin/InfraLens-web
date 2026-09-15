import { act, render, renderHook, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { readPreference, usePersistentState } from '@/hooks/usePersistentState'
import { setPreference } from '@/hooks/usePreferences'
import { MetricBar } from './MetricBar'
import { Sparkline } from './Sparkline'

describe('MetricBar', () => {
  it('shows an unknown value as unavailable, not zero', () => {
    render(<MetricBar label="CPU" value={null} warning={85} critical={95} />)
    const meter = screen.getByRole('meter', { name: 'CPU' })
    expect(meter).toHaveAttribute('aria-valuetext', 'indisponível')
    expect(meter).not.toHaveAttribute('aria-valuenow')
  })

  it('prints values above 100 unclamped and names the thresholds', () => {
    render(<MetricBar label="CPU" value={140} warning={85} critical={95} />)
    expect(screen.getByText(/140/)).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'CPU' }).getAttribute('aria-valuetext')).toMatch(/alerta em 85%, crítico em 95%/)
  })

  it('marks an old sample as the last known value, with limits in pt-BR format', () => {
    render(<MetricBar label="Disco" value={73} warning={80} critical={92.5} stale />)
    const text = screen.getByRole('meter', { name: 'Disco' }).getAttribute('aria-valuetext')
    expect(text).toMatch(/último valor conhecido/)
    expect(text).toMatch(/crítico em 92,5%/)
  })
})

describe('Sparkline', () => {
  it('breaks the line at missing buckets', () => {
    const { container } = render(
      <Sparkline label="CPU" max={100} series={[{ label: 'CPU', color: 'red', values: [10, 20, null, 30, 40] }]} />,
    )
    expect(container.querySelectorAll('polyline')).toHaveLength(2)
  })
})

describe('usePersistentState', () => {
  it('stores the choice and reads it back', () => {
    const { result } = renderHook(() => usePersistentState('view', 'grid', ['grid', 'table'] as const))
    act(() => result.current[1]('table'))
    expect(result.current[0]).toBe('table')
    expect(readPreference('view', 'grid', ['grid', 'table'] as const)).toBe('table')
  })

  it('ignores a stored value that is not allowed', () => {
    setPreference('view', '<script>')
    expect(readPreference('view', 'grid', ['grid', 'table'] as const)).toBe('grid')
  })
})
