import { useState } from 'react'
import type { Meal } from '../db/db'
import { formatKcal } from '../lib/format'
import { amountLabel, totalsFor, type Loggable } from '../lib/loggable'
import { parseDecimal } from '../lib/numbers'
import { addTotals, formatAmount, formatSalt, formatSaltOfLimit, type Totals } from '../lib/nutrition'
import { MEALS } from '../meals'
import { IngredientTable } from './IngredientTable'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'

interface Props {
  item: Loggable
  meal: Meal
  /** Lets you move it to another meal. Off when you already came from one. */
  canChangeMeal?: boolean
  startAmount?: number
  /** The day so far, to preview what's left. Leave out when planning. */
  day?: { eaten: Totals; budget: number; saltLimit: number }
  submitLabel: string
  onSubmit: (amount: number, meal: Meal) => Promise<void>
  onClose: () => void
}

/** Choose how much of a food or recipe. Used for logging and for planning. */
export function AmountSheet({ item, meal: startMeal, canChangeMeal, startAmount, day, submitLabel, onSubmit, onClose }: Props) {
  // Portions for a recipe, grams for a food. Kept as text because grams can be typed.
  const [text, setText] = useState(String(startAmount ?? item.serving))
  const [meal, setMeal] = useState(startMeal)
  const [saving, setSaving] = useState(false)

  const typed = parseDecimal(text)
  const amount = typed !== null && typed > 0 && typed <= 5000 ? typed : null
  const portions = (amount ?? 0) / item.serving
  const step = (by: number) => setText(String(Number((Math.max(0.5, Math.round(portions * 2) / 2 + by) * item.serving).toFixed(1))))

  const adding = totalsFor(item, amount ?? 0)
  const after = day && addTotals([day.eaten, adding])
  const left = day && after ? day.budget - after.kcal.known : 0

  async function add() {
    if (amount === null || saving) return
    setSaving(true)
    try {
      await onSubmit(amount, meal)
      onClose()
    } catch {
      setSaving(false)
      showToast("Couldn't save on this device. Try again.")
    }
  }

  return (
    <Sheet title={item.name} detail={item.portionsLeft > 0 ? `${amountLabel('recipe', item.portionsLeft)} left` : undefined} onClose={onClose}>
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

      {canChangeMeal && (
        <div className="meal-choice" role="group" aria-label="Meal">
          {MEALS.map(({ id, label }) => (
            <button key={id} className="btn soft" aria-pressed={meal === id} onClick={() => setMeal(id)}>
              {label}{meal === id && <span aria-hidden="true"> ✓</span>}
            </button>
          ))}
        </div>
      )}

      <IngredientTable item={item} portions={amount ?? 0} />

      <div className="muted">
        <p>{formatAmount(adding.kcal, 'kcal')} · {formatSalt(adding.salt)}</p>
        {day && after && (
          <p>
            After adding: {formatKcal(Math.abs(left))} kcal {left < 0 ? 'over' : 'left'},{' '}
            {formatSaltOfLimit(after.salt, day.saltLimit)}
          </p>
        )}
      </div>

      <div className="actions stay">
        <button className="btn neutral" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={amount === null || saving} onClick={add}>{submitLabel}</button>
      </div>
    </Sheet>
  )
}
