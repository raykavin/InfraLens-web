import { useEffect, useRef, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { PlatformStatus, ServerListItem } from '@/api/types'
import { searchServers } from '@/features/servers/api'
import { usePersistentState } from '@/hooks/usePersistentState'

/** How often the view asks for the status; the API computes it at most every 5 s for all screens. */
export const REFRESH_MS = 10_000
/** Without a fresh answer for this long, every state on screen is unknown. */
export const STALE_MS = 35_000

export const platformStatusKey = ['platform-status'] as const

export const wallLayouts = ['grid', 'table'] as const
export type WallLayout = (typeof wallLayouts)[number]
/** The servers wall as cards or as a table, saved in the user's account. */
export const useWallLayout = () => usePersistentState('platform.layout', 'grid', wallLayouts)

/** Live events refresh the servers at each collection; this interval is the safety net. */
export const SERVERS_REFRESH_MS = 30_000
/** Without a fresh list for this long, no server state on the wall is vouched for. */
export const SERVERS_STALE_MS = 90_000
/** The API serves at most this many servers per page. */
const MAX_PER_PAGE = 100

/**
 * Every monitored server, all pages (archived ones are not monitored). Under
 * the "servers" key, so the live events that refresh the server lists
 * (each collection, alert or state change) refresh the wall too.
 */
export function useNocServers() {
  return useQuery({
    queryKey: ['servers', 'noc'],
    queryFn: async ({ signal }) => {
      const all: ServerListItem[] = []
      for (let page = 1; ; page++) {
        const res = await searchServers({ sort: 'name', order: 'asc', page: { page, per_page: MAX_PER_PAGE } }, signal)
        all.push(...res.data)
        if (!res.has_next) return all
      }
    },
    refetchInterval: SERVERS_REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  })
}

/** The operations view, refreshed while the page is visible (never in a hidden tab). */
export function usePlatformStatus() {
  return useQuery({
    queryKey: platformStatusKey,
    queryFn: ({ signal }) => api.get<PlatformStatus>('/platform/status', signal),
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: false,
    // Back from a hidden tab: ask at once instead of showing stale states until the next tick.
    refetchOnWindowFocus: true,
    // The last answer stays on screen while the next one loads: no skeleton flash.
    placeholderData: keepPreviousData,
  })
}

/** The current time, ticking every `every` ms (for "updated 8 s ago" and staleness). */
export function useNow(every = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}

/** The width the wall is laid out for; a wider fullscreen scales up to it. */
const WALL_WIDTH = 1700

/**
 * The zoom of the fullscreen wall for a screen width: 1 up to WALL_WIDTH,
 * then in proportion, up to 2 (a 4K TV shows what a 1920 px screen shows,
 * twice as large), so cards keep their proportions on any wall.
 */
export function fullscreenZoom(width: number): number {
  return Math.round(Math.min(2, Math.max(1, width / WALL_WIDTH)) * 100) / 100
}

/**
 * Fullscreen for one element (the NOC wall view). While fullscreen, the
 * screen is kept awake when the browser allows it (Wake Lock).
 */
export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [active, setActive] = useState(false)
  const [zoom, setZoom] = useState(1)
  const supported = typeof document !== 'undefined' && document.fullscreenEnabled === true

  useEffect(() => {
    const onChange = () => setActive(document.fullscreenElement !== null && document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // Fullscreen follows the size of the screen it is on (and a move to another one).
  useEffect(() => {
    if (!active) return
    const fit = () => setZoom(fullscreenZoom(window.innerWidth))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [active])

  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let left = false
    navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (left) void l.release()
        else lock = l
      })
      .catch(() => {
        // Refused (battery saver, permissions): the view works without it.
      })
    return () => {
      left = true
      void lock?.release()
    }
  }, [active])

  const toggle = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      ref.current?.requestFullscreen().catch(() => {
        // Refused by the browser: the page stays as it is.
      })
    }
  }
  return { ref, active, supported, toggle, zoom: active ? zoom : 1 }
}
