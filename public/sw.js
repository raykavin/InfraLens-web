// Service worker for push notifications only: no caching, no fetch handling.
//
// The backend sends data-only messages through Firebase Cloud Messaging
// (usecase/push), so this worker, not the browser or the Firebase SDK,
// decides what is shown. The data is the platform's generic notice (title,
// body, url, tag, test), its actions as JSON ([{action, title, url}]) and
// the identifiers of what it is about (alert_id, server_id, event,
// severity); it never carries server names or values, since it can show on
// a lock screen.
//
// With a page of the platform visible, the message is offered to it and the
// page shows it as a toast, with the details it reads through the API. When
// no page takes it in time (none visible, the sign-in screen, an older
// build), it becomes a system notification with the same actions.
//
// The app may sit at the site root or under a proxy's prefix: its root is
// this worker's scope (registered with the app's base path), and every app
// path ("/alerts?alerta=1") is resolved against it, never the site root.

const icon = () => new URL('favicon.svg', self.registration.scope).href
// How long a visible page has to take a message before it becomes a system
// notification, and to answer whether it navigated after a click.
const REPLY_TIMEOUT_MS = 1500
// Chrome shows two action buttons at most; the rest go to the page.
const MAX_ACTIONS = 2

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

/** The FCM data map, flat or under "data". */
function readData(event) {
  if (!event.data) return {}
  try {
    const payload = event.data.json()
    const data = payload && typeof payload.data === 'object' && payload.data !== null ? payload.data : payload
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

const text = (v) => (typeof v === 'string' ? v : '')

/**
 * An app path for any link, "/" otherwise: the backend sends only paths of
 * the app, but a click must never open another site under the platform's
 * name, whatever the message says.
 */
function safePath(link) {
  const probe = 'https://app.invalid'
  try {
    const url = new URL(text(link) || '/', `${probe}/`)
    if (url.origin !== probe) return '/'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}

/** The full URL of an app path, under the app's root. */
const hrefOf = (path) => new URL(path.replace(/^\/+/, ''), self.registration.scope).href

function readActions(raw) {
  try {
    const list = JSON.parse(text(raw) || '[]')
    if (!Array.isArray(list)) return []
    return list
      .filter((a) => a && text(a.action) && text(a.title))
      .map((a) => ({ action: text(a.action), title: text(a.title), url: safePath(a.url) }))
  } catch {
    return []
  }
}

/** A positive integer id, or null. */
function idOf(v) {
  const n = Number(v)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/**
 * Posts a message to each client with its own reply port and resolves with
 * the first answer, or null when none comes in time.
 */
function ask(clients, message) {
  return new Promise((resolve) => {
    let settled = false
    const finish = (answer) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(answer)
    }
    const timer = setTimeout(() => finish(null), REPLY_TIMEOUT_MS)
    for (const client of clients) {
      const channel = new MessageChannel()
      channel.port1.onmessage = (e) => finish(e.data)
      client.postMessage(message, [channel.port2])
    }
  })
}

function windows() {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true })
}

// A page of this app: under its root, not another app of the same site.
const isOwn = (client) => typeof client.url === 'string' && client.url.startsWith(self.registration.scope)

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      const data = readData(event)
      const notice = {
        title: text(data.title) || 'infra-lens',
        body: text(data.body),
        url: safePath(data.url),
        tag: text(data.tag),
        test: data.test === 'true',
        actions: readActions(data.actions),
        alert_id: idOf(data.alert_id),
        server_id: idOf(data.server_id),
        event: text(data.event),
        severity: text(data.severity),
      }

      const visible = (await windows()).filter((c) => isOwn(c) && c.visibilityState === 'visible')
      if (visible.length > 0 && (await ask(visible, { type: 'infra-lens/push', notice })) === 'shown') return

      const actions = notice.actions.slice(0, MAX_ACTIONS)
      await self.registration.showNotification(notice.title, {
        body: notice.body,
        icon: icon(),
        // A newer notice of the same alert replaces the previous one and alerts again.
        tag: notice.tag || undefined,
        renotify: Boolean(notice.tag),
        actions: actions.map(({ action, title }) => ({ action, title })),
        data: { url: notice.url, actions },
      })
    })(),
  )
})

// Opens only pages of this app. A page already there is focused; an open
// page of the platform goes there unless it has unsaved edits (it says so),
// and otherwise a new window opens, so nothing typed is lost.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const chosen = event.action && Array.isArray(data.actions) ? data.actions.find((a) => a.action === event.action) : null
  const path = safePath(chosen ? chosen.url : data.url)
  const href = hrefOf(path)

  event.waitUntil(
    (async () => {
      const own = (await windows()).filter(isOwn)
      const there = own.find((c) => c.url === href)
      if (there) return there.focus()
      const page = own.find((c) => c.focused) || own.find((c) => c.visibilityState === 'visible') || own[0]
      if (page) {
        await page.focus().catch(() => undefined)
        if ((await ask([page], { type: 'infra-lens/navigate', url: path })) === 'navigated') return
      }
      return self.clients.openWindow(href)
    })(),
  )
})
