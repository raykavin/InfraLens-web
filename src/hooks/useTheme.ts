import { useEffect } from 'react'
import { readPreference, usePersistentState } from './usePersistentState'

export const themes = ['system', 'light', 'dark'] as const
export type Theme = (typeof themes)[number]

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

/** Applies a theme preference to <html>; the shadcn tokens switch on .dark. */
export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && media().matches)
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

/** Applies the stored theme before the first render (no light flash). */
export function applyStoredTheme() {
  applyTheme(readPreference('theme', 'system', themes))
}

/** Theme preference (system, light or dark), stored and applied; "system" follows OS changes live. */
export function useTheme() {
  const [theme, setTheme] = usePersistentState<Theme>('theme', 'system', themes)
  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const m = media()
    const onChange = () => applyTheme('system')
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [theme])
  return [theme, setTheme] as const
}
