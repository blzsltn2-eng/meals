import { useState } from 'react'
import type { Meal } from '../db/db'
import { formatKcal } from '../lib/format'
import { MEALS } from '../meals'
import type { QuickItem, TodayData } from '../sample'
import { Sheet } from './Sheet'
import { comingSoon } from './Toast'

function mealForNow(): Meal {
  const hour = new Date().getHours()
  if (hour < 11) return 'breakfast'
  if (hour < 16) return 'lunch'
  return hour < 22 ? 'dinner' : 'snacks'
}

export function QuickAddSheet({ item, today, onClose }: { item: QuickItem; today: TodayData; onClose: () => void }) {
  const [portions, setPortions] = useState(1)
  const [meal, setMeal] = useState(mealForNow)

  const kcal = item.kcal * portions
  const left = today.target - today.eaten - kcal
  const eatenSalt = Number(today.salt)
  const saltAfter = item.salt === null || Number.isNaN(eatenSalt) ? 'unknown' : (eatenSalt + item.salt * portions).toFixed(1)
  const most = item.portionsLeft ?? 20

  return (
    <Sheet
      title={item.name}
      detail={item.portionsLeft === null ? undefined : `${item.portionsLeft} portions left`}
      onClose={onClose}
    >
      <div className="stepper">
        <button className="btn soft" aria-label="Fewer portions" disabled={portions <= 0.5} onClick={() => setPortions(portions - 0.5)}>−</button>
        <output>{portions} {portions <= 1 ? 'portion' : 'portions'}</output>
        <button className="btn soft" aria-label="More portions" disabled={portions >= most} onClick={() => setPortions(portions + 0.5)}>+</button>
      </div>

      <div className="meal-choice" role="group" aria-label="Meal">
        {MEALS.map(({ id, label }) => (
          <button key={id} className="btn soft" aria-pressed={meal === id} onClick={() => setMeal(id)}>
            {label}{meal === id && <span aria-hidden="true"> ✓</span>}
          </button>
        ))}
      </div>

      <div className="muted">
        <p>{formatKcal(kcal)} kcal · {item.salt === null ? 'salt unknown' : `${(item.salt * portions).toFixed(1)} g salt`}</p>
        <p>
          After adding: {formatKcal(Math.abs(left))} kcal {left < 0 ? 'over' : 'left'}, salt {saltAfter} of {today.saltLimit} g
        </p>
      </div>

      <div className="actions">
        <button className="btn neutral" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={() => comingSoon('Logging food', 3)}>Add</button>
      </div>
    </Sheet>
  )
}
