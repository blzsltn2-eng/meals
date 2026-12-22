import { addDays } from '../lib/dates'

/** Back one day, straight to today, forward one day. */
export function DayNav({ day, today, onChange }: { day: string; today: string; onChange: (day: string) => void }) {
  return (
    <div className="day-nav" role="group" aria-label="Choose a day">
      <button aria-label="Previous day" onClick={() => onChange(addDays(day, -1))}>‹</button>
      <button className="day-nav-today" aria-pressed={day === today} onClick={() => onChange(today)}>Today</button>
      <button aria-label="Next day" onClick={() => onChange(addDays(day, 1))}>›</button>
    </div>
  )
}
