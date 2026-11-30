import type { PushFirebase } from '@/api/types'
import { PUSH_UNSUPPORTED } from './push'

/**
 * The only module that touches the Firebase SDK, imported on demand: the SDK
 * is downloaded only by a browser that enables push (or keeps its token
 * fresh), never on the application's first load.
 *
 * Firebase does one thing here: register this browser with Firebase Cloud
 * Messaging and hand back its token. Messages are handled by the
 * application's own service worker (public/sw.js), not by Firebase's.
 */

const APP_NAME = 'infra-lens-push'

async function messagingFor(config: PushFirebase) {
  const [{ getApp, getApps, initializeApp }, messaging] = await Promise.all([import('firebase/app'), import('firebase/messaging')])
  if (!(await messaging.isSupported())) throw new Error(PUSH_UNSUPPORTED)
  const app = getApps().some((a) => a.name === APP_NAME)
    ? getApp(APP_NAME)
    : initializeApp(
        {
          apiKey: config.api_key,
          authDomain: config.auth_domain || undefined,
          projectId: config.project_id,
          messagingSenderId: config.messaging_sender_id,
          appId: config.app_id,
        },
        APP_NAME,
      )
  return { module: messaging, instance: messaging.getMessaging(app) }
}

/**
 * This browser's FCM token, through the application's service worker. The
 * notification permission must already be granted. Firebase returns the
 * token it has unless it expired or the browser's push subscription
 * changed; then it is a new one.
 */
export async function obtainPushToken(config: PushFirebase, registration: ServiceWorkerRegistration): Promise<string> {
  const { module, instance } = await messagingFor(config)
  const token = await module.getToken(instance, { vapidKey: config.vapid_key, serviceWorkerRegistration: registration })
  if (!token) throw new Error('Firebase returned no token')
  return token
}
