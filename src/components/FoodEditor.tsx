import { useState } from 'react'
import type { Food } from '../db/db'
import { deleteFood, saveFood } from '../db/kitchen'
import { checkFood, checkHomemade, type FoodDraft, type HomemadeDraft } from '../lib/forms'
import { contains, homemadePer100g, nutrientsAsText } from '../lib/homemade'
import { ChoiceField } from './ChoiceField'
import { confirmDelete, confirmDiscard } from './Confirm'
import { focusFirstError } from './focusFirstError'
import { IngredientFields } from './IngredientFields'
import type { Scanned } from './ScanSheet'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'

interface Props {
  /** Leave out to make a new food. */
  food?: Food
  startName?: string
  /** A new food that is already filled in, for example by an AI. */
  startDraft?: FoodDraft
  /** Set when the new food comes from a barcode. */
  scanned?: Scanned
  foods: Map<string, Food>
  categories: string[]
  onClose: () => void
  onSaved?: (id: string) => void
}

const text = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value))

export function FoodEditor({ food, startName = '', startDraft, scanned, foods, categories, onClose, onSaved }: Props) {
  const [start] = useState<FoodDraft>(() => ({
    name: food?.name ?? startName,
    category: food?.category ?? '',
    kcal: text(food?.per100g.kcal),
    protein: text(food?.per100g.protein),
    carbs: text(food?.per100g.carbs),
    fat: text(food?.per100g.fat),
    salt: text(food?.per100g.salt),
    portionGrams: text(food?.portionGrams),
    homemade: food?.homemade
      ? { grams: text(food.homemade.grams), ingredients: food.homemade.ingredients.map((item) => ({ ...item, grams: text(item.grams) })) }
      : null,
    atHome: food?.atHome ?? false,
  }))
  const [draft, setDraft] = useState(startDraft ?? start)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  /** Remembered, so switching to "I buy it" and back loses nothing. */
  const [lastHomemade, setLastHomemade] = useState<HomemadeDraft>({ grams: '1000', ingredients: [] })
  /** Name typed so far for a new ingredient; null while that form is closed. */
  const [newFood, setNewFood] = useState<string | null>(null)

  const field = (key: Exclude<keyof FoodDraft, 'homemade' | 'atHome'>) => ({
    value: draft[key],
    error: errors[key],
    onChange: (value: string) => setDraft((old) => ({ ...old, [key]: value })),
  })

  const { homemade } = draft
  const setHomemade = (value: HomemadeDraft | null) => setDraft((old) => ({ ...old, homemade: value }))

  function chooseSource(source: 'bought' | 'homemade') {
    if ((source === 'homemade') === (homemade !== null)) return
    if (homemade) setLastHomemade(homemade)
    setHomemade(source === 'homemade' ? lastHomemade : null)
  }

  function workOut() {
    const result = homemade && checkHomemade(homemade)
    if (!result) return
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    const values = nutrientsAsText(homemadePer100g(result.value, foods))
    setErrors({})
    setDraft((old) => ({ ...old, ...values }))
  }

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
      const id = await saveFood(result.value, food?.id, scanned)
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
      if (usedIn.length > 0) showToast(`Remove it from these first: ${usedIn.join(', ')}.`)
      else onClose()
    } catch {
      showToast("Couldn't delete it. Try again.")
    }
  }

  return (
    <>
    <Sheet title={food ? 'Edit food' : 'New food'} onClose={close}>
      <form className="form" noValidate onSubmit={save}>
        {scanned && (
          <p className="small over">
            {scanned.found
              ? 'From Open Food Facts. Volunteers fill it in and recipes change, so the numbers can be off. If the label says something else, the label is right. Empty means unknown.'
              : 'No details found for this barcode. Copy the values from the label; next time you scan it, the app will know it.'}
            {' '}Barcode: {scanned.barcode}.
          </p>
        )}
        <TextField label="Food" {...field('name')} />
        <TextField label="Category" placeholder="Optional" suggestions={categories} {...field('category')} />
        <ChoiceField
          label="Where it comes from" value={homemade ? 'homemade' : 'bought'} onChange={chooseSource}
          options={[{ value: 'bought', label: 'I buy it' }, { value: 'homemade', label: 'I make it' }]}
        />
        <label className="flavour">
          <input
            type="checkbox" checked={draft.atHome}
            onChange={(event) => { const atHome = event.target.checked; setDraft((old) => ({ ...old, atHome })) }}
          />
          Always at home, keep off the shopping list
        </label>
        {food?.source === 'ai' && <p className="small over">These values were estimated by an AI. Compare them with the label if you can; saving marks them as checked.</p>}
        {homemade && (
          <>
            <TextField
              label="One batch makes (1 ml is about 1 g)" unit="g" numeric value={homemade.grams} error={errors.makes}
              onChange={(grams) => setHomemade({ ...homemade, grams })}
            />
            <IngredientFields
              ingredients={homemade.ingredients} foods={foods} errors={errors} withFlavourOnly
              choices={[...foods.values()].filter((other) => !food || !contains(other.id, food.id, foods))}
              onChange={(ingredients) => setHomemade({ ...homemade, ingredients })} onNewFood={setNewFood}
            />
            <p className="small muted">Your shopping list shows these ingredients instead of this food.</p>
          </>
        )}
        <p className="label">{homemade ? 'Values per 100 g, finished' : 'Values per 100 g, from the label'}</p>
        {homemade && (
          <>
            <button type="button" className="btn soft accent" onClick={workOut}>Work out from ingredients</button>
            <p className="small muted">“Flavour only” counts as 0. A little fat and protein does stay behind, so change the numbers if you know better.</p>
          </>
        )}
        <div className="form-grid">
          <TextField label="Calories" unit="kcal" numeric {...field('kcal')} />
          <TextField label="Protein" unit="g" numeric placeholder="Unknown" {...field('protein')} />
          <TextField label="Carbs" unit="g" numeric placeholder="Unknown" {...field('carbs')} />
          <TextField label="Fat" unit="g" numeric placeholder="Unknown" {...field('fat')} />
          <TextField label="Salt" unit="g" numeric placeholder="Unknown" {...field('salt')} />
          <TextField label="Usual portion" unit="g" numeric placeholder="Optional" {...field('portionGrams')} />
        </div>
        {!homemade && <p className="small muted">Type 0 only if the label says 0. If the label shows sodium, multiply it by 2.5 to get salt.</p>}
        <div className="actions">
          <button type="button" className="btn neutral" onClick={close}>Cancel</button>
          <button className="btn primary" disabled={saving}>Save food</button>
        </div>
        {food && <button type="button" className="btn danger" onClick={remove}>Delete food</button>}
      </form>
    </Sheet>

    {/* Outside the form above, because HTML forms can't be nested. */}
    {newFood !== null && (
      <FoodEditor
        startName={newFood} foods={foods} categories={categories} onClose={() => setNewFood(null)}
        onSaved={(id) => setDraft((old) => old.homemade
          ? { ...old, homemade: { ...old.homemade, ingredients: [...old.homemade.ingredients, { foodId: id, grams: '100' }] } }
          : old)}
      />
    )}
    </>
  )
}
