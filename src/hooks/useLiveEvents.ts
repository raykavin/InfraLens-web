import { useEffect, useState } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { apiUrl } from '@/api/client'
import type { KeyOperation } from '@/api/types'

/** Browser ↔ platform connection (not the availability of monitored servers). */
export type LiveStatus = 'connecting' | 'live' | 'reconnecting' | 'offline'

type ServerEvent = { type: string; server_id?: number; id?: string; data?: unknown }

// Which cached queries each event makes stale. Events only say what
// changed; the data is re-read through the REST API.
const invalidations: Record<string, (e: ServerEvent) => unknown[][]> = {
  'server.changed': (e) => [['servers'], ['server', e.server_id], ['overview'], ['credential'], ['server-tags']],
  'collection.recorded': (e) => [['servers'], ['server', e.server_id], ['overview'], ['history', e.server_id]],
  'alert.changed': (e) => [['alerts'], ['alert'], ['overview'], ['servers'], ['server', e.server_id]],
  'incident.changed': (e) => [['incidents'], ['overview'], ['server', e.server_id], ['history', e.server_id]],
  'credential.changed': () => [['credentials'], ['credential'], ['server']],
  'collector.heartbeat': () => [['system']],
  'docker.changed': (e) => [['containers'], ['container'], ['container-history'], ['server-docker', e.server_id], ['server', e.server_id]],
  'docker_collector.heartbeat': () => [['system']],
  'settings.changed': (e) => [['settings'], ['system'], ['server-settings', e.server_id]],
  'notification.changed': () => [['notification-deliveries'], ['notification-delivery']],
}

function apply(qc: QueryClient, e: ServerEvent) {
  if (e.type === 'key_operation.progress' && e.id) {
    qc.setQueryData(['key-operation', e.id], e.data as KeyOperation)
    return
  }
  for (const key of invalidations[e.type]?.(e) ?? []) {
    void qc.invalidateQueries({ queryKey: key.filter((k) => k !== undefined) })
  }
}

// Every event of the stream: "resync" starts each (re)connection and
// "session_expired" ends it.
const streamEvents = ['resync', 'session_expired', ...Object.keys(invalidations), 'key_operation.progress']

/** The name of the Web Lock and of the BroadcastChannel the tabs share. */
export const LIVE_EVENTS_CHANNEL = 'infra-lens:live-events'

/** What the tab holding the stream relays to the other tabs. */
type Relay =
  | { kind: 'event'; type: string; data: string } // an event of the stream
  | { kind: 'status'; status: LiveStatus } // the state of the stream
  | { kind: 'status?' } // a tab just opened asks for the state

type StatusUpdate = (prev: LiveStatus) => LiveStatus

/**
 * Opens the stream: emit receives each of its events (type and raw data),
 * report each change of its state. Returns what closes it.
 */
function openStream(emit: (type: string, data: string) => void, report: (update: StatusUpdate) => void): () => void {
  const source = new EventSource(apiUrl('/events'), { withCredentials: true })
  const onEvent = (msg: MessageEvent<string>) => {
    if (msg.type === 'resync') report(() => 'live')
    // The session ended (logout, expiry, a new password, a disabled account): stop reconnecting.
    if (msg.type === 'session_expired') source.close()
    emit(msg.type, msg.data)
  }
  for (const t of streamEvents) source.addEventListener(t, onEvent)
  // After a live period a dropped stream is "reconnecting": the data on screen may be stale until the resync.
  source.onerror = () =>
    report((prev) =>
      source.readyState === EventSource.CLOSED ? 'offline' : prev === 'live' || prev === 'reconnecting' ? 'reconnecting' : 'connecting',
    )
  return () => {
    for (const t of streamEvents) source.removeEventListener(t, onEvent)
    source.onerror = null
    source.close()
  }
}

/**
 * Subscribes to /api/v1/events. On every (re)connect the server sends
 * "resync" and all cached data is refetched, so nothing is missed while
 * offline. EventSource reconnects by itself.
 *
 * One stream serves every tab of the browser: over HTTP/1.1 a browser opens
 * at most 6 connections per host, shared by its tabs, and each stream holds
 * one for good, so a few tabs would leave none for the requests. The tab
 * holding the Web Lock keeps the stream and relays it on a BroadcastChannel;
 * when it closes, the next tab waiting for the lock opens the stream, whose
 * "resync" refetches everything in every tab. Without those APIs (Web Locks
 * needs a secure context: HTTPS, localhost or 127.0.0.1) each tab has its own.
 */
export function useLiveEvents(): LiveStatus {
  const qc = useQueryClient()
  const [status, setStatus] = useState<LiveStatus>('connecting')

  useEffect(() => {
    // An event of the stream in this tab, from its own stream or relayed.
    const receive = (type: string, data: string) => {
      if (type === 'resync') {
        void qc.invalidateQueries()
      } else if (type === 'session_expired') {
        // Re-reading the session takes the application to the login page.
        void qc.invalidateQueries({ queryKey: ['session'] })
      } else {
        try {
          apply(qc, JSON.parse(data) as ServerEvent)
        } catch {
          // A malformed event is ignored; the next resync repairs the cache.
        }
      }
    }

    const locks = 'locks' in navigator ? navigator.locks : undefined
    if (!locks || typeof BroadcastChannel === 'undefined') return openStream(receive, setStatus)

    const channel = new BroadcastChannel(LIVE_EVENTS_CHANNEL)
    const left = new AbortController()
    let leading = false
    let current: LiveStatus = 'connecting'
    const show = (s: LiveStatus) => {
      current = s
      setStatus(s)
    }
    channel.onmessage = ({ data: m }: MessageEvent<Relay>) => {
      if (leading) {
        if (m.kind === 'status?') channel.postMessage({ kind: 'status', status: current } satisfies Relay)
      } else if (m.kind === 'status') {
        show(m.status)
      } else if (m.kind === 'event') {
        receive(m.type, m.data)
      }
    }
    locks
      .request(LIVE_EVENTS_CHANNEL, { signal: left.signal }, () => {
        if (left.signal.aborted) return // granted as the tab was leaving
        leading = true
        const close = openStream(
          (type, data) => {
            receive(type, data)
            channel.postMessage({ kind: 'event', type, data } satisfies Relay)
          },
          (update) => {
            show(update(current))
            channel.postMessage({ kind: 'status', status: current } satisfies Relay)
          },
        )
        // Held while this tab shows the application; closing the page releases it too.
        return new Promise<void>((resolve) => {
          left.signal.addEventListener(
            'abort',
            () => {
              close()
              resolve()
            },
            { once: true },
          )
        })
      })
      .catch((err: unknown) => {
        // Left while waiting for the lock: there is nothing to release.
        if (!(err instanceof DOMException && err.name === 'AbortError')) throw err
      })
    channel.postMessage({ kind: 'status?' } satisfies Relay)

    return () => {
      left.abort()
      channel.close()
    }
  }, [qc])

  return status
}
