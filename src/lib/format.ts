// Display formatting (pt-BR). Dates follow the user's time zone and date
// order (Minha conta; the browser's zone by default). Data arrives in UTC.

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

export const unavailable = '—'

export type DateOrder = 'br' | 'iso'

let dateTime: Intl.DateTimeFormat
let shortTime: Intl.DateTimeFormat
let dayTime: Intl.DateTimeFormat
let clock: Intl.DateTimeFormat
let dayKey: Intl.DateTimeFormat // calendar day in the chosen zone, to tell "today"
let configured = ''

/** Whether the runtime knows the IANA time zone. */
export function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** Rebuilds the date formatters (no-op when unchanged); an unknown zone means the browser's. */
export function configureFormat(o: { timeZone?: string; dateOrder: DateOrder }) {
  const timeZone = o.timeZone && isTimeZone(o.timeZone) ? o.timeZone : undefined
  const id = `${timeZone ?? ''}|${o.dateOrder}`
  if (id === configured) return
  configured = id
  // sv-SE writes dates as yyyy-mm-dd and keeps the 24-hour clock of pt-BR.
  const locale = o.dateOrder === 'iso' ? 'sv-SE' : 'pt-BR'
  dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'medium', timeZone })
  shortTime = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone })
  dayTime = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone })
  clock = new Intl.DateTimeFormat(locale, { timeStyle: 'medium', timeZone })
  dayKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone })
}
configureFormat({ dateOrder: 'br' })

/** Time of day (hh:mm:ss), for readings taken today. */
export function formatClock(iso: string | null | undefined): string {
  return iso ? clock.format(new Date(iso)) : unavailable
}

/** A time interval for tooltips, e.g. "04/12 10:00–10:30" (the day is written once). */
export function formatSpan(start: number, end: number): string {
  return `${dayTime.format(start)}–${shortTime.format(end)}`
}

/** A reading's time: the clock for today, day and time for older readings. */
export function formatWhen(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return unavailable
  const d = new Date(iso)
  return dayKey.format(d) === dayKey.format(now) ? clock.format(d) : dayTime.format(d)
}

export function formatDateTime(iso: string | null | undefined): string {
  return iso ? dateTime.format(new Date(iso)) : unavailable
}

/** Axis tick label: time only for short ranges, day + time otherwise. */
export function formatTick(iso: string, rangeSeconds: number): string {
  return (rangeSeconds <= 86400 ? shortTime : dayTime).format(new Date(iso))
}

export function formatPercent(v: number | null | undefined): string {
  return v == null ? unavailable : `${decimal.format(v)}%`
}

export function formatNumber(v: number | null | undefined): string {
  return v == null ? unavailable : decimal.format(v)
}

export function formatBytes(v: number | null | undefined): string {
  if (v == null) return unavailable
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  let n = v
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return `${decimal.format(n)} ${units[i]}`
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return unavailable
  const s = Math.max(0, Math.round(seconds))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}min`
  if (m > 0) return `${m}min ${s % 60}s`
  return `${s}s`
}

export function formatRelative(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return unavailable
  const diff = (new Date(iso).getTime() - now) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return relative.format(Math.round(diff), 'second')
  if (abs < 3600) return relative.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return relative.format(Math.round(diff / 3600), 'hour')
  return relative.format(Math.round(diff / 86400), 'day')
}
