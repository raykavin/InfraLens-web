import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DashboardGrid } from './DashboardGrid'
import { defaultLayout, type DashboardLayout } from './dashboardLayout'

function Harness({ editing = true }: { editing?: boolean }) {
  const [layout, setLayout] = useState<DashboardLayout>(defaultLayout())
  return (
    <DashboardGrid
      layout={layout}
      onLayout={setLayout}
      onReset={() => setLayout(defaultLayout())}
      editing={editing}
      onDone={() => {}}
      render={(w) => <p>conteúdo {w.id}</p>}
    />
  )
}

const order = () => Array.from(document.querySelectorAll<HTMLElement>('[data-widget]')).map((e) => e.dataset.widget)

describe('DashboardGrid', () => {
  it('moves a widget with the arrow keys on its grip, keeping focus and announcing the position', () => {
    render(<Harness />)
    const grip = screen.getByRole('button', { name: 'Mover Maior pressão' })
    grip.focus()
    fireEvent.keyDown(grip, { key: 'ArrowUp' })
    expect(order().slice(0, 3)).toEqual(['summary', 'pressure', 'attention'])
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mover Maior pressão' }))
    expect(screen.getByText('Maior pressão: posição 2 de 6.')).toBeInTheDocument()
  })

  it('hides a widget, lists it for showing again and restores the default', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar Incidentes recentes' }))
    expect(screen.queryByText('conteúdo incidents')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar Incidentes recentes' }))
    expect(screen.getByText('conteúdo incidents')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Restaurar padrão/ })).toBeDisabled()
  })

  it('reorders with buttons (touch alternative) and moves focus to the next handle after hiding', async () => {
    render(<Harness />)
    expect(screen.getByRole('button', { name: 'Mover Resumo da infraestrutura para cima' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Mover Maior pressão para cima' }))
    expect(order().slice(0, 3)).toEqual(['summary', 'pressure', 'attention'])
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar Incidentes recentes' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mover Servidores' })))
  })

  it('shows no editing controls outside customization mode', () => {
    render(<Harness editing={false} />)
    expect(screen.queryByRole('button', { name: /^Mover/ })).not.toBeInTheDocument()
    expect(screen.getByText('conteúdo servers')).toBeInTheDocument()
  })
})
