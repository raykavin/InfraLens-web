import { useEffect, useSyncExternalStore } from 'react'

// Forms with edits not saved yet, so app-wide changes that remount the page
// (a new time zone or date order) wait instead of discarding them.
let open = 0
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Registers unsaved edits while `active` is true. */
export function useUnsavedChanges(active: boolean) {
  useEffect(() => {
    if (!active) return
    open++
    emit()
    return () => {
      open--
      emit()
    }
  }, [active])
}

/** Whether any form has unsaved edits. */
export function useHasUnsavedChanges(): boolean {
  return useSyncExternalStore(subscribe, () => open > 0)
}
