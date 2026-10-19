import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLiveEvents } from './useLiveEvents'

/** The browser's EventSource: the streams opened and what the server sends through them. */
class FakeEventSource {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2
  static opened: FakeEventSource[] = []
  readyState = FakeEventSource.CONNECTING
  onerror: (() => void) | null = null
  private listeners = new Map<string, Set<(e: MessageEvent<string>) => void>>()
  readonly url: string

  constructor(url: string) {
    this.url = url
    FakeEventSource.opened.push(this)
  }
  addEventListener(type: string, fn: (e: MessageEvent<string>) => void) {
    this.listeners.set(type, (this.listeners.get(type) ?? new Set()).add(fn))
  }
  removeEventListener(type: string, fn: (e: MessageEvent<string>) => void) {
    this.listeners.get(type)?.delete(fn)
  }
  close() {
    this.readyState = FakeEventSource.CLOSED
  }
  get closed() {
    return this.readyState === FakeEventSource.CLOSED
  }
  /** The server sends an event. */
  send(type: string, data: unknown = '') {
    this.readyState = FakeEventSource.OPEN
    const msg = new MessageEvent(type, { data: typeof data === 'string' ? data : JSON.stringify(data) })
    for (const fn of this.listeners.get(type) ?? []) fn(msg)
  }
  /** The connection drops; the browser retries it. */
  drop() {
    this.readyState = FakeEventSource.CONNECTING
    this.onerror?.()
  }
}

/** Channels of the same name deliver each message to the others, asynchronously, as the browser does. */
class FakeBroadcastChannel {
  static open = new Set<FakeBroadcastChannel>()
  onmessage: ((e: MessageEvent) => void) | null = null
  readonly name: string

  constructor(name: string) {
    this.name = name
    FakeBroadcastChannel.open.add(this)
  }
  postMessage(data: unknown) {
    const copy: unknown = structuredClone(data)
    for (const other of FakeBroadcastChannel.open) {
      if (other === this || other.name !== this.name) continue
      queueMicrotask(() => {
        if (FakeBroadcastChannel.open.has(other)) other.onmessage?.(new MessageEvent('message', { data: copy }))
      })
    }
  }
  close() {
    FakeBroadcastChannel.open.delete(this)
  }
}

/** The browser's Web Locks for one lock: granted in the order asked, released when the callback's promise settles. */
function fakeLocks() {
  const waiting: (() => void)[] = []
  let held = false
  const next = () => {
    if (!held) waiting.shift()?.()
  }
  return {
    request(_name: string, options: { signal?: AbortSignal }, callback: () => unknown) {
      return new Promise((resolve, reject) => {
        const grant = () => {
          held = true
          Promise.resolve()
            .then(callback)
            .then(resolve, reject)
            .finally(() => {
              held = false
              next()
            })
        }
        waiting.push(grant)
        options.signal?.addEventListener(
          'abort',
          () => {
            const i = waiting.indexOf(grant)
            if (i < 0) return
            waiting.splice(i, 1)
            reject(new DOMException('The request was aborted.', 'AbortError'))
          },
          { once: true },
        )
        next()
      })
    },
  }
}

/** A tab of the application: its own cache, with a few queries already read. */
function openTab() {
  const qc = new QueryClient()
  qc.setQueryData(['servers'], [])
  qc.setQueryData(['alerts'], [])
  qc.setQueryData(['session'], {})
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: qc }, children)
  return { qc, ...renderHook(() => useLiveEvents(), { wrapper }) }
}

const stale = (qc: QueryClient, key: string) => qc.getQueryState([key])?.isInvalidated

beforeEach(() => {
  FakeEventSource.opened = []
  FakeBroadcastChannel.open.clear()
  vi.stubGlobal('EventSource', FakeEventSource)
  vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel)
})

afterEach(() => {
  delete (navigator as { locks?: unknown }).locks
})

