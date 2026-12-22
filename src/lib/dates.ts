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
