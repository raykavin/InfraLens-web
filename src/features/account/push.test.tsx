import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PushDevice, PushFirebase } from '@/api/types'
import { loadPreferences } from '@/hooks/usePreferences'
import { fail, mockApi, ok, renderWithProviders } from '@/test/utils'
import { obtainPushToken } from './firebaseMessaging'
import { disablePushHere, refreshPushToken, TOKEN_CHECK_INTERVAL_MS } from './push'
import { PushDevices } from './PushDevices'

// Firebase is never loaded: the token comes from this mock.
vi.mock('./firebaseMessaging', () => ({ obtainPushToken: vi.fn() }))

const keyBytes = new Uint8Array(65).fill(4)
const vapidKey = btoa(String.fromCharCode(...keyBytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const firebase: PushFirebase = {
  api_key: 'AIza-test',
  project_id: 'infra-lens-test',
  messaging_sender_id: '1234',
  app_id: '1:1234:web:abcd',
  vapid_key: vapidKey,
}
const LOCAL_KEY = 'infra-lens.push'

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function device(id: number, label: string, token: string): Promise<PushDevice> {
  return {
    id,
    label,
    token_sha256: await sha256(token),
    created_at: '2026-12-01T10:00:00Z',
    last_success_at: null,
    last_failure_at: null,
    last_error: '',
  }
}

/** What this browser remembers after enabling push with that token, checked at `checkedAt`. */
async function remember(token: string, checkedAt = Date.now()) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify({ token_sha256: await sha256(token), checked_at: checkedAt }))
}

/**
 * A browser with the Push API and a service worker; Firebase answers
 * `token` and leaves a subscription made with the platform's key. No real
 * service worker, push service or Firebase is involved.
 */
function fakeBrowser({
  answer = 'granted',
  permission = 'default',
  subscribed,
  token = 'fcm-token-1',
}: { answer?: NotificationPermission; permission?: NotificationPermission; subscribed?: Uint8Array; token?: string } = {}) {
  const unsubscribed: string[] = []
  let made = 0
  const subscription = (key: Uint8Array) => {
    const endpoint = `https://push.example.com/${++made}`
    return {
      endpoint,
      options: { applicationServerKey: key.buffer },
      unsubscribe: async () => {
        unsubscribed.push(endpoint)
        current = null
        return true
      },
    }
  }
  let current: ReturnType<typeof subscription> | null = subscribed ? subscription(subscribed) : null
  const pushManager = { getSubscription: async () => current }
  const registration = { pushManager }
  vi.mocked(obtainPushToken).mockImplementation(async () => {
    current ??= subscription(keyBytes)
    return token
  })
  const notification = {
    permission,
    requestPermission: vi.fn(async () => (notification.permission = answer)),
  }
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', notification)
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: vi.fn(async () => registration), ready: Promise.resolve(registration), getRegistration: async () => registration },
  })
  return { notification, registration, unsubscribed }
}