describe('useLiveEvents with Web Locks', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'locks', { value: fakeLocks(), configurable: true })
  })

  it('opens one stream for all the tabs and refreshes every tab with its events', async () => {
    const first = openTab()
    const second = openTab()
    await waitFor(() => expect(FakeEventSource.opened).toHaveLength(1))
    const stream = FakeEventSource.opened[0]
    expect(stream.url).toContain('/events')

    act(() => stream.send('resync'))
    await waitFor(() => expect(second.result.current).toBe('live'))
    expect(first.result.current).toBe('live')
    expect(stale(first.qc, 'servers')).toBe(true)
    expect(stale(second.qc, 'alerts')).toBe(true)

    for (const tab of [first, second]) tab.qc.setQueryData(['servers'], [])
    act(() => stream.send('server.changed', { type: 'server.changed', server_id: 7 }))
    await waitFor(() => expect(stale(second.qc, 'servers')).toBe(true))
    expect(stale(first.qc, 'servers')).toBe(true)
    expect(stale(second.qc, 'alerts')).toBe(true) // still stale from the resync, untouched by this event
    expect(FakeEventSource.opened).toHaveLength(1)
  })

  it('shows the state of the stream in a tab opened later and when the connection drops', async () => {
    const first = openTab()
    await waitFor(() => expect(FakeEventSource.opened).toHaveLength(1))
    act(() => FakeEventSource.opened[0].send('resync'))

    const later = openTab()
    await waitFor(() => expect(later.result.current).toBe('live'))

    act(() => FakeEventSource.opened[0].drop())
    expect(first.result.current).toBe('reconnecting')
    await waitFor(() => expect(later.result.current).toBe('reconnecting'))
    expect(FakeEventSource.opened).toHaveLength(1)
  })

  it('moves the stream to another tab when the tab holding it closes', async () => {
    const first = openTab()
    const second = openTab()
    await waitFor(() => expect(FakeEventSource.opened).toHaveLength(1))

    first.unmount()
    expect(FakeEventSource.opened[0].closed).toBe(true)
    await waitFor(() => expect(FakeEventSource.opened).toHaveLength(2))

    act(() => FakeEventSource.opened[1].send('resync'))
    expect(second.result.current).toBe('live')
    expect(stale(second.qc, 'servers')).toBe(true)
  })

  it('applies the progress of a key operation and the end of the session in every tab', async () => {
    const first = openTab()
    const second = openTab()
    await waitFor(() => expect(FakeEventSource.opened).toHaveLength(1))
    const stream = FakeEventSource.opened[0]

    const progress = { id: 'op-1', status: 'running' }
    act(() => stream.send('key_operation.progress', { type: 'key_operation.progress', id: 'op-1', data: progress }))
    await waitFor(() => expect(second.qc.getQueryData(['key-operation', 'op-1'])).toEqual(progress))
    expect(first.qc.getQueryData(['key-operation', 'op-1'])).toEqual(progress)

    act(() => stream.send('session_expired'))
    expect(stream.closed).toBe(true)
    await waitFor(() => expect(stale(second.qc, 'session')).toBe(true))
    expect(stale(first.qc, 'session')).toBe(true)
  })

  it('releases the stream when the only tab closes', async () => {
    const tab = openTab()
    await waitFor(() => expect(FakeEventSource.opened).toHaveLength(1))
    tab.unmount()
    expect(FakeEventSource.opened[0].closed).toBe(true)
    expect(FakeBroadcastChannel.open.size).toBe(0)
  })
})

describe('useLiveEvents without Web Locks', () => {
  beforeEach(() => {
    // as outside a secure context, where the browser has no navigator.locks
    Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true })
  })

  it('gives each tab a stream of its own', () => {
    const first = openTab()
    const second = openTab()
    expect(FakeEventSource.opened).toHaveLength(2)

    act(() => FakeEventSource.opened[1].send('resync'))
    expect(second.result.current).toBe('live')
    expect(stale(second.qc, 'servers')).toBe(true)
    expect(first.result.current).toBe('connecting')
    expect(stale(first.qc, 'servers')).toBe(false)

    first.unmount()
    expect(FakeEventSource.opened[0].closed).toBe(true)
    expect(FakeEventSource.opened[1].closed).toBe(false)
  })
})
