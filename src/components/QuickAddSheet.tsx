import { useState } from 'react'
import type { Meal } from '../db/db'
import { logItem } from '../db/log'
import type { TodayData } from '../db/today'
import { formatKcal } from '../lib/format'
import { amountLabel, totalsFor, type Loggable } from '../lib/loggable'
import { parseDecimal } from '../lib/numbers'
import { addTotals, formatAmount, formatSalt, formatSaltOfLimit } from '../lib/nutrition'
import { MEALS } from '../meals'
import { SAMPLE_NOTE, SAMPLE_ON } from '../sample'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'

function mealForNow(): Meal {
  const hour = new Date().getHours()
  if (hour < 11) return 'breakfast'
  if (hour < 16) return 'lunch'
  return hour < 22 ? 'dinner' : 'snacks'
}

interface Props {
  item: Loggable
  today: TodayData
  date: string
  startMeal?: Meal
  onClose: () => void
}

export function QuickAddSheet({ item, today, date, startMeal, onClose }: Props) {
  // Portions for a recipe, grams for a food. Kept as text because grams can be typed.
  const [text, setText] = useState(String(item.serving))
  const [meal, setMeal] = useState<Meal>(startMeal ?? mealForNow)
  const [saving, setSaving] = useState(false)

  const typed = parseDecimal(text)
  const amount = typed !== null && typed > 0 && typed <= 5000 ? typed : null
  const portions = (amount ?? 0) / item.serving
  const step = (by: number) => setText(String(Number((Math.max(0.5, Math.round(portions * 2) / 2 + by) * item.serving).toFixed(1))))

  const adding = totalsFor(item, amount ?? 0)
  const after = addTotals([today.eaten, adding])
  const left = today.target - after.kcal.known

  async function add() {
    if (amount === null || saving) return
    if (SAMPLE_ON) return showToast(SAMPLE_NOTE)
    setSaving(true)
    try {
      await logItem(item, amount, meal, date)
      onClose()
    } catch {
      setSaving(false)
      showToast("Couldn't save on this device. Try again.")
    }
  }

  return (
    <Sheet title={item.name} detail={item.portionsLeft > 0 ? `${item.portionsLeft} portions left` : undefined} onClose={onClose}>
      {item.hasPortion && (
        <div className="stepper">
          <button className="btn soft" aria-label="Fewer portions" disabled={portions <= 0.5} onClick={() => step(-0.5)}>−</button>
          <output>{amountLabel('recipe', portions)}</output>
          <button className="btn soft" aria-label="More portions" disabled={portions >= 20} onClick={() => step(0.5)}>+</button>
        </div>
      )}
      {item.kind === 'food' && (
        <TextField
          label="Amount" unit="g" numeric value={text} onChange={setText}
          error={amount === null ? 'Enter 1 to 5000 g.' : undefined}
        />
      )}

      <div className="meal-choice" role="group" aria-label="Meal">
        {MEALS.map(({ id, label }) => (
          <button key={id} className="btn soft" aria-pressed={meal === id} onClick={() => setMeal(id)}>
            {label}{meal === id && <span aria-hidden="true"> ✓</span>}
          </button>
        ))}
      </div>

      <div className="muted">
        <p>{formatAmount(adding.kcal, 'kcal')} · {formatSalt(adding.salt)}</p>
        <p>
          After adding: {formatKcal(Math.abs(left))} kcal {left < 0 ? 'over' : 'left'},{' '}
          {formatSaltOfLimit(after.salt, today.saltLimit)}
        </p>
      </div>

      <div className="actions">
        <button className="btn neutral" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={amount === null || saving} onClick={add}>Add</button>
      </div>
    </Sheet>
  )
}
