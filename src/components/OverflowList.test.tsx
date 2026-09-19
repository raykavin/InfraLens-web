import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OverflowList } from './OverflowList'

// jsdom has no layout: fake a list taller than its box.
const size = (prop: 'scrollHeight' | 'clientHeight', value: number) => vi.spyOn(HTMLElement.prototype, prop, 'get').mockReturnValue(value)

describe('OverflowList', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the cue while rows remain below and hides it at the end', () => {
    size('scrollHeight', 500)
    size('clientHeight', 100)
    render(
      <OverflowList>
        <li>linha</li>
      </OverflowList>,
    )
    expect(screen.getByText('mais abaixo')).toBeInTheDocument()
    const list = screen.getByRole('list')
    list.scrollTop = 400
    fireEvent.scroll(list)
    // Kept in place (no layout jump) but hidden at the end of the list.
    expect(screen.getByText('mais abaixo')).toHaveClass('invisible')
  })

  it('shows no cue when everything fits', () => {
    size('scrollHeight', 100)
    size('clientHeight', 100)
    render(
      <OverflowList>
        <li>linha</li>
      </OverflowList>,
    )
    expect(screen.queryByText('mais abaixo')).not.toBeInTheDocument()
  })
})
