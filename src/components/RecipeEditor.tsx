import { useState } from 'react'
import type { Food, Recipe } from '../db/db'
import { deleteRecipe, saveRecipe } from '../db/kitchen'
import { checkRecipe, type RecipeDraft } from '../lib/forms'
import { tr } from '../lib/language'
import { parseDecimal } from '../lib/numbers'
import { recipePortion } from '../lib/recipe'
import { MEALS } from '../meals'
import { confirmDelete, confirmDiscard } from './Confirm'
import { ChoiceField } from './ChoiceField'
import { focusFirstError } from './focusFirstError'
import { FoodEditor } from './FoodEditor'
import { IngredientFields } from './IngredientFields'
import { NutrientList } from './NutrientList'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'
import { DELETE_FAILED, SAVE_FAILED } from './messages'

interface Props {
  /** Leave out to make a new recipe. */
  recipe?: Recipe
  /** A new recipe that is already filled in, for example by an AI. */
  startDraft?: RecipeDraft
  foods: Map<string, Food>
  recipeCategories: string[]
  foodCategories: string[]
  onClose: () => void
  onDeleted?: () => void
}

export function RecipeEditor({ recipe, startDraft, foods, recipeCategories, foodCategories, onClose, onDeleted }: Props) {
  const [start] = useState<RecipeDraft>(() => ({
    name: recipe?.name ?? '',
    category: recipe?.category ?? '',
    portions: String(recipe?.portions ?? 1),
    suits: recipe?.suits ?? ['lunch', 'dinner'],
    ingredients: recipe?.ingredients.map(({ foodId, grams }) => ({ foodId, grams: String(grams) })) ?? [],
  }))
  const [draft, setDraft] = useState(startDraft ?? start)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  /** Name typed so far for a new food; null while that form is closed. */
  const [newFood, setNewFood] = useState<string | null>(null)

  const change = (changes: Partial<RecipeDraft>) => setDraft((old) => ({ ...old, ...changes }))

  // While typing, unfinished numbers count as 0 g so the preview keeps working.
  const preview = recipePortion(
    {
      portions: parseDecimal(draft.portions) || 1,
      ingredients: draft.ingredients.map(({ foodId, grams }) => ({ foodId, grams: parseDecimal(grams) ?? 0 })),
    },
    foods,
  )

  async function close() {
    const changed = JSON.stringify(draft) !== JSON.stringify(start)
    if (!changed || (await confirmDiscard())) onClose()
  }

  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const result = checkRecipe(draft)
    if (!result.ok) {
      setErrors(result.errors)
      focusFirstError(form)
      return
    }
    setSaving(true)
    try {
      await saveRecipe(result.value, recipe?.id)
      onClose()
    } catch {
      setSaving(false)
      showToast(SAVE_FAILED)
    }
  }

  async function remove() {
    if (!recipe || !(await confirmDelete(recipe.name))) return
    try {
      await deleteRecipe(recipe.id)
      onDeleted?.()
    } catch {
      showToast(DELETE_FAILED)
    }
  }

  return (
    <>
      <Sheet title={recipe ? tr('Edit recipe', 'Recept szerkesztése') : tr('New recipe', 'Új recept')} onClose={close}>
        <form className="form" noValidate onSubmit={save}>
          <TextField label={tr('Recipe', 'Recept')} value={draft.name} error={errors.name} onChange={(name) => change({ name })} />
          <div className="form-grid wide-first">
            <TextField
              label={tr('Category', 'Kategória')} placeholder={tr('Optional', 'Nem kötelező')} suggestions={recipeCategories}
              value={draft.category} onChange={(category) => change({ category })}
            />
            <TextField
              label={tr('Portions', 'Adagok')} numeric value={draft.portions} error={errors.portions}
              onChange={(portions) => change({ portions })}
            />
          </div>

          <ChoiceField
            label={tr('Good for', 'Mire jó')} options={MEALS.map(({ id, label }) => ({ value: id, label }))} value={draft.suits} error={errors.suits}
            onChange={(meal) => change({
              suits: draft.suits.includes(meal) ? draft.suits.filter((other) => other !== meal) : [...draft.suits, meal],
            })}
          />

          <IngredientFields
            ingredients={draft.ingredients} foods={foods} choices={[...foods.values()]} errors={errors}
            onChange={(ingredients) => change({ ingredients })} onNewFood={setNewFood}
          />

          {draft.ingredients.length > 0 && (
            <div>
              <p className="label">{tr('Per portion', 'Egy adagban')}</p>
              <NutrientList totals={preview} />
            </div>
          )}

          <div className="actions">
            <button type="button" className="btn neutral" onClick={close}>{tr('Cancel', 'Mégse')}</button>
            <button className="btn primary" disabled={saving}>{tr('Save recipe', 'Recept mentése')}</button>
          </div>
          {recipe && <button type="button" className="btn danger" onClick={remove}>{tr('Delete recipe', 'Recept törlése')}</button>}
        </form>
      </Sheet>

      {/* Outside the form above, because HTML forms can't be nested. */}
      {newFood !== null && (
        <FoodEditor
          startName={newFood} foods={foods} categories={foodCategories}
          onClose={() => setNewFood(null)}
          onSaved={(id) => setDraft((old) => ({ ...old, ingredients: [...old.ingredients, { foodId: id, grams: '100' }] }))}
        />
      )}
    </>
  )
}
