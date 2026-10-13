import { describe, expect, it } from 'vitest'
import type { Alert } from '@/api/types'
import { alertHref, alertScope, alertSeconds, alertValue } from './alerts'

const base: Alert = {
  id: 1,
  server: null,
  server_id: 7,
  kind: 'disk',
  resource: '/',
  severity: 'critical',
  status: 'open',
  value: 93.5,
  threshold: 90,
  message: '',
  opened_at: '2026-06-01T12:00:00Z',
  last_seen_at: '2026-06-01T12:05:00Z',
  resolved_at: null,
  resolution: '',
  container_id: null,
}
const now = Date.parse('2026-06-01T13:00:00Z')

describe('alert helpers', () => {
  it('formats the value with the unit of its kind', () => {
    expect(alertValue(base)).toMatch(/%.*limite.*%/)
    expect(alertValue({ ...base, kind: 'container_restarts', value: 4, threshold: 3 })).toMatch(/4 reinícios \/ limite 3/)
    expect(alertValue({ ...base, kind: 'container_stopped' })).toBe('—')
  })

  it('measures open alerts until now and resolved ones until resolution', () => {
    expect(alertSeconds(base, now)).toBe(3600)
    expect(alertSeconds({ ...base, resolved_at: '2026-06-01T12:10:00Z' }, now)).toBe(600)
  })

  it('separates host failures from container impact and links to the right place', () => {
    expect(alertScope(base)).toBe('host')
    expect(alertScope({ ...base, kind: 'container_cpu' })).toBe('container')
    expect(alertHref(base, now)).toMatch(/^\/servers\/7\?tab=metrics&range=custom&from=/)
    expect(alertHref({ ...base, kind: 'container_cpu', container_id: 42 }, now)).toMatch(/^\/containers\/42\?range=custom/)
    expect(alertHref({ ...base, kind: 'unavailable' }, now)).toBe('/servers/7?tab=incidents')
  })
})
