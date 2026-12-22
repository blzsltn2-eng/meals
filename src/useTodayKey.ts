import { useEffect, useState } from 'react'
import { toDayKey } from './lib/dates'

/** Today's date. Checked again when you return to the app, as phones keep it open overnight. */
export function useTodayKey(): string {
  const [key, setKey] = useState(() => toDayKey(new Date()))
  useEffect(() => {
    const check = () => setKey(toDayKey(new Date()))
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return key
}
