import { useState } from 'react'
import type { Meal } from '../db/db'
import { formatKcal } from '../lib/format'
import { tr } from '../lib/language'
import { amountLabel, totalsFor, type Loggable } from '../lib/loggable'
import { parseDecimal } from '../lib/numbers'
import { addTotals, formatAmount, formatSalt, formatSaltOfLimit, type Totals } from '../lib/nutrition'
import { MEALS } from '../meals'
import { IngredientTable } from './IngredientTable'
import { NutrientList } from './NutrientList'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'
import { SAVE_FAILED } from './messages'

interface Props {
  item: Loggable
  meal: Meal
  /** Lets you move it to another meal. Off when you already came from one. */
  canChangeMeal?: boolean
  startAmount?: number
  /** The day so far, to preview what's left. Leave out when planning. */
  day?: { eaten: Totals; budget: number; saltLimit: number }
  submitLabel: string
  /** For something already logged: shows all its values, and a button to remove it. */
  logged?: { note?: string; onRemove: () => void }
  onSubmit: (amount: number, meal: Meal) => Promise<void>
  onClose: () => void
}

/** Choose how much of a food or recipe. Used for logging and for planning. */
export function AmountSheet({ item, meal: startMeal, canChangeMeal, startAmount, day, submitLabel, logged, onSubmit, onClose }: Props) {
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
      showToast(SAVE_FAILED)
    }
  }

  return (
    <Sheet title={item.name} detail={item.portionsLeft > 0 ? tr(`${amountLabel('recipe', item.portionsLeft)} left`, `Még ${amountLabel('recipe', item.portionsLeft)} van`) : undefined} onClose={onClose}>
      {item.hasPortion && (
        <div className="stepper">
          <button className="btn soft" aria-label={tr('Fewer portions', 'Kevesebb adag')} disabled={portions <= 0.5} onClick={() => step(-0.5)}>−</button>
          <output>{amountLabel('recipe', portions)}</output>
          <button className="btn soft" aria-label={tr('More portions', 'Több adag')} disabled={portions >= 20} onClick={() => step(0.5)}>+</button>
        </div>
      )}
      {item.kind === 'food' && (
        <TextField
          label={tr('Amount', 'Mennyiség')} unit="g" numeric value={text} onChange={setText}
          error={amount === null ? tr('Enter 1 to 5000 g.', '1 és 5000 g közötti szám.') : undefined}
        />
      )}

      {canChangeMeal && (
        <div className="meal-choice" role="group" aria-label={tr('Meal', 'Étkezés')}>
          {MEALS.map(({ id, label }) => (
            <button key={id} className="btn soft" aria-pressed={meal === id} onClick={() => setMeal(id)}>
              {label}{meal === id && <span aria-hidden="true"> ✓</span>}
            </button>
          ))}
        </div>
      )}

      <IngredientTable item={item} portions={amount ?? 0} />

      {logged?.note && <p className="small over">{logged.note}</p>}
      {logged && (item.ingredients.length === 0 || logged.note) && <NutrientList totals={adding} />}

      <div className="muted">
        {!logged && <p>{formatAmount(adding.kcal, 'kcal')} · {formatSalt(adding.salt)}</p>}
        {day && after && (
          <p>
            {logged ? tr('This day:', 'Ezen a napon:') : tr('After adding:', 'Utána:')} {formatKcal(Math.abs(left))} kcal {left < 0 ? tr('over', 'túllépés') : tr('left', 'marad')},{' '}
            {formatSaltOfLimit(after.salt, day.saltLimit)}
          </p>
        )}
      </div>

      {logged && <button className="btn danger" onClick={logged.onRemove}>{tr('Remove from this meal', 'Eltávolítás az étkezésből')}</button>}

      <div className="actions stay">
        <button className="btn neutral" onClick={onClose}>{tr('Cancel', 'Mégse')}</button>
        <button className="btn primary" disabled={amount === null || saving} onClick={add}>{submitLabel}</button>
      </div>
    </Sheet>
  )
}
