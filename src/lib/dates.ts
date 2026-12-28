import { capital, locale, tr } from './language'

/**
 * Days are stored as local 'YYYY-MM-DD' text. toISOString() would use UTC, so a
 * late-evening snack could land on the wrong day.
 */
export function toDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function fromDayKey(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** A day as text in the language of the app. */
export const showDate = (day: string, options: Intl.DateTimeFormatOptions) => fromDayKey(day).toLocaleDateString(locale, options)

/** Counts calendar days, so it stays right when the clocks change. */
export function addDays(key: string, days: number): string {
  const date = fromDayKey(key)
  date.setDate(date.getDate() + days)
  return toDayKey(date)
}

/** The Monday of the week containing `key`. */
export function startOfWeek(key: string): string {
  const daysSinceMonday = (fromDayKey(key).getDay() + 6) % 7
  return addDays(key, -daysSinceMonday)
}

/** The days of a month in Monday-first order, with null for the blanks before day 1. */
export function monthGrid(year: number, monthIndex: number): (string | null)[] {
  const blanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const dayCount = new Date(year, monthIndex + 1, 0).getDate()
  return [
    ...Array<null>(blanks).fill(null),
    ...Array.from({ length: dayCount }, (_, i) => toDayKey(new Date(year, monthIndex, i + 1))),
  ]
}

/** "Today", "Yesterday", "Tomorrow", or the weekday for days further away. */
export function dayName(day: string, today: string): string {
  if (day === today) return tr('Today', 'Ma')
  if (day === addDays(today, -1)) return tr('Yesterday', 'Tegnap')
  if (day === addDays(today, 1)) return tr('Tomorrow', 'Holnap')
  return capital(showDate(day, { weekday: 'long' }))
}

/** "Tuesday, 22 Dec", with the year only when it isn't this year. */
export function longDate(day: string, today: string): string {
  const year = day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric'
  return `${capital(showDate(day, { weekday: 'long' }))}, ${showDate(day, { day: 'numeric', month: 'short', year })}`
}
