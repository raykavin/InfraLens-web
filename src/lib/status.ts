// Mapping from values and states to the reserved status tones. Every use
// pairs the tone with an icon or text: color is never the only signal.
import type { Availability } from '@/api/types'

export type Tone = 'good' | 'warning' | 'critical' | 'neutral'

/** Tone of a usage value against its alert thresholds; null is neutral (unknown). */
export function usageTone(value: number | null | undefined, warning: number, critical: number): Tone {
  if (value == null) return 'neutral'
  if (value >= critical) return 'critical'
  if (value >= warning) return 'warning'
  return 'good'
}

export const availabilityTone: Record<Availability, Tone> = {
  pending: 'neutral',
  up: 'good',
  degraded: 'warning',
  unreachable: 'critical',
  auth_error: 'critical',
  disabled: 'neutral',
}

export const toneText: Record<Tone, string> = {
  good: 'text-status-good',
  warning: 'text-status-warning',
  critical: 'text-status-critical',
  neutral: 'text-status-neutral',
}

export const toneBg: Record<Tone, string> = {
  good: 'bg-status-good',
  warning: 'bg-status-warning',
  critical: 'bg-status-critical',
  neutral: 'bg-status-neutral',
}

/** Default thresholds when the configuration is not loaded yet (backend defaults). */
export const defaultThresholds = {
  cpu: { warning: 85, critical: 95 },
  memory: { warning: 85, critical: 95 },
  swap: { warning: 50, critical: 80 },
  disk: { warning: 80, critical: 90 },
  inodes: { warning: 80, critical: 90 },
} as const

export type Thresholds = Record<string, { warning: number; critical: number }>

/** One look for every state/severity/health badge: the icon scales with the text size the caller sets. */
export const badgeClass = 'inline-flex items-center gap-[0.4em] text-sm font-semibold whitespace-nowrap'
export const badgeIconClass = 'size-[1.15em] shrink-0'
