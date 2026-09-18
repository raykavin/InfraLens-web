import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Gauge } from './Gauge'

describe('Gauge', () => {
  it('names the band from the real thresholds and reports a neutral change against the previous reading', () => {
    render(<Gauge label="CPU" value={88} previous={80} warning={85} critical={95} at="2026-06-01T12:00:00Z" />)
    expect(screen.getByText('Atenção')).toBeInTheDocument()
    expect(screen.getByText('alerta 85% · crítico 95%')).toBeInTheDocument()
    expect(screen.getByText(/\+8 p\.p\./)).toBeInTheDocument()
    expect(screen.getByText('(aumento)', { exact: false })).toBeInTheDocument()
  })

  it('shows unknown values as unavailable and tiny changes as zero', () => {
    const { rerender } = render(<Gauge label="Memória" value={null} warning={85} critical={95} />)
    expect(screen.getByText('Sem dados')).toBeInTheDocument()
    rerender(<Gauge label="Memória" value={50.02} previous={50} warning={85} critical={95} />)
    expect(screen.getByText(/^0 p\.p\./)).toBeInTheDocument()
  })
})
