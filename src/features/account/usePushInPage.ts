import { useEffect, useRef } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { api } from '@/api/client'
import type { AlertDetail } from '@/api/types'
import { useCan } from '@/features/auth/hooks'
import { useHasUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { alertKindLabel } from '@/lib/labels'
import { refreshPushToken } from './push'

/** A push notice the service worker offers to the open page (public/sw.js). */
export type PageNotice = {
  title: string
  body: string
  url: string
  tag: string
  test: boolean
  actions: { action: string; title: string; url: string }[]
  alert_id: number | null
  server_id: number | null
  event: string
  severity: string
}

type WorkerMessage = { type: 'push'; notice: PageNotice } | { type: 'navigate'; url: string }

/** A route of this application; anything else (another origin, "//host") is refused. */
function asRoute(v: unknown): string | null {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : null
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const id = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : null)

/** Narrows what the service worker posted; it is checked there too, but the page trusts only what it reads. */
function readMessage(data: unknown): WorkerMessage | null {
  if (typeof data !== 'object' || data === null) return null
  const m = data as Record<string, unknown>
  if (m.type === 'infra-lens/navigate') {
    const url = asRoute(m.url)
    return url ? { type: 'navigate', url } : null
  }
  if (m.type !== 'infra-lens/push' || typeof m.notice !== 'object' || m.notice === null) return null
  const n = m.notice as Record<string, unknown>
  const actions = (Array.isArray(n.actions) ? (n.actions as unknown[]) : []).flatMap((a) => {
    if (typeof a !== 'object' || a === null) return []
    const { action, title, url } = a as Record<string, unknown>
    const path = asRoute(url)
    return str(action) && str(title) && path ? [{ action: str(action), title: str(title), url: path }] : []
  })
  return {
    type: 'push',
    notice: {
      title: str(n.title) || 'infra-lens',
      body: str(n.body),
      url: asRoute(n.url) ?? '/',
      tag: str(n.tag),
      test: n.test === true,
      actions,
      alert_id: id(n.alert_id),
      server_id: id(n.server_id),
      event: str(n.event),
      severity: str(n.severity),
    },
  }
}

function toastKind(n: PageNotice) {
  if (n.test) return toast.info
  if (n.event === 'alert.resolved') return toast.success
  if (n.event === 'alert.lowered') return toast.info
  return n.severity === 'critical' ? toast.error : toast.warning
}

type Show = {
  notice: PageNotice
  navigate: (url: string) => void
  qc: QueryClient
  canReadAlerts: boolean
}

/**
 * Shows a notice as a toast with its actions. The push itself is generic;
 * the page, signed in, adds the alert's server and message when the user
 * can read alerts.
 */
function showNotice({ notice, navigate, qc, canReadAlerts }: Show) {
  const [first, second] = notice.actions.length > 0 ? notice.actions : notice.url !== '/' ? [{ action: 'open', title: 'Abrir', url: notice.url }] : []
  const toastId = `push:${notice.tag || `${Date.now()}`}`
  const show = (description: string) =>
    toastKind(notice)(notice.title, {
      id: toastId,
      description,
      duration: notice.severity === 'critical' ? 30_000 : 10_000,
      action: first ? { label: first.title, onClick: () => navigate(first.url) } : undefined,
      cancel: second ? { label: second.title, onClick: () => navigate(second.url) } : undefined,
    })
  show(notice.body)
  if (notice.alert_id === null || !canReadAlerts) return
  const alertId = notice.alert_id
  qc.fetchQuery({ queryKey: ['alert', alertId], queryFn: ({ signal }) => api.get<AlertDetail>(`/alerts/${alertId}`, signal) })
    .then(({ alert: a }) => {
      const server = a.server?.name ?? `Servidor #${a.server_id}`
      show(`${server} · ${a.message || alertKindLabel(a.kind)}`)
    })
    .catch(() => undefined) // the generic text stays
}

/**
 * Push in the open page: takes the notices the service worker offers while
 * the page is visible (a toast instead of a system notification), goes
 * where a clicked notification points unless a form has unsaved edits (the
 * worker then opens a new window), and keeps this browser's token current.
 */
export function usePushInPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const can = useCan()
  const editing = useHasUnsavedChanges()
  const state = useRef({ editing, canReadAlerts: false })
  useEffect(() => {
    state.current = { editing, canReadAlerts: can('alerts:read') }
  })

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker
    const onMessage = (event: MessageEvent<unknown>) => {
      const reply = event.ports[0]
      const msg = readMessage(event.data)
      if (!msg || !reply) return
      if (msg.type === 'navigate') {
        if (state.current.editing) {
          reply.postMessage('busy')
          return
        }
        void navigate(msg.url)
        reply.postMessage('navigated')
        return
      }
      reply.postMessage('shown')
      showNotice({ notice: msg.notice, navigate: (url) => void navigate(url), qc, canReadAlerts: state.current.canReadAlerts })
    }
    sw.addEventListener('message', onMessage)
    return () => sw.removeEventListener('message', onMessage)
  }, [navigate, qc])

  useEffect(() => {
    refreshPushToken()
      .then((changed) => {
        if (changed) void qc.invalidateQueries({ queryKey: ['push'] })
      })
      .catch(() => undefined) // best effort: tried again at the next visit
  }, [qc])
}
