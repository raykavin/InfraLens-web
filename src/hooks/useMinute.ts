import { useEffect, useState } from 'react'

const minute = () => Math.floor(Date.now() / 60_000) * 60_000

/** The current minute (epoch ms), updated once a minute: a stable "now" for rolling windows. */
export function useMinute() {
  const [now, setNow] = useState(minute)
  useEffect(() => {
    const t = setInterval(() => setNow(minute()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}
