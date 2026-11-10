import { useSyncExternalStore } from 'react'
import { api, ApiError } from '@/api/client'
import type { Preferences } from '@/api/types'

// Personal preferences (theme, views, panel layout, chart period, time
// zone…) live in the user's account, so every browser shows the same. This
// browser keeps a copy for the first paint and for use before sign-in; the
// account wins once loaded. Changes are batched into one PATCH. Values are
// untrusted JSON: each reader validates what it gets (see usePersistentState).

const CACHE = 'infra-lens:preferences'
const SAVE_DELAY = 400

// Per-key entries used before preferences moved to the account; read once to
// carry this browser's choices over.
const LEGACY_PREFIX = 'infra-lens:'
const legacyText = ['theme', 'overview.view', 'overview.density', 'overview.trendWindow', 'containers.view', 'containers.group']
const legacyJSON = ['overview.layout']

type Values = Record<string, unknown>
/** owner: the user the copy belongs to; migrated: this browser's choices were offered to the account. */
type Cache = { owner: number | null; migrated: boolean; values: Values }

/** local: not loaded from the account; error: will retry; rejected: refused by the API (kept in this browser only). */
export type PreferenceSync = {
  status: 'local' | 'saving' | 'saved' | 'error' | 'rejected'
  savedAt: string | null
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function parseCache(raw: string | null): Cache | null {
  if (!raw) return null
  try {
    const c: unknown = JSON.parse(raw)
    if (!isRecord(c) || !isRecord(c.values)) return null
    return { owner: typeof c.owner === 'number' ? c.owner : null, migrated: c.migrated === true, values: c.values }
  } catch {
    return null
  }
}

function readLegacy(): Values {
  const out: Values = {}
  for (const k of legacyText) {
    const v = localStorage.getItem(LEGACY_PREFIX + k)
    if (v !== null) out[k] = v
  }
  for (const k of legacyJSON) {
    const v = localStorage.getItem(LEGACY_PREFIX + k)
    if (v === null) continue
    try {
      out[k] = JSON.parse(v) as unknown
    } catch {
      // Unusable entry: the default applies.
    }
  }
  return out
}

function readCache(): Cache {
  try {
    return parseCache(localStorage.getItem(CACHE)) ?? { owner: null, migrated: false, values: readLegacy() }
  } catch {
    return { owner: null, migrated: false, values: {} } // storage disabled (private mode, policy)
  }
}

let cache: Cache = readCache()
let loadedFor: number | null = null // user whose account document is loaded
const pending = new Map<string, unknown>() // changes not saved yet; null removes the key
let inflight: Values | null = null // the batch being saved (one request at a time)
let latest = 0 // updated_at of the newest document applied, so an older answer can't replace it
let migrating = false // this browser's earlier choices are in the pending batch
let sync: PreferenceSync = { status: 'local', savedAt: null }
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

function persist() {
  try {
    localStorage.setItem(CACHE, JSON.stringify(cache))
  } catch {
    // Not kept in this browser; the account still has them.
  }
}

function withPending(values: Values): Values {
  const out = { ...values }
  const apply = (k: string, v: unknown) => {
    if (v === null) delete out[k]
    else out[k] = v
  }
  for (const [k, v] of Object.entries(inflight ?? {})) apply(k, v)
  for (const [k, v] of pending) apply(k, v)
  return out
}

function scheduleSave() {
  clearTimeout(timer)
  timer = setTimeout(() => void save(), SAVE_DELAY)
}

function applyDoc(doc: Preferences) {
  const at = doc.updated_at ? Date.parse(doc.updated_at) : 0
  if (at < latest) return // read before a save that was already applied
  latest = at
  cache = { ...cache, values: withPending(isRecord(doc.values) ? doc.values : {}) }
  sync = { status: pending.size ? 'saving' : 'saved', savedAt: doc.updated_at }
  persist()
  emit()
}

/** The earlier choices of this browser reached the account: never upload them again. */
function finishMigration() {
  migrating = false
  cache = { ...cache, migrated: true }
  try {
    for (const k of [...legacyText, ...legacyJSON]) localStorage.removeItem(LEGACY_PREFIX + k)
  } catch {
    // Storage disabled: nothing to clean.
  }
}

async function save() {
  // One request at a time: the one in flight saves again when it ends if more changed.
  if (loadedFor === null || pending.size === 0 || inflight) return
  const batch = Object.fromEntries(pending)
  pending.clear()
  inflight = batch
  sync = { ...sync, status: 'saving' }
  emit()
  try {
    const doc = await api.patch<Preferences>('/account/preferences', { values: batch })
    inflight = null
    if (migrating) finishMigration()
    applyDoc(doc)
  } catch (err) {
    inflight = null
    // A batch the API refuses would fail again: drop it. Otherwise keep it for a retry.
    const rejected = err instanceof ApiError && err.kind === 'http' && [400, 413, 422].includes(err.status)
    if (rejected && migrating) finishMigration()
    if (!rejected) for (const [k, v] of Object.entries(batch)) if (!pending.has(k)) pending.set(k, v)
    sync = { ...sync, status: rejected ? 'rejected' : 'error' }
    persist()
    emit()
    if (!rejected) return // retried with the next change or by the user
  }
  if (pending.size) scheduleSave()
}

/** The current value of a preference (untrusted: validate it). */
export function getPreference(key: string): unknown {
  return cache.values[key]
}

/** Sets a preference (null removes it, so the default applies) and saves it to the account. */
export function setPreference(key: string, value: unknown) {
  const values = { ...cache.values }
  if (value === null || value === undefined) delete values[key]
  else values[key] = value
  cache = { ...cache, values }
  pending.set(key, value ?? null)
  persist()
  if (loadedFor !== null) scheduleSave()
  emit()
}

/**
 * Loads the signed-in user's document. The first time in a browser, its own
 * choices are added to the account for keys the account doesn't have yet; a
 * copy left by another user is dropped, never shown or uploaded.
 */
export async function loadPreferences(userId: number, signal?: AbortSignal): Promise<Preferences> {
  const doc = await api.get<Preferences>('/account/preferences', signal)
  const accountValues = isRecord(doc.values) ? doc.values : {}
  if (loadedFor !== userId) latest = 0
  if (cache.owner !== null && cache.owner !== userId) {
    cache = { owner: userId, migrated: true, values: {} }
  } else if (!cache.migrated) {
    for (const [k, v] of Object.entries(cache.values)) if (!(k in accountValues) && !pending.has(k)) pending.set(k, v)
    // Marked done once the account has them, so a failed first save is tried again on the next load.
    migrating = pending.size > 0
    if (!migrating) finishMigration()
  }
  cache = { ...cache, owner: userId }
  loadedFor = userId
  applyDoc(doc)
  if (pending.size) scheduleSave()
  return doc
}

/** Saves now what is still pending (after a failure). */
export function retrySavePreferences() {
  void save()
}

/** Forgets the loaded account and the in-memory state (tests; signing out reloads the page). */
export function resetPreferences() {
  clearTimeout(timer)
  pending.clear()
  inflight = null
  latest = 0
  migrating = false
  loadedFor = null
  cache = readCache()
  sync = { status: 'local', savedAt: null }
  emit()
}

/** A preference, re-rendering when it changes (untrusted: validate it). */
export function usePreference(key: string): unknown {
  return useSyncExternalStore(subscribe, () => cache.values[key])
}

/** Whether the preferences are saved in the account. */
export function usePreferenceSync(): PreferenceSync {
  return useSyncExternalStore(subscribe, () => sync)
}

// Another tab of this browser changed them (and saves them itself).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== CACHE) return
    const next = parseCache(e.newValue)
    if (!next) return
    cache = { ...next, values: withPending(next.values) }
    emit()
  })
}
