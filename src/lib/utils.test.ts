import { describe, expect, it } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  it('keeps a custom font size next to a colour (the shrunken critical figure)', () => {
    expect(cn('num text-metric', 'text-status-critical')).toBe('num text-metric text-status-critical')
    expect(cn('text-2xs text-muted-foreground')).toBe('text-2xs text-muted-foreground')
    expect(cn('text-md', 'text-foreground')).toBe('text-md text-foreground')
  })

  it('still resolves real conflicts', () => {
    expect(cn('text-sm', 'text-metric')).toBe('text-metric')
  })
})
