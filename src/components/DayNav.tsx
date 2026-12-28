import { addDays } from '../lib/dates'
import { tr } from '../lib/language'

/** Back one day, straight to today, forward one day. */
export function DayNav({ day, today, onChange }: { day: string; today: string; onChange: (day: string) => void }) {
  return (
    <div className="day-nav" role="group" aria-label={tr('Choose a day', 'Nap választása')}>
      <button aria-label={tr('Previous day', 'Előző nap')} onClick={() => onChange(addDays(day, -1))}>‹</button>
      <button className="day-nav-today" aria-pressed={day === today} onClick={() => onChange(today)}>{tr('Today', 'Ma')}</button>
      <button aria-label={tr('Next day', 'Következő nap')} onClick={() => onChange(addDays(day, 1))}>›</button>
    </div>
  )
}
