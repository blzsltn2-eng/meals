import { useState } from 'react'
import type { Food } from '../db/db'
import { deleteFood, saveFood } from '../db/kitchen'
import { checkFood, type FoodDraft } from '../lib/forms'
import { confirmDelete, confirmDiscard } from './Confirm'
import { focusFirstError } from './focusFirstError'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'

interface Props {
  /** Leave out to make a new food. */
  food?: Food
  startName?: string
  categories: string[]
  onClose: () => void
  onSaved?: (id: string) => void
}

const text = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value))

export function FoodEditor({ food, startName = '', categories, onClose, onSaved }: Props) {
  const [start] = useState<FoodDraft>(() => ({
    name: food?.name ?? startName,
    category: food?.category ?? '',
    kcal: text(food?.per100g.kcal),
    protein: text(food?.per100g.protein),
    carbs: text(food?.per100g.carbs),
    fat: text(food?.per100g.fat),
    salt: text(food?.per100g.salt),
    portionGrams: text(food?.portionGrams),
  }))
  const [draft, setDraft] = useState(start)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const field = (key: keyof FoodDraft) => ({
    value: draft[key],
    error: errors[key],
    onChange: (value: string) => setDraft((old) => ({ ...old, [key]: value })),
  })

  async function close() {
    const changed = JSON.stringify(draft) !== JSON.stringify(start)
    if (!changed || (await confirmDiscard())) onClose()
  }

  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const result = checkFood(draft)
    if (!result.ok) {
      setErrors(result.errors)
      focusFirstError(form)
      return
    }
    setSaving(true)
    try {
      const id = await saveFood(result.value, food?.id)
      onSaved?.(id)
      onClose()
    } catch {
      setSaving(false)
      showToast("Couldn't save on this device. Try again.")
    }
  }

  async function remove() {
    if (!food || !(await confirmDelete(food.name))) return
    try {
      const usedIn = await deleteFood(food.id)
      if (usedIn.length > 0) showToast(`Remove it from these recipes first: ${usedIn.join(', ')}.`)
      else onClose()
    } catch {
      showToast("Couldn't delete it. Try again.")
    }
  }

  return (
    <Sheet title={food ? 'Edit food' : 'New food'} detail="Values per 100 g, from the label" onClose={close}>
      <form className="form" noValidate onSubmit={save}>
        <TextField label="Name" {...field('name')} />
        <TextField label="Category" placeholder="Optional" suggestions={categories} {...field('category')} />
        <div className="form-grid">
          <TextField label="Calories" unit="kcal" numeric {...field('kcal')} />
          <TextField label="Protein" unit="g" numeric placeholder="Unknown" {...field('protein')} />
          <TextField label="Carbs" unit="g" numeric placeholder="Unknown" {...field('carbs')} />
          <TextField label="Fat" unit="g" numeric placeholder="Unknown" {...field('fat')} />
          <TextField label="Salt" unit="g" numeric placeholder="Unknown" {...field('salt')} />
          <TextField label="Usual portion" unit="g" numeric placeholder="Optional" {...field('portionGrams')} />
        </div>
        <p className="small muted">Type 0 only if the label says 0. If the label shows sodium, multiply it by 2.5 to get salt.</p>
        <div className="actions">
          <button type="button" className="btn neutral" onClick={close}>Cancel</button>
          <button className="btn primary" disabled={saving}>Save food</button>
        </div>
        {food && <button type="button" className="btn danger" onClick={remove}>Delete food</button>}
      </form>
    </Sheet>
  )
}