beforeEach(() => {
  vi.mocked(obtainPushToken).mockReset()
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('Notificações no navegador', () => {
  it('explains when this browser cannot receive push and still lists the devices', async () => {
    vi.stubGlobal('isSecureContext', false)
    const devices = [await device(1, 'Firefox · Linux', 'fcm-a')]
    mockApi({ 'GET /account/push': () => ok({ enabled: true, firebase, devices }) })
    renderWithProviders(<PushDevices />, '/account')

    expect(await screen.findByText(/exigem conexão segura/)).toBeInTheDocument()
    expect(screen.getByText('Firefox · Linux')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ativar neste navegador' })).not.toBeInTheDocument()
  })

  it('says when the platform has no Firebase and offers nothing to enable', async () => {
    fakeBrowser()
    mockApi({ 'GET /account/push': () => ok({ enabled: false, firebase: null, devices: [] }) })
    renderWithProviders(<PushDevices />, '/account')

    expect(await screen.findByText(/não estão configuradas nesta plataforma/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ativar neste navegador' })).not.toBeInTheDocument()
  })

  it('registers with Firebase only after the user clicks and allows it, keeping just the token hash', async () => {
    const browser = fakeBrowser()
    const bodies: unknown[] = []
    const created = await device(5, 'Chrome · Linux', 'fcm-token-1')
    let devices: PushDevice[] = []
    mockApi({
      'GET /account/push': () => ok({ enabled: true, firebase, devices }),
      'POST /account/push/subscriptions': (body) => {
        bodies.push(body)
        devices = [created]
        return { status: 201, body: { success: true, data: created } }
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    const enable = await screen.findByRole('button', { name: 'Ativar neste navegador' })
    expect(browser.notification.requestPermission).not.toHaveBeenCalled()
    await user.click(enable)

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toEqual({ token: 'fcm-token-1', label: expect.any(String) })
    expect(obtainPushToken).toHaveBeenCalledWith(firebase, browser.registration)
    expect(await screen.findByText('Notificações ativadas neste navegador.')).toBeInTheDocument()
    expect(within(screen.getByRole('listitem')).getByText('Este navegador')).toBeInTheDocument()
    const stored = localStorage.getItem(LOCAL_KEY) ?? ''
    expect(stored).toContain(await sha256('fcm-token-1'))
    expect(stored).not.toContain('fcm-token-1')
  })

  it('does not register when the permission is refused', async () => {
    fakeBrowser({ answer: 'denied' })
    mockApi({ 'GET /account/push': () => ok({ enabled: true, firebase, devices: [] }) })
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    await user.click(await screen.findByRole('button', { name: 'Ativar neste navegador' }))
    expect(await screen.findByText(/bloqueadas para este site/)).toBeInTheDocument()
    expect(screen.getAllByText(/bloqueadas/)).toHaveLength(1)
    expect(obtainPushToken).not.toHaveBeenCalled()
  })

  it('drops a subscription made with another key before Firebase registers the browser', async () => {
    const browser = fakeBrowser({ subscribed: new Uint8Array(65).fill(9) })
    mockApi({
      'GET /account/push': () => ok({ enabled: true, firebase, devices: [] }),
      'POST /account/push/subscriptions': async () => ({ status: 201, body: { success: true, data: await device(1, 'Chrome', 'fcm-token-1') } }),
    })
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    await user.click(await screen.findByRole('button', { name: 'Ativar neste navegador' }))
    await waitFor(() => expect(obtainPushToken).toHaveBeenCalled())
    expect(browser.unsubscribed).toEqual(['https://push.example.com/1'])
  })

  it('offers a retry when the devices cannot be loaded', async () => {
    vi.stubGlobal('isSecureContext', false)
    let calls = 0
    const devices = [await device(1, 'Firefox · Linux', 'fcm-a')]
    mockApi({
      'GET /account/push': () =>
        ++calls === 1 ? fail(500, [{ code: 'ERR_INTERNAL', message: 'Internal error' }]) : ok({ enabled: true, firebase, devices }),
    })
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    await user.click(await screen.findByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Firefox · Linux')).toBeInTheDocument()
  })

  it('explains the device limit and drops the registration it just made', async () => {
    const browser = fakeBrowser()
    mockApi({
      'GET /account/push': () => ok({ enabled: true, firebase, devices: [] }),
      'POST /account/push/subscriptions': () =>
        fail(409, [{ code: 'ERR_TOO_MANY_DEVICES', message: 'The push device limit was reached; revoke a device first' }]),
    })
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    await user.click(await screen.findByRole('button', { name: 'Ativar neste navegador' }))
    expect(await screen.findByText(/atingiu o limite de navegadores/)).toBeInTheDocument()
    expect(browser.unsubscribed).toEqual(['https://push.example.com/1'])
    expect(localStorage.getItem(LOCAL_KEY)).toBeNull()
  })

  it('recognizes this browser among the devices and turns it off here', async () => {
    const browser = fakeBrowser({ subscribed: keyBytes })
    await remember('fcm-mine')
    let devices = [await device(1, 'Chrome · Linux', 'fcm-mine'), await device(2, 'Firefox · Android', 'fcm-phone')]
    const deleted: number[] = []
    mockApi({
      'GET /account/push': () => ok({ enabled: true, firebase, devices }),
      'DELETE /account/push/subscriptions/1': () => {
        deleted.push(1)
        devices = devices.filter((d) => d.id !== 1)
        return { status: 204, body: undefined }
      },
    })
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    expect(await screen.findByText('Notificações ativadas neste navegador.')).toBeInTheDocument()
    const [mine, phone] = screen.getAllByRole('listitem')
    expect(within(mine).getByText('Este navegador')).toBeInTheDocument()
    expect(within(phone).queryByText('Este navegador')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Desativar neste navegador' }))
    await waitFor(() => expect(deleted).toEqual([1]))
    expect(browser.unsubscribed).toEqual(['https://push.example.com/1'])
    expect(localStorage.getItem(LOCAL_KEY)).toBeNull()
    expect(await screen.findByRole('button', { name: 'Ativar neste navegador' })).toBeInTheDocument()
  })

  it('says when a test finds the device expired', async () => {
    fakeBrowser()
    const error = vi.spyOn(toast, 'error')
    const devices = [await device(2, 'Firefox · Android', 'fcm-phone')]
    mockApi({
      'GET /account/push': () => ok({ enabled: true, firebase, devices }),
      'POST /account/push/subscriptions/2/test': () =>
        ok({ outcome: 'rejected', status: 404, duration_ms: 30, error: 'FCM UNREGISTERED', response: 'UNREGISTERED', sent_at: '2026-12-06T10:00:00Z', removed: true }),
    })
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    await user.click(await screen.findByRole('button', { name: 'Testar Firefox · Android' }))
    await waitFor(() => expect(error).toHaveBeenCalledWith('O registro desse navegador expirou e foi removido. Ative de novo nele.'))
  })

  it('turns push off in this browser at sign-out', async () => {
    const browser = fakeBrowser({ subscribed: keyBytes })
    await remember('fcm-mine')
    const deleted: number[] = []
    const devices = [await device(1, 'Chrome · Linux', 'fcm-mine')]
    mockApi({
      'GET /account/push': () => ok({ enabled: true, firebase, devices }),
      'DELETE /account/push/subscriptions/1': () => {
        deleted.push(1)
        return { status: 204, body: undefined }
      },
    })

    await disablePushHere()
    expect(deleted).toEqual([1])
    expect(browser.unsubscribed).toEqual(['https://push.example.com/1'])
    expect(localStorage.getItem(LOCAL_KEY)).toBeNull()
  })

  it('saves what the user wants to receive in the account, for every browser', async () => {
    const patches: { values: Record<string, unknown> }[] = []
    mockApi({
      'GET /account/push': () => ok({ enabled: true, firebase, devices: [] }),
      'PATCH /account/preferences': (body) => {
        patches.push(body as { values: Record<string, unknown> })
        return ok({ values: patches.at(-1)?.values, updated_at: '2026-12-01T10:00:00Z' })
      },
    })
    await loadPreferences(1) // what AuthGate does after sign-in
    const user = userEvent.setup()
    renderWithProviders(<PushDevices />, '/account')

    await user.click(await screen.findByRole('button', { name: 'Só crítico' }))
    await user.click(screen.getByRole('button', { name: 'Só problemas' }))
    expect(screen.getByRole('button', { name: 'Só crítico' })).toHaveAttribute('aria-pressed', 'true')
    const saved = () => Object.assign({}, ...patches.map((p) => p.values))
    await waitFor(() =>
      expect(saved()).toEqual({ 'notifications.push.min_severity': 'critical', 'notifications.push.recoveries': 'off' }),
    )
  })
})

describe('Token do navegador', () => {
  const dayAgo = () => Date.now() - TOKEN_CHECK_INTERVAL_MS - 1000

  it('replaces the device when Firebase gives this browser a new token', async () => {
    fakeBrowser({ permission: 'granted', subscribed: keyBytes, token: 'fcm-new' })
    await remember('fcm-old', dayAgo())
    const bodies: unknown[] = []
    mockApi({
      'GET /account/push': async () => ok({ enabled: true, firebase, devices: [await device(3, 'Chrome · Linux', 'fcm-old')] }),
      'POST /account/push/subscriptions': async (body) => {
        bodies.push(body)
        return { status: 201, body: { success: true, data: await device(4, 'Chrome · Linux', 'fcm-new') } }
      },
    })

    expect(await refreshPushToken()).toBe(true)
    expect(bodies).toEqual([{ token: 'fcm-new', previous_token_sha256: await sha256('fcm-old'), label: 'Chrome · Linux' }])
    expect(localStorage.getItem(LOCAL_KEY)).toContain(await sha256('fcm-new'))
  })

  it('asks Firebase at most once a day', async () => {
    fakeBrowser({ permission: 'granted', subscribed: keyBytes })
    await remember('fcm-old')
    const fetchMock = mockApi({})

    expect(await refreshPushToken()).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(obtainPushToken).not.toHaveBeenCalled()
  })

  it('leaves alone a browser whose token is not among the signed-in user’s devices', async () => {
    fakeBrowser({ permission: 'granted', subscribed: keyBytes, token: 'fcm-new' })
    await remember('fcm-someone-else', dayAgo())
    mockApi({ 'GET /account/push': () => ok({ enabled: true, firebase, devices: [] }) })

    expect(await refreshPushToken()).toBe(false)
    expect(obtainPushToken).not.toHaveBeenCalled()
  })
})
