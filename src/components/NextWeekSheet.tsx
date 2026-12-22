import { formatKcal } from '../lib/format'
import { sampleWeek } from '../sample'
import { Sheet } from './Sheet'
import { comingSoon } from './Toast'

export function NextWeekSheet({ onClose }: { onClose: () => void }) {
  const soon = () => comingSoon('The weekly planner', 6)
  return (
    <Sheet title="Next week" detail={sampleWeek.subtitle} onClose={onClose}>
      <ul className="week-plan">
        {sampleWeek.days.map((day) => (
          <li key={day.day}>
            <strong>{day.day}</strong>
            <div>
              <p>{day.items.join(' · ')}</p>
              <p className="muted">{formatKcal(day.kcal)} kcal · {day.salt.toFixed(1)} g salt</p>
            </div>
            <button className="btn soft accent" aria-label={`Swap ${day.day}`} onClick={soon}>Swap</button>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button className="btn neutral" onClick={soon}>Shuffle</button>
        <button className="btn primary" onClick={soon}>Accept week</button>
      </div>
    </Sheet>
  )
}
