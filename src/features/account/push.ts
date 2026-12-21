import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { appPath, basePath } from '@/lib/basePath'
import type { PushDevice, PushFirebase, PushStatus, PushSubscribeRequest, PushTestResult } from '@/api/types'

/** Thrown when the user did not grant the notification permission. */
export const PERMISSION_NOT_GRANTED = 'push permission not granted'

/** Thrown when Firebase Messaging can't run in this browser (firebaseMessaging.ts). */
export const PUSH_UNSUPPORTED = 'firebase messaging unsupported'

/** Why push can't be offered in this browser, or null when it can. */
export function pushUnsupported(): 'insecure' | 'unsupported' | null {
  if (!window.isSecureContext) return 'insecure'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return null
}

export function usePushStatus() {
  return useQuery({ queryKey: ['push'], queryFn: ({ signal }) => api.get<PushStatus>('/account/push', signal) })
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

// What this browser remembers of its push registration: the SHA-256 of its
// FCM token (never the token, which only the API keeps, encrypted) and when
// the token was last checked with Firebase.
const LOCAL_KEY = 'infra-lens.push'
type LocalPush = { token_sha256: string; checked_at: number }

function readLocal(): LocalPush | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? 'null')
    if (typeof v !== 'object' || v === null) return null
    const { token_sha256, checked_at } = v as Record<string, unknown>
    if (typeof token_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(token_sha256) || typeof checked_at !== 'number') return null
    return { token_sha256, checked_at }
  } catch {
    return null
  }
}

function writeLocal(token_sha256: string) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ token_sha256, checked_at: Date.now() }))
  } catch {
    // Storage full or blocked: this browser won't recognize itself among the devices.
  }
}

function clearLocal() {
  try {
    localStorage.removeItem(LOCAL_KEY)
  } catch {
    // Nothing to clear.
  }
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** SHA-256 of this browser's FCM token while it still has a push subscription (null otherwise), to find it among the devices. */
export function useLocalPush(enabled: boolean) {
  return useQuery({
    queryKey: ['push', 'local'],
    queryFn: async () => ((await currentSubscription()) ? (readLocal()?.token_sha256 ?? null) : null),
    enabled,
  })
}

function deviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Navegador'
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /CrOS/.test(ua)
            ? 'ChromeOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : ''
  return os ? `${browser} · ${os}` : browser
}

function base64UrlBytes(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0))
}

function sameKey(current: ArrayBuffer | null, key: Uint8Array): boolean {
  if (!current || current.byteLength !== key.length) return false
  const a = new Uint8Array(current)
  return a.every((v, i) => v === key[i])
}

/**
 * This browser's FCM token. A push subscription made with another key (the
 * former Web Push, or a Firebase project whose key changed) would never
 * receive anything, so it goes first and Firebase makes a new one.
 */
async function browserToken(config: PushFirebase, reg: ServiceWorkerRegistration): Promise<string> {
  const sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub.options.applicationServerKey, base64UrlBytes(config.vapid_key))) await sub.unsubscribe()
  const { obtainPushToken } = await import('./firebaseMessaging')
  return obtainPushToken(config, reg)
}

/** Permission, service worker and FCM token of this browser; only ever run from the user's click. */
async function registerBrowser(config: PushFirebase): Promise<string> {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error(PERMISSION_NOT_GRANTED)
  await navigator.serviceWorker.register(appPath('sw.js'), { scope: basePath() })
  return browserToken(config, await navigator.serviceWorker.ready)
}

export function useEnablePush() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (config: PushFirebase) => {
      const before = readLocal()
      const token = await registerBrowser(config)
      const hash = await sha256Hex(token)
      const body: PushSubscribeRequest = { token, label: deviceLabel(navigator.userAgent) }
      // Firebase replaced the token this browser had: its old device goes.
      if (before && before.token_sha256 !== hash) body.previous_token_sha256 = before.token_sha256
      try {
        const device = await api.post<PushDevice>('/account/push/subscriptions', body)
        writeLocal(hash)
        return device
      } catch (err) {
        // Refused (device limit, invalid): don't leave a registration the platform doesn't know about.
        if (!before) await (await currentSubscription())?.unsubscribe().catch(() => undefined)
        throw err
      }
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['push'] }),
  })
}

/**
 * Stops this browser from receiving push: what it remembers and its push
 * subscription go. FCM then reports the token gone at its next use, and
 * Firebase replaces it the next time push is enabled here.
 */
async function forgetBrowser() {
  clearLocal()
  await (await currentSubscription())?.unsubscribe()
}

/** Revokes a device; when it is this browser, its subscription goes too. */
export function useRevokePush() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, here }: { id: number; here: boolean }) => {
      await api.del(`/account/push/subscriptions/${id}`)
      if (here) await forgetBrowser()
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['push'] }),
  })
}

export function useTestPush() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<PushTestResult>(`/account/push/subscriptions/${id}/test`),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['push'] }),
  })
}

/** How often a browser with push asks Firebase whether its token changed. */
export const TOKEN_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000

let refreshing: Promise<boolean> | null = null

/**
 * Keeps this browser's token current, at most once a day: Firebase
 * replaces tokens from time to time, and the platform would keep sending to
 * the old one. Runs only where the signed-in user enabled push themselves
 * (this browser's token is among their devices) and the permission still
 * stands; a browser enabled by someone else is left alone. Resolves true
 * when the token changed.
 */
export function refreshPushToken(): Promise<boolean> {
  // One check at a time (StrictMode and several layouts mount it twice).
  refreshing ??= checkToken().finally(() => (refreshing = null))
  return refreshing
}

async function checkToken(): Promise<boolean> {
  if (pushUnsupported() || Notification.permission !== 'granted') return false
  const local = readLocal()
  if (!local || Date.now() - local.checked_at < TOKEN_CHECK_INTERVAL_MS) return false
  const status = await api.get<PushStatus>('/account/push')
  const device = status.devices.find((d) => d.token_sha256 === local.token_sha256)
  const reg = await navigator.serviceWorker.getRegistration()
  if (!status.firebase || !device || !reg) return false
  const token = await browserToken(status.firebase, reg)
  const hash = await sha256Hex(token)
  if (hash !== local.token_sha256) {
    const body: PushSubscribeRequest = { token, previous_token_sha256: local.token_sha256, label: device.label }
    await api.post<PushDevice>('/account/push/subscriptions', body)
  }
  writeLocal(hash)
  return hash !== local.token_sha256
}

/**
 * At sign-out (best effort): this browser stops receiving the signed-in
 * user's notifications, so the next person on it doesn't get them.
 */
export async function disablePushHere(): Promise<void> {
  if (pushUnsupported()) return
  const local = readLocal()
  const sub = await currentSubscription()
  if (!local && !sub) return
  try {
    if (local) {
      const status = await api.get<PushStatus>('/account/push')
      const device = status.devices.find((d) => d.token_sha256 === local.token_sha256)
      if (device) await api.del(`/account/push/subscriptions/${device.id}`)
    }
  } finally {
    await forgetBrowser()
  }
}
