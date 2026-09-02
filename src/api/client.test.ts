import { describe, expect, it, vi } from 'vitest'
import { ApiError, api, errorMessage, translateFieldMessage } from './client'

const respond = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

describe('api client', () => {
  it('unwraps the envelope and sends cookies with the CSRF header on mutations', async () => {
    document.cookie = 'csrf_token=abc123'
    const fetchMock = respond(200, { success: true, data: { id: 7 } })
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.post('/servers', { name: 'x' })).resolves.toEqual({ id: 7 })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(new URL(url, 'http://localhost').pathname).toBe('/api/v1/servers')
    expect(init.credentials).toBe('include')
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('abc123')
  })

  it('does not send the CSRF header on GET', async () => {
    const fetchMock = respond(200, { success: true, data: [] })
    vi.stubGlobal('fetch', fetchMock)
    await api.get('/servers/tags')
    const init = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init[1].headers as Record<string, string>)['X-CSRF-Token']).toBeUndefined()
  })

  it('maps field errors and general messages', async () => {
    vi.stubGlobal(
      'fetch',
      respond(400, {
        success: false,
        errors: [
          { code: 'invalid_field', message: 'Host is invalid', details: { field: 'host' } },
          { code: 'conflict', message: 'Name already used' },
        ],
      }),
    )
    const err = await api.post('/servers', {}).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    const e = err as ApiError
    expect(e.status).toBe(400)
    expect(e.fieldErrors()).toEqual({ host: 'Host is invalid' })
    expect(e.generalMessages()).toEqual(['Name already used'])
    expect(e.hasCode('conflict')).toBe(true)
  })

  it('translates known field validation messages to Portuguese and passes others through', () => {
    expect(translateFieldMessage('is required')).toBe('Obrigatório')
    expect(translateFieldMessage('must have at most 120 characters')).toBe('Use no máximo 120 caracteres')
    expect(translateFieldMessage('must be a valid Linux user name')).toBe('Informe um nome de usuário Linux válido')
    expect(translateFieldMessage('Host is invalid')).toBe('Host is invalid')
  })

  it('hides server error details and reports network failures', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', respond(500, { success: false, errors: [{ code: 'internal', message: 'pq: secret detail' }] }))
    const server = await api.get('/overview').catch((e: unknown) => e)
    expect(errorMessage(server)).not.toContain('secret')

    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    const network = await api.get('/overview').catch((e: unknown) => e)
    expect((network as ApiError).kind).toBe('network')
    expect(errorMessage(network)).toMatch(/contatar/)
  })

  it('rethrows aborts untouched so cancelled queries stay silent', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new DOMException('aborted', 'AbortError'))))
    await expect(api.get('/overview')).rejects.toMatchObject({ name: 'AbortError' })
  })
})
