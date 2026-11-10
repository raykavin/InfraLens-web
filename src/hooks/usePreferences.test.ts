import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fail, mockApi, ok } from '@/test/utils'
import { getPreference, loadPreferences, resetPreferences, retrySavePreferences, setPreference, usePreferenceSync } from './usePreferences'

type Values = Record<string, unknown>

/** The user's document on the server: GET returns it, PATCH merges into it (null removes). */
function account(initial: Values = {}) {
  const doc: { values: Values } = { values: { ...initial } }
  const patches: Values[] = []
  return {
    doc,
    patches,
    routes: {
      'GET /account/preferences': () => ok({ values: { ...doc.values }, updated_at: null }),
      'PATCH /account/preferences': (body: unknown) => {
        const patch = (body as { values: Values }).values
        patches.push(patch)
        for (const [k, v] of Object.entries(patch)) {
          if (v === null) delete doc.values[k]
          else doc.values[k] = v
        }
        return ok({ values: { ...doc.values }, updated_at: '2026-02-01T10:00:00Z' })
      },
    },
  }
}

/** This browser as a new page load finds it. */
function browserHas(entries: Record<string, string>) {
  for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v)
  resetPreferences()
}

const settle = () => new Promise((r) => setTimeout(r, 600)) // longer than the save delay

describe('preferences', () => {
  it('shows the account values over this browser’s copy and saves changes in one request', async () => {
    browserHas({ 'infra-lens:preferences': JSON.stringify({ owner: 1, migrated: true, values: { theme: 'light' } }) })
    expect(getPreference('theme')).toBe('light') // first paint, before the account answers
    const acc = account({ theme: 'dark' })
    mockApi(acc.routes)

    await loadPreferences(1)
    expect(getPreference('theme')).toBe('dark')
    setPreference('overview.view', 'table')
    setPreference('charts.period', '7d')
    await waitFor(() => expect(acc.patches).toEqual([{ 'overview.view': 'table', 'charts.period': '7d' }]))
    expect(acc.doc.values).toEqual({ theme: 'dark', 'overview.view': 'table', 'charts.period': '7d' })
  })

  it('carries this browser’s earlier choices to the account once, without overwriting it', async () => {
    browserHas({ 'infra-lens:theme': 'dark', 'infra-lens:overview.view': 'table' })
    const acc = account({ 'overview.view': 'grid' })
    mockApi(acc.routes)

    await loadPreferences(1)
    expect(getPreference('overview.view')).toBe('grid')
    await waitFor(() => expect(acc.patches).toEqual([{ theme: 'dark' }]))
    await waitFor(() => expect(localStorage.getItem('infra-lens:theme')).toBeNull()) // only once the account has it

    resetPreferences() // next page load in this browser
    await loadPreferences(1)
    await settle()
    expect(acc.patches).toHaveLength(1)
  })

  it('never shows or uploads a copy left by another user of this browser', async () => {
    browserHas({ 'infra-lens:preferences': JSON.stringify({ owner: 2, migrated: true, values: { theme: 'dark' } }) })
    const acc = account()
    mockApi(acc.routes)

    await loadPreferences(1)
    expect(getPreference('theme')).toBeUndefined()
    await settle()
    expect(acc.patches).toHaveLength(0)
  })

  it('keeps a change made while another is being saved, one request at a time', async () => {
    const acc = account()
    let release: (() => void) | undefined
    let open = 0
    let overlapped = false
    mockApi({
      ...acc.routes,
      'PATCH /account/preferences': async (body) => {
        overlapped ||= open > 0
        open++
        if (acc.patches.length === 0) await new Promise<void>((r) => (release = r)) // the first save is slow
        open--
        return acc.routes['PATCH /account/preferences'](body)
      },
    })
    await loadPreferences(1)

    setPreference('theme', 'dark')
    await waitFor(() => expect(release).toBeDefined()) // the first save is in flight
    setPreference('charts.period', '7d')
    await settle() // its save is due, but waits for the first one
    release?.()
    await waitFor(() => expect(acc.doc.values).toEqual({ theme: 'dark', 'charts.period': '7d' }))
    expect(overlapped).toBe(false)
    expect(getPreference('theme')).toBe('dark')
    expect(getPreference('charts.period')).toBe('7d')
  })

  it('does not let an older copy of the account replace a newer one', async () => {
    const acc = account()
    mockApi(acc.routes)
    await loadPreferences(1)
    setPreference('theme', 'dark')
    await waitFor(() => expect(acc.doc.values).toEqual({ theme: 'dark' }))
    await waitFor(() => expect(getPreference('theme')).toBe('dark'))

    // A read that the server answered before that save (e.g. a reload on focus).
    mockApi({ ...acc.routes, 'GET /account/preferences': () => ok({ values: {}, updated_at: '2026-01-15T10:00:00Z' }) })
    await loadPreferences(1)
    expect(getPreference('theme')).toBe('dark')
  })

  it('keeps a change that failed to save for a retry, and drops one the API refuses', async () => {
    const acc = account()
    let reply: 'down' | 'refuse' | 'ok' = 'down'
    mockApi({
      ...acc.routes,
      'PATCH /account/preferences': (body) =>
        reply === 'down'
          ? fail(503, [{ code: 'ERR_UNAVAILABLE', message: 'unavailable' }])
          : reply === 'refuse'
            ? fail(400, [{ code: 'invalid_field', message: 'invalid preference key', details: { field: 'values' } }])
            : acc.routes['PATCH /account/preferences'](body),
    })
    const sync = renderHook(() => usePreferenceSync())
    await loadPreferences(1)

    setPreference('theme', 'dark')
    await waitFor(() => expect(sync.result.current.status).toBe('error'))
    reply = 'ok'
    retrySavePreferences()
    await waitFor(() => expect(sync.result.current.status).toBe('saved'))
    expect(acc.doc.values).toEqual({ theme: 'dark' })

    reply = 'refuse'
    setPreference('overview.view', 'table')
    await waitFor(() => expect(sync.result.current.status).toBe('rejected'))
    reply = 'ok'
    setPreference('charts.period', '7d')
    await waitFor(() => expect(acc.doc.values).toEqual({ theme: 'dark', 'charts.period': '7d' }))
  })
})
